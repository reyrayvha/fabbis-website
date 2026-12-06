//! Anggota: dibaca SA, KOMINFO, PAO, Manajerial; diubah SA, KOMINFO, PAO.
//! Status: aktif, demisioner (mantan pengurus), alumni (lewat `routes::alumni::from_member`).

use axum::{Json, extract::State, http::StatusCode};
use serde::{Deserialize, Serialize};
use time::OffsetDateTime;

use crate::{
    AppState,
    error::AppError,
    extract::{ApiJson, ApiPath, ApiQuery, double_option, paging},
    repositories::{
        admin_users::AdminRole,
        media as media_repo,
        members::{self as repo, AdminMember, MemberRecord, MemberStatus},
        registrations::escape_like,
        sessions::CurrentAdmin,
    },
    services::member::{RawMember, validate},
};

const READ: &[AdminRole] = &[AdminRole::Pao, AdminRole::Manajerial];
pub(crate) const WRITE: &[AdminRole] = &[AdminRole::Pao];

pub(crate) const MEMBER_IS_ALUMNI: AppError = AppError::Conflict {
    code: "member_is_alumni",
    message: "Anggota ini sudah tercatat sebagai alumni. Bila salah, hapus data alumninya di panel Alumni.",
};

const NIM_TAKEN: AppError = AppError::Conflict {
    code: "nim_taken",
    message: "NIM ini sudah dipakai anggota lain.",
};

#[derive(Deserialize)]
pub struct ListQuery {
    status: Option<MemberStatus>,
    q: Option<String>,
    page: Option<i64>,
    per_page: Option<i64>,
}

#[derive(Serialize)]
pub struct Page {
    data: Vec<AdminMember>,
    page: i64,
    per_page: i64,
    total: i64,
}

pub async fn list(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiQuery(q): ApiQuery<ListQuery>,
) -> Result<Json<Page>, AppError> {
    admin.require(READ)?;
    let (page, per_page, offset) = paging(q.page, q.per_page);
    let search =
        q.q.as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(escape_like);
    let (data, total) =
        repo::list(&state.db, q.status, search.as_deref(), per_page, offset).await?;
    Ok(Json(Page {
        data,
        page,
        per_page,
        total,
    }))
}

#[derive(Deserialize)]
pub struct CreateInput {
    #[serde(default)]
    nim: Option<String>,
    full_name: String,
    major: String,
    #[serde(default)]
    cohort_year: Option<i32>,
    #[serde(default)]
    whatsapp: Option<String>,
    #[serde(default)]
    photo_id: Option<i64>,
    #[serde(default)]
    status: Option<MemberStatus>,
    #[serde(default)]
    graduation_year: Option<i32>,
    #[serde(default)]
    instagram: Option<String>,
    #[serde(default)]
    tiktok: Option<String>,
    #[serde(default)]
    birth_day: Option<i32>,
    #[serde(default)]
    birth_month: Option<i32>,
}

pub async fn create(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiJson(input): ApiJson<CreateInput>,
) -> Result<(StatusCode, Json<AdminMember>), AppError> {
    admin.require(WRITE)?;
    if input.status.is_some_and(|s| s != MemberStatus::Aktif) {
        return Err(AppError::InvalidInput(
            "Anggota baru berstatus aktif. Alumni lama ditambahkan di panel Alumni.",
        ));
    }
    let clean = validate(
        &RawMember {
            nim: input.nim.as_deref(),
            full_name: &input.full_name,
            major: &input.major,
            cohort_year: input.cohort_year,
            whatsapp: input.whatsapp.as_deref(),
            graduation_year: input.graduation_year,
            instagram: input.instagram.as_deref(),
            tiktok: input.tiktok.as_deref(),
            birth_day: input.birth_day,
            birth_month: input.birth_month,
        },
        OffsetDateTime::now_utc().year(),
    )?;
    check_photo(&state, input.photo_id).await?;
    let record = MemberRecord {
        clean: &clean,
        photo_id: input.photo_id,
        status: input.status.unwrap_or_default(),
    };
    let id = repo::insert(&state.db, &record).await?.ok_or(NIM_TAKEN)?;
    tracing::info!(admin_id = admin.id, member_id = id, "anggota disimpan");
    Ok((StatusCode::CREATED, Json(find_or_404(&state, id).await?)))
}

/// Field yang tidak dikirim tidak berubah; field yang boleh kosong bisa diisi `null`.
#[derive(Deserialize)]
pub struct UpdateInput {
    #[serde(default, deserialize_with = "double_option")]
    nim: Option<Option<String>>,
    full_name: Option<String>,
    major: Option<String>,
    #[serde(default, deserialize_with = "double_option")]
    cohort_year: Option<Option<i32>>,
    #[serde(default, deserialize_with = "double_option")]
    whatsapp: Option<Option<String>>,
    #[serde(default, deserialize_with = "double_option")]
    photo_id: Option<Option<i64>>,
    status: Option<MemberStatus>,
    #[serde(default, deserialize_with = "double_option")]
    graduation_year: Option<Option<i32>>,
    #[serde(default, deserialize_with = "double_option")]
    instagram: Option<Option<String>>,
    #[serde(default, deserialize_with = "double_option")]
    tiktok: Option<Option<String>>,
    #[serde(default, deserialize_with = "double_option")]
    birth_day: Option<Option<i32>>,
    #[serde(default, deserialize_with = "double_option")]
    birth_month: Option<Option<i32>>,
}

pub async fn update(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
    ApiJson(input): ApiJson<UpdateInput>,
) -> Result<Json<AdminMember>, AppError> {
    admin.require(WRITE)?;
    let current = find_or_404(&state, id).await?;
    let status = input.status.unwrap_or(current.status);
    check_status_change(&current, status)?;
    let nim = input.nim.unwrap_or(current.nim);
    let whatsapp = input.whatsapp.unwrap_or(current.whatsapp);
    let instagram = input.instagram.unwrap_or(current.instagram);
    let tiktok = input.tiktok.unwrap_or(current.tiktok);
    let clean = validate(
        &RawMember {
            nim: nim.as_deref(),
            full_name: input.full_name.as_deref().unwrap_or(&current.full_name),
            major: input.major.as_deref().unwrap_or(&current.major),
            cohort_year: input
                .cohort_year
                .unwrap_or(current.cohort_year.map(i32::from)),
            whatsapp: whatsapp.as_deref(),
            graduation_year: input
                .graduation_year
                .unwrap_or(current.graduation_year.map(i32::from)),
            instagram: instagram.as_deref(),
            tiktok: tiktok.as_deref(),
            birth_day: input.birth_day.unwrap_or(current.birth_day.map(i32::from)),
            birth_month: input
                .birth_month
                .unwrap_or(current.birth_month.map(i32::from)),
        },
        OffsetDateTime::now_utc().year(),
    )?;
    let photo_id = input.photo_id.unwrap_or(current.photo_id);
    if photo_id != current.photo_id {
        check_photo(&state, photo_id).await?;
    }
    let record = MemberRecord {
        clean: &clean,
        photo_id,
        status,
    };
    match repo::update(&state.db, id, &record).await {
        Ok(true) => {}
        Ok(false) => return Err(AppError::NotFound),
        Err(err)
            if err
                .as_database_error()
                .is_some_and(|e| e.is_unique_violation()) =>
        {
            return Err(NIM_TAKEN);
        }
        Err(err) => return Err(err.into()),
    }
    tracing::info!(admin_id = admin.id, member_id = id, "anggota diubah");
    Ok(Json(find_or_404(&state, id).await?))
}

pub async fn remove(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
) -> Result<StatusCode, AppError> {
    admin.require(WRITE)?;
    if !repo::soft_delete(&state.db, id).await? {
        return Err(AppError::NotFound);
    }
    tracing::info!(admin_id = admin.id, member_id = id, "anggota dihapus");
    Ok(StatusCode::NO_CONTENT)
}

/// Aturan perpindahan status: demisioner hanya untuk mantan pengurus; alumni hanya lewat
/// "Jadikan alumni"; alumni tidak bisa dikembalikan dari sini.
fn check_status_change(current: &AdminMember, next: MemberStatus) -> Result<(), AppError> {
    if next == current.status {
        return Ok(());
    }
    match (current.status, next) {
        (MemberStatus::Alumni, _) => Err(MEMBER_IS_ALUMNI),
        (_, MemberStatus::Alumni) => Err(AppError::InvalidInput(
            "Pakai tombol Jadikan alumni untuk memindahkan anggota ke alumni.",
        )),
        (_, MemberStatus::Demisioner) if !current.was_board => Err(AppError::InvalidInput(
            "Hanya mantan pengurus yang bisa menjadi demisioner.",
        )),
        _ => Ok(()),
    }
}

async fn find_or_404(state: &AppState, id: i64) -> Result<AdminMember, AppError> {
    repo::find(&state.db, id).await?.ok_or(AppError::NotFound)
}

async fn check_photo(state: &AppState, photo_id: Option<i64>) -> Result<(), AppError> {
    match photo_id {
        Some(id) if !media_repo::is_public_image(&state.db, id).await? => {
            Err(AppError::InvalidInput("Foto tidak ditemukan."))
        }
        _ => Ok(()),
    }
}
