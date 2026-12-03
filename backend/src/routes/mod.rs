//! Satu file per fitur. Setiap fitur baru didaftarkan di sini.

mod auth;
mod health;
mod media;
mod news;

use axum::{
    Router,
    extract::{DefaultBodyLimit, Request, State},
    http::Method,
    middleware::{self, Next},
    response::Response,
    routing::{get, post},
};

use crate::{AppState, error::AppError, services::media::MAX_BYTES};

pub fn router(state: AppState) -> Router<AppState> {
    let admin = Router::new()
        .route("/auth/login", post(auth::login))
        .route("/auth/logout", post(auth::logout))
        .route("/auth/me", get(auth::me))
        .route(
            "/media",
            // Batas bawaan axum 2 MB; foto boleh 5 MB ditambah sedikit untuk pembungkus multipart.
            post(media::upload).layer(DefaultBodyLimit::max(MAX_BYTES + 64 * 1024)),
        )
        .route("/news", get(news::list_admin).post(news::create))
        .route(
            "/news/{id}",
            get(news::get_admin)
                .patch(news::update)
                .delete(news::remove),
        )
        .layer(middleware::from_fn_with_state(state, check_origin));

    Router::new()
        .route("/health", get(health::health))
        .route("/news", get(news::list_public))
        .route("/news/{slug}", get(news::get_public))
        .route("/media/{*path}", get(media::serve))
        .nest("/admin", admin)
}

/// Perlindungan CSRF: permintaan admin yang mengubah data harus datang dari situs sendiri.
/// Browser selalu mengirim header `Origin` pada permintaan seperti ini.
async fn check_origin(
    State(state): State<AppState>,
    req: Request,
    next: Next,
) -> Result<Response, AppError> {
    let safe = matches!(*req.method(), Method::GET | Method::HEAD | Method::OPTIONS);
    if !safe {
        let origin = req.headers().get("origin").and_then(|v| v.to_str().ok());
        if origin != Some(state.config.app_origin.as_str()) {
            return Err(AppError::BadOrigin);
        }
    }
    Ok(next.run(req).await)
}
