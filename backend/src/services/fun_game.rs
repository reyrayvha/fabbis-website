//! Aturan fun game (docs/API.md, "Fun game").

use time::OffsetDateTime;

use crate::{
    error::AppError,
    services::registration::{clean_text, clean_whatsapp},
};

/// Kunci tautan grup di tabel `site_settings`.
pub const LINK_KEY: &str = "fun_game_group_url";
/// Paling banyak acara di halaman publik.
pub const PUBLIC_LIMIT: i64 = 50;
const LINK_PREFIX: &str = "https://chat.whatsapp.com/";
const DESCRIPTION_MAX: usize = 1000;

pub fn clean_title(raw: &str) -> Result<String, AppError> {
    clean_text(raw, 2, 100, "Judul fun game 2–100 karakter.")
}

pub fn clean_location(raw: &str) -> Result<String, AppError> {
    clean_text(raw, 2, 150, "Lokasi 2–150 karakter.")
}

/// Keterangan: spasi di ujung dibuang, kosong menjadi `None`, paling banyak 1000 karakter.
pub fn clean_description(raw: Option<&str>) -> Result<Option<String>, AppError> {
    match raw.map(str::trim).filter(|t| !t.is_empty()) {
        Some(t) if t.chars().count() > DESCRIPTION_MAX => Err(AppError::InvalidInput(
            "Keterangan paling banyak 1000 karakter.",
        )),
        Some(t) => Ok(Some(t.replace("\r\n", "\n"))),
        None => Ok(None),
    }
}

pub fn check_quota(quota: Option<i64>) -> Result<Option<i16>, AppError> {
    match quota {
        None => Ok(None),
        // Aman: sudah dibatasi 1..=500.
        Some(q) if (1..=500).contains(&q) => Ok(Some(q as i16)),
        Some(_) => Err(AppError::InvalidInput("Kuota 1–500, atau kosong.")),
    }
}

/// Acara baru tidak boleh dijadwalkan di waktu yang sudah lewat.
pub fn check_new_schedule(at: OffsetDateTime, now: OffsetDateTime) -> Result<(), AppError> {
    if at <= now {
        return Err(AppError::InvalidInput("Waktu fun game sudah lewat."));
    }
    Ok(())
}

pub struct CleanParticipant {
    pub full_name: String,
    pub whatsapp: String,
}

pub fn validate_participant(full_name: &str, whatsapp: &str) -> Result<CleanParticipant, AppError> {
    Ok(CleanParticipant {
        full_name: clean_text(full_name, 2, 60, "Nama 2–60 karakter.")?,
        whatsapp: clean_whatsapp(whatsapp)?,
    })
}

/// Kosong, atau tautan undangan grup WhatsApp `https://chat.whatsapp.com/<kode>`.
/// Bagian `?...` dibuang.
pub fn clean_group_url(raw: &str) -> Result<String, AppError> {
    let invalid = || {
        AppError::InvalidInput(
            "Tautan grup harus berupa undangan WhatsApp: https://chat.whatsapp.com/...",
        )
    };
    let url = raw.trim();
    if url.is_empty() {
        return Ok(String::new());
    }
    let code = url.strip_prefix(LINK_PREFIX).ok_or_else(invalid)?;
    let code = code
        .split('?')
        .next()
        .unwrap_or_default()
        .trim_end_matches('/');
    if !(10..=40).contains(&code.len()) || !code.chars().all(|c| c.is_ascii_alphanumeric()) {
        return Err(invalid());
    }
    Ok(format!("{LINK_PREFIX}{code}"))
}

/// Bisa daftar: dibuka, belum lewat, dan kuota belum penuh.
pub fn can_register(
    is_open: bool,
    scheduled_at: OffsetDateTime,
    quota: Option<i16>,
    count: i64,
    now: OffsetDateTime,
) -> Result<(), AppError> {
    if !is_open || scheduled_at <= now {
        return Err(AppError::Conflict {
            code: "fun_game_closed",
            message: "Pendaftaran fun game ini sudah ditutup.",
        });
    }
    if quota.is_some_and(|q| count >= i64::from(q)) {
        return Err(AppError::Conflict {
            code: "fun_game_full",
            message: "Kuota fun game ini sudah penuh.",
        });
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use time::{Duration, macros::datetime};

    const NOW: OffsetDateTime = datetime!(2026-12-06 10:00 +7);

    #[test]
    fn tautan_grup() {
        assert_eq!(clean_group_url("  ").unwrap(), "");
        assert_eq!(
            clean_group_url(" https://chat.whatsapp.com/AbCdEf1234567890?mode=r ").unwrap(),
            "https://chat.whatsapp.com/AbCdEf1234567890"
        );
        assert!(clean_group_url("http://chat.whatsapp.com/AbCdEf1234567890").is_err());
        assert!(clean_group_url("https://chat.whatsapp.com.contoh/AbCdEf1234567890").is_err());
        assert!(clean_group_url("https://chat.whatsapp.com/pendek").is_err());
        assert!(clean_group_url("https://chat.whatsapp.com/AbCdEf12345/../x").is_err());
    }

    #[test]
    fn syarat_daftar() {
        let later = NOW + Duration::days(1);
        assert!(can_register(true, later, None, 999, NOW).is_ok());
        assert!(can_register(true, later, Some(10), 9, NOW).is_ok());
        assert!(can_register(true, later, Some(10), 10, NOW).is_err());
        assert!(can_register(false, later, None, 0, NOW).is_err());
        assert!(can_register(true, NOW, None, 0, NOW).is_err());
    }

    #[test]
    fn isian() {
        assert_eq!(check_quota(None).unwrap(), None);
        assert!(check_quota(Some(0)).is_err());
        assert!(check_quota(Some(501)).is_err());
        assert!(clean_description(Some("  ")).unwrap().is_none());
        assert!(clean_description(Some(&"a".repeat(1001))).is_err());
        assert!(check_new_schedule(NOW, NOW).is_err());
        let p = validate_participant("  Peserta  Contoh ", "0812-0000-0000").unwrap();
        assert_eq!(p.full_name, "Peserta Contoh");
        assert_eq!(p.whatsapp, "6281200000000");
    }
}
