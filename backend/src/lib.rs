//! Susunan aplikasi. Dipisah dari `main.rs` supaya tes bisa memakai router yang sama.

pub mod config;
pub mod error;
pub mod extract;
pub mod repositories;
mod routes;
pub mod services;

use std::{sync::Arc, time::Duration};

use axum::Router;
use sqlx::PgPool;
use tower_http::trace::TraceLayer;

use crate::{config::Config, error::AppError, services::login_limiter::LoginLimiter};

/// Data bersama yang bisa dipakai setiap handler. `Arc` = berbagi satu salinan antar-thread.
#[derive(Clone)]
pub struct AppState {
    pub db: PgPool,
    pub config: Arc<Config>,
    pub login_limiter: Arc<LoginLimiter>,
}

impl AppState {
    pub fn new(db: PgPool, config: Config) -> Self {
        Self {
            db,
            config: Arc::new(config),
            // 5 kali gagal per email dalam 15 menit (docs/ARCHITECTURE.md).
            login_limiter: Arc::new(LoginLimiter::new(5, Duration::from_secs(15 * 60))),
        }
    }
}

pub fn app(state: AppState) -> Router {
    Router::new()
        .nest("/api", routes::router(state.clone()))
        .fallback(|| async { AppError::NotFound })
        .with_state(state)
        .layer(TraceLayer::new_for_http())
}
