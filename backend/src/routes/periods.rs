//! Periode keanggotaan dan masa pendaftarannya. Admin: SA, KOMINFO, PAO.

use axum::{Json, extract::State, http::StatusCode};
use serde::Deserialize;
use time::OffsetDateTime;

use crate::{
    AppState,
    error::AppError,
    extract::{ApiJson, ApiPath, double_option},
    repositories::{
        admin_users::AdminRole,
        periods::{self as repo, Period, PeriodRecord},
        sessions::CurrentAdmin,
    },
    services::registration::validate_period,
};

const ROLES: &[AdminRole] = &[AdminRole::Pao];

/// Waktu ISO 8601 dengan zona, misalnya `2027-01-10T00:00:00+07:00`.
#[derive(Deserialize)]
pub struct Rfc3339(#[serde(with = "time::serde::rfc3339")] OffsetDateTime);

pub async fn list(
    State(state): State<AppState>,
    admin: CurrentAdmin,
) -> Result<Json<Vec<Period>>, AppError> {
    admin.require(ROLES)?;
    Ok(Json(repo::list(&state.db).await?))
}

#[derive(Deserialize)]
pub struct CreateInput {
    name: String,
    #[serde(default)]
    registration_opens_at: Option<Rfc3339>,
    #[serde(default)]
    registration_closes_at: Option<Rfc3339>,
}

pub async fn create(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiJson(input): ApiJson<CreateInput>,
) -> Result<(StatusCode, Json<Period>), AppError> {
    admin.require(ROLES)?;
    let opens_at = input.registration_opens_at.map(|t| t.0);
    let closes_at = input.registration_closes_at.map(|t| t.0);
    let name = validate_period(&input.name, opens_at, closes_at)?;
    let record = PeriodRecord {
        name: &name,
        opens_at,
        closes_at,
    };
    let id = repo::insert(&state.db, &record)
        .await
        .map_err(name_conflict)?;
    tracing::info!(admin_id = admin.id, period_id = id, "periode dibuat");
    Ok((StatusCode::CREATED, Json(find_or_404(&state, id).await?)))
}

/// Field yang tidak dikirim tidak berubah. Tanggal bisa dikosongkan dengan `null`.
#[derive(Deserialize)]
pub struct UpdateInput {
    name: Option<String>,
    #[serde(default, deserialize_with = "double_option")]
    registration_opens_at: Option<Option<Rfc3339>>,
    #[serde(default, deserialize_with = "double_option")]
    registration_closes_at: Option<Option<Rfc3339>>,
    is_active: Option<bool>,
}

pub async fn update(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
    ApiJson(input): ApiJson<UpdateInput>,
) -> Result<Json<Period>, AppError> {
    admin.require(ROLES)?;
    let current = find_or_404(&state, id).await?;

    let opens_at = input
        .registration_opens_at
        .map_or(current.registration_opens_at, |t| t.map(|t| t.0));
    let closes_at = input
        .registration_closes_at
        .map_or(current.registration_closes_at, |t| t.map(|t| t.0));
    let name = validate_period(
        input.name.as_deref().unwrap_or(&current.name),
        opens_at,
        closes_at,
    )?;
    let record = PeriodRecord {
        name: &name,
        opens_at,
        closes_at,
    };
    let is_active = input.is_active.unwrap_or(current.is_active);
    if !repo::update(&state.db, id, &record, is_active)
        .await
        .map_err(name_conflict)?
    {
        return Err(AppError::NotFound);
    }
    tracing::info!(
        admin_id = admin.id,
        period_id = id,
        is_active,
        "periode diubah"
    );
    Ok(Json(find_or_404(&state, id).await?))
}

async fn find_or_404(state: &AppState, id: i64) -> Result<Period, AppError> {
    repo::find(&state.db, id).await?.ok_or(AppError::NotFound)
}

fn name_conflict(err: sqlx::Error) -> AppError {
    let unique = err
        .as_database_error()
        .is_some_and(|e| e.is_unique_violation());
    if unique {
        AppError::Conflict {
            code: "period_name_taken",
            message: "Nama periode sudah dipakai.",
        }
    } else {
        err.into()
    }
}
