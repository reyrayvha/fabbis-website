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
    services::organization::validate_unit,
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

const POSITION_FILLED: AppError = AppError::Conflict {
    code: "position_filled",
    message: "Jabatan ini sudah diisi. Lepas dulu pemegangnya, lalu tempatkan orang baru.",
};

const ALREADY_IN_UNIT: AppError = AppError::Conflict {
    code: "already_in_unit",
    message: "Anggota ini sudah memegang jabatan di bidang ini. Ubah jabatannya di susunan.",
};

/// Jabatan tunggal yang sudah dipegang orang lain ditolak.
async fn ensure_room(
    conn: &mut sqlx::PgConnection,
    period_id: i64,
    position: &Position,
    member_id: i64,
) -> Result<(), AppError> {
    let Some(max) = position.max_holders else {
        return Ok(());
    };
    let others = repo::holders(conn, period_id, position.id)
        .await?
        .into_iter()
        .filter(|(id, _)| *id != member_id)
        .count();
    if others >= usize::try_from(max).unwrap_or(1) {
        return Err(POSITION_FILLED);
    }
    Ok(())
}

pub async fn assign(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath(period_id): ApiPath<i64>,
    ApiJson(input): ApiJson<AssignInput>,
) -> Result<(StatusCode, Json<AdminBoardItem>), AppError> {
    admin.require(&[])?;
    let position = repo::find_position(&state.db, input.position_id).await?;
    let (Some(position), Some(_), Some(_)) = (
        position,
        periods::find(&state.db, period_id).await?,
        members::find(&state.db, input.member_id).await?,
    ) else {
        return Err(AppError::NotFound);
    };

    let mut tx = state.db.begin().await?;
    repo::lock_unit(&mut tx, position.unit_id).await?;
    if repo::member_position_in_unit(&mut tx, period_id, position.unit_id, input.member_id)
        .await?
        .is_some()
    {
        return Err(ALREADY_IN_UNIT);
    }
    ensure_room(&mut tx, period_id, &position, input.member_id).await?;
    repo::insert_board(&mut tx, period_id, position.id, input.member_id).await?;
    tx.commit().await?;

    tracing::info!(
        admin_id = admin.id,
        period_id,
        position_id = position.id,
        member_id = input.member_id,
        "pengurus ditempatkan"
    );
    let item = repo::find_board_item(&state.db, period_id, position.id, input.member_id)
        .await?
        .ok_or(AppError::NotFound)?;
    Ok((StatusCode::CREATED, Json(item)))
}

#[derive(Deserialize)]
pub struct ChangePositionInput {
    position_id: i64,
}

/// Ubah jabatan seseorang di bidang yang sama.
pub async fn change_position(
    State(state): State<AppState>,
    admin: CurrentAdmin,
    ApiPath((period_id, position_id, member_id)): ApiPath<(i64, i64, i64)>,
    ApiJson(input): ApiJson<ChangePositionInput>,
) -> Result<Json<AdminBoardItem>, AppError> {
    admin.require(&[])?;
    let (Some(current), Some(next)) = (
        repo::find_position(&state.db, position_id).await?,
        repo::find_position(&state.db, input.position_id).await?,
    ) else {
        return Err(AppError::NotFound);
    };
    if current.unit_id != next.unit_id {
        return Err(AppError::InvalidInput(
            "Jabatan baru harus di bidang yang sama.",
        ));
    }
    if current.id != next.id {
        let mut tx = state.db.begin().await?;
        repo::lock_unit(&mut tx, current.unit_id).await?;
        ensure_room(&mut tx, period_id, &next, member_id).await?;
        if !repo::move_board(&mut tx, period_id, current.id, member_id, next.id).await? {
            return Err(AppError::NotFound);
        }
        tx.commit().await?;
        tracing::info!(
            admin_id = admin.id,
            period_id,
            position_id = next.id,
            member_id,
            "jabatan pengurus diubah"
        );
    }
    repo::find_board_item(&state.db, period_id, next.id, member_id)
        .await?
        .map(Json)
        .ok_or(AppError::NotFound)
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
