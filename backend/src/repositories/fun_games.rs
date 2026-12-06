//! Tabel `fun_games`, `fun_game_participants`, dan tautan grup di `site_settings`.

use serde::Serialize;
use sqlx::PgPool;
use time::OffsetDateTime;

use crate::{
    error::AppError,
    services::fun_game::{CleanParticipant, LINK_KEY, can_register},
};

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct PublicFunGame {
    pub id: i64,
    pub title: String,
    #[serde(with = "time::serde::rfc3339")]
    pub scheduled_at: OffsetDateTime,
    pub location: String,
    pub description: Option<String>,
    pub quota: Option<i16>,
    pub participant_count: i64,
    pub is_open: bool,
    pub can_register: bool,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct AdminFunGame {
    pub id: i64,
    pub title: String,
    #[serde(with = "time::serde::rfc3339")]
    pub scheduled_at: OffsetDateTime,
    pub location: String,
    pub description: Option<String>,
    pub quota: Option<i16>,
    pub participant_count: i64,
    pub is_open: bool,
    #[serde(with = "time::serde::rfc3339")]
    pub created_at: OffsetDateTime,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct Participant {
    pub id: i64,
    pub full_name: String,
    pub whatsapp: String,
    #[serde(with = "time::serde::rfc3339")]
    pub created_at: OffsetDateTime,
}

/// Isian acara yang sudah divalidasi.
pub struct FunGameRecord<'a> {
    pub title: &'a str,
    pub scheduled_at: OffsetDateTime,
    pub location: &'a str,
    pub description: Option<&'a str>,
    pub quota: Option<i16>,
    pub is_open: bool,
}

macro_rules! counted {
    () => {
        "(SELECT count(*) FROM fun_game_participants p WHERE p.fun_game_id = g.id)"
    };
}

pub async fn list_public(db: &PgPool, limit: i64) -> sqlx::Result<Vec<PublicFunGame>> {
    sqlx::query_as(concat!(
        "SELECT g.id, g.title, g.scheduled_at, g.location, g.description, g.quota, g.is_open,
                c.n AS participant_count,
                (g.is_open AND (g.quota IS NULL OR c.n < g.quota)) AS can_register
         FROM fun_games g, LATERAL (SELECT ",
        counted!(),
        " AS n) c
         WHERE g.scheduled_at > now()
         ORDER BY g.scheduled_at, g.id LIMIT $1"
    ))
    .bind(limit)
    .fetch_all(db)
    .await
}

macro_rules! admin_select {
    () => {
        concat!(
            "SELECT g.id, g.title, g.scheduled_at, g.location, g.description, g.quota, g.is_open,
                    g.created_at, ",
            counted!(),
            " AS participant_count FROM fun_games g "
        )
    };
}

pub async fn list_admin(
    db: &PgPool,
    limit: i64,
    offset: i64,
) -> sqlx::Result<(Vec<AdminFunGame>, i64)> {
    let items = sqlx::query_as(concat!(
        admin_select!(),
        "ORDER BY g.scheduled_at DESC, g.id DESC LIMIT $1 OFFSET $2"
    ))
    .bind(limit)
    .bind(offset)
    .fetch_all(db)
    .await?;
    let total = sqlx::query_scalar("SELECT count(*) FROM fun_games")
        .fetch_one(db)
        .await?;
    Ok((items, total))
}

pub async fn find_admin(db: &PgPool, id: i64) -> sqlx::Result<Option<AdminFunGame>> {
    sqlx::query_as(concat!(admin_select!(), "WHERE g.id = $1"))
        .bind(id)
        .fetch_optional(db)
        .await
}

pub async fn insert(db: &PgPool, r: &FunGameRecord<'_>) -> sqlx::Result<i64> {
    sqlx::query_scalar(
        "INSERT INTO fun_games (title, scheduled_at, location, description, quota, is_open)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id",
    )
    .bind(r.title)
    .bind(r.scheduled_at)
    .bind(r.location)
    .bind(r.description)
    .bind(r.quota)
    .bind(r.is_open)
    .fetch_one(db)
    .await
}

pub async fn update(db: &PgPool, id: i64, r: &FunGameRecord<'_>) -> sqlx::Result<bool> {
    let result = sqlx::query(
        "UPDATE fun_games SET title = $2, scheduled_at = $3, location = $4, description = $5,
                quota = $6, is_open = $7, updated_at = now()
         WHERE id = $1",
    )
    .bind(id)
    .bind(r.title)
    .bind(r.scheduled_at)
    .bind(r.location)
    .bind(r.description)
    .bind(r.quota)
    .bind(r.is_open)
    .execute(db)
    .await?;
    Ok(result.rows_affected() == 1)
}

pub async fn delete(db: &PgPool, id: i64) -> sqlx::Result<bool> {
    let result = sqlx::query("DELETE FROM fun_games WHERE id = $1")
        .bind(id)
        .execute(db)
        .await?;
    Ok(result.rows_affected() == 1)
}

/// Daftarkan peserta. `Ok(None)` bila acara tidak ada; `Ok(Some(true))` bila nomor sudah terdaftar.
/// Baris acara dikunci supaya dua pendaftar terakhir tidak melewati kuota bersamaan.
pub async fn register(
    db: &PgPool,
    fun_game_id: i64,
    p: &CleanParticipant,
) -> Result<Option<bool>, AppError> {
    let mut tx = db.begin().await?;
    let game: Option<(bool, OffsetDateTime, Option<i16>)> = sqlx::query_as(
        "SELECT is_open, scheduled_at, quota FROM fun_games WHERE id = $1 FOR UPDATE",
    )
    .bind(fun_game_id)
    .fetch_optional(&mut *tx)
    .await?;
    let Some((is_open, scheduled_at, quota)) = game else {
        return Ok(None);
    };
    let exists: bool = sqlx::query_scalar(
        "SELECT EXISTS (SELECT 1 FROM fun_game_participants WHERE fun_game_id = $1 AND whatsapp = $2)",
    )
    .bind(fun_game_id)
    .bind(&p.whatsapp)
    .fetch_one(&mut *tx)
    .await?;
    if exists {
        return Ok(Some(true));
    }
    let count: i64 =
        sqlx::query_scalar("SELECT count(*) FROM fun_game_participants WHERE fun_game_id = $1")
            .bind(fun_game_id)
            .fetch_one(&mut *tx)
            .await?;
    can_register(
        is_open,
        scheduled_at,
        quota,
        count,
        OffsetDateTime::now_utc(),
    )?;
    sqlx::query(
        "INSERT INTO fun_game_participants (fun_game_id, full_name, whatsapp) VALUES ($1, $2, $3)",
    )
    .bind(fun_game_id)
    .bind(&p.full_name)
    .bind(&p.whatsapp)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(Some(false))
}

pub async fn exists(db: &PgPool, id: i64) -> sqlx::Result<bool> {
    sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM fun_games WHERE id = $1)")
        .bind(id)
        .fetch_one(db)
        .await
}

pub async fn participants(db: &PgPool, fun_game_id: i64) -> sqlx::Result<Vec<Participant>> {
    sqlx::query_as(
        "SELECT id, full_name, whatsapp, created_at FROM fun_game_participants
         WHERE fun_game_id = $1 ORDER BY created_at, id",
    )
    .bind(fun_game_id)
    .fetch_all(db)
    .await
}

pub async fn delete_participant(db: &PgPool, fun_game_id: i64, id: i64) -> sqlx::Result<bool> {
    let result =
        sqlx::query("DELETE FROM fun_game_participants WHERE fun_game_id = $1 AND id = $2")
            .bind(fun_game_id)
            .bind(id)
            .execute(db)
            .await?;
    Ok(result.rows_affected() == 1)
}

/// Tautan grup; `""` bila belum diisi.
pub async fn group_url(db: &PgPool) -> sqlx::Result<String> {
    let stored: Option<String> =
        sqlx::query_scalar("SELECT value FROM site_settings WHERE key = $1")
            .bind(LINK_KEY)
            .fetch_optional(db)
            .await?;
    Ok(stored.unwrap_or_default())
}

pub async fn set_group_url(db: &PgPool, url: &str) -> sqlx::Result<()> {
    sqlx::query(
        "INSERT INTO site_settings (key, value) VALUES ($1, $2)
         ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = now()",
    )
    .bind(LINK_KEY)
    .bind(url)
    .execute(db)
    .await?;
    Ok(())
}
