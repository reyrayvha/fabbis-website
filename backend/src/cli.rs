//! Perintah terminal: `buat-super-admin --email ... --nama "..."`.
//! Hanya untuk akun pertama; akun berikutnya dibuat super admin lewat panel admin.

use fabbis_backend::{
    repositories::admin_users::{self, AdminRole},
    services::password,
};
use sqlx::PgPool;

type CliResult = Result<(), Box<dyn std::error::Error>>;

pub async fn create_super_admin(db: &PgPool, args: &[String]) -> CliResult {
    let email = flag(args, "--email")
        .ok_or("isi --email, contoh: buat-super-admin --email kominfo@contoh.id --nama \"Nama\"")?
        .trim()
        .to_lowercase();
    let name = flag(args, "--nama")
        .ok_or("isi --nama, contoh: --nama \"Nama Admin\"")?
        .trim()
        .to_owned();
    if !email.contains('@') || name.is_empty() {
        return Err("email harus berisi @ dan nama tidak boleh kosong".into());
    }

    if admin_users::has_active_super_admin(db).await? {
        return Err("sudah ada super admin aktif. Tambah akun lewat panel admin.".into());
    }
    if admin_users::find_by_email(db, &email).await?.is_some() {
        return Err("email itu sudah dipakai akun lain".into());
    }

    // Password diketik tanpa terlihat di layar, dan tidak pernah lewat argumen perintah
    // (argumen bisa tersimpan di riwayat terminal).
    let first = rpassword::prompt_password("Password baru (minimal 10 karakter): ")?;
    if first.chars().count() < password::MIN_LENGTH {
        return Err("password minimal 10 karakter".into());
    }
    let second = rpassword::prompt_password("Ulangi password: ")?;
    if first != second {
        return Err("kedua password tidak sama".into());
    }

    let hash = tokio::task::spawn_blocking(move || password::hash(&first)).await??;
    let id = admin_users::insert(db, &name, &email, &hash, AdminRole::SuperAdmin).await?;
    println!("Super admin dibuat (id {id}): {name} <{email}>. Silakan login di /admin/login.");
    Ok(())
}

/// Nilai setelah nama flag, contoh `--email a@b.c` memberi `a@b.c`.
fn flag<'a>(args: &'a [String], name: &str) -> Option<&'a str> {
    args.iter()
        .position(|a| a == name)
        .and_then(|i| args.get(i + 1))
        .map(String::as_str)
}
