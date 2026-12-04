#!/usr/bin/env bash
# Pulihkan FABBIS dari backup buatan deploy/backup.sh. Panduan: docs/DEPLOY.md.
#
#   deploy/restore.sh /var/backups/fabbis/fabbis-db_TANGGAL.dump [/var/backups/fabbis/fabbis-uploads_TANGGAL.tar.gz]
#
# Isi database sekarang DITIMPA dengan isi backup. Sebelum itu skrip ini membuat backup
# keadaan sekarang dulu, jadi pemulihan yang salah pilih file masih bisa dibatalkan.
set -euo pipefail

if [ $# -lt 1 ] || [ $# -gt 2 ]; then
    echo "pakai: deploy/restore.sh <file-db.dump> [file-uploads.tar.gz]" >&2
    exit 2
fi
for f in "$@"; do
    [ -f "$f" ] || { echo "file tidak ada: $f" >&2; exit 2; }
done
# Path lengkap, karena skrip pindah ke folder akar repo sebelum memakainya.
db_file=$(realpath "$1")
uploads_file=${2:+$(realpath "$2")}

cd "$(dirname "$0")/.."
ENV_FILE=${ENV_FILE:-.env}
compose=(docker compose -f docker-compose.prod.yml --env-file "$ENV_FILE")

echo "Database akan ditimpa dengan: $db_file"
[ -n "$uploads_file" ] && echo "Foto akan dipulihkan dari:    $uploads_file"
read -r -p "Ketik PULIHKAN untuk lanjut: " answer
if [ "$answer" != "PULIHKAN" ]; then
    echo "Dibatalkan."
    exit 1
fi

echo "1/4 backup keadaan sekarang dulu"
bash deploy/backup.sh

echo "2/4 hentikan backend dan frontend (situs sementara tidak bisa dibuka)"
"${compose[@]}" stop backend frontend

# Kalau langkah berikut gagal, backend dan frontend tetap dinyalakan lagi.
trap '"${compose[@]}" start backend frontend' EXIT

echo "3/4 pulihkan database"
# --clean --if-exists: tabel yang ada di backup dihapus lalu dibuat ulang.
# --single-transaction: berhasil semua atau tidak berubah sama sekali.
"${compose[@]}" exec -T db sh -c \
    'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner --single-transaction' \
    < "$db_file"

if [ -n "$uploads_file" ]; then
    echo "4/4 pulihkan foto"
    # Backend sedang berhenti, jadi pakai container sementara dengan volume foto yang sama.
    # File yang sudah ada dan bernama sama ditimpa; file lain dibiarkan.
    "${compose[@]}" run --rm --no-deps -T --entrypoint tar backend -xzf - -C /data/uploads \
        < "$uploads_file"
else
    echo "4/4 foto tidak dipulihkan (file foto tidak diberikan)"
fi

echo "Selesai. Backend dan frontend dinyalakan lagi."
