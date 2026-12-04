#!/usr/bin/env bash
# Backup FABBIS: database (pg_dump) dan foto unggahan, lalu salinan ke penyimpanan luar (rclone).
# Dijalankan di VPS, biasanya otomatis tiap malam lewat cron. Panduan: docs/DEPLOY.md.
#
#   deploy/backup.sh
#
# Pengaturan dibaca dari .env di folder akar repo: BACKUP_DIR, KEEP_DAYS, RCLONE_REMOTE.
set -euo pipefail

cd "$(dirname "$0")/.."
ENV_FILE=${ENV_FILE:-.env}
set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

BACKUP_DIR=${BACKUP_DIR:-/var/backups/fabbis}
KEEP_DAYS=${KEEP_DAYS:-14}
RCLONE_REMOTE=${RCLONE_REMOTE:-}
# Salinan di penyimpanan luar disimpan lebih lama daripada di VPS.
REMOTE_KEEP_DAYS=${REMOTE_KEEP_DAYS:-60}
compose=(docker compose -f docker-compose.prod.yml --env-file "$ENV_FILE")

stamp=$(date +%Y-%m-%d_%H%M%S)
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
db_file="$BACKUP_DIR/fabbis-db_$stamp.dump"
uploads_file="$BACKUP_DIR/fabbis-uploads_$stamp.tar.gz"

echo "[$(date '+%F %T')] backup mulai"

# Database dalam format custom (terkompresi, bisa dipulihkan dengan pg_restore).
# Ditulis ke .part dulu supaya backup yang gagal di tengah tidak terlihat seperti backup utuh.
"${compose[@]}" exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom' \
    > "$db_file.part"
# Pastikan file bisa dibaca pg_restore sebelum dianggap jadi.
"${compose[@]}" exec -T db pg_restore --list < "$db_file.part" > /dev/null
mv "$db_file.part" "$db_file"

# Semua foto unggahan.
"${compose[@]}" exec -T backend tar -C /data/uploads -czf - . > "$uploads_file.part"
mv "$uploads_file.part" "$uploads_file"
chmod 600 "$db_file" "$uploads_file"

echo "database: $db_file ($(du -h "$db_file" | cut -f1))"
echo "foto:     $uploads_file ($(du -h "$uploads_file" | cut -f1))"

# Hapus backup di VPS yang lebih tua dari KEEP_DAYS hari. Hanya file buatan skrip ini.
find "$BACKUP_DIR" -maxdepth 1 -type f -name 'fabbis-*' -mtime +"$KEEP_DAYS" -print -delete

if [ -n "$RCLONE_REMOTE" ]; then
    rclone copy "$BACKUP_DIR" "$RCLONE_REMOTE" --include "*_$stamp.*"
    rclone delete "$RCLONE_REMOTE" --include "fabbis-*" --min-age "${REMOTE_KEEP_DAYS}d"
    echo "salinan luar: $RCLONE_REMOTE"
else
    echo "RCLONE_REMOTE kosong: belum ada salinan di luar VPS"
fi

echo "[$(date '+%F %T')] backup selesai"
