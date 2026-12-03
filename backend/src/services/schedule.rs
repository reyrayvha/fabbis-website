//! Aturan isian jadwal latihan (docs/API.md, "Jadwal latihan").

use serde::Serializer;
use time::Time;

use crate::error::AppError;

/// Baca jam `HH:MM` (00:00–23:59).
pub fn parse_hhmm(raw: &str) -> Result<Time, AppError> {
    let invalid = || AppError::InvalidInput("Jam harus berformat JJ:MM, misalnya 16:00.");
    let (h, m) = raw.trim().split_once(':').ok_or_else(invalid)?;
    if h.is_empty() || h.len() > 2 || m.len() != 2 {
        return Err(invalid());
    }
    let h: u8 = h.parse().map_err(|_| invalid())?;
    let m: u8 = m.parse().map_err(|_| invalid())?;
    Time::from_hms(h, m, 0).map_err(|_| invalid())
}

/// Tulis jam sebagai `HH:MM` di balasan JSON.
pub fn serialize_hhmm<S: Serializer>(t: &Time, s: S) -> Result<S::Ok, S::Error> {
    s.serialize_str(&format!("{:02}:{:02}", t.hour(), t.minute()))
}

pub struct CleanSchedule {
    pub day_of_week: i16,
    pub starts_at: Time,
    pub ends_at: Time,
    pub location: String,
    pub note: Option<String>,
}

pub fn validate(
    day_of_week: i16,
    starts_at: Time,
    ends_at: Time,
    location: &str,
    note: Option<&str>,
) -> Result<CleanSchedule, AppError> {
    if !(1..=7).contains(&day_of_week) {
        return Err(AppError::InvalidInput("Hari tidak valid."));
    }
    if ends_at <= starts_at {
        return Err(AppError::InvalidInput(
            "Jam selesai harus sesudah jam mulai.",
        ));
    }
    let location = location.split_whitespace().collect::<Vec<_>>().join(" ");
    if location.is_empty() || location.chars().count() > 100 {
        return Err(AppError::InvalidInput(
            "Lokasi wajib diisi, paling banyak 100 karakter.",
        ));
    }
    let note = note
        .map(|n| n.split_whitespace().collect::<Vec<_>>().join(" "))
        .filter(|n| !n.is_empty());
    if note.as_ref().is_some_and(|n| n.chars().count() > 60) {
        return Err(AppError::InvalidInput("Catatan paling banyak 60 karakter."));
    }
    Ok(CleanSchedule {
        day_of_week,
        starts_at,
        ends_at,
        location,
        note,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use time::macros::time;

    #[test]
    fn jam_dibaca() {
        assert_eq!(parse_hhmm("16:00").unwrap(), time!(16:00));
        assert_eq!(parse_hhmm(" 7:30 ").unwrap(), time!(7:30));
        for bad in ["24:00", "16:60", "1600", "16:0", "ab:cd", ":30", ""] {
            assert!(parse_hhmm(bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn isian_dicek() {
        let ok = validate(1, time!(16:00), time!(18:00), "  GOR   Kampus ", Some(" ")).unwrap();
        assert_eq!(ok.location, "GOR Kampus");
        assert_eq!(ok.note, None);
        assert!(validate(0, time!(16:00), time!(18:00), "GOR", None).is_err());
        assert!(validate(8, time!(16:00), time!(18:00), "GOR", None).is_err());
        assert!(validate(1, time!(18:00), time!(18:00), "GOR", None).is_err());
        assert!(validate(1, time!(16:00), time!(18:00), " ", None).is_err());
        let long = "x".repeat(61);
        assert!(validate(1, time!(16:00), time!(18:00), "GOR", Some(&long)).is_err());
    }
}
