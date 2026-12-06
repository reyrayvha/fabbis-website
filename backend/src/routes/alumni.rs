//! Alumni dan demisioner. Publik: daftar (nama, angkatan, kota/pekerjaan bila diizinkan) dan
//! formulir jaringan alumni. Admin: SA, KOMINFO, PAO.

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
    extract::{ApiJson, ApiPath, ApiQuery, ClientIp, double_option, paging},
    repositories::{
        alumni::{self as repo, AdminAlumnus, NIM_INDEX, PublicPerson, Source},
        comments::ReviewStatus,
        members::{self as members_repo, MemberStatus},
        registrations::escape_like,
        sessions::CurrentAdmin,
    },
    routes::{
        members::{MEMBER_IS_ALUMNI, WRITE},
        registrations::XLSX,
    },
    services::{
        alumni::{CleanAlumnus, PUBLIC_LIMIT, RawAlumnus, validate, validate_self},
        alumni_export,
        comment::is_bot,
    },
};

const NIM_TAKEN: AppError = AppError::Conflict {
    code: "nim_taken",
    message: "NIM ini sudah dipakai alumni lain.",
};

fn this_year() -> i32 {
    OffsetDateTime::now_utc().year()
}

/// Bentrok NIM menjadi `409 nim_taken`; galat lain diteruskan.
fn map_nim_conflict(err: sqlx::Error) -> AppError {
    let is_nim = err
        .as_database_error()
        .is_some_and(|e| e.is_unique_violation() && e.constraint() == Some(NIM_INDEX));
    if is_nim { NIM_TAKEN } else { err.into() }
}

#[derive(Serialize)]
pub struct PublicList {
    demisioner: Vec<PublicPerson>,
    alumni: Vec<PublicPerson>,
}

pub async fn list_public(State(state): State<AppState>) -> Result<Json<PublicList>, AppError> {
    Ok(Json(PublicList {
        demisioner: repo::public_demisioner(&state.db, PUBLIC_LIMIT).await?,
        alumni: repo::public_alumni(&state.db, PUBLIC_LIMIT).await?,
    }))
}

#[derive(Deserialize)]
pub struct SubmitInput {
    full_name: String,
    #[serde(default)]
    cohort_year: Option<i32>,
    #[serde(default)]
    graduation_year: Option<i32>,
    #[serde(default)]
    major: Option<String>,
    #[serde(default)]
    whatsapp: Option<String>,
    #[serde(default)]
    domicile: Option<String>,
    #[serde(default)]
    occupation: Option<String>,
    #[serde(default)]
    show_details: bool,
    /// Isian jebakan bot (disembunyikan di formulir).
    #[serde(default)]
    website: Option<String>,
}

#[derive(Serialize)]
pub struct Submitted {
    status: ReviewStatus,
}

/// Jaringan alumni: alumni mendaftarkan diri; tampil setelah diterima admin.
pub async fn submit(
    State(state): State<AppState>,
    ClientIp(ip): ClientIp,
    ApiJson(input): ApiJson<SubmitInput>,
) -> Result<(StatusCode, Json<Submitted>), AppError> {
    if state.alumni_limiter.hit(&ip) {
        return Err(AppError::TooManyRequests);
    }
    let clean = validate_self(
        &RawAlumnus {
            full_name: &input.full_name,
            cohort_year: input.cohort_year,
            major: input.major.as_deref(),
            graduation_year: input.graduation_year,
            nim: None,
            whatsapp: input.whatsapp.as_deref(),
            domicile: input.domicile.as_deref(),
            occupation: input.occupation.as_deref(),
            show_details: input.show_details,
        },
        this_year(),
    )?;
    if is_bot(input.website.as_deref()) {
        tracing::info!("kiriman alumni jebakan bot diabaikan");
    } else {
        let mut conn = state.db.acquire().await?;
        let id = repo::insert(&mut conn, &clean, None, Source::SelfSubmitted).await?;
        tracing::info!(alumni_id = id, "kiriman jaringan alumni masuk");
    }
    Ok((
        StatusCode::ACCEPTED,
        Json(Submitted {
            status: ReviewStatus::Menunggu,
        }),
    ))
}

#[derive(Deserialize)]
pub struct ListQuery {
    status: Option<ReviewStatus>,
    q: Option<String>,
    cohort_year: Option<i16>,
    page: Option<i64>,
    per_page: Option<i64>,
}

#[derive(Serialize)]
pub struct Page {
    data: Vec<AdminAlumnus>,
    page: i64,
    per_page: i64,
    total: i64,
    /// Jumlah kiriman menunggu persetujuan.
    pending: i64,
}

pub async fn list_admin(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiQuery(q): ApiQuery<ListQuery>,
) -> Result<Json<Page>, AppError> {
    admin.require(WRITE)?;
    let (page, per_page, offset) = paging(q.page, q.per_page);
    let search =
        q.q.as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(escape_like);
    let (data, total) = repo::list(
        &state.db,
        search.as_deref(),
        q.cohort_year,
        q.status.unwrap_or(ReviewStatus::Disetujui),
        per_page,
        offset,
    )
    .await?;
    Ok(Json(Page {
        data,
        page,
        per_page,
        total,
        pending: repo::pending_count(&state.db).await?,
    }))
}

#[derive(Deserialize)]
pub struct CreateInput {
    full_name: String,
    #[serde(default)]
    cohort_year: Option<i32>,
    #[serde(default)]
    major: Option<String>,
    #[serde(default)]
    graduation_year: Option<i32>,
    #[serde(default)]
    nim: Option<String>,
    #[serde(default)]
    whatsapp: Option<String>,
    #[serde(default)]
    domicile: Option<String>,
    #[serde(default)]
    occupation: Option<String>,
    #[serde(default)]
    show_details: bool,
}

pub async fn create(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiJson(input): ApiJson<CreateInput>,
) -> Result<(StatusCode, Json<AdminAlumnus>), AppError> {
    admin.require(WRITE)?;
    let clean = validate(
        &RawAlumnus {
            full_name: &input.full_name,
            cohort_year: input.cohort_year,
            major: input.major.as_deref(),
            graduation_year: input.graduation_year,
            nim: input.nim.as_deref(),
            whatsapp: input.whatsapp.as_deref(),
            domicile: input.domicile.as_deref(),
            occupation: input.occupation.as_deref(),
            show_details: input.show_details,
        },
        this_year(),
    )?;
    let mut conn = state.db.acquire().await?;
    let id = repo::insert(&mut conn, &clean, None, Source::Admin)
        .await
        .map_err(map_nim_conflict)?;
    tracing::info!(admin_id = admin.id, alumni_id = id, "alumni disimpan");
    Ok((StatusCode::CREATED, Json(find_or_404(&state, id).await?)))
}

/// Field yang tidak dikirim tidak berubah; field yang boleh kosong bisa diisi `null`.
#[derive(Deserialize)]
pub struct UpdateInput {
    full_name: Option<String>,
    #[serde(default, deserialize_with = "double_option")]
    cohort_year: Option<Option<i32>>,
    #[serde(default, deserialize_with = "double_option")]
    major: Option<Option<String>>,
    #[serde(default, deserialize_with = "double_option")]
    graduation_year: Option<Option<i32>>,
    #[serde(default, deserialize_with = "double_option")]
    nim: Option<Option<String>>,
    #[serde(default, deserialize_with = "double_option")]
    whatsapp: Option<Option<String>>,
    #[serde(default, deserialize_with = "double_option")]
    domicile: Option<Option<String>>,
    #[serde(default, deserialize_with = "double_option")]
    occupation: Option<Option<String>>,
    show_details: Option<bool>,
    /// Hanya `disetujui` (menerima kiriman).
    status: Option<ReviewStatus>,
}

pub async fn update(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
    ApiJson(input): ApiJson<UpdateInput>,
) -> Result<Json<AdminAlumnus>, AppError> {
    admin.require(WRITE)?;
    let approve = match input.status {
        None => false,
        Some(ReviewStatus::Disetujui) => true,
        Some(_) => {
            return Err(AppError::InvalidInput(
                "Kiriman hanya bisa diterima; untuk menolak, hapus kirimannya.",
            ));
        }
    };
    let current = find_or_404(&state, id).await?;
    let major = input.major.unwrap_or(current.major);
    let nim = input.nim.unwrap_or(current.nim);
    let whatsapp = input.whatsapp.unwrap_or(current.whatsapp);
    let domicile = input.domicile.unwrap_or(current.domicile);
    let occupation = input.occupation.unwrap_or(current.occupation);
    let clean = validate(
        &RawAlumnus {
            full_name: input.full_name.as_deref().unwrap_or(&current.full_name),
            cohort_year: input
                .cohort_year
                .unwrap_or(current.cohort_year.map(i32::from)),
            major: major.as_deref(),
            graduation_year: input
                .graduation_year
                .unwrap_or(current.graduation_year.map(i32::from)),
            nim: nim.as_deref(),
            whatsapp: whatsapp.as_deref(),
            domicile: domicile.as_deref(),
            occupation: occupation.as_deref(),
            show_details: input.show_details.unwrap_or(current.show_details),
        },
        this_year(),
    )?;
    if !repo::update(&state.db, id, &clean, approve)
        .await
        .map_err(map_nim_conflict)?
    {
        return Err(AppError::NotFound);
    }
    if approve && current.status == ReviewStatus::Menunggu {
        tracing::info!(
            admin_id = admin.id,
            alumni_id = id,
            "kiriman alumni diterima"
        );
    } else {
        tracing::info!(admin_id = admin.id, alumni_id = id, "alumni diubah");
    }
    Ok(Json(find_or_404(&state, id).await?))
}

#[derive(Deserialize)]
pub struct MergeInput {
    into_id: i64,
}

/// Gabungkan kiriman menunggu ke data alumni lama (misalnya alumni yang dulu ditambahkan pengurus).
pub async fn merge(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
    ApiJson(input): ApiJson<MergeInput>,
) -> Result<Json<AdminAlumnus>, AppError> {
    admin.require(WRITE)?;
    let from = find_or_404(&state, id).await?;
    let into = find_or_404(&state, input.into_id).await?;
    if from.status != ReviewStatus::Menunggu {
        return Err(AppError::InvalidInput(
            "Hanya kiriman yang menunggu yang bisa digabungkan.",
        ));
    }
    if into.status != ReviewStatus::Disetujui {
        return Err(AppError::InvalidInput(
            "Gabungkan ke alumni yang sudah terdaftar.",
        ));
    }
    if !repo::merge(&state.db, id, input.into_id).await? {
        return Err(AppError::InvalidInput(
            "Tahun lulus tidak boleh sebelum angkatan. Ubah salah satu data dulu.",
        ));
    }
    tracing::info!(
        admin_id = admin.id,
        from_id = id,
        alumni_id = input.into_id,
        "kiriman alumni digabungkan"
    );
    Ok(Json(find_or_404(&state, input.into_id).await?))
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
    tracing::info!(admin_id = admin.id, alumni_id = id, "alumni dihapus");
    Ok(StatusCode::NO_CONTENT)
}

/// Unduh semua alumni disetujui sebagai Excel.
pub async fn export(
    State(state): State<AppState>,
    admin: CurrentAdmin,
) -> Result<impl IntoResponse, AppError> {
    admin.require(WRITE)?;
    let max = alumni_export::MAX_ROWS;
    let rows = repo::list_approved(&state.db, max as i64 + 1).await?;
    if rows.len() > max {
        return Err(AppError::Conflict {
            code: "export_too_large",
            message: "Lebih dari 5000 alumni; hubungi pengembang.",
        });
    }
    let bytes =
        alumni_export::build(&rows).map_err(|_| AppError::Internal("gagal membuat file Excel"))?;
    let name = alumni_export::file_name(OffsetDateTime::now_utc());
    // Data pribadi tidak dicatat, hanya siapa dan berapa baris.
    tracing::info!(admin_id = admin.id, rows = rows.len(), "ekspor alumni");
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
pub struct FromMemberInput {
    #[serde(default)]
    cohort_year: Option<i32>,
    #[serde(default)]
    graduation_year: Option<i32>,
}

/// "Jadikan alumni": salin data anggota ke alumni dan ubah statusnya, dalam satu transaksi.
pub async fn from_member(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(member_id): ApiPath<i64>,
    ApiJson(input): ApiJson<FromMemberInput>,
) -> Result<(StatusCode, Json<AdminAlumnus>), AppError> {
    admin.require(WRITE)?;
    let mut tx = state.db.begin().await?;
    let member = members_repo::lock(&mut tx, member_id)
        .await?
        .ok_or(AppError::NotFound)?;
    if member.status == MemberStatus::Alumni {
        return Err(MEMBER_IS_ALUMNI);
    }
    let clean: CleanAlumnus = validate(
        &RawAlumnus {
            full_name: &member.full_name,
            cohort_year: input.cohort_year.or(member.cohort_year.map(i32::from)),
            major: Some(&member.major),
            graduation_year: input
                .graduation_year
                .or(member.graduation_year.map(i32::from)),
            nim: member.nim.as_deref(),
            whatsapp: member.whatsapp.as_deref(),
            domicile: None,
            occupation: None,
            show_details: false,
        },
        this_year(),
    )?;
    let id = repo::insert(&mut tx, &clean, Some(member_id), Source::Admin)
        .await
        .map_err(map_nim_conflict)?;
    members_repo::set_alumni(&mut tx, member_id, clean.cohort_year, clean.graduation_year).await?;
    tx.commit().await?;
    tracing::info!(
        admin_id = admin.id,
        member_id,
        alumni_id = id,
        "anggota dijadikan alumni"
    );
    Ok((StatusCode::CREATED, Json(find_or_404(&state, id).await?)))
}

async fn find_or_404(state: &AppState, id: i64) -> Result<AdminAlumnus, AppError> {
    repo::find(&state.db, id).await?.ok_or(AppError::NotFound)
}
