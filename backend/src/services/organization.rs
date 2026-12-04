//! Aturan isian unit dan jabatan (docs/API.md, "Unit, jabatan, dan pengurus").

use crate::{error::AppError, services::registration::clean_text};

pub const MAX_DESCRIPTION: usize = 1_000;

pub struct CleanUnit {
    pub short_name: String,
    pub name: String,
    pub description: String,
    pub main_duty: String,
}

pub fn validate_unit(
    short_name: &str,
    name: &str,
    description: &str,
    main_duty: &str,
) -> Result<CleanUnit, AppError> {
    let short_name = clean_text(short_name, 1, 20, "Nama pendek unit 1–20 karakter.")?;
    let name = clean_text(name, 1, 100, "Kepanjangan unit 1–100 karakter.")?;
    let main_duty = clean_text(main_duty, 0, 200, "Tugas utama paling banyak 200 karakter.")?;
    // Deskripsi boleh berparagraf: hanya ujungnya yang dirapikan.
    let description = description.trim().replace("\r\n", "\n");
    if description.chars().count() > MAX_DESCRIPTION {
        return Err(AppError::InvalidInput(
            "Deskripsi paling banyak 1.000 karakter.",
        ));
    }
    Ok(CleanUnit {
        short_name,
        name,
        description,
        main_duty,
    })
}

/// Nama jabatan 1–60 karakter, urutan 0–99.
pub fn validate_position(name: &str, sort_order: i16) -> Result<String, AppError> {
    if !(0..=99).contains(&sort_order) {
        return Err(AppError::InvalidInput("Urutan jabatan 0–99."));
    }
    clean_text(name, 1, 60, "Nama jabatan 1–60 karakter.")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn unit_dirapikan_dan_dicek() {
        let u = validate_unit(
            " PAO ",
            "Pengembangan  Aparatur",
            "  Baris satu\r\nBaris dua ",
            "",
        )
        .unwrap();
        assert_eq!(u.short_name, "PAO");
        assert_eq!(u.name, "Pengembangan Aparatur");
        assert_eq!(u.description, "Baris satu\nBaris dua");
        assert_eq!(u.main_duty, "");
        assert!(validate_unit("", "Nama", "", "").is_err());
        assert!(validate_unit(&"x".repeat(21), "Nama", "", "").is_err());
        let long = "x".repeat(MAX_DESCRIPTION + 1);
        assert!(validate_unit("PAO", "Nama", &long, "").is_err());
    }

    #[test]
    fn jabatan_dicek() {
        assert_eq!(
            validate_position(" Kepala  bidang ", 1).unwrap(),
            "Kepala bidang"
        );
        assert!(validate_position("", 1).is_err());
        assert!(validate_position("Kepala", 100).is_err());
        assert!(validate_position("Kepala", -1).is_err());
    }
}
