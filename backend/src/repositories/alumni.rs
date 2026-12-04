use serde::Serialize;
use sqlx::{PgConnection, PgPool};
use time::OffsetDateTime;

use crate::services::alumni::CleanAlumnus;

/// Nama indeks unik NIM alumni (migrasi 0004), untuk membedakan galat bentrok NIM.
pub const NIM_INDEX: &str = "alumni_nim_unik";

/// Yang tampil di halaman publik: hanya nama dan angkatan.
#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct PublicPerson {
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
    pub member_id: Option<i64>,
    #[serde(with = "time::serde::rfc3339")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    pub updated_at: OffsetDateTime,
}

pub async fn public_demisioner(db: &PgPool, limit: i64) -> sqlx::Result<Vec<PublicPerson>> {
    sqlx::query_as(
        "SELECT full_name, cohort_year FROM members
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
        "SELECT full_name, cohort_year FROM alumni
         WHERE deleted_at IS NULL
         ORDER BY cohort_year DESC NULLS LAST, lower(full_name), id
         LIMIT $1",
    )
    .bind(limit)
    .fetch_all(db)
    .await
}

macro_rules! alumni_select {
    () => {
        "SELECT id, full_name, cohort_year, major, graduation_year, nim, whatsapp, member_id,
                created_at, updated_at
         FROM alumni "
    };
}
/// `$1` pencarian nama atau NIM yang sudah di-escape (boleh kosong), `$2` angkatan (boleh kosong).
macro_rules! list_where {
    () => {
        "WHERE deleted_at IS NULL
           AND ($1::text IS NULL OR full_name ILIKE '%' || $1 || '%' OR nim LIKE $1 || '%')
           AND ($2::smallint IS NULL OR cohort_year = $2) "
    };
}

pub async fn list(
    db: &PgPool,
    q: Option<&str>,
    cohort_year: Option<i16>,
    limit: i64,
    offset: i64,
) -> sqlx::Result<(Vec<AdminAlumnus>, i64)> {
    let items = sqlx::query_as::<_, AdminAlumnus>(concat!(
        alumni_select!(),
        list_where!(),
        "ORDER BY cohort_year DESC NULLS LAST, lower(full_name), id LIMIT $3 OFFSET $4"
    ))
    .bind(q)
    .bind(cohort_year)
    .bind(limit)
    .bind(offset)
    .fetch_all(db)
    .await?;
    let total = sqlx::query_scalar(concat!("SELECT count(*) FROM alumni ", list_where!()))
        .bind(q)
        .bind(cohort_year)
        .fetch_one(db)
        .await?;
    Ok((items, total))
}

/// Alumni yang belum dihapus.
pub async fn find(db: &PgPool, id: i64) -> sqlx::Result<Option<AdminAlumnus>> {
    sqlx::query_as(concat!(
        alumni_select!(),
        "WHERE id = $1 AND deleted_at IS NULL"
    ))
    .bind(id)
    .fetch_optional(db)
    .await
}

pub async fn insert(
    conn: &mut PgConnection,
    a: &CleanAlumnus,
    member_id: Option<i64>,
) -> sqlx::Result<i64> {
    sqlx::query_scalar(
        "INSERT INTO alumni (full_name, cohort_year, major, graduation_year, nim, whatsapp,
                             member_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id",
    )
    .bind(&a.full_name)
    .bind(a.cohort_year)
    .bind(a.major.as_deref())
    .bind(a.graduation_year)
    .bind(a.nim.as_deref())
    .bind(a.whatsapp.as_deref())
    .bind(member_id)
    .fetch_one(conn)
    .await
}

pub async fn update(db: &PgPool, id: i64, a: &CleanAlumnus) -> sqlx::Result<bool> {
    let result = sqlx::query(
        "UPDATE alumni SET full_name = $2, cohort_year = $3, major = $4, graduation_year = $5,
                nim = $6, whatsapp = $7, updated_at = now()
         WHERE id = $1 AND deleted_at IS NULL",
    )
    .bind(id)
    .bind(&a.full_name)
    .bind(a.cohort_year)
    .bind(a.major.as_deref())
    .bind(a.graduation_year)
    .bind(a.nim.as_deref())
    .bind(a.whatsapp.as_deref())
    .execute(db)
    .await?;
    Ok(result.rows_affected() == 1)
}

/// Hapus lunak. Bila alumni berasal dari anggota yang masih berstatus alumni, status anggota itu
/// kembali menjadi demisioner (pernah jadi pengurus) atau aktif. `false` bila tidak ada.
pub async fn soft_delete(db: &PgPool, id: i64) -> sqlx::Result<bool> {
    let mut tx = db.begin().await?;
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
