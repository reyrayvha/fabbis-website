//! Tabel `referee_requests` dan tarif wasit di `site_settings`.

use serde::Serialize;
use sqlx::PgPool;
use time::{Date, OffsetDateTime};

use crate::{
    repositories::comments::{Counts, ReviewStatus},
    services::{
        gallery::serialize_date,
        referee::{CleanRequest, FEE_KEY, parse_fee},
    },
};

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct AdminRequest {
    pub id: i64,
    pub requester_name: String,
    pub organization: String,
    pub whatsapp: String,
    pub event_name: String,
    #[serde(serialize_with = "serialize_date")]
    pub event_date: Date,
    pub location: String,
    pub match_count: i16,
    pub referees_per_match: i16,
    pub fee_per_referee: i32,
    pub total_fee: i32,
    pub notes: Option<String>,
    pub status: ReviewStatus,
    #[serde(with = "time::serde::rfc3339")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339::option")]
    pub reviewed_at: Option<OffsetDateTime>,
}

pub async fn fee(db: &PgPool) -> sqlx::Result<i32> {
    let stored: Option<String> =
        sqlx::query_scalar("SELECT value FROM site_settings WHERE key = $1")
            .bind(FEE_KEY)
            .fetch_optional(db)
            .await?;
    Ok(parse_fee(stored.as_deref()))
}

pub async fn set_fee(db: &PgPool, fee: i32) -> sqlx::Result<()> {
    sqlx::query(
        "INSERT INTO site_settings (key, value) VALUES ($1, $2)
         ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = now()",
    )
    .bind(FEE_KEY)
    .bind(fee.to_string())
    .execute(db)
    .await?;
    Ok(())
}

/// Mengembalikan `(fee_per_referee, total_fee)` yang tersimpan.
pub async fn insert(db: &PgPool, r: &CleanRequest, fee: i32) -> sqlx::Result<(i32, i32)> {
    sqlx::query_as(
        "INSERT INTO referee_requests
             (requester_name, organization, whatsapp, event_name, event_date, location,
              match_count, referees_per_match, fee_per_referee, notes)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING fee_per_referee, total_fee",
    )
    .bind(&r.requester_name)
    .bind(&r.organization)
    .bind(&r.whatsapp)
    .bind(&r.event_name)
    .bind(r.event_date)
    .bind(&r.location)
    .bind(r.match_count)
    .bind(r.referees_per_match)
    .bind(fee)
    .bind(&r.notes)
    .fetch_one(db)
    .await
}

macro_rules! admin_select {
    () => {
        "SELECT id, requester_name, organization, whatsapp, event_name, event_date, location,
                match_count, referees_per_match, fee_per_referee, total_fee, notes, status,
                created_at, reviewed_at
         FROM referee_requests "
    };
}

pub async fn list_admin(
    db: &PgPool,
    status: Option<ReviewStatus>,
    limit: i64,
    offset: i64,
) -> sqlx::Result<(Vec<AdminRequest>, i64)> {
    let items = sqlx::query_as(concat!(
        admin_select!(),
        "WHERE ($1::review_status IS NULL OR status = $1)
         ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3"
    ))
    .bind(status)
    .bind(limit)
    .bind(offset)
    .fetch_all(db)
    .await?;
    let total = sqlx::query_scalar(
        "SELECT count(*) FROM referee_requests WHERE ($1::review_status IS NULL OR status = $1)",
    )
    .bind(status)
    .fetch_one(db)
    .await?;
    Ok((items, total))
}

pub async fn counts(db: &PgPool) -> sqlx::Result<Counts> {
    let rows: Vec<(ReviewStatus, i64)> =
        sqlx::query_as("SELECT status, count(*) FROM referee_requests GROUP BY status")
            .fetch_all(db)
            .await?;
    let mut counts = Counts::default();
    for (status, n) in rows {
        match status {
            ReviewStatus::Menunggu => counts.menunggu = n,
            ReviewStatus::Disetujui => counts.disetujui = n,
            ReviewStatus::Ditolak => counts.ditolak = n,
        }
    }
    Ok(counts)
}

pub async fn find_admin(db: &PgPool, id: i64) -> sqlx::Result<Option<AdminRequest>> {
    sqlx::query_as(concat!(admin_select!(), "WHERE id = $1"))
        .bind(id)
        .fetch_optional(db)
        .await
}

/// `reviewed_at` diisi saat disetujui atau ditolak, dikosongkan bila kembali menunggu.
pub async fn set_status(db: &PgPool, id: i64, status: ReviewStatus) -> sqlx::Result<bool> {
    let result = sqlx::query(
        "UPDATE referee_requests SET status = $2,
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
    let result = sqlx::query("DELETE FROM referee_requests WHERE id = $1")
        .bind(id)
        .execute(db)
        .await?;
    Ok(result.rows_affected() == 1)
}
