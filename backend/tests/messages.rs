//! Pesan dan kesan dengan database sungguhan. Semua data di sini data contoh.

mod common;

use axum::http::{Method, StatusCode};
use common::{ORIGIN, TestApp, TestResponse, login_as, state_with};
use fabbis_backend::repositories::admin_users::AdminRole;
use serde_json::{Value, json};
use sqlx::PgPool;

const JPEG: &[u8] = &[
    0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, b'J', b'F', b'I', b'F', 0x00,
];

/// Kirim formulir multipart tanpa login, seperti pengunjung. `photo` opsional.
async fn send(app: &TestApp, fields: &[(&str, &str)], photo: Option<&[u8]>) -> TestResponse {
    let boundary = "batas-uji-pesan";
    let mut body = Vec::new();
    for (name, value) in fields {
        body.extend_from_slice(
            format!(
                "--{boundary}\r\nContent-Disposition: form-data; name=\"{name}\"\r\n\r\n{value}\r\n"
            )
            .as_bytes(),
        );
    }
    if let Some(bytes) = photo {
        body.extend_from_slice(
            format!("--{boundary}\r\nContent-Disposition: form-data; name=\"photo\"; filename=\"foto.jpg\"\r\nContent-Type: image/jpeg\r\n\r\n").as_bytes(),
        );
        body.extend_from_slice(bytes);
        body.extend_from_slice(b"\r\n");
    }
    body.extend_from_slice(format!("--{boundary}--\r\n").as_bytes());
    app.request(
        Method::POST,
        "/api/alumni-messages",
        Some((format!("multipart/form-data; boundary={boundary}"), body)),
        Some(ORIGIN),
        None,
    )
    .await
}

fn list(res: &TestResponse) -> &Vec<Value> {
    res.body["data"].as_array().unwrap()
}

#[sqlx::test(migrations = "../migrations")]
async fn pesan_langsung_tampil_dan_bisa_disembunyikan(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let pao = login_as(&app, &db, "pao@contoh.id", AdminRole::Pao).await;

    let res = send(
        &app,
        &[
            ("full_name", " Alumni  Contoh "),
            ("cohort_year", "2015"),
            ("message", "Terima kasih\nFABBIS, sukses terus!"),
            ("website", ""),
        ],
        Some(JPEG),
    )
    .await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);
    assert_eq!(res.body, json!({ "status": "disetujui" }));
    // Tanpa angkatan dan tanpa foto (input file kosong tetap dikirim browser).
    let res = send(
        &app,
        &[
            ("full_name", "Pengurus Contoh"),
            ("cohort_year", ""),
            ("message", "Bangga jadi bagian FABBIS."),
        ],
        Some(b""),
    )
    .await;
    assert_eq!(res.status, StatusCode::CREATED, "{}", res.body);

    // Publik: terbaru dulu, tanpa status.
    let res = app.get("/api/alumni-messages", None).await;
    let data = list(&res);
    assert_eq!(data.len(), 2);
    assert_eq!(data[0]["full_name"], "Pengurus Contoh");
    assert_eq!(data[0]["cohort_year"], Value::Null);
    assert_eq!(data[0]["photo_url"], Value::Null);
    assert_eq!(data[1]["message"], "Terima kasih FABBIS, sukses terus!");
    assert_eq!(data[1]["cohort_year"], 2015);
    let keys: Vec<&String> = data[1].as_object().unwrap().keys().collect();
    assert_eq!(
        keys,
        [
            "cohort_year",
            "created_at",
            "full_name",
            "id",
            "message",
            "photo_url"
        ]
    );
    let photo_url = data[1]["photo_url"].as_str().unwrap().to_owned();
    let id = data[1]["id"].as_i64().unwrap();
    assert_eq!(app.get(&photo_url, None).await.status, StatusCode::OK);

    // Admin: jumlah per status; sembunyikan membuat foto ikut tertutup.
    let res = app.get("/api/admin/alumni-messages", Some(&pao)).await;
    assert_eq!(res.status, StatusCode::OK);
    assert_eq!(res.body["total"], 2);
    assert_eq!(
        res.body["counts"],
        json!({ "menunggu": 0, "disetujui": 2, "ditolak": 0 })
    );
    let path = format!("/api/admin/alumni-messages/{id}");
    let res = app
        .json(Method::PATCH, &path, json!({ "status": "ditolak" }), &pao)
        .await;
    assert_eq!(res.status, StatusCode::OK, "{}", res.body);
    assert_eq!(res.body["status"], "ditolak");
    assert_eq!(list(&app.get("/api/alumni-messages", None).await).len(), 1);
    assert_eq!(
        app.get(&photo_url, None).await.status,
        StatusCode::NOT_FOUND
    );
    let res = app
        .json(Method::PATCH, &path, json!({ "status": "menunggu" }), &pao)
        .await;
    assert_eq!(res.status, StatusCode::UNPROCESSABLE_ENTITY);

    // Tampilkan lagi, lalu hapus permanen beserta fotonya.
    app.json(Method::PATCH, &path, json!({ "status": "disetujui" }), &pao)
        .await;
    assert_eq!(app.get(&photo_url, None).await.status, StatusCode::OK);
    assert_eq!(
        app.request(Method::DELETE, &path, None, Some(ORIGIN), Some(&pao))
            .await
            .status,
        StatusCode::NO_CONTENT
    );
    assert_eq!(
        app.request(Method::DELETE, &path, None, Some(ORIGIN), Some(&pao))
            .await
            .status,
        StatusCode::NOT_FOUND
    );
    assert_eq!(
        app.get(&photo_url, None).await.status,
        StatusCode::NOT_FOUND
    );
    let media: i64 = sqlx::query_scalar("SELECT count(*) FROM media")
        .fetch_one(&db)
        .await
        .unwrap();
    assert_eq!(media, 0);

    // Role lain dan belum login ditolak.
    let komper = login_as(&app, &db, "komper@contoh.id", AdminRole::Komper).await;
    assert_eq!(
        app.get("/api/admin/alumni-messages", Some(&komper))
            .await
            .status,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        app.get("/api/admin/alumni-messages", None).await.status,
        StatusCode::UNAUTHORIZED
    );
}

#[sqlx::test(migrations = "../migrations")]
async fn isian_foto_bot_dan_batas_laju(db: PgPool) {
    let app = TestApp::new(state_with(db.clone()));
    let ok = [
        ("full_name", "Alumni Contoh"),
        ("message", "Pesan yang cukup."),
    ];

    assert_eq!(
        send(
            &app,
            &[("full_name", "A"), ("message", "Pesan yang cukup.")],
            None
        )
        .await
        .status,
        StatusCode::UNPROCESSABLE_ENTITY
    );
    assert_eq!(
        send(&app, &ok, Some(b"<svg onload=alert(1)></svg>"))
            .await
            .status,
        StatusCode::UNPROCESSABLE_ENTITY
    );
    // Jebakan bot: balasan sama, tidak disimpan.
    let mut bot = ok.to_vec();
    bot.push(("website", "https://spam.contoh"));
    assert_eq!(
        send(&app, &bot, Some(JPEG)).await.status,
        StatusCode::CREATED
    );
    // Batas 3 kiriman per IP per 10 menit (termasuk yang ditolak).
    assert_eq!(
        send(&app, &ok, None).await.status,
        StatusCode::TOO_MANY_REQUESTS
    );

    let app = TestApp::new(state_with(db.clone()));
    let big = vec![0xFF; 5 * 1024 * 1024 + 1];
    assert_eq!(
        send(&app, &ok, Some(&big)).await.status,
        StatusCode::PAYLOAD_TOO_LARGE
    );
    let saved: i64 = sqlx::query_scalar("SELECT count(*) FROM alumni_messages")
        .fetch_one(&db)
        .await
        .unwrap();
    assert_eq!(saved, 0);
}
