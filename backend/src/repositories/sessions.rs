use serde::Serialize;
use sqlx::PgPool;

use super::admin_users::AdminRole;

/// Admin yang sedang login, seperti dikirim ke frontend.
#[derive(Debug, Clone, Serialize, sqlx::FromRow)]
pub struct CurrentAdmin {
    #[serde(skip)]
    pub id: i64,
    pub full_name: String,
    pub email: String,
    pub role: AdminRole,
}

pub async fn create(db: &PgPool, token_hash: &[u8], admin_id: i64, days: i32) -> sqlx::Result<()> {
    sqlx::query(
        "INSERT INTO sessions (token_hash, admin_id, expires_at)
         VALUES ($1, $2, now() + make_interval(days => $3))",
    )
    .bind(token_hash)
    .bind(admin_id)
    .bind(days)
    .execute(db)
    .await?;
    Ok(())
}

/// Sesi yang masih berlaku dan akunnya masih aktif.
pub async fn find_admin(db: &PgPool, token_hash: &[u8]) -> sqlx::Result<Option<CurrentAdmin>> {
    sqlx::query_as::<_, CurrentAdmin>(
        "SELECT a.id, a.full_name, a.email, a.role
         FROM sessions s JOIN admin_users a ON a.id = s.admin_id
         WHERE s.token_hash = $1 AND s.expires_at > now() AND a.is_active",
    )
    .bind(token_hash)
    .fetch_optional(db)
    .await
}

pub async fn delete(db: &PgPool, token_hash: &[u8]) -> sqlx::Result<()> {
    sqlx::query("DELETE FROM sessions WHERE token_hash = $1")
        .bind(token_hash)
        .execute(db)
        .await?;
    Ok(())
}

pub async fn delete_expired(db: &PgPool) -> sqlx::Result<()> {
    sqlx::query("DELETE FROM sessions WHERE expires_at <= now()")
        .execute(db)
        .await?;
    Ok(())
}

/// Hapus semua sesi satu akun, misalnya saat dinonaktifkan atau passwordnya diganti SA.
pub async fn delete_for_admin(db: &PgPool, admin_id: i64) -> sqlx::Result<()> {
    sqlx::query("DELETE FROM sessions WHERE admin_id = $1")
        .bind(admin_id)
        .execute(db)
        .await?;
    Ok(())
}

/// Hapus sesi lain milik akun itu; sesi `keep_hash` (yang sedang dipakai) tetap.
pub async fn delete_others(db: &PgPool, admin_id: i64, keep_hash: &[u8]) -> sqlx::Result<()> {
    sqlx::query("DELETE FROM sessions WHERE admin_id = $1 AND token_hash <> $2")
        .bind(admin_id)
        .bind(keep_hash)
        .execute(db)
        .await?;
    Ok(())
}
