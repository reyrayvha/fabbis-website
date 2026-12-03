//! Susunan aplikasi. Dipisah dari `main.rs` supaya tes bisa memakai router yang sama.

pub mod config;
pub mod error;
mod routes;

use axum::Router;
use sqlx::PgPool;
use tower_http::trace::TraceLayer;

use crate::error::AppError;

/// Data bersama yang bisa dipakai setiap handler.
#[derive(Clone)]
pub struct AppState {
    pub db: PgPool,
}

pub fn app(state: AppState) -> Router {
    Router::new()
        .nest("/api", routes::router())
        .fallback(|| async { AppError::NotFound })
        .with_state(state)
        .layer(TraceLayer::new_for_http())
}
