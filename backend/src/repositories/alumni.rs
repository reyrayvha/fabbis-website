use serde::Serialize;
use sqlx::{PgConnection, PgPool};
use time::OffsetDateTime;

use crate::{repositories::comments::ReviewStatus, services::alumni::CleanAlumnus};

/// Nama indeks unik NIM alumni (migrasi 0004), untuk membedakan galat bentrok NIM.
pub const NIM_INDEX: &str = "alumni_nim_unik";

/// Yang tampil di halaman publik: nama dan angkatan; kota dan pekerjaan hanya bila diizinkan.
#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct PublicPerson {
    pub full_name: String,
    pub cohort_year: Option<i16>,
    /// Tidak dikirim sama sekali bila kosong atau tidak diizinkan.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub domicile: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub occupation: Option<String>,
}

/// Alumni disetujui yang bernama sama dengan kiriman menunggu (calon gabungan).
#[derive(Debug, Clone, Serialize, sqlx::FromRow)]
pub struct AlumnusMatch {
    pub id: i64,
    pub full_name: String,
    pub cohort_year: Option<i16>,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct AdminAlumnus {
    pub id: i64,
    pub full_name: String,
    pub cohort_year: Option<i16>,
    pub major: Option<String>,
    pub graduation_year: Option<i16>,
    pub nim: Option<String>,
    pub whatsapp: Option<String>,
    pub domicile: Option<String>,
    pub occupation: Option<String>,
    pub show_details: bool,
    pub status: ReviewStatus,
    pub self_submitted: bool,
    pub member_id: Option<i64>,
    #[serde(with = "time::serde::rfc3339")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    pub updated_at: OffsetDateTime,
    #[sqlx(skip)]
    pub matches: Vec<AlumnusMatch>,
}

pub async fn public_demisioner(db: &PgPool, limit: i64) -> sqlx::Result<Vec<PublicPerson>> {
    sqlx::query_as(
        "SELECT full_name, cohort_year, NULL::text AS domicile, NULL::text AS occupation
         FROM members
         WHERE status = 'demisioner' AND deleted_at IS NULL
         ORDER BY cohort_year DESC NULLS LAST, lower(full_name), id
         LIMIT $1",
    )
    .bind(limit)
    .fetch_all(db)
    .await
}

pub async fn public_alumni(db: &PgPool, limit: i64) -> sqlx::Result<Vec<PublicPerson>> {
    sqlx::query_as(
        "SELECT full_name, cohort_year,
                CASE WHEN show_details THEN domicile END AS domicile,
                CASE WHEN show_details THEN occupation END AS occupation
         FROM alumni
         WHERE deleted_at IS NULL AND status = 'disetujui'
         ORDER BY cohort_year DESC NULLS LAST, lower(full_name), id
         LIMIT $1",
    )
    .bind(limit)
    .fetch_all(db)
    .await
}

macro_rules! alumni_select {
    () => {
        "SELECT id, full_name, cohort_year, major, graduation_year, nim, whatsapp, domicile,
                occupation, show_details, status, self_submitted, member_id, created_at, updated_at
         FROM alumni "
    };
}
/// `$1` pencarian nama atau NIM yang sudah di-escape (boleh kosong), `$2` angkatan (boleh kosong),
/// `$3` status.
macro_rules! list_where {
    () => {
        "WHERE deleted_at IS NULL AND status = $3
           AND ($1::text IS NULL OR full_name ILIKE '%' || $1 || '%' OR nim LIKE $1 || '%')
           AND ($2::smallint IS NULL OR cohort_year = $2) "
    };
}

pub async fn list(
    db: &PgPool,
    q: Option<&str>,
    cohort_year: Option<i16>,
    status: ReviewStatus,
    limit: i64,
    offset: i64,
) -> sqlx::Result<(Vec<AdminAlumnus>, i64)> {
    // Kiriman menunggu: terlama dulu, supaya dicek berurutan.
    let mut items = sqlx::query_as::<_, AdminAlumnus>(concat!(
        alumni_select!(),
        list_where!(),
        "ORDER BY CASE WHEN $3 = 'menunggu'::review_status THEN created_at END,
                  cohort_year DESC NULLS LAST, lower(full_name), id
         LIMIT $4 OFFSET $5"
    ))
    .bind(q)
    .bind(cohort_year)
    .bind(status)
    .bind(limit)
    .bind(offset)
    .fetch_all(db)
    .await?;
    let total = sqlx::query_scalar(concat!("SELECT count(*) FROM alumni ", list_where!()))
        .bind(q)
        .bind(cohort_year)
        .bind(status)
        .fetch_one(db)
        .await?;
    attach_matches(db, &mut items).await?;
    Ok((items, total))
}

/// Isi `matches` untuk kiriman menunggu dalam satu query.
async fn attach_matches(db: &PgPool, items: &mut [AdminAlumnus]) -> sqlx::Result<()> {
    let ids: Vec<i64> = items
        .iter()
        .filter(|a| a.status == ReviewStatus::Menunggu)
        .map(|a| a.id)
        .collect();
    if ids.is_empty() {
        return Ok(());
    }
    let rows: Vec<(i64, i64, String, Option<i16>)> = sqlx::query_as(
        "SELECT p.id, a.id, a.full_name, a.cohort_year
         FROM alumni p
         JOIN alumni a ON lower(a.full_name) = lower(p.full_name)
                      AND a.status = 'disetujui' AND a.deleted_at IS NULL
         WHERE p.id = ANY($1)
         ORDER BY a.cohort_year DESC NULLS LAST, a.id",
    )
    .bind(&ids)
    .fetch_all(db)
    .await?;
    for (pending_id, id, full_name, cohort_year) in rows {
        if let Some(item) = items.iter_mut().find(|a| a.id == pending_id) {
            item.matches.push(AlumnusMatch {
                id,
                full_name,
                cohort_year,
            });
        }
    }
    Ok(())
}

pub async fn pending_count(db: &PgPool) -> sqlx::Result<i64> {
    sqlx::query_scalar(
        "SELECT count(*) FROM alumni WHERE status = 'menunggu' AND deleted_at IS NULL",
    )
    .fetch_one(db)
    .await
}

/// Semua alumni disetujui untuk ekspor, paling banyak `limit`.
pub async fn list_approved(db: &PgPool, limit: i64) -> sqlx::Result<Vec<AdminAlumnus>> {
    sqlx::query_as(concat!(
        alumni_select!(),
        "WHERE deleted_at IS NULL AND status = 'disetujui'
         ORDER BY cohort_year DESC NULLS LAST, lower(full_name), id LIMIT $1"
    ))
    .bind(limit)
    .fetch_all(db)
    .await
}

/// Alumni yang belum dihapus.
pub async fn find(db: &PgPool, id: i64) -> sqlx::Result<Option<AdminAlumnus>> {
    let mut found: Option<AdminAlumnus> = sqlx::query_as(concat!(
        alumni_select!(),
        "WHERE id = $1 AND deleted_at IS NULL"
    ))
    .bind(id)
    .fetch_optional(db)
    .await?;
    if let Some(item) = found.as_mut() {
        attach_matches(db, std::slice::from_mut(item)).await?;
    }
    Ok(found)
}

/// Asal data alumni: dibuat admin (langsung disetujui) atau dikirim sendiri (menunggu).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Source {
    Admin,
    SelfSubmitted,
}

pub async fn insert(
    conn: &mut PgConnection,
    a: &CleanAlumnus,
    member_id: Option<i64>,
    source: Source,
) -> sqlx::Result<i64> {
    let (status, self_submitted) = match source {
        Source::Admin => (ReviewStatus::Disetujui, false),
        Source::SelfSubmitted => (ReviewStatus::Menunggu, true),
    };
    sqlx::query_scalar(
        "INSERT INTO alumni (full_name, cohort_year, major, graduation_year, nim, whatsapp,
                             domicile, occupation, show_details, status, self_submitted, member_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         RETURNING id",
    )
    .bind(&a.full_name)
    .bind(a.cohort_year)
    .bind(a.major.as_deref())
    .bind(a.graduation_year)
    .bind(a.nim.as_deref())
    .bind(a.whatsapp.as_deref())
    .bind(a.domicile.as_deref())
    .bind(a.occupation.as_deref())
    .bind(a.show_details)
    .bind(status)
    .bind(self_submitted)
    .bind(member_id)
    .fetch_one(conn)
    .await
}

/// `approve`: kiriman menunggu sekaligus diterima.
pub async fn update(db: &PgPool, id: i64, a: &CleanAlumnus, approve: bool) -> sqlx::Result<bool> {
    let result = sqlx::query(
        "UPDATE alumni SET full_name = $2, cohort_year = $3, major = $4, graduation_year = $5,
                nim = $6, whatsapp = $7, domicile = $8, occupation = $9, show_details = $10,
                status = CASE WHEN $11 THEN 'disetujui'::review_status ELSE status END,
                updated_at = now()
         WHERE id = $1 AND deleted_at IS NULL",
    )
    .bind(id)
    .bind(&a.full_name)
    .bind(a.cohort_year)
    .bind(a.major.as_deref())
    .bind(a.graduation_year)
    .bind(a.nim.as_deref())
    .bind(a.whatsapp.as_deref())
    .bind(a.domicile.as_deref())
    .bind(a.occupation.as_deref())
    .bind(a.show_details)
    .bind(approve)
    .execute(db)
    .await?;
    Ok(result.rows_affected() == 1)
}

/// Gabungkan kiriman menunggu `from` ke alumni disetujui `into`: isian kiriman yang terisi
/// menggantikan isian lama (nama dan NIM lama tetap), lalu kiriman dihapus permanen.
/// `false` bila `from` bukan kiriman menunggu atau `into` bukan alumni disetujui.
pub async fn merge(db: &PgPool, from: i64, into: i64) -> sqlx::Result<bool> {
    let mut tx = db.begin().await?;
    let result = sqlx::query(
        "UPDATE alumni a SET
                cohort_year = COALESCE(p.cohort_year, a.cohort_year),
                major = COALESCE(p.major, a.major),
                graduation_year = COALESCE(p.graduation_year, a.graduation_year),
                whatsapp = COALESCE(p.whatsapp, a.whatsapp),
                domicile = COALESCE(p.domicile, a.domicile),
                occupation = COALESCE(p.occupation, a.occupation),
                show_details = p.show_details,
                updated_at = now()
         FROM alumni p
         WHERE a.id = $2 AND a.status = 'disetujui' AND a.deleted_at IS NULL
           AND p.id = $1 AND p.status = 'menunggu' AND p.deleted_at IS NULL
           AND a.id <> p.id
           -- Tahun lulus gabungan tidak boleh sebelum angkatan gabungan.
           AND (COALESCE(p.graduation_year, a.graduation_year) IS NULL
                OR COALESCE(p.cohort_year, a.cohort_year) IS NULL
                OR COALESCE(p.graduation_year, a.graduation_year)
                   >= COALESCE(p.cohort_year, a.cohort_year))",
    )
    .bind(from)
    .bind(into)
    .execute(&mut *tx)
    .await?;
    if result.rows_affected() != 1 {
        return Ok(false);
    }
    sqlx::query("DELETE FROM alumni WHERE id = $1")
        .bind(from)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(true)
}

/// Kiriman menunggu dihapus permanen (data pribadi yang ditolak tidak disimpan). Selain itu hapus
/// lunak; bila alumni berasal dari anggota yang masih berstatus alumni, status anggota itu kembali
/// menjadi demisioner (pernah jadi pengurus) atau aktif. `false` bila tidak ada.
pub async fn soft_delete(db: &PgPool, id: i64) -> sqlx::Result<bool> {
    let mut tx = db.begin().await?;
    let rejected = sqlx::query(
        "DELETE FROM alumni WHERE id = $1 AND status = 'menunggu' AND deleted_at IS NULL",
    )
    .bind(id)
    .execute(&mut *tx)
    .await?;
    if rejected.rows_affected() == 1 {
        tx.commit().await?;
        return Ok(true);
    }
    let row: Option<Option<i64>> = sqlx::query_scalar(
        "UPDATE alumni SET deleted_at = now(), updated_at = now()
         WHERE id = $1 AND deleted_at IS NULL
         RETURNING member_id",
    )
    .bind(id)
    .fetch_optional(&mut *tx)
    .await?;
    let Some(member_id) = row else {
        return Ok(false);
    };
    if let Some(member_id) = member_id {
        sqlx::query(
            "UPDATE members SET updated_at = now(),
                    status = CASE WHEN EXISTS (SELECT 1 FROM board_assignments ba
                                               WHERE ba.member_id = members.id)
                                  THEN 'demisioner'::member_status
                                  ELSE 'aktif'::member_status END
             WHERE id = $1 AND status = 'alumni'",
        )
        .bind(member_id)
        .execute(&mut *tx)
        .await?;
    }
    tx.commit().await?;
    Ok(true)
}
