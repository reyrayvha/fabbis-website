//! Satu file per fitur. Setiap fitur baru didaftarkan di sini.

mod auth;
mod health;

use axum::{
    Router,
    extract::{Request, State},
    http::Method,
    middleware::{self, Next},
    response::Response,
    routing::{get, post},
};

use crate::{AppState, error::AppError};

pub fn router(state: AppState) -> Router<AppState> {
    let admin = Router::new()
        .route("/auth/login", post(auth::login))
        .route("/auth/logout", post(auth::logout))
        .route("/auth/me", get(auth::me))
        .layer(middleware::from_fn_with_state(state, check_origin));

    Router::new()
        .route("/health", get(health::health))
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
