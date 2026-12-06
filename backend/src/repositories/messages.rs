//! Pesan dan kesan (tabel `alumni_messages`, migrasi 0009).

use serde::Serialize;
use sqlx::PgPool;
use time::OffsetDateTime;

use crate::{
    repositories::comments::{Counts, ReviewStatus},
    services::message::CleanMessage,
};

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct PublicMessage {
    pub id: i64,
    pub full_name: String,
    pub cohort_year: Option<i16>,
    pub message: String,
    pub photo_url: Option<String>,
    #[serde(with = "time::serde::rfc3339")]
    pub created_at: OffsetDateTime,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct AdminMessage {
    pub id: i64,
    pub full_name: String,
    pub cohort_year: Option<i16>,
    pub message: String,
    pub photo_url: Option<String>,
    pub status: ReviewStatus,
    #[serde(with = "time::serde::rfc3339")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339::option")]
    pub reviewed_at: Option<OffsetDateTime>,
}

macro_rules! select {
    ($extra:literal) => {
        concat!(
            "SELECT a.id, a.full_name, a.cohort_year, a.message,
                    CASE WHEN m.id IS NULL THEN NULL ELSE '/api/media/' || m.file_path END AS photo_url,
                    a.created_at",
            $extra,
            " FROM alumni_messages a LEFT JOIN media m ON m.id = a.photo_id "
        )
    };
}

pub async fn list_public(db: &PgPool, limit: i64) -> sqlx::Result<Vec<PublicMessage>> {
    sqlx::query_as(concat!(
        select!(""),
        "WHERE a.status = 'disetujui' ORDER BY a.created_at DESC, a.id DESC LIMIT $1"
    ))
    .bind(limit)
    .fetch_all(db)
    .await
}

/// Pesan baru langsung tampil. Foto (bila ada) dicatat di `media` tanpa pengunggah, dalam satu transaksi.
pub async fn insert(
    db: &PgPool,
    m: &CleanMessage,
    photo: Option<(&str, &str, i32)>,
) -> sqlx::Result<i64> {
    let mut tx = db.begin().await?;
    let photo_id: Option<i64> = match photo {
        Some((path, mime, size)) => Some(
            sqlx::query_scalar(
                "INSERT INTO media (file_path, mime_type, size_bytes) VALUES ($1, $2, $3) RETURNING id",
            )
            .bind(path)
            .bind(mime)
            .bind(size)
            .fetch_one(&mut *tx)
            .await?,
        ),
        None => None,
    };
    let id = sqlx::query_scalar(
        "INSERT INTO alumni_messages (full_name, cohort_year, message, photo_id)
         VALUES ($1, $2, $3, $4) RETURNING id",
    )
    .bind(&m.full_name)
    .bind(m.cohort_year)
    .bind(&m.message)
    .bind(photo_id)
    .fetch_one(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(id)
}

pub async fn list_admin(
    db: &PgPool,
    status: Option<ReviewStatus>,
    limit: i64,
    offset: i64,
) -> sqlx::Result<(Vec<AdminMessage>, i64)> {
    let items = sqlx::query_as(concat!(
        select!(", a.status, a.reviewed_at"),
        "WHERE ($1::review_status IS NULL OR a.status = $1)
         ORDER BY a.created_at DESC, a.id DESC LIMIT $2 OFFSET $3"
    ))
    .bind(status)
    .bind(limit)
    .bind(offset)
    .fetch_all(db)
    .await?;
    let total = sqlx::query_scalar(
        "SELECT count(*) FROM alumni_messages WHERE ($1::review_status IS NULL OR status = $1)",
    )
    .bind(status)
    .fetch_one(db)
    .await?;
    Ok((items, total))
}

pub async fn counts(db: &PgPool) -> sqlx::Result<Counts> {
    let rows: Vec<(ReviewStatus, i64)> =
        sqlx::query_as("SELECT status, count(*) FROM alumni_messages GROUP BY status")
            .fetch_all(db)
            .await?;
    Ok(Counts::from_rows(rows))
}

pub async fn find_admin(db: &PgPool, id: i64) -> sqlx::Result<Option<AdminMessage>> {
    sqlx::query_as(concat!(
        select!(", a.status, a.reviewed_at"),
        "WHERE a.id = $1"
    ))
    .bind(id)
    .fetch_optional(db)
    .await
}

/// Ubah status; foto pesan yang disembunyikan ikut tidak bisa dibuka publik (`is_private`).
pub async fn set_status(db: &PgPool, id: i64, status: ReviewStatus) -> sqlx::Result<bool> {
    let mut tx = db.begin().await?;
    let photo: Option<Option<i64>> = sqlx::query_scalar(
        "UPDATE alumni_messages SET status = $2, reviewed_at = now() WHERE id = $1 RETURNING photo_id",
    )
    .bind(id)
    .bind(status)
    .fetch_optional(&mut *tx)
    .await?;
    let Some(photo) = photo else {
        return Ok(false);
    };
    if let Some(photo_id) = photo {
        sqlx::query("UPDATE media SET is_private = $2 WHERE id = $1")
            .bind(photo_id)
            .bind(status != ReviewStatus::Disetujui)
            .execute(&mut *tx)
            .await?;
    }
    tx.commit().await?;
    Ok(true)
}

/// Hapus pesan beserta catatan fotonya. Mengembalikan path file foto (untuk dihapus dari disk),
/// atau `None` di luar bila pesan tidak ada.
pub async fn delete(db: &PgPool, id: i64) -> sqlx::Result<Option<Option<String>>> {
    let mut tx = db.begin().await?;
    let photo: Option<Option<i64>> =
        sqlx::query_scalar("DELETE FROM alumni_messages WHERE id = $1 RETURNING photo_id")
            .bind(id)
            .fetch_optional(&mut *tx)
            .await?;
    let Some(photo) = photo else {
        return Ok(None);
    };
    let path = match photo {
        Some(photo_id) => {
            sqlx::query_scalar("DELETE FROM media WHERE id = $1 RETURNING file_path")
                .bind(photo_id)
                .fetch_optional(&mut *tx)
                .await?
        }
        None => None,
    };
    tx.commit().await?;
    Ok(Some(path))
}
