//! Fun game dengan database sungguhan. Semua data di sini data contoh.

mod common;

use axum::http::{Method, StatusCode};
use common::{ORIGIN, TestApp, login_as, state_with};
use fabbis_backend::repositories::admin_users::AdminRole;
use serde_json::{Value, json};
use sqlx::PgPool;
use time::{Duration, OffsetDateTime, format_description::well_known::Rfc3339};

fn at(days: i64) -> String {
    (OffsetDateTime::now_utc() + Duration::days(days))
        .format(&Rfc3339)
        .unwrap()
}

async fn join(app: &TestApp, id: i64, name: &str, wa: &str) -> common::TestResponse {
    app.post_json(
        &format!("/api/fun-games/{id}/participants"),
        &json!({ "full_name": name, "whatsapp": wa }).to_string(),
        Some(ORIGIN),
        None,
    )
    .await
}

async fn game(app: &TestApp, cookie: &str, body: Value) -> i64 {
    let res = app
        .json(Method::POST, "/api/admin/fun-games", body, cookie)
        .await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    res.body["id"].as_i64().unwrap()
}

#[sqlx::test(migrations = "../migrations")]
async fn daftar_dapat_tautan_dan_kuota(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let pb = login_as(&app, &db, "pb@contoh.id", AdminRole::Pembinaan).await;
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;

    let id = game(
        &app,
        &pb,
        json!({ "title": " Fun  Game Contoh ", "scheduled_at": at(7), "location": "GOR Contoh", "quota": 2 }),
    )
    .await;

    // Tanpa tautan grup: tetap terdaftar, tautan null.
    let res = join(&app, id, "Peserta Satu", "0812 0000 0001").await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    assert_eq!(
        res.body,
        json!({ "group_url": null, "already_registered": false })
    );

    let res = app
        .json(
            Method::PUT,
            "/api/admin/fun-game-link",
            json!({ "group_url": "https://contoh.id/grup" }),
            &pb,
        )
        .await;
    assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY);
    let res = app
        .json(
            Method::PUT,
            "/api/admin/fun-game-link",
            json!({ "group_url": "https://chat.whatsapp.com/AbCdEf1234567890" }),
            &pb,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);

    let link = "https://chat.whatsapp.com/AbCdEf1234567890";
    let res = join(&app, id, "Peserta Dua", "081200000002").await;
    assert_eq!(res.body["group_url"], link);
    // Kuota penuh untuk nomor baru, tetapi nomor lama tetap dapat tautan.
    let res = join(&app, id, "Peserta Tiga", "081200000003").await;
    assert_eq!(res.status, StatusCode::CONFLICT);
    assert_eq!(res.body["error"]["code"], "fun_game_full");
    let res = join(&app, id, "Peserta Satu", "+62 812 0000 0001").await;
    assert_eq!(res.status, StatusCode::CREATED);
    assert_eq!(
        res.body,
        json!({ "group_url": link, "already_registered": true })
    );

    // Publik: hanya jumlah, tanpa data peserta.
    let res = app.get("/api/fun-games", None).await;
    let item = &res.body["data"][0];
    assert_eq!(item["title"], "Fun Game Contoh");
    assert_eq!(item["participant_count"], 2);
    assert_eq!(item["can_register"], false);
    assert!(!res.body.to_string().contains("62812"));

    // Admin melihat peserta, menghapus satu, lalu kuota terbuka lagi.
    let path = format!("/api/admin/fun-games/{id}/participants");
    let res = app.get(&path, Some(&pb)).await;
    assert_eq!(res.body["data"][0]["whatsapp"], "6281200000001");
    let pid = res.body["data"][0]["id"].as_i64().unwrap();
    let del = app
        .request(
            Method::DELETE,
            &format!("{path}/{pid}"),
            None,
            Some(ORIGIN),
            Some(&pb),
        )
        .await;
    assert_eq!(del.status, StatusCode::NO_CONTENT);
    let res = app.get("/api/fun-games", None).await;
    assert_eq!(res.body["data"][0]["can_register"], true);

    // Tutup pendaftaran.
    let res = app
        .json(
            Method::PATCH,
            &format!("/api/admin/fun-games/{id}"),
            json!({ "is_open": false, "quota": null }),
            &pb,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    assert_eq!(res.body["quota"], Value::Null);
    let res = join(&app, id, "Peserta Empat", "081200000004").await;
    assert_eq!(res.body["error"]["code"], "fun_game_closed");

    // Role lain dan yang belum login ditolak.
    assert_eq!(
        app.get("/api/admin/fun-games", Some(&pao)).await.status,
        StatusCode::FORBIDDEN
    );
    assert_eq!(app.get(&path, None).await.status, StatusCode::UNAUTHORIZED);

    // Hapus acara beserta pesertanya.
    let res = app
        .request(
            Method::DELETE,
            &format!("/api/admin/fun-games/{id}"),
            None,
            Some(ORIGIN),
            Some(&pb),
        )
        .await;
    assert_eq!(res.status, StatusCode::NO_CONTENT);
    let left: i64 = sqlx::query_scalar("SELECT count(*) FROM fun_game_participants")
        .fetch_one(&db)
        .await
        .unwrap();
    assert_eq!(left, 0);
}

#[sqlx::test(migrations = "../migrations")]
async fn acara_lewat_dan_isian_dicek(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let ki = login_as(&app, &db, "ki@contoh.id", AdminRole::Kominfo).await;

    for body in [
        json!({ "title": "Lewat", "scheduled_at": at(-1), "location": "GOR Contoh" }),
        json!({ "title": "A", "scheduled_at": at(1), "location": "GOR Contoh" }),
        json!({ "title": "Kuota", "scheduled_at": at(1), "location": "GOR Contoh", "quota": 0 }),
    ] {
        let res = app
            .json(Method::POST, "/api/admin/fun-games", body, &ki)
            .await;
        assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY);
    }

    // Acara yang dipindah ke waktu lampau hilang dari publik dan menolak pendaftar.
    let id = game(
        &app,
        &ki,
        json!({ "title": "Fun Game Contoh", "scheduled_at": at(3), "location": "GOR Contoh" }),
    )
    .await;
    app.json(
        Method::PATCH,
        &format!("/api/admin/fun-games/{id}"),
        json!({ "scheduled_at": at(-2) }),
        &ki,
    )
    .await;
    assert_eq!(
        app.get("/api/fun-games", None).await.body,
        json!({ "data": [] })
    );
    let res = join(&app, id, "Peserta", "081200000001").await;
    assert_eq!(res.body["error"]["code"], "fun_game_closed");
    assert_eq!(
        join(&app, 999_999, "Peserta", "081200000001").await.status,
        StatusCode::NOT_FOUND
    );
    assert_eq!(
        join(&app, id, "P", "081200000001").await.status,
        StatusCode::UNPROCESSABLE_ENTITY
    );

    // Jebakan bot: tidak disimpan, tanpa tautan. Kiriman ke-6 dari IP yang sama ditolak.
    let res = app
        .post_json(
            &format!("/api/fun-games/{id}/participants"),
            &json!({ "full_name": "Bot", "whatsapp": "081200000009", "website": "x" }).to_string(),
            Some(ORIGIN),
            None,
        )
        .await;
    assert_eq!(res.status, StatusCode::CREATED);
    assert_eq!(res.body["group_url"], Value::Null);
    assert_eq!(
        join(&app, id, "Peserta", "081200000001").await.status,
        StatusCode::CONFLICT
    );
    assert_eq!(
        join(&app, id, "Peserta", "081200000001").await.status,
        StatusCode::TOO_MANY_REQUESTS
    );
}
