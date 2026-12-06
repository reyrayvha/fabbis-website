//! Kejuaraan dan prestasi. Publik: daftar prestasi. Admin: SA, KOMINFO, Manajerial.

use axum::{Json, extract::State, http::StatusCode};
use serde::{Deserialize, Serialize};
use time::{Date, OffsetDateTime, UtcOffset};

use crate::{
    AppState,
    error::AppError,
    extract::{ApiJson, ApiPath, ApiQuery, double_option, paging},
    repositories::{
        achievements::{
            self as repo, AchievementRecord, AdminAchievement, Level, NewAlbum, NewNews,
            PublicAchievement,
        },
        admin_users::AdminRole,
        gallery::{self as gallery_repo, news_exists},
        media as media_repo,
        sessions::CurrentAdmin,
    },
    services::{achievement as rules, gallery::MAX_PHOTOS, news as news_rules},
};

const ROLES: &[AdminRole] = &[AdminRole::Manajerial];

#[derive(Serialize)]
pub struct Page<T> {
    data: Vec<T>,
    page: i64,
    per_page: i64,
    total: i64,
}

fn today_wib() -> Date {
    let wib = UtcOffset::from_hms(7, 0, 0).expect("offset WIB valid");
    OffsetDateTime::now_utc().to_offset(wib).date()
}

#[derive(Deserialize)]
pub struct PublicQuery {
    level: Option<Level>,
    page: Option<i64>,
    per_page: Option<i64>,
}

pub async fn list_public(
    State(state): State<AppState>,
    ApiQuery(q): ApiQuery<PublicQuery>,
) -> Result<Json<Page<PublicAchievement>>, AppError> {
    let (page, per_page, offset) = paging(q.page, q.per_page);
    let (data, total) = repo::list_public(&state.db, q.level, per_page, offset).await?;
    Ok(Json(Page {
        data,
        page,
        per_page,
        total,
    }))
}

#[derive(Deserialize)]
pub struct AdminQuery {
    page: Option<i64>,
    per_page: Option<i64>,
}

pub async fn list_admin(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiQuery(q): ApiQuery<AdminQuery>,
) -> Result<Json<Page<AdminAchievement>>, AppError> {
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

pub async fn get_admin(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
) -> Result<Json<AdminAchievement>, AppError> {
    admin.require(ROLES)?;
    Ok(Json(find_or_404(&state, id).await?))
}

#[derive(Deserialize)]
pub struct CreateInput {
    title: String,
    competition: String,
    level: Level,
    achieved_on: String,
    #[serde(default)]
    description: Option<String>,
    #[serde(default)]
    photo_id: Option<i64>,
    #[serde(default)]
    news_id: Option<i64>,
    #[serde(default)]
    album_id: Option<i64>,
    #[serde(default)]
    member_ids: Vec<i64>,
    /// Buatkan berita draf dari prestasi ini (diabaikan bila sudah bertaut berita).
    #[serde(default)]
    make_news: bool,
    /// Buatkan album berisi foto prestasi (diabaikan bila sudah bertaut album).
    #[serde(default)]
    make_album: bool,
}

pub async fn create(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiJson(input): ApiJson<CreateInput>,
) -> Result<(StatusCode, Json<AdminAchievement>), AppError> {
    admin.require(ROLES)?;
    let record = AchievementRecord {
        title: rules::clean_title(&input.title)?,
        competition: rules::clean_competition(&input.competition)?,
        level: input.level,
        achieved_on: rules::parse_date(&input.achieved_on, today_wib())?,
        description: rules::clean_description(input.description.as_deref())?,
        photo_id: input.photo_id,
        news_id: input.news_id,
        album_id: input.album_id,
        member_ids: rules::clean_members(&input.member_ids)?,
    };
    check_links(&state, &admin, &record, None).await?;
    let (new_news, new_album) =
        planned(&state, &record, input.make_news, input.make_album, admin.id).await?;
    let photo_into = photo_into(&record, None);
    let id = repo::save(
        &state.db,
        None,
        &record,
        new_news.as_ref(),
        new_album.as_ref(),
        photo_into,
    )
    .await?
    .ok_or(AppError::Internal("prestasi baru tidak tersimpan"))?;
    tracing::info!(
        admin_id = admin.id,
        achievement_id = id,
        "prestasi disimpan"
    );
    Ok((StatusCode::CREATED, Json(find_or_404(&state, id).await?)))
}

/// Field yang tidak dikirim tidak berubah; field yang boleh kosong bisa diisi `null`.
#[derive(Deserialize)]
pub struct UpdateInput {
    title: Option<String>,
    competition: Option<String>,
    level: Option<Level>,
    achieved_on: Option<String>,
    #[serde(default, deserialize_with = "double_option")]
    description: Option<Option<String>>,
    #[serde(default, deserialize_with = "double_option")]
    photo_id: Option<Option<i64>>,
    #[serde(default, deserialize_with = "double_option")]
    news_id: Option<Option<i64>>,
    #[serde(default, deserialize_with = "double_option")]
    album_id: Option<Option<i64>>,
    member_ids: Option<Vec<i64>>,
    #[serde(default)]
    make_news: bool,
    #[serde(default)]
    make_album: bool,
}

pub async fn update(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
    ApiJson(input): ApiJson<UpdateInput>,
) -> Result<Json<AdminAchievement>, AppError> {
    admin.require(ROLES)?;
    let current = find_or_404(&state, id).await?;
    let record = AchievementRecord {
        title: match &input.title {
            Some(t) => rules::clean_title(t)?,
            None => current.title.clone(),
        },
        competition: match &input.competition {
            Some(c) => rules::clean_competition(c)?,
            None => current.competition.clone(),
        },
        level: input.level.unwrap_or(current.level),
        achieved_on: match &input.achieved_on {
            Some(d) => rules::parse_date(d, today_wib())?,
            None => current.achieved_on,
        },
        description: match &input.description {
            Some(d) => rules::clean_description(d.as_deref())?,
            None => current.description.clone(),
        },
        photo_id: input.photo_id.unwrap_or(current.photo_id),
        news_id: input.news_id.unwrap_or(current.news_id),
        album_id: input.album_id.unwrap_or(current.album_id),
        member_ids: match &input.member_ids {
            Some(ids) => rules::clean_members(ids)?,
            None => current.members.iter().map(|m| m.id).collect(),
        },
    };
    check_links(&state, &admin, &record, Some(&current)).await?;
    let (new_news, new_album) =
        planned(&state, &record, input.make_news, input.make_album, admin.id).await?;
    let photo_into = photo_into(&record, Some(&current));
    repo::save(
        &state.db,
        Some(id),
        &record,
        new_news.as_ref(),
        new_album.as_ref(),
        photo_into,
    )
    .await?
    .ok_or(AppError::NotFound)?;
    tracing::info!(admin_id = admin.id, achievement_id = id, "prestasi diubah");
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
    tracing::info!(admin_id = admin.id, achievement_id = id, "prestasi dihapus");
    Ok(StatusCode::NO_CONTENT)
}

/// Periksa foto, berita, album, dan anggota. Tautan yang tidak berubah tidak diperiksa ulang,
/// supaya prestasi lama tetap bisa diubah walau beritanya sudah dihapus.
async fn check_links(
    state: &AppState,
    admin: &CurrentAdmin,
    r: &AchievementRecord,
    current: Option<&AdminAchievement>,
) -> Result<(), AppError> {
    let changed = |new: Option<i64>, old: Option<i64>| new.is_some() && new != old;
    if changed(r.photo_id, current.and_then(|c| c.photo_id))
        && !media_repo::is_public_image(&state.db, r.photo_id.unwrap_or_default()).await?
    {
        return Err(AppError::InvalidInput("Foto tidak ditemukan."));
    }
    if changed(r.news_id, current.and_then(|c| c.news_id))
        && !news_exists(&state.db, r.news_id.unwrap_or_default()).await?
    {
        return Err(AppError::InvalidInput("Berita tidak ditemukan."));
    }
    if let Some(album) = r
        .album_id
        .filter(|_| changed(r.album_id, current.and_then(|c| c.album_id)))
    {
        if !repo::album_exists(&state.db, album).await? {
            return Err(AppError::InvalidInput("Album tidak ditemukan."));
        }
        // Memasukkan foto ke album yang sudah ada mengubah galeri: hanya SA dan KOMINFO.
        if admin.role == AdminRole::Manajerial {
            return Err(AppError::Forbidden);
        }
        if r.photo_id.is_some() && gallery_repo::photo_count(&state.db, album).await? >= MAX_PHOTOS
        {
            return Err(AppError::InvalidInput(
                "Album itu sudah berisi 100 foto. Pilih album lain atau buat album baru.",
            ));
        }
    }
    let live = repo::count_live_members(&state.db, &r.member_ids).await?;
    if usize::try_from(live).unwrap_or(0) != r.member_ids.len() {
        return Err(AppError::InvalidInput("Ada anggota yang tidak ditemukan."));
    }
    Ok(())
}

/// Album yang sudah ada dan baru dipilih: foto prestasi ikut dimasukkan ke sana.
fn photo_into(r: &AchievementRecord, current: Option<&AdminAchievement>) -> Option<i64> {
    let newly = r.album_id.is_some() && r.album_id != current.and_then(|c| c.album_id);
    if newly && r.photo_id.is_some() {
        r.album_id
    } else {
        None
    }
}

/// Berita draf dan album yang akan dibuatkan, lengkap dengan slug yang belum dipakai.
/// Prestasi yang sudah bertaut berita atau album tidak dibuatkan lagi.
async fn planned(
    state: &AppState,
    r: &AchievementRecord,
    make_news: bool,
    make_album: bool,
    author_id: i64,
) -> Result<(Option<NewNews>, Option<NewAlbum>), AppError> {
    let news = if make_news && r.news_id.is_none() {
        let title = rules::news_title(&r.title, &r.competition);
        let base = news_rules::slugify(&title);
        let taken = crate::repositories::news::slugs_like(&state.db, &base).await?;
        Some(NewNews {
            slug: news_rules::next_free_slug(&base, &taken),
            body: rules::news_body(&r.title, &r.competition, r.description.as_deref()),
            title,
            author_id,
        })
    } else {
        None
    };
    let album = if make_album && r.album_id.is_none() {
        let base = news_rules::slugify_or(&r.competition, "album");
        let taken = gallery_repo::slugs_like(&state.db, &base).await?;
        Some(NewAlbum {
            slug: news_rules::next_free_slug(&base, &taken),
            title: r.competition.clone(),
        })
    } else {
        None
    };
    Ok((news, album))
}

async fn find_or_404(state: &AppState, id: i64) -> Result<AdminAchievement, AppError> {
    repo::find_admin(&state.db, id)
        .await?
        .ok_or(AppError::NotFound)
}
