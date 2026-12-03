use sqlx::PgPool;

pub async fn insert(
    db: &PgPool,
    file_path: &str,
    mime_type: &str,
    size_bytes: i32,
    uploaded_by: i64,
) -> sqlx::Result<i64> {
    sqlx::query_scalar(
        "INSERT INTO media (file_path, mime_type, size_bytes, uploaded_by)
         VALUES ($1, $2, $3, $4) RETURNING id",
    )
    .bind(file_path)
    .bind(mime_type)
    .bind(size_bytes)
    .bind(uploaded_by)
    .fetch_one(db)
    .await
}

/// Jenis file (MIME) bila path tercatat dan publik.
pub async fn find_public_mime(db: &PgPool, file_path: &str) -> sqlx::Result<Option<String>> {
    sqlx::query_scalar("SELECT mime_type FROM media WHERE file_path = $1 AND NOT is_private")
        .bind(file_path)
        .fetch_optional(db)
        .await
}

/// Untuk sampul berita: foto harus ada, publik, dan berupa gambar.
pub async fn is_public_image(db: &PgPool, id: i64) -> sqlx::Result<bool> {
    sqlx::query_scalar(
        "SELECT EXISTS (SELECT 1 FROM media
         WHERE id = $1 AND NOT is_private AND mime_type LIKE 'image/%')",
    )
    .bind(id)
    .fetch_one(db)
    .await
}
