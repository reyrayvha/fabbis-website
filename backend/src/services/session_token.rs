//! Token sesi: 32 byte acak, dikirim ke browser sebagai cookie (dalam bentuk hex).
//! Database hanya menyimpan hash SHA-256-nya, jadi bocornya isi database tidak memberi akses login.

use sha2::{Digest, Sha256};

pub const COOKIE_NAME: &str = "fabbis_sesi";
pub const SESSION_DAYS: i32 = 7;

pub struct NewToken {
    /// Dikirim ke browser.
    pub token: String,
    /// Disimpan di tabel `sessions`.
    pub hash: Vec<u8>,
}

pub fn generate() -> Result<NewToken, getrandom::Error> {
    let mut bytes = [0u8; 32];
    getrandom::fill(&mut bytes)?;
    let token: String = bytes.iter().map(|b| format!("{b:02x}")).collect();
    let hash = hash(&token);
    Ok(NewToken { token, hash })
}

pub fn hash(token: &str) -> Vec<u8> {
    Sha256::digest(token.as_bytes()).to_vec()
}

/// Header `Set-Cookie` untuk sesi baru.
pub fn cookie(token: &str, secure: bool) -> String {
    let max_age = i64::from(SESSION_DAYS) * 24 * 60 * 60;
    let secure = if secure { "; Secure" } else { "" };
    format!("{COOKIE_NAME}={token}; HttpOnly; SameSite=Lax; Path=/; Max-Age={max_age}{secure}")
}

/// Header `Set-Cookie` yang menghapus cookie sesi di browser.
pub fn clear_cookie(secure: bool) -> String {
    let secure = if secure { "; Secure" } else { "" };
    format!("{COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0{secure}")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn token_acak_64_hex_dan_hash_32_byte() {
        let a = generate().unwrap();
        let b = generate().unwrap();
        assert_eq!(a.token.len(), 64);
        assert_ne!(a.token, b.token);
        assert_eq!(a.hash.len(), 32);
        assert_eq!(a.hash, hash(&a.token));
    }

    #[test]
    fn cookie_httponly_dan_secure_sesuai_pengaturan() {
        let c = cookie("abc", true);
        assert!(c.contains("HttpOnly") && c.contains("SameSite=Lax") && c.ends_with("; Secure"));
        assert!(!cookie("abc", false).contains("Secure"));
        assert!(clear_cookie(false).contains("Max-Age=0"));
    }
}
