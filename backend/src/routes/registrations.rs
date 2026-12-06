//! Pendaftaran anggota: formulir publik dan pengelolaan oleh admin (SA, KOMINFO, PAO).

use axum::{
    Json,
    extract::State,
    http::{
        StatusCode,
        header::{CACHE_CONTROL, CONTENT_DISPOSITION, CONTENT_TYPE},
    },
    response::IntoResponse,
};
use serde::{Deserialize, Serialize};
use time::OffsetDateTime;

use crate::{
    AppState,
    error::AppError,
    extract::{ApiJson, ApiPath, ApiQuery, ClientIp, paging},
    repositories::{
        admin_users::AdminRole,
        periods,
        registrations::{
            self as repo, AcceptOutcome, AdminRegistration, BasketPosition, ListFilter,
            RegistrationStatus, StatusCounts, escape_like,
        },
        sessions::CurrentAdmin,
    },
    services::{
        registration::{self as rules, RawRegistration},
        registration_export,
    },
};

const ROLES: &[AdminRole] = &[AdminRole::Pao];

const CLOSED: AppError = AppError::Conflict {
    code: "registration_closed",
    message: "Pendaftaran sedang tutup.",
};

// ---------- Publik ----------

#[derive(Serialize)]
pub struct StatusOutput {
    open: bool,
    period: Option<String>,
    #[serde(with = "time::serde::rfc3339::option")]
    opens_at: Option<OffsetDateTime>,
    #[serde(with = "time::serde::rfc3339::option")]
    closes_at: Option<OffsetDateTime>,
}

pub async fn status(State(state): State<AppState>) -> Result<Json<StatusOutput>, AppError> {
    let output = match periods::find_active(&state.db).await? {
        Some(p) => StatusOutput {
            open: rules::is_open(
                p.registration_opens_at,
                p.registration_closes_at,
                OffsetDateTime::now_utc(),
            ),
            period: Some(p.name),
            opens_at: p.registration_opens_at,
            closes_at: p.registration_closes_at,
        },
        None => StatusOutput {
            open: false,
            period: None,
            opens_at: None,
            closes_at: None,
        },
    };
    Ok(Json(output))
}

#[derive(Deserialize)]
pub struct RegisterInput {
    nim: String,
    full_name: String,
    major: String,
    cohort_year: i32,
    whatsapp: String,
    #[serde(default)]
    preferred_position: Option<BasketPosition>,
    #[serde(default)]
    experience: Option<String>,
    #[serde(default)]
    birth_day: Option<i32>,
    #[serde(default)]
    birth_month: Option<i32>,
    #[serde(default)]
    agree: bool,
}

#[derive(Serialize)]
pub struct RegisterOutput {
    status: RegistrationStatus,
    period: String,
}

pub async fn register(
    State(state): State<AppState>,
    ClientIp(ip): ClientIp,
    ApiJson(input): ApiJson<RegisterInput>,
) -> Result<(StatusCode, Json<RegisterOutput>), AppError> {
    if state.registration_limiter.hit(&ip) {
        return Err(AppError::TooManyRequests);
    }
    let now = OffsetDateTime::now_utc();
    let period = periods::find_active(&state.db).await?.ok_or(CLOSED)?;
    if !rules::is_open(
        period.registration_opens_at,
        period.registration_closes_at,
        now,
    ) {
        return Err(CLOSED);
    }

    let clean = rules::validate(
        &RawRegistration {
            nim: &input.nim,
            full_name: &input.full_name,
            major: &input.major,
            cohort_year: input.cohort_year,
            whatsapp: &input.whatsapp,
            experience: input.experience.as_deref(),
            birth_day: input.birth_day,
            birth_month: input.birth_month,
            agree: input.agree,
        },
        now,
    )?;

    if let Err(err) = repo::insert(&state.db, period.id, &clean, input.preferred_position).await {
        let duplicate = err
            .as_database_error()
            .is_some_and(|e| e.is_unique_violation());
        return Err(if duplicate {
            AppError::Conflict {
                code: "already_registered",
                message: "NIM ini sudah terdaftar di periode ini.",
            }
        } else {
            err.into()
        });
    }
    // NIM dan nomor tidak dicatat di log.
    tracing::info!(period_id = period.id, "pendaftar baru");
    Ok((
        StatusCode::CREATED,
        Json(RegisterOutput {
            status: RegistrationStatus::Terdaftar,
            period: period.name,
        }),
    ))
}

// ---------- Admin ----------

#[derive(Deserialize)]
pub struct AdminQuery {
    period_id: Option<i64>,
    status: Option<RegistrationStatus>,
    q: Option<String>,
    page: Option<i64>,
    per_page: Option<i64>,
}

#[derive(Serialize)]
pub struct AdminList {
    data: Vec<AdminRegistration>,
    page: i64,
    per_page: i64,
    total: i64,
    counts: StatusCounts,
}

pub async fn list_admin(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiQuery(q): ApiQuery<AdminQuery>,
) -> Result<Json<AdminList>, AppError> {
    admin.require(ROLES)?;
    let (page, per_page, offset) = paging(q.page, q.per_page);
    let period_id = match q.period_id {
        Some(id) => Some(id),
        None => periods::find_active(&state.db).await?.map(|p| p.id),
    };
    let Some(period_id) = period_id else {
        return Ok(Json(AdminList {
            data: Vec::new(),
            page,
            per_page,
            total: 0,
            counts: StatusCounts::default(),
        }));
    };

    let search =
        q.q.as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(escape_like);
    let filter = ListFilter {
        period_id,
        status: q.status,
        q: search.as_deref(),
    };
    let (data, total) = repo::list(&state.db, &filter, per_page, offset).await?;
    let counts = repo::counts(&state.db, period_id).await?;
    Ok(Json(AdminList {
        data,
        page,
        per_page,
        total,
        counts,
    }))
}

#[derive(Deserialize)]
pub struct ExportQuery {
    period_id: Option<i64>,
    status: Option<RegistrationStatus>,
    q: Option<String>,
}

pub(crate) const XLSX: &str = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/// Unduh pendaftar sesuai saringan sebagai file Excel.
pub async fn export(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiQuery(q): ApiQuery<ExportQuery>,
) -> Result<impl IntoResponse, AppError> {
    admin.require(ROLES)?;
    let period = match q.period_id {
        Some(id) => periods::find(&state.db, id).await?,
        None => periods::find_active(&state.db).await?,
    }
    .ok_or(AppError::NotFound)?;

    let search =
        q.q.as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(escape_like);
    let filter = ListFilter {
        period_id: period.id,
        status: q.status,
        q: search.as_deref(),
    };
    let max = registration_export::MAX_ROWS;
    let rows = repo::list_all(&state.db, &filter, max as i64 + 1).await?;
    if rows.len() > max {
        return Err(AppError::Conflict {
            code: "export_too_large",
            message: "Lebih dari 5000 pendaftar. Saring per status dulu, lalu unduh.",
        });
    }
    let bytes = registration_export::build(&rows)
        .map_err(|_| AppError::Internal("gagal membuat file Excel"))?;
    let name = registration_export::file_name(&period.name, OffsetDateTime::now_utc());
    // Data pribadi tidak dicatat, hanya siapa dan berapa baris.
    tracing::info!(
        admin_id = admin.id,
        period_id = period.id,
        rows = rows.len(),
        "ekspor pendaftar"
    );
    Ok((
        [
            (CONTENT_TYPE, XLSX.to_owned()),
            (
                CONTENT_DISPOSITION,
                format!("attachment; filename=\"{name}\""),
            ),
            (CACHE_CONTROL, "no-store".to_owned()),
        ],
        bytes,
    ))
}

#[derive(Deserialize)]
pub struct UpdateInput {
    status: RegistrationStatus,
}

pub async fn update(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
    ApiJson(input): ApiJson<UpdateInput>,
) -> Result<Json<AdminRegistration>, AppError> {
    admin.require(ROLES)?;
    if input.status == RegistrationStatus::Anggota {
        return Err(AppError::InvalidInput(
            "Pakai tombol Jadikan anggota untuk status anggota.",
        ));
    }
    let current = find_or_404(&state, id).await?;
    if current.status == RegistrationStatus::Anggota
        || !repo::set_attendance(&state.db, id, input.status).await?
    {
        return Err(AppError::Conflict {
            code: "already_member",
            message: "Pendaftar ini sudah menjadi anggota.",
        });
    }
    tracing::info!(admin_id = admin.id, registration_id = id, status = ?input.status, "status pendaftar diubah");
    Ok(Json(find_or_404(&state, id).await?))
}

pub async fn accept(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
) -> Result<Json<AdminRegistration>, AppError> {
    admin.require(ROLES)?;
    match repo::accept(&state.db, id).await? {
        AcceptOutcome::Accepted => {}
        AcceptOutcome::NotFound => return Err(AppError::NotFound),
        AcceptOutcome::NotAttended => {
            return Err(AppError::Conflict {
                code: "not_attended",
                message: "Hanya pendaftar yang hadir Tour and Exhibition yang bisa dijadikan anggota.",
            });
        }
    }
    tracing::info!(
        admin_id = admin.id,
        registration_id = id,
        "pendaftar jadi anggota"
    );
    Ok(Json(find_or_404(&state, id).await?))
}

pub async fn remove(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
) -> Result<StatusCode, AppError> {
    admin.require(ROLES)?;
    if !repo::delete_unprocessed(&state.db, id).await? {
        find_or_404(&state, id).await?;
        return Err(AppError::Conflict {
            code: "cannot_delete",
            message: "Hanya pendaftar berstatus Terdaftar yang bisa dihapus.",
        });
    }
    tracing::info!(
        admin_id = admin.id,
        registration_id = id,
        "pendaftar dihapus"
    );
    Ok(StatusCode::NO_CONTENT)
}

async fn find_or_404(state: &AppState, id: i64) -> Result<AdminRegistration, AppError> {
    repo::find(&state.db, id).await?.ok_or(AppError::NotFound)
}
