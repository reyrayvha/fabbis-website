//! Halaman Tentang dan pengaturan situs dengan database sungguhan.

mod common;

use axum::http::{Method, StatusCode};
use common::{TestApp, login_as, state_with};
use fabbis_backend::repositories::admin_users::AdminRole;
use serde_json::{Value, json};
use sqlx::PgPool;

fn settings_body() -> Value {
    json!({
        "intro": "Kenalan  contoh",
        "vision": "Visi contoh",
        "founded_year": "2010",
        "address": "Alamat contoh",
        "instagram_url": "https://www.instagram.com/contoh",
        "tiktok_url": "https://www.tiktok.com/@contoh",
        "developer_name": "Pengembang Contoh"
    })
}

#[sqlx::test(migrations = "../migrations")]
async fn halaman_tentang_kosong_lalu_diisi(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let ki = login_as(&app, &db, "ki@contoh.id", AdminRole::Kominfo).await;

    let res = app.get("/api/pages/tentang", None).await;
    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(res.body["title"], "Tentang FABBIS");
    assert_eq!(res.body["body"], "");
    assert_eq!(res.body["updated_at"], Value::Null);
    assert_eq!(
        app.get("/api/pages/lain", None).await.status,
        StatusCode::NOT_FOUND
    );

    let res = app
        .json(
            Method::PUT,
            "/api/admin/pages/tentang",
            json!({ "title": " Cerita FABBIS ", "body": "Paragraf satu.\r\n\r\nParagraf dua. <b>tebal</b>" }),
            &ki,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    assert_eq!(res.body["title"], "Cerita FABBIS");

    let res = app.get("/api/pages/tentang", None).await;
    assert_eq!(
        res.body["body"], "Paragraf satu.\n\nParagraf dua. <b>tebal</b>",
        "disimpan sebagai teks apa adanya"
    );
    assert!(res.body["updated_at"].is_string());

    // Simpan kedua kali menimpa, bukan bentrok.
    let res = app
        .json(
            Method::PUT,
            "/api/admin/pages/tentang",
            json!({ "title": "Tentang FABBIS", "body": "" }),
            &ki,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(res.body["body"], "");

    for body in [
        json!({ "title": "", "body": "Isi" }),
        json!({ "title": "Judul" }),
        json!({ "title": "Judul", "body": "x".repeat(20_001) }),
    ] {
        let res = app
            .json(Method::PUT, "/api/admin/pages/tentang", body, &ki)
            .await;
        assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY);
    }
    let res = app
        .json(
            Method::PUT,
            "/api/admin/pages/lain",
            json!({ "title": "Judul", "body": "" }),
            &ki,
        )
        .await;
    assert_eq!(res.status, StatusCode::NOT_FOUND);
}

#[sqlx::test(migrations = "../migrations")]
async fn pengaturan_disimpan_sekaligus(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let sa = login_as(&app, &db, "sa@contoh.id", AdminRole::SuperAdmin).await;

    let res = app.get("/api/settings", None).await;
    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(res.body["instagram_url"], "");
    assert_eq!(res.body.as_object().unwrap().len(), 7);

    let res = app
        .json(Method::PUT, "/api/admin/settings", settings_body(), &sa)
        .await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    assert_eq!(res.body["intro"], "Kenalan contoh");

    let res = app.get("/api/settings", None).await;
    assert_eq!(res.body["founded_year"], "2010");
    assert_eq!(res.body["tiktok_url"], "https://www.tiktok.com/@contoh");

    // Satu isian salah: tidak ada yang berubah.
    let mut bad = settings_body();
    bad["vision"] = json!("Visi baru");
    bad["instagram_url"] = json!("https://contoh.id/instagram.com");
    let res = app.json(Method::PUT, "/api/admin/settings", bad, &sa).await;
    assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(
        app.get("/api/settings", None).await.body["vision"],
        "Visi contoh"
    );

    // Kunci wajib dikirim semua.
    let mut missing = settings_body();
    missing.as_object_mut().unwrap().remove("address");
    let res = app
        .json(Method::PUT, "/api/admin/settings", missing, &sa)
        .await;
    assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY);

    // Mengosongkan.
    let mut empty = settings_body();
    empty["instagram_url"] = json!("");
    app.json(Method::PUT, "/api/admin/settings", empty, &sa)
        .await;
    assert_eq!(
        app.get("/api/settings", None).await.body["instagram_url"],
        ""
    );
}

#[sqlx::test(migrations = "../migrations")]
async fn hanya_sa_dan_kominfo(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;

    assert_eq!(
        app.get("/api/admin/settings", None).await.status,
        StatusCode::UNAUTHORIZED
    );
    assert_eq!(
        app.get("/api/admin/settings", Some(&pao)).await.status,
        StatusCode::FORBIDDEN
    );
    let res = app
        .json(Method::PUT, "/api/admin/settings", settings_body(), &pao)
        .await;
    assert_eq!(res.status, StatusCode::FORBIDDEN);
    let res = app
        .json(
            Method::PUT,
            "/api/admin/pages/tentang",
            json!({ "title": "Judul", "body": "" }),
            &pao,
        )
        .await;
    assert_eq!(res.status, StatusCode::FORBIDDEN);
}
