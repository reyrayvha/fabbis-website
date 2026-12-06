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

use crate::{config::Config, error::AppError, services::rate_limiter::RateLimiter};

/// Data bersama yang bisa dipakai setiap handler. `Arc` = berbagi satu salinan antar-thread.
#[derive(Clone)]
pub struct AppState {
    pub db: PgPool,
    pub config: Arc<Config>,
    pub login_limiter: Arc<RateLimiter>,
    pub registration_limiter: Arc<RateLimiter>,
    pub comment_limiter: Arc<RateLimiter>,
    pub referee_limiter: Arc<RateLimiter>,
    pub fun_game_limiter: Arc<RateLimiter>,
    pub message_limiter: Arc<RateLimiter>,
    pub alumni_limiter: Arc<RateLimiter>,
}

impl AppState {
    pub fn new(db: PgPool, config: Config) -> Self {
        Self {
            db,
            config: Arc::new(config),
            // 5 kali gagal per email dalam 15 menit (docs/ARCHITECTURE.md).
            login_limiter: Arc::new(RateLimiter::new(5, Duration::from_secs(15 * 60))),
            // 20 kiriman per alamat IP dalam 10 menit (docs/API.md).
            registration_limiter: Arc::new(RateLimiter::new(20, Duration::from_secs(10 * 60))),
            // 5 komentar per alamat IP dalam 10 menit (docs/API.md, Komentar berita).
            comment_limiter: Arc::new(RateLimiter::new(5, Duration::from_secs(10 * 60))),
            // 5 permintaan wasit per alamat IP dalam 10 menit (docs/API.md, Permintaan wasit).
            referee_limiter: Arc::new(RateLimiter::new(5, Duration::from_secs(10 * 60))),
            // 5 pendaftaran fun game per alamat IP dalam 10 menit (docs/API.md, Fun game).
            fun_game_limiter: Arc::new(RateLimiter::new(5, Duration::from_secs(10 * 60))),
            // 3 pesan dan kesan per alamat IP dalam 10 menit (docs/API.md, Pesan dan kesan).
            message_limiter: Arc::new(RateLimiter::new(3, Duration::from_secs(10 * 60))),
            // 3 kiriman jaringan alumni per alamat IP dalam 10 menit (docs/API.md, Alumni).
            alumni_limiter: Arc::new(RateLimiter::new(3, Duration::from_secs(10 * 60))),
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
