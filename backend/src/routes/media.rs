//! `POST /api/admin/media` (unggah foto) dan `GET /api/media/{path}` (tampilkan foto).

use axum::{
    Json,
    extract::{Multipart, State},
    http::{
        StatusCode,
        header::{CACHE_CONTROL, CONTENT_TYPE, X_CONTENT_TYPE_OPTIONS},
    },
    response::IntoResponse,
};
use serde::Serialize;
use time::OffsetDateTime;

use crate::{
    AppState,
    error::AppError,
    extract::ApiPath,
    repositories::{
        admin_users::AdminRole,
        media::{self as media_repo},
        sessions::CurrentAdmin,
    },
    services::media,
};

#[derive(Serialize)]
pub struct Uploaded {
    id: i64,
    url: String,
    mime_type: &'static str,
    size_bytes: usize,
}

pub async fn upload(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    mut multipart: Multipart,
) -> Result<(StatusCode, Json<Uploaded>), AppError> {
    admin.require(&[AdminRole::Pao, AdminRole::Manajerial])?;

    let bytes = loop {
        let field = multipart.next_field().await.map_err(multipart_error)?;
        let Some(field) = field else {
            return Err(AppError::InvalidInput("Pilih foto yang akan diunggah."));
        };
        if field.name() == Some("file") {
            break field.bytes().await.map_err(multipart_error)?;
        }
    };

    if bytes.len() > media::MAX_BYTES {
        return Err(AppError::FileTooLarge);
    }
    let kind = media::detect(&bytes).ok_or(AppError::InvalidInput(
        "Foto harus berupa JPEG, PNG, atau WebP.",
    ))?;

    let file_path = media::new_file_path(OffsetDateTime::now_utc(), kind.ext)
        .map_err(|_| AppError::Internal("nama file acak gagal"))?;
    let full_path = state.config.upload_dir.join(&file_path);
    if let Some(parent) = full_path.parent() {
        tokio::fs::create_dir_all(parent)
            .await
            .map_err(|_| AppError::Internal("folder unggahan tidak bisa dibuat"))?;
    }
    tokio::fs::write(&full_path, &bytes)
        .await
        .map_err(|_| AppError::Internal("foto tidak bisa disimpan"))?;

    let size = i32::try_from(bytes.len()).map_err(|_| AppError::FileTooLarge)?;
    let id = match media_repo::insert(&state.db, &file_path, kind.mime, size, admin.id).await {
        Ok(id) => id,
        Err(e) => {
            // Jangan tinggalkan file tanpa catatan di database.
            let _ = tokio::fs::remove_file(&full_path).await;
            return Err(e.into());
        }
    };
    tracing::info!(admin_id = admin.id, media_id = id, "foto diunggah");

    Ok((
        StatusCode::CREATED,
        Json(Uploaded {
            id,
            url: format!("/api/media/{file_path}"),
            mime_type: kind.mime,
            size_bytes: bytes.len(),
        }),
    ))
}

fn multipart_error(e: axum::extract::multipart::MultipartError) -> AppError {
    if e.status() == StatusCode::PAYLOAD_TOO_LARGE {
        AppError::FileTooLarge
    } else {
        AppError::BadRequest
    }
}

pub async fn serve(
    State(state): State<AppState>,
    ApiPath(path): ApiPath<String>,
) -> Result<impl IntoResponse, AppError> {
    if !media::is_safe_path(&path) {
        return Err(AppError::NotFound);
    }
    let mime = media_repo::find_public_mime(&state.db, &path)
        .await?
        .ok_or(AppError::NotFound)?;
    let bytes = tokio::fs::read(state.config.upload_dir.join(&path))
        .await
        .map_err(|_| AppError::NotFound)?;

    Ok((
        [
            (CONTENT_TYPE, mime),
            // Nama file acak tidak pernah dipakai ulang, jadi aman disimpan lama di cache.
            (
                CACHE_CONTROL,
                "public, max-age=31536000, immutable".to_owned(),
            ),
            (X_CONTENT_TYPE_OPTIONS, "nosniff".to_owned()),
        ],
        bytes,
    ))
}
