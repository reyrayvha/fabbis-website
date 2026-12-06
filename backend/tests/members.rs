//! Anggota dan atlet dengan database sungguhan. Semua data di sini data contoh.

mod common;

use axum::http::{Method, StatusCode};
use common::{ORIGIN, TestApp, login_as, state_with};
use fabbis_backend::repositories::admin_users::AdminRole;
use serde_json::{Value, json};
use sqlx::PgPool;

const JPEG: &[u8] = &[
    0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, b'J', b'F', b'I', b'F', 0x00,
];

async fn create(app: &TestApp, cookie: &str, body: Value) -> common::TestResponse {
    app.json(Method::POST, "/api/admin/members", body, cookie)
        .await
}

async fn create_id(app: &TestApp, cookie: &str, name: &str, nim: Option<&str>) -> i64 {
    let res = create(
        app,
        cookie,
        json!({ "full_name": name, "major": "Jurusan Contoh", "nim": nim }),
    )
    .await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    res.body["id"].as_i64().unwrap()
}

async fn delete(app: &TestApp, cookie: &str, path: &str) -> StatusCode {
    app.request(Method::DELETE, path, None, Some(ORIGIN), Some(cookie))
        .await
        .status
}

#[sqlx::test(migrations = "../migrations")]
async fn anggota_buat_cari_ubah_hapus(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;

    let photo = app.upload(JPEG, &pao).await.body["id"].as_i64().unwrap();
    let res = create(
        &app,
        &pao,
        json!({
            "nim": "0000 0000 01", "full_name": " Anggota  Contoh ", "major": "Jurusan Contoh",
            "cohort_year": 2025, "whatsapp": "0800-0000-0001", "photo_id": photo
        }),
    )
    .await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    assert_eq!(res.body["nim"], "0000000001");
    assert_eq!(res.body["full_name"], "Anggota Contoh");
    assert_eq!(res.body["whatsapp"], "6280000000001");
    assert_eq!(res.body["status"], "aktif");
    assert!(
        res.body["photo_url"]
            .as_str()
            .unwrap()
            .starts_with("/api/media/")
    );
    let id = res.body["id"].as_i64().unwrap();

    // NIM yang sama ditolak.
    let res = create(
        &app,
        &pao,
        json!({ "nim": "0000000001", "full_name": "Lain", "major": "Jurusan" }),
    )
    .await;
    assert_eq!(res.status, StatusCode::CONFLICT);
    assert_eq!(res.body["error"]["code"], "nim_taken");

    let alumni = create_id(&app, &pao, "Alumni Contoh", None).await;
    let res = app
        .json(
            Method::POST,
            &format!("/api/admin/members/{alumni}/alumni"),
            json!({ "graduation_year": 2010 }),
            &pao,
        )
        .await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    assert_eq!(res.body["full_name"], "Alumni Contoh");

    // Cari dan saring.
    let res = app.get("/api/admin/members?q=0000000", Some(&pao)).await;
    assert_eq!(res.body["total"], 1);
    let res = app.get("/api/admin/members?q=contoh", Some(&pao)).await;
    assert_eq!(res.body["total"], 2);
    assert_eq!(
        res.body["data"][0]["full_name"], "Alumni Contoh",
        "urut nama"
    );
    let res = app
        .get("/api/admin/members?status=alumni", Some(&pao))
        .await;
    assert_eq!(res.body["total"], 1);

    // Kosongkan NIM, WhatsApp, dan foto dengan null.
    let path = format!("/api/admin/members/{id}");
    let res = app
        .json(
            Method::PATCH,
            &path,
            json!({ "nim": null, "whatsapp": null, "photo_id": null }),
            &pao,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    assert_eq!(res.body["nim"], Value::Null);
    assert_eq!(res.body["photo_url"], Value::Null);
    assert_eq!(res.body["cohort_year"], 2025);

    // Pasang NIM lagi, hapus, lalu buat ulang dengan NIM yang sama: data lama dipulihkan.
    app.json(Method::PATCH, &path, json!({ "nim": "0000000001" }), &pao)
        .await;
    assert_eq!(delete(&app, &pao, &path).await, StatusCode::NO_CONTENT);
    assert_eq!(delete(&app, &pao, &path).await, StatusCode::NOT_FOUND);
    assert_eq!(
        app.get("/api/admin/members", Some(&pao)).await.body["total"],
        1
    );
    let again = create_id(&app, &pao, "Anggota Kembali", Some("0000000001")).await;
    assert_eq!(again, id, "baris lama dipulihkan");

    // Mengubah NIM menjadi milik anggota lain ditolak.
    let res = app
        .json(
            Method::PATCH,
            &format!("/api/admin/members/{alumni}"),
            json!({ "nim": "0000000001" }),
            &pao,
        )
        .await;
    assert_eq!(res.status, StatusCode::CONFLICT);
}

#[sqlx::test(migrations = "../migrations")]
async fn anggota_isian_salah_dan_hak_akses(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;
    let man = login_as(&app, &db, "man@contoh.id", AdminRole::Manajerial).await;
    let komper = login_as(&app, &db, "komper@contoh.id", AdminRole::Komper).await;

    let base = json!({ "full_name": "Anggota Contoh", "major": "Jurusan Contoh" });
    for (field, value) in [
        ("full_name", json!("A")),
        ("major", json!("")),
        ("nim", json!("12ab")),
        ("whatsapp", json!("021 555")),
        ("cohort_year", json!(1970)),
        ("photo_id", json!(999_999)),
        ("status", json!("pensiun")),
    ] {
        let mut body = base.clone();
        body[field] = value;
        let res = create(&app, &pao, body).await;
        assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY, "{field}");
    }
    let mut body = base.clone();
    body["cohort_year"] = json!(2020);
    body["graduation_year"] = json!(2019);
    assert_eq!(
        create(&app, &pao, body).await.status,
        StatusCode::UNPROCESSABLE_ENTITY
    );

    // Manajerial hanya membaca; role lain tidak boleh sama sekali.
    assert_eq!(
        app.get("/api/admin/members", Some(&man)).await.status,
        StatusCode::OK
    );
    assert_eq!(
        create(&app, &man, base.clone()).await.status,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        app.get("/api/admin/members", Some(&komper)).await.status,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        app.get("/api/admin/members", None).await.status,
        StatusCode::UNAUTHORIZED
    );
}

#[sqlx::test(migrations = "../migrations")]
async fn atlet_per_periode(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let sa = login_as(&app, &db, "sa@contoh.id", AdminRole::SuperAdmin).await;
    let man = login_as(&app, &db, "man@contoh.id", AdminRole::Manajerial).await;
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;

    // Tanpa periode aktif.
    let res = app.get("/api/athletes", None).await;
    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(res.body, json!({ "period": null, "data": [] }));

    let period = app
        .json(
            Method::POST,
            "/api/admin/periods",
            json!({ "name": "2027" }),
            &sa,
        )
        .await
        .body["id"]
        .as_i64()
        .unwrap();
    app.json(
        Method::PATCH,
        &format!("/api/admin/periods/{period}"),
        json!({ "is_active": true }),
        &sa,
    )
    .await;

    let budi = create_id(&app, &sa, "Budi Contoh", Some("0000000001")).await;
    let ani = create_id(&app, &sa, "Ani Contoh", None).await;
    let cici = create_id(&app, &sa, "Cici Contoh", None).await;

    let put = |member: i64, body: Value| {
        let app = &app;
        let man = &man;
        async move {
            app.json(
                Method::PUT,
                &format!("/api/admin/athletes/{period}/{member}"),
                body,
                man,
            )
            .await
        }
    };
    let res = put(
        budi,
        json!({ "position": "C", "squad": "inti", "jersey_number": 7 }),
    )
    .await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    assert_eq!(res.body["squad"], "inti");
    assert_eq!(res.body["nim"], "0000000001");
    let res = put(ani, json!({ "position": "PG" })).await;
    assert_eq!(res.body["squad"], "pembinaan", "bawaan");
    assert_eq!(res.body["jersey_number"], Value::Null);
    put(cici, json!({ "position": "SF" })).await;
    // PUT kedua mengubah, bukan menambah.
    let res = put(ani, json!({ "position": "SG", "jersey_number": 0 })).await;
    assert_eq!(res.body["position"], "SG");

    // Publik: urut posisi, tanpa data admin, dengan nomor punggung.
    let res = app.get("/api/athletes", None).await;
    assert_eq!(res.body["period"], "2027");
    let names: Vec<&str> = res.body["data"]
        .as_array()
        .unwrap()
        .iter()
        .map(|a| a["full_name"].as_str().unwrap())
        .collect();
    assert_eq!(names, ["Ani Contoh", "Cici Contoh", "Budi Contoh"]);
    let first = res.body["data"][0].as_object().unwrap();
    for hidden in ["nim", "squad", "whatsapp"] {
        assert!(!first.contains_key(hidden), "{hidden} tidak boleh publik");
    }
    assert_eq!(first["id"], ani);
    assert_eq!(first["major"], "Jurusan Contoh");
    assert_eq!(first["jersey_number"], 0, "nomor 0 tetap tampil");
    assert_eq!(
        res.body["data"][1]["jersey_number"],
        Value::Null,
        "Cici belum bernomor"
    );
    assert_eq!(res.body["data"][2]["jersey_number"], 7);
    assert_eq!(first["instagram"], Value::Null, "belum diisi");

    // Media sosial: tautan dan @ dirapikan, isian salah ditolak, tampil di publik, bisa dikosongkan.
    let budi_path = format!("/api/admin/members/{budi}");
    let res = app
        .json(
            Method::PATCH,
            &budi_path,
            json!({ "instagram": "https://www.instagram.com/Budi.Contoh/", "tiktok": "@budi_contoh" }),
            &pao,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    assert_eq!(res.body["instagram"], "budi.contoh");
    assert_eq!(res.body["tiktok"], "budi_contoh");
    let res = app
        .json(
            Method::PATCH,
            &budi_path,
            json!({ "tiktok": "budi contoh" }),
            &pao,
        )
        .await;
    assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY);
    let res = app.get("/api/athletes", None).await;
    assert_eq!(res.body["data"][2]["instagram"], "budi.contoh");
    assert_eq!(res.body["data"][2]["tiktok"], "budi_contoh");
    let res = app
        .json(Method::PATCH, &budi_path, json!({ "tiktok": null }), &pao)
        .await;
    assert_eq!(
        res.body["instagram"], "budi.contoh",
        "tidak dikirim, tidak berubah"
    );
    assert_eq!(res.body["tiktok"], Value::Null);

    // Admin: inti dulu.
    let res = app.get("/api/admin/athletes", Some(&man)).await;
    assert_eq!(res.body["period"]["name"], "2027");
    assert_eq!(res.body["data"][0]["member_id"], budi);
    assert_eq!(res.body["data"].as_array().unwrap().len(), 3);

    // Isian salah dan data tidak ada.
    assert_eq!(
        put(cici, json!({ "position": "PG", "jersey_number": 100 }))
            .await
            .status,
        StatusCode::UNPROCESSABLE_ENTITY
    );
    assert_eq!(
        put(cici, json!({ "position": "XX" })).await.status,
        StatusCode::UNPROCESSABLE_ENTITY
    );
    assert_eq!(
        put(999_999, json!({ "position": "PG" })).await.status,
        StatusCode::NOT_FOUND
    );
    assert_eq!(
        app.get("/api/admin/athletes?period_id=999999", Some(&man))
            .await
            .status,
        StatusCode::NOT_FOUND
    );

    // Anggota yang dihapus hilang dari halaman atlet.
    assert_eq!(
        delete(&app, &sa, &format!("/api/admin/members/{cici}")).await,
        StatusCode::NO_CONTENT
    );
    let res = app.get("/api/athletes", None).await;
    assert_eq!(res.body["data"].as_array().unwrap().len(), 2);

    // Cabut atlet.
    let path = format!("/api/admin/athletes/{period}/{ani}");
    assert_eq!(delete(&app, &man, &path).await, StatusCode::NO_CONTENT);
    assert_eq!(delete(&app, &man, &path).await, StatusCode::NOT_FOUND);
    let res = app.get("/api/athletes", None).await;
    assert_eq!(res.body["data"].as_array().unwrap().len(), 1);

    // PAO tidak mengurus atlet.
    assert_eq!(
        app.get("/api/admin/athletes", Some(&pao)).await.status,
        StatusCode::FORBIDDEN
    );
}
