use serde::Serialize;
use sqlx::PgPool;

use crate::services::birthday::Birthday;

/// Anggota tercatat sebagai atlet atau pengurus periode aktif (tampil di Tim).
macro_rules! in_team {
    () => {
        "(EXISTS (SELECT 1 FROM athletes a JOIN periods p ON p.id = a.period_id AND p.is_active
                  WHERE a.member_id = mb.id)
          OR EXISTS (SELECT 1 FROM board_assignments ba JOIN periods p ON p.id = ba.period_id
                     AND p.is_active WHERE ba.member_id = mb.id))"
    };
}

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct AdminBirthday {
    pub id: i64,
    pub full_name: String,
    pub photo_url: Option<String>,
    pub birth_day: i16,
    pub birth_month: i16,
    pub in_team: bool,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct MissingBirthday {
    pub id: i64,
    pub full_name: String,
}

/// Yang tampil di Beranda: nama dan foto saja, tanpa tanggal.
#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct PublicBirthday {
    pub full_name: String,
    pub photo_url: Option<String>,
}

/// Anggota aktif dan demisioner yang sudah mengisi ulang tahun, urut bulan lalu tanggal.
pub async fn list(db: &PgPool) -> sqlx::Result<Vec<AdminBirthday>> {
    sqlx::query_as::<_, AdminBirthday>(concat!(
        "SELECT mb.id, mb.full_name,
                CASE WHEN m.id IS NULL THEN NULL ELSE '/api/media/' || m.file_path END AS photo_url,
                mb.birth_day, mb.birth_month, ",
        in_team!(),
        " AS in_team
         FROM members mb LEFT JOIN media m ON m.id = mb.photo_id AND NOT m.is_private
         WHERE mb.deleted_at IS NULL AND mb.status IN ('aktif', 'demisioner')
           AND mb.birth_month IS NOT NULL
         ORDER BY mb.birth_month, mb.birth_day, lower(mb.full_name)"
    ))
    .fetch_all(db)
    .await
}

/// Anggota aktif yang belum mengisi ulang tahun, urut nama.
pub async fn missing(db: &PgPool) -> sqlx::Result<Vec<MissingBirthday>> {
    sqlx::query_as::<_, MissingBirthday>(
        "SELECT id, full_name FROM members
         WHERE deleted_at IS NULL AND status = 'aktif' AND birth_month IS NULL
         ORDER BY lower(full_name), id",
    )
    .fetch_all(db)
    .await
}

/// Orang di Tim yang berulang tahun pada salah satu `days`.
pub async fn today_in_team(db: &PgPool, days: &[Birthday]) -> sqlx::Result<Vec<PublicBirthday>> {
    let months: Vec<i16> = days.iter().map(|b| b.month).collect();
    let dates: Vec<i16> = days.iter().map(|b| b.day).collect();
    sqlx::query_as::<_, PublicBirthday>(concat!(
        "SELECT mb.full_name,
                CASE WHEN m.id IS NULL THEN NULL ELSE '/api/media/' || m.file_path END AS photo_url
         FROM members mb LEFT JOIN media m ON m.id = mb.photo_id AND NOT m.is_private
         WHERE mb.deleted_at IS NULL AND mb.status IN ('aktif', 'demisioner')
           AND (mb.birth_month, mb.birth_day) IN
               (SELECT * FROM unnest($1::smallint[], $2::smallint[]))
           AND ",
        in_team!(),
        " ORDER BY lower(mb.full_name), mb.id"
    ))
    .bind(months)
    .bind(dates)
    .fetch_all(db)
    .await
}
