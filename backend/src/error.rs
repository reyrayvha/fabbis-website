//! Satu tipe error untuk semua handler, dengan format JSON seragam:
//! `{ "error": { "code": "...", "message": "..." } }`.

use axum::{
    Json,
    http::StatusCode,
    response::{IntoResponse, Response},
};
use serde_json::json;

#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("format permintaan salah")]
    BadRequest,
    #[error("isian tidak valid: {0}")]
    InvalidInput(&'static str),
    #[error("belum login")]
    Unauthorized,
    #[error("email atau password salah")]
    InvalidCredentials,
    #[error("origin tidak cocok")]
    BadOrigin,
    #[error("role tidak boleh")]
    Forbidden,
    #[error("file terlalu besar")]
    FileTooLarge,
    #[error("tidak ditemukan")]
    NotFound,
    #[error("terlalu banyak percobaan login")]
    TooManyAttempts,
    #[error("password sekarang salah")]
    WrongPassword,
    #[error("terlalu sering")]
    TooManyRequests,
    /// Bentrok dengan keadaan data (409): kode untuk program dan pesan untuk orang.
    #[error("bentrok: {code}")]
    Conflict {
        code: &'static str,
        message: &'static str,
    },
    #[error("database tidak tersambung")]
    DatabaseUnavailable,
    #[error("kesalahan internal: {0}")]
    Internal(&'static str),
    #[error("kesalahan database: {0}")]
    Database(#[from] sqlx::Error),
}

impl AppError {
    fn parts(&self) -> (StatusCode, &'static str, &'static str) {
        match self {
            Self::BadRequest => (
                StatusCode::BAD_REQUEST,
                "bad_request",
                "Format permintaan salah.",
            ),
            Self::InvalidInput(message) => {
                (StatusCode::UNPROCESSABLE_ENTITY, "invalid_input", message)
            }
            Self::Unauthorized => (
                StatusCode::UNAUTHORIZED,
                "unauthorized",
                "Silakan login dulu.",
            ),
            // Pesan sama untuk email tidak terdaftar, password salah, dan akun nonaktif.
            Self::InvalidCredentials => (
                StatusCode::UNAUTHORIZED,
                "invalid_credentials",
                "Email atau password salah.",
            ),
            Self::BadOrigin => (
                StatusCode::FORBIDDEN,
                "bad_origin",
                "Permintaan ditolak karena tidak berasal dari situs FABBIS.",
            ),
            Self::Forbidden => (
                StatusCode::FORBIDDEN,
                "forbidden",
                "Akun kamu tidak punya akses ke bagian ini.",
            ),
            Self::FileTooLarge => (
                StatusCode::PAYLOAD_TOO_LARGE,
                "file_too_large",
                "Foto maksimal 5 MB.",
            ),
            Self::NotFound => (StatusCode::NOT_FOUND, "not_found", "Data tidak ditemukan."),
            Self::TooManyAttempts => (
                StatusCode::TOO_MANY_REQUESTS,
                "too_many_attempts",
                "Terlalu banyak percobaan login. Coba lagi 15 menit lagi.",
            ),
            Self::WrongPassword => (
                StatusCode::UNPROCESSABLE_ENTITY,
                "wrong_password",
                "Password sekarang salah.",
            ),
            Self::TooManyRequests => (
                StatusCode::TOO_MANY_REQUESTS,
                "too_many_requests",
                "Terlalu banyak kiriman. Coba lagi beberapa menit lagi.",
            ),
            Self::Conflict { code, message } => (StatusCode::CONFLICT, code, message),
            Self::DatabaseUnavailable => (
                StatusCode::SERVICE_UNAVAILABLE,
                "database_unavailable",
                "Database sedang tidak bisa dihubungi.",
            ),
            // Detail error internal hanya masuk log, tidak dikirim ke pengunjung.
            Self::Internal(_) | Self::Database(_) => (
                StatusCode::INTERNAL_SERVER_ERROR,
                "internal",
                "Terjadi kesalahan di server.",
            ),
        }
    }
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let (status, code, message) = self.parts();
        if status.is_server_error() {
            tracing::error!(error = %self, "permintaan gagal");
        }
        let body = json!({ "error": { "code": code, "message": message } });
        (status, Json(body)).into_response()
    }
}
