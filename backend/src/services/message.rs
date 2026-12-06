//! Aturan pesan dan kesan (docs/API.md, "Pesan dan kesan").

use crate::{
    error::AppError,
    services::{
        member::{optional, year},
        registration::clean_text,
    },
};

/// Paling banyak pesan yang dikirim ke situs.
pub const PUBLIC_LIMIT: i64 = 100;

#[derive(Debug)]
pub struct CleanMessage {
    pub full_name: String,
    pub cohort_year: Option<i16>,
    pub message: String,
}

/// Isian dari formulir berupa teks; angkatan kosong boleh. `current_year` untuk batas tahun depan.
pub fn validate(
    full_name: &str,
    cohort_year: Option<&str>,
    message: &str,
    current_year: i32,
) -> Result<CleanMessage, AppError> {
    const BAD_YEAR: AppError = AppError::InvalidInput("Angkatan tidak valid.");
    let full_name = clean_text(full_name, 2, 60, "Nama 2–60 karakter.")?;
    let cohort = optional(cohort_year)
        .map(|y| y.parse::<i32>().map_err(|_| BAD_YEAR))
        .transpose()?;
    let cohort_year = year(cohort, current_year + 1, "Angkatan tidak valid.")?;
    let message = clean_text(message, 10, 280, "Pesan 10–280 karakter.")?;
    Ok(CleanMessage {
        full_name,
        cohort_year,
        message,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn isian_dirapikan() {
        let m = validate(
            "  Alumni   Contoh ",
            Some(" 2015 "),
            " Terima\n\nkasih  FABBIS! ",
            2026,
        )
        .unwrap();
        assert_eq!(m.full_name, "Alumni Contoh");
        assert_eq!(m.cohort_year, Some(2015));
        assert_eq!(m.message, "Terima kasih FABBIS!");
        assert_eq!(
            validate("Nama", Some(" "), "Pesan yang cukup.", 2026)
                .unwrap()
                .cohort_year,
            None
        );
        assert_eq!(
            validate("Nama", None, "Pesan yang cukup.", 2026)
                .unwrap()
                .cohort_year,
            None
        );
    }

    #[test]
    fn isian_dicek() {
        let ok = "Pesan yang cukup.";
        assert!(validate("A", None, ok, 2026).is_err());
        assert!(validate("Nama", Some("dua ribu"), ok, 2026).is_err());
        assert!(validate("Nama", Some("1970"), ok, 2026).is_err());
        assert!(validate("Nama", Some("2028"), ok, 2026).is_err());
        assert!(validate("Nama", Some("2027"), ok, 2026).is_ok());
        assert!(validate("Nama", None, "Pendek", 2026).is_err());
        assert!(validate("Nama", None, &"é".repeat(280), 2026).is_ok());
        assert!(validate("Nama", None, &"é".repeat(281), 2026).is_err());
    }
}
