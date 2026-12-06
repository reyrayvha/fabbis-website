//! Ulang tahun anggota dengan database sungguhan. Semua data di sini data contoh.

mod common;

use axum::http::{Method, StatusCode};
use common::{TestApp, login_as, state_with};
use fabbis_backend::repositories::admin_users::AdminRole;
use serde_json::{Value, json};
use sqlx::PgPool;
use time::{Duration, OffsetDateTime, UtcOffset, format_description::well_known::Rfc3339};

fn today_wib() -> time::Date {
    OffsetDateTime::now_utc()
        .to_offset(UtcOffset::from_hms(7, 0, 0).unwrap())
        .date()
}

fn at(offset: Duration) -> String {
    (OffsetDateTime::now_utc() + offset)
        .format(&Rfc3339)
        .unwrap()
}

async fn member(app: &TestApp, cookie: &str, body: Value) -> common::TestResponse {
    app.json(Method::POST, "/api/admin/members", body, cookie)
        .await
}

#[sqlx::test(migrations = "../migrations")]
async fn isian_ulang_tahun_anggota(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let ki = login_as(&app, &db, "ki@contoh.id", AdminRole::Kominfo).await;

    // Tanggal yang tidak ada, atau terisi sebelah, ditolak.
    for (d, m) in [
        (json!(30), json!(2)),
        (json!(31), json!(4)),
        (json!(5), Value::Null),
    ] {
        let res = member(
            &app,
            &ki,
            json!({ "full_name": "Ani Contoh", "major": "Jurusan Contoh", "birth_day": d, "birth_month": m }),
        )
        .await;
        assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY, "{d}/{m}");
    }

    let res = member(
        &app,
        &ki,
        json!({ "full_name": "Ani Contoh", "major": "Jurusan Contoh", "birth_day": 29, "birth_month": 2 }),
    )
    .await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    assert_eq!(res.body["birth_day"], 29);
    assert_eq!(res.body["birth_month"], 2);
    let id = res.body["id"].as_i64().unwrap();
    let path = format!("/api/admin/members/{id}");

    // Mengubah field lain tidak menghapus ulang tahun; null berdua mengosongkan.
    let res = app
        .json(
            Method::PATCH,
            &path,
            json!({ "major": "Jurusan Lain" }),
            &ki,
        )
        .await;
    assert_eq!(res.body["birth_day"], 29);
    let res = app
        .json(
            Method::PATCH,
            &path,
            json!({ "birth_day": null, "birth_month": null }),
            &ki,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    assert_eq!(res.body["birth_day"], Value::Null);
    assert_eq!(res.body["birth_month"], Value::Null);
}

#[sqlx::test(migrations = "../migrations")]
async fn pendaftar_mengisi_lalu_tersalin(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;
    let res = app
        .json(
            Method::POST,
            "/api/admin/periods",
            json!({ "name": "2027", "registration_opens_at": at(Duration::days(-1)),
                    "registration_closes_at": at(Duration::days(1)) }),
            &pao,
        )
        .await;
    let period = res.body["id"].as_i64().unwrap();
    app.json(
        Method::PATCH,
        &format!("/api/admin/periods/{period}"),
        json!({ "is_active": true }),
        &pao,
    )
    .await;

    let form = |nim: &str, d: Value, m: Value| {
        json!({ "nim": nim, "full_name": "Peserta Contoh", "major": "Jurusan Contoh",
                "cohort_year": 2026, "whatsapp": "0800-0000-0001", "agree": true,
                "birth_day": d, "birth_month": m })
        .to_string()
    };
    let res = app
        .post_json(
            "/api/registrations",
            &form("0000000001", json!(31), json!(11)),
            None,
            None,
        )
        .await;
    assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY);
    // Boleh kosong.
    let res = app
        .post_json(
            "/api/registrations",
            &form("0000000002", Value::Null, Value::Null),
            None,
            None,
        )
        .await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    let res = app
        .post_json(
            "/api/registrations",
            &form("0000000001", json!(17), json!(8)),
            None,
            None,
        )
        .await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);

    let list = app
        .get(
            &format!("/api/admin/registrations?period_id={period}&q=0000000001"),
            Some(&pao),
        )
        .await;
    let item = &list.body["data"][0];
    assert_eq!(
        (item["birth_day"].clone(), item["birth_month"].clone()),
        (json!(17), json!(8))
    );
    let id = item["id"].as_i64().unwrap();
    app.json(
        Method::PATCH,
        &format!("/api/admin/registrations/{id}"),
        json!({ "status": "hadir_te" }),
        &pao,
    )
    .await;
    let res = app
        .json(
            Method::POST,
            &format!("/api/admin/registrations/{id}/accept"),
            json!({}),
            &pao,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    let member_id = res.body["member_id"].as_i64().unwrap();
    let m = app.get("/api/admin/members?q=0000000001", Some(&pao)).await;
    assert_eq!(m.body["data"][0]["id"], member_id);
    assert_eq!(m.body["data"][0]["birth_day"], 17);
    assert_eq!(m.body["data"][0]["birth_month"], 8);
}

#[sqlx::test(migrations = "../migrations")]
async fn daftar_admin_dan_ucapan_hari_ini(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let ki = login_as(&app, &db, "ki@contoh.id", AdminRole::Kominfo).await;
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;
    let today = today_wib();
    let (d, m) = (today.day(), u8::from(today.month()));
    let tomorrow = today + Duration::days(1);

    let mut ids = vec![];
    for (name, bd, bm) in [
        ("Atlet Ultah", json!(d), json!(m)),
        ("Bukan Tim Ultah", json!(d), json!(m)),
        (
            "Atlet Besok",
            json!(tomorrow.day()),
            json!(u8::from(tomorrow.month())),
        ),
        ("Belum Isi", Value::Null, Value::Null),
    ] {
        let res = member(
            &app,
            &ki,
            json!({ "full_name": name, "major": "Jurusan Contoh", "birth_day": bd, "birth_month": bm }),
        )
        .await;
        assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
        ids.push(res.body["id"].as_i64().unwrap());
    }
    // Periode aktif; "Atlet Ultah" dan "Atlet Besok" jadi atlet.
    let res = app
        .json(
            Method::POST,
            "/api/admin/periods",
            json!({ "name": "2027" }),
            &ki,
        )
        .await;
    let period = res.body["id"].as_i64().unwrap();
    app.json(
        Method::PATCH,
        &format!("/api/admin/periods/{period}"),
        json!({ "is_active": true }),
        &ki,
    )
    .await;
    for id in [ids[0], ids[2]] {
        let res = app
            .json(
                Method::PUT,
                &format!("/api/admin/athletes/{period}/{id}"),
                json!({ "position": "PG" }),
                &ki,
            )
            .await;
        assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    }

    // Publik: hanya orang di Tim yang berulang tahun hari ini, tanpa tanggal.
    let res = app.get("/api/birthdays/today", None).await;
    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(
        res.body,
        json!({ "data": [{ "full_name": "Atlet Ultah", "photo_url": null }] })
    );

    // Admin: urut bulan-tanggal, tanda di Tim, dan yang belum mengisi.
    let res = app.get("/api/admin/birthdays", Some(&ki)).await;
    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(
        res.body["today"],
        format!("{:04}-{:02}-{:02}", today.year(), m, d)
    );
    let data = res.body["data"].as_array().unwrap();
    assert_eq!(data.len(), 3);
    let ultah = data
        .iter()
        .find(|p| p["full_name"] == "Atlet Ultah")
        .unwrap();
    assert_eq!(ultah["in_team"], true);
    let bukan = data
        .iter()
        .find(|p| p["full_name"] == "Bukan Tim Ultah")
        .unwrap();
    assert_eq!(bukan["in_team"], false);
    assert_eq!(
        res.body["missing"],
        json!([{ "id": ids[3], "full_name": "Belum Isi" }])
    );

    // Role lain tidak boleh.
    let res = app.get("/api/admin/birthdays", Some(&pao)).await;
    assert_eq!(res.status, StatusCode::FORBIDDEN);
    let res = app.get("/api/admin/birthdays", None).await;
    assert_eq!(res.status, StatusCode::UNAUTHORIZED);
}
