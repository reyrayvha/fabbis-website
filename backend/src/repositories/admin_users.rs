use serde::Serialize;
use sqlx::PgPool;

/// Sama dengan enum `admin_role` di database.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, sqlx::Type)]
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
