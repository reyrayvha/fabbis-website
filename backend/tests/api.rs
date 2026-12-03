//! Tes router tanpa database sungguhan: pool diarahkan ke alamat yang tidak ada.

mod common;

use axum::http::StatusCode;
use common::{TestApp, state_without_database};

#[tokio::test]
async fn alamat_tidak_dikenal_memberi_404_berformat_seragam() {
    let app = TestApp::new(state_without_database());
    let res = app.get("/api/tidak-ada", None).await;
    assert_eq!(res.status, StatusCode::NOT_FOUND);
    assert_eq!(res.body["error"]["code"], "not_found");
    assert!(res.body["error"]["message"].is_string());
}

#[tokio::test]
async fn health_memberi_503_bila_database_mati() {
    let app = TestApp::new(state_without_database());
    let res = app.get("/api/health", None).await;
    assert_eq!(res.status, StatusCode::SERVICE_UNAVAILABLE);
    assert_eq!(res.body["error"]["code"], "database_unavailable");
}

#[tokio::test]
async fn post_admin_tanpa_origin_ditolak_sebelum_menyentuh_database() {
    let app = TestApp::new(state_without_database());
    let res = app
        .post_json(
            "/api/admin/auth/login",
            r#"{"email":"a@b.c","password":"x"}"#,
            None,
            None,
        )
        .await;
    assert_eq!(res.status, StatusCode::FORBIDDEN);
    assert_eq!(res.body["error"]["code"], "bad_origin");
}

#[tokio::test]
async fn me_tanpa_cookie_memberi_401() {
    let app = TestApp::new(state_without_database());
    let res = app.get("/api/admin/auth/me", None).await;
    assert_eq!(res.status, StatusCode::UNAUTHORIZED);
    assert_eq!(res.body["error"]["code"], "unauthorized");
}
