//! Kejuaraan dan prestasi dengan database sungguhan. Semua data di sini data contoh.

mod common;

use axum::http::{Method, StatusCode};
use common::{ORIGIN, TestApp, login_as, state_with};
use fabbis_backend::repositories::admin_users::AdminRole;
use serde_json::{Value, json};
use sqlx::PgPool;

const JPEG: &[u8] = &[
    0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, b'J', b'F', b'I', b'F', 0x00,
];

async fn post(app: &TestApp, cookie: &str, path: &str, body: Value) -> common::TestResponse {
    app.json(Method::POST, path, body, cookie).await
}

async fn id_of(res: common::TestResponse) -> i64 {
    assert!(res.status.is_success(), "{} {}", res.status, res.body);
    res.body["id"].as_i64().unwrap()
}

#[sqlx::test(migrations = "../migrations")]
async fn prestasi_dengan_anggota_dan_tautan(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let ki = login_as(&app, &db, "ki@contoh.id", AdminRole::Kominfo).await;
    let man = login_as(&app, &db, "man@contoh.id", AdminRole::Manajerial).await;

    let budi = id_of(
        post(
            &app,
            &ki,
            "/api/admin/members",
            json!({ "full_name": "Budi Contoh", "major": "Jurusan" }),
        )
        .await,
    )
    .await;
    let ani = id_of(
        post(
            &app,
            &ki,
            "/api/admin/members",
            json!({ "full_name": "Ani Contoh", "major": "Jurusan" }),
        )
        .await,
    )
    .await;
    let news = id_of(
        post(
            &app,
            &ki,
            "/api/admin/news",
            json!({ "title": "Juara Liga Contoh", "body": "Isi.", "type": "umum" }),
        )
        .await,
    )
    .await;
    let album = id_of(
        post(
            &app,
            &ki,
            "/api/admin/albums",
            json!({ "title": "Final Liga Contoh", "activity_date": "2026-11-20" }),
        )
        .await,
    )
    .await;
    let photo = app.upload(JPEG, &ki).await.body["id"].as_i64().unwrap();

    // Manajerial membuat prestasi; anggota ganda diabaikan.
    let res = post(
        &app,
        &man,
        "/api/admin/achievements",
        json!({
            "title": " Juara  1 ", "competition": "Liga Basket Contoh", "level": "kota",
            "achieved_on": "2026-11-20", "description": "Final dramatis.\r\nSkor tipis.",
            "photo_id": photo, "news_id": news,
            "member_ids": [budi, ani, budi]
        }),
    )
    .await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    assert_eq!(res.body["title"], "Juara 1");
    assert_eq!(res.body["achieved_on"], "2026-11-20");
    assert_eq!(res.body["description"], "Final dramatis.\nSkor tipis.");
    assert_eq!(
        res.body["members"],
        json!([{ "id": ani, "full_name": "Ani Contoh" }, { "id": budi, "full_name": "Budi Contoh" }])
    );
    let id = res.body["id"].as_i64().unwrap();

    // Prestasi tim tanpa anggota, tingkat lain, lebih lama.
    post(
        &app,
        &man,
        "/api/admin/achievements",
        json!({ "title": "Juara 3", "competition": "Turnamen Kampus Contoh", "level": "kampus",
                "achieved_on": "2025-05-01" }),
    )
    .await;

    // Publik: berita draf dan album tanpa foto tidak ditautkan.
    let res = app.get("/api/achievements", None).await;
    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(res.body["total"], 2);
    let first = &res.body["data"][0];
    assert_eq!(first["title"], "Juara 1", "terbaru dulu");
    assert_eq!(first["members"], json!(["Ani Contoh", "Budi Contoh"]));
    assert_eq!(first["news"], Value::Null);
    assert_eq!(first["album"], Value::Null);
    assert!(
        first["photo_url"]
            .as_str()
            .unwrap()
            .starts_with("/api/media/")
    );
    assert_eq!(res.body["data"][1]["members"], json!([]));

    app.json(
        Method::PATCH,
        &format!("/api/admin/news/{news}"),
        json!({ "status": "terbit" }),
        &ki,
    )
    .await;
    // Memilih album yang sudah ada: Manajerial tidak boleh (mengubah galeri); KOMINFO boleh,
    // dan foto prestasi ikut masuk ke album itu.
    let res = app
        .json(
            Method::PATCH,
            &format!("/api/admin/achievements/{id}"),
            json!({ "album_id": album }),
            &man,
        )
        .await;
    assert_eq!(res.status, StatusCode::FORBIDDEN);
    let res = app
        .json(
            Method::PATCH,
            &format!("/api/admin/achievements/{id}"),
            json!({ "album_id": album }),
            &ki,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    let al = app
        .get(&format!("/api/admin/albums/{album}"), Some(&ki))
        .await
        .body;
    assert_eq!(al["photo_count"], 1);
    assert_eq!(al["photos"][0]["media_id"], photo);
    let res = app.get("/api/achievements?level=kota", None).await;
    assert_eq!(res.body["total"], 1);
    assert_eq!(res.body["data"][0]["news"]["title"], "Juara Liga Contoh");
    assert_eq!(res.body["data"][0]["album"]["slug"], "final-liga-contoh");

    // Ubah: ganti anggota dan lepas berita; field lain tetap.
    let path = format!("/api/admin/achievements/{id}");
    let res = app
        .json(
            Method::PATCH,
            &path,
            json!({ "member_ids": [budi], "news_id": null }),
            &man,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    assert_eq!(
        res.body["members"],
        json!([{ "id": budi, "full_name": "Budi Contoh" }])
    );
    assert_eq!(res.body["news_id"], Value::Null);
    assert_eq!(res.body["album_id"], album);
    assert_eq!(res.body["competition"], "Liga Basket Contoh");

    // Anggota yang dihapus tidak tampil lagi.
    app.request(
        Method::DELETE,
        &format!("/api/admin/members/{budi}"),
        None,
        Some(ORIGIN),
        Some(&ki),
    )
    .await;
    let res = app.get("/api/achievements?level=kota", None).await;
    assert_eq!(res.body["data"][0]["members"], json!([]));
    // Tetap bisa diubah tanpa menyentuh anggota.
    let res = app
        .json(
            Method::PATCH,
            &path,
            json!({ "title": "Juara 1 Kota" }),
            &man,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);

    // Hapus permanen.
    let del = app
        .request(Method::DELETE, &path, None, Some(ORIGIN), Some(&man))
        .await;
    assert_eq!(del.status, StatusCode::NO_CONTENT);
    assert_eq!(
        app.get(&path, Some(&man)).await.status,
        StatusCode::NOT_FOUND
    );
}

#[sqlx::test(migrations = "../migrations")]
async fn prestasi_isian_salah_dan_hak_akses(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let man = login_as(&app, &db, "man@contoh.id", AdminRole::Manajerial).await;
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;

    let base = json!({ "title": "Juara 2", "competition": "Kejuaraan Contoh", "level": "provinsi",
                       "achieved_on": "2026-01-15" });
    for (field, value) in [
        ("title", json!("J")),
        ("competition", json!("")),
        ("level", json!("dunia")),
        ("achieved_on", json!("2099-01-01")),
        ("achieved_on", json!("15-01-2026")),
        ("description", json!("a".repeat(1001))),
        ("photo_id", json!(999_999)),
        ("news_id", json!(999_999)),
        ("album_id", json!(999_999)),
        ("member_ids", json!([999_999])),
        ("member_ids", json!((1..=31).collect::<Vec<i64>>())),
    ] {
        let mut body = base.clone();
        body[field] = value;
        let res = post(&app, &man, "/api/admin/achievements", body).await;
        assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY, "{field}");
    }
    assert_eq!(
        post(&app, &man, "/api/admin/achievements", base.clone())
            .await
            .status,
        StatusCode::CREATED
    );

    // PAO tidak mengelola prestasi; publik tanpa login boleh membaca.
    assert_eq!(
        app.get("/api/admin/achievements", Some(&pao)).await.status,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        post(&app, &pao, "/api/admin/achievements", base)
            .await
            .status,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        app.get("/api/admin/achievements", None).await.status,
        StatusCode::UNAUTHORIZED
    );
    let res = app.get("/api/achievements?per_page=3", None).await;
    assert_eq!(res.body["total"], 1);
    assert_eq!(res.body["per_page"], 3);
}

#[sqlx::test(migrations = "../migrations")]
async fn prestasi_membuatkan_berita_draf_dan_album(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let ki = login_as(&app, &db, "ki@contoh.id", AdminRole::Kominfo).await;
    let man = login_as(&app, &db, "man@contoh.id", AdminRole::Manajerial).await;
    let photo = app.upload(JPEG, &ki).await.body["id"].as_i64().unwrap();

    // Manajerial mencentang keduanya; berita draf dan album dibuat bersama prestasinya.
    let res = post(
        &app,
        &man,
        "/api/admin/achievements",
        json!({
            "title": "Juara 1", "competition": "Liga Basket Contoh", "level": "kota",
            "achieved_on": "2026-11-20", "photo_id": photo,
            "make_news": true, "make_album": true,
        }),
    )
    .await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    let id = res.body["id"].as_i64().unwrap();
    let news = res.body["news_id"].as_i64().expect("berita dibuatkan");
    let album = res.body["album_id"].as_i64().expect("album dibuatkan");

    let n = app.get(&format!("/api/admin/news/{news}"), Some(&ki)).await;
    assert_eq!(n.body["title"], "Juara 1 Liga Basket Contoh");
    assert_eq!(n.body["status"], "draf");
    assert_eq!(n.body["type"], "lomba");
    assert_eq!(n.body["activity_status"], "selesai");
    assert_eq!(n.body["cover_id"], photo);
    assert_eq!(
        n.body["body"],
        "FABBIS meraih Juara 1 di Liga Basket Contoh."
    );
    // Draf belum tampil di situs.
    let public = app.get("/api/news/juara-1-liga-basket-contoh", None).await;
    assert_eq!(public.status, StatusCode::NOT_FOUND);

    let a = app
        .get(&format!("/api/admin/albums/{album}"), Some(&ki))
        .await;
    assert_eq!(a.body["title"], "Liga Basket Contoh");
    assert_eq!(a.body["activity_date"], "2026-11-20");
    assert_eq!(a.body["news_id"], news);
    assert_eq!(a.body["photos"].as_array().unwrap().len(), 1);

    // Sudah bertaut: centang lagi tidak membuat berita atau album kedua.
    let res = app
        .json(
            Method::PATCH,
            &format!("/api/admin/achievements/{id}"),
            json!({ "description": "Final dramatis.", "make_news": true, "make_album": true }),
            &man,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    assert_eq!(res.body["news_id"], news);
    assert_eq!(res.body["album_id"], album);
    let counts: (i64, i64) =
        sqlx::query_as("SELECT (SELECT count(*) FROM news), (SELECT count(*) FROM albums)")
            .fetch_one(&db)
            .await
            .unwrap();
    assert_eq!(counts, (1, 1));

    // Prestasi lama tanpa tautan bisa dibuatkan lewat PATCH; isi dari keterangan, judul bentrok diberi angka.
    let res = post(
        &app,
        &man,
        "/api/admin/achievements",
        json!({
            "title": "Juara 1", "competition": "Liga Basket Contoh", "level": "kota",
            "achieved_on": "2026-11-21", "description": "Cerita contoh.",
        }),
    )
    .await;
    let second = id_of(res).await;
    let res = app
        .json(
            Method::PATCH,
            &format!("/api/admin/achievements/{second}"),
            json!({ "make_news": true }),
            &man,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    assert!(res.body["album_id"].is_null());
    let row: (String, String) = sqlx::query_as("SELECT slug, body FROM news WHERE id = $1")
        .bind(res.body["news_id"].as_i64().unwrap())
        .fetch_one(&db)
        .await
        .unwrap();
    assert_eq!(
        row,
        (
            "juara-1-liga-basket-contoh-2".into(),
            "Cerita contoh.".into()
        )
    );
}
