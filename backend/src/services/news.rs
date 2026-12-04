//! Aturan berita: slug dari judul dan pemeriksaan isian.

use crate::{
    error::AppError,
    repositories::news::{ActivityStatus, NewsType},
};

pub const TITLE_MAX: usize = 200;
pub const BODY_MAX: usize = 50_000;
const SLUG_MAX: usize = 80;

/// "Juara 1 Piala Rektor 2026!" menjadi "juara-1-piala-rektor-2026".
pub fn slugify(title: &str) -> String {
    slugify_or(title, "berita")
}

/// Seperti `slugify`, dengan slug cadangan sendiri bila judul tidak berisi huruf atau angka.
/// Dipakai juga oleh album galeri.
pub fn slugify_or(title: &str, fallback: &str) -> String {
    let mut slug = String::new();
    for c in title.chars() {
        if c.is_ascii_alphanumeric() {
            slug.push(c.to_ascii_lowercase());
        } else if !slug.is_empty() && !slug.ends_with('-') {
            slug.push('-');
        }
    }
    let mut slug: String = slug.chars().take(SLUG_MAX).collect();
    while slug.ends_with('-') {
        slug.pop();
    }
    if slug.is_empty() {
        fallback.to_owned()
    } else {
        slug
    }
}

/// Pilih `base`, atau `base-2`, `base-3`, dan seterusnya yang belum dipakai.
pub fn next_free_slug(base: &str, taken: &[String]) -> String {
    if !taken.iter().any(|t| t == base) {
        return base.to_owned();
    }
    (2..)
        .map(|n| format!("{base}-{n}"))
        .find(|candidate| !taken.iter().any(|t| t == candidate))
        .expect("selalu ada nomor yang kosong")
}

pub struct CleanNews {
    pub title: String,
    pub body: String,
}

/// Rapikan dan periksa isian berita. Baris Windows (`\r\n`) disamakan menjadi `\n`.
pub fn validate(
    title: &str,
    body: &str,
    news_type: NewsType,
    activity_status: Option<ActivityStatus>,
) -> Result<CleanNews, AppError> {
    let title = title.trim();
    let title_len = title.chars().count();
    if title_len == 0 || title_len > TITLE_MAX {
        return Err(AppError::InvalidInput(
            "Judul wajib diisi, maksimal 200 karakter.",
        ));
    }

    let body = body.replace("\r\n", "\n");
    let body = body.trim();
    let body_len = body.chars().count();
    if body_len == 0 || body_len > BODY_MAX {
        return Err(AppError::InvalidInput(
            "Isi berita wajib diisi, maksimal 50.000 karakter.",
        ));
    }

    match (news_type, activity_status) {
        (NewsType::Umum, Some(_)) => Err(AppError::InvalidInput(
            "Berita umum tidak memakai status kegiatan.",
        )),
        (NewsType::Lomba | NewsType::Sparring, None) => Err(AppError::InvalidInput(
            "Berita lomba dan sparring wajib punya status kegiatan.",
        )),
        _ => Ok(CleanNews {
            title: title.to_owned(),
            body: body.to_owned(),
        }),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn slug_dari_judul() {
        assert_eq!(
            slugify("Juara 1 Piala Rektor 2026!"),
            "juara-1-piala-rektor-2026"
        );
        assert_eq!(slugify("  --Sparring vs. UNPAD--  "), "sparring-vs-unpad");
        assert_eq!(slugify("Café & Bola"), "caf-bola");
        assert_eq!(slugify("!!!"), "berita");
        assert!(slugify(&"a".repeat(300)).len() <= 80);
    }

    #[test]
    fn slug_bentrok_diberi_angka() {
        let taken = vec!["latihan".to_owned(), "latihan-2".to_owned()];
        assert_eq!(next_free_slug("latihan", &taken), "latihan-3");
        assert_eq!(next_free_slug("baru", &taken), "baru");
    }

    #[test]
    fn isian_diperiksa() {
        assert!(validate("Judul", "Isi", NewsType::Umum, None).is_ok());
        assert!(validate(" ", "Isi", NewsType::Umum, None).is_err());
        assert!(validate("Judul", "  ", NewsType::Umum, None).is_err());
        assert!(validate("Judul", "Isi", NewsType::Lomba, None).is_err());
        assert!(
            validate(
                "Judul",
                "Isi",
                NewsType::Umum,
                Some(ActivityStatus::Selesai)
            )
            .is_err()
        );
        let ok = validate(
            "  Judul  ",
            "a\r\n\r\nb ",
            NewsType::Sparring,
            Some(ActivityStatus::Selesai),
        )
        .unwrap();
        assert_eq!(ok.title, "Judul");
        assert_eq!(ok.body, "a\n\nb");
    }
}
