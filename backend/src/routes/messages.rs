//! Pesan dan kesan. Publik: baca dan kirim (foto opsional). Admin: SA, KOMINFO, PAO.

use axum::{
    Json,
    extract::{Multipart, State},
    http::StatusCode,
};
use serde::{Deserialize, Serialize};
use time::OffsetDateTime;

use crate::{
    AppState,
    error::AppError,
    extract::{ApiJson, ApiPath, ApiQuery, ClientIp, paging},
    repositories::{
        comments::{Counts, ReviewStatus},
        messages::{self as repo, AdminMessage, PublicMessage},
        sessions::CurrentAdmin,
    },
    routes::members::WRITE,
    services::{
        comment::is_bot,
        media,
        message::{PUBLIC_LIMIT, validate},
    },
};

#[derive(Serialize)]
pub struct PublicList {
    data: Vec<PublicMessage>,
}

pub async fn list_public(State(state): State<AppState>) -> Result<Json<PublicList>, AppError> {
    Ok(Json(PublicList {
        data: repo::list_public(&state.db, PUBLIC_LIMIT).await?,
    }))
}

#[derive(Default)]
struct Form {
    full_name: String,
    cohort_year: Option<String>,
    message: String,
    website: Option<String>,
    photo: Option<axum::body::Bytes>,
}

/// Isian teks paling panjang 4 KB, jauh di atas batas pesan 280 karakter.
const TEXT_MAX: usize = 4 * 1024;

async fn read_form(mut multipart: Multipart) -> Result<Form, AppError> {
    let mut form = Form::default();
    while let Some(field) = multipart.next_field().await.map_err(multipart_error)? {
        let name = field.name().unwrap_or_default().to_owned();
        if name == "photo" {
            let bytes = field.bytes().await.map_err(multipart_error)?;
            // Input file kosong tetap dikirim browser sebagai field tanpa isi.
            if !bytes.is_empty() {
                form.photo = Some(bytes);
            }
            continue;
        }
        let text = field.text().await.map_err(multipart_error)?;
        if text.len() > TEXT_MAX {
            return Err(AppError::BadRequest);
        }
        match name.as_str() {
            "full_name" => form.full_name = text,
            "cohort_year" => form.cohort_year = Some(text),
            "message" => form.message = text,
            "website" => form.website = Some(text),
            _ => {}
        }
    }
    Ok(form)
}

fn multipart_error(e: axum::extract::multipart::MultipartError) -> AppError {
    if e.status() == StatusCode::PAYLOAD_TOO_LARGE {
        AppError::FileTooLarge
    } else {
        AppError::BadRequest
    }
}

#[derive(Serialize)]
pub struct Created {
    status: ReviewStatus,
}

pub async fn create(
    State(state): State<AppState>,
    ClientIp(ip): ClientIp,
    multipart: Multipart,
) -> Result<(StatusCode, Json<Created>), AppError> {
    if state.message_limiter.hit(&ip) {
        return Err(AppError::TooManyRequests);
    }
    let form = read_form(multipart).await?;
    let now = OffsetDateTime::now_utc();
    let clean = validate(
        &form.full_name,
        form.cohort_year.as_deref(),
        &form.message,
        now.year(),
    )?;
    let photo = match &form.photo {
        Some(bytes) => {
            if bytes.len() > media::MAX_BYTES {
                return Err(AppError::FileTooLarge);
            }
            let kind = media::detect(bytes).ok_or(AppError::InvalidInput(
                "Foto harus berupa JPEG, PNG, atau WebP.",
            ))?;
            Some((bytes, kind))
        }
        None => None,
    };
    let created = Ok((
        StatusCode::CREATED,
        Json(Created {
            status: ReviewStatus::Disetujui,
        }),
    ));
    if is_bot(form.website.as_deref()) {
        tracing::info!("pesan jebakan bot diabaikan");
        return created;
    }

    let Some((bytes, kind)) = photo else {
        let id = repo::insert(&state.db, &clean, None).await?;
        tracing::info!(message_id = id, "pesan dan kesan masuk");
        return created;
    };
    let file_path = media::new_file_path(now, kind.ext)
        .map_err(|_| AppError::Internal("nama file acak gagal"))?;
    let full_path = state.config.upload_dir.join(&file_path);
    if let Some(parent) = full_path.parent() {
        tokio::fs::create_dir_all(parent)
            .await
            .map_err(|_| AppError::Internal("folder unggahan tidak bisa dibuat"))?;
    }
    tokio::fs::write(&full_path, bytes)
        .await
        .map_err(|_| AppError::Internal("foto tidak bisa disimpan"))?;
    let size = i32::try_from(bytes.len()).map_err(|_| AppError::FileTooLarge)?;
    match repo::insert(&state.db, &clean, Some((&file_path, kind.mime, size))).await {
        Ok(id) => tracing::info!(message_id = id, "pesan dan kesan berfoto masuk"),
        Err(e) => {
            // Jangan tinggalkan file tanpa catatan di database.
            let _ = tokio::fs::remove_file(&full_path).await;
            return Err(e.into());
        }
    }
    created
}

#[derive(Deserialize)]
pub struct ListQuery {
    status: Option<ReviewStatus>,
    page: Option<i64>,
    per_page: Option<i64>,
}

#[derive(Serialize)]
pub struct Page {
    data: Vec<AdminMessage>,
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
    admin.require(WRITE)?;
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
) -> Result<Json<AdminMessage>, AppError> {
    admin.require(WRITE)?;
    if input.status == ReviewStatus::Menunggu {
        return Err(AppError::InvalidInput(
            "Pesan hanya bisa ditampilkan atau disembunyikan.",
        ));
    }
    if !repo::set_status(&state.db, id, input.status).await? {
        return Err(AppError::NotFound);
    }
    tracing::info!(admin_id = admin.id, message_id = id, status = ?input.status, "pesan dan kesan diubah");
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
    admin.require(WRITE)?;
    let photo = repo::delete(&state.db, id)
        .await?
        .ok_or(AppError::NotFound)?;
    if let Some(path) = photo
        && media::is_safe_path(&path)
    {
        let _ = tokio::fs::remove_file(state.config.upload_dir.join(&path)).await;
    }
    tracing::info!(
        admin_id = admin.id,
        message_id = id,
        "pesan dan kesan dihapus"
    );
    Ok(StatusCode::NO_CONTENT)
}
