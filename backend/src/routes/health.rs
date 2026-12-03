//! `GET /api/health`: backend menyala dan database bisa dihubungi.

use axum::{Json, extract::State};
use serde::Serialize;

use crate::{AppState, error::AppError};

#[derive(Serialize)]
pub struct Health {
    status: &'static str,
    database: &'static str,
}

pub async fn health(State(state): State<AppState>) -> Result<Json<Health>, AppError> {
    sqlx::query("SELECT 1")
        .execute(&state.db)
        .await
        .map_err(|e| {
            tracing::warn!(error = %e, "cek database gagal");
            AppError::DatabaseUnavailable
        })?;

    Ok(Json(Health {
        status: "ok",
        database: "ok",
    }))
}
