//! Fun game. Publik: daftar acara dan mendaftar. Admin: SA, KOMINFO, Pembinaan.

use axum::{Json, extract::State, http::StatusCode};
use serde::{Deserialize, Serialize};
use time::OffsetDateTime;

use crate::{
    AppState,
    error::AppError,
    extract::{ApiJson, ApiPath, ApiQuery, ClientIp, double_option, paging},
    repositories::{
        admin_users::AdminRole,
        fun_games::{self as repo, AdminFunGame, FunGameRecord, Participant, PublicFunGame},
        sessions::CurrentAdmin,
    },
    services::{
        comment::is_bot,
        fun_game::{self as rules, PUBLIC_LIMIT},
    },
};

const ROLES: &[AdminRole] = &[AdminRole::Pembinaan];

/// Waktu ISO 8601 dengan zona, misalnya `2027-01-10T15:00:00+07:00`.
#[derive(Deserialize)]
pub struct Rfc3339(#[serde(with = "time::serde::rfc3339")] OffsetDateTime);

#[derive(Serialize)]
pub struct List<T> {
    data: Vec<T>,
}

pub async fn list_public(
    State(state): State<AppState>,
) -> Result<Json<List<PublicFunGame>>, AppError> {
    Ok(Json(List {
        data: repo::list_public(&state.db, PUBLIC_LIMIT).await?,
    }))
}

#[derive(Deserialize)]
pub struct RegisterInput {
    full_name: String,
    whatsapp: String,
    /// Isian jebakan bot (disembunyikan di formulir).
    #[serde(default)]
    website: Option<String>,
}

#[derive(Serialize)]
pub struct Registered {
    group_url: Option<String>,
    already_registered: bool,
}

pub async fn register(
    State(state): State<AppState>,
    ClientIp(ip): ClientIp,
    ApiPath(id): ApiPath<i64>,
    ApiJson(input): ApiJson<RegisterInput>,
) -> Result<(StatusCode, Json<Registered>), AppError> {
    if state.fun_game_limiter.hit(&ip) {
        return Err(AppError::TooManyRequests);
    }
    let clean = rules::validate_participant(&input.full_name, &input.whatsapp)?;
    if is_bot(input.website.as_deref()) {
        tracing::info!(fun_game_id = id, "pendaftar fun game jebakan bot diabaikan");
        if !repo::exists(&state.db, id).await? {
            return Err(AppError::NotFound);
        }
        return Ok((
            StatusCode::CREATED,
            Json(Registered {
                group_url: None,
                already_registered: false,
            }),
        ));
    }
    let already = repo::register(&state.db, id, &clean)
        .await?
        .ok_or(AppError::NotFound)?;
    tracing::info!(fun_game_id = id, already, "pendaftar fun game");
    let url = repo::group_url(&state.db).await?;
    Ok((
        StatusCode::CREATED,
        Json(Registered {
            group_url: (!url.is_empty()).then_some(url),
            already_registered: already,
        }),
    ))
}

#[derive(Deserialize)]
pub struct PageQuery {
    page: Option<i64>,
    per_page: Option<i64>,
}

#[derive(Serialize)]
pub struct Page {
    data: Vec<AdminFunGame>,
    page: i64,
    per_page: i64,
    total: i64,
}

pub async fn list_admin(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiQuery(q): ApiQuery<PageQuery>,
) -> Result<Json<Page>, AppError> {
    admin.require(ROLES)?;
    let (page, per_page, offset) = paging(q.page, q.per_page);
    let (data, total) = repo::list_admin(&state.db, per_page, offset).await?;
    Ok(Json(Page {
        data,
        page,
        per_page,
        total,
    }))
}

async fn find_or_404(state: &AppState, id: i64) -> Result<AdminFunGame, AppError> {
    repo::find_admin(&state.db, id)
        .await?
        .ok_or(AppError::NotFound)
}

#[derive(Deserialize)]
pub struct CreateInput {
    title: String,
    scheduled_at: Rfc3339,
    location: String,
    #[serde(default)]
    description: Option<String>,
    #[serde(default)]
    quota: Option<i64>,
    #[serde(default = "default_open")]
    is_open: bool,
}

fn default_open() -> bool {
    true
}

pub async fn create(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiJson(input): ApiJson<CreateInput>,
) -> Result<(StatusCode, Json<AdminFunGame>), AppError> {
    admin.require(ROLES)?;
    let title = rules::clean_title(&input.title)?;
    let location = rules::clean_location(&input.location)?;
    let description = rules::clean_description(input.description.as_deref())?;
    let quota = rules::check_quota(input.quota)?;
    rules::check_new_schedule(input.scheduled_at.0, OffsetDateTime::now_utc())?;
    let id = repo::insert(
        &state.db,
        &FunGameRecord {
            title: &title,
            scheduled_at: input.scheduled_at.0,
            location: &location,
            description: description.as_deref(),
            quota,
            is_open: input.is_open,
        },
    )
    .await?;
    tracing::info!(admin_id = admin.id, fun_game_id = id, "fun game dibuat");
    Ok((StatusCode::CREATED, Json(find_or_404(&state, id).await?)))
}

#[derive(Deserialize)]
pub struct UpdateInput {
    title: Option<String>,
    scheduled_at: Option<Rfc3339>,
    location: Option<String>,
    #[serde(default, deserialize_with = "double_option")]
    description: Option<Option<String>>,
    #[serde(default, deserialize_with = "double_option")]
    quota: Option<Option<i64>>,
    is_open: Option<bool>,
}

pub async fn update(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
    ApiJson(input): ApiJson<UpdateInput>,
) -> Result<Json<AdminFunGame>, AppError> {
    admin.require(ROLES)?;
    let current = find_or_404(&state, id).await?;
    let title = match input.title {
        Some(t) => rules::clean_title(&t)?,
        None => current.title,
    };
    let location = match input.location {
        Some(l) => rules::clean_location(&l)?,
        None => current.location,
    };
    let description = match input.description {
        Some(d) => rules::clean_description(d.as_deref())?,
        None => current.description,
    };
    let quota = match input.quota {
        Some(q) => rules::check_quota(q)?,
        None => current.quota,
    };
    let record = FunGameRecord {
        title: &title,
        scheduled_at: input.scheduled_at.map_or(current.scheduled_at, |t| t.0),
        location: &location,
        description: description.as_deref(),
        quota,
        is_open: input.is_open.unwrap_or(current.is_open),
    };
    if !repo::update(&state.db, id, &record).await? {
        return Err(AppError::NotFound);
    }
    tracing::info!(admin_id = admin.id, fun_game_id = id, "fun game diubah");
    Ok(Json(find_or_404(&state, id).await?))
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
    tracing::info!(admin_id = admin.id, fun_game_id = id, "fun game dihapus");
    Ok(StatusCode::NO_CONTENT)
}

pub async fn participants(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
) -> Result<Json<List<Participant>>, AppError> {
    admin.require(ROLES)?;
    if !repo::exists(&state.db, id).await? {
        return Err(AppError::NotFound);
    }
    Ok(Json(List {
        data: repo::participants(&state.db, id).await?,
    }))
}

pub async fn remove_participant(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath((id, participant_id)): ApiPath<(i64, i64)>,
) -> Result<StatusCode, AppError> {
    admin.require(ROLES)?;
    if !repo::delete_participant(&state.db, id, participant_id).await? {
        return Err(AppError::NotFound);
    }
    tracing::info!(
        admin_id = admin.id,
        fun_game_id = id,
        participant_id,
        "peserta fun game dihapus"
    );
    Ok(StatusCode::NO_CONTENT)
}

#[derive(Serialize, Deserialize)]
pub struct Link {
    group_url: String,
}

pub async fn link(
    State(state): State<AppState>,
    admin: CurrentAdmin,
) -> Result<Json<Link>, AppError> {
    admin.require(ROLES)?;
    Ok(Json(Link {
        group_url: repo::group_url(&state.db).await?,
    }))
}

pub async fn save_link(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiJson(input): ApiJson<Link>,
) -> Result<Json<Link>, AppError> {
    admin.require(ROLES)?;
    let url = rules::clean_group_url(&input.group_url)?;
    repo::set_group_url(&state.db, &url).await?;
    tracing::info!(admin_id = admin.id, "tautan grup fun game diubah");
    Ok(Json(Link { group_url: url }))
}
