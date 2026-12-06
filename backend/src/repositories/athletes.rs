use serde::{Deserialize, Serialize};
use sqlx::PgPool;

use crate::repositories::registrations::BasketPosition;

/// Sama dengan enum `athlete_squad` di database. Hanya untuk admin (lihat `DECISIONS.md`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "athlete_squad", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum Squad {
    Inti,
    #[default]
    Pembinaan,
}

/// Data atlet yang boleh dilihat publik: tanpa NIM, WhatsApp, dan kelompok.
/// Nomor punggung publik sejak 2026-12-04 (lihat `DECISIONS.md`).
#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct PublicAthlete {
    /// Id anggota.
    pub id: i64,
    pub full_name: String,
    pub photo_url: Option<String>,
    pub position: BasketPosition,
    pub major: String,
    pub jersey_number: Option<i16>,
    /// Username tanpa @, untuk sisi belakang kartu (sejak 2026-12-06).
    pub instagram: Option<String>,
    pub tiktok: Option<String>,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct AdminAthlete {
    pub member_id: i64,
    pub nim: Option<String>,
    pub full_name: String,
    pub major: String,
    pub photo_url: Option<String>,
    pub position: BasketPosition,
    pub squad: Squad,
    pub jersey_number: Option<i16>,
}

macro_rules! athlete_from {
    () => {
        " FROM athletes a
          JOIN members mb ON mb.id = a.member_id AND mb.deleted_at IS NULL
          LEFT JOIN media m ON m.id = mb.photo_id AND NOT m.is_private "
    };
}
macro_rules! photo_url {
    () => {
        " CASE WHEN m.id IS NULL THEN NULL ELSE '/api/media/' || m.file_path END AS photo_url "
    };
}
macro_rules! admin_select {
    () => {
        concat!(
            "SELECT a.member_id, mb.nim, mb.full_name, mb.major,",
            photo_url!(),
            ", a.position, a.squad, a.jersey_number",
            athlete_from!()
        )
    };
}

/// Urutan enum di database: PG, SG, SF, PF, C.
pub async fn list_public(db: &PgPool, period_id: i64) -> sqlx::Result<Vec<PublicAthlete>> {
    sqlx::query_as(concat!(
        "SELECT mb.id, mb.full_name,",
        photo_url!(),
        ", a.position, mb.major, a.jersey_number, mb.instagram, mb.tiktok",
        athlete_from!(),
        "WHERE a.period_id = $1 ORDER BY a.position, lower(mb.full_name), mb.id"
    ))
    .bind(period_id)
    .fetch_all(db)
    .await
}

/// Inti dulu, lalu posisi, lalu nama.
pub async fn list_admin(db: &PgPool, period_id: i64) -> sqlx::Result<Vec<AdminAthlete>> {
    sqlx::query_as(concat!(
        admin_select!(),
        "WHERE a.period_id = $1 ORDER BY a.squad, a.position, lower(mb.full_name), mb.id"
    ))
    .bind(period_id)
    .fetch_all(db)
    .await
}

pub async fn find(
    db: &PgPool,
    period_id: i64,
    member_id: i64,
) -> sqlx::Result<Option<AdminAthlete>> {
    sqlx::query_as(concat!(
        admin_select!(),
        "WHERE a.period_id = $1 AND a.member_id = $2"
    ))
    .bind(period_id)
    .bind(member_id)
    .fetch_optional(db)
    .await
}

pub struct AthleteRecord {
    pub position: BasketPosition,
    pub squad: Squad,
    pub jersey_number: Option<i16>,
}

/// Tetapkan atlet, atau ubah bila sudah ditetapkan di periode itu.
pub async fn upsert(
    db: &PgPool,
    period_id: i64,
    member_id: i64,
    a: &AthleteRecord,
) -> sqlx::Result<()> {
    sqlx::query(
        "INSERT INTO athletes (period_id, member_id, position, squad, jersey_number)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (period_id, member_id) DO UPDATE SET
             position = EXCLUDED.position, squad = EXCLUDED.squad,
             jersey_number = EXCLUDED.jersey_number",
    )
    .bind(period_id)
    .bind(member_id)
    .bind(a.position)
    .bind(a.squad)
    .bind(a.jersey_number)
    .execute(db)
    .await?;
    Ok(())
}

pub async fn delete(db: &PgPool, period_id: i64, member_id: i64) -> sqlx::Result<bool> {
    let result = sqlx::query("DELETE FROM athletes WHERE period_id = $1 AND member_id = $2")
        .bind(period_id)
        .bind(member_id)
        .execute(db)
        .await?;
    Ok(result.rows_affected() == 1)
}
