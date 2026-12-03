//! Atlet per periode: daftar publik dan penetapan oleh admin (SA, KOMINFO, Manajerial).

use axum::{Json, extract::State, http::StatusCode};
use serde::{Deserialize, Serialize};

use crate::{
    AppState,
    error::AppError,
    extract::{ApiJson, ApiPath, ApiQuery},
    repositories::{
        admin_users::AdminRole,
        athletes::{self as repo, AdminAthlete, AthleteRecord, PublicAthlete, Squad},
        members, periods,
        registrations::BasketPosition,
        sessions::CurrentAdmin,
    },
    services::member::check_jersey,
};

const ROLES: &[AdminRole] = &[AdminRole::Manajerial];

#[derive(Serialize)]
pub struct PublicList {
    period: Option<String>,
    data: Vec<PublicAthlete>,
}

pub async fn list_public(State(state): State<AppState>) -> Result<Json<PublicList>, AppError> {
    let Some(period) = periods::find_active(&state.db).await? else {
        return Ok(Json(PublicList {
            period: None,
            data: Vec::new(),
        }));
    };
    let data = repo::list_public(&state.db, period.id).await?;
    Ok(Json(PublicList {
        period: Some(period.name),
        data,
    }))
}

#[derive(Deserialize)]
pub struct AdminQuery {
    period_id: Option<i64>,
}

#[derive(Serialize)]
pub struct PeriodRef {
    id: i64,
    name: String,
}

#[derive(Serialize)]
pub struct AdminList {
    period: Option<PeriodRef>,
    data: Vec<AdminAthlete>,
}

pub async fn list_admin(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiQuery(q): ApiQuery<AdminQuery>,
) -> Result<Json<AdminList>, AppError> {
    admin.require(ROLES)?;
    let period = match q.period_id {
        Some(id) => Some(
            periods::find(&state.db, id)
                .await?
                .ok_or(AppError::NotFound)?,
        ),
        None => periods::find_active(&state.db).await?,
    };
    let Some(period) = period else {
        return Ok(Json(AdminList {
            period: None,
            data: Vec::new(),
        }));
    };
    let data = repo::list_admin(&state.db, period.id).await?;
    Ok(Json(AdminList {
        period: Some(PeriodRef {
            id: period.id,
            name: period.name,
        }),
        data,
    }))
}

#[derive(Deserialize)]
pub struct AssignInput {
    position: BasketPosition,
    #[serde(default)]
    squad: Squad,
    #[serde(default)]
    jersey_number: Option<i16>,
}

pub async fn assign(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath((period_id, member_id)): ApiPath<(i64, i64)>,
    ApiJson(input): ApiJson<AssignInput>,
) -> Result<Json<AdminAthlete>, AppError> {
    admin.require(ROLES)?;
    check_jersey(input.jersey_number)?;
    if periods::find(&state.db, period_id).await?.is_none()
        || members::find(&state.db, member_id).await?.is_none()
    {
        return Err(AppError::NotFound);
    }
    let record = AthleteRecord {
        position: input.position,
        squad: input.squad,
        jersey_number: input.jersey_number,
    };
    repo::upsert(&state.db, period_id, member_id, &record).await?;
    tracing::info!(
        admin_id = admin.id,
        period_id,
        member_id,
        "atlet ditetapkan"
    );
    repo::find(&state.db, period_id, member_id)
        .await?
        .map(Json)
        .ok_or(AppError::NotFound)
}

pub async fn remove(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath((period_id, member_id)): ApiPath<(i64, i64)>,
) -> Result<StatusCode, AppError> {
    admin.require(ROLES)?;
    if !repo::delete(&state.db, period_id, member_id).await? {
        return Err(AppError::NotFound);
    }
    tracing::info!(admin_id = admin.id, period_id, member_id, "atlet dicabut");
    Ok(StatusCode::NO_CONTENT)
}
