//! Komentar berita dengan database sungguhan. Semua data di sini data contoh.

mod common;

use axum::http::{Method, StatusCode};
use common::{ORIGIN, TestApp, login_as, state_with};
use fabbis_backend::repositories::admin_users::AdminRole;
use serde_json::{Value, json};
use sqlx::PgPool;

/// Buat berita; terbitkan bila `publish`. Mengembalikan (id, slug).
async fn news(app: &TestApp, cookie: &str, title: &str, publish: bool) -> (i64, String) {
    let res = app
        .json(
            Method::POST,
            "/api/admin/news",
            json!({ "title": title, "body": "Isi berita.", "type": "umum" }),
            cookie,
        )
        .await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    let id = res.body["id"].as_i64().unwrap();
    if publish {
        app.json(
            Method::PATCH,
            &format!("/api/admin/news/{id}"),
            json!({ "status": "terbit" }),
            cookie,
        )
        .await;
    }
    (id, res.body["slug"].as_str().unwrap().to_owned())
}

/// Kirim komentar tanpa login, seperti pengunjung.
async fn send(app: &TestApp, slug: &str, body: Value) -> common::TestResponse {
    app.post_json(
        &format!("/api/news/{slug}/comments"),
        &body.to_string(),
        Some(ORIGIN),
        None,
    )
    .await
}

#[sqlx::test(migrations = "../migrations")]
async fn komentar_langsung_tampil_dan_bisa_disembunyikan(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let ki = login_as(&app, &db, "ki@contoh.id", AdminRole::Kominfo).await;
    // Semua admin boleh memoderasi, termasuk role bidang.
    let komper = login_as(&app, &db, "komper@contoh.id", AdminRole::Komper).await;
    let (_, slug) = news(&app, &ki, "Berita Contoh", true).await;
    let path = format!("/api/news/{slug}/comments");

    let res = send(
        &app,
        &slug,
        json!({ "author_name": " Penonton  Contoh ", "body": " Mantap!\n\nLanjut " }),
    )
    .await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    assert_eq!(res.body, json!({ "status": "disetujui" }));
    send(
        &app,
        &slug,
        json!({ "author_name": "Penonton Dua", "body": "Komentar kedua." }),
    )
    .await;

    // Langsung tampil tanpa menunggu persetujuan, dan terhitung di daftar berita.
    assert_eq!(
        app.get(&path, None).await.body["data"]
            .as_array()
            .unwrap()
            .len(),
        2
    );
    assert_eq!(
        app.get("/api/news", None).await.body["data"][0]["comment_count"],
        2
    );

    let res = app.get("/api/admin/comments", Some(&komper)).await;
    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(res.body["total"], 2);
    assert_eq!(
        res.body["counts"],
        json!({ "menunggu": 0, "disetujui": 2, "ditolak": 0 })
    );
    assert_eq!(
        res.body["data"][0]["author_name"], "Penonton Dua",
        "terbaru dulu"
    );
    assert_eq!(res.body["data"][1]["body"], "Mantap!\n\nLanjut");
    assert_eq!(res.body["data"][1]["news_slug"], slug.as_str());
    let first = res.body["data"][1]["id"].as_i64().unwrap();
    let second = res.body["data"][0]["id"].as_i64().unwrap();

    // Sembunyikan komentar kedua (status ditolak).
    let res = app
        .json(
            Method::PATCH,
            &format!("/api/admin/comments/{second}"),
            json!({ "status": "ditolak" }),
            &komper,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    assert_eq!(res.body["status"], "ditolak");
    assert!(res.body["reviewed_at"].is_string());

    // Publik: hanya yang tidak disembunyikan, tanpa status atau data lain.
    assert_eq!(
        app.get("/api/news", None).await.body["data"][0]["comment_count"],
        1
    );
    let res = app.get(&path, None).await;
    let data = res.body["data"].as_array().unwrap();
    assert_eq!(data.len(), 1);
    assert_eq!(data[0]["author_name"], "Penonton Contoh");
    let keys: Vec<&String> = data[0].as_object().unwrap().keys().collect();
    assert_eq!(keys, ["author_name", "body", "created_at", "id"]);

    // Saring per status; yang ditolak tetap tersimpan lalu bisa dihapus permanen.
    let res = app
        .get("/api/admin/comments?status=ditolak", Some(&ki))
        .await;
    assert_eq!(res.body["total"], 1);
    assert_eq!(
        res.body["counts"],
        json!({ "menunggu": 0, "disetujui": 1, "ditolak": 1 })
    );
    let del = format!("/api/admin/comments/{second}");
    let status = |res: common::TestResponse| res.status;
    assert_eq!(
        status(
            app.request(Method::DELETE, &del, None, Some(ORIGIN), Some(&ki))
                .await
        ),
        StatusCode::NO_CONTENT
    );
    assert_eq!(
        status(
            app.request(Method::DELETE, &del, None, Some(ORIGIN), Some(&ki))
                .await
        ),
        StatusCode::NOT_FOUND
    );

    // Kembali menunggu: disembunyikan lagi dan reviewed_at kosong.
    let res = app
        .json(
            Method::PATCH,
            &format!("/api/admin/comments/{first}"),
            json!({ "status": "menunggu" }),
            &ki,
        )
        .await;
    assert_eq!(res.body["reviewed_at"], Value::Null);
    assert_eq!(app.get(&path, None).await.body, json!({ "data": [] }));

    // Belum login ditolak.
    assert_eq!(
        app.get("/api/admin/comments", None).await.status,
        StatusCode::UNAUTHORIZED
    );
}

#[sqlx::test(migrations = "../migrations")]
async fn hanya_berita_terbit_dan_isian_dicek(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let ki = login_as(&app, &db, "ki@contoh.id", AdminRole::Kominfo).await;
    let (_, draft) = news(&app, &ki, "Draf Contoh", false).await;
    let (_, slug) = news(&app, &ki, "Terbit Contoh", true).await;
    let ok = json!({ "author_name": "Penonton", "body": "Komentar." });

    assert_eq!(
        send(&app, &draft, ok.clone()).await.status,
        StatusCode::NOT_FOUND
    );
    assert_eq!(
        app.get(&format!("/api/news/{draft}/comments"), None)
            .await
            .status,
        StatusCode::NOT_FOUND
    );
    assert_eq!(
        send(&app, "tidak-ada", ok.clone()).await.status,
        StatusCode::NOT_FOUND
    );

    for body in [
        json!({ "author_name": "A", "body": "Komentar." }),
        json!({ "author_name": "Penonton", "body": " x " }),
        json!({ "author_name": "Penonton", "body": "a".repeat(1001) }),
    ] {
        assert_eq!(
            send(&app, &slug, body).await.status,
            StatusCode::UNPROCESSABLE_ENTITY
        );
    }

    // Kiriman di atas sudah 5 dari batas laju per IP; lanjut dengan app baru (pembatas baru).
    let app = TestApp::new(state_with(db.clone()));

    // Jebakan bot: balasan sama, tetapi tidak disimpan.
    let mut bot = ok.clone();
    bot["website"] = json!("https://spam.contoh");
    let res = send(&app, &slug, bot).await;
    assert_eq!(res.status, StatusCode::CREATED);
    let res = app.get("/api/admin/comments", Some(&ki)).await;
    assert_eq!(res.body["total"], 0);

    // Teks berisi tag tetap disimpan sebagai teks biasa.
    send(
        &app,
        &slug,
        json!({ "author_name": "Penonton", "body": "<script>alert(1)</script>" }),
    )
    .await;
    let res = app.get("/api/admin/comments", Some(&ki)).await;
    assert_eq!(res.body["data"][0]["body"], "<script>alert(1)</script>");
}

#[sqlx::test(migrations = "../migrations")]
async fn kiriman_komentar_dibatasi(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let ki = login_as(&app, &db, "ki@contoh.id", AdminRole::Kominfo).await;
    let (_, slug) = news(&app, &ki, "Berita Contoh", true).await;
    for i in 0..5 {
        let res = send(
            &app,
            &slug,
            json!({ "author_name": "Penonton", "body": format!("Komentar {i}.") }),
        )
        .await;
        assert_eq!(res.status, StatusCode::CREATED);
    }
    let res = send(
        &app,
        &slug,
        json!({ "author_name": "Penonton", "body": "Satu lagi." }),
    )
    .await;
    assert_eq!(res.status, StatusCode::TOO_MANY_REQUESTS);
}
