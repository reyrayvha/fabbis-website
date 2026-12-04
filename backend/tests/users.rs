//! Akun admin dan ganti password dengan database sungguhan.

mod common;

use axum::http::{Method, StatusCode};
use common::{ORIGIN, PASSWORD, TestApp, login_as, state_with};
use fabbis_backend::repositories::admin_users::AdminRole;
use serde_json::json;
use sqlx::PgPool;

async fn login(app: &TestApp, email: &str, password: &str) -> common::TestResponse {
    let body = json!({ "email": email, "password": password }).to_string();
    app.post_json("/api/admin/auth/login", &body, Some(ORIGIN), None)
        .await
}

async fn me_status(app: &TestApp, cookie: &str) -> StatusCode {
    app.get("/api/admin/auth/me", Some(cookie)).await.status
}

#[sqlx::test(migrations = "../migrations")]
async fn super_admin_membuat_akun_dan_kominfo_ditolak(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let sa = login_as(&app, &db, "sa@contoh.id", AdminRole::SuperAdmin).await;
    let ki = login_as(&app, &db, "ki@contoh.id", AdminRole::Kominfo).await;

    let res = app
        .json(
            Method::POST,
            "/api/admin/users",
            json!({ "full_name": "  Admin  PAO ", "email": " PAO@Contoh.ID ",
                    "role": "pao", "password": "password-pao-123" }),
            &sa,
        )
        .await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    assert_eq!(res.body["full_name"], "Admin PAO");
    assert_eq!(res.body["email"], "pao@contoh.id");
    assert_eq!(res.body["role"], "pao");
    assert_eq!(res.body["is_active"], true);
    assert!(res.body.get("password_hash").is_none());
    let pao_id = res.body["id"].as_i64().unwrap();

    // Akun baru langsung bisa login dengan password awal.
    let res = login(&app, "pao@contoh.id", "password-pao-123").await;
    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(res.body["role"], "pao");

    // Email sama dengan huruf berbeda tetap bentrok.
    let res = app
        .json(
            Method::POST,
            "/api/admin/users",
            json!({ "full_name": "Lain", "email": "Ki@contoh.id",
                    "role": "kominfo", "password": "password-lain-123" }),
            &sa,
        )
        .await;
    assert_eq!(res.status, StatusCode::CONFLICT);
    assert_eq!(res.body["error"]["code"], "email_taken");

    for body in [
        json!({ "full_name": "", "email": "a@contoh.id", "role": "pao", "password": "password-123" }),
        json!({ "full_name": "A", "email": "bukan-email", "role": "pao", "password": "password-123" }),
        json!({ "full_name": "A", "email": "a@contoh.id", "role": "pao", "password": "pendek" }),
    ] {
        let res = app.json(Method::POST, "/api/admin/users", body, &sa).await;
        assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY, "{}", res.body);
    }
    let res = app
        .json(
            Method::POST,
            "/api/admin/users",
            json!({ "full_name": "A", "email": "a@contoh.id", "role": "raja", "password": "password-123" }),
            &sa,
        )
        .await;
    assert!(res.status.is_client_error(), "role tidak dikenal ditolak");

    let res = app.get("/api/admin/users", Some(&sa)).await;
    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(res.body["data"].as_array().unwrap().len(), 3);

    // KOMINFO punya akses penuh ke konten, tapi tidak ke akun.
    assert_eq!(
        app.get("/api/admin/users", Some(&ki)).await.status,
        StatusCode::FORBIDDEN
    );
    let path = format!("/api/admin/users/{pao_id}");
    let res = app
        .json(Method::PATCH, &path, json!({ "role": "kominfo" }), &ki)
        .await;
    assert_eq!(res.status, StatusCode::FORBIDDEN);
    let res = app
        .request(Method::DELETE, &path, None, Some(ORIGIN), Some(&ki))
        .await;
    assert_eq!(res.status, StatusCode::FORBIDDEN);
    assert_eq!(
        app.get("/api/admin/users", None).await.status,
        StatusCode::UNAUTHORIZED
    );
}

#[sqlx::test(migrations = "../migrations")]
async fn nonaktif_mematikan_sesi_dan_akun_sendiri_terlindungi(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let sa = login_as(&app, &db, "sa@contoh.id", AdminRole::SuperAdmin).await;
    let ki = login_as(&app, &db, "ki@contoh.id", AdminRole::Kominfo).await;
    let users = app.get("/api/admin/users", Some(&sa)).await.body;
    let id_of = |email: &str| {
        users["data"]
            .as_array()
            .unwrap()
            .iter()
            .find(|u| u["email"] == email)
            .unwrap()["id"]
            .as_i64()
            .unwrap()
    };
    let (sa_id, ki_id) = (id_of("sa@contoh.id"), id_of("ki@contoh.id"));

    let res = app
        .request(
            Method::DELETE,
            &format!("/api/admin/users/{ki_id}"),
            None,
            Some(ORIGIN),
            Some(&sa),
        )
        .await;
    assert_eq!(res.status, StatusCode::NO_CONTENT);
    assert_eq!(me_status(&app, &ki).await, StatusCode::UNAUTHORIZED);
    assert_eq!(
        login(&app, "ki@contoh.id", PASSWORD).await.status,
        StatusCode::UNAUTHORIZED
    );

    // Diaktifkan lagi: bisa login lagi.
    let res = app
        .json(
            Method::PATCH,
            &format!("/api/admin/users/{ki_id}"),
            json!({ "is_active": true }),
            &sa,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(res.body["is_active"], true);
    assert_eq!(
        login(&app, "ki@contoh.id", PASSWORD).await.status,
        StatusCode::OK
    );

    // Super admin tidak bisa menurunkan role atau menonaktifkan dirinya sendiri.
    let path = format!("/api/admin/users/{sa_id}");
    let res = app
        .json(Method::PATCH, &path, json!({ "role": "kominfo" }), &sa)
        .await;
    assert_eq!(res.status, StatusCode::CONFLICT);
    assert_eq!(res.body["error"]["code"], "cannot_change_self");
    let res = app
        .request(Method::DELETE, &path, None, Some(ORIGIN), Some(&sa))
        .await;
    assert_eq!(res.body["error"]["code"], "cannot_change_self");
    // Nama sendiri tetap boleh diubah.
    let res = app
        .json(
            Method::PATCH,
            &path,
            json!({ "full_name": "Ketua KOMINFO" }),
            &sa,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(res.body["role"], "super_admin");
    assert_eq!(me_status(&app, &sa).await, StatusCode::OK);

    assert_eq!(
        app.request(
            Method::DELETE,
            "/api/admin/users/999999",
            None,
            Some(ORIGIN),
            Some(&sa)
        )
        .await
        .status,
        StatusCode::NOT_FOUND
    );
}

#[sqlx::test(migrations = "../migrations")]
async fn reset_password_oleh_super_admin(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let sa = login_as(&app, &db, "sa@contoh.id", AdminRole::SuperAdmin).await;
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;
    let users = app.get("/api/admin/users", Some(&sa)).await.body;
    let pao_id = users["data"]
        .as_array()
        .unwrap()
        .iter()
        .find(|u| u["role"] == "pao")
        .unwrap()["id"]
        .as_i64()
        .unwrap();

    let res = app
        .json(
            Method::PATCH,
            &format!("/api/admin/users/{pao_id}"),
            json!({ "password": "password-baru-456" }),
            &sa,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    assert_eq!(me_status(&app, &pao).await, StatusCode::UNAUTHORIZED);
    assert_eq!(
        login(&app, "pao@contoh.id", PASSWORD).await.status,
        StatusCode::UNAUTHORIZED
    );
    assert_eq!(
        login(&app, "pao@contoh.id", "password-baru-456")
            .await
            .status,
        StatusCode::OK
    );
}

#[sqlx::test(migrations = "../migrations")]
async fn ganti_password_sendiri(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;
    let other_session = login(&app, "pao@contoh.id", PASSWORD).await.cookie_pair();

    let change =
        |current: &str, new: &str| json!({ "current_password": current, "new_password": new });
    let res = app
        .json(
            Method::PATCH,
            "/api/admin/auth/password",
            change("salah-sekali-123", "password-baru-456"),
            &pao,
        )
        .await;
    assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(res.body["error"]["code"], "wrong_password");

    let res = app
        .json(
            Method::PATCH,
            "/api/admin/auth/password",
            change(PASSWORD, "pendek"),
            &pao,
        )
        .await;
    assert_eq!(res.body["error"]["code"], "invalid_input");

    let res = app
        .json(
            Method::PATCH,
            "/api/admin/auth/password",
            change(PASSWORD, "password-baru-456"),
            &pao,
        )
        .await;
    assert_eq!(res.status, StatusCode::NO_CONTENT);
    assert_eq!(
        me_status(&app, &pao).await,
        StatusCode::OK,
        "sesi ini tetap"
    );
    assert_eq!(
        me_status(&app, &other_session).await,
        StatusCode::UNAUTHORIZED,
        "sesi lain keluar"
    );
    assert_eq!(
        login(&app, "pao@contoh.id", "password-baru-456")
            .await
            .status,
        StatusCode::OK
    );

    // Lima kali salah memblokir, walau percobaan berikutnya benar.
    for _ in 0..5 {
        app.json(
            Method::PATCH,
            "/api/admin/auth/password",
            change("salah-sekali-123", "password-lain-789"),
            &pao,
        )
        .await;
    }
    let res = app
        .json(
            Method::PATCH,
            "/api/admin/auth/password",
            change("password-baru-456", "password-lain-789"),
            &pao,
        )
        .await;
    assert_eq!(res.status, StatusCode::TOO_MANY_REQUESTS);
}
