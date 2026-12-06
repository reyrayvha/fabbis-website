//! Tes berita dan foto dengan database sungguhan (lihat catatan di tests/auth.rs).

mod common;

use axum::http::{Method, StatusCode};
use common::{TestApp, login_as, state_with};
use fabbis_backend::repositories::admin_users::AdminRole;
use serde_json::{Value, json};
use sqlx::PgPool;

/// Contoh JPEG terkecil yang cukup untuk dikenali dari isinya.
const JPEG: &[u8] = &[
    0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, b'J', b'F', b'I', b'F', 0x00,
];

async fn setup(db: &PgPool) -> (TestApp, String) {
    let app = TestApp::new(state_with(db.clone()));
    let cookie = login_as(&app, db, "kominfo@contoh.id", AdminRole::Kominfo).await;
    (app, cookie)
}

async fn create(app: &TestApp, cookie: &str, body: Value) -> Value {
    let res = app
        .json(Method::POST, "/api/admin/news", body, cookie)
        .await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    res.body
}

fn sparring(title: &str) -> Value {
    json!({
        "title": title,
        "body": "Paragraf satu.\n\nParagraf dua.",
        "type": "sparring",
        "activity_status": "selesai"
    })
}

#[sqlx::test(migrations = "../migrations")]
async fn draf_tidak_tampil_publik_sampai_diterbitkan(db: PgPool) {
    let (app, cookie) = setup(&db).await;
    let news = create(&app, &cookie, sparring("Sparring vs Kampus Contoh")).await;
    assert_eq!(news["status"], "draf");
    assert_eq!(news["slug"], "sparring-vs-kampus-contoh");
    assert!(news["published_at"].is_null());

    let list = app.get("/api/news", None).await;
    assert_eq!(list.body["total"], 0);
    let detail = app.get("/api/news/sparring-vs-kampus-contoh", None).await;
    assert_eq!(detail.status, StatusCode::NOT_FOUND);

    let id = news["id"].as_i64().unwrap();
    let published = app
        .json(
            Method::PATCH,
            &format!("/api/admin/news/{id}"),
            json!({ "status": "terbit" }),
            &cookie,
        )
        .await;
    assert_eq!(published.status, StatusCode::OK);
    let first_date = published.body["published_at"].clone();
    assert!(first_date.is_string());

    let list = app.get("/api/news", None).await;
    assert_eq!(list.body["total"], 1);
    assert_eq!(list.body["data"][0]["type"], "sparring");
    assert!(list.body["data"][0].get("body").is_none());
    // Cuplikan: baris baru dirapikan jadi satu spasi; belum ada komentar.
    assert_eq!(
        list.body["data"][0]["excerpt"],
        "Paragraf satu. Paragraf dua."
    );
    assert_eq!(list.body["data"][0]["comment_count"], 0);
    let detail = app.get("/api/news/sparring-vs-kampus-contoh", None).await;
    assert_eq!(detail.status, StatusCode::OK);
    assert_eq!(detail.body["body"], "Paragraf satu.\n\nParagraf dua.");

    // Arsipkan lalu terbitkan lagi: hilang dari publik, lalu kembali dengan tanggal lama.
    for status in ["arsip", "terbit"] {
        app.json(
            Method::PATCH,
            &format!("/api/admin/news/{id}"),
            json!({ "status": status }),
            &cookie,
        )
        .await;
    }
    let again = app
        .get(&format!("/api/admin/news/{id}"), Some(&cookie))
        .await;
    assert_eq!(again.body["published_at"], first_date);
}

#[sqlx::test(migrations = "../migrations")]
async fn slug_bentrok_diberi_angka_dan_tetap_saat_judul_berubah(db: PgPool) {
    let (app, cookie) = setup(&db).await;
    let a = create(&app, &cookie, sparring("Latihan Gabungan")).await;
    let b = create(&app, &cookie, sparring("Latihan gabungan!")).await;
    assert_eq!(a["slug"], "latihan-gabungan");
    assert_eq!(b["slug"], "latihan-gabungan-2");

    let id = a["id"].as_i64().unwrap();
    let renamed = app
        .json(
            Method::PATCH,
            &format!("/api/admin/news/{id}"),
            json!({ "title": "Judul Baru Sama Sekali" }),
            &cookie,
        )
        .await;
    assert_eq!(renamed.body["title"], "Judul Baru Sama Sekali");
    assert_eq!(renamed.body["slug"], "latihan-gabungan");
}

#[sqlx::test(migrations = "../migrations")]
async fn isian_salah_ditolak(db: PgPool) {
    let (app, cookie) = setup(&db).await;
    let cases = [
        json!({ "title": "", "body": "Isi", "type": "umum" }),
        json!({ "title": "Judul", "body": "  ", "type": "umum" }),
        json!({ "title": "Judul", "body": "Isi", "type": "lomba" }),
        json!({ "title": "Judul", "body": "Isi", "type": "umum", "activity_status": "selesai" }),
        json!({ "title": "Judul", "body": "Isi", "type": "umum", "cover_id": 999 }),
        json!({ "title": "Judul", "body": "Isi", "type": "gosip" }),
    ];
    for body in cases {
        let res = app
            .json(Method::POST, "/api/admin/news", body.clone(), &cookie)
            .await;
        assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY, "{body}");
        assert_eq!(res.body["error"]["code"], "invalid_input");
    }

    // Mengubah jenis ke umum tanpa mengosongkan status kegiatan juga ditolak.
    let news = create(&app, &cookie, sparring("Berita")).await;
    let id = news["id"].as_i64().unwrap();
    let res = app
        .json(
            Method::PATCH,
            &format!("/api/admin/news/{id}"),
            json!({ "type": "umum" }),
            &cookie,
        )
        .await;
    assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY);
    let res = app
        .json(
            Method::PATCH,
            &format!("/api/admin/news/{id}"),
            json!({ "type": "umum", "activity_status": null }),
            &cookie,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK);
    assert!(res.body["activity_status"].is_null());
}

#[sqlx::test(migrations = "../migrations")]
async fn filter_dan_halaman_publik(db: PgPool) {
    let (app, cookie) = setup(&db).await;
    for i in 0..3 {
        let mut body = sparring(&format!("Sparring {i}"));
        body["status"] = json!("terbit");
        create(&app, &cookie, body).await;
    }
    create(
        &app,
        &cookie,
        json!({ "title": "Umum", "body": "Isi", "type": "umum", "status": "terbit" }),
    )
    .await;

    let all = app.get("/api/news?per_page=2&page=2", None).await;
    assert_eq!(all.body["total"], 4);
    assert_eq!(all.body["page"], 2);
    assert_eq!(all.body["data"].as_array().unwrap().len(), 2);

    let umum = app.get("/api/news?type=umum", None).await;
    assert_eq!(umum.body["total"], 1);

    let bad = app.get("/api/news?type=gosip", None).await;
    assert_eq!(bad.status, StatusCode::BAD_REQUEST);
}

#[sqlx::test(migrations = "../migrations")]
async fn hapus_lunak_menyembunyikan_berita(db: PgPool) {
    let (app, cookie) = setup(&db).await;
    let mut body = sparring("Akan Dihapus");
    body["status"] = json!("terbit");
    let news = create(&app, &cookie, body).await;
    let id = news["id"].as_i64().unwrap();

    let del = app
        .request(
            Method::DELETE,
            &format!("/api/admin/news/{id}"),
            None,
            Some(common::ORIGIN),
            Some(&cookie),
        )
        .await;
    assert_eq!(del.status, StatusCode::NO_CONTENT);

    assert_eq!(app.get("/api/news", None).await.body["total"], 0);
    let admin_list = app.get("/api/admin/news", Some(&cookie)).await;
    assert_eq!(admin_list.body["total"], 0);
    let gone = app
        .get(&format!("/api/admin/news/{id}"), Some(&cookie))
        .await;
    assert_eq!(gone.status, StatusCode::NOT_FOUND);

    // Baris masih ada di database (hapus lunak).
    let still: bool = sqlx::query_scalar("SELECT deleted_at IS NOT NULL FROM news WHERE id = $1")
        .bind(id)
        .fetch_one(&db)
        .await
        .unwrap();
    assert!(still);
}

#[sqlx::test(migrations = "../migrations")]
async fn role_lain_tidak_boleh_mengelola_berita(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;
    let list = app.get("/api/admin/news", Some(&pao)).await;
    assert_eq!(list.status, StatusCode::FORBIDDEN);
    assert_eq!(list.body["error"]["code"], "forbidden");
    let res = app
        .json(Method::POST, "/api/admin/news", sparring("X"), &pao)
        .await;
    assert_eq!(res.status, StatusCode::FORBIDDEN);

    let none = app.get("/api/admin/news", None).await;
    assert_eq!(none.status, StatusCode::UNAUTHORIZED);
}

#[sqlx::test(migrations = "../migrations")]
async fn unggah_foto_lalu_jadi_sampul_dan_bisa_dilihat(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    // PAO boleh mengunggah foto walau tidak boleh menulis berita.
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;
    let up = app.upload(JPEG, &pao).await;
    assert_eq!(up.status, StatusCode::CREATED, "{}", up.body);
    assert_eq!(up.body["mime_type"], "image/jpeg");
    let url = up.body["url"].as_str().unwrap().to_owned();
    assert!(url.starts_with("/api/media/") && url.ends_with(".jpg"));

    let file = app.get(&url, None).await;
    assert_eq!(file.status, StatusCode::OK);
    assert_eq!(file.content_type.as_deref(), Some("image/jpeg"));
    assert_eq!(file.bytes, JPEG);
    assert!(file.cache_control.unwrap().contains("immutable"));

    let ki = login_as(&app, &db, "kominfo@contoh.id", AdminRole::Kominfo).await;
    let mut body = sparring("Bersampul");
    body["cover_id"] = up.body["id"].clone();
    body["status"] = json!("terbit");
    let news = create(&app, &ki, body).await;
    assert_eq!(news["cover_url"], url.as_str());
    let public = app.get("/api/news", None).await;
    assert_eq!(public.body["data"][0]["cover_url"], url.as_str());

    // Lepas sampul dengan null.
    let id = news["id"].as_i64().unwrap();
    let res = app
        .json(
            Method::PATCH,
            &format!("/api/admin/news/{id}"),
            json!({ "cover_id": null }),
            &ki,
        )
        .await;
    assert!(res.body["cover_url"].is_null());
}

#[sqlx::test(migrations = "../migrations")]
async fn unggahan_bukan_foto_atau_terlalu_besar_ditolak(db: PgPool) {
    let (app, cookie) = setup(&db).await;

    let svg = app.upload(b"<svg onload=alert(1)></svg>", &cookie).await;
    assert_eq!(svg.status, StatusCode::UNPROCESSABLE_ENTITY);

    let mut big = JPEG.to_vec();
    big.resize(5 * 1024 * 1024 + 1, 0);
    let res = app.upload(&big, &cookie).await;
    assert_eq!(res.status, StatusCode::PAYLOAD_TOO_LARGE);
    assert_eq!(res.body["error"]["code"], "file_too_large");

    let count: i64 = sqlx::query_scalar("SELECT count(*) FROM media")
        .fetch_one(&db)
        .await
        .unwrap();
    assert_eq!(count, 0);

    let pembinaan = login_as(&app, &db, "pembinaan@contoh.id", AdminRole::Pembinaan).await;
    let res = app.upload(JPEG, &pembinaan).await;
    assert_eq!(res.status, StatusCode::FORBIDDEN);
}

#[sqlx::test(migrations = "../migrations")]
async fn file_yang_tidak_tercatat_atau_path_aneh_tidak_dilayani(db: PgPool) {
    let app = TestApp::new(state_with(db));
    for path in [
        "/api/media/2026/12/tidak-ada.jpg",
        "/api/media/../Cargo.toml",
        "/api/media/..%2F..%2F.env",
    ] {
        let res = app.get(path, None).await;
        assert_eq!(res.status, StatusCode::NOT_FOUND, "{path}");
    }
}
