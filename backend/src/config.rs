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
    /// `true` bila backend hanya bisa dihubungi lewat reverse proxy (Caddy) yang mengisi
    /// `X-Forwarded-For`. IP pengunjung untuk pembatas laju lalu diambil dari header itu.
    pub trust_proxy: bool,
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

        let cookie_secure = bool_var("COOKIE_SECURE")?;
        let trust_proxy = bool_var("TRUST_PROXY")?;

        let upload_dir =
            PathBuf::from(std::env::var("UPLOAD_DIR").unwrap_or_else(|_| "uploads".to_owned()));

        Ok(Self {
            database_url,
            bind_addr,
            app_origin,
            cookie_secure,
            upload_dir,
            trust_proxy,
        })
    }
}

/// `true` atau `false`; bila tidak diisi, `false`.
fn bool_var(name: &'static str) -> Result<bool, ConfigError> {
    let value = std::env::var(name).unwrap_or_else(|_| "false".to_owned());
    match value.as_str() {
        "true" => Ok(true),
        "false" => Ok(false),
        _ => Err(ConfigError::Invalid { name, value }),
    }
}
