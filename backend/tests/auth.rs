//! Tes login admin dengan database sungguhan.
//! `sqlx::test` membuat database baru yang kosong untuk tiap tes (lalu menghapusnya),
//! menjalankan migrasi, dan butuh `DATABASE_URL` (dari lingkungan atau `.env`).
//! Jalankan PostgreSQL dulu: `docker compose up -d db`.

mod common;

use axum::http::StatusCode;
use common::{ORIGIN, TestApp, state_with};
use fabbis_backend::{
    repositories::admin_users::{self, AdminRole},
    services::password,
};
use sqlx::PgPool;

const EMAIL: &str = "kominfo@contoh.id";
const PASSWORD: &str = "password-contoh-123";

async fn seed_admin(db: &PgPool, email: &str, role: AdminRole) -> i64 {
    let hash = password::hash(PASSWORD).unwrap();
    admin_users::insert(db, "Admin Contoh", email, &hash, role)
        .await
        .unwrap()
}

fn login_body(email: &str, password: &str) -> String {
    serde_json::json!({ "email": email, "password": password }).to_string()
}

#[sqlx::test(migrations = "../migrations")]
async fn login_me_logout_berjalan_utuh(db: PgPool) {
    seed_admin(&db, EMAIL, AdminRole::Kominfo).await;
    let app = TestApp::new(state_with(db.clone()));

    // Email ditulis dengan huruf besar: tetap cocok.
    let res = app
        .post_json(
            "/api/admin/auth/login",
            &login_body("KOMINFO@contoh.id", PASSWORD),
            Some(ORIGIN),
            None,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(res.body["role"], "kominfo");
    assert_eq!(res.body["full_name"], "Admin Contoh");
    assert!(res.body.get("id").is_none(), "id tidak perlu dikirim");
    let set = res.set_cookie.clone().unwrap();
    assert!(set.contains("HttpOnly") && set.contains("SameSite=Lax"));
    let cookie = res.cookie_pair();

    // Database menyimpan hash, bukan token di cookie.
    let token = cookie.split_once('=').unwrap().1.to_owned();
    let raw_stored: i64 =
        sqlx::query_scalar("SELECT count(*) FROM sessions WHERE token_hash = $1::bytea")
            .bind(token.as_bytes())
            .fetch_one(&db)
            .await
            .unwrap();
    assert_eq!(raw_stored, 0);

    let me = app.get("/api/admin/auth/me", Some(&cookie)).await;
    assert_eq!(me.status, StatusCode::OK);
    assert_eq!(me.body["email"], EMAIL);

    let out = app
        .post_json("/api/admin/auth/logout", "", Some(ORIGIN), Some(&cookie))
        .await;
    assert_eq!(out.status, StatusCode::NO_CONTENT);
    assert!(out.set_cookie.unwrap().contains("Max-Age=0"));

    let after = app.get("/api/admin/auth/me", Some(&cookie)).await;
    assert_eq!(after.status, StatusCode::UNAUTHORIZED);
}

#[sqlx::test(migrations = "../migrations")]
async fn password_salah_dan_email_asing_memberi_pesan_sama(db: PgPool) {
    seed_admin(&db, EMAIL, AdminRole::Kominfo).await;
    let app = TestApp::new(state_with(db));

    let wrong = app
        .post_json(
            "/api/admin/auth/login",
            &login_body(EMAIL, "bukan-passwordnya"),
            Some(ORIGIN),
            None,
        )
        .await;
    let unknown = app
        .post_json(
            "/api/admin/auth/login",
            &login_body("asing@contoh.id", PASSWORD),
            Some(ORIGIN),
            None,
        )
        .await;
    assert_eq!(wrong.status, StatusCode::UNAUTHORIZED);
    assert_eq!(wrong.body, unknown.body);
    assert_eq!(wrong.body["error"]["code"], "invalid_credentials");
    assert!(wrong.set_cookie.is_none());
}

#[sqlx::test(migrations = "../migrations")]
async fn akun_nonaktif_tidak_bisa_login_dan_sesinya_mati(db: PgPool) {
    let id = seed_admin(&db, EMAIL, AdminRole::Pao).await;
    let app = TestApp::new(state_with(db.clone()));

    let res = app
        .post_json(
            "/api/admin/auth/login",
            &login_body(EMAIL, PASSWORD),
            Some(ORIGIN),
            None,
        )
        .await;
    let cookie = res.cookie_pair();

    sqlx::query("UPDATE admin_users SET is_active = false WHERE id = $1")
        .bind(id)
        .execute(&db)
        .await
        .unwrap();

    let me = app.get("/api/admin/auth/me", Some(&cookie)).await;
    assert_eq!(me.status, StatusCode::UNAUTHORIZED);

    let again = app
        .post_json(
            "/api/admin/auth/login",
            &login_body(EMAIL, PASSWORD),
            Some(ORIGIN),
            None,
        )
        .await;
    assert_eq!(again.status, StatusCode::UNAUTHORIZED);
    assert_eq!(again.body["error"]["code"], "invalid_credentials");
}

#[sqlx::test(migrations = "../migrations")]
async fn lima_kali_gagal_memblokir_walau_password_lalu_benar(db: PgPool) {
    seed_admin(&db, EMAIL, AdminRole::Kominfo).await;
    let app = TestApp::new(state_with(db));

    for _ in 0..5 {
        let res = app
            .post_json(
                "/api/admin/auth/login",
                &login_body(EMAIL, "salah-terus"),
                Some(ORIGIN),
                None,
            )
            .await;
        assert_eq!(res.status, StatusCode::UNAUTHORIZED);
    }
    let blocked = app
        .post_json(
            "/api/admin/auth/login",
            &login_body(EMAIL, PASSWORD),
            Some(ORIGIN),
            None,
        )
        .await;
    assert_eq!(blocked.status, StatusCode::TOO_MANY_REQUESTS);
    assert_eq!(blocked.body["error"]["code"], "too_many_attempts");
}

#[sqlx::test(migrations = "../migrations")]
async fn isian_kosong_dan_json_rusak_ditolak(db: PgPool) {
    let app = TestApp::new(state_with(db));

    let empty = app
        .post_json(
            "/api/admin/auth/login",
            &login_body(" ", ""),
            Some(ORIGIN),
            None,
        )
        .await;
    assert_eq!(empty.status, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(empty.body["error"]["code"], "invalid_input");

    let broken = app
        .post_json("/api/admin/auth/login", "{bukan json", Some(ORIGIN), None)
        .await;
    assert_eq!(broken.status, StatusCode::BAD_REQUEST);
    assert_eq!(broken.body["error"]["code"], "bad_request");

    let other_origin = app
        .post_json(
            "/api/admin/auth/login",
            &login_body(EMAIL, PASSWORD),
            Some("https://situs-lain.example"),
            None,
        )
        .await;
    assert_eq!(other_origin.status, StatusCode::FORBIDDEN);
}
