//! Tes router tanpa database sungguhan: pool diarahkan ke alamat yang tidak ada.

use std::time::Duration;

use axum::{
    body::Body,
    http::{Request, StatusCode},
};
use fabbis_backend::{AppState, app};
use http_body_util::BodyExt;
use serde_json::Value;
use sqlx::postgres::PgPoolOptions;
use tower::ServiceExt;

fn state_tanpa_database() -> AppState {
    let db = PgPoolOptions::new()
        .acquire_timeout(Duration::from_secs(2))
        .connect_lazy("postgres://tes:tes@127.0.0.1:1/tes")
        .expect("URL contoh valid");
    AppState { db }
}

async fn get(path: &str) -> (StatusCode, Value) {
    let res = app(state_tanpa_database())
        .oneshot(Request::get(path).body(Body::empty()).unwrap())
        .await
        .unwrap();
    let status = res.status();
    let bytes = res.into_body().collect().await.unwrap().to_bytes();
    (status, serde_json::from_slice(&bytes).unwrap())
}

#[tokio::test]
async fn alamat_tidak_dikenal_memberi_404_berformat_seragam() {
    let (status, body) = get("/api/tidak-ada").await;
    assert_eq!(status, StatusCode::NOT_FOUND);
    assert_eq!(body["error"]["code"], "not_found");
    assert!(body["error"]["message"].is_string());
}

#[tokio::test]
async fn health_memberi_503_bila_database_mati() {
    let (status, body) = get("/api/health").await;
    assert_eq!(status, StatusCode::SERVICE_UNAVAILABLE);
    assert_eq!(body["error"]["code"], "database_unavailable");
}
