//! Aturan isian pendaftaran anggota dan periode (docs/API.md, "Periode dan pendaftaran").

use time::OffsetDateTime;

use crate::{
    error::AppError,
    services::birthday::{self, Birthday},
};

pub const MAX_EXPERIENCE: usize = 1_000;

/// NIM: angka saja, 8–15 digit. Spasi di antara angka dibuang.
pub fn clean_nim(raw: &str) -> Result<String, AppError> {
    let nim: String = raw.chars().filter(|c| !c.is_whitespace()).collect();
    if (8..=15).contains(&nim.len()) && nim.chars().all(|c| c.is_ascii_digit()) {
        Ok(nim)
    } else {
        Err(AppError::InvalidInput("NIM harus 8–15 angka."))
    }
}

/// WhatsApp disimpan berawalan `62` (tanpa `+`), supaya bisa dibuka lewat `wa.me/62...`.
/// Menerima `08..`, `8..`, `62..`, `+62..`, dengan spasi, tanda hubung, atau titik.
pub fn clean_whatsapp(raw: &str) -> Result<String, AppError> {
    let invalid = || AppError::InvalidInput("Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.");
    let trimmed = raw.trim();
    let rest = trimmed.strip_prefix('+').unwrap_or(trimmed);
    let mut digits = String::with_capacity(rest.len());
    for c in rest.chars() {
        match c {
            '0'..='9' => digits.push(c),
            ' ' | '-' | '.' => {}
            _ => return Err(invalid()),
        }
    }
    let national = if let Some(n) = digits.strip_prefix("62") {
        n
    } else if let Some(n) = digits.strip_prefix('0') {
        n
    } else {
        digits.as_str()
    };
    // Nomor seluler Indonesia diawali 8, panjang 9–13 digit setelah awalan negara.
    if !national.starts_with('8') || !(9..=13).contains(&national.len()) {
        return Err(invalid());
    }
    Ok(format!("62{national}"))
}

/// Spasi berlebih dirapikan, lalu panjang (dalam karakter) dicek.
pub fn clean_text(
    raw: &str,
    min: usize,
    max: usize,
    error: &'static str,
) -> Result<String, AppError> {
    let text = raw.split_whitespace().collect::<Vec<_>>().join(" ");
    let len = text.chars().count();
    if (min..=max).contains(&len) {
        Ok(text)
    } else {
        Err(AppError::InvalidInput(error))
    }
}

pub struct CleanRegistration {
    pub nim: String,
    pub full_name: String,
    pub major: String,
    pub cohort_year: i16,
    pub whatsapp: String,
    pub experience: Option<String>,
    pub birthday: Option<Birthday>,
}

pub struct RawRegistration<'a> {
    pub nim: &'a str,
    pub full_name: &'a str,
    pub major: &'a str,
    pub cohort_year: i32,
    pub whatsapp: &'a str,
    pub experience: Option<&'a str>,
    pub birth_day: Option<i32>,
    pub birth_month: Option<i32>,
    pub agree: bool,
}

pub fn validate(
    raw: &RawRegistration<'_>,
    now: OffsetDateTime,
) -> Result<CleanRegistration, AppError> {
    if !raw.agree {
        return Err(AppError::InvalidInput(
            "Centang persetujuan penggunaan data dulu.",
        ));
    }
    let full_name = clean_text(raw.full_name, 2, 100, "Nama lengkap 2–100 karakter.")?;
    let nim = clean_nim(raw.nim)?;
    let major = clean_text(raw.major, 2, 100, "Jurusan 2–100 karakter.")?;
    let max_year = now.year() + 1;
    if !(2000..=max_year).contains(&raw.cohort_year) {
        return Err(AppError::InvalidInput("Angkatan tidak valid."));
    }
    let whatsapp = clean_whatsapp(raw.whatsapp)?;
    let experience = match raw.experience.map(str::trim) {
        None | Some("") => None,
        Some(text) if text.chars().count() > MAX_EXPERIENCE => {
            return Err(AppError::InvalidInput(
                "Pengalaman paling banyak 1.000 karakter.",
            ));
        }
        Some(text) => Some(text.replace("\r\n", "\n")),
    };
    let birthday = birthday::clean(raw.birth_day, raw.birth_month)?;
    Ok(CleanRegistration {
        nim,
        full_name,
        major,
        // Aman: sudah dibatasi 2000..=tahun depan.
        cohort_year: raw.cohort_year as i16,
        whatsapp,
        experience,
        birthday,
    })
}

/// Pendaftaran buka bila kedua tanggal terisi dan `opens_at <= now < closes_at`.
pub fn is_open(
    opens_at: Option<OffsetDateTime>,
    closes_at: Option<OffsetDateTime>,
    now: OffsetDateTime,
) -> bool {
    matches!((opens_at, closes_at), (Some(o), Some(c)) if o <= now && now < c)
}

/// Nama periode 1–20 karakter; tanggal kosong berdua atau terisi berdua dengan tutup sesudah buka.
pub fn validate_period(
    name: &str,
    opens_at: Option<OffsetDateTime>,
    closes_at: Option<OffsetDateTime>,
) -> Result<String, AppError> {
    let name = clean_text(name, 1, 20, "Nama periode 1–20 karakter, misalnya 2027.")?;
    match (opens_at, closes_at) {
        (None, None) => Ok(name),
        (Some(o), Some(c)) if c > o => Ok(name),
        (Some(_), Some(_)) => Err(AppError::InvalidInput(
            "Tanggal tutup harus sesudah tanggal buka.",
        )),
        _ => Err(AppError::InvalidInput(
            "Isi tanggal buka dan tutup berdua, atau kosongkan keduanya.",
        )),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use time::macros::datetime;

    #[test]
    fn nim_hanya_angka() {
        assert_eq!(clean_nim(" 1217 0500 01 ").unwrap(), "1217050001");
        assert!(clean_nim("1234567").is_err());
        assert!(clean_nim("12345678a").is_err());
        assert!(clean_nim("1234567890123456").is_err());
    }

    #[test]
    fn whatsapp_dirapikan_ke_62() {
        for raw in [
            "0812-3456-7890",
            "+62 812 3456 7890",
            "6281234567890",
            "812.3456.7890",
        ] {
            assert_eq!(clean_whatsapp(raw).unwrap(), "6281234567890", "{raw}");
        }
        assert!(clean_whatsapp("021 555 1234").is_err());
        assert!(clean_whatsapp("0812").is_err());
        assert!(clean_whatsapp("0812abc34567").is_err());
    }

    fn raw<'a>() -> RawRegistration<'a> {
        RawRegistration {
            nim: "0000000001",
            full_name: "  Peserta   Contoh ",
            major: "Jurusan Contoh",
            cohort_year: 2026,
            whatsapp: "080000000000",
            experience: Some("  "),
            birth_day: None,
            birth_month: None,
            agree: true,
        }
    }

    #[test]
    fn isian_dirapikan_dan_dicek() {
        let now = datetime!(2026-12-03 10:00 UTC);
        let clean = validate(&raw(), now).unwrap();
        assert_eq!(clean.full_name, "Peserta Contoh");
        assert_eq!(clean.experience, None);
        assert_eq!(clean.whatsapp, "6280000000000");

        let mut r = raw();
        r.agree = false;
        assert!(validate(&r, now).is_err());
        let mut r = raw();
        r.cohort_year = 2028;
        assert!(validate(&r, now).is_err());
        let mut r = raw();
        r.full_name = "A";
        assert!(validate(&r, now).is_err());
        let long = "x".repeat(MAX_EXPERIENCE + 1);
        let mut r = raw();
        r.experience = Some(&long);
        assert!(validate(&r, now).is_err());
    }

    #[test]
    fn masa_pendaftaran() {
        let o = Some(datetime!(2027-01-01 00:00 +7));
        let c = Some(datetime!(2027-02-01 00:00 +7));
        assert!(!is_open(o, c, datetime!(2026-12-31 16:59 UTC)));
        assert!(is_open(o, c, datetime!(2026-12-31 17:00 UTC)));
        assert!(!is_open(o, c, datetime!(2027-01-31 17:00 UTC)));
        assert!(!is_open(None, None, datetime!(2027-01-10 00:00 UTC)));
    }

    #[test]
    fn periode_dicek() {
        let o = Some(datetime!(2027-01-01 00:00 UTC));
        let c = Some(datetime!(2027-02-01 00:00 UTC));
        assert_eq!(validate_period(" 2027 ", o, c).unwrap(), "2027");
        assert!(validate_period("2027", None, None).is_ok());
        assert!(validate_period("2027", c, o).is_err());
        assert!(validate_period("2027", o, None).is_err());
        assert!(validate_period("", None, None).is_err());
    }
}
