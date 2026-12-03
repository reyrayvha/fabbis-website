//! Jadwal latihan: daftar publik dan pengelolaan oleh admin (SA dan KOMINFO).

use axum::{Json, extract::State, http::StatusCode};
use serde::Deserialize;

use crate::{
    AppState,
    error::AppError,
    extract::{ApiJson, ApiPath, double_option},
    repositories::{
        schedules::{self as repo, AdminSchedule, PublicSchedule},
        sessions::CurrentAdmin,
    },
    services::schedule::{parse_hhmm, validate},
};

pub async fn list_public(
    State(state): State<AppState>,
) -> Result<Json<Vec<PublicSchedule>>, AppError> {
    Ok(Json(repo::list_public(&state.db).await?))
}

pub async fn list_admin(
    State(state): State<AppState>,
    admin: CurrentAdmin,
) -> Result<Json<Vec<AdminSchedule>>, AppError> {
    admin.require(&[])?;
    Ok(Json(repo::list_admin(&state.db).await?))
}

#[derive(Deserialize)]
pub struct CreateInput {
    day_of_week: i16,
    starts_at: String,
    ends_at: String,
    location: String,
    #[serde(default)]
    note: Option<String>,
    #[serde(default)]
    is_active: Option<bool>,
}

pub async fn create(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiJson(input): ApiJson<CreateInput>,
) -> Result<(StatusCode, Json<AdminSchedule>), AppError> {
    admin.require(&[])?;
    let clean = validate(
        input.day_of_week,
        parse_hhmm(&input.starts_at)?,
        parse_hhmm(&input.ends_at)?,
        &input.location,
        input.note.as_deref(),
    )?;
    let id = repo::insert(&state.db, &clean, input.is_active.unwrap_or(true)).await?;
    tracing::info!(admin_id = admin.id, schedule_id = id, "jadwal dibuat");
    Ok((StatusCode::CREATED, Json(find_or_404(&state, id).await?)))
}

/// Field yang tidak dikirim tidak berubah. `note: null` mengosongkan catatan.
#[derive(Deserialize)]
pub struct UpdateInput {
    day_of_week: Option<i16>,
    starts_at: Option<String>,
    ends_at: Option<String>,
    location: Option<String>,
    #[serde(default, deserialize_with = "double_option")]
    note: Option<Option<String>>,
    is_active: Option<bool>,
}

pub async fn update(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
    ApiJson(input): ApiJson<UpdateInput>,
) -> Result<Json<AdminSchedule>, AppError> {
    admin.require(&[])?;
    let current = find_or_404(&state, id).await?;
    let starts_at = match input.starts_at {
        Some(s) => parse_hhmm(&s)?,
        None => current.starts_at,
    };
    let ends_at = match input.ends_at {
        Some(s) => parse_hhmm(&s)?,
        None => current.ends_at,
    };
    let note = input.note.unwrap_or(current.note);
    let clean = validate(
        input.day_of_week.unwrap_or(current.day_of_week),
        starts_at,
        ends_at,
        input.location.as_deref().unwrap_or(&current.location),
        note.as_deref(),
    )?;
    let is_active = input.is_active.unwrap_or(current.is_active);
    if !repo::update(&state.db, id, &clean, is_active).await? {
        return Err(AppError::NotFound);
    }
    tracing::info!(admin_id = admin.id, schedule_id = id, "jadwal diubah");
    Ok(Json(find_or_404(&state, id).await?))
}

pub async fn remove(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
) -> Result<StatusCode, AppError> {
    admin.require(&[])?;
    if !repo::delete(&state.db, id).await? {
        return Err(AppError::NotFound);
    }
    tracing::info!(admin_id = admin.id, schedule_id = id, "jadwal dihapus");
    Ok(StatusCode::NO_CONTENT)
}

async fn find_or_404(state: &AppState, id: i64) -> Result<AdminSchedule, AppError> {
    repo::find(&state.db, id).await?.ok_or(AppError::NotFound)
}
