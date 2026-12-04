use serde::{Deserialize, Serialize};
use sqlx::PgPool;

/// Sama dengan enum `admin_role` di database.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "admin_role", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum AdminRole {
    SuperAdmin,
    Kominfo,
    Pao,
    Komper,
    Manajerial,
    Pembinaan,
}

#[derive(Debug, sqlx::FromRow)]
pub struct AdminAccount {
    pub id: i64,
    pub full_name: String,
    pub email: String,
    pub password_hash: String,
    pub role: AdminRole,
    pub is_active: bool,
}

/// Email dibandingkan tanpa membedakan huruf besar, sama seperti indeks unik di database.
pub async fn find_by_email(db: &PgPool, email: &str) -> sqlx::Result<Option<AdminAccount>> {
    sqlx::query_as::<_, AdminAccount>(
        "SELECT id, full_name, email, password_hash, role, is_active
         FROM admin_users WHERE lower(email) = lower($1)",
    )
    .bind(email)
    .fetch_optional(db)
    .await
}

pub async fn has_active_super_admin(db: &PgPool) -> sqlx::Result<bool> {
    sqlx::query_scalar(
        "SELECT EXISTS (SELECT 1 FROM admin_users WHERE role = 'super_admin' AND is_active)",
    )
    .fetch_one(db)
    .await
}

pub async fn insert(
    db: &PgPool,
    full_name: &str,
    email: &str,
    password_hash: &str,
    role: AdminRole,
) -> sqlx::Result<i64> {
    sqlx::query_scalar(
        "INSERT INTO admin_users (full_name, email, password_hash, role)
         VALUES ($1, $2, $3, $4) RETURNING id",
    )
    .bind(full_name)
    .bind(email)
    .bind(password_hash)
    .bind(role)
    .fetch_one(db)
    .await
}

/// Akun seperti dikirim ke panel admin, tanpa hash password.
#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct AdminUser {
    pub id: i64,
    pub full_name: String,
    pub email: String,
    pub role: AdminRole,
    pub is_active: bool,
}

pub async fn list(db: &PgPool) -> sqlx::Result<Vec<AdminUser>> {
    sqlx::query_as(
        "SELECT id, full_name, email, role, is_active FROM admin_users
         ORDER BY is_active DESC, lower(full_name), id",
    )
    .fetch_all(db)
    .await
}

pub async fn find(db: &PgPool, id: i64) -> sqlx::Result<Option<AdminUser>> {
    sqlx::query_as("SELECT id, full_name, email, role, is_active FROM admin_users WHERE id = $1")
        .bind(id)
        .fetch_optional(db)
        .await
}

pub async fn password_hash(db: &PgPool, id: i64) -> sqlx::Result<Option<String>> {
    sqlx::query_scalar("SELECT password_hash FROM admin_users WHERE id = $1")
        .bind(id)
        .fetch_optional(db)
        .await
}

/// Jumlah super admin aktif selain akun `except_id`.
pub async fn other_active_super_admins(db: &PgPool, except_id: i64) -> sqlx::Result<i64> {
    sqlx::query_scalar(
        "SELECT count(*) FROM admin_users
         WHERE role = 'super_admin' AND is_active AND id <> $1",
    )
    .bind(except_id)
    .fetch_one(db)
    .await
}

pub async fn update(
    db: &PgPool,
    id: i64,
    full_name: &str,
    email: &str,
    role: AdminRole,
    is_active: bool,
) -> sqlx::Result<bool> {
    let result = sqlx::query(
        "UPDATE admin_users
         SET full_name = $2, email = $3, role = $4, is_active = $5, updated_at = now()
         WHERE id = $1",
    )
    .bind(id)
    .bind(full_name)
    .bind(email)
    .bind(role)
    .bind(is_active)
    .execute(db)
    .await?;
    Ok(result.rows_affected() == 1)
}

pub async fn set_password(db: &PgPool, id: i64, password_hash: &str) -> sqlx::Result<()> {
    sqlx::query("UPDATE admin_users SET password_hash = $2, updated_at = now() WHERE id = $1")
        .bind(id)
        .bind(password_hash)
        .execute(db)
        .await?;
    Ok(())
}
