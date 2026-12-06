//! Permintaan wasit dengan database sungguhan. Semua data di sini data contoh.

mod common;

use axum::http::{Method, StatusCode};
use common::{ORIGIN, TestApp, login_as, state_with};
use fabbis_backend::repositories::admin_users::AdminRole;
use serde_json::{Value, json};
use sqlx::PgPool;
use time::{Duration, OffsetDateTime, UtcOffset};

/// Tanggal `days` hari dari hari ini (WIB), format `YYYY-MM-DD`.
fn day(days: i64) -> String {
    let wib = UtcOffset::from_hms(7, 0, 0).unwrap();
    let d = OffsetDateTime::now_utc().to_offset(wib).date() + Duration::days(days);
    format!("{:04}-{:02}-{:02}", d.year(), u8::from(d.month()), d.day())
}

fn request(matches: i64, refs: i64) -> Value {
    json!({
        "requester_name": " Pemohon  Contoh ",
        "organization": "Himpunan Contoh",
        "whatsapp": "0812 0000 0000",
        "event_name": "Turnamen Contoh",
        "event_date": day(10),
        "location": "GOR Contoh",
        "match_count": matches,
        "referees_per_match": refs,
        "notes": "Mulai 08.00"
    })
}

async fn send(app: &TestApp, body: Value) -> common::TestResponse {
    app.post_json(
        "/api/referee-requests",
        &body.to_string(),
        Some(ORIGIN),
        None,
    )
    .await
}

#[sqlx::test(migrations = "../migrations")]
async fn ajukan_lalu_periksa(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let pb = login_as(&app, &db, "pb@contoh.id", AdminRole::Pembinaan).await;
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;

    assert_eq!(
        app.get("/api/referee-fee", None).await.body,
        json!({ "fee_per_referee": 35000 })
    );

    let res = send(&app, request(4, 2)).await;
    assert_eq!(res.status, StatusCode::ACCEPTED, "{}", res.body);
    assert_eq!(
        res.body,
        json!({ "status": "menunggu", "fee_per_referee": 35000, "total_fee": 280000 })
    );

    // Pembinaan mengubah tarif; permintaan lama tetap memakai tarif lama.
    let res = app
        .json(
            Method::PUT,
            "/api/admin/referee-fee",
            json!({ "fee_per_referee": 40000 }),
            &pb,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    let res = app
        .json(
            Method::PUT,
            "/api/admin/referee-fee",
            json!({ "fee_per_referee": 500 }),
            &pb,
        )
        .await;
    assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY);
    let res = send(&app, request(1, 1)).await;
    assert_eq!(res.body["total_fee"], 40000);

    // Pengaturan situs lain tidak menghapus tarif.
    assert_eq!(
        app.get("/api/settings", None).await.body["referee_fee"],
        Value::Null
    );

    let res = app.get("/api/admin/referee-requests", Some(&pb)).await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    assert_eq!(res.body["total"], 2);
    assert_eq!(
        res.body["counts"],
        json!({ "menunggu": 2, "disetujui": 0, "ditolak": 0 })
    );
    let old = &res.body["data"][1];
    assert_eq!(old["requester_name"], "Pemohon Contoh");
    assert_eq!(old["whatsapp"], "6281200000000");
    assert_eq!(old["event_date"], day(10));
    assert_eq!(old["fee_per_referee"], 35000);
    assert_eq!(old["total_fee"], 280000);
    assert_eq!(old["notes"], "Mulai 08.00");
    let old_id = old["id"].as_i64().unwrap();

    let path = format!("/api/admin/referee-requests/{old_id}");
    let res = app
        .json(Method::PATCH, &path, json!({ "status": "disetujui" }), &pb)
        .await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    assert_eq!(res.body["status"], "disetujui");
    assert!(res.body["reviewed_at"].is_string());
    let res = app
        .json(Method::PATCH, &path, json!({ "status": "menunggu" }), &pb)
        .await;
    assert_eq!(res.body["reviewed_at"], Value::Null);

    let res = app
        .get("/api/admin/referee-requests?status=menunggu", Some(&pb))
        .await;
    assert_eq!(res.body["total"], 2);

    // Role lain dan yang belum login ditolak.
    assert_eq!(
        app.get("/api/admin/referee-requests", Some(&pao))
            .await
            .status,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        app.json(
            Method::PUT,
            "/api/admin/referee-fee",
            json!({ "fee_per_referee": 1000 }),
            &pao
        )
        .await
        .status,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        app.get("/api/admin/referee-requests", None).await.status,
        StatusCode::UNAUTHORIZED
    );

    for expected in [StatusCode::NO_CONTENT, StatusCode::NOT_FOUND] {
        let res = app
            .request(Method::DELETE, &path, None, Some(ORIGIN), Some(&pb))
            .await;
        assert_eq!(res.status, expected);
    }
}

#[sqlx::test(migrations = "../migrations")]
async fn isian_dicek_dan_dibatasi(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let ki = login_as(&app, &db, "ki@contoh.id", AdminRole::Kominfo).await;

    let mut early = request(1, 1);
    early["event_date"] = json!(day(2));
    let mut long_notes = request(1, 1);
    long_notes["notes"] = json!("a".repeat(501));
    for body in [early, request(0, 1), request(1, 6), long_notes] {
        assert_eq!(
            send(&app, body).await.status,
            StatusCode::UNPROCESSABLE_ENTITY
        );
    }

    // Jebakan bot: balasan sama, tetapi tidak disimpan.
    let mut bot = request(2, 1);
    bot["website"] = json!("https://spam.contoh");
    let res = send(&app, bot).await;
    assert_eq!(res.status, StatusCode::ACCEPTED);
    assert_eq!(res.body["total_fee"], 70000);
    let res = app.get("/api/admin/referee-requests", Some(&ki)).await;
    assert_eq!(res.body["total"], 0);

    // Kiriman ke-6 dari IP yang sama ditolak.
    assert_eq!(
        send(&app, request(1, 1)).await.status,
        StatusCode::TOO_MANY_REQUESTS
    );
}
