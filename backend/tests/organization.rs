//! Unit, jabatan, dan susunan pengurus dengan database sungguhan. Semua data di sini data contoh.

mod common;

use axum::http::{Method, StatusCode};
use common::{ORIGIN, TestApp, login_as, state_with};
use fabbis_backend::repositories::admin_users::AdminRole;
use serde_json::{Value, json};
use sqlx::PgPool;

async fn delete(app: &TestApp, cookie: &str, path: &str) -> common::TestResponse {
    app.request(Method::DELETE, path, None, Some(ORIGIN), Some(cookie))
        .await
}

/// Id jabatan bernama `name` di unit `code`, dari `GET /admin/units`.
fn position_id(units: &Value, code: &str, name: &str) -> i64 {
    let unit = units
        .as_array()
        .unwrap()
        .iter()
        .find(|u| u["code"] == code)
        .unwrap();
    unit["positions"]
        .as_array()
        .unwrap()
        .iter()
        .find(|p| p["name"] == name)
        .unwrap()["id"]
        .as_i64()
        .unwrap()
}

async fn member(app: &TestApp, cookie: &str, name: &str) -> i64 {
    let res = app
        .json(
            Method::POST,
            "/api/admin/members",
            json!({ "full_name": name, "major": "Jurusan Contoh" }),
            cookie,
        )
        .await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    res.body["id"].as_i64().unwrap()
}

#[sqlx::test(migrations = "../migrations")]
async fn migrasi_unit_dan_jabatan_awal(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let res = app.get("/api/organization", None).await;
    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(res.body["period"], Value::Null);
    let codes: Vec<&str> = res.body["units"]
        .as_array()
        .unwrap()
        .iter()
        .map(|u| u["code"].as_str().unwrap())
        .collect();
    assert_eq!(
        codes,
        [
            "ex-officio",
            "pao",
            "komper",
            "kominfo",
            "manajerial",
            "stikmas",
            "mikatif",
            "pembinaan"
        ]
    );
    assert_eq!(res.body["units"][1]["short_name"], "PAO");
    assert_eq!(
        res.body["units"][1]["name"],
        "Pengembangan Aparatur dan Organisasi"
    );
    assert!(
        !res.body["units"][1]["main_duty"]
            .as_str()
            .unwrap()
            .is_empty()
    );

    let ki = login_as(&app, &db, "ki@contoh.id", AdminRole::Kominfo).await;
    let units = app.get("/api/admin/units", Some(&ki)).await.body;
    let names = |code: &str| -> Vec<String> {
        units
            .as_array()
            .unwrap()
            .iter()
            .find(|u| u["code"] == code)
            .unwrap()["positions"]
            .as_array()
            .unwrap()
            .iter()
            .map(|p| p["name"].as_str().unwrap().to_owned())
            .collect()
    };
    assert_eq!(
        names("ex-officio"),
        ["Ketua Umum", "Sekretaris Umum", "Bendahara Umum"]
    );
    assert_eq!(
        names("pao"),
        [
            "Kepala bidang",
            "Sekretaris bidang",
            "Staff ahli",
            "Anggota"
        ]
    );
    let pao = units
        .as_array()
        .unwrap()
        .iter()
        .find(|u| u["code"] == "pao")
        .unwrap();
    let max: Vec<&Value> = pao["positions"]
        .as_array()
        .unwrap()
        .iter()
        .map(|p| &p["max_holders"])
        .collect();
    assert_eq!(max, [&json!(1), &json!(1), &Value::Null, &Value::Null]);

    assert_eq!(
        app.get("/api/organization/tidak-ada", None).await.status,
        StatusCode::NOT_FOUND
    );
    assert_eq!(
        app.get("/api/organization/pao", None).await.body["unit"]["short_name"],
        "PAO"
    );
}

#[sqlx::test(migrations = "../migrations")]
async fn unit_dan_jabatan_diubah(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let sa = login_as(&app, &db, "sa@contoh.id", AdminRole::SuperAdmin).await;
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;
    let units = app.get("/api/admin/units", Some(&sa)).await.body;
    let komper = units[2]["id"].as_i64().unwrap();

    let path = format!("/api/admin/units/{komper}");
    let res = app
        .json(
            Method::PATCH,
            &path,
            json!({ "description": "  Deskripsi contoh.\r\nBaris dua. " }),
            &sa,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    assert_eq!(res.body["description"], "Deskripsi contoh.\nBaris dua.");
    assert_eq!(res.body["short_name"], "KOMPER", "field lain tetap");
    assert_eq!(res.body["code"], "komper");
    let res = app
        .json(Method::PATCH, &path, json!({ "short_name": "" }), &sa)
        .await;
    assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY);

    // Jabatan tetap: tidak bisa ditambah, diubah, atau dihapus lewat API.
    let res = app
        .json(
            Method::POST,
            "/api/admin/positions",
            json!({ "unit_id": komper, "name": "Koordinator acara" }),
            &sa,
        )
        .await;
    assert_eq!(res.status, StatusCode::NOT_FOUND);

    // Role lain ditolak.
    assert_eq!(
        app.get("/api/admin/units", Some(&pao)).await.status,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        app.json(Method::PATCH, &path, json!({ "name": "X" }), &pao)
            .await
            .status,
        StatusCode::FORBIDDEN
    );
}

#[sqlx::test(migrations = "../migrations")]
async fn susunan_pengurus_per_periode(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let ki = login_as(&app, &db, "ki@contoh.id", AdminRole::Kominfo).await;

    let period = app
        .json(
            Method::POST,
            "/api/admin/periods",
            json!({ "name": "2027" }),
            &ki,
        )
        .await
        .body["id"]
        .as_i64()
        .unwrap();
    app.json(
        Method::PATCH,
        &format!("/api/admin/periods/{period}"),
        json!({ "is_active": true }),
        &ki,
    )
    .await;

    let units = app.get("/api/admin/units", Some(&ki)).await.body;
    let ketua = position_id(&units, "ex-officio", "Ketua Umum");
    let kepala = position_id(&units, "pao", "Kepala bidang");
    let sekretaris = position_id(&units, "pao", "Sekretaris bidang");
    let staff = position_id(&units, "pao", "Staff ahli");
    let anggota = position_id(&units, "pao", "Anggota");
    let kepala_komper = position_id(&units, "komper", "Kepala bidang");
    let budi = member(&app, &ki, "Budi Contoh").await;
    let ani = member(&app, &ki, "Ani Contoh").await;
    let cici = member(&app, &ki, "Cici Contoh").await;

    let board = format!("/api/admin/board/{period}");
    let assign = |position: i64, member: i64| {
        let (app, ki, board) = (&app, &ki, &board);
        async move {
            app.json(
                Method::POST,
                board,
                json!({ "position_id": position, "member_id": member }),
                ki,
            )
            .await
        }
    };
    let res = assign(ketua, budi).await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    assert_eq!(res.body["full_name"], "Budi Contoh");
    assert_eq!(
        assign(kepala, budi).await.status,
        StatusCode::CREATED,
        "rangkap"
    );
    assert_eq!(assign(anggota, cici).await.status, StatusCode::CREATED);
    assert_eq!(assign(anggota, ani).await.status, StatusCode::CREATED);
    // Satu orang satu jabatan per bidang; rangkap di bidang lain boleh.
    let res = assign(anggota, ani).await;
    assert_eq!(res.status, StatusCode::CONFLICT);
    assert_eq!(res.body["error"]["code"], "already_in_unit");
    let res = assign(sekretaris, budi).await;
    assert_eq!(res.body["error"]["code"], "already_in_unit");
    // Kepala bidang hanya satu orang.
    let dedi = member(&app, &ki, "Dedi Contoh").await;
    let res = assign(kepala, dedi).await;
    assert_eq!(res.status, StatusCode::CONFLICT);
    assert_eq!(res.body["error"]["code"], "position_filled");
    assert_eq!(
        assign(kepala_komper, ani).await.status,
        StatusCode::CREATED,
        "bidang lain"
    );
    delete(
        &app,
        &ki,
        &format!("/api/admin/board/{period}/{kepala_komper}/{ani}"),
    )
    .await;
    assert_eq!(assign(anggota, 999_999).await.status, StatusCode::NOT_FOUND);
    assert_eq!(assign(999_999, ani).await.status, StatusCode::NOT_FOUND);

    // Publik: urut jabatan lalu nama, hanya id anggota, nama, foto, jabatan.
    let res = app.get("/api/organization/pao", None).await;
    assert_eq!(res.body["period"], "2027");
    let board_pao = res.body["unit"]["board"].as_array().unwrap();
    let rows: Vec<(&str, &str)> = board_pao
        .iter()
        .map(|p| {
            (
                p["full_name"].as_str().unwrap(),
                p["position"].as_str().unwrap(),
            )
        })
        .collect();
    assert_eq!(
        rows,
        [
            ("Budi Contoh", "Kepala bidang"),
            ("Ani Contoh", "Anggota"),
            ("Cici Contoh", "Anggota")
        ]
    );
    let keys: Vec<&String> = board_pao[0].as_object().unwrap().keys().collect();
    assert_eq!(
        keys,
        [
            "full_name",
            "instagram",
            "member_id",
            "photo_url",
            "position",
            "tiktok"
        ]
    );
    assert_eq!(board_pao[1]["member_id"], ani);
    let all = app.get("/api/organization", None).await.body;
    assert_eq!(all["units"][0]["board"][0]["position"], "Ketua Umum");
    assert_eq!(all["units"][2]["board"], json!([]));

    // Ubah jabatan: ke Staff ahli boleh, ke Kepala bidang yang terisi ditolak, ke bidang lain ditolak.
    let change = |from: i64, member: i64, to: i64| {
        let (app, ki) = (&app, &ki);
        async move {
            app.json(
                Method::PATCH,
                &format!("/api/admin/board/{period}/{from}/{member}"),
                json!({ "position_id": to }),
                ki,
            )
            .await
        }
    };
    let res = change(anggota, ani, staff).await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    assert_eq!(res.body["position_id"], staff);
    let res = change(staff, ani, kepala).await;
    assert_eq!(res.body["error"]["code"], "position_filled");
    let res = change(staff, ani, kepala_komper).await;
    assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(
        change(anggota, ani, staff).await.status,
        StatusCode::NOT_FOUND,
        "sudah pindah"
    );
    // Pemegang yang sama boleh "pindah" ke jabatannya sendiri tanpa ditolak.
    assert_eq!(change(kepala, budi, kepala).await.status, StatusCode::OK);
    assert_eq!(change(staff, ani, anggota).await.status, StatusCode::OK);

    // Anggota yang dihapus hilang dari publik.
    delete(&app, &ki, &format!("/api/admin/members/{cici}")).await;
    let res = app.get("/api/organization/pao", None).await;
    assert_eq!(res.body["unit"]["board"].as_array().unwrap().len(), 2);

    // Admin dan lepas jabatan.
    let res = app.get("/api/admin/board", Some(&ki)).await;
    assert_eq!(res.body["period"]["name"], "2027");
    assert_eq!(res.body["data"].as_array().unwrap().len(), 3);
    let path = format!("/api/admin/board/{period}/{kepala}/{budi}");
    assert_eq!(
        delete(&app, &ki, &path).await.status,
        StatusCode::NO_CONTENT
    );
    assert_eq!(delete(&app, &ki, &path).await.status, StatusCode::NOT_FOUND);
    let res = app.get("/api/organization/pao", None).await;
    assert_eq!(res.body["unit"]["board"].as_array().unwrap().len(), 1);
}
