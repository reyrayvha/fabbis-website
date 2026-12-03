//! Aturan foto unggahan: jenis dikenali dari isi file (bukan nama atau header dari browser),
//! batas ukuran, dan nama file acak.

use time::OffsetDateTime;

pub const MAX_BYTES: usize = 5 * 1024 * 1024;

pub struct ImageKind {
    pub mime: &'static str,
    pub ext: &'static str,
}

/// Kenali JPEG, PNG, atau WebP dari beberapa byte pertama ("magic bytes").
pub fn detect(bytes: &[u8]) -> Option<ImageKind> {
    if bytes.starts_with(&[0xFF, 0xD8, 0xFF]) {
        Some(ImageKind {
            mime: "image/jpeg",
            ext: "jpg",
        })
    } else if bytes.starts_with(&[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A]) {
        Some(ImageKind {
            mime: "image/png",
            ext: "png",
        })
    } else if bytes.len() >= 12 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WEBP" {
        Some(ImageKind {
            mime: "image/webp",
            ext: "webp",
        })
    } else {
        None
    }
}

/// Contoh: `2026/12/3f9a...c1.jpg`. Nama acak 32 karakter, jadi tidak bisa ditebak atau bentrok.
pub fn new_file_path(now: OffsetDateTime, ext: &str) -> Result<String, getrandom::Error> {
    let mut bytes = [0u8; 16];
    getrandom::fill(&mut bytes)?;
    let name: String = bytes.iter().map(|b| format!("{b:02x}")).collect();
    Ok(format!(
        "{}/{:02}/{name}.{ext}",
        now.year(),
        u8::from(now.month())
    ))
}

/// Path dari alamat `/api/media/...` hanya boleh huruf kecil, angka, `/`, `.`, `-`,
/// dan tidak boleh naik folder (`..`). Pemeriksaan kedua setelah pencocokan dengan database.
pub fn is_safe_path(path: &str) -> bool {
    !path.is_empty()
        && !path.contains("..")
        && !path.starts_with('/')
        && path
            .chars()
            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || matches!(c, '/' | '.' | '-'))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn jenis_dikenali_dari_isi() {
        assert_eq!(detect(&[0xFF, 0xD8, 0xFF, 0xE0]).unwrap().ext, "jpg");
        assert_eq!(detect(b"\x89PNG\r\n\x1a\n....").unwrap().mime, "image/png");
        assert_eq!(detect(b"RIFF\0\0\0\0WEBPVP8 ").unwrap().ext, "webp");
        assert!(detect(b"GIF89a").is_none());
        assert!(detect(b"<svg xmlns=").is_none());
        assert!(detect(b"").is_none());
    }

    #[test]
    fn nama_file_acak_dalam_folder_bulan() {
        let now = time::macros::datetime!(2026-12-03 10:00 UTC);
        let p = new_file_path(now, "jpg").unwrap();
        assert!(p.starts_with("2026/12/") && p.ends_with(".jpg"));
        assert_eq!(p.len(), "2026/12/".len() + 32 + ".jpg".len());
        assert!(is_safe_path(&p));
    }

    #[test]
    fn path_berbahaya_ditolak() {
        assert!(!is_safe_path("../.env"));
        assert!(!is_safe_path("/etc/passwd"));
        assert!(!is_safe_path("2026/12/A.jpg"));
        assert!(!is_safe_path("2026\\12\\a.jpg"));
        assert!(!is_safe_path(""));
    }
}
