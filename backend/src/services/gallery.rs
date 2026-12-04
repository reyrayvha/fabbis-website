//! Aturan galeri per kegiatan (docs/API.md, "Galeri per kegiatan").

use serde::Serializer;
use time::{Date, Duration, macros::format_description};

use crate::error::AppError;

pub const TITLE_MAX: usize = 120;
pub const CAPTION_MAX: usize = 200;
/// Batas foto per album, supaya satu halaman album tetap ringan.
pub const MAX_PHOTOS: i64 = 100;
/// Jumlah foto coverflow Beranda dan batas per album di dalamnya.
pub const HIGHLIGHT_TOTAL: i64 = 9;
pub const HIGHLIGHT_PER_ALBUM: i64 = 3;

const DATE_FORMAT: &[time::format_description::FormatItem<'static>] =
    format_description!("[year]-[month]-[day]");

/// Baca tanggal `YYYY-MM-DD`. Tidak boleh lebih dari satu tahun setelah `today`.
pub fn parse_activity_date(raw: &str, today: Date) -> Result<Date, AppError> {
    let date = Date::parse(raw.trim(), DATE_FORMAT).map_err(|_| {
        AppError::InvalidInput("Tanggal kegiatan harus berformat TTTT-BB-HH, misalnya 2027-01-10.")
    })?;
    if date > today + Duration::days(366) {
        return Err(AppError::InvalidInput(
            "Tanggal kegiatan paling jauh satu tahun ke depan.",
        ));
    }
    Ok(date)
}

/// Tulis tanggal sebagai `YYYY-MM-DD` di balasan JSON.
pub fn serialize_date<S: Serializer>(d: &Date, s: S) -> Result<S::Ok, S::Error> {
    s.serialize_str(&format!(
        "{:04}-{:02}-{:02}",
        d.year(),
        u8::from(d.month()),
        d.day()
    ))
}

/// Judul album: spasi dirapikan, 1–120 karakter.
pub fn clean_title(raw: &str) -> Result<String, AppError> {
    let title = raw.split_whitespace().collect::<Vec<_>>().join(" ");
    let len = title.chars().count();
    if len == 0 || len > TITLE_MAX {
        return Err(AppError::InvalidInput(
            "Judul album wajib diisi, maksimal 120 karakter.",
        ));
    }
    Ok(title)
}

/// Keterangan foto: kosong menjadi `None`, paling banyak 200 karakter.
pub fn clean_caption(raw: Option<&str>) -> Result<Option<String>, AppError> {
    let caption = raw
        .map(|c| c.split_whitespace().collect::<Vec<_>>().join(" "))
        .filter(|c| !c.is_empty());
    if caption
        .as_ref()
        .is_some_and(|c| c.chars().count() > CAPTION_MAX)
    {
        return Err(AppError::InvalidInput(
            "Keterangan foto paling banyak 200 karakter.",
        ));
    }
    Ok(caption)
}

/// Urutan baru harus memuat semua foto album tepat sekali.
pub fn check_order(current: &[i64], requested: &[i64]) -> Result<(), AppError> {
    let mut a = current.to_vec();
    let mut b = requested.to_vec();
    a.sort_unstable();
    b.sort_unstable();
    if a == b {
        Ok(())
    } else {
        Err(AppError::InvalidInput(
            "Urutan harus berisi semua foto album, masing-masing satu kali.",
        ))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use time::macros::date;

    #[test]
    fn tanggal_dibaca_dan_dibatasi() {
        let today = date!(2026 - 12 - 04);
        assert_eq!(
            parse_activity_date(" 2026-11-30 ", today).unwrap(),
            date!(2026 - 11 - 30)
        );
        assert!(parse_activity_date("2027-12-05", today).is_ok());
        assert!(parse_activity_date("2028-01-01", today).is_err());
        assert!(parse_activity_date("2026-02-30", today).is_err());
        assert!(parse_activity_date("30-11-2026", today).is_err());
        assert!(parse_activity_date("", today).is_err());
    }

    #[test]
    fn tanggal_ditulis_dengan_nol_di_depan() {
        let mut out = Vec::new();
        let mut ser = serde_json::Serializer::new(&mut out);
        serialize_date(&date!(2027 - 01 - 05), &mut ser).unwrap();
        assert_eq!(String::from_utf8(out).unwrap(), "\"2027-01-05\"");
    }

    #[test]
    fn judul_dan_keterangan_dirapikan() {
        assert_eq!(
            clean_title("  Sparring   vs  Kampus ").unwrap(),
            "Sparring vs Kampus"
        );
        assert!(clean_title("   ").is_err());
        assert!(clean_title(&"a".repeat(121)).is_err());
        assert_eq!(clean_caption(Some("  ")).unwrap(), None);
        assert_eq!(clean_caption(None).unwrap(), None);
        assert_eq!(
            clean_caption(Some(" Tembakan  tiga ")).unwrap().as_deref(),
            Some("Tembakan tiga")
        );
        assert!(clean_caption(Some(&"a".repeat(201))).is_err());
    }

    #[test]
    fn urutan_harus_lengkap() {
        assert!(check_order(&[1, 2, 3], &[3, 1, 2]).is_ok());
        assert!(check_order(&[1, 2, 3], &[1, 2]).is_err());
        assert!(check_order(&[1, 2, 3], &[1, 2, 2, 3]).is_err());
        assert!(check_order(&[1, 2], &[1, 9]).is_err());
        assert!(check_order(&[], &[]).is_ok());
    }
}
