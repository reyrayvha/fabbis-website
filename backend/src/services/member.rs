//! Aturan isian anggota dan atlet (docs/API.md, "Anggota dan atlet").

use crate::{
    error::AppError,
    services::{
        birthday::{self, Birthday},
        registration::{clean_nim, clean_text, clean_whatsapp},
    },
};

/// Tahun angkatan dan lulus paling awal. Alumni lama boleh dicatat.
pub const MIN_YEAR: i32 = 1980;

pub struct RawMember<'a> {
    pub nim: Option<&'a str>,
    pub full_name: &'a str,
    pub major: &'a str,
    pub cohort_year: Option<i32>,
    pub whatsapp: Option<&'a str>,
    pub graduation_year: Option<i32>,
    pub instagram: Option<&'a str>,
    pub tiktok: Option<&'a str>,
    pub birth_day: Option<i32>,
    pub birth_month: Option<i32>,
}

#[derive(Debug)]
pub struct CleanMember {
    pub nim: Option<String>,
    pub full_name: String,
    pub major: String,
    pub cohort_year: Option<i16>,
    pub whatsapp: Option<String>,
    pub graduation_year: Option<i16>,
    pub instagram: Option<String>,
    pub tiktok: Option<String>,
    pub birthday: Option<Birthday>,
}

/// Teks kosong atau hanya spasi dianggap tidak diisi.
pub(crate) fn optional(raw: Option<&str>) -> Option<&str> {
    raw.map(str::trim).filter(|s| !s.is_empty())
}

pub(crate) fn year(
    raw: Option<i32>,
    max: i32,
    error: &'static str,
) -> Result<Option<i16>, AppError> {
    match raw {
        None => Ok(None),
        // Aman: sudah dibatasi MIN_YEAR..=max, jauh di bawah batas i16.
        Some(y) if (MIN_YEAR..=max).contains(&y) => Ok(Some(y as i16)),
        Some(_) => Err(AppError::InvalidInput(error)),
    }
}

/// `current_year` dipakai untuk batas atas (tahun depan).
pub fn validate(raw: &RawMember<'_>, current_year: i32) -> Result<CleanMember, AppError> {
    let full_name = clean_text(raw.full_name, 2, 100, "Nama lengkap 2–100 karakter.")?;
    let major = clean_text(raw.major, 2, 100, "Jurusan 2–100 karakter.")?;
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
    let instagram = optional(raw.instagram)
        .map(|v| {
            clean_handle(
                v,
                "instagram.com/",
                1,
                30,
                "Username Instagram 1–30 karakter: huruf, angka, titik, atau garis bawah.",
            )
        })
        .transpose()?;
    let tiktok = optional(raw.tiktok)
        .map(|v| {
            clean_handle(
                v,
                "tiktok.com/",
                2,
                24,
                "Username TikTok 2–24 karakter: huruf, angka, titik, atau garis bawah.",
            )
        })
        .transpose()?;
    let birthday = birthday::clean(raw.birth_day, raw.birth_month)?;
    Ok(CleanMember {
        nim,
        full_name,
        major,
        cohort_year,
        whatsapp,
        graduation_year,
        instagram,
        tiktok,
        birthday,
    })
}

/// Username media sosial dari isian pengurus: boleh username, `@username`, atau tautan profil
/// (`https://www.instagram.com/username/?hl=id`). Hasilnya huruf kecil tanpa `@`.
pub fn clean_handle(
    raw: &str,
    domain: &str,
    min: usize,
    max: usize,
    error: &'static str,
) -> Result<String, AppError> {
    let mut v = raw.trim().to_lowercase();
    if let Some(at) = v.find(domain) {
        v = v[at + domain.len()..].to_string();
    }
    // Buang query, fragmen, dan sisa path ("username/reels").
    let v = v.split(['?', '#', '/']).next().unwrap_or("");
    let v = v.trim_start_matches('@');
    let valid = (min..=max).contains(&v.chars().count())
        && v.chars()
            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '.' || c == '_');
    if valid {
        Ok(v.to_string())
    } else {
        Err(AppError::InvalidInput(error))
    }
}

/// Nomor punggung 0–99 atau kosong.
pub fn check_jersey(number: Option<i16>) -> Result<(), AppError> {
    match number {
        Some(n) if !(0..=99).contains(&n) => Err(AppError::InvalidInput("Nomor punggung 0–99.")),
        _ => Ok(()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn raw<'a>() -> RawMember<'a> {
        RawMember {
            nim: Some("  "),
            full_name: " Anggota  Contoh ",
            major: "Jurusan Contoh",
            cohort_year: Some(2024),
            whatsapp: Some(""),
            graduation_year: None,
            instagram: Some(" "),
            tiktok: None,
            birth_day: None,
            birth_month: None,
        }
    }

    #[test]
    fn isian_kosong_jadi_null() {
        let clean = validate(&raw(), 2026).unwrap();
        assert_eq!(clean.full_name, "Anggota Contoh");
        assert_eq!(clean.nim, None);
        assert_eq!(clean.whatsapp, None);
        assert_eq!(clean.cohort_year, Some(2024));
    }

    #[test]
    fn nim_dan_whatsapp_dirapikan() {
        let mut r = raw();
        r.nim = Some("0000 0000 01");
        r.whatsapp = Some("0800-0000-0000");
        let clean = validate(&r, 2026).unwrap();
        assert_eq!(clean.nim.as_deref(), Some("0000000001"));
        assert_eq!(clean.whatsapp.as_deref(), Some("6280000000000"));
    }

    #[test]
    fn tahun_dicek() {
        let mut r = raw();
        r.cohort_year = Some(1979);
        assert!(validate(&r, 2026).is_err());
        let mut r = raw();
        r.cohort_year = Some(2028);
        assert!(validate(&r, 2026).is_err());
        let mut r = raw();
        r.graduation_year = Some(2023);
        assert!(validate(&r, 2026).is_err(), "lulus sebelum angkatan");
        let mut r = raw();
        r.cohort_year = None;
        r.graduation_year = Some(1995);
        assert!(validate(&r, 2026).is_ok());
    }

    #[test]
    fn media_sosial_dirapikan() {
        let mut r = raw();
        r.instagram = Some("https://www.instagram.com/Atlet.Contoh/?hl=id");
        r.tiktok = Some("@Atlet_Contoh");
        let clean = validate(&r, 2026).unwrap();
        assert_eq!(clean.instagram.as_deref(), Some("atlet.contoh"));
        assert_eq!(clean.tiktok.as_deref(), Some("atlet_contoh"));

        r.instagram = Some("@atlet.contoh");
        r.tiktok = Some("https://www.tiktok.com/@atlet.contoh?lang=id");
        let clean = validate(&r, 2026).unwrap();
        assert_eq!(clean.instagram.as_deref(), Some("atlet.contoh"));
        assert_eq!(clean.tiktok.as_deref(), Some("atlet.contoh"));

        let clean = validate(&raw(), 2026).unwrap();
        assert_eq!(clean.instagram, None, "spasi saja berarti kosong");
    }

    #[test]
    fn media_sosial_ditolak() {
        for bad in [
            "atlet contoh",
            "atlet-contoh",
            "<script>",
            "@",
            "a".repeat(31).as_str(),
        ] {
            let mut r = raw();
            r.instagram = Some(bad);
            assert!(validate(&r, 2026).is_err(), "instagram {bad}");
        }
        for bad in ["a", "a".repeat(25).as_str(), "tiktok.com/@"] {
            let mut r = raw();
            r.tiktok = Some(bad);
            assert!(validate(&r, 2026).is_err(), "tiktok {bad}");
        }
    }

    #[test]
    fn nomor_punggung() {
        assert!(check_jersey(None).is_ok());
        assert!(check_jersey(Some(0)).is_ok());
        assert!(check_jersey(Some(99)).is_ok());
        assert!(check_jersey(Some(100)).is_err());
        assert!(check_jersey(Some(-1)).is_err());
    }
}
