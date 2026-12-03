use serde::Serialize;
use sqlx::PgPool;
use time::Time;

use crate::services::schedule::{CleanSchedule, serialize_hhmm};

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct PublicSchedule {
    pub id: i64,
    pub day_of_week: i16,
    #[serde(serialize_with = "serialize_hhmm")]
    pub starts_at: Time,
    #[serde(serialize_with = "serialize_hhmm")]
    pub ends_at: Time,
    pub location: String,
    pub note: Option<String>,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct AdminSchedule {
    pub id: i64,
    pub day_of_week: i16,
    #[serde(serialize_with = "serialize_hhmm")]
    pub starts_at: Time,
    #[serde(serialize_with = "serialize_hhmm")]
    pub ends_at: Time,
    pub location: String,
    pub note: Option<String>,
    pub is_active: bool,
}

pub async fn list_public(db: &PgPool) -> sqlx::Result<Vec<PublicSchedule>> {
    sqlx::query_as(
        "SELECT id, day_of_week, starts_at, ends_at, location, note FROM training_schedules
         WHERE is_active ORDER BY day_of_week, starts_at, id",
    )
    .fetch_all(db)
    .await
}

pub async fn list_admin(db: &PgPool) -> sqlx::Result<Vec<AdminSchedule>> {
    sqlx::query_as(
        "SELECT id, day_of_week, starts_at, ends_at, location, note, is_active
         FROM training_schedules ORDER BY day_of_week, starts_at, id",
    )
    .fetch_all(db)
    .await
}

pub async fn find(db: &PgPool, id: i64) -> sqlx::Result<Option<AdminSchedule>> {
    sqlx::query_as(
        "SELECT id, day_of_week, starts_at, ends_at, location, note, is_active
         FROM training_schedules WHERE id = $1",
    )
    .bind(id)
    .fetch_optional(db)
    .await
}

pub async fn insert(db: &PgPool, s: &CleanSchedule, is_active: bool) -> sqlx::Result<i64> {
    sqlx::query_scalar(
        "INSERT INTO training_schedules (day_of_week, starts_at, ends_at, location, note, is_active)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id",
    )
    .bind(s.day_of_week)
    .bind(s.starts_at)
    .bind(s.ends_at)
    .bind(&s.location)
    .bind(s.note.as_deref())
    .bind(is_active)
    .fetch_one(db)
    .await
}

pub async fn update(
    db: &PgPool,
    id: i64,
    s: &CleanSchedule,
    is_active: bool,
) -> sqlx::Result<bool> {
    let result = sqlx::query(
        "UPDATE training_schedules SET day_of_week = $2, starts_at = $3, ends_at = $4,
                location = $5, note = $6, is_active = $7
         WHERE id = $1",
    )
    .bind(id)
    .bind(s.day_of_week)
    .bind(s.starts_at)
    .bind(s.ends_at)
    .bind(&s.location)
    .bind(s.note.as_deref())
    .bind(is_active)
    .execute(db)
    .await?;
    Ok(result.rows_affected() == 1)
}

pub async fn delete(db: &PgPool, id: i64) -> sqlx::Result<bool> {
    let result = sqlx::query("DELETE FROM training_schedules WHERE id = $1")
        .bind(id)
        .execute(db)
        .await?;
    Ok(result.rows_affected() == 1)
}
