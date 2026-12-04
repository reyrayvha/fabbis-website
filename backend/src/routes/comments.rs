//! Komentar berita. Publik: baca yang disetujui dan kirim komentar. Admin: semua admin yang login.

use axum::{Json, extract::State, http::StatusCode};
use serde::{Deserialize, Serialize};

use crate::{
    AppState,
    error::AppError,
    extract::{ApiJson, ApiPath, ApiQuery, ClientIp, paging},
    repositories::{
        comments::{self as repo, AdminComment, Counts, PublicComment, ReviewStatus},
        sessions::CurrentAdmin,
    },
    services::comment::{PUBLIC_LIMIT, is_bot, validate},
};

#[derive(Serialize)]
pub struct PublicList {
    data: Vec<PublicComment>,
}

pub async fn list_public(
    State(state): State<AppState>,
    ApiPath(slug): ApiPath<String>,
) -> Result<Json<PublicList>, AppError> {
    let news_id = repo::published_news_id(&state.db, &slug)
        .await?
        .ok_or(AppError::NotFound)?;
    Ok(Json(PublicList {
        data: repo::list_public(&state.db, news_id, PUBLIC_LIMIT).await?,
    }))
}

#[derive(Deserialize)]
pub struct CreateInput {
    author_name: String,
    body: String,
    /// Isian jebakan bot (disembunyikan di formulir).
    #[serde(default)]
    website: Option<String>,
}

#[derive(Serialize)]
pub struct Accepted {
    status: ReviewStatus,
}

pub async fn create(
    State(state): State<AppState>,
    ClientIp(ip): ClientIp,
    ApiPath(slug): ApiPath<String>,
    ApiJson(input): ApiJson<CreateInput>,
) -> Result<(StatusCode, Json<Accepted>), AppError> {
    if state.comment_limiter.hit(&ip) {
        return Err(AppError::TooManyRequests);
    }
    let news_id = repo::published_news_id(&state.db, &slug)
        .await?
        .ok_or(AppError::NotFound)?;
    let clean = validate(&input.author_name, &input.body)?;
    if is_bot(input.website.as_deref()) {
        tracing::info!(news_id, "komentar jebakan bot diabaikan");
    } else {
        repo::insert(&state.db, news_id, &clean).await?;
        tracing::info!(news_id, "komentar masuk, menunggu persetujuan");
    }
    Ok((
        StatusCode::ACCEPTED,
        Json(Accepted {
            status: ReviewStatus::Menunggu,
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
    data: Vec<AdminComment>,
    page: i64,
    per_page: i64,
    total: i64,
    counts: Counts,
}

pub async fn list_admin(
    State(state): State<AppState>,
    _admin: CurrentAdmin,
    ApiQuery(q): ApiQuery<ListQuery>,
) -> Result<Json<Page>, AppError> {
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
) -> Result<Json<AdminComment>, AppError> {
    if !repo::set_status(&state.db, id, input.status).await? {
        return Err(AppError::NotFound);
    }
    tracing::info!(admin_id = admin.id, comment_id = id, status = ?input.status, "komentar dimoderasi");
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
    if !repo::delete(&state.db, id).await? {
        return Err(AppError::NotFound);
    }
    tracing::info!(admin_id = admin.id, comment_id = id, "komentar dihapus");
    Ok(StatusCode::NO_CONTENT)
}
