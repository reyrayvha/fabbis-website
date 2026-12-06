use serde::Serialize;
use sqlx::PgPool;
use time::{Date, OffsetDateTime};

use crate::services::gallery::serialize_date;

// Sampul = foto pertama album (sort_order terkecil) yang publik, beserta jumlah fotonya.
// `count(*) OVER ()` dihitung sebelum LIMIT 1, jadi berisi jumlah semua foto album.
// Makro supaya `concat!` menghasilkan SQL tetap (lihat catatan di repositories/news.rs).
macro_rules! cover_lateral {
    () => {
        " JOIN LATERAL (
            SELECT count(*) OVER () AS photo_count, m.file_path
            FROM album_photos p JOIN media m ON m.id = p.media_id AND NOT m.is_private
            WHERE p.album_id = a.id
            ORDER BY p.sort_order, p.media_id
            LIMIT 1
          ) c ON true "
    };
}
macro_rules! cover_url {
    () => {
        " CASE WHEN c.file_path IS NULL THEN NULL ELSE '/api/media/' || c.file_path END AS cover_url "
    };
}
macro_rules! has_photo {
    () => {
        " EXISTS (SELECT 1 FROM album_photos p JOIN media m ON m.id = p.media_id AND NOT m.is_private
                  WHERE p.album_id = a.id) "
    };
}

// ---------- Publik ----------

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct PublicAlbumItem {
    pub slug: String,
    pub title: String,
    #[serde(serialize_with = "serialize_date")]
    pub activity_date: Date,
    pub photo_count: i64,
    pub cover_url: Option<String>,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct PublicPhoto {
    pub url: String,
    pub caption: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct NewsLink {
    pub slug: String,
    pub title: String,
}

#[derive(Debug, Serialize)]
pub struct PublicAlbum {
    pub slug: String,
    pub title: String,
    #[serde(serialize_with = "serialize_date")]
    pub activity_date: Date,
    pub news: Option<NewsLink>,
    pub photos: Vec<PublicPhoto>,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct Highlight {
    /// Id foto (media).
    pub id: i64,
    pub url: String,
    pub caption: Option<String>,
    pub album_slug: String,
    pub album_title: String,
    #[serde(serialize_with = "serialize_date")]
    pub activity_date: Date,
}

pub async fn list_public(
    db: &PgPool,
    limit: i64,
    offset: i64,
) -> sqlx::Result<(Vec<PublicAlbumItem>, i64)> {
    let items = sqlx::query_as(concat!(
        "SELECT a.slug, a.title, a.activity_date, c.photo_count,",
        cover_url!(),
        " FROM albums a",
        cover_lateral!(),
        "ORDER BY a.activity_date DESC, a.id DESC LIMIT $1 OFFSET $2"
    ))
    .bind(limit)
    .bind(offset)
    .fetch_all(db)
    .await?;
    let total = sqlx::query_scalar(concat!("SELECT count(*) FROM albums a WHERE", has_photo!()))
        .fetch_one(db)
        .await?;
    Ok((items, total))
}

/// `None` bila album tidak ada atau belum punya foto publik.
pub async fn find_public(db: &PgPool, slug: &str) -> sqlx::Result<Option<PublicAlbum>> {
    #[derive(sqlx::FromRow)]
    struct Row {
        id: i64,
        slug: String,
        title: String,
        activity_date: Date,
        news_slug: Option<String>,
        news_title: Option<String>,
    }
    let row: Option<Row> = sqlx::query_as(
        "SELECT a.id, a.slug, a.title, a.activity_date, n.slug AS news_slug, n.title AS news_title
         FROM albums a
         LEFT JOIN news n ON n.id = a.news_id AND n.status = 'terbit' AND n.deleted_at IS NULL
         WHERE a.slug = $1",
    )
    .bind(slug)
    .fetch_optional(db)
    .await?;
    let Some(row) = row else { return Ok(None) };

    let photos: Vec<PublicPhoto> = sqlx::query_as(
        "SELECT '/api/media/' || m.file_path AS url, p.caption
         FROM album_photos p JOIN media m ON m.id = p.media_id AND NOT m.is_private
         WHERE p.album_id = $1 ORDER BY p.sort_order, p.media_id",
    )
    .bind(row.id)
    .fetch_all(db)
    .await?;
    if photos.is_empty() {
        return Ok(None);
    }

    let news = match (row.news_slug, row.news_title) {
        (Some(slug), Some(title)) => Some(NewsLink { slug, title }),
        _ => None,
    };
    Ok(Some(PublicAlbum {
        slug: row.slug,
        title: row.title,
        activity_date: row.activity_date,
        news,
        photos,
    }))
}

/// Foto dari album terbaru, paling banyak `per_album` foto per album, total `total`.
pub async fn highlights(db: &PgPool, per_album: i64, total: i64) -> sqlx::Result<Vec<Highlight>> {
    sqlx::query_as(
        "SELECT id, url, caption, album_slug, album_title, activity_date FROM (
            SELECT p.media_id AS id, '/api/media/' || m.file_path AS url, p.caption,
                   a.slug AS album_slug, a.title AS album_title, a.activity_date, a.id AS album_id,
                   row_number() OVER (PARTITION BY a.id ORDER BY p.sort_order, p.media_id) AS urutan
            FROM album_photos p
            JOIN albums a ON a.id = p.album_id
            JOIN media m ON m.id = p.media_id AND NOT m.is_private
         ) x
         WHERE urutan <= $1
         ORDER BY activity_date DESC, album_id DESC, urutan
         LIMIT $2",
    )
    .bind(per_album)
    .bind(total)
    .fetch_all(db)
    .await
}

// ---------- Admin ----------

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct AdminAlbumItem {
    pub id: i64,
    pub slug: String,
    pub title: String,
    #[serde(serialize_with = "serialize_date")]
    pub activity_date: Date,
    pub news_id: Option<i64>,
    pub photo_count: i64,
    pub cover_url: Option<String>,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct AdminPhoto {
    pub media_id: i64,
    pub url: String,
    pub caption: Option<String>,
    pub sort_order: i32,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct AdminAlbumRow {
    pub id: i64,
    pub slug: String,
    pub title: String,
    #[serde(serialize_with = "serialize_date")]
    pub activity_date: Date,
    pub news_id: Option<i64>,
    pub news_title: Option<String>,
    #[serde(with = "time::serde::rfc3339")]
    pub updated_at: OffsetDateTime,
}

#[derive(Debug, Serialize)]
pub struct AdminAlbum {
    #[serde(flatten)]
    pub album: AdminAlbumRow,
    pub photo_count: usize,
    pub cover_url: Option<String>,
    pub photos: Vec<AdminPhoto>,
}

pub async fn list_admin(
    db: &PgPool,
    limit: i64,
    offset: i64,
) -> sqlx::Result<(Vec<AdminAlbumItem>, i64)> {
    let items = sqlx::query_as(concat!(
        "SELECT a.id, a.slug, a.title, a.activity_date, a.news_id,
                COALESCE(c.photo_count, 0) AS photo_count,",
        cover_url!(),
        " FROM albums a LEFT",
        cover_lateral!(),
        "ORDER BY a.activity_date DESC, a.id DESC LIMIT $1 OFFSET $2"
    ))
    .bind(limit)
    .bind(offset)
    .fetch_all(db)
    .await?;
    let total = sqlx::query_scalar("SELECT count(*) FROM albums")
        .fetch_one(db)
        .await?;
    Ok((items, total))
}

pub async fn find_admin(db: &PgPool, id: i64) -> sqlx::Result<Option<AdminAlbum>> {
    let album: Option<AdminAlbumRow> = sqlx::query_as(
        "SELECT a.id, a.slug, a.title, a.activity_date, a.news_id, n.title AS news_title,
                a.updated_at
         FROM albums a LEFT JOIN news n ON n.id = a.news_id AND n.deleted_at IS NULL
         WHERE a.id = $1",
    )
    .bind(id)
    .fetch_optional(db)
    .await?;
    let Some(album) = album else { return Ok(None) };
    let photos = photos(db, id).await?;
    Ok(Some(AdminAlbum {
        cover_url: photos.first().map(|p| p.url.clone()),
        photo_count: photos.len(),
        album,
        photos,
    }))
}

pub async fn photos(db: &PgPool, album_id: i64) -> sqlx::Result<Vec<AdminPhoto>> {
    sqlx::query_as(
        "SELECT p.media_id, '/api/media/' || m.file_path AS url, p.caption, p.sort_order
         FROM album_photos p JOIN media m ON m.id = p.media_id
         WHERE p.album_id = $1 ORDER BY p.sort_order, p.media_id",
    )
    .bind(album_id)
    .fetch_all(db)
    .await
}

pub async fn find_photo(
    db: &PgPool,
    album_id: i64,
    media_id: i64,
) -> sqlx::Result<Option<AdminPhoto>> {
    sqlx::query_as(
        "SELECT p.media_id, '/api/media/' || m.file_path AS url, p.caption, p.sort_order
         FROM album_photos p JOIN media m ON m.id = p.media_id
         WHERE p.album_id = $1 AND p.media_id = $2",
    )
    .bind(album_id)
    .bind(media_id)
    .fetch_optional(db)
    .await
}

/// Slug yang sudah dipakai dan mirip `base`.
pub async fn slugs_like(db: &PgPool, base: &str) -> sqlx::Result<Vec<String>> {
    sqlx::query_scalar("SELECT slug FROM albums WHERE slug = $1 OR slug LIKE $1 || '-%'")
        .bind(base)
        .fetch_all(db)
        .await
}

/// Berita boleh ditautkan bila ada dan belum dihapus (status apa saja).
pub async fn news_exists(db: &PgPool, news_id: i64) -> sqlx::Result<bool> {
    sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM news WHERE id = $1 AND deleted_at IS NULL)")
        .bind(news_id)
        .fetch_one(db)
        .await
}

pub async fn insert(
    db: &PgPool,
    slug: &str,
    title: &str,
    activity_date: Date,
    news_id: Option<i64>,
) -> sqlx::Result<i64> {
    sqlx::query_scalar(
        "INSERT INTO albums (slug, title, activity_date, news_id) VALUES ($1, $2, $3, $4)
         RETURNING id",
    )
    .bind(slug)
    .bind(title)
    .bind(activity_date)
    .bind(news_id)
    .fetch_one(db)
    .await
}

pub async fn update(
    db: &PgPool,
    id: i64,
    title: &str,
    activity_date: Date,
    news_id: Option<i64>,
) -> sqlx::Result<bool> {
    let r = sqlx::query(
        "UPDATE albums SET title = $2, activity_date = $3, news_id = $4, updated_at = now()
         WHERE id = $1",
    )
    .bind(id)
    .bind(title)
    .bind(activity_date)
    .bind(news_id)
    .execute(db)
    .await?;
    Ok(r.rows_affected() == 1)
}

/// Hapus album; daftar fotonya ikut terhapus (ON DELETE CASCADE), file di `media` tetap.
pub async fn delete(db: &PgPool, id: i64) -> sqlx::Result<bool> {
    let r = sqlx::query("DELETE FROM albums WHERE id = $1")
        .bind(id)
        .execute(db)
        .await?;
    Ok(r.rows_affected() == 1)
}

async fn touch(db: &PgPool, album_id: i64) -> sqlx::Result<()> {
    sqlx::query("UPDATE albums SET updated_at = now() WHERE id = $1")
        .bind(album_id)
        .execute(db)
        .await?;
    Ok(())
}

pub async fn photo_count(db: &PgPool, album_id: i64) -> sqlx::Result<i64> {
    sqlx::query_scalar("SELECT count(*) FROM album_photos WHERE album_id = $1")
        .bind(album_id)
        .fetch_one(db)
        .await
}

/// Taruh foto di urutan terakhir. `false` bila foto itu sudah ada di album.
pub async fn add_photo(
    db: &PgPool,
    album_id: i64,
    media_id: i64,
    caption: Option<&str>,
) -> sqlx::Result<bool> {
    let r = sqlx::query(
        "INSERT INTO album_photos (album_id, media_id, caption, sort_order)
         SELECT $1, $2, $3, COALESCE(max(sort_order) + 1, 0)
         FROM album_photos WHERE album_id = $1
         ON CONFLICT (album_id, media_id) DO NOTHING",
    )
    .bind(album_id)
    .bind(media_id)
    .bind(caption)
    .execute(db)
    .await?;
    if r.rows_affected() == 1 {
        touch(db, album_id).await?;
    }
    Ok(r.rows_affected() == 1)
}

pub async fn set_caption(
    db: &PgPool,
    album_id: i64,
    media_id: i64,
    caption: Option<&str>,
) -> sqlx::Result<bool> {
    let r =
        sqlx::query("UPDATE album_photos SET caption = $3 WHERE album_id = $1 AND media_id = $2")
            .bind(album_id)
            .bind(media_id)
            .bind(caption)
            .execute(db)
            .await?;
    if r.rows_affected() == 1 {
        touch(db, album_id).await?;
    }
    Ok(r.rows_affected() == 1)
}

pub async fn remove_photo(db: &PgPool, album_id: i64, media_id: i64) -> sqlx::Result<bool> {
    let r = sqlx::query("DELETE FROM album_photos WHERE album_id = $1 AND media_id = $2")
        .bind(album_id)
        .bind(media_id)
        .execute(db)
        .await?;
    if r.rows_affected() == 1 {
        touch(db, album_id).await?;
    }
    Ok(r.rows_affected() == 1)
}

/// Urutan baru 0, 1, 2, ... mengikuti `media_ids`, dalam satu perintah.
pub async fn set_order(db: &PgPool, album_id: i64, media_ids: &[i64]) -> sqlx::Result<()> {
    sqlx::query(
        "UPDATE album_photos p SET sort_order = (o.urutan - 1)::int
         FROM unnest($2::bigint[]) WITH ORDINALITY AS o(media_id, urutan)
         WHERE p.album_id = $1 AND p.media_id = o.media_id",
    )
    .bind(album_id)
    .bind(media_ids)
    .execute(db)
    .await?;
    touch(db, album_id).await
}

/// Hasil memindahkan satu foto ke album lain.
#[derive(Debug, PartialEq, Eq)]
pub enum MoveResult {
    Moved,
    /// Album tujuan tidak ada, atau foto tidak ada di album asal.
    NotFound,
    /// Foto itu sudah ada di album tujuan; tidak ada yang berubah.
    AlreadyThere,
    /// Album tujuan sudah berisi `max` foto.
    Full,
}

/// Pindahkan foto (beserta keterangannya) dari `from` ke urutan terakhir `to` dalam satu transaksi.
/// Baris album tujuan dikunci supaya batas foto tidak terlewati oleh dua pemindahan bersamaan.
pub async fn move_photo(
    db: &PgPool,
    from: i64,
    media_id: i64,
    to: i64,
    max: i64,
) -> sqlx::Result<MoveResult> {
    let mut tx = db.begin().await?;
    let target: Option<i64> = sqlx::query_scalar("SELECT id FROM albums WHERE id = $1 FOR UPDATE")
        .bind(to)
        .fetch_optional(&mut *tx)
        .await?;
    if target.is_none() {
        return Ok(MoveResult::NotFound);
    }
    let count: i64 = sqlx::query_scalar("SELECT count(*) FROM album_photos WHERE album_id = $1")
        .bind(to)
        .fetch_one(&mut *tx)
        .await?;
    let caption: Option<Option<String>> = sqlx::query_scalar(
        "DELETE FROM album_photos WHERE album_id = $1 AND media_id = $2 RETURNING caption",
    )
    .bind(from)
    .bind(media_id)
    .fetch_optional(&mut *tx)
    .await?;
    let Some(caption) = caption else {
        return Ok(MoveResult::NotFound);
    };
    if count >= max {
        return Ok(MoveResult::Full);
    }
    let inserted = sqlx::query(
        "INSERT INTO album_photos (album_id, media_id, caption, sort_order)
         SELECT $1, $2, $3, COALESCE(max(sort_order) + 1, 0)
         FROM album_photos WHERE album_id = $1
         ON CONFLICT (album_id, media_id) DO NOTHING",
    )
    .bind(to)
    .bind(media_id)
    .bind(caption)
    .execute(&mut *tx)
    .await?;
    if inserted.rows_affected() == 0 {
        return Ok(MoveResult::AlreadyThere);
    }
    sqlx::query("UPDATE albums SET updated_at = now() WHERE id = ANY($1)")
        .bind(vec![from, to])
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(MoveResult::Moved)
}
