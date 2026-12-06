# Arsitektur

## Gambaran

Browser -> Caddy (HTTPS) -> Next.js (halaman) dan Axum (`/api`) -> PostgreSQL. File unggahan disimpan di disk server pada Rilis 1.

## Tech stack

| Bagian | Pilihan |
|---|---|
| Backend | Rust, Axum, Tokio, SQLx, serde, validator, argon2, tracing, thiserror, tower-http, rust_xlsxwriter (ekspor Excel) |
| Database | PostgreSQL 16 |
| Frontend | Next.js, React, TypeScript strict, Tailwind CSS, TanStack Query, React Hook Form, Zod, GSAP (ScrollTrigger) untuk animasi |
| Auth | Sesi di database, cookie `HttpOnly`, `Secure`, `SameSite=Lax` |
| Deploy | Docker Compose, Caddy, VPS dan domain milik sendiri |

## Struktur folder

```
backend/src/
  main.rs       # baca konfigurasi, sambung database, jalankan migrasi, nyalakan server
  lib.rs        # susunan router (dipakai main.rs dan tes)
  config.rs     # variabel lingkungan
  error.rs      # tipe error dan format JSON error
  routes/       # satu file per fitur: handler HTTP
  services/     # aturan bisnis (dibuat saat fitur pertama)
  repositories/ # query SQLx (dibuat saat fitur pertama)
frontend/src/
  app/          # (public): situs publik dengan header, footer, latar lapangan; admin: panel tanpa hiasan
  components/
  lib/          # klien API, skema Zod
migrations/     # hanya migrasi rilis aktif; dijalankan otomatis saat backend menyala
docs/rencana-skema/  # rancangan skema rilis berikutnya, belum dijalankan
docker-compose.yml   # PostgreSQL untuk pengembangan
docker-compose.prod.yml  # produksi: db, backend, frontend, Caddy (docs/DEPLOY.md)
backend/Dockerfile, frontend/Dockerfile  # image produksi, dibangun dari folder akar repo
deploy/              # Caddyfile, backup.sh, restore.sh
.env.example         # pengembangan; .env.production.example untuk VPS
docs/
```

## Menjalankan saat pengembangan

1. Salin `.env.example` menjadi `.env` lalu ganti password database.
2. `docker compose up -d db`: PostgreSQL di `127.0.0.1:5432`, data di volume `fabbis_pgdata`.
3. `cargo run --manifest-path backend/Cargo.toml`: backend di `127.0.0.1:8080`, migrasi berjalan otomatis.
4. `npm --prefix frontend run dev`: frontend di `localhost:3000`; `/api/*` diteruskan ke backend (`API_URL`, bawaan `http://127.0.0.1:8080`).
5. Cek: `http://localhost:3000/api/health`.

Pustaka backend kecil tambahan:
- `dotenvy`: membaca `.env` saat pengembangan.
- `tracing-subscriber`: menulis log.
- `getrandom` dan `sha2`: membuat token sesi acak dan hash-nya.
- `rpassword`: mengetik password tanpa terlihat di terminal.

Akun super admin pertama dibuat dari terminal (password diketik tanpa terlihat, minimal 10 karakter). Perintah ini hanya jalan bila belum ada super admin aktif; akun berikutnya dibuat lewat panel admin.

```
cargo run --manifest-path backend/Cargo.toml -- buat-super-admin --email kominfo@contoh.id --nama "Nama Admin"
```

## Konvensi

- Nama di kode dan tabel berbahasa Inggris; nilai enum dan teks antarmuka berbahasa Indonesia.
- API di bawah `/api`, admin di `/api/admin`. Daftar endpoint ditulis di `docs/API.md` sebelum diimplementasikan.
- Format error seragam: `{ "error": { "code": "...", "message": "..." } }`.
- Daftar panjang memakai pagination.
- Waktu disimpan `timestamptz`, ditampilkan sebagai WIB.

## Database

- Perubahan skema hanya lewat file migrasi baru. File yang sudah pernah dijalankan tidak diedit.
- `0001` dan `0002` untuk Rilis 1 (`0002`: ringkasan dan tugas utama unit, kode unit huruf kecil, jabatan awal tiap bidang). `0003_rilis2_galeri` untuk galeri `0004_rilis2_alumni` untuk alumni dan demisioner, `0005_rilis2_komentar` untuk komentar berita, `0006_rilis2_prestasi` untuk kejuaraan dan prestasi, `0007_rilis2_wasit` untuk permintaan wasit, dan `0008_rilis2_fungame` untuk fun game (Rilis 2).
- Backend menjalankan semua file di `migrations/` saat menyala. Karena itu rancangan rilis berikutnya disimpan di `docs/rencana-skema/` (dipindah 2026-12-03, lalu digeser dari `0002`–`0004` menjadi `0003`–`0005`). Mulai Rilis 2 rancangan dipindah per fitur, bukan per rilis: tabel satu fitur dipindah ke file migrasi baru bernomor berikutnya saat fitur itu dikerjakan, sisanya tetap di rancangan. Nomor file rancangan bukan nomor migrasi akhirnya.
- Rancangan awal (waktu itu bernama `0001`–`0004`, sebelum `0002` Rilis 1 ditambahkan) lolos dijalankan berurutan di PostgreSQL 16 (2026-12-03): 32 tabel. Diuji dengan data palsu: NIM ganda per periode, dua periode aktif, anggota tanpa `member_id`, berita lomba tanpa status kegiatan, berita terbit tanpa tanggal, email admin ganda beda huruf besar (semua ditolak), dan total tarif wasit. Aturan lain belum diuji.
- Rancangan `0003`–`0005` diubah 2026-12-04 dan belum dijalankan ulang: tabel `alumni`, tarif wasit per wasit per match, `events.payment_info`, `event_forms` (dokumen persyaratan per event), `team_documents` per dokumen, dan statistik pemain (`matches`, `player_stats`) dibuang. `0001`, `0002`, lalu rancangan `0003`–`0005` lolos dijalankan berurutan di database sementara (2026-12-04): 32 tabel; total wasit 4 match × 3 wasit × 35.000 = 420.000; jumlah wasit 0 dan nama alumni satu huruf ditolak. Tiap rancangan diuji lagi saat dipindah ke `migrations/`.

## Keamanan

- Password di-hash Argon2id; batas percobaan login 5 kali gagal per email per 15 menit, dicatat di memori backend (hilang saat backend restart). Bila email tidak terdaftar, backend tetap memeriksa hash tiruan supaya lama balasan tidak membocorkan email mana yang ada.
- Sesi: token acak 32 byte di cookie, hash SHA-256 di tabel `sessions`, berlaku 7 hari. Sesi kedaluwarsa dihapus saat ada login baru.
- Permintaan yang mengubah data di `/api/admin` harus membawa header `Origin` yang sama dengan `APP_ORIGIN`.
- Query selalu berparameter.
- Role diperiksa di server, bukan hanya disembunyikan di UI.
- API publik tidak pernah mengirim NIM, WhatsApp, atau berkas privat.
- Form publik dibatasi lajunya. Pendaftaran anggota: 20 kiriman per alamat IP per 10 menit; komentar berita: 5 kiriman per alamat IP per 10 menit ditambah isian jebakan bot. Dicatat di memori. Saat pengembangan IP diambil dari koneksi langsung. Di produksi backend hanya bisa dihubungi lewat Caddy dan `TRUST_PROXY=true`, jadi IP diambil dari alamat terakhir `X-Forwarded-For` (yang dilihat Caddy sendiri; alamat palsu dari pengunjung tidak dipakai).
- Upload: hanya gambar (berkas tim ditentukan di Rilis 3), cek isi file, batasi ukuran, ganti nama file. Rilis 1: JPEG, PNG, WebP, maksimal 5 MB, disimpan di `UPLOAD_DIR` (bawaan `uploads/`, tidak di-commit) dengan nama `tahun/bulan/acak.ext`. File hanya dilayani bila tercatat di tabel `media` dan tidak privat.
- Isi berita berupa teks biasa dan ditampilkan sebagai teks oleh React (otomatis di-escape), jadi tidak perlu pembersih HTML. Jangan pernah memakai `dangerouslySetInnerHTML` untuk isi berita atau komentar.
- Halaman publik di Next.js mengambil data dari backend di sisi server (`API_URL`), saat diminta, tidak saat build. Jadi build tidak butuh backend menyala, dan berita baru langsung tampil.
- Rahasia hanya di `.env`, tidak di-commit.
- Produksi: hanya Caddy yang membuka port (80, 443). Database dan backend tidak bisa dihubungi dari internet. Caddy memasang HSTS, `X-Frame-Options: DENY`, `nosniff`, dan membatasi isi permintaan 6 MB. Cookie sesi `Secure`. Container berjalan sebagai pengguna biasa, bukan root (kecuali Caddy dan PostgreSQL dari image resminya).
- Backup harian database dan foto (`deploy/backup.sh`), 14 hari di VPS dan 60 hari di penyimpanan luar lewat rclone. Cara memulihkan: `docs/DEPLOY.md`.
