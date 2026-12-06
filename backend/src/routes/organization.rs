//! Unit, jabatan, dan susunan pengurus: halaman publik dan pengelolaan oleh admin (SA dan KOMINFO).

use axum::{Json, extract::State, http::StatusCode};
use serde::{Deserialize, Serialize};

use crate::{
    AppState,
    error::AppError,
    extract::{ApiJson, ApiPath, ApiQuery},
    repositories::{
        members,
        organization::{self as repo, AdminBoardItem, Position, PublicBoardRow, Unit},
        periods,
        sessions::CurrentAdmin,
    },
    services::organization::{validate_position, validate_unit},
};

// ---------- Publik ----------

#[derive(Serialize)]
pub struct BoardPerson {
    /// Sama dengan `id` di GET /api/athletes, supaya orang yang atlet sekaligus pengurus cukup satu kartu.
    member_id: i64,
    full_name: String,
    photo_url: Option<String>,
    position: String,
    instagram: Option<String>,
    tiktok: Option<String>,
}

#[derive(Serialize)]
pub struct PublicUnit {
    code: String,
    short_name: String,
    name: String,
    description: String,
    main_duty: String,
    board: Vec<BoardPerson>,
}

fn public_unit(unit: Unit, rows: &mut Vec<PublicBoardRow>) -> PublicUnit {
    // Ambil baris milik unit ini; urutan jabatan dari query tetap terjaga.
    let (mine, rest): (Vec<_>, Vec<_>) = rows.drain(..).partition(|r| r.unit_id == unit.id);
    *rows = rest;
    PublicUnit {
        code: unit.code,
        short_name: unit.short_name,
        name: unit.name,
        description: unit.description,
        main_duty: unit.main_duty,
        board: mine
            .into_iter()
            .map(|r| BoardPerson {
                member_id: r.member_id,
                full_name: r.full_name,
                photo_url: r.photo_url,
                position: r.position,
                instagram: r.instagram,
                tiktok: r.tiktok,
            })
            .collect(),
    }
}

#[derive(Serialize)]
pub struct Organization {
    period: Option<String>,
    units: Vec<PublicUnit>,
}

pub async fn organization(State(state): State<AppState>) -> Result<Json<Organization>, AppError> {
    let period = periods::find_active(&state.db).await?;
    let mut rows = match &period {
        Some(p) => repo::public_board(&state.db, p.id, None).await?,
        None => Vec::new(),
    };
    let units = repo::list_units(&state.db)
        .await?
        .into_iter()
        .map(|u| public_unit(u, &mut rows))
        .collect();
    Ok(Json(Organization {
        period: period.map(|p| p.name),
        units,
    }))
}

#[derive(Serialize)]
pub struct OneUnit {
    period: Option<String>,
    unit: PublicUnit,
}

pub async fn unit(
    State(state): State<AppState>,
    ApiPath(code): ApiPath<String>,
) -> Result<Json<OneUnit>, AppError> {
    let unit = repo::find_unit_by_code(&state.db, &code)
        .await?
        .ok_or(AppError::NotFound)?;
    let period = periods::find_active(&state.db).await?;
    let mut rows = match &period {
        Some(p) => repo::public_board(&state.db, p.id, Some(unit.id)).await?,
        None => Vec::new(),
    };
    Ok(Json(OneUnit {
        period: period.map(|p| p.name),
        unit: public_unit(unit, &mut rows),
    }))
}

// ---------- Admin: unit ----------

#[derive(Serialize)]
pub struct AdminUnit {
    #[serde(flatten)]
    unit: Unit,
    positions: Vec<Position>,
}

pub async fn list_units(
    State(state): State<AppState>,
    admin: CurrentAdmin,
) -> Result<Json<Vec<AdminUnit>>, AppError> {
    admin.require(&[])?;
    let mut positions = repo::list_positions(&state.db).await?;
    let units = repo::list_units(&state.db)
        .await?
        .into_iter()
        .map(|unit| {
            let (mine, rest): (Vec<_>, Vec<_>) =
                positions.drain(..).partition(|p| p.unit_id == unit.id);
            positions = rest;
            AdminUnit {
                unit,
                positions: mine,
            }
        })
        .collect();
    Ok(Json(units))
}

#[derive(Deserialize)]
pub struct UnitInput {
    short_name: Option<String>,
    name: Option<String>,
    description: Option<String>,
    main_duty: Option<String>,
}

pub async fn update_unit(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
    ApiJson(input): ApiJson<UnitInput>,
) -> Result<Json<Unit>, AppError> {
    admin.require(&[])?;
    let current = repo::find_unit(&state.db, id)
        .await?
        .ok_or(AppError::NotFound)?;
    let clean = validate_unit(
        input.short_name.as_deref().unwrap_or(&current.short_name),
        input.name.as_deref().unwrap_or(&current.name),
        input.description.as_deref().unwrap_or(&current.description),
        input.main_duty.as_deref().unwrap_or(&current.main_duty),
    )?;
    repo::update_unit(&state.db, id, &clean).await?;
    tracing::info!(admin_id = admin.id, unit_id = id, "unit diubah");
    repo::find_unit(&state.db, id)
        .await?
        .map(Json)
        .ok_or(AppError::NotFound)
}

// ---------- Admin: jabatan ----------

const POSITION_TAKEN: AppError = AppError::Conflict {
    code: "position_name_taken",
    message: "Jabatan dengan nama ini sudah ada di unit ini.",
};

fn is_unique_violation(err: &sqlx::Error) -> bool {
    err.as_database_error()
        .is_some_and(|e| e.is_unique_violation())
}

#[derive(Deserialize)]
pub struct CreatePosition {
    unit_id: i64,
    name: String,
    #[serde(default)]
    sort_order: i16,
}

pub async fn create_position(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiJson(input): ApiJson<CreatePosition>,
) -> Result<(StatusCode, Json<Position>), AppError> {
    admin.require(&[])?;
    let name = validate_position(&input.name, input.sort_order)?;
    if repo::find_unit(&state.db, input.unit_id).await?.is_none() {
        return Err(AppError::InvalidInput("Unit tidak ditemukan."));
    }
    let id = match repo::insert_position(&state.db, input.unit_id, &name, input.sort_order).await {
        Ok(id) => id,
        Err(err) if is_unique_violation(&err) => return Err(POSITION_TAKEN),
        Err(err) => return Err(err.into()),
    };
    tracing::info!(admin_id = admin.id, position_id = id, "jabatan dibuat");
    Ok((StatusCode::CREATED, Json(find_position(&state, id).await?)))
}

#[derive(Deserialize)]
pub struct UpdatePosition {
    name: Option<String>,
    sort_order: Option<i16>,
}

pub async fn update_position(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
    ApiJson(input): ApiJson<UpdatePosition>,
) -> Result<Json<Position>, AppError> {
    admin.require(&[])?;
    let current = find_position(&state, id).await?;
    let sort_order = input.sort_order.unwrap_or(current.sort_order);
    let name = validate_position(input.name.as_deref().unwrap_or(&current.name), sort_order)?;
    match repo::update_position(&state.db, id, &name, sort_order).await {
        Ok(_) => {}
        Err(err) if is_unique_violation(&err) => return Err(POSITION_TAKEN),
        Err(err) => return Err(err.into()),
    }
    tracing::info!(admin_id = admin.id, position_id = id, "jabatan diubah");
    Ok(Json(find_position(&state, id).await?))
}

pub async fn remove_position(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(id): ApiPath<i64>,
) -> Result<StatusCode, AppError> {
    admin.require(&[])?;
    match repo::delete_position(&state.db, id).await {
        Ok(true) => {}
        Ok(false) => return Err(AppError::NotFound),
        Err(err)
            if err
                .as_database_error()
                .is_some_and(|e| e.is_foreign_key_violation()) =>
        {
            return Err(AppError::Conflict {
                code: "position_in_use",
                message: "Jabatan ini masih dipakai di susunan pengurus. Lepas dulu pengurusnya.",
            });
        }
        Err(err) => return Err(err.into()),
    }
    tracing::info!(admin_id = admin.id, position_id = id, "jabatan dihapus");
    Ok(StatusCode::NO_CONTENT)
}

async fn find_position(state: &AppState, id: i64) -> Result<Position, AppError> {
    repo::find_position(&state.db, id)
        .await?
        .ok_or(AppError::NotFound)
}

// ---------- Admin: susunan pengurus ----------

#[derive(Deserialize)]
pub struct BoardQuery {
    period_id: Option<i64>,
}

#[derive(Serialize)]
pub struct PeriodRef {
    id: i64,
    name: String,
}

#[derive(Serialize)]
pub struct AdminBoard {
    period: Option<PeriodRef>,
    data: Vec<AdminBoardItem>,
}

pub async fn board(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiQuery(q): ApiQuery<BoardQuery>,
) -> Result<Json<AdminBoard>, AppError> {
    admin.require(&[])?;
    let period = match q.period_id {
        Some(id) => Some(
            periods::find(&state.db, id)
                .await?
                .ok_or(AppError::NotFound)?,
        ),
        None => periods::find_active(&state.db).await?,
    };
    let Some(period) = period else {
        return Ok(Json(AdminBoard {
            period: None,
            data: Vec::new(),
        }));
    };
    let data = repo::admin_board(&state.db, period.id).await?;
    Ok(Json(AdminBoard {
        period: Some(PeriodRef {
            id: period.id,
            name: period.name,
        }),
        data,
    }))
}

#[derive(Deserialize)]
pub struct AssignInput {
    position_id: i64,
    member_id: i64,
}

pub async fn assign(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(period_id): ApiPath<i64>,
    ApiJson(input): ApiJson<AssignInput>,
) -> Result<(StatusCode, Json<AdminBoardItem>), AppError> {
    admin.require(&[])?;
    if periods::find(&state.db, period_id).await?.is_none()
        || repo::find_position(&state.db, input.position_id)
            .await?
            .is_none()
        || members::find(&state.db, input.member_id).await?.is_none()
    {
        return Err(AppError::NotFound);
    }
    if !repo::insert_board(&state.db, period_id, input.position_id, input.member_id).await? {
        return Err(AppError::Conflict {
            code: "already_assigned",
            message: "Anggota ini sudah memegang jabatan ini.",
        });
    }
    tracing::info!(
        admin_id = admin.id,
        period_id,
        position_id = input.position_id,
        member_id = input.member_id,
        "pengurus ditempatkan"
    );
    let item = repo::find_board_item(&state.db, period_id, input.position_id, input.member_id)
        .await?
        .ok_or(AppError::NotFound)?;
    Ok((StatusCode::CREATED, Json(item)))
}

pub async fn unassign(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath((period_id, position_id, member_id)): ApiPath<(i64, i64, i64)>,
) -> Result<StatusCode, AppError> {
    admin.require(&[])?;
    if !repo::delete_board(&state.db, period_id, position_id, member_id).await? {
        return Err(AppError::NotFound);
    }
    tracing::info!(
        admin_id = admin.id,
        period_id,
        position_id,
        member_id,
        "pengurus dilepas"
    );
    Ok(StatusCode::NO_CONTENT)
}
