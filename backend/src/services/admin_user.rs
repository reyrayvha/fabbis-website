//! Aturan isian akun admin. Lihat docs/API.md bagian "Akun admin".

use crate::{error::AppError, services::registration::clean_text};

pub const MAX_PASSWORD: usize = 128;

pub fn clean_name(raw: &str) -> Result<String, AppError> {
    clean_text(raw, 1, 100, "Nama wajib diisi, paling banyak 100 karakter.")
}

/// Email disimpan huruf kecil supaya cocok dengan indeks unik `lower(email)` dan login.
pub fn clean_email(raw: &str) -> Result<String, AppError> {
    let email = raw.trim().to_lowercase();
    let valid = email.chars().count() <= 254
        && !email.chars().any(char::is_whitespace)
        && email
            .split_once('@')
            .is_some_and(|(user, domain)| !user.is_empty() && domain.contains('.'));
    if valid {
        Ok(email)
    } else {
        Err(AppError::InvalidInput("Email tidak valid."))
    }
}

/// Password tidak dirapikan: spasi di dalamnya dianggap bagian password.
pub fn check_password(password: &str) -> Result<(), AppError> {
    let len = password.chars().count();
    if (super::password::MIN_LENGTH..=MAX_PASSWORD).contains(&len) {
        Ok(())
    } else {
        Err(AppError::InvalidInput(
            "Password minimal 10 karakter, paling banyak 128.",
        ))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn email_dirapikan_dan_dicek() {
        assert_eq!(
            clean_email("  Admin@Contoh.ID ").unwrap(),
            "admin@contoh.id"
        );
        assert!(clean_email("tanpa-at.contoh.id").is_err());
        assert!(clean_email("@contoh.id").is_err());
        assert!(clean_email("a@lokal").is_err());
        assert!(clean_email("a b@contoh.id").is_err());
    }

    #[test]
    fn panjang_password_dicek() {
        assert!(check_password("123456789").is_err());
        assert!(check_password("1234567890").is_ok());
        assert!(check_password(&"x".repeat(129)).is_err());
    }

    #[test]
    fn nama_wajib() {
        assert!(clean_name("   ").is_err());
        assert_eq!(clean_name(" Rina   Sari ").unwrap(), "Rina Sari");
    }
}
