//! Extractor: cara handler mengambil data dari permintaan (isi JSON, query, path, admin yang login).

use std::net::{IpAddr, SocketAddr};

use axum::{
    Json,
    extract::{
        ConnectInfo, FromRequest, FromRequestParts, Path, Query, Request,
        rejection::{JsonRejection, PathRejection, QueryRejection},
    },
    http::{HeaderMap, header::COOKIE, request::Parts},
};
use serde::{Deserialize, Deserializer, de::DeserializeOwned};

use crate::{
    AppState,
    error::AppError,
    repositories::{
        admin_users::AdminRole,
        sessions::{self, CurrentAdmin},
    },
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

/// Seperti `Query<T>` (bagian `?a=1&b=2` di alamat), dengan format error seragam.
pub struct ApiQuery<T>(pub T);

impl<S, T> FromRequestParts<S> for ApiQuery<T>
where
    S: Send + Sync,
    T: DeserializeOwned,
{
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, state: &S) -> Result<Self, Self::Rejection> {
        Query::<T>::from_request_parts(parts, state)
            .await
            .map(|Query(v)| Self(v))
            .map_err(|_: QueryRejection| AppError::BadRequest)
    }
}

/// Seperti `Path<T>` (bagian `{id}` di alamat). Nilai yang salah tipe dianggap tidak ditemukan.
pub struct ApiPath<T>(pub T);

impl<S, T> FromRequestParts<S> for ApiPath<T>
where
    S: Send + Sync,
    T: DeserializeOwned + Send,
{
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, state: &S) -> Result<Self, Self::Rejection> {
        Path::<T>::from_request_parts(parts, state)
            .await
            .map(|Path(v)| Self(v))
            .map_err(|_: PathRejection| AppError::NotFound)
    }
}

/// Untuk isian PATCH yang bisa "tidak dikirim" (`None`) atau "dikosongkan" (`Some(None)`).
/// Pakai bersama `#[serde(default, deserialize_with = "double_option")]`.
pub fn double_option<'de, D, T>(deserializer: D) -> Result<Option<Option<T>>, D::Error>
where
    D: Deserializer<'de>,
    T: Deserialize<'de>,
{
    Option::<T>::deserialize(deserializer).map(Some)
}

/// Nomor halaman dan jumlah per halaman: halaman minimal 1, per halaman 1–50 (bawaan 12).
pub fn paging(page: Option<i64>, per_page: Option<i64>) -> (i64, i64, i64) {
    let page = page.unwrap_or(1).max(1);
    let per_page = per_page.unwrap_or(12).clamp(1, 50);
    (page, per_page, (page - 1) * per_page)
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

/// Alamat IP pengunjung, untuk pembatas laju. Lihat `client_ip`.
pub struct ClientIp(pub String);

impl FromRequestParts<AppState> for ClientIp {
    type Rejection = std::convert::Infallible;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let connection = parts
            .extensions
            .get::<ConnectInfo<SocketAddr>>()
            .map(|c| c.0.ip());
        Ok(Self(client_ip(
            &parts.headers,
            connection,
            state.config.trust_proxy,
        )))
    }
}

/// IP pengunjung. Tanpa proxy: IP koneksi langsung. Di belakang proxy tepercaya (`TRUST_PROXY=true`):
/// alamat terakhir di `X-Forwarded-For`, yaitu yang dilihat proxy itu sendiri. Alamat di depannya
/// bisa dikarang pengunjung, jadi tidak dipakai. Bila tidak diketahui (misalnya di tes), semua
/// dianggap satu pengunjung `"tidak-diketahui"`.
pub fn client_ip(headers: &HeaderMap, connection: Option<IpAddr>, trust_proxy: bool) -> String {
    let forwarded = trust_proxy
        .then(|| {
            headers
                .get_all("x-forwarded-for")
                .iter()
                .filter_map(|v| v.to_str().ok())
                .flat_map(|v| v.split(','))
                .next_back()
                .and_then(|last| last.trim().parse::<IpAddr>().ok())
        })
        .flatten();
    forwarded
        .or(connection)
        .map_or_else(|| "tidak-diketahui".to_owned(), |ip| ip.to_string())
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

impl CurrentAdmin {
    /// Super admin dan KOMINFO boleh semua; role lain hanya bila disebut di `extra`.
    pub fn require(&self, extra: &[AdminRole]) -> Result<(), AppError> {
        let full_access = matches!(self.role, AdminRole::SuperAdmin | AdminRole::Kominfo);
        if full_access || extra.contains(&self.role) {
            Ok(())
        } else {
            Err(AppError::Forbidden)
        }
    }

    /// Hanya super admin, misalnya untuk mengelola akun. KOMINFO pun ditolak.
    pub fn require_super_admin(&self) -> Result<(), AppError> {
        if self.role == AdminRole::SuperAdmin {
            Ok(())
        } else {
            Err(AppError::Forbidden)
        }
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

    #[test]
    fn ip_dari_proxy_hanya_bila_dipercaya() {
        let proxy: IpAddr = "172.18.0.5".parse().unwrap();
        let mut h = HeaderMap::new();
        h.insert(
            "x-forwarded-for",
            HeaderValue::from_static("1.2.3.4, 203.0.113.9"),
        );
        // Tanpa TRUST_PROXY header diabaikan: pengunjung bisa mengarangnya.
        assert_eq!(client_ip(&h, Some(proxy), false), "172.18.0.5");
        // Dengan TRUST_PROXY hanya alamat terakhir (yang dilihat Caddy) yang dipakai.
        assert_eq!(client_ip(&h, Some(proxy), true), "203.0.113.9");
        h.insert("x-forwarded-for", HeaderValue::from_static("bukan-ip"));
        assert_eq!(client_ip(&h, Some(proxy), true), "172.18.0.5");
        assert_eq!(client_ip(&HeaderMap::new(), None, true), "tidak-diketahui");
    }

    #[test]
    fn paging_dibatasi() {
        assert_eq!(paging(None, None), (1, 12, 0));
        assert_eq!(paging(Some(3), Some(10)), (3, 10, 20));
        assert_eq!(paging(Some(-5), Some(999)), (1, 50, 0));
    }

    fn admin(role: AdminRole) -> CurrentAdmin {
        CurrentAdmin {
            id: 1,
            full_name: "A".into(),
            email: "a@contoh.id".into(),
            role,
        }
    }

    #[test]
    fn role_diperiksa() {
        assert!(admin(AdminRole::Kominfo).require(&[]).is_ok());
        assert!(admin(AdminRole::SuperAdmin).require(&[]).is_ok());
        assert!(admin(AdminRole::Pao).require(&[]).is_err());
        assert!(admin(AdminRole::Pao).require(&[AdminRole::Pao]).is_ok());
        assert!(admin(AdminRole::SuperAdmin).require_super_admin().is_ok());
        assert!(admin(AdminRole::Kominfo).require_super_admin().is_err());
    }
}
