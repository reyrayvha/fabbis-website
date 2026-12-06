//! Satu file per fitur. Setiap fitur baru didaftarkan di sini.

mod achievements;
mod alumni;
mod athletes;
mod auth;
mod birthdays;
mod comments;
mod fun_games;
mod gallery;
mod health;
mod media;
mod members;
mod messages;
mod news;
mod organization;
mod periods;
mod referees;
mod registrations;
mod schedules;
mod site;
mod users;

use axum::{
    Router,
    extract::{DefaultBodyLimit, Request, State},
    http::Method,
    middleware::{self, Next},
    response::Response,
    routing::{delete, get, patch, post, put},
};

use crate::{AppState, error::AppError, services::media::MAX_BYTES};

pub fn router(state: AppState) -> Router<AppState> {
    let admin = Router::new()
        .route("/auth/login", post(auth::login))
        .route("/auth/logout", post(auth::logout))
        .route("/auth/me", get(auth::me))
        .route("/auth/password", patch(auth::change_password))
        .route("/users", get(users::list).post(users::create))
        .route(
            "/users/{id}",
            patch(users::update).delete(users::deactivate),
        )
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
        .route("/periods", get(periods::list).post(periods::create))
        .route("/periods/{id}", patch(periods::update))
        .route("/registrations", get(registrations::list_admin))
        .route("/registrations/export", get(registrations::export))
        .route(
            "/registrations/{id}",
            patch(registrations::update).delete(registrations::remove),
        )
        .route("/registrations/{id}/accept", post(registrations::accept))
        .route(
            "/schedules",
            get(schedules::list_admin).post(schedules::create),
        )
        .route(
            "/schedules/{id}",
            patch(schedules::update).delete(schedules::remove),
        )
        .route("/birthdays", get(birthdays::admin_list))
        .route(
            "/birthday-templates",
            get(birthdays::template_list).post(birthdays::template_create),
        )
        .route(
            "/birthday-templates/{id}",
            put(birthdays::template_update).delete(birthdays::template_remove),
        )
        .route("/birthday-settings", put(birthdays::settings_save))
        .route("/members", get(members::list).post(members::create))
        .route(
            "/members/{id}",
            patch(members::update).delete(members::remove),
        )
        .route(
            "/achievements",
            get(achievements::list_admin).post(achievements::create),
        )
        .route(
            "/achievements/{id}",
            get(achievements::get_admin)
                .patch(achievements::update)
                .delete(achievements::remove),
        )
        .route("/comments", get(comments::list_admin))
        .route("/referee-requests", get(referees::list_admin))
        .route(
            "/fun-games",
            get(fun_games::list_admin).post(fun_games::create),
        )
        .route(
            "/fun-games/{id}",
            patch(fun_games::update).delete(fun_games::remove),
        )
        .route("/fun-games/{id}/participants", get(fun_games::participants))
        .route(
            "/fun-games/{id}/participants/{participant_id}",
            delete(fun_games::remove_participant),
        )
        .route(
            "/fun-game-link",
            get(fun_games::link).put(fun_games::save_link),
        )
        .route(
            "/referee-requests/{id}",
            patch(referees::update).delete(referees::remove),
        )
        .route(
            "/referee-fee",
            get(referees::fee_admin).put(referees::save_fee),
        )
        .route(
            "/comments/{id}",
            patch(comments::update).delete(comments::remove),
        )
        .route("/members/{id}/alumni", post(alumni::from_member))
        .route("/alumni", get(alumni::list_admin).post(alumni::create))
        .route("/alumni/export", get(alumni::export))
        .route("/alumni/{id}/merge", post(alumni::merge))
        .route("/alumni/{id}", patch(alumni::update).delete(alumni::remove))
        .route("/alumni-messages", get(messages::list_admin))
        .route(
            "/alumni-messages/{id}",
            patch(messages::update).delete(messages::remove),
        )
        .route("/units", get(organization::list_units))
        .route("/units/{id}", patch(organization::update_unit))
        .route("/board", get(organization::board))
        .route("/board/{period_id}", post(organization::assign))
        .route(
            "/board/{period_id}/{position_id}/{member_id}",
            patch(organization::change_position).delete(organization::unassign),
        )
        .route("/athletes", get(athletes::list_admin))
        .route(
            "/athletes/{period_id}/{member_id}",
            put(athletes::assign).delete(athletes::remove),
        )
        .route("/pages/{slug}", get(site::page_admin).put(site::save_page))
        .route(
            "/settings",
            get(site::settings_admin).put(site::save_settings),
        )
        .route("/albums", get(gallery::list_admin).post(gallery::create))
        .route(
            "/albums/{id}",
            get(gallery::get_admin)
                .patch(gallery::update)
                .delete(gallery::remove),
        )
        .route("/albums/{id}/photos", post(gallery::add_photo))
        .route(
            "/albums/{id}/photos/{media_id}",
            patch(gallery::update_photo).delete(gallery::remove_photo),
        )
        .route(
            "/albums/{id}/photos/{media_id}/move",
            post(gallery::move_photo),
        )
        .route("/albums/{id}/photo-order", put(gallery::set_order))
        .layer(middleware::from_fn_with_state(state, check_origin));

    Router::new()
        .route("/health", get(health::health))
        .route("/news", get(news::list_public))
        .route("/news/{slug}", get(news::get_public))
        .route(
            "/news/{slug}/comments",
            get(comments::list_public).post(comments::create),
        )
        .route("/media/{*path}", get(media::serve))
        .route("/registration-status", get(registrations::status))
        .route("/schedules", get(schedules::list_public))
        .route("/athletes", get(athletes::list_public))
        .route("/organization", get(organization::organization))
        .route("/organization/{code}", get(organization::unit))
        .route("/pages/{slug}", get(site::page_public))
        .route("/settings", get(site::settings_public))
        .route("/albums", get(gallery::list_public))
        .route("/albums/{slug}", get(gallery::get_public))
        .route("/gallery/highlights", get(gallery::highlights))
        .route(
            "/alumni",
            get(alumni::list_public)
                .post(alumni::submit)
                .layer(DefaultBodyLimit::max(16 * 1024)),
        )
        .route(
            "/alumni-messages",
            // Foto boleh 5 MB ditambah sedikit untuk isian teks dan pembungkus multipart.
            get(messages::list_public)
                .post(messages::create)
                .layer(DefaultBodyLimit::max(MAX_BYTES + 64 * 1024)),
        )
        .route("/achievements", get(achievements::list_public))
        .route("/referee-fee", get(referees::fee_public))
        .route("/birthdays/today", get(birthdays::today))
        .route("/fun-games", get(fun_games::list_public))
        .route(
            "/fun-games/{id}/participants",
            post(fun_games::register).layer(DefaultBodyLimit::max(16 * 1024)),
        )
        .route(
            "/referee-requests",
            post(referees::create).layer(DefaultBodyLimit::max(16 * 1024)),
        )
        // Batas isi 16 KB: formulir pendaftaran kecil.
        .route(
            "/registrations",
            post(registrations::register).layer(DefaultBodyLimit::max(16 * 1024)),
        )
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
