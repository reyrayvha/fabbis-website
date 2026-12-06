//! Ulang tahun anggota. Publik: yang berulang tahun hari ini di Tim. Admin: SA dan KOMINFO.

use axum::{Json, extract::State, http::StatusCode};
use serde::{Deserialize, Serialize};
use time::{Date, OffsetDateTime, UtcOffset};

use crate::{
    AppState,
    error::AppError,
    extract::{ApiJson, ApiPath},
    repositories::{
        birthday_templates as templates,
        birthdays::{self as repo, AdminBirthday, MissingBirthday, PublicBirthday},
        media,
        sessions::CurrentAdmin,
    },
    services::{birthday::celebrated_on, birthday_template as rules},
};

/// Hari ini dalam WIB: ucapan mengikuti tanggal di Indonesia, bukan UTC.
fn today_wib() -> Date {
    let wib = UtcOffset::from_hms(7, 0, 0).expect("offset WIB valid");
    OffsetDateTime::now_utc().to_offset(wib).date()
}

#[derive(Serialize)]
pub struct TodayOutput {
    data: Vec<PublicBirthday>,
}

pub async fn today(State(state): State<AppState>) -> Result<Json<TodayOutput>, AppError> {
    let data = repo::today_in_team(&state.db, &celebrated_on(today_wib())).await?;
    Ok(Json(TodayOutput { data }))
}

#[derive(Serialize)]
pub struct AdminOutput {
    /// `YYYY-MM-DD` dalam WIB, supaya panel menghitung "hari ini" sama dengan server.
    today: String,
    data: Vec<AdminBirthday>,
    missing: Vec<MissingBirthday>,
}

pub async fn admin_list(
    State(state): State<AppState>,
    admin: CurrentAdmin,
) -> Result<Json<AdminOutput>, AppError> {
    admin.require(&[])?;
    let today = today_wib();
    Ok(Json(AdminOutput {
        today: format!(
            "{:04}-{:02}-{:02}",
            today.year(),
            u8::from(today.month()),
            today.day()
        ),
        data: repo::list(&state.db).await?,
        missing: repo::missing(&state.db).await?,
    }))
}

// Template kartu ulang tahun (SA, KOMINFO) ---------------------------------------------------

#[derive(Serialize)]
pub struct TemplatesOutput {
    #[serde(flatten)]
    settings: templates::Settings,
    data: Vec<templates::Template>,
}

pub async fn template_list(
    State(state): State<AppState>,
    admin: CurrentAdmin,
) -> Result<Json<TemplatesOutput>, AppError> {
    admin.require(&[])?;
    Ok(Json(TemplatesOutput {
        settings: templates::settings(&state.db).await?,
        data: templates::list(&state.db).await?,
    }))
}

#[derive(Deserialize)]
pub struct TemplateInput {
    name: String,
    background_id: i64,
}

/// Nama dan latar (harus gambar publik yang ada).
async fn clean_template(state: &AppState, input: TemplateInput) -> Result<(String, i64), AppError> {
    let name = rules::clean_name(&input.name)?;
    if !media::is_public_image(&state.db, input.background_id).await? {
        return Err(AppError::InvalidInput(
            "Gambar latar tidak ditemukan. Unggah ulang gambarnya.",
        ));
    }
    Ok((name, input.background_id))
}

pub async fn template_create(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiJson(input): ApiJson<TemplateInput>,
) -> Result<(StatusCode, Json<templates::Template>), AppError> {
    admin.require(&[])?;
    let (name, background_id) = clean_template(&state, input).await?;
    if templates::count(&state.db).await? >= rules::MAX_TEMPLATES {
        return Err(AppError::Conflict {
            code: "too_many_templates",
            message: "Paling banyak 20 template. Hapus template yang tidak dipakai dulu.",
        });
    }
    let id = templates::insert(&state.db, &name, background_id, admin.id).await?;
    tracing::info!(
        admin_id = admin.id,
        template_id = id,
        "template ulang tahun dibuat"
    );
    let created = templates::find(&state.db, id)
        .await?
        .ok_or(AppError::NotFound)?;
    Ok((StatusCode::CREATED, Json(created)))
}

pub async fn template_update(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
    ApiJson(input): ApiJson<TemplateInput>,
) -> Result<Json<templates::Template>, AppError> {
    admin.require(&[])?;
    let (name, background_id) = clean_template(&state, input).await?;
    if !templates::update(&state.db, id, &name, background_id).await? {
        return Err(AppError::NotFound);
    }
    tracing::info!(
        admin_id = admin.id,
        template_id = id,
        "template ulang tahun diubah"
    );
    Ok(Json(
        templates::find(&state.db, id)
            .await?
            .ok_or(AppError::NotFound)?,
    ))
}

pub async fn template_remove(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
) -> Result<StatusCode, AppError> {
    admin.require(&[])?;
    if !templates::delete(&state.db, id).await? {
        return Err(AppError::NotFound);
    }
    tracing::info!(
        admin_id = admin.id,
        template_id = id,
        "template ulang tahun dihapus"
    );
    Ok(StatusCode::NO_CONTENT)
}

#[derive(Deserialize)]
pub struct SettingsInput {
    active_id: Option<i64>,
}

pub async fn settings_save(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiJson(input): ApiJson<SettingsInput>,
) -> Result<Json<templates::Settings>, AppError> {
    admin.require(&[])?;
    if !templates::save_settings(&state.db, input.active_id).await? {
        return Err(AppError::NotFound);
    }
    tracing::info!(admin_id = admin.id, "pengaturan kartu ulang tahun disimpan");
    Ok(Json(templates::settings(&state.db).await?))
}
