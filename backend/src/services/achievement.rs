//! Aturan kejuaraan dan prestasi (docs/API.md, "Kejuaraan dan prestasi").

use time::{Date, macros::format_description};

use crate::{error::AppError, services::registration::clean_text};

/// Paling banyak anggota per prestasi.
pub const MAX_MEMBERS: usize = 30;
pub const DESCRIPTION_MAX: usize = 1000;

pub fn clean_title(raw: &str) -> Result<String, AppError> {
    clean_text(
        raw,
        2,
        80,
        "Gelar prestasi 2–80 karakter, misalnya Juara 1.",
    )
}

pub fn clean_competition(raw: &str) -> Result<String, AppError> {
    clean_text(raw, 2, 120, "Nama kejuaraan 2–120 karakter.")
}

/// Tanggal `YYYY-MM-DD` dari 1980 sampai `today` (prestasi sudah terjadi).
pub fn parse_date(raw: &str, today: Date) -> Result<Date, AppError> {
    let date =
        Date::parse(raw.trim(), format_description!("[year]-[month]-[day]")).map_err(|_| {
            AppError::InvalidInput("Tanggal harus berformat TTTT-BB-HH, misalnya 2026-11-30.")
        })?;
    if date.year() < 1980 || date > today {
        return Err(AppError::InvalidInput(
            "Tanggal prestasi dari 1980 sampai hari ini.",
        ));
    }
    Ok(date)
}

/// Keterangan: spasi di ujung dibuang, kosong menjadi `None`, paling banyak 1000 karakter.
pub fn clean_description(raw: Option<&str>) -> Result<Option<String>, AppError> {
    let text = raw.map(str::trim).filter(|t| !t.is_empty());
    match text {
        Some(t) if t.chars().count() > DESCRIPTION_MAX => Err(AppError::InvalidInput(
            "Keterangan paling banyak 1000 karakter.",
        )),
        Some(t) => Ok(Some(t.replace("\r\n", "\n"))),
        None => Ok(None),
    }
}

/// Anggota: ganda dibuang (urutan pertama dipertahankan), paling banyak 30.
pub fn clean_members(ids: &[i64]) -> Result<Vec<i64>, AppError> {
    let mut out: Vec<i64> = Vec::with_capacity(ids.len());
    for &id in ids {
        if !out.contains(&id) {
            out.push(id);
        }
    }
    if out.len() > MAX_MEMBERS {
        return Err(AppError::InvalidInput(
            "Paling banyak 30 anggota per prestasi.",
        ));
    }
    Ok(out)
}

/// Judul berita yang dibuatkan dari prestasi: "{gelar} {kejuaraan}", paling banyak 200 karakter
/// (batas judul berita).
pub fn news_title(title: &str, competition: &str) -> String {
    let full = format!("{title} {competition}");
    full.chars()
        .take(crate::services::news::TITLE_MAX)
        .collect::<String>()
        .trim_end()
        .to_owned()
}

/// Isi berita draf: keterangan prestasi, atau satu kalimat bawaan bila keterangan kosong.
pub fn news_body(title: &str, competition: &str, description: Option<&str>) -> String {
    match description {
        Some(d) => d.to_owned(),
        None => format!("FABBIS meraih {title} di {competition}."),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use time::macros::date;

    #[test]
    fn tanggal() {
        let today = date!(2026 - 12 - 04);
        assert_eq!(
            parse_date(" 2026-11-30 ", today).unwrap(),
            date!(2026 - 11 - 30)
        );
        assert!(parse_date("2026-12-04", today).is_ok());
        assert!(parse_date("2026-12-05", today).is_err(), "masa depan");
        assert!(parse_date("1979-12-31", today).is_err());
        assert!(parse_date("30-11-2026", today).is_err());
    }

    #[test]
    fn isian_teks() {
        assert_eq!(clean_title("  Juara   1 ").unwrap(), "Juara 1");
        assert!(clean_title("J").is_err());
        assert!(clean_competition(&"a".repeat(121)).is_err());
        assert_eq!(clean_description(Some("  ")).unwrap(), None);
        assert_eq!(
            clean_description(Some(" Baris satu\r\nBaris dua ")).unwrap(),
            Some("Baris satu\nBaris dua".to_owned())
        );
        assert!(clean_description(Some(&"a".repeat(1001))).is_err());
    }

    #[test]
    fn anggota() {
        assert_eq!(clean_members(&[3, 1, 3, 2]).unwrap(), vec![3, 1, 2]);
        let many: Vec<i64> = (1..=31).collect();
        assert!(clean_members(&many).is_err());
    }

    #[test]
    fn berita_dari_prestasi() {
        assert_eq!(
            news_title("Juara 1", "Liga Basket Kampus 2026"),
            "Juara 1 Liga Basket Kampus 2026"
        );
        let long = news_title(&"a".repeat(80), &"b".repeat(120));
        assert_eq!(long.chars().count(), 200);
        assert_eq!(
            news_body("Juara 1", "Liga Kampus", None),
            "FABBIS meraih Juara 1 di Liga Kampus."
        );
        assert_eq!(
            news_body("Juara 1", "Liga Kampus", Some("Cerita.")),
            "Cerita."
        );
    }
}
