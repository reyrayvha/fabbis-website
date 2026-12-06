use std::collections::HashMap;

use serde::{Deserialize, Serialize};
use sqlx::PgPool;
use time::{Date, OffsetDateTime};

use crate::services::gallery::serialize_date;

/// Sama dengan enum `achievement_level` di database (migrasi 0006).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "achievement_level", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum Level {
    Kampus,
    Kota,
    Provinsi,
    Nasional,
    Internasional,
}

/// Isian prestasi yang sudah divalidasi.
pub struct AchievementRecord {
    pub title: String,
    pub competition: String,
    pub level: Level,
    pub achieved_on: Date,
    pub description: Option<String>,
    pub photo_id: Option<i64>,
    pub news_id: Option<i64>,
    pub album_id: Option<i64>,
    pub member_ids: Vec<i64>,
}

#[derive(Debug, Serialize)]
pub struct LinkRef {
    pub slug: String,
    pub title: String,
}

#[derive(Debug, Serialize)]
pub struct PublicAchievement {
    pub id: i64,
    pub title: String,
    pub competition: String,
    pub level: Level,
    #[serde(serialize_with = "serialize_date")]
    pub achieved_on: Date,
    pub description: Option<String>,
    pub photo_url: Option<String>,
    pub members: Vec<String>,
    pub news: Option<LinkRef>,
    pub album: Option<LinkRef>,
}

#[derive(sqlx::FromRow)]
struct PublicRow {
    id: i64,
    title: String,
    competition: String,
    level: Level,
    achieved_on: Date,
    description: Option<String>,
    photo_url: Option<String>,
    news_slug: Option<String>,
    news_title: Option<String>,
    album_slug: Option<String>,
    album_title: Option<String>,
}

#[derive(Debug, Clone, Serialize, sqlx::FromRow)]
pub struct MemberRef {
    pub id: i64,
    pub full_name: String,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct AdminAchievement {
    pub id: i64,
    pub title: String,
    pub competition: String,
    pub level: Level,
    #[serde(serialize_with = "serialize_date")]
    pub achieved_on: Date,
    pub description: Option<String>,
    pub photo_id: Option<i64>,
    pub photo_url: Option<String>,
    pub news_id: Option<i64>,
    pub album_id: Option<i64>,
    #[sqlx(skip)]
    pub members: Vec<MemberRef>,
    #[serde(with = "time::serde::rfc3339")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    pub updated_at: OffsetDateTime,
}

/// Anggota (belum dihapus) tiap prestasi, urut nama.
async fn members_of(db: &PgPool, ids: &[i64]) -> sqlx::Result<HashMap<i64, Vec<MemberRef>>> {
    let rows: Vec<(i64, i64, String)> = sqlx::query_as(
        "SELECT am.achievement_id, m.id, m.full_name
         FROM achievement_members am JOIN members m ON m.id = am.member_id
         WHERE am.achievement_id = ANY($1) AND m.deleted_at IS NULL
         ORDER BY lower(m.full_name), m.id",
    )
    .bind(ids)
    .fetch_all(db)
    .await?;
    let mut map: HashMap<i64, Vec<MemberRef>> = HashMap::new();
    for (achievement_id, id, full_name) in rows {
        map.entry(achievement_id)
            .or_default()
            .push(MemberRef { id, full_name });
    }
    Ok(map)
}

pub async fn list_public(
    db: &PgPool,
    level: Option<Level>,
    limit: i64,
    offset: i64,
) -> sqlx::Result<(Vec<PublicAchievement>, i64)> {
    let rows: Vec<PublicRow> = sqlx::query_as(
        "SELECT a.id, a.title, a.competition, a.level, a.achieved_on, a.description,
                CASE WHEN m.id IS NULL THEN NULL ELSE '/api/media/' || m.file_path END AS photo_url,
                n.slug AS news_slug, n.title AS news_title,
                al.slug AS album_slug, al.title AS album_title
         FROM achievements a
         LEFT JOIN media m ON m.id = a.photo_id AND NOT m.is_private
         LEFT JOIN news n ON n.id = a.news_id AND n.status = 'terbit' AND n.deleted_at IS NULL
         LEFT JOIN albums al ON al.id = a.album_id
              AND EXISTS (SELECT 1 FROM album_photos ap WHERE ap.album_id = al.id)
         WHERE ($1::achievement_level IS NULL OR a.level = $1)
         ORDER BY a.achieved_on DESC, a.id DESC LIMIT $2 OFFSET $3",
    )
    .bind(level)
    .bind(limit)
    .bind(offset)
    .fetch_all(db)
    .await?;
    let total = sqlx::query_scalar(
        "SELECT count(*) FROM achievements WHERE ($1::achievement_level IS NULL OR level = $1)",
    )
    .bind(level)
    .fetch_one(db)
    .await?;

    let ids: Vec<i64> = rows.iter().map(|r| r.id).collect();
    let mut members = members_of(db, &ids).await?;
    let items = rows
        .into_iter()
        .map(|r| {
            let link = |slug: Option<String>, title: Option<String>| {
                slug.zip(title).map(|(slug, title)| LinkRef { slug, title })
            };
            PublicAchievement {
                members: members
                    .remove(&r.id)
                    .unwrap_or_default()
                    .into_iter()
                    .map(|m| m.full_name)
                    .collect(),
                news: link(r.news_slug, r.news_title),
                album: link(r.album_slug, r.album_title),
                id: r.id,
                title: r.title,
                competition: r.competition,
                level: r.level,
                achieved_on: r.achieved_on,
                description: r.description,
                photo_url: r.photo_url,
            }
        })
        .collect();
    Ok((items, total))
}

macro_rules! admin_select {
    () => {
        "SELECT a.id, a.title, a.competition, a.level, a.achieved_on, a.description, a.photo_id,
                CASE WHEN m.id IS NULL THEN NULL ELSE '/api/media/' || m.file_path END AS photo_url,
                a.news_id, a.album_id, a.created_at, a.updated_at
         FROM achievements a LEFT JOIN media m ON m.id = a.photo_id AND NOT m.is_private "
    };
}

async fn with_members(
    db: &PgPool,
    mut items: Vec<AdminAchievement>,
) -> sqlx::Result<Vec<AdminAchievement>> {
    let ids: Vec<i64> = items.iter().map(|a| a.id).collect();
    let mut members = members_of(db, &ids).await?;
    for a in &mut items {
        a.members = members.remove(&a.id).unwrap_or_default();
    }
    Ok(items)
}

pub async fn list_admin(
    db: &PgPool,
    limit: i64,
    offset: i64,
) -> sqlx::Result<(Vec<AdminAchievement>, i64)> {
    let items = sqlx::query_as(concat!(
        admin_select!(),
        "ORDER BY a.achieved_on DESC, a.id DESC LIMIT $1 OFFSET $2"
    ))
    .bind(limit)
    .bind(offset)
    .fetch_all(db)
    .await?;
    let total = sqlx::query_scalar("SELECT count(*) FROM achievements")
        .fetch_one(db)
        .await?;
    Ok((with_members(db, items).await?, total))
}

pub async fn find_admin(db: &PgPool, id: i64) -> sqlx::Result<Option<AdminAchievement>> {
    let item: Option<AdminAchievement> =
        sqlx::query_as(concat!(admin_select!(), "WHERE a.id = $1"))
            .bind(id)
            .fetch_optional(db)
            .await?;
    Ok(match item {
        Some(a) => with_members(db, vec![a]).await?.pop(),
        None => None,
    })
}

/// Jumlah anggota yang ada dan belum dihapus di antara `ids`.
pub async fn count_live_members(db: &PgPool, ids: &[i64]) -> sqlx::Result<i64> {
    sqlx::query_scalar("SELECT count(*) FROM members WHERE id = ANY($1) AND deleted_at IS NULL")
        .bind(ids)
        .fetch_one(db)
        .await
}

pub async fn album_exists(db: &PgPool, id: i64) -> sqlx::Result<bool> {
    sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM albums WHERE id = $1)")
        .bind(id)
        .fetch_one(db)
        .await
}

/// Berita draf yang dibuatkan dari prestasi (centang Jadikan berita).
pub struct NewNews {
    pub slug: String,
    pub title: String,
    pub body: String,
    pub author_id: i64,
}

/// Album yang dibuatkan dari prestasi (centang Buat album).
pub struct NewAlbum {
    pub slug: String,
    pub title: String,
}

/// Simpan baru (`id` kosong) atau ganti seluruh isian, termasuk daftar anggota, dalam satu
/// transaksi. Berita draf dan album yang diminta ikut dibuat di transaksi yang sama dan
/// ditautkan. `photo_into`: album yang sudah ada dan baru dipilih; foto prestasi ditambahkan
/// di urutan paling belakang (dilewati bila sudah ada). Mengembalikan id, atau `None` bila
/// `id` tidak ada.
pub async fn save(
    db: &PgPool,
    id: Option<i64>,
    a: &AchievementRecord,
    new_news: Option<&NewNews>,
    new_album: Option<&NewAlbum>,
    photo_into: Option<i64>,
) -> sqlx::Result<Option<i64>> {
    let mut tx = db.begin().await?;
    let mut news_id = a.news_id;
    if let Some(n) = new_news {
        news_id = Some(
            sqlx::query_scalar(
                "INSERT INTO news (title, slug, body, type, activity_status, cover_id, status,
                                   author_id)
                 VALUES ($1, $2, $3, 'lomba', 'selesai', $4, 'draf', $5)
                 RETURNING id",
            )
            .bind(&n.title)
            .bind(&n.slug)
            .bind(&n.body)
            .bind(a.photo_id)
            .bind(n.author_id)
            .fetch_one(&mut *tx)
            .await?,
        );
    }
    let mut album_id = a.album_id;
    if let Some(al) = new_album {
        let new_id: i64 = sqlx::query_scalar(
            "INSERT INTO albums (slug, title, activity_date, news_id) VALUES ($1, $2, $3, $4)
             RETURNING id",
        )
        .bind(&al.slug)
        .bind(&al.title)
        .bind(a.achieved_on)
        .bind(news_id)
        .fetch_one(&mut *tx)
        .await?;
        if let Some(photo) = a.photo_id {
            sqlx::query(
                "INSERT INTO album_photos (album_id, media_id, sort_order) VALUES ($1, $2, 0)",
            )
            .bind(new_id)
            .bind(photo)
            .execute(&mut *tx)
            .await?;
        }
        album_id = Some(new_id);
    }
    if let (Some(target), Some(photo)) = (photo_into.filter(|_| new_album.is_none()), a.photo_id) {
        sqlx::query(
            "INSERT INTO album_photos (album_id, media_id, sort_order)
             SELECT $1, $2, COALESCE(MAX(sort_order) + 1, 0) FROM album_photos WHERE album_id = $1
             ON CONFLICT DO NOTHING",
        )
        .bind(target)
        .bind(photo)
        .execute(&mut *tx)
        .await?;
        sqlx::query("UPDATE albums SET updated_at = now() WHERE id = $1")
            .bind(target)
            .execute(&mut *tx)
            .await?;
    }
    let saved: Option<i64> = match id {
        None => Some(
            sqlx::query_scalar(
                "INSERT INTO achievements (title, competition, level, achieved_on, description,
                                           photo_id, news_id, album_id)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id",
            )
            .bind(&a.title)
            .bind(&a.competition)
            .bind(a.level)
            .bind(a.achieved_on)
            .bind(a.description.as_deref())
            .bind(a.photo_id)
            .bind(news_id)
            .bind(album_id)
            .fetch_one(&mut *tx)
            .await?,
        ),
        Some(id) => {
            sqlx::query_scalar(
                "UPDATE achievements SET title = $2, competition = $3, level = $4,
                        achieved_on = $5, description = $6, photo_id = $7, news_id = $8,
                        album_id = $9, updated_at = now()
                 WHERE id = $1 RETURNING id",
            )
            .bind(id)
            .bind(&a.title)
            .bind(&a.competition)
            .bind(a.level)
            .bind(a.achieved_on)
            .bind(a.description.as_deref())
            .bind(a.photo_id)
            .bind(news_id)
            .bind(album_id)
            .fetch_optional(&mut *tx)
            .await?
        }
    };
    let Some(saved) = saved else {
        return Ok(None);
    };
    sqlx::query("DELETE FROM achievement_members WHERE achievement_id = $1")
        .bind(saved)
        .execute(&mut *tx)
        .await?;
    sqlx::query(
        "INSERT INTO achievement_members (achievement_id, member_id)
         SELECT $1, unnest($2::bigint[])",
    )
    .bind(saved)
    .bind(&a.member_ids)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(Some(saved))
}

pub async fn delete(db: &PgPool, id: i64) -> sqlx::Result<bool> {
    let result = sqlx::query("DELETE FROM achievements WHERE id = $1")
        .bind(id)
        .execute(db)
        .await?;
    Ok(result.rows_affected() == 1)
}
