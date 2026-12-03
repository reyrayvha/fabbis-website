//! Alat bantu tes: kirim permintaan ke router tanpa menyalakan server sungguhan.
#![allow(dead_code)]

use std::time::Duration;

use axum::{
    Router,
    body::Body,
    http::{Request, StatusCode, header},
};
use fabbis_backend::{AppState, app, config::Config};
use http_body_util::BodyExt;
use serde_json::Value;
use sqlx::{PgPool, postgres::PgPoolOptions};
use tower::ServiceExt;

pub const ORIGIN: &str = "http://localhost:3000";

pub fn test_config() -> Config {
    Config {
        database_url: String::new(),
        bind_addr: "127.0.0.1:0".parse().unwrap(),
        app_origin: ORIGIN.to_owned(),
        cookie_secure: false,
    }
}

pub fn state_with(db: PgPool) -> AppState {
    AppState::new(db, test_config())
}

pub fn state_without_database() -> AppState {
    let db = PgPoolOptions::new()
        .acquire_timeout(Duration::from_secs(2))
        .connect_lazy("postgres://tes:tes@127.0.0.1:1/tes")
        .expect("URL contoh valid");
    state_with(db)
}

pub struct TestResponse {
    pub status: StatusCode,
    pub set_cookie: Option<String>,
    pub body: Value,
}

impl TestResponse {
    /// Pasangan `nama=nilai` dari `Set-Cookie`, siap dikirim balik sebagai header `Cookie`.
    pub fn cookie_pair(&self) -> String {
        let set = self.set_cookie.as_deref().expect("ada Set-Cookie");
        set.split(';').next().unwrap().to_owned()
    }
}

pub struct TestApp {
    router: Router,
}

impl TestApp {
    pub fn new(state: AppState) -> Self {
        Self { router: app(state) }
    }

    pub async fn get(&self, path: &str, cookie: Option<&str>) -> TestResponse {
        let mut req = Request::get(path);
        if let Some(c) = cookie {
            req = req.header(header::COOKIE, c);
        }
        self.send(req.body(Body::empty()).unwrap()).await
    }

    pub async fn post_json(
        &self,
        path: &str,
        json: &str,
        origin: Option<&str>,
        cookie: Option<&str>,
    ) -> TestResponse {
        let mut req = Request::post(path).header(header::CONTENT_TYPE, "application/json");
        if let Some(o) = origin {
            req = req.header(header::ORIGIN, o);
        }
        if let Some(c) = cookie {
            req = req.header(header::COOKIE, c);
        }
        self.send(req.body(Body::from(json.to_owned())).unwrap())
            .await
    }

    async fn send(&self, req: Request<Body>) -> TestResponse {
        let res = self.router.clone().oneshot(req).await.unwrap();
        let status = res.status();
        let set_cookie = res
            .headers()
            .get(header::SET_COOKIE)
            .map(|v| v.to_str().unwrap().to_owned());
        let bytes = res.into_body().collect().await.unwrap().to_bytes();
        let body = if bytes.is_empty() {
            Value::Null
        } else {
            serde_json::from_slice(&bytes).unwrap()
        };
        TestResponse {
            status,
            set_cookie,
            body,
        }
    }
}
