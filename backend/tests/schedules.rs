//! Jadwal latihan dengan database sungguhan.

mod common;

use axum::http::{Method, StatusCode};
use common::{ORIGIN, TestApp, login_as, state_with};
use fabbis_backend::repositories::admin_users::AdminRole;
use serde_json::{Value, json};
use sqlx::PgPool;

async fn create(app: &TestApp, cookie: &str, body: Value) -> common::TestResponse {
    app.json(Method::POST, "/api/admin/schedules", body, cookie)
        .await
}

#[sqlx::test(migrations = "../migrations")]
async fn buat_ubah_hapus_dan_urutan_publik(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let ki = login_as(&app, &db, "ki@contoh.id", AdminRole::Kominfo).await;

    let res = create(
        &app,
        &ki,
        json!({ "day_of_week": 3, "starts_at": "16:00", "ends_at": "18:00",
                "location": "  GOR  Contoh ", "note": "Tim inti" }),
    )
    .await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    assert_eq!(res.body["location"], "GOR Contoh");
    assert_eq!(res.body["starts_at"], "16:00");
    assert_eq!(res.body["is_active"], true);
    let rabu = res.body["id"].as_i64().unwrap();

    let res = create(
        &app,
        &ki,
        json!({ "day_of_week": 1, "starts_at": "7:30", "ends_at": "09:00",
                "location": "Lapangan Contoh", "note": "" }),
    )
    .await;
    assert_eq!(res.body["note"], Value::Null);
    assert_eq!(res.body["starts_at"], "07:30");
    let senin = res.body["id"].as_i64().unwrap();

    let res = app.get("/api/schedules", None).await;
    assert_eq!(res.status, StatusCode::OK);
    let ids: Vec<i64> = res
        .body
        .as_array()
        .unwrap()
        .iter()
        .map(|s| s["id"].as_i64().unwrap())
        .collect();
    assert_eq!(ids, vec![senin, rabu], "urut hari");
    assert!(res.body[0].get("is_active").is_none());

    // Nonaktif: hilang dari publik, tetap ada di admin.
    let path = format!("/api/admin/schedules/{senin}");
    let res = app
        .json(
            Method::PATCH,
            &path,
            json!({ "is_active": false, "note": null }),
            &ki,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(res.body["is_active"], false);
    assert_eq!(res.body["starts_at"], "07:30", "field lain tidak berubah");
    assert_eq!(
        app.get("/api/schedules", None)
            .await
            .body
            .as_array()
            .unwrap()
            .len(),
        1
    );
    assert_eq!(
        app.get("/api/admin/schedules", Some(&ki))
            .await
            .body
            .as_array()
            .unwrap()
            .len(),
        2
    );

    let res = app
        .request(Method::DELETE, &path, None, Some(ORIGIN), Some(&ki))
        .await;
    assert_eq!(res.status, StatusCode::NO_CONTENT);
    let res = app
        .request(Method::DELETE, &path, None, Some(ORIGIN), Some(&ki))
        .await;
    assert_eq!(res.status, StatusCode::NOT_FOUND);
}

#[sqlx::test(migrations = "../migrations")]
async fn isian_salah_dan_hak_akses(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let sa = login_as(&app, &db, "sa@contoh.id", AdminRole::SuperAdmin).await;
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;

    let base =
        json!({ "day_of_week": 2, "starts_at": "16:00", "ends_at": "18:00", "location": "GOR" });
    for (field, value) in [
        ("day_of_week", json!(8)),
        ("starts_at", json!("25:00")),
        ("ends_at", json!("15:00")),
        ("location", json!("")),
        ("note", json!("x".repeat(61))),
    ] {
        let mut body = base.clone();
        body[field] = value;
        let res = create(&app, &sa, body).await;
        assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY, "{field}");
    }

    let id = create(&app, &sa, base.clone()).await.body["id"]
        .as_i64()
        .unwrap();
    // PATCH dicek terhadap nilai lama: jam selesai sebelum jam mulai yang tersimpan.
    let res = app
        .json(
            Method::PATCH,
            &format!("/api/admin/schedules/{id}"),
            json!({ "ends_at": "10:00" }),
            &sa,
        )
        .await;
    assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY);

    assert_eq!(
        create(&app, &pao, base.clone()).await.status,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        app.get("/api/admin/schedules", Some(&pao)).await.status,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        app.get("/api/admin/schedules", None).await.status,
        StatusCode::UNAUTHORIZED
    );
}
