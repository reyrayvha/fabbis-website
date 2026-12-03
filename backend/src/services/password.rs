//! Hash dan cek password dengan Argon2id. Password asli tidak pernah disimpan.
//!
//! Argon2 sengaja lambat (sekitar puluhan milidetik) supaya menebak password mahal.
//! Karena itu handler memanggilnya lewat `spawn_blocking`, agar server tidak tersendat.

use std::sync::OnceLock;

use argon2::{
    Argon2,
    password_hash::{PasswordHasher, PasswordVerifier, phc::PasswordHash},
};

pub const MIN_LENGTH: usize = 10;

/// Hasilkan string PHC (`$argon2id$v=19$...`) berisi garam acak dan hash.
pub fn hash(password: &str) -> Result<String, String> {
    Argon2::default()
        .hash_password(password.as_bytes())
        .map(|h| h.to_string())
        .map_err(|e| e.to_string())
}

/// `true` bila password cocok dengan hash yang tersimpan.
pub fn verify(password: &str, stored_hash: &str) -> bool {
    match PasswordHash::new(stored_hash) {
        Ok(parsed) => Argon2::default()
            .verify_password(password.as_bytes(), &parsed)
            .is_ok(),
        Err(_) => false,
    }
}

/// Hash tiruan untuk email yang tidak terdaftar: tetap dicek supaya lama balasan
/// sama dengan email yang terdaftar, sehingga penyerang tidak bisa menebak email mana yang ada.
pub fn dummy_hash() -> &'static str {
    static DUMMY: OnceLock<String> = OnceLock::new();
    DUMMY.get_or_init(|| hash("password-tiruan-yang-tidak-dipakai").expect("hash tiruan"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn password_benar_lolos_dan_salah_ditolak() {
        let stored = hash("rahasia-panjang-1").unwrap();
        assert!(stored.starts_with("$argon2id$"));
        assert!(verify("rahasia-panjang-1", &stored));
        assert!(!verify("rahasia-panjang-2", &stored));
    }

    #[test]
    fn hash_rusak_dianggap_tidak_cocok() {
        assert!(!verify("apa saja", "bukan-hash"));
    }
}
