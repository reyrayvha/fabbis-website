use serde::{Deserialize, Serialize};
use sqlx::PgPool;
use time::OffsetDateTime;

use crate::services::registration::CleanRegistration;

/// Sama dengan enum `basket_position` di database (migrasi 0001).
#[allow(clippy::upper_case_acronyms)]
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "basket_position")]
pub enum BasketPosition {
    PG,
    SG,
    SF,
    PF,
    C,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "registration_status", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum RegistrationStatus {
    Terdaftar,
    HadirTe,
    Anggota,
}

pub async fn insert(
    db: &PgPool,
    period_id: i64,
    r: &CleanRegistration,
    position: Option<BasketPosition>,
) -> sqlx::Result<()> {
    sqlx::query(
        "INSERT INTO registrations (period_id, nim, full_name, major, cohort_year, whatsapp,
                                    preferred_position, experience, birth_day, birth_month)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)",
    )
    .bind(period_id)
    .bind(&r.nim)
    .bind(&r.full_name)
    .bind(&r.major)
    .bind(r.cohort_year)
    .bind(&r.whatsapp)
    .bind(position)
    .bind(r.experience.as_deref())
    .bind(r.birthday.map(|b| b.day))
    .bind(r.birthday.map(|b| b.month))
    .execute(db)
    .await?;
    Ok(())
}

// ---------- Admin ----------

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct AdminRegistration {
    pub id: i64,
    pub nim: String,
    pub full_name: String,
    pub major: String,
    pub cohort_year: i16,
    pub whatsapp: String,
    pub preferred_position: Option<BasketPosition>,
    pub experience: Option<String>,
    pub birth_day: Option<i16>,
    pub birth_month: Option<i16>,
    pub status: RegistrationStatus,
    pub member_id: Option<i64>,
    #[serde(with = "time::serde::rfc3339")]
    pub created_at: OffsetDateTime,
}

macro_rules! registration_select {
    () => {
        "SELECT id, nim, full_name, major, cohort_year, whatsapp, preferred_position, experience,
                birth_day, birth_month, status, member_id, created_at
         FROM registrations "
    };
}
/// `$1` periode, `$2` status (boleh kosong), `$3` pencarian nama atau NIM (boleh kosong).
macro_rules! list_where {
    () => {
        "WHERE period_id = $1
           AND ($2::registration_status IS NULL OR status = $2)
           AND ($3::text IS NULL OR full_name ILIKE '%' || $3 || '%' OR nim LIKE $3 || '%') "
    };
}

pub struct ListFilter<'a> {
    pub period_id: i64,
    pub status: Option<RegistrationStatus>,
    /// Sudah di-escape untuk `LIKE` (lihat [`escape_like`]).
    pub q: Option<&'a str>,
}

/// Tanda `%` dan `_` dari pencarian diperlakukan sebagai huruf biasa, bukan pola.
pub fn escape_like(q: &str) -> String {
    q.replace('\\', "\\\\")
        .replace('%', "\\%")
        .replace('_', "\\_")
}

pub async fn list(
    db: &PgPool,
    filter: &ListFilter<'_>,
    limit: i64,
    offset: i64,
) -> sqlx::Result<(Vec<AdminRegistration>, i64)> {
    let items = sqlx::query_as::<_, AdminRegistration>(concat!(
        registration_select!(),
        list_where!(),
        "ORDER BY created_at DESC, id DESC LIMIT $4 OFFSET $5"
    ))
    .bind(filter.period_id)
    .bind(filter.status)
    .bind(filter.q)
    .bind(limit)
    .bind(offset)
    .fetch_all(db)
    .await?;

    let total = sqlx::query_scalar(concat!(
        "SELECT count(*) FROM registrations ",
        list_where!()
    ))
    .bind(filter.period_id)
    .bind(filter.status)
    .bind(filter.q)
    .fetch_one(db)
    .await?;
    Ok((items, total))
}

/// Semua pendaftar sesuai saringan untuk ekspor, terlama dulu, paling banyak `limit` baris.
pub async fn list_all(
    db: &PgPool,
    filter: &ListFilter<'_>,
    limit: i64,
) -> sqlx::Result<Vec<AdminRegistration>> {
    sqlx::query_as::<_, AdminRegistration>(concat!(
        registration_select!(),
        list_where!(),
        "ORDER BY created_at, id LIMIT $4"
    ))
    .bind(filter.period_id)
    .bind(filter.status)
    .bind(filter.q)
    .bind(limit)
    .fetch_all(db)
    .await
}

#[derive(Debug, Default, Serialize)]
pub struct StatusCounts {
    pub terdaftar: i64,
    pub hadir_te: i64,
    pub anggota: i64,
}

pub async fn counts(db: &PgPool, period_id: i64) -> sqlx::Result<StatusCounts> {
    let rows: Vec<(RegistrationStatus, i64)> = sqlx::query_as(
        "SELECT status, count(*) FROM registrations WHERE period_id = $1 GROUP BY status",
    )
    .bind(period_id)
    .fetch_all(db)
    .await?;
    let mut counts = StatusCounts::default();
    for (status, n) in rows {
        match status {
            RegistrationStatus::Terdaftar => counts.terdaftar = n,
            RegistrationStatus::HadirTe => counts.hadir_te = n,
            RegistrationStatus::Anggota => counts.anggota = n,
        }
    }
    Ok(counts)
}

pub async fn find(db: &PgPool, id: i64) -> sqlx::Result<Option<AdminRegistration>> {
    sqlx::query_as::<_, AdminRegistration>(concat!(registration_select!(), "WHERE id = $1"))
        .bind(id)
        .fetch_optional(db)
        .await
}

/// Ubah antara `terdaftar` dan `hadir_te`. Yang sudah `anggota` tidak tersentuh.
pub async fn set_attendance(
    db: &PgPool,
    id: i64,
    status: RegistrationStatus,
) -> sqlx::Result<bool> {
    let result = sqlx::query(
        "UPDATE registrations SET status = $2, updated_at = now()
         WHERE id = $1 AND status <> 'anggota'",
    )
    .bind(id)
    .bind(status)
    .execute(db)
    .await?;
    Ok(result.rows_affected() == 1)
}

pub enum AcceptOutcome {
    Accepted,
    NotFound,
    NotAttended,
}

/// Jadikan anggota dalam satu transaksi. Bila NIM sudah ada di `members`, data itu dipakai
/// (dan dipulihkan bila pernah dihapus); bila belum, anggota baru dibuat dari isian pendaftaran.
pub async fn accept(db: &PgPool, id: i64) -> sqlx::Result<AcceptOutcome> {
    let mut tx = db.begin().await?;
    // FOR UPDATE mengunci baris ini sampai transaksi selesai, supaya dua klik bersamaan
    // tidak membuat dua anggota.
    let status: Option<RegistrationStatus> =
        sqlx::query_scalar("SELECT status FROM registrations WHERE id = $1 FOR UPDATE")
            .bind(id)
            .fetch_optional(&mut *tx)
            .await?;
    match status {
        None => return Ok(AcceptOutcome::NotFound),
        Some(RegistrationStatus::HadirTe) => {}
        Some(_) => return Ok(AcceptOutcome::NotAttended),
    }

    let member_id: i64 = sqlx::query_scalar(
        "INSERT INTO members (nim, full_name, major, cohort_year, whatsapp, birth_day, birth_month)
         SELECT nim, full_name, major, cohort_year, whatsapp, birth_day, birth_month
         FROM registrations WHERE id = $1
         ON CONFLICT (nim) DO UPDATE SET
             -- Ulang tahun hanya mengisi yang masih kosong; data anggota yang ada tidak ditimpa.
             birth_day = CASE WHEN members.birth_month IS NULL
                              THEN EXCLUDED.birth_day ELSE members.birth_day END,
             birth_month = COALESCE(members.birth_month, EXCLUDED.birth_month),
             deleted_at = NULL, updated_at = now()
         RETURNING id",
    )
    .bind(id)
    .fetch_one(&mut *tx)
    .await?;

    sqlx::query(
        "UPDATE registrations SET status = 'anggota', member_id = $2, updated_at = now()
         WHERE id = $1",
    )
    .bind(id)
    .bind(member_id)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(AcceptOutcome::Accepted)
}

/// Hapus permanen, hanya yang masih `terdaftar` (untuk membuang isian iseng).
pub async fn delete_unprocessed(db: &PgPool, id: i64) -> sqlx::Result<bool> {
    let result = sqlx::query("DELETE FROM registrations WHERE id = $1 AND status = 'terdaftar'")
        .bind(id)
        .execute(db)
        .await?;
    Ok(result.rows_affected() == 1)
}
