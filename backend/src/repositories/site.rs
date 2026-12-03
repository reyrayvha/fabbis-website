//! Tabel `site_pages` dan `site_settings`.

use serde::Serialize;
use sqlx::PgPool;
use time::OffsetDateTime;

use crate::services::site::{CleanPage, Settings};

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct Page {
    pub slug: String,
    pub title: String,
    pub body: String,
    #[serde(with = "time::serde::rfc3339::option")]
    pub updated_at: Option<OffsetDateTime>,
}

pub async fn find_page(db: &PgPool, slug: &str) -> sqlx::Result<Option<Page>> {
    sqlx::query_as("SELECT slug, title, body, updated_at FROM site_pages WHERE slug = $1")
        .bind(slug)
        .fetch_optional(db)
        .await
}

pub async fn save_page(db: &PgPool, slug: &str, page: &CleanPage) -> sqlx::Result<Page> {
    sqlx::query_as(
        "INSERT INTO site_pages (slug, title, body) VALUES ($1, $2, $3)
         ON CONFLICT (slug) DO UPDATE SET title = $2, body = $3, updated_at = now()
         RETURNING slug, title, body, updated_at",
    )
    .bind(slug)
    .bind(&page.title)
    .bind(&page.body)
    .fetch_one(db)
    .await
}

/// Kunci yang belum pernah disimpan bernilai `""`.
pub async fn settings(db: &PgPool) -> sqlx::Result<Settings> {
    let rows: Vec<(String, String)> =
        sqlx::query_as("SELECT key, value FROM site_settings WHERE key = ANY($1)")
            .bind(Settings::keys().as_slice())
            .fetch_all(db)
            .await?;
    let mut settings = Settings::default();
    for (key, value) in rows {
        settings.set(&key, value);
    }
    Ok(settings)
}

/// Simpan semua kunci sekaligus: berhasil semua atau tidak sama sekali.
pub async fn save_settings(db: &PgPool, settings: &Settings) -> sqlx::Result<()> {
    let mut tx = db.begin().await?;
    for (key, value) in settings.pairs() {
        sqlx::query(
            "INSERT INTO site_settings (key, value) VALUES ($1, $2)
             ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = now()",
        )
        .bind(key)
        .bind(value)
        .execute(&mut *tx)
        .await?;
    }
    tx.commit().await
}
