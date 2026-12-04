//! Login admin: `POST /api/admin/auth/login`, `POST /logout`, `GET /me`.

use axum::{
    Json,
    extract::State,
    http::{HeaderMap, StatusCode, header::SET_COOKIE},
    response::IntoResponse,
};
use serde::Deserialize;

use crate::{
    AppState,
    error::AppError,
    extract::{ApiJson, session_token_from},
    repositories::{
        admin_users,
        sessions::{self, CurrentAdmin},
    },
    services::{admin_user::check_password, password, session_token},
};

#[derive(Deserialize)]
pub struct LoginInput {
    email: String,
    password: String,
}

pub async fn login(
    State(state): State<AppState>,
    ApiJson(input): ApiJson<LoginInput>,
) -> Result<impl IntoResponse, AppError> {
    let email = input.email.trim().to_lowercase();
    if email.is_empty() || input.password.is_empty() {
        return Err(AppError::InvalidInput("Email dan password wajib diisi."));
    }
    if state.login_limiter.is_blocked(&email) {
        return Err(AppError::TooManyAttempts);
    }

    let account = admin_users::find_by_email(&state.db, &email).await?;

    // Selalu cek satu hash, ada atau tidak akunnya, supaya lama balasan sama.
    let stored_hash = account.as_ref().map_or_else(
        || password::dummy_hash().to_owned(),
        |a| a.password_hash.clone(),
    );
    let typed = input.password;
    let matches = tokio::task::spawn_blocking(move || password::verify(&typed, &stored_hash))
        .await
        .map_err(|_| AppError::Internal("cek password gagal"))?;

    let account = match account {
        Some(a) if matches && a.is_active => a,
        _ => {
            state.login_limiter.record(&email);
            return Err(AppError::InvalidCredentials);
        }
    };
    state.login_limiter.reset(&email);

    sessions::delete_expired(&state.db).await?;
    let token = session_token::generate().map_err(|_| AppError::Internal("token acak gagal"))?;
    sessions::create(
        &state.db,
        &token.hash,
        account.id,
        session_token::SESSION_DAYS,
    )
    .await?;
    tracing::info!(admin_id = account.id, "admin login");

    let cookie = session_token::cookie(&token.token, state.config.cookie_secure);
    let profile = CurrentAdmin {
        id: account.id,
        full_name: account.full_name,
        email: account.email,
        role: account.role,
    };
    Ok(([(SET_COOKIE, cookie)], Json(profile)))
}

/// Selalu berhasil, juga bila belum login: hasil akhirnya sama, cookie sesi kosong.
pub async fn logout(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<impl IntoResponse, AppError> {
    if let Some(token) = session_token_from(&headers) {
        sessions::delete(&state.db, &session_token::hash(&token)).await?;
    }
    let cookie = session_token::clear_cookie(state.config.cookie_secure);
    Ok((StatusCode::NO_CONTENT, [(SET_COOKIE, cookie)]))
}

pub async fn me(admin: CurrentAdmin) -> Json<CurrentAdmin> {
    Json(admin)
}

#[derive(Deserialize)]
pub struct ChangePasswordInput {
    current_password: String,
    new_password: String,
}

/// Ganti password sendiri. Sesi lain (misalnya di HP yang hilang) ikut keluar.
pub async fn change_password(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    headers: HeaderMap,
    ApiJson(input): ApiJson<ChangePasswordInput>,
) -> Result<StatusCode, AppError> {
    check_password(&input.new_password)?;
    // Batas sama dengan login, supaya sesi yang tercuri tidak bisa dipakai menebak password.
    let limit_key = format!("ganti-password:{}", admin.id);
    if state.login_limiter.is_blocked(&limit_key) {
        return Err(AppError::TooManyAttempts);
    }

    let stored_hash = admin_users::password_hash(&state.db, admin.id)
        .await?
        .ok_or(AppError::Unauthorized)?;
    let typed = input.current_password;
    let new_password = input.new_password;
    let new_hash = tokio::task::spawn_blocking(move || {
        if password::verify(&typed, &stored_hash) {
            password::hash(&new_password).map(Some)
        } else {
            Ok(None)
        }
    })
    .await
    .map_err(|_| AppError::Internal("cek password gagal"))?
    .map_err(|_| AppError::Internal("hash password gagal"))?;

    let Some(new_hash) = new_hash else {
        state.login_limiter.record(&limit_key);
        return Err(AppError::WrongPassword);
    };
    state.login_limiter.reset(&limit_key);
    admin_users::set_password(&state.db, admin.id, &new_hash).await?;
    let token = session_token_from(&headers).ok_or(AppError::Unauthorized)?;
    sessions::delete_others(&state.db, admin.id, &session_token::hash(&token)).await?;
    tracing::info!(admin_id = admin.id, "password diganti");
    Ok(StatusCode::NO_CONTENT)
}
