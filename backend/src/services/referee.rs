//! Aturan permintaan wasit (docs/API.md, "Permintaan wasit").

use time::{Date, Duration, macros::format_description};

use crate::{
    error::AppError,
    services::registration::{clean_text, clean_whatsapp},
};

/// Kunci tarif di tabel `site_settings`.
pub const FEE_KEY: &str = "referee_fee";
/// Dipakai bila kunci tarif hilang dari database.
pub const DEFAULT_FEE: i32 = 35_000;
const FEE_MIN: i32 = 1_000;
const FEE_MAX: i32 = 1_000_000;
/// Tanggal acara paling cepat sekian hari dari hari ini, supaya Pembinaan sempat mencari wasit.
pub const MIN_DAYS_AHEAD: i64 = 3;
const MAX_DAYS_AHEAD: i64 = 365;
const NOTES_MAX: usize = 500;

pub struct RawRequest<'a> {
    pub requester_name: &'a str,
    pub organization: &'a str,
    pub whatsapp: &'a str,
    pub event_name: &'a str,
    pub event_date: &'a str,
    pub location: &'a str,
    pub match_count: i64,
    pub referees_per_match: i64,
    pub notes: Option<&'a str>,
}

#[derive(Debug)]
pub struct CleanRequest {
    pub requester_name: String,
    pub organization: String,
    pub whatsapp: String,
    pub event_name: String,
    pub event_date: Date,
    pub location: String,
    pub match_count: i16,
    pub referees_per_match: i16,
    pub notes: Option<String>,
}

fn parse_event_date(raw: &str, today: Date) -> Result<Date, AppError> {
    let date =
        Date::parse(raw.trim(), format_description!("[year]-[month]-[day]")).map_err(|_| {
            AppError::InvalidInput("Tanggal acara harus berformat TTTT-BB-HH, misalnya 2026-12-20.")
        })?;
    if date < today + Duration::days(MIN_DAYS_AHEAD) {
        return Err(AppError::InvalidInput(
            "Tanggal acara minimal 3 hari dari hari ini.",
        ));
    }
    if date > today + Duration::days(MAX_DAYS_AHEAD) {
        return Err(AppError::InvalidInput(
            "Tanggal acara paling lambat 1 tahun dari hari ini.",
        ));
    }
    Ok(date)
}

fn clean_notes(raw: Option<&str>) -> Result<Option<String>, AppError> {
    match raw.map(str::trim).filter(|t| !t.is_empty()) {
        Some(t) if t.chars().count() > NOTES_MAX => Err(AppError::InvalidInput(
            "Catatan paling banyak 500 karakter.",
        )),
        Some(t) => Ok(Some(t.replace("\r\n", "\n"))),
        None => Ok(None),
    }
}

pub fn validate(raw: &RawRequest<'_>, today: Date) -> Result<CleanRequest, AppError> {
    let requester_name = clean_text(raw.requester_name, 2, 60, "Nama pemohon 2–60 karakter.")?;
    let organization = clean_text(raw.organization, 2, 100, "Instansi 2–100 karakter.")?;
    let whatsapp = clean_whatsapp(raw.whatsapp)?;
    let event_name = clean_text(raw.event_name, 2, 100, "Nama acara 2–100 karakter.")?;
    let event_date = parse_event_date(raw.event_date, today)?;
    let location = clean_text(raw.location, 2, 150, "Lokasi 2–150 karakter.")?;
    if !(1..=50).contains(&raw.match_count) {
        return Err(AppError::InvalidInput("Jumlah match 1–50."));
    }
    if !(1..=5).contains(&raw.referees_per_match) {
        return Err(AppError::InvalidInput("Wasit per match 1–5."));
    }
    Ok(CleanRequest {
        requester_name,
        organization,
        whatsapp,
        event_name,
        event_date,
        location,
        // Aman: sudah dibatasi di atas.
        match_count: raw.match_count as i16,
        referees_per_match: raw.referees_per_match as i16,
        notes: clean_notes(raw.notes)?,
    })
}

pub fn validate_fee(fee: i64) -> Result<i32, AppError> {
    if (i64::from(FEE_MIN)..=i64::from(FEE_MAX)).contains(&fee) {
        // Aman: sudah dibatasi di atas.
        Ok(fee as i32)
    } else {
        Err(AppError::InvalidInput("Tarif Rp1.000–Rp1.000.000."))
    }
}

/// Tarif tersimpan sebagai teks; nilai rusak kembali ke tarif bawaan.
pub fn parse_fee(stored: Option<&str>) -> i32 {
    stored
        .and_then(|v| v.trim().parse::<i32>().ok())
        .filter(|f| *f >= 0)
        .unwrap_or(DEFAULT_FEE)
}

pub fn total(match_count: i16, referees_per_match: i16, fee: i32) -> i32 {
    i32::from(match_count) * i32::from(referees_per_match) * fee
}

#[cfg(test)]
mod tests {
    use super::*;
    use time::macros::date;

    const TODAY: Date = date!(2026 - 12 - 06);

    fn raw<'a>(event_date: &'a str, matches: i64, refs: i64) -> RawRequest<'a> {
        RawRequest {
            requester_name: "  Pemohon   Contoh ",
            organization: "Himpunan Contoh",
            whatsapp: "0812 0000 0000",
            event_name: "Turnamen Contoh",
            event_date,
            location: "GOR Contoh",
            match_count: matches,
            referees_per_match: refs,
            notes: Some("  Mulai 08.00\r\nPutra  "),
        }
    }

    #[test]
    fn isian_dirapikan() {
        let c = validate(&raw("2026-12-09", 4, 2), TODAY).unwrap();
        assert_eq!(c.requester_name, "Pemohon Contoh");
        assert_eq!(c.whatsapp, "6281200000000");
        assert_eq!(c.notes.as_deref(), Some("Mulai 08.00\nPutra"));
        assert_eq!(total(c.match_count, c.referees_per_match, 35_000), 280_000);
    }

    #[test]
    fn batas_tanggal_dan_jumlah() {
        assert!(validate(&raw("2026-12-08", 1, 1), TODAY).is_err());
        assert!(validate(&raw("2026-12-09", 1, 1), TODAY).is_ok());
        assert!(validate(&raw("2027-12-06", 1, 1), TODAY).is_ok());
        assert!(validate(&raw("2027-12-07", 1, 1), TODAY).is_err());
        assert!(validate(&raw("09-12-2026", 1, 1), TODAY).is_err());
        assert!(validate(&raw("2026-12-20", 0, 1), TODAY).is_err());
        assert!(validate(&raw("2026-12-20", 51, 1), TODAY).is_err());
        assert!(validate(&raw("2026-12-20", 50, 6), TODAY).is_err());
        assert!(validate(&raw("2026-12-20", 50, 5), TODAY).is_ok());
    }

    #[test]
    fn tarif() {
        assert!(validate_fee(999).is_err());
        assert_eq!(validate_fee(35_000).unwrap(), 35_000);
        assert!(validate_fee(1_000_001).is_err());
        assert_eq!(parse_fee(Some("40000")), 40_000);
        assert_eq!(parse_fee(Some("rusak")), DEFAULT_FEE);
        assert_eq!(parse_fee(None), DEFAULT_FEE);
    }
}
