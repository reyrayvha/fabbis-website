//! Berita: daftar dan detail publik, serta pengelolaan oleh admin (SA dan KOMINFO).

use axum::{Json, extract::State, http::StatusCode};
use serde::{Deserialize, Serialize};

use crate::{
    AppState,
    error::AppError,
    extract::{ApiJson, ApiPath, ApiQuery, double_option, paging},
    repositories::{
        media as media_repo,
        news::{
            self as repo, ActivityStatus, AdminNews, AdminNewsItem, NewsRecord, NewsType,
            PublicFilter, PublicNews, PublicNewsItem, PublishStatus,
        },
        sessions::CurrentAdmin,
    },
    services::news::{self as rules},
};

#[derive(Serialize)]
pub struct Page<T> {
    data: Vec<T>,
    page: i64,
    per_page: i64,
    total: i64,
}

// ---------- Publik ----------

#[derive(Deserialize)]
pub struct PublicQuery {
    #[serde(rename = "type")]
    news_type: Option<NewsType>,
    activity_status: Option<ActivityStatus>,
    page: Option<i64>,
    per_page: Option<i64>,
}

pub async fn list_public(
    State(state): State<AppState>,
    ApiQuery(q): ApiQuery<PublicQuery>,
) -> Result<Json<Page<PublicNewsItem>>, AppError> {
    let (page, per_page, offset) = paging(q.page, q.per_page);
    let filter = PublicFilter {
        news_type: q.news_type,
        activity_status: q.activity_status,
    };
    let (data, total) = repo::list_public(&state.db, &filter, per_page, offset).await?;
    Ok(Json(Page {
        data,
        page,
        per_page,
        total,
    }))
}

pub async fn get_public(
    State(state): State<AppState>,
    ApiPath(slug): ApiPath<String>,
) -> Result<Json<PublicNews>, AppError> {
    repo::find_public(&state.db, &slug)
        .await?
        .map(Json)
        .ok_or(AppError::NotFound)
}

// ---------- Admin ----------

#[derive(Deserialize)]
pub struct AdminQuery {
    status: Option<PublishStatus>,
    page: Option<i64>,
    per_page: Option<i64>,
}

pub async fn list_admin(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiQuery(q): ApiQuery<AdminQuery>,
) -> Result<Json<Page<AdminNewsItem>>, AppError> {
    admin.require(&[])?;
    let (page, per_page, offset) = paging(q.page, q.per_page);
    let (data, total) = repo::list_admin(&state.db, q.status, per_page, offset).await?;
    Ok(Json(Page {
        data,
        page,
        per_page,
        total,
    }))
}

pub async fn get_admin(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
) -> Result<Json<AdminNews>, AppError> {
    admin.require(&[])?;
    find_or_404(&state, id).await.map(Json)
}

#[derive(Deserialize)]
pub struct CreateInput {
    title: String,
    body: String,
    #[serde(rename = "type")]
    news_type: NewsType,
    #[serde(default)]
    activity_status: Option<ActivityStatus>,
    #[serde(default)]
    cover_id: Option<i64>,
    #[serde(default)]
    status: Option<PublishStatus>,
}

pub async fn create(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiJson(input): ApiJson<CreateInput>,
) -> Result<(StatusCode, Json<AdminNews>), AppError> {
    admin.require(&[])?;
    let clean = rules::validate(
        &input.title,
        &input.body,
        input.news_type,
        input.activity_status,
    )?;
    check_cover(&state, input.cover_id).await?;

    let record = NewsRecord {
        title: &clean.title,
        body: &clean.body,
        news_type: input.news_type,
        activity_status: input.activity_status,
        cover_id: input.cover_id,
        status: input.status.unwrap_or(PublishStatus::Draf),
    };
    let base = rules::slugify(&clean.title);
    let taken = repo::slugs_like(&state.db, &base).await?;
    let slug = rules::next_free_slug(&base, &taken);

    let id = repo::insert(&state.db, &slug, &record, admin.id).await?;
    tracing::info!(admin_id = admin.id, news_id = id, "berita dibuat");
    Ok((StatusCode::CREATED, Json(find_or_404(&state, id).await?)))
}

/// Field yang tidak dikirim tidak berubah. `activity_status` dan `cover_id` bisa dikosongkan
/// dengan `null`.
#[derive(Deserialize)]
pub struct UpdateInput {
    title: Option<String>,
    body: Option<String>,
    #[serde(rename = "type")]
    news_type: Option<NewsType>,
    #[serde(default, deserialize_with = "double_option")]
    activity_status: Option<Option<ActivityStatus>>,
    #[serde(default, deserialize_with = "double_option")]
    cover_id: Option<Option<i64>>,
    status: Option<PublishStatus>,
}

pub async fn update(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
    ApiJson(input): ApiJson<UpdateInput>,
) -> Result<Json<AdminNews>, AppError> {
    admin.require(&[])?;
    let current = find_or_404(&state, id).await?;

    let news_type = input.news_type.unwrap_or(current.news_type);
    let activity_status = input.activity_status.unwrap_or(current.activity_status);
    let cover_id = input.cover_id.unwrap_or(current.cover_id);
    let clean = rules::validate(
        input.title.as_deref().unwrap_or(&current.title),
        input.body.as_deref().unwrap_or(&current.body),
        news_type,
        activity_status,
    )?;
    if cover_id != current.cover_id {
        check_cover(&state, cover_id).await?;
    }

    let record = NewsRecord {
        title: &clean.title,
        body: &clean.body,
        news_type,
        activity_status,
        cover_id,
        status: input.status.unwrap_or(current.status),
    };
    if !repo::update(&state.db, id, &record).await? {
        return Err(AppError::NotFound);
    }
    tracing::info!(admin_id = admin.id, news_id = id, "berita diubah");
    Ok(Json(find_or_404(&state, id).await?))
}

pub async fn remove(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
) -> Result<StatusCode, AppError> {
    admin.require(&[])?;
    if !repo::soft_delete(&state.db, id).await? {
        return Err(AppError::NotFound);
    }
    tracing::info!(admin_id = admin.id, news_id = id, "berita dihapus");
    Ok(StatusCode::NO_CONTENT)
}

async fn find_or_404(state: &AppState, id: i64) -> Result<AdminNews, AppError> {
    repo::find_admin(&state.db, id)
        .await?
        .ok_or(AppError::NotFound)
}

async fn check_cover(state: &AppState, cover_id: Option<i64>) -> Result<(), AppError> {
    match cover_id {
        Some(id) if !media_repo::is_public_image(&state.db, id).await? => {
            Err(AppError::InvalidInput("Foto sampul tidak ditemukan."))
        }
        _ => Ok(()),
    }
}
