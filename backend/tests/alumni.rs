//! Alumni dan demisioner dengan database sungguhan. Semua data di sini data contoh.

mod common;

use axum::http::{Method, StatusCode};
use common::{ORIGIN, TestApp, login_as, state_with};
use fabbis_backend::repositories::admin_users::AdminRole;
use serde_json::{Value, json};
use sqlx::PgPool;

async fn member(app: &TestApp, cookie: &str, body: Value) -> i64 {
    let res = app
        .json(Method::POST, "/api/admin/members", body, cookie)
        .await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    res.body["id"].as_i64().unwrap()
}

/// Catat anggota sebagai pengurus di satu periode lewat SQL (alur panelnya diuji di organization.rs).
async fn make_board(db: &PgPool, member_id: i64) {
    let period: i64 = sqlx::query_scalar("INSERT INTO periods (name) VALUES ('2026') RETURNING id")
        .fetch_one(db)
        .await
        .unwrap();
    sqlx::query(
        "INSERT INTO board_assignments (period_id, position_id, member_id)
         SELECT $1, min(id), $2 FROM positions",
    )
    .bind(period)
    .bind(member_id)
    .execute(db)
    .await
    .unwrap();
}

async fn patch_member(app: &TestApp, cookie: &str, id: i64, body: Value) -> common::TestResponse {
    app.json(
        Method::PATCH,
        &format!("/api/admin/members/{id}"),
        body,
        cookie,
    )
    .await
}

async fn delete(app: &TestApp, cookie: &str, path: &str) -> StatusCode {
    app.request(Method::DELETE, path, None, Some(ORIGIN), Some(cookie))
        .await
        .status
}

#[sqlx::test(migrations = "../migrations")]
async fn demisioner_hanya_mantan_pengurus(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;

    // Anggota baru selalu aktif.
    let res = app
        .json(
            Method::POST,
            "/api/admin/members",
            json!({ "full_name": "Baru", "major": "Jurusan", "status": "demisioner" }),
            &pao,
        )
        .await;
    assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY);

    let atlet = member(
        &app,
        &pao,
        json!({ "full_name": "Atlet Contoh", "major": "Jurusan", "cohort_year": 2022 }),
    )
    .await;
    let res = patch_member(&app, &pao, atlet, json!({ "status": "demisioner" })).await;
    assert_eq!(
        res.status,
        StatusCode::UNPROCESSABLE_ENTITY,
        "bukan pengurus"
    );
    let res = patch_member(&app, &pao, atlet, json!({ "status": "alumni" })).await;
    assert_eq!(
        res.status,
        StatusCode::UNPROCESSABLE_ENTITY,
        "alumni lewat tombol"
    );

    let pengurus = member(
        &app,
        &pao,
        json!({ "full_name": "Pengurus Contoh", "major": "Jurusan", "cohort_year": 2021,
                "nim": "0000000009", "whatsapp": "080000000009" }),
    )
    .await;
    make_board(&db, pengurus).await;
    let res = patch_member(&app, &pao, pengurus, json!({ "status": "demisioner" })).await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    assert_eq!(res.body["status"], "demisioner");
    assert_eq!(res.body["was_board"], true);

    // Publik: hanya nama dan angkatan.
    let res = app.get("/api/alumni", None).await;
    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(
        res.body,
        json!({
            "demisioner": [{ "full_name": "Pengurus Contoh", "cohort_year": 2021 }],
            "alumni": []
        })
    );

    // Demisioner bisa kembali aktif (misalnya salah pilih).
    let res = patch_member(&app, &pao, pengurus, json!({ "status": "aktif" })).await;
    assert_eq!(res.status, StatusCode::OK);
}

#[sqlx::test(migrations = "../migrations")]
async fn jadikan_alumni_lalu_batalkan(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;

    let id = member(
        &app,
        &pao,
        json!({ "full_name": "Pengurus Contoh", "major": "Jurusan Contoh",
                "nim": "0000000007", "whatsapp": "080000000007" }),
    )
    .await;
    make_board(&db, id).await;
    patch_member(&app, &pao, id, json!({ "status": "demisioner" })).await;

    let path = format!("/api/admin/members/{id}/alumni");
    // Tahun lulus sebelum angkatan ditolak, tanpa mengubah apa pun.
    let res = app
        .json(
            Method::POST,
            &path,
            json!({ "cohort_year": 2020, "graduation_year": 2019 }),
            &pao,
        )
        .await;
    assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY);

    let res = app
        .json(
            Method::POST,
            &path,
            json!({ "cohort_year": 2020, "graduation_year": 2024 }),
            &pao,
        )
        .await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    assert_eq!(res.body["member_id"], id);
    assert_eq!(res.body["nim"], "0000000007");
    assert_eq!(res.body["whatsapp"], "6280000000007");
    assert_eq!(res.body["major"], "Jurusan Contoh");
    assert_eq!(res.body["graduation_year"], 2024);
    let alumni_id = res.body["id"].as_i64().unwrap();

    let res = app
        .get("/api/admin/members?status=alumni", Some(&pao))
        .await;
    assert_eq!(res.body["total"], 1);
    assert_eq!(res.body["data"][0]["cohort_year"], 2020);
    assert_eq!(res.body["data"][0]["graduation_year"], 2024);

    // Sudah alumni: tidak bisa dijadikan lagi atau diubah statusnya.
    let res = app.json(Method::POST, &path, json!({}), &pao).await;
    assert_eq!(res.status, StatusCode::CONFLICT);
    assert_eq!(res.body["error"]["code"], "member_is_alumni");
    let res = patch_member(&app, &pao, id, json!({ "status": "aktif" })).await;
    assert_eq!(res.status, StatusCode::CONFLICT);
    // Isian lain tetap bisa diubah.
    let res = patch_member(&app, &pao, id, json!({ "full_name": "Pengurus Baru" })).await;
    assert_eq!(res.status, StatusCode::OK);

    let res = app.get("/api/alumni", None).await;
    assert_eq!(
        res.body["alumni"],
        json!([{ "full_name": "Pengurus Contoh", "cohort_year": 2020 }])
    );
    assert_eq!(res.body["demisioner"], json!([]));

    // Hapus alumni: anggota kembali menjadi demisioner, lalu bisa dijadikan alumni lagi.
    let alumni_path = format!("/api/admin/alumni/{alumni_id}");
    assert_eq!(
        delete(&app, &pao, &alumni_path).await,
        StatusCode::NO_CONTENT
    );
    assert_eq!(
        delete(&app, &pao, &alumni_path).await,
        StatusCode::NOT_FOUND
    );
    let res = app
        .get("/api/admin/members?status=demisioner", Some(&pao))
        .await;
    assert_eq!(res.body["total"], 1);
    let res = app.json(Method::POST, &path, json!({}), &pao).await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);

    // Anggota yang tidak pernah jadi pengurus kembali aktif.
    let biasa = member(
        &app,
        &pao,
        json!({ "full_name": "Anggota Biasa", "major": "Jurusan" }),
    )
    .await;
    let res = app
        .json(
            Method::POST,
            &format!("/api/admin/members/{biasa}/alumni"),
            json!({}),
            &pao,
        )
        .await;
    let biasa_alumni = res.body["id"].as_i64().unwrap();
    delete(&app, &pao, &format!("/api/admin/alumni/{biasa_alumni}")).await;
    let res = app.get("/api/admin/members?status=aktif", Some(&pao)).await;
    assert_eq!(res.body["data"][0]["full_name"], "Anggota Biasa");

    assert_eq!(
        app.json(
            Method::POST,
            "/api/admin/members/999999/alumni",
            json!({}),
            &pao
        )
        .await
        .status,
        StatusCode::NOT_FOUND
    );
}

#[sqlx::test(migrations = "../migrations")]
async fn alumni_lama_dan_hak_akses(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let ki = login_as(&app, &db, "ki@contoh.id", AdminRole::Kominfo).await;
    let man = login_as(&app, &db, "man@contoh.id", AdminRole::Manajerial).await;
    let komper = login_as(&app, &db, "komper@contoh.id", AdminRole::Komper).await;

    // Hanya nama yang wajib.
    let res = app
        .json(
            Method::POST,
            "/api/admin/alumni",
            json!({ "full_name": " Alumni  Lama " }),
            &ki,
        )
        .await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    assert_eq!(res.body["full_name"], "Alumni Lama");
    assert_eq!(res.body["member_id"], Value::Null);
    let lama = res.body["id"].as_i64().unwrap();

    let res = app
        .json(
            Method::POST,
            "/api/admin/alumni",
            json!({ "full_name": "Alumni Baru", "cohort_year": 2018, "major": "Jurusan",
                    "graduation_year": 2022, "nim": "0000000005", "whatsapp": "080000000005" }),
            &ki,
        )
        .await;
    assert_eq!(res.status, StatusCode::CREATED);

    for (field, value) in [
        ("full_name", json!("A")),
        ("major", json!("X")),
        ("cohort_year", json!(1970)),
        ("nim", json!("12ab")),
        ("whatsapp", json!("021 555")),
    ] {
        let mut body = json!({ "full_name": "Alumni Contoh" });
        body[field] = value;
        let res = app.json(Method::POST, "/api/admin/alumni", body, &ki).await;
        assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY, "{field}");
    }

    // NIM unik di antara alumni.
    let path = format!("/api/admin/alumni/{lama}");
    let res = app
        .json(Method::PATCH, &path, json!({ "nim": "0000000005" }), &ki)
        .await;
    assert_eq!(res.status, StatusCode::CONFLICT);
    assert_eq!(res.body["error"]["code"], "nim_taken");
    let res = app
        .json(
            Method::PATCH,
            &path,
            json!({ "cohort_year": 2010, "major": "Jurusan Lama" }),
            &ki,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK);
    let res = app
        .json(Method::PATCH, &path, json!({ "major": null }), &ki)
        .await;
    assert_eq!(res.body["major"], Value::Null);
    assert_eq!(res.body["cohort_year"], 2010);

    // Daftar: angkatan terbaru dulu; cari dan saring.
    let res = app.get("/api/admin/alumni", Some(&ki)).await;
    assert_eq!(res.body["total"], 2);
    assert_eq!(res.body["data"][0]["full_name"], "Alumni Baru");
    let res = app.get("/api/admin/alumni?q=lama", Some(&ki)).await;
    assert_eq!(res.body["total"], 1);
    let res = app
        .get("/api/admin/alumni?cohort_year=2018", Some(&ki))
        .await;
    assert_eq!(res.body["total"], 1);

    // Publik tanpa data privat.
    let res = app.get("/api/alumni", None).await;
    let first = res.body["alumni"][0].as_object().unwrap();
    assert_eq!(first.len(), 2, "hanya nama dan angkatan");

    // Hapus lalu NIM yang sama bisa dipakai lagi.
    let baru = app.get("/api/admin/alumni?q=baru", Some(&ki)).await.body["data"][0]["id"]
        .as_i64()
        .unwrap();
    assert_eq!(
        delete(&app, &ki, &format!("/api/admin/alumni/{baru}")).await,
        StatusCode::NO_CONTENT
    );
    let res = app
        .json(Method::PATCH, &path, json!({ "nim": "0000000005" }), &ki)
        .await;
    assert_eq!(res.status, StatusCode::OK);

    // Hak akses.
    for cookie in [&man, &komper] {
        assert_eq!(
            app.get("/api/admin/alumni", Some(cookie)).await.status,
            StatusCode::FORBIDDEN
        );
    }
    assert_eq!(
        app.get("/api/admin/alumni", None).await.status,
        StatusCode::UNAUTHORIZED
    );
}
