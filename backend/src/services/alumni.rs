//! Aturan isian alumni (docs/API.md, "Alumni dan demisioner").

use crate::{
    error::AppError,
    services::{
        member::{optional, year},
        registration::{clean_nim, clean_text, clean_whatsapp},
    },
};

/// Paling banyak baris per daftar di halaman publik `/alumni`.
pub const PUBLIC_LIMIT: i64 = 2000;

pub struct RawAlumnus<'a> {
    pub full_name: &'a str,
    pub cohort_year: Option<i32>,
    pub major: Option<&'a str>,
    pub graduation_year: Option<i32>,
    pub nim: Option<&'a str>,
    pub whatsapp: Option<&'a str>,
}

#[derive(Debug)]
pub struct CleanAlumnus {
    pub full_name: String,
    pub cohort_year: Option<i16>,
    pub major: Option<String>,
    pub graduation_year: Option<i16>,
    pub nim: Option<String>,
    pub whatsapp: Option<String>,
}

/// `current_year` dipakai untuk batas atas tahun (tahun depan).
pub fn validate(raw: &RawAlumnus<'_>, current_year: i32) -> Result<CleanAlumnus, AppError> {
    let full_name = clean_text(raw.full_name, 2, 100, "Nama lengkap 2–100 karakter.")?;
    let major = optional(raw.major)
        .map(|m| clean_text(m, 2, 100, "Jurusan 2–100 karakter."))
        .transpose()?;
    let nim = optional(raw.nim).map(clean_nim).transpose()?;
    let whatsapp = optional(raw.whatsapp).map(clean_whatsapp).transpose()?;
    let max = current_year + 1;
    let cohort_year = year(raw.cohort_year, max, "Angkatan tidak valid.")?;
    let graduation_year = year(raw.graduation_year, max, "Tahun lulus tidak valid.")?;
    if let (Some(c), Some(g)) = (cohort_year, graduation_year)
        && g < c
    {
        return Err(AppError::InvalidInput(
            "Tahun lulus tidak boleh sebelum angkatan.",
        ));
    }
    Ok(CleanAlumnus {
        full_name,
        cohort_year,
        major,
        graduation_year,
        nim,
        whatsapp,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn raw<'a>() -> RawAlumnus<'a> {
        RawAlumnus {
            full_name: " Alumni  Contoh ",
            cohort_year: Some(2015),
            major: Some("  "),
            graduation_year: Some(2019),
            nim: None,
            whatsapp: Some(""),
        }
    }

    #[test]
    fn hanya_nama_wajib() {
        let clean = validate(&raw(), 2026).unwrap();
        assert_eq!(clean.full_name, "Alumni Contoh");
        assert_eq!(clean.major, None);
        assert_eq!(clean.whatsapp, None);
        let r = RawAlumnus {
            full_name: "Alumni Lama",
            cohort_year: None,
            major: None,
            graduation_year: None,
            nim: None,
            whatsapp: None,
        };
        assert!(validate(&r, 2026).is_ok());
    }

    #[test]
    fn isian_salah_ditolak() {
        let mut r = raw();
        r.full_name = "A";
        assert!(validate(&r, 2026).is_err());
        let mut r = raw();
        r.major = Some("X");
        assert!(validate(&r, 2026).is_err());
        let mut r = raw();
        r.graduation_year = Some(2014);
        assert!(validate(&r, 2026).is_err(), "lulus sebelum angkatan");
        let mut r = raw();
        r.cohort_year = Some(2028);
        assert!(validate(&r, 2026).is_err());
        let mut r = raw();
        r.nim = Some("12ab");
        assert!(validate(&r, 2026).is_err());
    }
}
