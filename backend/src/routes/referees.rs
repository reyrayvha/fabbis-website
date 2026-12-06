//! Permintaan wasit. Publik: lihat tarif dan ajukan. Admin: SA, KOMINFO, Pembinaan.

use axum::{Json, extract::State, http::StatusCode};
use serde::{Deserialize, Serialize};
use time::{Date, OffsetDateTime, UtcOffset};

use crate::{
    AppState,
    error::AppError,
    extract::{ApiJson, ApiPath, ApiQuery, ClientIp, paging},
    repositories::{
        admin_users::AdminRole,
        comments::{Counts, ReviewStatus},
        referees::{self as repo, AdminRequest},
        sessions::CurrentAdmin,
    },
    services::{
        comment::is_bot,
        referee::{self as rules, RawRequest},
    },
};

const ROLES: &[AdminRole] = &[AdminRole::Pembinaan];

fn today_wib() -> Date {
    let wib = UtcOffset::from_hms(7, 0, 0).expect("offset WIB valid");
    OffsetDateTime::now_utc().to_offset(wib).date()
}

#[derive(Serialize, Deserialize)]
pub struct Fee {
    fee_per_referee: i64,
}

pub async fn fee_public(State(state): State<AppState>) -> Result<Json<Fee>, AppError> {
    Ok(Json(Fee {
        fee_per_referee: repo::fee(&state.db).await?.into(),
    }))
}

#[derive(Deserialize)]
pub struct CreateInput {
    requester_name: String,
    organization: String,
    whatsapp: String,
    event_name: String,
    event_date: String,
    location: String,
    match_count: i64,
    referees_per_match: i64,
    #[serde(default)]
    notes: Option<String>,
    /// Isian jebakan bot (disembunyikan di formulir).
    #[serde(default)]
    website: Option<String>,
}

#[derive(Serialize)]
pub struct Accepted {
    status: ReviewStatus,
    fee_per_referee: i32,
    total_fee: i32,
}

pub async fn create(
    State(state): State<AppState>,
    ClientIp(ip): ClientIp,
    ApiJson(input): ApiJson<CreateInput>,
) -> Result<(StatusCode, Json<Accepted>), AppError> {
    if state.referee_limiter.hit(&ip) {
        return Err(AppError::TooManyRequests);
    }
    let clean = rules::validate(
        &RawRequest {
            requester_name: &input.requester_name,
            organization: &input.organization,
            whatsapp: &input.whatsapp,
            event_name: &input.event_name,
            event_date: &input.event_date,
            location: &input.location,
            match_count: input.match_count,
            referees_per_match: input.referees_per_match,
            notes: input.notes.as_deref(),
        },
        today_wib(),
    )?;
    let fee = repo::fee(&state.db).await?;
    let (fee_per_referee, total_fee) = if is_bot(input.website.as_deref()) {
        tracing::info!("permintaan wasit jebakan bot diabaikan");
        (
            fee,
            rules::total(clean.match_count, clean.referees_per_match, fee),
        )
    } else {
        let saved = repo::insert(&state.db, &clean, fee).await?;
        tracing::info!("permintaan wasit masuk, menunggu persetujuan");
        saved
    };
    Ok((
        StatusCode::ACCEPTED,
        Json(Accepted {
            status: ReviewStatus::Menunggu,
            fee_per_referee,
            total_fee,
        }),
    ))
}

#[derive(Deserialize)]
pub struct ListQuery {
    status: Option<ReviewStatus>,
    page: Option<i64>,
    per_page: Option<i64>,
}

#[derive(Serialize)]
pub struct Page {
    data: Vec<AdminRequest>,
    page: i64,
    per_page: i64,
    total: i64,
    counts: Counts,
}

pub async fn list_admin(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiQuery(q): ApiQuery<ListQuery>,
) -> Result<Json<Page>, AppError> {
    admin.require(ROLES)?;
    let (page, per_page, offset) = paging(q.page, q.per_page);
    let (data, total) = repo::list_admin(&state.db, q.status, per_page, offset).await?;
    Ok(Json(Page {
        data,
        page,
        per_page,
        total,
        counts: repo::counts(&state.db).await?,
    }))
}

#[derive(Deserialize)]
pub struct UpdateInput {
    status: ReviewStatus,
}

pub async fn update(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
    ApiJson(input): ApiJson<UpdateInput>,
) -> Result<Json<AdminRequest>, AppError> {
    admin.require(ROLES)?;
    if !repo::set_status(&state.db, id, input.status).await? {
        return Err(AppError::NotFound);
    }
    tracing::info!(admin_id = admin.id, request_id = id, status = ?input.status, "permintaan wasit diperiksa");
    repo::find_admin(&state.db, id)
        .await?
        .map(Json)
        .ok_or(AppError::NotFound)
}

pub async fn remove(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
) -> Result<StatusCode, AppError> {
    admin.require(ROLES)?;
    if !repo::delete(&state.db, id).await? {
        return Err(AppError::NotFound);
    }
    tracing::info!(
        admin_id = admin.id,
        request_id = id,
        "permintaan wasit dihapus"
    );
    Ok(StatusCode::NO_CONTENT)
}

pub async fn fee_admin(
    State(state): State<AppState>,
    admin: CurrentAdmin,
) -> Result<Json<Fee>, AppError> {
    admin.require(ROLES)?;
    Ok(Json(Fee {
        fee_per_referee: repo::fee(&state.db).await?.into(),
    }))
}

pub async fn save_fee(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiJson(input): ApiJson<Fee>,
) -> Result<Json<Fee>, AppError> {
    admin.require(ROLES)?;
    let fee = rules::validate_fee(input.fee_per_referee)?;
    repo::set_fee(&state.db, fee).await?;
    tracing::info!(admin_id = admin.id, fee, "tarif wasit diubah");
    Ok(Json(Fee {
        fee_per_referee: fee.into(),
    }))
}
