//! Jaringan alumni (kiriman sendiri, terima, gabung, tolak, ekspor) dengan database sungguhan.
//! Semua data di sini data contoh.

mod common;

use axum::http::{Method, StatusCode};
use common::{ORIGIN, TestApp, TestResponse, login_as, state_with};
use fabbis_backend::repositories::admin_users::AdminRole;
use serde_json::{Value, json};
use sqlx::PgPool;

async fn submit(app: &TestApp, body: Value) -> TestResponse {
    app.post_json("/api/alumni", &body.to_string(), Some(ORIGIN), None)
        .await
}

fn sample(name: &str) -> Value {
    json!({
        "full_name": name,
        "cohort_year": 2015,
        "graduation_year": 2019,
        "major": "Pendidikan Jasmani",
        "whatsapp": "0812 0000 0001",
        "domicile": "Bandung",
        "occupation": "Guru olahraga",
        "show_details": true,
        "website": ""
    })
}

#[sqlx::test(migrations = "../migrations")]
async fn kiriman_menunggu_lalu_diterima(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;

    let res = submit(&app, sample("Alumni Contoh")).await;
    assert_eq!(res.status, StatusCode::ACCEPTED, "{}", res.body);
    assert_eq!(res.body, json!({ "status": "menunggu" }));
    let mut private = sample("Alumni Tertutup");
    private["show_details"] = json!(false);
    submit(&app, private).await;

    // Belum tampil di situs dan tidak muncul di daftar terdaftar.
    assert_eq!(app.get("/api/alumni", None).await.body["alumni"], json!([]));
    let res = app.get("/api/admin/alumni", Some(&pao)).await;
    assert_eq!(res.body["total"], 0);
    assert_eq!(res.body["pending"], 2);

    let res = app
        .get("/api/admin/alumni?status=menunggu", Some(&pao))
        .await;
    assert_eq!(res.body["total"], 2);
    let first = &res.body["data"][0];
    assert_eq!(first["full_name"], "Alumni Contoh", "terlama dulu");
    assert_eq!(first["whatsapp"], "6281200000001");
    assert_eq!(first["self_submitted"], true);
    assert_eq!(first["status"], "menunggu");
    assert_eq!(first["matches"], json!([]));
    let ids: Vec<i64> = res.body["data"]
        .as_array()
        .unwrap()
        .iter()
        .map(|a| a["id"].as_i64().unwrap())
        .collect();

    // Terima keduanya; menolak lewat PATCH tidak bisa.
    for id in &ids {
        let res = app
            .json(
                Method::PATCH,
                &format!("/api/admin/alumni/{id}"),
                json!({ "status": "disetujui" }),
                &pao,
            )
            .await;
        assert_eq!(res.status, StatusCode::OK, "{}", res.body);
        assert_eq!(res.body["status"], "disetujui");
    }
    let res = app
        .json(
            Method::PATCH,
            &format!("/api/admin/alumni/{}", ids[0]),
            json!({ "status": "ditolak" }),
            &pao,
        )
        .await;
    assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY);

    // Publik: kota dan pekerjaan hanya untuk yang mengizinkan; WhatsApp tidak pernah.
    let res = app.get("/api/alumni", None).await;
    let list = res.body["alumni"].as_array().unwrap();
    assert_eq!(list.len(), 2);
    let open = list
        .iter()
        .find(|a| a["full_name"] == "Alumni Contoh")
        .unwrap();
    assert_eq!(open["domicile"], "Bandung");
    assert_eq!(open["occupation"], "Guru olahraga");
    let closed = list
        .iter()
        .find(|a| a["full_name"] == "Alumni Tertutup")
        .unwrap();
    let keys: Vec<&String> = closed.as_object().unwrap().keys().collect();
    assert_eq!(keys, ["cohort_year", "full_name"]);
    assert!(!res.body.to_string().contains("62812"));

    // Ekspor Excel.
    let res = app.get("/api/admin/alumni/export", Some(&pao)).await;
    assert_eq!(res.status, StatusCode::OK);
    assert!(res.content_type.unwrap().contains("spreadsheetml"));
    assert_eq!(res.cache_control.as_deref(), Some("no-store"));
    assert!(res.bytes.starts_with(b"PK"));

    // Role lain dan belum login.
    let komper = login_as(&app, &db, "komper@contoh.id", AdminRole::Komper).await;
    assert_eq!(
        app.get("/api/admin/alumni/export", Some(&komper))
            .await
            .status,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        app.get("/api/admin/alumni/export", None).await.status,
        StatusCode::UNAUTHORIZED
    );
}

#[sqlx::test(migrations = "../migrations")]
async fn gabung_ke_data_lama_dan_tolak(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;

    // Data lama dari pengurus: tanpa WhatsApp dan kota, dengan NIM.
    let res = app
        .json(
            Method::POST,
            "/api/admin/alumni",
            json!({ "full_name": "Alumni Lama", "cohort_year": 2012, "nim": "1112233445" }),
            &pao,
        )
        .await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    assert_eq!(res.body["status"], "disetujui");
    let old = res.body["id"].as_i64().unwrap();

    let mut body = sample("alumni lama");
    body["cohort_year"] = json!(null);
    body["graduation_year"] = json!(2016);
    assert_eq!(
        submit(&app, body.clone()).await.status,
        StatusCode::UNPROCESSABLE_ENTITY,
        "angkatan wajib"
    );
    body["cohort_year"] = json!(2012);
    submit(&app, body).await;
    let res = app
        .get("/api/admin/alumni?status=menunggu", Some(&pao))
        .await;
    let pending = &res.body["data"][0];
    assert_eq!(
        pending["matches"],
        json!([{ "id": old, "full_name": "Alumni Lama", "cohort_year": 2012 }])
    );
    let pending_id = pending["id"].as_i64().unwrap();

    // Gabung: isian baru masuk, nama dan NIM lama tetap, kiriman hilang.
    let merge = format!("/api/admin/alumni/{pending_id}/merge");
    let res = app
        .json(Method::POST, &merge, json!({ "into_id": old }), &pao)
        .await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    assert_eq!(res.body["full_name"], "Alumni Lama");
    assert_eq!(res.body["nim"], "1112233445");
    assert_eq!(res.body["whatsapp"], "6281200000001");
    assert_eq!(res.body["domicile"], "Bandung");
    assert_eq!(res.body["graduation_year"], 2016);
    assert_eq!(res.body["show_details"], true);
    assert_eq!(
        app.json(Method::POST, &merge, json!({ "into_id": old }), &pao)
            .await
            .status,
        StatusCode::NOT_FOUND
    );
    let res = app.get("/api/admin/alumni", Some(&pao)).await;
    assert_eq!(res.body["total"], 1);
    assert_eq!(res.body["pending"], 0);

    // Gabung ke sesama kiriman ditolak.
    submit(&app, sample("Kiriman Satu")).await;
    let res = app
        .get("/api/admin/alumni?status=menunggu", Some(&pao))
        .await;
    let one = res.body["data"][0]["id"].as_i64().unwrap();
    assert_eq!(
        app.json(
            Method::POST,
            &format!("/api/admin/alumni/{old}/merge"),
            json!({ "into_id": one }),
            &pao
        )
        .await
        .status,
        StatusCode::UNPROCESSABLE_ENTITY
    );

    // Tolak = hapus permanen.
    let res = app
        .request(
            Method::DELETE,
            &format!("/api/admin/alumni/{one}"),
            None,
            Some(ORIGIN),
            Some(&pao),
        )
        .await;
    assert_eq!(res.status, StatusCode::NO_CONTENT);
    let rows: i64 =
        sqlx::query_scalar("SELECT count(*) FROM alumni WHERE full_name = 'Kiriman Satu'")
            .fetch_one(&db)
            .await
            .unwrap();
    assert_eq!(rows, 0);
}

#[sqlx::test(migrations = "../migrations")]
async fn kiriman_dicek_dan_dibatasi(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let mut no_wa = sample("Alumni Contoh");
    no_wa["whatsapp"] = json!("");
    assert_eq!(
        submit(&app, no_wa).await.status,
        StatusCode::UNPROCESSABLE_ENTITY
    );
    let mut short = sample("Alumni Contoh");
    short["domicile"] = json!("X");
    assert_eq!(
        submit(&app, short).await.status,
        StatusCode::UNPROCESSABLE_ENTITY
    );
    let mut bot = sample("Bot Contoh");
    bot["website"] = json!("https://spam.contoh");
    assert_eq!(submit(&app, bot).await.status, StatusCode::ACCEPTED);
    assert_eq!(
        submit(&app, sample("Alumni Contoh")).await.status,
        StatusCode::TOO_MANY_REQUESTS
    );
    let rows: i64 = sqlx::query_scalar("SELECT count(*) FROM alumni")
        .fetch_one(&db)
        .await
        .unwrap();
    assert_eq!(rows, 0);
}
