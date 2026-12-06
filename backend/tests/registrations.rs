//! Periode dan pendaftaran anggota dengan database sungguhan.
//! Semua data di sini data contoh (NIM 000..., nomor 0800...).

mod common;

use axum::http::{Method, StatusCode};
use common::{ORIGIN, TestApp, login_as, state_with};
use fabbis_backend::repositories::admin_users::AdminRole;
use serde_json::{Value, json};
use sqlx::PgPool;
use time::{Duration, OffsetDateTime, format_description::well_known::Rfc3339};

fn at(offset: Duration) -> String {
    (OffsetDateTime::now_utc() + offset)
        .format(&Rfc3339)
        .unwrap()
}

fn form(nim: &str) -> Value {
    json!({
        "nim": nim,
        "full_name": "Peserta Contoh",
        "major": "Jurusan Contoh",
        "cohort_year": 2026,
        "whatsapp": "0800-0000-0001",
        "preferred_position": "PG",
        "experience": "Tim SMA",
        "agree": true
    })
}

async fn register(app: &TestApp, body: &Value) -> common::TestResponse {
    app.post_json("/api/registrations", &body.to_string(), None, None)
        .await
}

/// Buat periode yang sedang buka lalu aktifkan. Mengembalikan id-nya.
async fn open_period(app: &TestApp, cookie: &str, name: &str) -> i64 {
    let res = app
        .json(
            Method::POST,
            "/api/admin/periods",
            json!({
                "name": name,
                "registration_opens_at": at(Duration::days(-1)),
                "registration_closes_at": at(Duration::days(1)),
            }),
            cookie,
        )
        .await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    assert_eq!(res.body["is_active"], false);
    let id = res.body["id"].as_i64().unwrap();
    let res = app
        .json(
            Method::PATCH,
            &format!("/api/admin/periods/{id}"),
            json!({ "is_active": true }),
            cookie,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    id
}

#[sqlx::test(migrations = "../migrations")]
async fn tutup_tanpa_periode_aktif(db: PgPool) {
    let app = TestApp::new(state_with(db));
    let res = app.get("/api/registration-status", None).await;
    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(
        res.body,
        json!({ "open": false, "period": null, "opens_at": null, "closes_at": null })
    );
    let res = register(&app, &form("0000000001")).await;
    assert_eq!(res.status, StatusCode::CONFLICT);
    assert_eq!(res.body["error"]["code"], "registration_closed");
}

#[sqlx::test(migrations = "../migrations")]
async fn alur_daftar_hadir_anggota(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;
    let period_id = open_period(&app, &pao, "2027").await;

    let res = app.get("/api/registration-status", None).await;
    assert_eq!(res.body["open"], true);
    assert_eq!(res.body["period"], "2027");

    let res = register(&app, &form(" 0000 0000 01 ")).await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    assert_eq!(res.body, json!({ "status": "terdaftar", "period": "2027" }));
    // Balasan publik tidak memuat NIM atau WhatsApp.
    assert!(!res.body.to_string().contains("0000000001"));

    let res = register(&app, &form("0000000001")).await;
    assert_eq!(res.status, StatusCode::CONFLICT);
    assert_eq!(res.body["error"]["code"], "already_registered");

    let res = app
        .get(
            &format!("/api/admin/registrations?period_id={period_id}"),
            Some(&pao),
        )
        .await;
    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(res.body["total"], 1);
    assert_eq!(
        res.body["counts"],
        json!({ "terdaftar": 1, "hadir_te": 0, "anggota": 0 })
    );
    let item = &res.body["data"][0];
    assert_eq!(item["nim"], "0000000001");
    assert_eq!(item["whatsapp"], "6280000000001");
    assert_eq!(item["preferred_position"], "PG");
    let id = item["id"].as_i64().unwrap();

    // Belum hadir: belum bisa jadi anggota.
    let accept = format!("/api/admin/registrations/{id}/accept");
    let res = app.json(Method::POST, &accept, json!({}), &pao).await;
    assert_eq!(res.body["error"]["code"], "not_attended");

    let path = format!("/api/admin/registrations/{id}");
    let res = app
        .json(Method::PATCH, &path, json!({ "status": "hadir_te" }), &pao)
        .await;
    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(res.body["status"], "hadir_te");

    // Yang sudah hadir tidak boleh dihapus.
    let res = app
        .request(Method::DELETE, &path, None, Some(ORIGIN), Some(&pao))
        .await;
    assert_eq!(res.body["error"]["code"], "cannot_delete");

    let res = app.json(Method::POST, &accept, json!({}), &pao).await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    assert_eq!(res.body["status"], "anggota");
    let member_id = res.body["member_id"].as_i64().unwrap();
    let (name, wa): (String, String) =
        sqlx::query_as("SELECT full_name, whatsapp FROM members WHERE id = $1")
            .bind(member_id)
            .fetch_one(&db)
            .await
            .unwrap();
    assert_eq!(
        (name.as_str(), wa.as_str()),
        ("Peserta Contoh", "6280000000001")
    );

    // Sudah anggota: tidak bisa diterima lagi atau diubah kembali.
    let res = app.json(Method::POST, &accept, json!({}), &pao).await;
    assert_eq!(res.body["error"]["code"], "not_attended");
    let res = app
        .json(Method::PATCH, &path, json!({ "status": "terdaftar" }), &pao)
        .await;
    assert_eq!(res.body["error"]["code"], "already_member");

    // Tanpa period_id dipakai periode aktif.
    let res = app.get("/api/admin/registrations", Some(&pao)).await;
    assert_eq!(res.body["counts"]["anggota"], 1);
}

#[sqlx::test(migrations = "../migrations")]
async fn nim_lama_memakai_anggota_yang_ada(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let ki = login_as(&app, &db, "ki@contoh.id", AdminRole::Kominfo).await;
    open_period(&app, &ki, "2027").await;

    let old_id: i64 = sqlx::query_scalar(
        "INSERT INTO members (nim, full_name, major, deleted_at)
         VALUES ('0000000002', 'Nama Lama', 'Jurusan Lama', now()) RETURNING id",
    )
    .fetch_one(&db)
    .await
    .unwrap();

    assert_eq!(
        register(&app, &form("0000000002")).await.status,
        StatusCode::CREATED
    );
    let list = app.get("/api/admin/registrations", Some(&ki)).await;
    let id = list.body["data"][0]["id"].as_i64().unwrap();
    app.json(
        Method::PATCH,
        &format!("/api/admin/registrations/{id}"),
        json!({ "status": "hadir_te" }),
        &ki,
    )
    .await;
    let res = app
        .json(
            Method::POST,
            &format!("/api/admin/registrations/{id}/accept"),
            json!({}),
            &ki,
        )
        .await;
    assert_eq!(res.body["member_id"], old_id);
    let (name, deleted): (String, bool) =
        sqlx::query_as("SELECT full_name, deleted_at IS NOT NULL FROM members WHERE id = $1")
            .bind(old_id)
            .fetch_one(&db)
            .await
            .unwrap();
    assert_eq!(name, "Nama Lama", "data anggota lama tidak ditimpa");
    assert!(!deleted, "anggota yang terhapus dipulihkan");
}

#[sqlx::test(migrations = "../migrations")]
async fn isian_tidak_valid_ditolak(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;
    open_period(&app, &pao, "2027").await;

    let cases = [
        ("agree", json!(false)),
        ("nim", json!("12ab")),
        ("whatsapp", json!("021 555 1234")),
        ("cohort_year", json!(1990)),
        ("full_name", json!(" ")),
        ("preferred_position", json!("XX")),
    ];
    for (field, value) in cases {
        let mut body = form("0000000003");
        body[field] = value;
        let res = register(&app, &body).await;
        assert_eq!(
            res.status,
            StatusCode::UNPROCESSABLE_ENTITY,
            "{field}: {}",
            res.body
        );
    }
    let mut body = form("0000000003");
    body.as_object_mut().unwrap().remove("agree");
    assert_eq!(
        register(&app, &body).await.status,
        StatusCode::UNPROCESSABLE_ENTITY
    );

    // Posisi dan pengalaman boleh kosong.
    let mut body = form("0000000003");
    body["preferred_position"] = Value::Null;
    body["experience"] = json!("");
    assert_eq!(register(&app, &body).await.status, StatusCode::CREATED);
}

#[sqlx::test(migrations = "../migrations")]
async fn periode_dan_masa_daftar(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;
    let first = open_period(&app, &pao, "2027").await;

    let res = app
        .json(
            Method::POST,
            "/api/admin/periods",
            json!({ "name": "2027" }),
            &pao,
        )
        .await;
    assert_eq!(res.body["error"]["code"], "period_name_taken");

    let res = app
        .json(
            Method::POST,
            "/api/admin/periods",
            json!({
                "name": "2028",
                "registration_opens_at": at(Duration::days(2)),
                "registration_closes_at": at(Duration::days(1)),
            }),
            &pao,
        )
        .await;
    assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY);

    let res = app
        .json(
            Method::POST,
            "/api/admin/periods",
            json!({
                "name": "2028",
                "registration_opens_at": at(Duration::days(30)),
                "registration_closes_at": at(Duration::days(60)),
            }),
            &pao,
        )
        .await;
    assert_eq!(res.status, StatusCode::CREATED);
    let second = res.body["id"].as_i64().unwrap();

    // Mengaktifkan 2028 menonaktifkan 2027; 2028 belum buka.
    let res = app
        .json(
            Method::PATCH,
            &format!("/api/admin/periods/{second}"),
            json!({ "is_active": true }),
            &pao,
        )
        .await;
    assert_eq!(res.body["is_active"], true);
    let list = app.get("/api/admin/periods", Some(&pao)).await;
    let active: Vec<i64> = list
        .body
        .as_array()
        .unwrap()
        .iter()
        .filter(|p| p["is_active"] == true)
        .map(|p| p["id"].as_i64().unwrap())
        .collect();
    assert_eq!(active, vec![second]);
    assert_ne!(first, second);

    let res = app.get("/api/registration-status", None).await;
    assert_eq!(res.body["open"], false);
    assert_eq!(res.body["period"], "2028");
    assert_eq!(
        register(&app, &form("0000000004")).await.body["error"]["code"],
        "registration_closed"
    );

    // Mengosongkan tanggal juga menutup pendaftaran.
    let res = app
        .json(
            Method::PATCH,
            &format!("/api/admin/periods/{second}"),
            json!({ "registration_opens_at": null, "registration_closes_at": null }),
            &pao,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(res.body["registration_opens_at"], Value::Null);
}

#[sqlx::test(migrations = "../migrations")]
async fn hapus_cari_dan_hak_akses(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;
    let other = login_as(&app, &db, "mj@contoh.id", AdminRole::Manajerial).await;
    open_period(&app, &pao, "2027").await;

    let mut a = form("0000000005");
    a["full_name"] = json!("Andi Contoh");
    let mut b = form("0000000006");
    b["full_name"] = json!("Budi_Contoh");
    register(&app, &a).await;
    register(&app, &b).await;

    let res = app.get("/api/admin/registrations?q=andi", Some(&pao)).await;
    assert_eq!(res.body["total"], 1);
    assert_eq!(
        res.body["counts"]["terdaftar"], 2,
        "counts tidak ikut saringan"
    );
    let res = app
        .get("/api/admin/registrations?q=00000000", Some(&pao))
        .await;
    assert_eq!(res.body["total"], 2);
    // `_` dicari sebagai huruf biasa, bukan pola satu huruf.
    let res = app.get("/api/admin/registrations?q=i_c", Some(&pao)).await;
    assert_eq!(res.body["total"], 1);

    let id = res.body["data"][0]["id"].as_i64().unwrap();
    let path = format!("/api/admin/registrations/{id}");
    let res = app
        .request(Method::DELETE, &path, None, Some(ORIGIN), Some(&pao))
        .await;
    assert_eq!(res.status, StatusCode::NO_CONTENT);
    let res = app
        .request(Method::DELETE, &path, None, Some(ORIGIN), Some(&pao))
        .await;
    assert_eq!(res.status, StatusCode::NOT_FOUND);

    // Role lain, belum login, dan origin asing ditolak.
    for path in ["/api/admin/periods", "/api/admin/registrations"] {
        assert_eq!(
            app.get(path, Some(&other)).await.status,
            StatusCode::FORBIDDEN
        );
        assert_eq!(app.get(path, None).await.status, StatusCode::UNAUTHORIZED);
    }
    let res = app
        .post_json(
            "/api/admin/periods",
            r#"{"name":"2029"}"#,
            Some("https://situs-lain.contoh"),
            Some(&pao),
        )
        .await;
    assert_eq!(res.status, StatusCode::FORBIDDEN);
}

#[sqlx::test(migrations = "../migrations")]
async fn kiriman_dibatasi(db: PgPool) {
    let app = TestApp::new(state_with(db));
    // Tanpa periode aktif semua kiriman ditolak 409, tetapi tetap dihitung.
    for _ in 0..20 {
        assert_eq!(
            register(&app, &form("0000000007")).await.status,
            StatusCode::CONFLICT
        );
    }
    let res = register(&app, &form("0000000007")).await;
    assert_eq!(res.status, StatusCode::TOO_MANY_REQUESTS);
    assert_eq!(res.body["error"]["code"], "too_many_requests");
}

/// Isi `xl/sharedStrings.xml` (semua teks di lembar) dari file .xlsx.
fn xlsx_text(bytes: &[u8]) -> String {
    use std::io::Read;
    let mut zip = zip::ZipArchive::new(std::io::Cursor::new(bytes)).unwrap();
    let mut text = String::new();
    zip.by_name("xl/sharedStrings.xml")
        .unwrap()
        .read_to_string(&mut text)
        .unwrap();
    text
}

#[sqlx::test(migrations = "../migrations")]
async fn ekspor_excel(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;
    let other = login_as(&app, &db, "mj@contoh.id", AdminRole::Manajerial).await;

    // Tanpa periode: 404.
    let res = app.get("/api/admin/registrations/export", Some(&pao)).await;
    assert_eq!(res.status, StatusCode::NOT_FOUND);

    let period = open_period(&app, &pao, "2027").await;
    let mut a = form("0000000007");
    a["full_name"] = json!("Andi Contoh");
    let mut b = form("0000000008");
    b["full_name"] = json!("=HYPERLINK(\"https://contoh.id\")");
    register(&app, &a).await;
    register(&app, &b).await;
    let list = app.get("/api/admin/registrations?q=andi", Some(&pao)).await;
    let andi = list.body["data"][0]["id"].as_i64().unwrap();
    let res = app
        .json(
            Method::PATCH,
            &format!("/api/admin/registrations/{andi}"),
            json!({ "status": "hadir_te" }),
            &pao,
        )
        .await;
    assert_eq!(res.status, StatusCode::OK);

    let res = app.get("/api/admin/registrations/export", Some(&pao)).await;
    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(
        res.content_type.as_deref(),
        Some("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    );
    assert_eq!(res.cache_control.as_deref(), Some("no-store"));
    let text = xlsx_text(&res.bytes);
    for expected in [
        "Tanggal daftar (WIB)",
        "0000000007",
        "Andi Contoh",
        "+6280000000001",
        "Hadir Tour and Exhibition",
        "Terdaftar",
        // Isian berbentuk rumus tersimpan sebagai teks biasa.
        r#"<t>=HYPERLINK("https://contoh.id")</t>"#,
    ] {
        assert!(text.contains(expected), "tidak ada {expected} di {text}");
    }
    assert!(!res.bytes.is_empty());

    // Saringan status dan pencarian ikut dipakai.
    let res = app
        .get(
            &format!("/api/admin/registrations/export?period_id={period}&status=hadir_te"),
            Some(&pao),
        )
        .await;
    let text = xlsx_text(&res.bytes);
    assert!(text.contains("Andi Contoh"));
    assert!(!text.contains("HYPERLINK"));
    let res = app
        .get("/api/admin/registrations/export?q=zzz", Some(&pao))
        .await;
    assert_eq!(res.status, StatusCode::OK);
    assert!(!xlsx_text(&res.bytes).contains("Contoh"));

    // Periode tidak ada, role lain, dan belum login ditolak.
    let res = app
        .get("/api/admin/registrations/export?period_id=999", Some(&pao))
        .await;
    assert_eq!(res.status, StatusCode::NOT_FOUND);
    let res = app
        .get("/api/admin/registrations/export", Some(&other))
        .await;
    assert_eq!(res.status, StatusCode::FORBIDDEN);
    let res = app.get("/api/admin/registrations/export", None).await;
    assert_eq!(res.status, StatusCode::UNAUTHORIZED);
}
