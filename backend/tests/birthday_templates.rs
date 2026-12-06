//! Template kartu ulang tahun dengan database sungguhan. Semua data di sini data contoh.

mod common;

use axum::http::{Method, StatusCode};
use common::{TestApp, login_as, state_with};
use fabbis_backend::repositories::admin_users::AdminRole;
use serde_json::{Value, json};
use sqlx::PgPool;

const JPEG: &[u8] = &[
    0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, b'J', b'F', b'I', b'F', 0x00,
];

#[sqlx::test(migrations = "../migrations")]
async fn template_dan_pengaturan(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let ki = login_as(&app, &db, "ki@contoh.id", AdminRole::Kominfo).await;
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;
    let bg = app.upload(JPEG, &ki).await.body["id"].as_i64().unwrap();

    // Awal: bawaan, tanpa template.
    let res = app.get("/api/admin/birthday-templates", Some(&ki)).await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    assert_eq!(res.body["active_id"], Value::Null);
    assert!(res.body.get("greeting").is_none());
    assert_eq!(res.body["data"], json!([]));

    // Role lain ditolak.
    let res = app.get("/api/admin/birthday-templates", Some(&pao)).await;
    assert_eq!(res.status, StatusCode::FORBIDDEN);
    let res = app
        .json(
            Method::POST,
            "/api/admin/birthday-templates",
            json!({ "name": "Story", "background_id": bg }),
            &pao,
        )
        .await;
    assert_eq!(res.status, StatusCode::FORBIDDEN);

    // Latar yang tidak ada dan nama kosong: ditolak.
    for body in [
        json!({ "name": "Story", "background_id": 99999 }),
        json!({ "name": " ", "background_id": bg }),
    ] {
        let res = app
            .json(Method::POST, "/api/admin/birthday-templates", body, &ki)
            .await;
        assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY, "{}", res.body);
    }

    // Buat, nama dirapikan, alamat latar ikut.
    let res = app
        .json(
            Method::POST,
            "/api/admin/birthday-templates",
            json!({ "name": "  Story   Merah ", "background_id": bg }),
            &ki,
        )
        .await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    assert_eq!(res.body["name"], "Story Merah");
    assert!(
        res.body["background_url"]
            .as_str()
            .unwrap()
            .starts_with("/api/media/")
    );
    let id = res.body["id"].as_i64().unwrap();

    // Ganti nama dan gambar.
    let bg2 = app.upload(JPEG, &ki).await.body["id"].as_i64().unwrap();
    let res = app
        .json(
            Method::PUT,
            &format!("/api/admin/birthday-templates/{id}"),
            json!({ "name": "Story Emas", "background_id": bg2 }),
            &ki,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    assert_eq!(res.body["name"], "Story Emas");
    assert_eq!(res.body["background_id"], bg2);
    assert!(res.body.get("layout").is_none());

    // Pakai template.
    let res = app
        .json(
            Method::PUT,
            "/api/admin/birthday-settings",
            json!({ "active_id": 99999 }),
            &ki,
        )
        .await;
    assert_eq!(res.status, StatusCode::NOT_FOUND);
    let res = app
        .json(
            Method::PUT,
            "/api/admin/birthday-settings",
            json!({ "active_id": id }),
            &ki,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    assert_eq!(res.body["active_id"], id);
    assert!(res.body.get("greeting").is_none());
    let res = app.get("/api/admin/birthday-templates", Some(&ki)).await;
    assert_eq!(res.body["active_id"], id);
    assert_eq!(res.body["data"].as_array().unwrap().len(), 1);

    // Hapus template yang dipakai: kembali ke bawaan.
    let res = app
        .request(
            Method::DELETE,
            &format!("/api/admin/birthday-templates/{id}"),
            None,
            Some("http://localhost:3000"),
            Some(&ki),
        )
        .await;
    assert_eq!(res.status, StatusCode::NO_CONTENT);
    let res = app.get("/api/admin/birthday-templates", Some(&ki)).await;
    assert_eq!(res.body["active_id"], Value::Null);
    assert_eq!(res.body["data"], json!([]));
    let res = app
        .request(
            Method::DELETE,
            &format!("/api/admin/birthday-templates/{id}"),
            None,
            Some("http://localhost:3000"),
            Some(&ki),
        )
        .await;
    assert_eq!(res.status, StatusCode::NOT_FOUND);
}
