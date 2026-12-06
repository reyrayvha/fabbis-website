//! Template kartu ulang tahun dan pengaturannya (template yang dipakai, teks ucapan).

use serde::Serialize;
use sqlx::{PgConnection, PgPool};
use time::OffsetDateTime;

use crate::services::birthday_template::ACTIVE_KEY;

/// Template = gambar latar dari Canva; foto, nama, dan tanggal ditaruh browser di posisi tetap.
#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct Template {
    pub id: i64,
    pub name: String,
    pub background_id: i64,
    pub background_url: String,
    #[serde(with = "time::serde::rfc3339")]
    pub updated_at: OffsetDateTime,
}

macro_rules! select {
    ($rest:literal) => {
        concat!(
            "SELECT t.id, t.name, t.background_id, '/api/media/' || m.file_path AS background_url,
        t.updated_at
     FROM birthday_templates t JOIN media m ON m.id = t.background_id ",
            $rest
        )
    };
}

pub async fn list(db: &PgPool) -> sqlx::Result<Vec<Template>> {
    sqlx::query_as(select!("ORDER BY t.name, t.id"))
        .fetch_all(db)
        .await
}

pub async fn find(db: &PgPool, id: i64) -> sqlx::Result<Option<Template>> {
    sqlx::query_as(select!("WHERE t.id = $1"))
        .bind(id)
        .fetch_optional(db)
        .await
}

pub async fn count(db: &PgPool) -> sqlx::Result<i64> {
    sqlx::query_scalar("SELECT count(*) FROM birthday_templates")
        .fetch_one(db)
        .await
}

pub async fn insert(
    db: &PgPool,
    name: &str,
    background_id: i64,
    admin_id: i64,
) -> sqlx::Result<i64> {
    sqlx::query_scalar(
        "INSERT INTO birthday_templates (name, background_id, created_by)
         VALUES ($1, $2, $3) RETURNING id",
    )
    .bind(name)
    .bind(background_id)
    .bind(admin_id)
    .fetch_one(db)
    .await
}

/// Ganti nama atau gambar.
pub async fn update(db: &PgPool, id: i64, name: &str, background_id: i64) -> sqlx::Result<bool> {
    let done = sqlx::query(
        "UPDATE birthday_templates SET name = $2, background_id = $3, updated_at = now()
         WHERE id = $1",
    )
    .bind(id)
    .bind(name)
    .bind(background_id)
    .execute(db)
    .await?;
    Ok(done.rows_affected() == 1)
}

/// Menghapus template; bila sedang dipakai, kembali ke bawaan dalam transaksi yang sama.
pub async fn delete(db: &PgPool, id: i64) -> sqlx::Result<bool> {
    let mut tx = db.begin().await?;
    let done = sqlx::query("DELETE FROM birthday_templates WHERE id = $1")
        .bind(id)
        .execute(&mut *tx)
        .await?;
    sqlx::query("DELETE FROM site_settings WHERE key = $1 AND value = $2")
        .bind(ACTIVE_KEY)
        .bind(id.to_string())
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(done.rows_affected() == 1)
}

#[derive(Debug, Serialize)]
pub struct Settings {
    /// `null` = desain Bawaan FABBIS.
    pub active_id: Option<i64>,
}

async fn setting(db: &PgPool, key: &str) -> sqlx::Result<Option<String>> {
    sqlx::query_scalar("SELECT value FROM site_settings WHERE key = $1")
        .bind(key)
        .fetch_optional(db)
        .await
}

pub async fn settings(db: &PgPool) -> sqlx::Result<Settings> {
    let active_id = setting(db, ACTIVE_KEY)
        .await?
        .and_then(|v| v.parse::<i64>().ok());
    // Template yang sudah tidak ada dianggap bawaan.
    let active_id = match active_id {
        Some(id) => {
            sqlx::query_scalar::<_, i64>("SELECT id FROM birthday_templates WHERE id = $1")
                .bind(id)
                .fetch_optional(db)
                .await?
        }
        None => None,
    };
    Ok(Settings { active_id })
}

async fn put(conn: &mut PgConnection, key: &str, value: Option<&str>) -> sqlx::Result<()> {
    match value {
        Some(v) => {
            sqlx::query(
                "INSERT INTO site_settings (key, value) VALUES ($1, $2)
                 ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = now()",
            )
            .bind(key)
            .bind(v)
            .execute(conn)
            .await?
        }
        None => {
            sqlx::query("DELETE FROM site_settings WHERE key = $1")
                .bind(key)
                .execute(conn)
                .await?
        }
    };
    Ok(())
}

/// Menyimpan template yang dipakai. `false` bila template tidak ada.
pub async fn save_settings(db: &PgPool, active_id: Option<i64>) -> sqlx::Result<bool> {
    let mut tx = db.begin().await?;
    if let Some(id) = active_id {
        let exists: Option<i64> =
            sqlx::query_scalar("SELECT id FROM birthday_templates WHERE id = $1 FOR SHARE")
                .bind(id)
                .fetch_optional(&mut *tx)
                .await?;
        if exists.is_none() {
            return Ok(false);
        }
    }
    let id_text = active_id.map(|id| id.to_string());
    put(&mut tx, ACTIVE_KEY, id_text.as_deref()).await?;
    tx.commit().await?;
    Ok(true)
}
