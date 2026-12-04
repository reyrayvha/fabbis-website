//! Halaman Tentang dan pengaturan situs: baca publik, ubah oleh SA dan KOMINFO.

use axum::{Json, extract::State};
use serde::Deserialize;
use time::OffsetDateTime;

use crate::{
    AppState,
    error::AppError,
    extract::{ApiJson, ApiPath},
    repositories::{
        sessions::CurrentAdmin,
        site::{self as repo, Page},
    },
    services::site::{ABOUT_DEFAULT_TITLE, ABOUT_SLUG, Settings, validate_page, validate_settings},
};

/// Halaman yang belum pernah diisi tetap ada, dengan isi kosong.
async fn load_page(state: &AppState, slug: &str) -> Result<Page, AppError> {
    if slug != ABOUT_SLUG {
        return Err(AppError::NotFound);
    }
    Ok(repo::find_page(&state.db, slug).await?.unwrap_or(Page {
        slug: ABOUT_SLUG.to_owned(),
        title: ABOUT_DEFAULT_TITLE.to_owned(),
        body: String::new(),
        updated_at: None,
    }))
}

pub async fn page_public(
    State(state): State<AppState>,
    ApiPath(slug): ApiPath<String>,
) -> Result<Json<Page>, AppError> {
    Ok(Json(load_page(&state, &slug).await?))
}

pub async fn page_admin(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(slug): ApiPath<String>,
) -> Result<Json<Page>, AppError> {
    admin.require(&[])?;
    Ok(Json(load_page(&state, &slug).await?))
}

#[derive(Deserialize)]
pub struct PageInput {
    title: String,
    body: String,
}

pub async fn save_page(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(slug): ApiPath<String>,
    ApiJson(input): ApiJson<PageInput>,
) -> Result<Json<Page>, AppError> {
    admin.require(&[])?;
    if slug != ABOUT_SLUG {
        return Err(AppError::NotFound);
    }
    let clean = validate_page(&input.title, &input.body)?;
    let page = repo::save_page(&state.db, &slug, &clean).await?;
    tracing::info!(admin_id = admin.id, slug, "halaman diubah");
    Ok(Json(page))
}

pub async fn settings_public(State(state): State<AppState>) -> Result<Json<Settings>, AppError> {
    Ok(Json(repo::settings(&state.db).await?))
}

pub async fn settings_admin(
    State(state): State<AppState>,
    admin: CurrentAdmin,
) -> Result<Json<Settings>, AppError> {
    admin.require(&[])?;
    Ok(Json(repo::settings(&state.db).await?))
}

pub async fn save_settings(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiJson(input): ApiJson<Settings>,
) -> Result<Json<Settings>, AppError> {
    admin.require(&[])?;
    let clean = validate_settings(&input, OffsetDateTime::now_utc().year())?;
    repo::save_settings(&state.db, &clean).await?;
    tracing::info!(admin_id = admin.id, "pengaturan situs diubah");
    Ok(Json(clean))
}
