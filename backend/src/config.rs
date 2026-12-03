//! Konfigurasi dari variabel lingkungan (saat pengembangan diisi lewat `.env`).

use std::{net::SocketAddr, path::PathBuf};

#[derive(Clone, Debug)]
pub struct Config {
    pub database_url: String,
    pub bind_addr: SocketAddr,
    /// Alamat situs seperti terlihat di browser, contoh `https://fabbis.id`.
    /// Permintaan admin yang mengubah data harus membawa header `Origin` ini.
    pub app_origin: String,
    /// `true` di server HTTPS: cookie sesi hanya dikirim lewat HTTPS.
    pub cookie_secure: bool,
    /// Folder foto unggahan.
    pub upload_dir: PathBuf,
}

#[derive(Debug, thiserror::Error)]
pub enum ConfigError {
    #[error("variabel lingkungan {0} belum diisi (lihat .env.example)")]
    Missing(&'static str),
    #[error("{name} tidak valid: {value}")]
    Invalid { name: &'static str, value: String },
}

impl Config {
    pub fn from_env() -> Result<Self, ConfigError> {
        let database_url =
            std::env::var("DATABASE_URL").map_err(|_| ConfigError::Missing("DATABASE_URL"))?;

        let bind = std::env::var("BIND_ADDR").unwrap_or_else(|_| "127.0.0.1:8080".to_owned());
        let bind_addr = bind.parse().map_err(|_| ConfigError::Invalid {
            name: "BIND_ADDR",
            value: bind,
        })?;

        let app_origin = std::env::var("APP_ORIGIN")
            .unwrap_or_else(|_| "http://localhost:3000".to_owned())
            .trim_end_matches('/')
            .to_owned();

        let secure = std::env::var("COOKIE_SECURE").unwrap_or_else(|_| "false".to_owned());
        let cookie_secure = match secure.as_str() {
            "true" => true,
            "false" => false,
            _ => {
                return Err(ConfigError::Invalid {
                    name: "COOKIE_SECURE",
                    value: secure,
                });
            }
        };

        let upload_dir =
            PathBuf::from(std::env::var("UPLOAD_DIR").unwrap_or_else(|_| "uploads".to_owned()));

        Ok(Self {
            database_url,
            bind_addr,
            app_origin,
            cookie_secure,
            upload_dir,
        })
    }
}
