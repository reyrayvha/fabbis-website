//! Tes galeri per kegiatan dengan database sungguhan (lihat catatan di tests/auth.rs).

mod common;

use axum::http::{Method, StatusCode};
use common::{TestApp, login_as, state_with};
use fabbis_backend::repositories::admin_users::AdminRole;
use serde_json::{Value, json};
use sqlx::PgPool;

const JPEG: &[u8] = &[
    0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, b'J', b'F', b'I', b'F', 0x00,
];

async fn setup(db: &PgPool) -> (TestApp, String) {
    let app = TestApp::new(state_with(db.clone()));
    let cookie = login_as(&app, db, "kominfo@contoh.id", AdminRole::Kominfo).await;
    (app, cookie)
}

async fn create_album(app: &TestApp, cookie: &str, body: Value) -> Value {
    let res = app
        .json(Method::POST, "/api/admin/albums", body, cookie)
        .await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    res.body
}

/// Unggah satu foto lalu tambahkan ke album. Kembalikan id fotonya.
async fn add_photo(app: &TestApp, cookie: &str, album: i64, caption: Option<&str>) -> i64 {
    let up = app.upload(JPEG, cookie).await;
    assert_eq!(up.status, StatusCode::CREATED);
    let media_id = up.body["id"].as_i64().unwrap();
    let res = app
        .json(
            Method::POST,
            &format!("/api/admin/albums/{album}/photos"),
            json!({ "media_id": media_id, "caption": caption }),
            cookie,
        )
        .await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    media_id
}

fn urls(body: &Value) -> Vec<String> {
    body["photos"]
        .as_array()
        .unwrap()
        .iter()
        .map(|p| p["url"].as_str().unwrap().to_owned())
        .collect()
}

#[sqlx::test(migrations = "../migrations")]
async fn album_tampil_setelah_berfoto_dan_urutan_menentukan_sampul(db: PgPool) {
    let (app, cookie) = setup(&db).await;
    let album = create_album(
        &app,
        &cookie,
        json!({ "title": "  Sparring   vs Kampus Contoh ", "activity_date": "2026-11-30" }),
    )
    .await;
    assert_eq!(album["title"], "Sparring vs Kampus Contoh");
    assert_eq!(album["slug"], "sparring-vs-kampus-contoh");
    assert_eq!(album["activity_date"], "2026-11-30");
    assert_eq!(album["photo_count"], 0);
    let id = album["id"].as_i64().unwrap();

    // Album kosong belum tampil publik, tapi ada di daftar admin.
    assert_eq!(app.get("/api/albums", None).await.body["total"], 0);
    let res = app.get("/api/albums/sparring-vs-kampus-contoh", None).await;
    assert_eq!(res.status, StatusCode::NOT_FOUND);
    assert_eq!(
        app.get("/api/gallery/highlights", None).await.body,
        json!([])
    );
    let admin_list = app.get("/api/admin/albums", Some(&cookie)).await;
    assert_eq!(admin_list.body["total"], 1);
    assert_eq!(admin_list.body["data"][0]["photo_count"], 0);
    assert!(admin_list.body["data"][0]["cover_url"].is_null());

    let a = add_photo(&app, &cookie, id, Some("  Tembakan   tiga ")).await;
    let b = add_photo(&app, &cookie, id, None).await;
    let c = add_photo(&app, &cookie, id, Some("")).await;

    let list = app.get("/api/albums", None).await;
    assert_eq!(list.body["total"], 1);
    let item = &list.body["data"][0];
    assert_eq!(item["photo_count"], 3);
    let detail = app.get("/api/albums/sparring-vs-kampus-contoh", None).await;
    assert_eq!(detail.status, StatusCode::OK);
    let order = urls(&detail.body);
    assert_eq!(
        item["cover_url"],
        order[0].as_str(),
        "sampul = foto pertama"
    );
    assert_eq!(detail.body["photos"][0]["caption"], "Tembakan tiga");
    assert!(detail.body["photos"][1]["caption"].is_null());
    assert!(
        detail.body["photos"][2]["caption"].is_null(),
        "kosong jadi null"
    );
    assert!(detail.body["news"].is_null());
    assert!(detail.body["photos"][0].get("media_id").is_none());

    // Foto yang sama tidak bisa ditambahkan dua kali.
    let dup = app
        .json(
            Method::POST,
            &format!("/api/admin/albums/{id}/photos"),
            json!({ "media_id": a }),
            &cookie,
        )
        .await;
    assert_eq!(dup.status, StatusCode::CONFLICT);
    assert_eq!(dup.body["error"]["code"], "photo_in_album");

    // Urutan baru: c, a, b. Sampul ikut berubah.
    let res = app
        .json(
            Method::PUT,
            &format!("/api/admin/albums/{id}/photo-order"),
            json!({ "media_ids": [c, a, b] }),
            &cookie,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    let ids: Vec<i64> = res.body["photos"]
        .as_array()
        .unwrap()
        .iter()
        .map(|p| p["media_id"].as_i64().unwrap())
        .collect();
    assert_eq!(ids, [c, a, b]);
    let detail = app.get("/api/albums/sparring-vs-kampus-contoh", None).await;
    assert_eq!(urls(&detail.body)[0], order[2]);
    let list = app.get("/api/albums", None).await;
    assert_eq!(list.body["data"][0]["cover_url"], order[2].as_str());

    // Urutan yang tidak lengkap ditolak.
    let res = app
        .json(
            Method::PUT,
            &format!("/api/admin/albums/{id}/photo-order"),
            json!({ "media_ids": [c, a] }),
            &cookie,
        )
        .await;
    assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY);

    // Ubah keterangan, lalu lepas satu foto.
    let res = app
        .json(
            Method::PATCH,
            &format!("/api/admin/albums/{id}/photos/{b}"),
            json!({ "caption": "Foto bersama" }),
            &cookie,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(res.body["caption"], "Foto bersama");
    let res = app
        .request(
            Method::DELETE,
            &format!("/api/admin/albums/{id}/photos/{a}"),
            None,
            Some(common::ORIGIN),
            Some(&cookie),
        )
        .await;
    assert_eq!(res.status, StatusCode::NO_CONTENT);
    let detail = app.get("/api/albums/sparring-vs-kampus-contoh", None).await;
    assert_eq!(detail.body["photos"].as_array().unwrap().len(), 2);
    assert_eq!(detail.body["photos"][1]["caption"], "Foto bersama");

    // Ganti judul: slug tetap. Hapus album: hilang dari publik.
    let res = app
        .json(
            Method::PATCH,
            &format!("/api/admin/albums/{id}"),
            json!({ "title": "Judul Baru" }),
            &cookie,
        )
        .await;
    assert_eq!(res.body["slug"], "sparring-vs-kampus-contoh");
    assert_eq!(res.body["title"], "Judul Baru");
    let res = app
        .request(
            Method::DELETE,
            &format!("/api/admin/albums/{id}"),
            None,
            Some(common::ORIGIN),
            Some(&cookie),
        )
        .await;
    assert_eq!(res.status, StatusCode::NO_CONTENT);
    let res = app.get("/api/albums/sparring-vs-kampus-contoh", None).await;
    assert_eq!(res.status, StatusCode::NOT_FOUND);
    assert_eq!(app.get("/api/albums", None).await.body["total"], 0);
}

#[sqlx::test(migrations = "../migrations")]
async fn berita_tertaut_hanya_tampil_bila_terbit(db: PgPool) {
    let (app, cookie) = setup(&db).await;
    let news = app
        .json(
            Method::POST,
            "/api/admin/news",
            json!({ "title": "Latihan Gabungan", "body": "Isi.", "type": "umum" }),
            &cookie,
        )
        .await;
    let news_id = news.body["id"].as_i64().unwrap();
    let album = create_album(
        &app,
        &cookie,
        json!({ "title": "Latihan Gabungan", "activity_date": "2026-11-01", "news_id": news_id }),
    )
    .await;
    assert_eq!(album["news_id"], news_id);
    assert_eq!(album["news_title"], "Latihan Gabungan");
    let id = album["id"].as_i64().unwrap();
    add_photo(&app, &cookie, id, None).await;

    // Berita masih draf: publik tidak melihat tautannya.
    let detail = app.get("/api/albums/latihan-gabungan", None).await;
    assert!(detail.body["news"].is_null());

    app.json(
        Method::PATCH,
        &format!("/api/admin/news/{news_id}"),
        json!({ "status": "terbit" }),
        &cookie,
    )
    .await;
    let detail = app.get("/api/albums/latihan-gabungan", None).await;
    assert_eq!(
        detail.body["news"],
        json!({ "slug": "latihan-gabungan", "title": "Latihan Gabungan" })
    );

    // Lepas tautan dengan null.
    let res = app
        .json(
            Method::PATCH,
            &format!("/api/admin/albums/{id}"),
            json!({ "news_id": null }),
            &cookie,
        )
        .await;
    assert!(res.body["news_id"].is_null());

    // Judul sama: slug diberi angka.
    let second = create_album(
        &app,
        &cookie,
        json!({ "title": "Latihan gabungan!", "activity_date": "2026-11-02" }),
    )
    .await;
    assert_eq!(second["slug"], "latihan-gabungan-2");
    let third = create_album(
        &app,
        &cookie,
        json!({ "title": "!!!", "activity_date": "2026-11-02" }),
    )
    .await;
    assert_eq!(third["slug"], "album");
}

#[sqlx::test(migrations = "../migrations")]
async fn sorotan_beranda_tiga_foto_per_album_terbaru_dulu(db: PgPool) {
    let (app, cookie) = setup(&db).await;
    let lama = create_album(
        &app,
        &cookie,
        json!({ "title": "Lama", "activity_date": "2026-01-01" }),
    )
    .await;
    let baru = create_album(
        &app,
        &cookie,
        json!({ "title": "Baru", "activity_date": "2026-11-01" }),
    )
    .await;
    for _ in 0..4 {
        add_photo(&app, &cookie, baru["id"].as_i64().unwrap(), None).await;
    }
    for _ in 0..2 {
        add_photo(&app, &cookie, lama["id"].as_i64().unwrap(), None).await;
    }

    let res = app.get("/api/gallery/highlights", None).await;
    let albums: Vec<&str> = res
        .body
        .as_array()
        .unwrap()
        .iter()
        .map(|h| h["album_title"].as_str().unwrap())
        .collect();
    assert_eq!(albums, ["Baru", "Baru", "Baru", "Lama", "Lama"]);
    assert_eq!(res.body[0]["album_slug"], "baru");
    assert_eq!(res.body[0]["activity_date"], "2026-11-01");

    // Daftar publik juga terbaru dulu.
    let list = app.get("/api/albums", None).await;
    assert_eq!(list.body["data"][0]["title"], "Baru");
    assert_eq!(list.body["data"][0]["photo_count"], 4);
}

#[sqlx::test(migrations = "../migrations")]
async fn isian_salah_dan_role_lain_ditolak(db: PgPool) {
    let (app, cookie) = setup(&db).await;
    let cases = [
        json!({ "title": " ", "activity_date": "2026-11-01" }),
        json!({ "title": "a".repeat(121), "activity_date": "2026-11-01" }),
        json!({ "title": "Album", "activity_date": "01-11-2026" }),
        json!({ "title": "Album", "activity_date": "2026-02-30" }),
        json!({ "title": "Album", "activity_date": "2099-01-01" }),
        json!({ "title": "Album", "activity_date": "2026-11-01", "news_id": 999 }),
        json!({ "title": "Album" }),
    ];
    for body in cases {
        let res = app
            .json(Method::POST, "/api/admin/albums", body.clone(), &cookie)
            .await;
        assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY, "{body}");
    }

    let album = create_album(
        &app,
        &cookie,
        json!({ "title": "Album", "activity_date": "2026-11-01" }),
    )
    .await;
    let id = album["id"].as_i64().unwrap();
    let res = app
        .json(
            Method::POST,
            &format!("/api/admin/albums/{id}/photos"),
            json!({ "media_id": 999 }),
            &cookie,
        )
        .await;
    assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY);
    let media = add_photo(&app, &cookie, id, None).await;
    let res = app
        .json(
            Method::PATCH,
            &format!("/api/admin/albums/{id}/photos/{media}"),
            json!({ "caption": "a".repeat(201) }),
            &cookie,
        )
        .await;
    assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY);
    let res = app
        .json(
            Method::POST,
            "/api/admin/albums/999/photos",
            json!({ "media_id": media }),
            &cookie,
        )
        .await;
    assert_eq!(res.status, StatusCode::NOT_FOUND);

    // Belum login 401; PAO 403 (galeri hanya SA dan KOMINFO).
    assert_eq!(
        app.get("/api/admin/albums", None).await.status,
        StatusCode::UNAUTHORIZED
    );
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;
    assert_eq!(
        app.get("/api/admin/albums", Some(&pao)).await.status,
        StatusCode::FORBIDDEN
    );
    let res = app
        .json(
            Method::POST,
            "/api/admin/albums",
            json!({ "title": "X", "activity_date": "2026-11-01" }),
            &pao,
        )
        .await;
    assert_eq!(res.status, StatusCode::FORBIDDEN);
    let res = app
        .json(
            Method::PUT,
            &format!("/api/admin/albums/{id}/photo-order"),
            json!({ "media_ids": [media] }),
            &pao,
        )
        .await;
    assert_eq!(res.status, StatusCode::FORBIDDEN);
}

#[sqlx::test(migrations = "../migrations")]
async fn foto_bisa_dipindah_ke_album_lain(db: PgPool) {
    let (app, cookie) = setup(&db).await;
    let asal = create_album(
        &app,
        &cookie,
        json!({ "title": "Latihan pagi", "activity_date": "2026-11-01" }),
    )
    .await["id"]
        .as_i64()
        .unwrap();
    let tujuan = create_album(
        &app,
        &cookie,
        json!({ "title": "Sparring", "activity_date": "2026-11-02" }),
    )
    .await["id"]
        .as_i64()
        .unwrap();
    let a = add_photo(&app, &cookie, asal, Some("Salah album")).await;
    let b = add_photo(&app, &cookie, asal, None).await;
    let c = add_photo(&app, &cookie, tujuan, None).await;
    let pindah = |from: i64, media: i64| format!("/api/admin/albums/{from}/photos/{media}/move");

    // Ke album yang sama ditolak; album tujuan tidak ada 404.
    let res = app
        .json(
            Method::POST,
            &pindah(asal, a),
            json!({ "to_album_id": asal }),
            &cookie,
        )
        .await;
    assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY);
    let res = app
        .json(
            Method::POST,
            &pindah(asal, a),
            json!({ "to_album_id": 999 }),
            &cookie,
        )
        .await;
    assert_eq!(res.status, StatusCode::NOT_FOUND);

    // Pindah: keterangan ikut, masuk paling belakang, hilang dari asal.
    let res = app
        .json(
            Method::POST,
            &pindah(asal, a),
            json!({ "to_album_id": tujuan }),
            &cookie,
        )
        .await;
    assert_eq!(res.status, StatusCode::NO_CONTENT, "{}", res.body);
    let t = app
        .get(&format!("/api/admin/albums/{tujuan}"), Some(&cookie))
        .await
        .body;
    let ids: Vec<i64> = t["photos"]
        .as_array()
        .unwrap()
        .iter()
        .map(|p| p["media_id"].as_i64().unwrap())
        .collect();
    assert_eq!(ids, vec![c, a]);
    assert_eq!(t["photos"][1]["caption"], "Salah album");
    let s = app
        .get(&format!("/api/admin/albums/{asal}"), Some(&cookie))
        .await
        .body;
    assert_eq!(s["photo_count"], 1);
    assert_eq!(s["photos"][0]["media_id"], b);

    // Foto yang sudah tidak di album asal 404; foto yang sudah ada di tujuan 409.
    let res = app
        .json(
            Method::POST,
            &pindah(asal, a),
            json!({ "to_album_id": tujuan }),
            &cookie,
        )
        .await;
    assert_eq!(res.status, StatusCode::NOT_FOUND);
    let res = app
        .json(
            Method::POST,
            &format!("/api/admin/albums/{asal}/photos"),
            json!({ "media_id": c }),
            &cookie,
        )
        .await;
    assert_eq!(res.status, StatusCode::CREATED);
    let res = app
        .json(
            Method::POST,
            &pindah(asal, c),
            json!({ "to_album_id": tujuan }),
            &cookie,
        )
        .await;
    assert_eq!(res.status, StatusCode::CONFLICT);
    assert_eq!(res.body["error"]["code"], "photo_in_album");

    // Role lain tidak boleh.
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;
    let res = app
        .json(
            Method::POST,
            &pindah(asal, b),
            json!({ "to_album_id": tujuan }),
            &pao,
        )
        .await;
    assert_eq!(res.status, StatusCode::FORBIDDEN);
}
