//! Alat bantu tes: kirim permintaan ke router tanpa menyalakan server sungguhan.
#![allow(dead_code)]

use std::{path::PathBuf, time::Duration};

use axum::{
    Router,
    body::Body,
    http::{Method, Request, StatusCode, header},
};
use fabbis_backend::{
    AppState, app,
    config::Config,
    repositories::admin_users::{self, AdminRole},
    services::password,
};
use http_body_util::BodyExt;
use serde_json::Value;
use sqlx::{PgPool, postgres::PgPoolOptions};
use tower::ServiceExt;

pub const ORIGIN: &str = "http://localhost:3000";
pub const PASSWORD: &str = "password-contoh-123";

/// Folder unggahan sementara yang unik untuk tiap tes.
fn temp_upload_dir() -> PathBuf {
    let mut bytes = [0u8; 8];
    getrandom::fill(&mut bytes).unwrap();
    let name: String = bytes.iter().map(|b| format!("{b:02x}")).collect();
    std::env::temp_dir().join(format!("fabbis-uji-{name}"))
}

pub fn test_config() -> Config {
    Config {
        database_url: String::new(),
        bind_addr: "127.0.0.1:0".parse().unwrap(),
        app_origin: ORIGIN.to_owned(),
        cookie_secure: false,
        upload_dir: temp_upload_dir(),
        trust_proxy: false,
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
    pub content_type: Option<String>,
    pub cache_control: Option<String>,
    pub bytes: Vec<u8>,
    /// Isi JSON, atau `Null` bila balasan kosong atau bukan JSON.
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
        self.request(Method::GET, path, None, None, cookie).await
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

    /// Permintaan JSON dari situs sendiri (header `Origin` benar).
    pub async fn json(
        &self,
        method: Method,
        path: &str,
        body: Value,
        cookie: &str,
    ) -> TestResponse {
        self.request(
            method,
            path,
            Some(("application/json".to_owned(), body.to_string().into_bytes())),
            Some(ORIGIN),
            Some(cookie),
        )
        .await
    }

    /// Unggah satu file di field `file`.
    pub async fn upload(&self, bytes: &[u8], cookie: &str) -> TestResponse {
        let boundary = "batas-uji-fabbis";
        let mut body = format!(
            "--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"foto.jpg\"\r\nContent-Type: application/octet-stream\r\n\r\n"
        )
        .into_bytes();
        body.extend_from_slice(bytes);
        body.extend_from_slice(format!("\r\n--{boundary}--\r\n").as_bytes());
        self.request(
            Method::POST,
            "/api/admin/media",
            Some((format!("multipart/form-data; boundary={boundary}"), body)),
            Some(ORIGIN),
            Some(cookie),
        )
        .await
    }

    pub async fn request(
        &self,
        method: Method,
        path: &str,
        body: Option<(String, Vec<u8>)>,
        origin: Option<&str>,
        cookie: Option<&str>,
    ) -> TestResponse {
        let mut req = Request::builder().method(method).uri(path);
        if let Some(o) = origin {
            req = req.header(header::ORIGIN, o);
        }
        if let Some(c) = cookie {
            req = req.header(header::COOKIE, c);
        }
        let req = match body {
            Some((content_type, bytes)) => req
                .header(header::CONTENT_TYPE, content_type)
                .body(Body::from(bytes)),
            None => req.body(Body::empty()),
        };
        self.send(req.unwrap()).await
    }

    async fn send(&self, req: Request<Body>) -> TestResponse {
        let res = self.router.clone().oneshot(req).await.unwrap();
        let status = res.status();
        let header = |name| {
            res.headers()
                .get(name)
                .map(|v: &axum::http::HeaderValue| v.to_str().unwrap().to_owned())
        };
        let set_cookie = header(header::SET_COOKIE);
        let content_type = header(header::CONTENT_TYPE);
        let cache_control = header(header::CACHE_CONTROL);
        let bytes = res.into_body().collect().await.unwrap().to_bytes().to_vec();
        let is_json = content_type
            .as_deref()
            .is_some_and(|c| c.starts_with("application/json"));
        let body = if is_json {
            serde_json::from_slice(&bytes).unwrap()
        } else {
            Value::Null
        };
        TestResponse {
            status,
            set_cookie,
            content_type,
            cache_control,
            bytes,
            body,
        }
    }
}

/// Buat akun admin dengan role tertentu, login, lalu kembalikan cookie sesinya.
pub async fn login_as(app: &TestApp, db: &PgPool, email: &str, role: AdminRole) -> String {
    let hash = password::hash(PASSWORD).unwrap();
    admin_users::insert(db, "Admin Contoh", email, &hash, role)
        .await
        .unwrap();
    let body = serde_json::json!({ "email": email, "password": PASSWORD }).to_string();
    let res = app
        .post_json("/api/admin/auth/login", &body, Some(ORIGIN), None)
        .await;
    assert_eq!(res.status, StatusCode::OK, "login {email} gagal");
    res.cookie_pair()
}
