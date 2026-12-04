# Deploy dan backup

Panduan memasang website FABBIS di VPS sendiri, memperbaruinya, dan memulihkannya dari backup. Ditulis untuk yang baru pertama kali memegang server.

## Gambaran

Di VPS berjalan empat container Docker, diatur oleh `docker-compose.prod.yml`:

| Container | Isi | Bisa diakses dari internet? |
|---|---|---|
| `caddy` | Pintu depan. Membuat dan memperpanjang sertifikat HTTPS otomatis, meneruskan `/api` ke backend dan sisanya ke frontend | Ya, port 80 dan 443 |
| `frontend` | Next.js (halaman situs dan panel admin) | Tidak, hanya lewat Caddy |
| `backend` | Rust/Axum (API). Menjalankan migrasi database otomatis saat menyala | Tidak, hanya lewat Caddy |
| `db` | PostgreSQL 16 | Tidak sama sekali |

Data yang harus dijaga ada di dua volume Docker: `pgdata` (database) dan `uploads` (foto). Keduanya dibackup oleh `deploy/backup.sh`.

Beda dengan Vercel: di sini tidak ada yang otomatis dari GitHub. Kode diambil ke VPS dengan `git`, lalu dibangun dan dijalankan dengan satu perintah Docker Compose.

## Yang perlu disiapkan

- **VPS**: Ubuntu 24.04 LTS, minimal 2 vCPU, RAM 4 GB (bisa 2 GB bila ditambah swap, lihat langkah 3), SSD 40 GB. Pilih lokasi Indonesia atau Singapura supaya cepat dibuka dari Bandung.
- **Domain**, misalnya `fabbis.id` atau `fabbis.com`, dengan akses ke pengaturan DNS-nya.
- Akses ke repo GitHub (repo privat butuh token atau deploy key, lihat langkah 4).
- Akun Google Drive (atau penyimpanan lain yang didukung rclone) untuk salinan backup.

## Pemasangan pertama

Perintah di bawah diketik di terminal VPS, kecuali disebut lain. Ganti `contoh.id` dengan domain asli dan `IP_VPS` dengan alamat IP dari penyedia VPS.

### 1. Arahkan domain ke VPS

Di pengaturan DNS tempat membeli domain, buat record:

| Tipe | Nama | Nilai |
|---|---|---|
| A | `@` | `IP_VPS` |

Perubahan DNS butuh beberapa menit sampai beberapa jam. Cek dari komputer sendiri: `nslookup contoh.id` harus menampilkan `IP_VPS`. Caddy baru bisa membuat sertifikat HTTPS setelah ini benar.

### 2. Masuk ke VPS dan amankan dasarnya

```
ssh root@IP_VPS
apt update && apt upgrade -y
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw enable
```

`ufw` adalah firewall: hanya SSH, HTTP, dan HTTPS yang dibuka.

### 3. Pasang Docker (dan swap bila RAM 2 GB)

```
curl -fsSL https://get.docker.com | sh
docker --version
```

Bila RAM hanya 2 GB, tambah swap 4 GB supaya build Rust tidak kehabisan memori:

```
fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

### 4. Ambil kode

```
git clone https://github.com/reyrayvha/fabbis-website.git /opt/fabbis
cd /opt/fabbis
git checkout main
```

Bila repo privat, Git meminta username dan password: isi password dengan *personal access token* GitHub (Settings, Developer settings, Personal access tokens, izin baca repo saja).

### 5. Isi pengaturan

```
cp .env.production.example .env
openssl rand -hex 24
nano .env
```

Isi `DOMAIN` (tanpa `https://`) dan `POSTGRES_PASSWORD` (tempel hasil `openssl` tadi). Simpan dengan Ctrl+O, Enter, lalu keluar dengan Ctrl+X. Lalu batasi siapa yang boleh membacanya:

```
chmod 600 .env
```

Jangan pernah mengirim isi `.env` ke chat, GitHub, atau orang lain.

### 6. Nyalakan

```
docker compose -f docker-compose.prod.yml up -d --build
```

Build pertama 10–20 menit (Rust paling lama). Cek keadaannya:

```
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f caddy
```

Keluar dari log dengan Ctrl+C (container tetap jalan). Setelah Caddy menulis `certificate obtained successfully`, buka `https://contoh.id` dan `https://contoh.id/api/health` (harus `{"status":"ok","database":"ok"}`).

### 7. Buat akun super admin pertama

```
docker compose -f docker-compose.prod.yml exec backend fabbis-backend buat-super-admin --email kominfo@contoh.id --nama "Nama Admin"
```

Password diketik dua kali tanpa terlihat di layar (minimal 10 karakter). Lalu login di `https://contoh.id/admin`. Akun pengurus lain dibuat dari menu **Akun** di panel admin (`/admin/akun`); pemilik akun mengganti password awalnya lewat tautan **Password** di pojok atas.

### 8. Backup harian otomatis

Coba sekali dulu:

```
bash deploy/backup.sh
ls -lh /var/backups/fabbis
```

Lalu jadwalkan tiap pukul 02.30:

```
crontab -e
```

Tambahkan baris ini di paling bawah, lalu simpan:

```
30 2 * * * cd /opt/fabbis && bash deploy/backup.sh >> /var/log/fabbis-backup.log 2>&1
```

Backup di VPS disimpan `KEEP_DAYS` hari (bawaan 14), yang lebih lama dihapus otomatis.

### 9. Salinan backup ke Google Drive (rclone)

Backup yang hanya ada di VPS ikut hilang bila VPS rusak atau berhenti dibayar. rclone menyalinnya ke luar.

```
curl https://rclone.org/install.sh | bash
rclone config
```

Di `rclone config`: pilih `n` (remote baru), beri nama `gdrive`, pilih jenis Google Drive, kosongkan client id dan secret, pilih scope `drive.file`, lalu jawab `n` untuk *auto config*. VPS tidak punya browser, jadi rclone memberi perintah `rclone authorize "drive" ...`: jalankan perintah itu di komputer sendiri (pasang rclone dulu), login Google di browser, lalu tempel kode yang muncul kembali ke VPS.

Setelah itu isi di `.env`:

```
RCLONE_REMOTE=gdrive:fabbis-backup
```

Coba: `bash deploy/backup.sh`, lalu `rclone ls gdrive:fabbis-backup` harus menampilkan file backup. Salinan di Google Drive disimpan 60 hari.

### 10. Uji pemulihan sekali

Backup yang belum pernah dicoba dipulihkan belum bisa dipercaya. Lakukan sekali setelah situs berisi beberapa data:

```
ls /var/backups/fabbis
bash deploy/restore.sh /var/backups/fabbis/fabbis-db_TANGGAL.dump /var/backups/fabbis/fabbis-uploads_TANGGAL.tar.gz
```

Ketik `PULIHKAN` saat diminta. Skrip membuat backup keadaan sekarang dulu, menghentikan situs sebentar, memulihkan database dan foto, lalu menyalakan situs lagi.

## Memperbarui situs

Setelah ada perubahan yang sudah digabung ke `main` di GitHub:

```
cd /opt/fabbis
bash deploy/backup.sh
git pull
docker compose -f docker-compose.prod.yml up -d --build
```

Migrasi database baru berjalan otomatis saat backend menyala. Situs tidak bisa dibuka beberapa detik saat container diganti.

## Perintah yang sering dipakai

| Keperluan | Perintah (dari `/opt/fabbis`) |
|---|---|
| Lihat status | `docker compose -f docker-compose.prod.yml ps` |
| Lihat log backend | `docker compose -f docker-compose.prod.yml logs --tail 100 backend` |
| Nyalakan ulang semua | `docker compose -f docker-compose.prod.yml restart` |
| Matikan semua (data tetap) | `docker compose -f docker-compose.prod.yml down` |
| Log backup | `tail -50 /var/log/fabbis-backup.log` |

Jangan pernah menjalankan `docker compose down -v` atau `docker volume rm`: itu menghapus database dan foto.

## Bila VPS rusak atau pindah VPS

1. Siapkan VPS baru dan lakukan langkah 1–6 (database masih kosong).
2. Pasang rclone dengan remote yang sama (langkah 9), lalu ambil backup terakhir:
   ```
   mkdir -p /var/backups/fabbis
   rclone copy gdrive:fabbis-backup /var/backups/fabbis
   ```
3. Pulihkan file terbaru dengan `deploy/restore.sh` (langkah 10). Akun admin ikut pulih, jadi langkah 7 tidak perlu.
4. Pasang lagi cron backup (langkah 8).

## Mencoba di komputer pengembang

Susunan yang sama bisa dijalankan di komputer sendiri untuk diuji, tanpa domain. Buat file env terpisah (jangan menimpa `.env` pengembangan), misalnya `../env-uji-prod`:

```
DOMAIN=localhost
POSTGRES_USER=fabbis
POSTGRES_PASSWORD=passworduji123456789
POSTGRES_DB=fabbis
HTTP_PORT=8880
HTTPS_PORT=8443
BACKUP_DIR=../backup-uji
```

```
docker compose -p fabbis-uji -f docker-compose.prod.yml --env-file ../env-uji-prod up -d --build
curl -k https://localhost:8443/api/health
```

Sertifikatnya buatan Caddy sendiri, jadi `curl` butuh `-k` dan browser akan memperingatkan. Untuk skrip backup di Git Bash Windows, jalankan dengan `MSYS_NO_PATHCONV=1 COMPOSE_PROJECT_NAME=fabbis-uji ENV_FILE=<path env>`. Hapus setelah selesai dengan `docker compose -p fabbis-uji -f docker-compose.prod.yml --env-file ../env-uji-prod down -v` (hanya data uji).
