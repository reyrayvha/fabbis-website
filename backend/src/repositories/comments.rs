use serde::{Deserialize, Serialize};
use sqlx::PgPool;
use time::OffsetDateTime;

use crate::services::comment::CleanComment;

/// Sama dengan enum `review_status` di database (migrasi 0005).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "review_status", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum ReviewStatus {
    Menunggu,
    Disetujui,
    Ditolak,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct PublicComment {
    pub id: i64,
    pub author_name: String,
    pub body: String,
    #[serde(with = "time::serde::rfc3339")]
    pub created_at: OffsetDateTime,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct AdminComment {
    pub id: i64,
    pub author_name: String,
    pub body: String,
    pub status: ReviewStatus,
    #[serde(with = "time::serde::rfc3339")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339::option")]
    pub reviewed_at: Option<OffsetDateTime>,
    pub news_slug: String,
    pub news_title: String,
}

#[derive(Debug, Default, Serialize)]
pub struct Counts {
    pub menunggu: i64,
    pub disetujui: i64,
    pub ditolak: i64,
}

impl Counts {
    /// Dari baris `(status, jumlah)` hasil `GROUP BY status`.
    pub fn from_rows(rows: Vec<(ReviewStatus, i64)>) -> Self {
        let mut counts = Self::default();
        for (status, n) in rows {
            match status {
                ReviewStatus::Menunggu => counts.menunggu = n,
                ReviewStatus::Disetujui => counts.disetujui = n,
                ReviewStatus::Ditolak => counts.ditolak = n,
            }
        }
        counts
    }
}

/// Id berita yang terbit dan belum dihapus.
pub async fn published_news_id(db: &PgPool, slug: &str) -> sqlx::Result<Option<i64>> {
    sqlx::query_scalar(
        "SELECT id FROM news WHERE slug = $1 AND status = 'terbit' AND deleted_at IS NULL",
    )
    .bind(slug)
    .fetch_optional(db)
    .await
}

pub async fn list_public(
    db: &PgPool,
    news_id: i64,
    limit: i64,
) -> sqlx::Result<Vec<PublicComment>> {
    sqlx::query_as(
        "SELECT id, author_name, body, created_at FROM comments
         WHERE news_id = $1 AND status = 'disetujui'
         ORDER BY created_at, id LIMIT $2",
    )
    .bind(news_id)
    .bind(limit)
    .fetch_all(db)
    .await
}

/// Komentar baru langsung tampil (status `disetujui`); admin bisa menyembunyikannya (`ditolak`).
pub async fn insert(db: &PgPool, news_id: i64, c: &CleanComment) -> sqlx::Result<()> {
    sqlx::query(
        "INSERT INTO comments (news_id, author_name, body, status) VALUES ($1, $2, $3, 'disetujui')",
    )
        .bind(news_id)
        .bind(&c.author_name)
        .bind(&c.body)
        .execute(db)
        .await?;
    Ok(())
}

macro_rules! admin_select {
    () => {
        "SELECT c.id, c.author_name, c.body, c.status, c.created_at, c.reviewed_at,
                n.slug AS news_slug, n.title AS news_title
         FROM comments c JOIN news n ON n.id = c.news_id "
    };
}

pub async fn list_admin(
    db: &PgPool,
    status: Option<ReviewStatus>,
    limit: i64,
    offset: i64,
) -> sqlx::Result<(Vec<AdminComment>, i64)> {
    let items = sqlx::query_as(concat!(
        admin_select!(),
        "WHERE ($1::review_status IS NULL OR c.status = $1)
         ORDER BY c.created_at DESC, c.id DESC LIMIT $2 OFFSET $3"
    ))
    .bind(status)
    .bind(limit)
    .bind(offset)
    .fetch_all(db)
    .await?;
    let total = sqlx::query_scalar(
        "SELECT count(*) FROM comments WHERE ($1::review_status IS NULL OR status = $1)",
    )
    .bind(status)
    .fetch_one(db)
    .await?;
    Ok((items, total))
}

pub async fn counts(db: &PgPool) -> sqlx::Result<Counts> {
    let rows: Vec<(ReviewStatus, i64)> =
        sqlx::query_as("SELECT status, count(*) FROM comments GROUP BY status")
            .fetch_all(db)
            .await?;
    Ok(Counts::from_rows(rows))
}

pub async fn find_admin(db: &PgPool, id: i64) -> sqlx::Result<Option<AdminComment>> {
    sqlx::query_as(concat!(admin_select!(), "WHERE c.id = $1"))
        .bind(id)
        .fetch_optional(db)
        .await
}

/// `reviewed_at` diisi saat disetujui atau ditolak, dikosongkan bila kembali menunggu.
pub async fn set_status(db: &PgPool, id: i64, status: ReviewStatus) -> sqlx::Result<bool> {
    let result = sqlx::query(
        "UPDATE comments SET status = $2,
                reviewed_at = CASE WHEN $2 = 'menunggu'::review_status THEN NULL ELSE now() END
         WHERE id = $1",
    )
    .bind(id)
    .bind(status)
    .execute(db)
    .await?;
    Ok(result.rows_affected() == 1)
}

pub async fn delete(db: &PgPool, id: i64) -> sqlx::Result<bool> {
    let result = sqlx::query("DELETE FROM comments WHERE id = $1")
        .bind(id)
        .execute(db)
        .await?;
    Ok(result.rows_affected() == 1)
}
