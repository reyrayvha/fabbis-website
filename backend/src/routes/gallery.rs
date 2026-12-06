//! Galeri per kegiatan: album publik, coverflow Beranda, dan pengelolaan oleh SA dan KOMINFO.

use axum::{Json, extract::State, http::StatusCode};
use serde::{Deserialize, Serialize};
use time::{Date, OffsetDateTime, UtcOffset};

use crate::{
    AppState,
    error::AppError,
    extract::{ApiJson, ApiPath, ApiQuery, double_option, paging},
    repositories::{
        gallery::{
            self as repo, AdminAlbum, AdminAlbumItem, AdminPhoto, Highlight, MoveResult,
            PublicAlbum, PublicAlbumItem,
        },
        media as media_repo,
        sessions::CurrentAdmin,
    },
    services::{
        gallery::{self as rules, HIGHLIGHT_PER_ALBUM, HIGHLIGHT_TOTAL, MAX_PHOTOS},
        news::{next_free_slug, slugify_or},
    },
};

const PHOTO_IN_ALBUM: AppError = AppError::Conflict {
    code: "photo_in_album",
    message: "Foto ini sudah ada di album.",
};

#[derive(Serialize)]
pub struct Page<T> {
    data: Vec<T>,
    page: i64,
    per_page: i64,
    total: i64,
}

#[derive(Deserialize)]
pub struct PageQuery {
    page: Option<i64>,
    per_page: Option<i64>,
}

/// Hari ini dalam WIB, untuk batas tanggal kegiatan.
fn today_wib() -> Date {
    let wib = UtcOffset::from_hms(7, 0, 0).expect("offset WIB valid");
    OffsetDateTime::now_utc().to_offset(wib).date()
}

// ---------- Publik ----------

pub async fn list_public(
    State(state): State<AppState>,
    ApiQuery(q): ApiQuery<PageQuery>,
) -> Result<Json<Page<PublicAlbumItem>>, AppError> {
    let (page, per_page, offset) = paging(q.page, q.per_page);
    let (data, total) = repo::list_public(&state.db, per_page, offset).await?;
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
) -> Result<Json<PublicAlbum>, AppError> {
    repo::find_public(&state.db, &slug)
        .await?
        .map(Json)
        .ok_or(AppError::NotFound)
}

pub async fn highlights(State(state): State<AppState>) -> Result<Json<Vec<Highlight>>, AppError> {
    Ok(Json(
        repo::highlights(&state.db, HIGHLIGHT_PER_ALBUM, HIGHLIGHT_TOTAL).await?,
    ))
}

// ---------- Admin: album ----------

pub async fn list_admin(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiQuery(q): ApiQuery<PageQuery>,
) -> Result<Json<Page<AdminAlbumItem>>, AppError> {
    admin.require(&[])?;
    let (page, per_page, offset) = paging(q.page, q.per_page);
    let (data, total) = repo::list_admin(&state.db, per_page, offset).await?;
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
) -> Result<Json<AdminAlbum>, AppError> {
    admin.require(&[])?;
    find_or_404(&state, id).await.map(Json)
}

#[derive(Deserialize)]
pub struct CreateInput {
    title: String,
    activity_date: String,
    #[serde(default)]
    news_id: Option<i64>,
}

pub async fn create(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiJson(input): ApiJson<CreateInput>,
) -> Result<(StatusCode, Json<AdminAlbum>), AppError> {
    admin.require(&[])?;
    let title = rules::clean_title(&input.title)?;
    let date = rules::parse_activity_date(&input.activity_date, today_wib())?;
    check_news(&state, input.news_id).await?;

    let base = slugify_or(&title, "album");
    let taken = repo::slugs_like(&state.db, &base).await?;
    let slug = next_free_slug(&base, &taken);
    let id = repo::insert(&state.db, &slug, &title, date, input.news_id).await?;
    tracing::info!(admin_id = admin.id, album_id = id, "album dibuat");
    Ok((StatusCode::CREATED, Json(find_or_404(&state, id).await?)))
}

/// Field yang tidak dikirim tidak berubah. `news_id: null` melepas tautan berita.
#[derive(Deserialize)]
pub struct UpdateInput {
    title: Option<String>,
    activity_date: Option<String>,
    #[serde(default, deserialize_with = "double_option")]
    news_id: Option<Option<i64>>,
}

pub async fn update(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
    ApiJson(input): ApiJson<UpdateInput>,
) -> Result<Json<AdminAlbum>, AppError> {
    admin.require(&[])?;
    let current = find_or_404(&state, id).await?.album;
    let title = match input.title {
        Some(t) => rules::clean_title(&t)?,
        None => current.title,
    };
    let date = match input.activity_date {
        Some(d) => rules::parse_activity_date(&d, today_wib())?,
        None => current.activity_date,
    };
    let news_id = input.news_id.unwrap_or(current.news_id);
    if news_id != current.news_id {
        check_news(&state, news_id).await?;
    }
    if !repo::update(&state.db, id, &title, date, news_id).await? {
        return Err(AppError::NotFound);
    }
    tracing::info!(admin_id = admin.id, album_id = id, "album diubah");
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
    tracing::info!(admin_id = admin.id, album_id = id, "album dihapus");
    Ok(StatusCode::NO_CONTENT)
}

// ---------- Admin: foto dalam album ----------

#[derive(Deserialize)]
pub struct AddPhotoInput {
    media_id: i64,
    #[serde(default)]
    caption: Option<String>,
}

pub async fn add_photo(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
    ApiJson(input): ApiJson<AddPhotoInput>,
) -> Result<(StatusCode, Json<AdminPhoto>), AppError> {
    admin.require(&[])?;
    find_or_404(&state, id).await?;
    let caption = rules::clean_caption(input.caption.as_deref())?;
    if !media_repo::is_public_image(&state.db, input.media_id).await? {
        return Err(AppError::InvalidInput("Foto tidak ditemukan."));
    }
    if repo::photo_count(&state.db, id).await? >= MAX_PHOTOS {
        return Err(AppError::InvalidInput(
            "Satu album paling banyak 100 foto. Buat album baru untuk foto lainnya.",
        ));
    }
    if !repo::add_photo(&state.db, id, input.media_id, caption.as_deref()).await? {
        return Err(PHOTO_IN_ALBUM);
    }
    let photo = repo::find_photo(&state.db, id, input.media_id)
        .await?
        .ok_or(AppError::NotFound)?;
    Ok((StatusCode::CREATED, Json(photo)))
}

#[derive(Deserialize)]
pub struct CaptionInput {
    #[serde(default)]
    caption: Option<String>,
}

pub async fn update_photo(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath((id, media_id)): ApiPath<(i64, i64)>,
    ApiJson(input): ApiJson<CaptionInput>,
) -> Result<Json<AdminPhoto>, AppError> {
    admin.require(&[])?;
    let caption = rules::clean_caption(input.caption.as_deref())?;
    if !repo::set_caption(&state.db, id, media_id, caption.as_deref()).await? {
        return Err(AppError::NotFound);
    }
    repo::find_photo(&state.db, id, media_id)
        .await?
        .map(Json)
        .ok_or(AppError::NotFound)
}

pub async fn remove_photo(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath((id, media_id)): ApiPath<(i64, i64)>,
) -> Result<StatusCode, AppError> {
    admin.require(&[])?;
    if !repo::remove_photo(&state.db, id, media_id).await? {
        return Err(AppError::NotFound);
    }
    Ok(StatusCode::NO_CONTENT)
}

#[derive(Deserialize)]
pub struct MoveInput {
    to_album_id: i64,
}

/// Pindahkan satu foto ke album lain (dengan keterangannya), dalam satu transaksi.
pub async fn move_photo(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath((id, media_id)): ApiPath<(i64, i64)>,
    ApiJson(input): ApiJson<MoveInput>,
) -> Result<StatusCode, AppError> {
    admin.require(&[])?;
    if input.to_album_id == id {
        return Err(AppError::InvalidInput("Pilih album lain sebagai tujuan."));
    }
    match repo::move_photo(&state.db, id, media_id, input.to_album_id, MAX_PHOTOS).await? {
        MoveResult::Moved => {
            tracing::info!(
                admin_id = admin.id,
                from = id,
                to = input.to_album_id,
                media_id,
                "foto dipindah ke album lain"
            );
            Ok(StatusCode::NO_CONTENT)
        }
        MoveResult::NotFound => Err(AppError::NotFound),
        MoveResult::AlreadyThere => Err(PHOTO_IN_ALBUM),
        MoveResult::Full => Err(AppError::InvalidInput(
            "Album tujuan sudah berisi 100 foto. Pilih album lain.",
        )),
    }
}

#[derive(Deserialize)]
pub struct OrderInput {
    media_ids: Vec<i64>,
}

pub async fn set_order(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
    ApiJson(input): ApiJson<OrderInput>,
) -> Result<Json<AdminAlbum>, AppError> {
    admin.require(&[])?;
    let current: Vec<i64> = find_or_404(&state, id)
        .await?
        .photos
        .iter()
        .map(|p| p.media_id)
        .collect();
    rules::check_order(&current, &input.media_ids)?;
    repo::set_order(&state.db, id, &input.media_ids).await?;
    Ok(Json(find_or_404(&state, id).await?))
}

async fn find_or_404(state: &AppState, id: i64) -> Result<AdminAlbum, AppError> {
    repo::find_admin(&state.db, id)
        .await?
        .ok_or(AppError::NotFound)
}

async fn check_news(state: &AppState, news_id: Option<i64>) -> Result<(), AppError> {
    match news_id {
        Some(id) if !repo::news_exists(&state.db, id).await? => Err(AppError::InvalidInput(
            "Berita yang ditautkan tidak ditemukan.",
        )),
        _ => Ok(()),
    }
}
