use serde::{Deserialize, Serialize};
use sqlx::PgPool;
use time::OffsetDateTime;

/// Sama dengan enum di database (migrasi 0001).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "news_type", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum NewsType {
    Umum,
    Lomba,
    Sparring,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "activity_status", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum ActivityStatus {
    Direncanakan,
    Berlangsung,
    Selesai,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "publish_status", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum PublishStatus {
    Draf,
    Terbit,
    Arsip,
}

/// Alamat sampul hanya bila fotonya publik.
// Potongan SQL yang dipakai berulang. Ditulis sebagai makro supaya `concat!` menghasilkan
// teks tetap (`&'static str`): sqlx 0.9 menolak SQL yang dirakit saat program berjalan,
// sebagai pengaman dari SQL injection.
macro_rules! cover_join {
    () => {
        " FROM news n LEFT JOIN media m ON m.id = n.cover_id AND NOT m.is_private "
    };
}
macro_rules! cover_url {
    () => {
        " CASE WHEN m.id IS NULL THEN NULL ELSE '/api/media/' || m.file_path END AS cover_url "
    };
}
macro_rules! public_where {
    () => {
        " WHERE n.status = 'terbit' AND n.deleted_at IS NULL
          AND ($1::news_type IS NULL OR n.type = $1)
          AND ($2::activity_status IS NULL OR n.activity_status = $2) "
    };
}

// ---------- Publik ----------

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct PublicNewsItem {
    pub slug: String,
    pub title: String,
    #[sqlx(rename = "type")]
    #[serde(rename = "type")]
    pub news_type: NewsType,
    pub activity_status: Option<ActivityStatus>,
    #[serde(with = "time::serde::rfc3339")]
    pub published_at: OffsetDateTime,
    pub cover_url: Option<String>,
    /// Cuplikan isi untuk kartu berita: spasi dan baris baru dirapikan, paling banyak 280 karakter.
    pub excerpt: String,
    /// Jumlah komentar yang tampil (disetujui).
    pub comment_count: i64,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct PublicNews {
    pub slug: String,
    pub title: String,
    pub body: String,
    #[sqlx(rename = "type")]
    #[serde(rename = "type")]
    pub news_type: NewsType,
    pub activity_status: Option<ActivityStatus>,
    #[serde(with = "time::serde::rfc3339")]
    pub published_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    pub updated_at: OffsetDateTime,
    pub cover_url: Option<String>,
}

pub struct PublicFilter {
    pub news_type: Option<NewsType>,
    pub activity_status: Option<ActivityStatus>,
}

pub async fn list_public(
    db: &PgPool,
    filter: &PublicFilter,
    limit: i64,
    offset: i64,
) -> sqlx::Result<(Vec<PublicNewsItem>, i64)> {
    let items = sqlx::query_as::<_, PublicNewsItem>(concat!(
        "SELECT n.slug, n.title, n.type, n.activity_status, n.published_at,",
        cover_url!(),
        ", left(btrim(regexp_replace(n.body, '\\s+', ' ', 'g')), 280) AS excerpt,
         (SELECT count(*) FROM comments c WHERE c.news_id = n.id AND c.status = 'disetujui') AS comment_count",
        cover_join!(),
        public_where!(),
        "ORDER BY n.published_at DESC, n.id DESC LIMIT $3 OFFSET $4"
    ))
    .bind(filter.news_type)
    .bind(filter.activity_status)
    .bind(limit)
    .bind(offset)
    .fetch_all(db)
    .await?;

    let total = sqlx::query_scalar(concat!("SELECT count(*) FROM news n", public_where!()))
        .bind(filter.news_type)
        .bind(filter.activity_status)
        .fetch_one(db)
        .await?;

    Ok((items, total))
}

pub async fn find_public(db: &PgPool, slug: &str) -> sqlx::Result<Option<PublicNews>> {
    sqlx::query_as::<_, PublicNews>(concat!(
        "SELECT n.slug, n.title, n.body, n.type, n.activity_status, n.published_at, n.updated_at,",
        cover_url!(),
        cover_join!(),
        "WHERE n.slug = $1 AND n.status = 'terbit' AND n.deleted_at IS NULL"
    ))
    .bind(slug)
    .fetch_optional(db)
    .await
}

// ---------- Admin ----------

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct AdminNewsItem {
    pub id: i64,
    pub slug: String,
    pub title: String,
    #[sqlx(rename = "type")]
    #[serde(rename = "type")]
    pub news_type: NewsType,
    pub activity_status: Option<ActivityStatus>,
    pub status: PublishStatus,
    #[serde(with = "time::serde::rfc3339::option")]
    pub published_at: Option<OffsetDateTime>,
    #[serde(with = "time::serde::rfc3339")]
    pub updated_at: OffsetDateTime,
    pub cover_url: Option<String>,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct AdminNews {
    pub id: i64,
    pub slug: String,
    pub title: String,
    pub body: String,
    #[sqlx(rename = "type")]
    #[serde(rename = "type")]
    pub news_type: NewsType,
    pub activity_status: Option<ActivityStatus>,
    pub status: PublishStatus,
    pub cover_id: Option<i64>,
    pub cover_url: Option<String>,
    #[serde(with = "time::serde::rfc3339::option")]
    pub published_at: Option<OffsetDateTime>,
    #[serde(with = "time::serde::rfc3339")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    pub updated_at: OffsetDateTime,
}

pub async fn list_admin(
    db: &PgPool,
    status: Option<PublishStatus>,
    limit: i64,
    offset: i64,
) -> sqlx::Result<(Vec<AdminNewsItem>, i64)> {
    let items = sqlx::query_as::<_, AdminNewsItem>(concat!(
        "SELECT n.id, n.slug, n.title, n.type, n.activity_status, n.status, n.published_at,
                n.updated_at,",
        cover_url!(),
        cover_join!(),
        "WHERE n.deleted_at IS NULL AND ($1::publish_status IS NULL OR n.status = $1)
         ORDER BY n.updated_at DESC, n.id DESC
         LIMIT $2 OFFSET $3"
    ))
    .bind(status)
    .bind(limit)
    .bind(offset)
    .fetch_all(db)
    .await?;

    let total = sqlx::query_scalar(
        "SELECT count(*) FROM news
         WHERE deleted_at IS NULL AND ($1::publish_status IS NULL OR status = $1)",
    )
    .bind(status)
    .fetch_one(db)
    .await?;

    Ok((items, total))
}

pub async fn find_admin(db: &PgPool, id: i64) -> sqlx::Result<Option<AdminNews>> {
    sqlx::query_as::<_, AdminNews>(concat!(
        "SELECT n.id, n.slug, n.title, n.body, n.type, n.activity_status, n.status, n.cover_id,
                n.published_at, n.created_at, n.updated_at,",
        cover_url!(),
        cover_join!(),
        "WHERE n.id = $1 AND n.deleted_at IS NULL"
    ))
    .bind(id)
    .fetch_optional(db)
    .await
}

/// Slug yang sudah dipakai dan mirip `base` (termasuk berita terhapus, karena slug tetap unik).
pub async fn slugs_like(db: &PgPool, base: &str) -> sqlx::Result<Vec<String>> {
    sqlx::query_scalar("SELECT slug FROM news WHERE slug = $1 OR slug LIKE $1 || '-%'")
        .bind(base)
        .fetch_all(db)
        .await
}

pub struct NewsRecord<'a> {
    pub title: &'a str,
    pub body: &'a str,
    pub news_type: NewsType,
    pub activity_status: Option<ActivityStatus>,
    pub cover_id: Option<i64>,
    pub status: PublishStatus,
}

pub async fn insert(
    db: &PgPool,
    slug: &str,
    news: &NewsRecord<'_>,
    author_id: i64,
) -> sqlx::Result<i64> {
    sqlx::query_scalar(
        "INSERT INTO news (title, slug, body, type, activity_status, cover_id, status, author_id,
                           published_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8,
                 CASE WHEN $7 = 'terbit'::publish_status THEN now() END)
         RETURNING id",
    )
    .bind(news.title)
    .bind(slug)
    .bind(news.body)
    .bind(news.news_type)
    .bind(news.activity_status)
    .bind(news.cover_id)
    .bind(news.status)
    .bind(author_id)
    .fetch_one(db)
    .await
}

/// Terbit pertama kali mengisi `published_at`; terbit ulang memakai tanggal lama.
pub async fn update(db: &PgPool, id: i64, news: &NewsRecord<'_>) -> sqlx::Result<bool> {
    let result = sqlx::query(
        "UPDATE news SET title = $2, body = $3, type = $4, activity_status = $5, cover_id = $6,
                status = $7,
                published_at = CASE WHEN $7 = 'terbit'::publish_status AND published_at IS NULL
                                    THEN now() ELSE published_at END,
                updated_at = now()
         WHERE id = $1 AND deleted_at IS NULL",
    )
    .bind(id)
    .bind(news.title)
    .bind(news.body)
    .bind(news.news_type)
    .bind(news.activity_status)
    .bind(news.cover_id)
    .bind(news.status)
    .execute(db)
    .await?;
    Ok(result.rows_affected() == 1)
}

pub async fn soft_delete(db: &PgPool, id: i64) -> sqlx::Result<bool> {
    let result = sqlx::query(
        "UPDATE news SET deleted_at = now(), updated_at = now()
         WHERE id = $1 AND deleted_at IS NULL",
    )
    .bind(id)
    .execute(db)
    .await?;
    Ok(result.rows_affected() == 1)
}
