use serde::Serialize;
use sqlx::PgPool;

use crate::services::organization::CleanUnit;

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct Unit {
    pub id: i64,
    pub code: String,
    pub short_name: String,
    pub name: String,
    pub description: String,
    pub main_duty: String,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct Position {
    pub id: i64,
    pub unit_id: i64,
    pub name: String,
    pub sort_order: i16,
}

macro_rules! unit_select {
    () => {
        "SELECT id, code, short_name, name, description, main_duty FROM units "
    };
}

pub async fn list_units(db: &PgPool) -> sqlx::Result<Vec<Unit>> {
    sqlx::query_as(concat!(unit_select!(), "ORDER BY sort_order, id"))
        .fetch_all(db)
        .await
}

pub async fn find_unit(db: &PgPool, id: i64) -> sqlx::Result<Option<Unit>> {
    sqlx::query_as(concat!(unit_select!(), "WHERE id = $1"))
        .bind(id)
        .fetch_optional(db)
        .await
}

pub async fn find_unit_by_code(db: &PgPool, code: &str) -> sqlx::Result<Option<Unit>> {
    sqlx::query_as(concat!(unit_select!(), "WHERE code = $1"))
        .bind(code)
        .fetch_optional(db)
        .await
}

pub async fn update_unit(db: &PgPool, id: i64, u: &CleanUnit) -> sqlx::Result<bool> {
    let result = sqlx::query(
        "UPDATE units SET short_name = $2, name = $3, description = $4, main_duty = $5
         WHERE id = $1",
    )
    .bind(id)
    .bind(&u.short_name)
    .bind(&u.name)
    .bind(&u.description)
    .bind(&u.main_duty)
    .execute(db)
    .await?;
    Ok(result.rows_affected() == 1)
}

// ---------- Jabatan ----------

macro_rules! position_select {
    () => {
        "SELECT id, unit_id, name, sort_order FROM positions "
    };
}

/// Semua jabatan, urut per unit lalu `sort_order` dan nama.
pub async fn list_positions(db: &PgPool) -> sqlx::Result<Vec<Position>> {
    sqlx::query_as(concat!(
        position_select!(),
        "ORDER BY unit_id, sort_order, name"
    ))
    .fetch_all(db)
    .await
}

pub async fn find_position(db: &PgPool, id: i64) -> sqlx::Result<Option<Position>> {
    sqlx::query_as(concat!(position_select!(), "WHERE id = $1"))
        .bind(id)
        .fetch_optional(db)
        .await
}

pub async fn insert_position(
    db: &PgPool,
    unit_id: i64,
    name: &str,
    sort_order: i16,
) -> sqlx::Result<i64> {
    sqlx::query_scalar(
        "INSERT INTO positions (unit_id, name, sort_order) VALUES ($1, $2, $3) RETURNING id",
    )
    .bind(unit_id)
    .bind(name)
    .bind(sort_order)
    .fetch_one(db)
    .await
}

pub async fn update_position(
    db: &PgPool,
    id: i64,
    name: &str,
    sort_order: i16,
) -> sqlx::Result<bool> {
    let result = sqlx::query("UPDATE positions SET name = $2, sort_order = $3 WHERE id = $1")
        .bind(id)
        .bind(name)
        .bind(sort_order)
        .execute(db)
        .await?;
    Ok(result.rows_affected() == 1)
}

/// Gagal dengan pelanggaran foreign key bila jabatan masih dipakai di `board_assignments`.
pub async fn delete_position(db: &PgPool, id: i64) -> sqlx::Result<bool> {
    let result = sqlx::query("DELETE FROM positions WHERE id = $1")
        .bind(id)
        .execute(db)
        .await?;
    Ok(result.rows_affected() == 1)
}

// ---------- Susunan pengurus ----------

/// Satu pengurus untuk publik: id anggota (untuk menyatukan kartu dengan atlet), nama, foto, dan jabatan.
#[derive(Debug, sqlx::FromRow)]
pub struct PublicBoardRow {
    pub unit_id: i64,
    pub member_id: i64,
    pub full_name: String,
    pub photo_url: Option<String>,
    pub position: String,
    pub instagram: Option<String>,
    pub tiktok: Option<String>,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct AdminBoardItem {
    pub position_id: i64,
    pub member_id: i64,
    pub full_name: String,
    pub major: String,
    pub photo_url: Option<String>,
}

macro_rules! board_from {
    () => {
        " FROM board_assignments b
          JOIN positions p ON p.id = b.position_id
          JOIN members mb ON mb.id = b.member_id AND mb.deleted_at IS NULL
          LEFT JOIN media m ON m.id = mb.photo_id AND NOT m.is_private "
    };
}
macro_rules! photo_url {
    () => {
        " CASE WHEN m.id IS NULL THEN NULL ELSE '/api/media/' || m.file_path END AS photo_url "
    };
}

/// Pengurus satu periode, bisa dibatasi satu unit. Urut jabatan lalu nama.
pub async fn public_board(
    db: &PgPool,
    period_id: i64,
    unit_id: Option<i64>,
) -> sqlx::Result<Vec<PublicBoardRow>> {
    sqlx::query_as(concat!(
        "SELECT p.unit_id, mb.id AS member_id, mb.full_name,",
        photo_url!(),
        ", p.name AS position, mb.instagram, mb.tiktok",
        board_from!(),
        "WHERE b.period_id = $1 AND ($2::bigint IS NULL OR p.unit_id = $2)
         ORDER BY p.sort_order, p.name, lower(mb.full_name), mb.id"
    ))
    .bind(period_id)
    .bind(unit_id)
    .fetch_all(db)
    .await
}

macro_rules! admin_board_select {
    () => {
        concat!(
            "SELECT b.position_id, b.member_id, mb.full_name, mb.major,",
            photo_url!(),
            board_from!()
        )
    };
}

pub async fn admin_board(db: &PgPool, period_id: i64) -> sqlx::Result<Vec<AdminBoardItem>> {
    sqlx::query_as(concat!(
        admin_board_select!(),
        "WHERE b.period_id = $1 ORDER BY p.unit_id, p.sort_order, lower(mb.full_name), mb.id"
    ))
    .bind(period_id)
    .fetch_all(db)
    .await
}

pub async fn find_board_item(
    db: &PgPool,
    period_id: i64,
    position_id: i64,
    member_id: i64,
) -> sqlx::Result<Option<AdminBoardItem>> {
    sqlx::query_as(concat!(
        admin_board_select!(),
        "WHERE b.period_id = $1 AND b.position_id = $2 AND b.member_id = $3"
    ))
    .bind(period_id)
    .bind(position_id)
    .bind(member_id)
    .fetch_optional(db)
    .await
}

/// `false` bila anggota itu sudah di jabatan itu pada periode yang sama.
pub async fn insert_board(
    db: &PgPool,
    period_id: i64,
    position_id: i64,
    member_id: i64,
) -> sqlx::Result<bool> {
    let result = sqlx::query(
        "INSERT INTO board_assignments (period_id, position_id, member_id) VALUES ($1, $2, $3)
         ON CONFLICT DO NOTHING",
    )
    .bind(period_id)
    .bind(position_id)
    .bind(member_id)
    .execute(db)
    .await?;
    Ok(result.rows_affected() == 1)
}

pub async fn delete_board(
    db: &PgPool,
    period_id: i64,
    position_id: i64,
    member_id: i64,
) -> sqlx::Result<bool> {
    let result = sqlx::query(
        "DELETE FROM board_assignments
         WHERE period_id = $1 AND position_id = $2 AND member_id = $3",
    )
    .bind(period_id)
    .bind(position_id)
    .bind(member_id)
    .execute(db)
    .await?;
    Ok(result.rows_affected() == 1)
}
