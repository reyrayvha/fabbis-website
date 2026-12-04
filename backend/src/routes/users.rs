//! Akun admin: daftar, tambah, ubah, nonaktifkan. Hanya super admin.
//! Ganti password sendiri ada di `auth::change_password`.

use axum::{Json, extract::State, http::StatusCode};
use serde::{Deserialize, Serialize};

use crate::{
    AppState,
    error::AppError,
    extract::{ApiJson, ApiPath},
    repositories::{
        admin_users::{self as repo, AdminRole, AdminUser},
        sessions::{self, CurrentAdmin},
    },
    services::{
        admin_user::{check_password, clean_email, clean_name},
        password,
    },
};

const EMAIL_TAKEN: AppError = AppError::Conflict {
    code: "email_taken",
    message: "Email itu sudah dipakai akun lain.",
};
const CANNOT_CHANGE_SELF: AppError = AppError::Conflict {
    code: "cannot_change_self",
    message: "Role dan status akunmu sendiri tidak bisa diubah. Minta super admin lain.",
};
const LAST_SUPER_ADMIN: AppError = AppError::Conflict {
    code: "last_super_admin",
    message: "Harus ada paling sedikit satu super admin aktif.",
};

#[derive(Serialize)]
pub struct UserList {
    data: Vec<AdminUser>,
}

pub async fn list(
    State(state): State<AppState>,
    admin: CurrentAdmin,
) -> Result<Json<UserList>, AppError> {
    admin.require_super_admin()?;
    Ok(Json(UserList {
        data: repo::list(&state.db).await?,
    }))
}

#[derive(Deserialize)]
pub struct CreateInput {
    full_name: String,
    email: String,
    role: AdminRole,
    password: String,
}

pub async fn create(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiJson(input): ApiJson<CreateInput>,
) -> Result<(StatusCode, Json<AdminUser>), AppError> {
    admin.require_super_admin()?;
    let name = clean_name(&input.full_name)?;
    let email = clean_email(&input.email)?;
    check_password(&input.password)?;
    let hash = hash_password(input.password).await?;

    let id = match repo::insert(&state.db, &name, &email, &hash, input.role).await {
        Ok(id) => id,
        Err(err) if is_unique_violation(&err) => return Err(EMAIL_TAKEN),
        Err(err) => return Err(err.into()),
    };
    tracing::info!(admin_id = admin.id, user_id = id, "akun admin dibuat");
    Ok((StatusCode::CREATED, Json(find_or_404(&state, id).await?)))
}

/// Field yang tidak dikirim tidak berubah.
#[derive(Deserialize)]
pub struct UpdateInput {
    full_name: Option<String>,
    email: Option<String>,
    role: Option<AdminRole>,
    is_active: Option<bool>,
    password: Option<String>,
}

pub async fn update(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
    ApiJson(input): ApiJson<UpdateInput>,
) -> Result<Json<AdminUser>, AppError> {
    admin.require_super_admin()?;
    let current = find_or_404(&state, id).await?;

    let name = match input.full_name {
        Some(raw) => clean_name(&raw)?,
        None => current.full_name.clone(),
    };
    let email = match input.email {
        Some(raw) => clean_email(&raw)?,
        None => current.email.clone(),
    };
    let role = input.role.unwrap_or(current.role);
    let is_active = input.is_active.unwrap_or(current.is_active);
    if let Some(new_password) = &input.password {
        check_password(new_password)?;
    }
    check_role_change(&state, &admin, &current, role, is_active).await?;

    match repo::update(&state.db, id, &name, &email, role, is_active).await {
        Ok(true) => {}
        Ok(false) => return Err(AppError::NotFound),
        Err(err) if is_unique_violation(&err) => return Err(EMAIL_TAKEN),
        Err(err) => return Err(err.into()),
    }

    let password_changed = if let Some(new_password) = input.password {
        let hash = hash_password(new_password).await?;
        repo::set_password(&state.db, id, &hash).await?;
        true
    } else {
        false
    };
    // Sesi lama tidak boleh tetap berlaku setelah akun dimatikan atau passwordnya direset.
    if !is_active || password_changed {
        sessions::delete_for_admin(&state.db, id).await?;
    }
    tracing::info!(
        admin_id = admin.id,
        user_id = id,
        password_changed,
        "akun admin diubah"
    );
    Ok(Json(find_or_404(&state, id).await?))
}

/// `DELETE` berarti menonaktifkan: akun tetap ada (riwayat unggahan tetap tercatat), tapi tidak bisa login.
pub async fn deactivate(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
) -> Result<StatusCode, AppError> {
    admin.require_super_admin()?;
    let current = find_or_404(&state, id).await?;
    check_role_change(&state, &admin, &current, current.role, false).await?;
    repo::update(
        &state.db,
        id,
        &current.full_name,
        &current.email,
        current.role,
        false,
    )
    .await?;
    sessions::delete_for_admin(&state.db, id).await?;
    tracing::info!(
        admin_id = admin.id,
        user_id = id,
        "akun admin dinonaktifkan"
    );
    Ok(StatusCode::NO_CONTENT)
}

/// Cegah super admin mengunci dirinya sendiri, dan cegah situs tanpa super admin aktif.
async fn check_role_change(
    state: &AppState,
    admin: &CurrentAdmin,
    current: &AdminUser,
    role: AdminRole,
    is_active: bool,
) -> Result<(), AppError> {
    let changes_access = role != current.role || is_active != current.is_active;
    if !changes_access {
        return Ok(());
    }
    if current.id == admin.id {
        return Err(CANNOT_CHANGE_SELF);
    }
    let was_super_admin = current.role == AdminRole::SuperAdmin && current.is_active;
    let stays_super_admin = role == AdminRole::SuperAdmin && is_active;
    if was_super_admin
        && !stays_super_admin
        && repo::other_active_super_admins(&state.db, current.id).await? == 0
    {
        return Err(LAST_SUPER_ADMIN);
    }
    Ok(())
}

async fn hash_password(password: String) -> Result<String, AppError> {
    tokio::task::spawn_blocking(move || password::hash(&password))
        .await
        .map_err(|_| AppError::Internal("hash password gagal"))?
        .map_err(|_| AppError::Internal("hash password gagal"))
}

fn is_unique_violation(err: &sqlx::Error) -> bool {
    err.as_database_error()
        .is_some_and(|e| e.is_unique_violation())
}

async fn find_or_404(state: &AppState, id: i64) -> Result<AdminUser, AppError> {
    repo::find(&state.db, id).await?.ok_or(AppError::NotFound)
}
