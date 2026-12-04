//! Aturan halaman Tentang dan pengaturan situs (docs/API.md, "Halaman Tentang dan pengaturan situs").

use serde::{Deserialize, Serialize};

use crate::{error::AppError, services::registration::clean_text};

/// Satu-satunya halaman yang bisa diisi di Rilis 1.
pub const ABOUT_SLUG: &str = "tentang";
pub const ABOUT_DEFAULT_TITLE: &str = "Tentang FABBIS";
pub const PAGE_BODY_MAX: usize = 20_000;
const URL_MAX: usize = 200;
const FIRST_YEAR: i32 = 1950;

/// Semua pengaturan situs. Semua kunci wajib dikirim saat disimpan; `""` berarti kosong.
#[derive(Debug, Default, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Settings {
    pub intro: String,
    pub vision: String,
    pub founded_year: String,
    pub address: String,
    pub instagram_url: String,
    pub tiktok_url: String,
    pub developer_name: String,
}

impl Settings {
    /// Pasangan (kunci, nilai) seperti tersimpan di tabel `site_settings`.
    pub fn pairs(&self) -> [(&'static str, &str); 7] {
        [
            ("intro", &self.intro),
            ("vision", &self.vision),
            ("founded_year", &self.founded_year),
            ("address", &self.address),
            ("instagram_url", &self.instagram_url),
            ("tiktok_url", &self.tiktok_url),
            ("developer_name", &self.developer_name),
        ]
    }

    /// Isi satu kunci dari database. Kunci lain di tabel (misalnya milik rilis berikutnya) diabaikan.
    pub fn set(&mut self, key: &str, value: String) {
        let slot = match key {
            "intro" => &mut self.intro,
            "vision" => &mut self.vision,
            "founded_year" => &mut self.founded_year,
            "address" => &mut self.address,
            "instagram_url" => &mut self.instagram_url,
            "tiktok_url" => &mut self.tiktok_url,
            "developer_name" => &mut self.developer_name,
            _ => return,
        };
        *slot = value;
    }

    pub fn keys() -> [&'static str; 7] {
        Settings::default().pairs().map(|(k, _)| k)
    }
}

pub fn validate_settings(raw: &Settings, current_year: i32) -> Result<Settings, AppError> {
    Ok(Settings {
        intro: clean_text(
            &raw.intro,
            0,
            300,
            "Kenalan singkat paling banyak 300 karakter.",
        )?,
        vision: clean_text(&raw.vision, 0, 300, "Visi paling banyak 300 karakter.")?,
        founded_year: clean_year(&raw.founded_year, current_year)?,
        address: clean_text(&raw.address, 0, 200, "Alamat paling banyak 200 karakter.")?,
        instagram_url: clean_profile_url(
            &raw.instagram_url,
            "instagram.com",
            "Tautan Instagram harus diawali https:// dan menuju instagram.com.",
        )?,
        tiktok_url: clean_profile_url(
            &raw.tiktok_url,
            "tiktok.com",
            "Tautan TikTok harus diawali https:// dan menuju tiktok.com.",
        )?,
        developer_name: clean_text(
            &raw.developer_name,
            0,
            100,
            "Nama pengembang paling banyak 100 karakter.",
        )?,
    })
}

/// Kosong, atau tahun empat angka dari 1950 sampai tahun ini.
fn clean_year(raw: &str, current_year: i32) -> Result<String, AppError> {
    let text = raw.trim();
    if text.is_empty() {
        return Ok(String::new());
    }
    match text.parse::<i32>() {
        Ok(year) if text.len() == 4 && (FIRST_YEAR..=current_year).contains(&year) => {
            Ok(text.to_owned())
        }
        _ => Err(AppError::InvalidInput(
            "Tahun berdiri berupa tahun 1950 sampai tahun ini.",
        )),
    }
}

/// Kosong, atau `https://` ke `host` (boleh subdomain seperti `www.`). Tanpa spasi, maksimal 200 karakter.
fn clean_profile_url(raw: &str, host: &str, error: &'static str) -> Result<String, AppError> {
    let url = raw.trim();
    if url.is_empty() {
        return Ok(String::new());
    }
    let host_ok = url.strip_prefix("https://").is_some_and(|rest| {
        // Bagian host berhenti di garis miring, tanda tanya, atau pagar.
        // `instagram.com@lain.com` dan `instagram.com:8080` tidak lolos karena tidak sama persis.
        let found = rest
            .split(['/', '?', '#'])
            .next()
            .unwrap_or("")
            .to_ascii_lowercase();
        found == host
            || found
                .strip_suffix(host)
                .is_some_and(|sub| sub.ends_with('.') && sub.len() > 1)
    });
    let clean_chars = !url.chars().any(|c| c.is_whitespace() || c.is_control());
    if host_ok && clean_chars && url.chars().count() <= URL_MAX {
        Ok(url.to_owned())
    } else {
        Err(AppError::InvalidInput(error))
    }
}

pub struct CleanPage {
    pub title: String,
    pub body: String,
}

/// Judul 1–100 karakter; isi berparagraf boleh kosong, paling banyak 20.000 karakter.
pub fn validate_page(title: &str, body: &str) -> Result<CleanPage, AppError> {
    let title = clean_text(title, 1, 100, "Judul halaman 1–100 karakter.")?;
    let body = body.trim().replace("\r\n", "\n");
    if body.chars().count() > PAGE_BODY_MAX {
        return Err(AppError::InvalidInput(
            "Isi halaman paling banyak 20.000 karakter.",
        ));
    }
    Ok(CleanPage { title, body })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn valid() -> Settings {
        Settings {
            intro: "  Kenalan   singkat ".into(),
            vision: "Visi contoh".into(),
            founded_year: "2010".into(),
            address: "Alamat contoh".into(),
            instagram_url: "https://www.instagram.com/contoh".into(),
            tiktok_url: "https://tiktok.com/@contoh".into(),
            developer_name: "Pengembang Contoh".into(),
        }
    }

    #[test]
    fn pengaturan_dirapikan() {
        let s = validate_settings(&valid(), 2026).unwrap();
        assert_eq!(s.intro, "Kenalan singkat");
        assert_eq!(s.instagram_url, "https://www.instagram.com/contoh");
        assert!(
            validate_settings(&Settings::default(), 2026).is_ok(),
            "semua kosong boleh"
        );
    }

    #[test]
    fn tahun_berdiri_dicek() {
        for bad in ["1949", "2027", "20a0", "+2010", "02010", "10"] {
            let mut s = valid();
            s.founded_year = bad.into();
            assert!(validate_settings(&s, 2026).is_err(), "{bad}");
        }
        let mut s = valid();
        s.founded_year = " 2026 ".into();
        assert_eq!(validate_settings(&s, 2026).unwrap().founded_year, "2026");
    }

    #[test]
    fn tautan_hanya_ke_situsnya() {
        let ok = |u: &str| clean_profile_url(u, "instagram.com", "x").is_ok();
        assert!(ok("https://instagram.com/contoh"));
        assert!(ok("https://www.instagram.com/contoh?hl=id"));
        assert!(ok("https://INSTAGRAM.com"));
        assert!(!ok("http://instagram.com/contoh"));
        assert!(!ok("javascript:alert(1)"));
        assert!(!ok("https://instagram.com.lain.id/contoh"));
        assert!(!ok("https://palsuinstagram.com/contoh"));
        assert!(!ok("https://instagram.com@lain.id/"));
        assert!(!ok("https://.instagram.com/"));
        assert!(!ok("https://instagram.com/con toh"));
        assert!(!ok(&format!("https://instagram.com/{}", "a".repeat(200))));
    }

    #[test]
    fn halaman_dicek() {
        let p = validate_page(" Tentang  FABBIS ", " Satu\r\n\r\nDua ").unwrap();
        assert_eq!(p.title, "Tentang FABBIS");
        assert_eq!(p.body, "Satu\n\nDua");
        assert!(validate_page("Judul", "").is_ok());
        assert!(validate_page(" ", "Isi").is_err());
        assert!(validate_page("Judul", &"x".repeat(PAGE_BODY_MAX + 1)).is_err());
    }

    #[test]
    fn kunci_lengkap_dan_tak_dikenal_diabaikan() {
        let mut s = Settings::default();
        s.set("vision", "V".into());
        s.set("referee_fee_per_match", "35000".into());
        assert_eq!(s.vision, "V");
        assert_eq!(Settings::keys().len(), 7);
    }
}
