//! Aturan komentar berita (docs/API.md, "Komentar berita").

use crate::{error::AppError, services::registration::clean_text};

/// Paling banyak komentar disetujui yang dikirim untuk satu berita.
pub const PUBLIC_LIMIT: i64 = 200;

#[derive(Debug)]
pub struct CleanComment {
    pub author_name: String,
    pub body: String,
}

/// Rapikan isi: baris baru seragam, spasi di ujung baris dibuang, paling banyak dua baris kosong
/// berturut-turut, lalu panjang dihitung per karakter.
fn clean_body(raw: &str) -> Result<String, AppError> {
    let mut lines: Vec<&str> = Vec::new();
    let mut blank = 0;
    for line in raw.lines().map(str::trim_end) {
        if line.trim().is_empty() {
            blank += 1;
            if blank > 2 {
                continue;
            }
        } else {
            blank = 0;
        }
        lines.push(line);
    }
    let body = lines.join("\n").trim().to_owned();
    if (2..=1000).contains(&body.chars().count()) {
        Ok(body)
    } else {
        Err(AppError::InvalidInput("Komentar 2–1000 karakter."))
    }
}

pub fn validate(author_name: &str, body: &str) -> Result<CleanComment, AppError> {
    Ok(CleanComment {
        author_name: clean_text(author_name, 2, 60, "Nama 2–60 karakter.")?,
        body: clean_body(body)?,
    })
}

/// Isian jebakan bot: manusia tidak melihatnya, jadi isian yang terisi berarti bot.
pub fn is_bot(trap: Option<&str>) -> bool {
    trap.is_some_and(|t| !t.trim().is_empty())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn isi_dirapikan() {
        let c = validate(
            "  Penonton   Contoh ",
            "  Mantap!  \r\n\r\n\r\n\r\n\r\nLanjut  ",
        )
        .unwrap();
        assert_eq!(c.author_name, "Penonton Contoh");
        assert_eq!(c.body, "Mantap!\n\n\nLanjut");
    }

    #[test]
    fn panjang_dicek() {
        assert!(validate("A", "Isi").is_err());
        assert!(validate(&"a".repeat(61), "Isi").is_err());
        assert!(validate("Nama", " x ").is_err());
        assert!(validate("Nama", &"é".repeat(1000)).is_ok());
        assert!(validate("Nama", &"é".repeat(1001)).is_err());
    }

    #[test]
    fn jebakan_bot() {
        assert!(!is_bot(None));
        assert!(!is_bot(Some("  ")));
        assert!(is_bot(Some("https://spam.contoh")));
    }
}
