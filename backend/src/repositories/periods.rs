use serde::Serialize;
use sqlx::PgPool;
use time::OffsetDateTime;

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct Period {
    pub id: i64,
    pub name: String,
    #[serde(with = "time::serde::rfc3339::option")]
    pub registration_opens_at: Option<OffsetDateTime>,
    #[serde(with = "time::serde::rfc3339::option")]
    pub registration_closes_at: Option<OffsetDateTime>,
    pub is_active: bool,
    /// Jumlah pendaftar periode ini.
    pub registration_count: i64,
    #[serde(with = "time::serde::rfc3339")]
    pub created_at: OffsetDateTime,
}

macro_rules! period_select {
    () => {
        "SELECT p.id, p.name, p.registration_opens_at, p.registration_closes_at, p.is_active,
                (SELECT count(*) FROM registrations r WHERE r.period_id = p.id) AS registration_count,
                p.created_at
         FROM periods p "
    };
}

pub async fn list(db: &PgPool) -> sqlx::Result<Vec<Period>> {
    sqlx::query_as::<_, Period>(concat!(
        period_select!(),
        "ORDER BY p.created_at DESC, p.id DESC"
    ))
    .fetch_all(db)
    .await
}

pub async fn find(db: &PgPool, id: i64) -> sqlx::Result<Option<Period>> {
    sqlx::query_as::<_, Period>(concat!(period_select!(), "WHERE p.id = $1"))
        .bind(id)
        .fetch_optional(db)
        .await
}

pub async fn find_active(db: &PgPool) -> sqlx::Result<Option<Period>> {
    sqlx::query_as::<_, Period>(concat!(period_select!(), "WHERE p.is_active"))
        .fetch_optional(db)
        .await
}

pub struct PeriodRecord<'a> {
    pub name: &'a str,
    pub opens_at: Option<OffsetDateTime>,
    pub closes_at: Option<OffsetDateTime>,
}

/// Periode baru selalu tidak aktif.
pub async fn insert(db: &PgPool, period: &PeriodRecord<'_>) -> sqlx::Result<i64> {
    sqlx::query_scalar(
        "INSERT INTO periods (name, registration_opens_at, registration_closes_at)
         VALUES ($1, $2, $3) RETURNING id",
    )
    .bind(period.name)
    .bind(period.opens_at)
    .bind(period.closes_at)
    .fetch_one(db)
    .await
}

/// Mengaktifkan satu periode menonaktifkan periode lain dalam transaksi yang sama.
pub async fn update(
    db: &PgPool,
    id: i64,
    period: &PeriodRecord<'_>,
    is_active: bool,
) -> sqlx::Result<bool> {
    let mut tx = db.begin().await?;
    if is_active {
        // Lebih dulu, karena database hanya mengizinkan satu periode aktif.
        sqlx::query("UPDATE periods SET is_active = false WHERE id <> $1 AND is_active")
            .bind(id)
            .execute(&mut *tx)
            .await?;
    }
    let result = sqlx::query(
        "UPDATE periods SET name = $2, registration_opens_at = $3, registration_closes_at = $4,
                is_active = $5
         WHERE id = $1",
    )
    .bind(id)
    .bind(period.name)
    .bind(period.opens_at)
    .bind(period.closes_at)
    .bind(is_active)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(result.rows_affected() == 1)
}
