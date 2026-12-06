//! Template kartu ulang tahun buatan KOMINFO (docs/API.md, "Template kartu ulang tahun").
//! Template hanya gambar latar 1080×1920 dari Canva; foto, nama, dan tanggal ditaruh browser
//! di posisi tetap desain bawaan.

use crate::error::AppError;

pub const MAX_TEMPLATES: i64 = 20;
pub const ACTIVE_KEY: &str = "birthday_template_id";

pub fn clean_name(name: &str) -> Result<String, AppError> {
    let name = name.split_whitespace().collect::<Vec<_>>().join(" ");
    if name.is_empty() || name.chars().count() > 60 {
        return Err(AppError::InvalidInput(
            "Nama template 1 sampai 60 karakter.",
        ));
    }
    Ok(name)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn nama() {
        assert_eq!(clean_name("  Story   Merah ").unwrap(), "Story Merah");
        assert!(clean_name("  ").is_err());
        assert!(clean_name(&"a".repeat(61)).is_err());
    }
}
