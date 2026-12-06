use serde::{Deserialize, Serialize};
use sqlx::{PgConnection, PgPool};
use time::OffsetDateTime;

use crate::services::member::CleanMember;

/// Sama dengan enum `member_status` di database (migrasi 0001, `demisioner` sejak 0004).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "member_status", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum MemberStatus {
    #[default]
    Aktif,
    Demisioner,
    Alumni,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct AdminMember {
    pub id: i64,
    pub nim: Option<String>,
    pub full_name: String,
    pub major: String,
    pub cohort_year: Option<i16>,
    pub whatsapp: Option<String>,
    pub photo_id: Option<i64>,
    pub photo_url: Option<String>,
    pub status: MemberStatus,
    pub graduation_year: Option<i16>,
    pub instagram: Option<String>,
    pub tiktok: Option<String>,
    pub birth_day: Option<i16>,
    pub birth_month: Option<i16>,
    /// Pernah tercatat di susunan pengurus periode mana pun (syarat demisioner).
    pub was_board: bool,
    #[serde(with = "time::serde::rfc3339")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    pub updated_at: OffsetDateTime,
}

/// Isian lengkap untuk menyimpan anggota.
pub struct MemberRecord<'a> {
    pub clean: &'a CleanMember,
    pub photo_id: Option<i64>,
    pub status: MemberStatus,
}

macro_rules! member_select {
    () => {
        "SELECT mb.id, mb.nim, mb.full_name, mb.major, mb.cohort_year, mb.whatsapp, mb.photo_id,
                CASE WHEN m.id IS NULL THEN NULL ELSE '/api/media/' || m.file_path END AS photo_url,
                mb.status, mb.graduation_year, mb.instagram, mb.tiktok, mb.birth_day, mb.birth_month,
                EXISTS (SELECT 1 FROM board_assignments ba WHERE ba.member_id = mb.id) AS was_board,
                mb.created_at, mb.updated_at
         FROM members mb LEFT JOIN media m ON m.id = mb.photo_id AND NOT m.is_private "
    };
}
/// `$1` status (boleh kosong), `$2` pencarian nama atau NIM yang sudah di-escape (boleh kosong).
macro_rules! list_where {
    () => {
        "WHERE mb.deleted_at IS NULL
           AND ($1::member_status IS NULL OR mb.status = $1)
           AND ($2::text IS NULL OR mb.full_name ILIKE '%' || $2 || '%' OR mb.nim LIKE $2 || '%') "
    };
}

pub async fn list(
    db: &PgPool,
    status: Option<MemberStatus>,
    q: Option<&str>,
    limit: i64,
    offset: i64,
) -> sqlx::Result<(Vec<AdminMember>, i64)> {
    let items = sqlx::query_as::<_, AdminMember>(concat!(
        member_select!(),
        list_where!(),
        "ORDER BY lower(mb.full_name), mb.id LIMIT $3 OFFSET $4"
    ))
    .bind(status)
    .bind(q)
    .bind(limit)
    .bind(offset)
    .fetch_all(db)
    .await?;

    let total = sqlx::query_scalar(concat!("SELECT count(*) FROM members mb ", list_where!()))
        .bind(status)
        .bind(q)
        .fetch_one(db)
        .await?;
    Ok((items, total))
}

/// Anggota yang belum dihapus.
pub async fn find(db: &PgPool, id: i64) -> sqlx::Result<Option<AdminMember>> {
    sqlx::query_as::<_, AdminMember>(concat!(
        member_select!(),
        "WHERE mb.id = $1 AND mb.deleted_at IS NULL"
    ))
    .bind(id)
    .fetch_optional(db)
    .await
}

/// Simpan anggota baru. Bila NIM milik anggota yang pernah dihapus, baris itu dipulihkan dengan
/// isian baru. `None` berarti NIM sudah dipakai anggota lain yang masih ada.
pub async fn insert(db: &PgPool, m: &MemberRecord<'_>) -> sqlx::Result<Option<i64>> {
    sqlx::query_scalar(
        "INSERT INTO members (nim, full_name, major, cohort_year, whatsapp, photo_id, status,
                              graduation_year, instagram, tiktok, birth_day, birth_month)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT (nim) DO UPDATE SET
             full_name = EXCLUDED.full_name, major = EXCLUDED.major,
             cohort_year = EXCLUDED.cohort_year, whatsapp = EXCLUDED.whatsapp,
             photo_id = EXCLUDED.photo_id, status = EXCLUDED.status,
             graduation_year = EXCLUDED.graduation_year, instagram = EXCLUDED.instagram,
             tiktok = EXCLUDED.tiktok, birth_day = EXCLUDED.birth_day,
             birth_month = EXCLUDED.birth_month, deleted_at = NULL, updated_at = now()
         WHERE members.deleted_at IS NOT NULL
         RETURNING id",
    )
    .bind(m.clean.nim.as_deref())
    .bind(&m.clean.full_name)
    .bind(&m.clean.major)
    .bind(m.clean.cohort_year)
    .bind(m.clean.whatsapp.as_deref())
    .bind(m.photo_id)
    .bind(m.status)
    .bind(m.clean.graduation_year)
    .bind(m.clean.instagram.as_deref())
    .bind(m.clean.tiktok.as_deref())
    .bind(m.clean.birthday.map(|b| b.day))
    .bind(m.clean.birthday.map(|b| b.month))
    .fetch_optional(db)
    .await
}

pub async fn update(db: &PgPool, id: i64, m: &MemberRecord<'_>) -> sqlx::Result<bool> {
    let result = sqlx::query(
        "UPDATE members SET nim = $2, full_name = $3, major = $4, cohort_year = $5, whatsapp = $6,
                photo_id = $7, status = $8, graduation_year = $9, instagram = $10, tiktok = $11,
                birth_day = $12, birth_month = $13, updated_at = now()
         WHERE id = $1 AND deleted_at IS NULL",
    )
    .bind(id)
    .bind(m.clean.nim.as_deref())
    .bind(&m.clean.full_name)
    .bind(&m.clean.major)
    .bind(m.clean.cohort_year)
    .bind(m.clean.whatsapp.as_deref())
    .bind(m.photo_id)
    .bind(m.status)
    .bind(m.clean.graduation_year)
    .bind(m.clean.instagram.as_deref())
    .bind(m.clean.tiktok.as_deref())
    .bind(m.clean.birthday.map(|b| b.day))
    .bind(m.clean.birthday.map(|b| b.month))
    .execute(db)
    .await?;
    Ok(result.rows_affected() == 1)
}

pub async fn soft_delete(db: &PgPool, id: i64) -> sqlx::Result<bool> {
    let result = sqlx::query(
        "UPDATE members SET deleted_at = now(), updated_at = now()
         WHERE id = $1 AND deleted_at IS NULL",
    )
    .bind(id)
    .execute(db)
    .await?;
    Ok(result.rows_affected() == 1)
}

/// Kunci anggota yang belum dihapus sampai transaksi selesai.
pub async fn lock(conn: &mut PgConnection, id: i64) -> sqlx::Result<Option<AdminMember>> {
    sqlx::query_as::<_, AdminMember>(concat!(
        member_select!(),
        "WHERE mb.id = $1 AND mb.deleted_at IS NULL FOR UPDATE OF mb"
    ))
    .bind(id)
    .fetch_optional(conn)
    .await
}

/// Ubah status menjadi alumni beserta angkatan dan tahun lulusnya.
pub async fn set_alumni(
    conn: &mut PgConnection,
    id: i64,
    cohort_year: Option<i16>,
    graduation_year: Option<i16>,
) -> sqlx::Result<()> {
    sqlx::query(
        "UPDATE members SET status = 'alumni', cohort_year = $2, graduation_year = $3,
                updated_at = now()
         WHERE id = $1",
    )
    .bind(id)
    .bind(cohort_year)
    .bind(graduation_year)
    .execute(conn)
    .await?;
    Ok(())
}
