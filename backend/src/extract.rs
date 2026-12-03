//! Extractor: cara handler mengambil data dari permintaan (isi JSON, admin yang login).

use axum::{
    Json,
    extract::{FromRequest, FromRequestParts, Request, rejection::JsonRejection},
    http::{HeaderMap, header::COOKIE, request::Parts},
};
use serde::de::DeserializeOwned;

use crate::{
    AppState,
    error::AppError,
    repositories::sessions::{self, CurrentAdmin},
    services::session_token,
};

/// Seperti `Json<T>`, tetapi kesalahan format memakai format error seragam.
pub struct ApiJson<T>(pub T);

impl<S, T> FromRequest<S> for ApiJson<T>
where
    S: Send + Sync,
    T: DeserializeOwned,
{
    type Rejection = AppError;

    async fn from_request(req: Request, state: &S) -> Result<Self, Self::Rejection> {
        match Json::<T>::from_request(req, state).await {
            Ok(Json(value)) => Ok(Self(value)),
            // JSON sah tetapi isian kurang atau tipenya salah.
            Err(JsonRejection::JsonDataError(_)) => Err(AppError::InvalidInput(
                "Isian tidak lengkap atau tipenya salah.",
            )),
            Err(_) => Err(AppError::BadRequest),
        }
    }
}

/// Ambil token sesi dari header `Cookie`.
pub fn session_token_from(headers: &HeaderMap) -> Option<String> {
    headers
        .get_all(COOKIE)
        .iter()
        .filter_map(|v| v.to_str().ok())
        .flat_map(|v| v.split(';'))
        .filter_map(|pair| pair.trim().split_once('='))
        .find(|(name, value)| *name == session_token::COOKIE_NAME && !value.is_empty())
        .map(|(_, value)| value.to_owned())
}

/// Pakai `CurrentAdmin` sebagai parameter handler untuk mewajibkan login.
/// Tanpa sesi yang berlaku, permintaan langsung dijawab `401`.
impl FromRequestParts<AppState> for CurrentAdmin {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let token = session_token_from(&parts.headers).ok_or(AppError::Unauthorized)?;
        sessions::find_admin(&state.db, &session_token::hash(&token))
            .await?
            .ok_or(AppError::Unauthorized)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::http::HeaderValue;

    #[test]
    fn token_dibaca_dari_cookie_di_antara_cookie_lain() {
        let mut h = HeaderMap::new();
        h.insert(
            COOKIE,
            HeaderValue::from_static("lain=1; fabbis_sesi=abc123; x=y"),
        );
        assert_eq!(session_token_from(&h).as_deref(), Some("abc123"));
    }

    #[test]
    fn cookie_kosong_atau_tidak_ada_dianggap_tanpa_sesi() {
        let mut h = HeaderMap::new();
        assert_eq!(session_token_from(&h), None);
        h.insert(COOKIE, HeaderValue::from_static("fabbis_sesi="));
        assert_eq!(session_token_from(&h), None);
    }
}
