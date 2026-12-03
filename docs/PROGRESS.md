# Progres

Rilis aktif: **1**. Fase: perencanaan.

## Selesai

- [x] PRD (draf)
- [x] ERD dan skema SQL (diuji di PostgreSQL 16, lihat `ARCHITECTURE.md`)
- [x] Logo diterima
- [x] Harness proyek

## Berikutnya (berurutan)

- [x] Konfirmasi keputusan Usulan yang memengaruhi Rilis 1 (rilis, Next.js, akun anggota)
- [x] `git init` dan commit pertama
- [x] Uji `0001` sampai `0004` di PostgreSQL
- [x] Daftar API Rilis 1 di `docs/API.md`
- [x] Desain: arah Lapangan dipilih (menggantikan Opsi B), lihat `docs/DESIGN.md`
- [x] Frontend publik dengan data contoh (dikerjakan lebih dulu atas permintaan pemilik): Beranda, Atlet, Berita, Bidang. Ada di `frontend/` (Next.js 16, Tailwind 4, GSAP). Lint, cek tipe, dan build lolos; dicek di 375 dan 1280. Jalankan: `npm --prefix frontend run dev`. Belum: halaman detail berita, Tentang, formulir pendaftaran, sambungan ke API.
- [x] Tambahan frontend (2026-12-03): bola basket memantul di latar, dan galeri coverflow di Beranda dengan data contoh (referensi ikapmibandung.site, lihat `DECISIONS.md`). Alumni tetap Rilis 2.
- [x] Tambahan frontend (2026-12-03, lanjutan): gaya komik, logo besar miring, deret atlet geser, section "Apa itu FABBIS?" di bawah layar pertama, peta pendaftaran bergaya level dengan "SWISH!". Teks sejarah dan visi masih placeholder.
- [x] Desain frontend dinyatakan selesai oleh pemilik (2026-12-03): lapangan kartun dengan tembakan tiga angka, footer berkolom, navbar tanpa tombol daftar. Placeholder yang menunggu pengurus: teks Tentang (sejarah, visi), tautan Instagram/TikTok, alamat sekretariat, nama pengembang.
- [x] Pasang Rust (2026-12-03): Rust stable 1.100.1 (target MSVC) dengan clippy dan rustfmt, plus Visual Studio 2022 Build Tools (C++). Program contoh `cargo run` berhasil. Node.js 24 sudah ada.
- [x] Setup backend, frontend, Docker Compose (2026-12-03): kerangka Axum di `backend/` dengan `GET /api/health` dan format error seragam; `docker-compose.yml` untuk PostgreSQL 16; `.env.example`; Next.js meneruskan `/api` ke backend. Skema `0002`–`0004` dipindah ke `docs/rencana-skema/`. Bukti: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test` (2 tes) lolos; migrasi `0001` jalan otomatis (14 tabel, 8 unit); `/api/health` memberi 200 langsung dan lewat `localhost:3000`; lint, cek tipe, build frontend lolos. Cara menjalankan: `docs/ARCHITECTURE.md`.
- [x] Login admin (2026-12-03): `POST /api/admin/auth/login`, `logout`, `GET /me`; sesi di tabel `sessions` (hash token, 7 hari), cookie HttpOnly, Argon2id, batas 5 gagal per email per 15 menit, cek `Origin`. Perintah `buat-super-admin` untuk akun pertama. Halaman `/admin/login` dan `/admin` (halo, role, keluar); halaman publik dipindah ke grup `(public)` tanpa mengubah alamat. Bukti: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test` (17 tes, 5 di antaranya dengan database sungguhan) lolos; lint, cek tipe, build frontend lolos; dicoba di browser (375 dan desktop): belum login dialihkan, password salah ditolak, login, reload tetap login, cookie tidak terbaca JavaScript, keluar. Belum: `buat-super-admin` belum dicoba sampai mengetik password (butuh terminal interaktif); hanya penolakannya yang diuji. `cargo test` butuh PostgreSQL menyala.
- [x] Berita dan upload foto (2026-12-03): API publik `GET /api/news`, `/api/news/{slug}`, `/api/media/{*path}`; API admin `POST /api/admin/media` (JPEG/PNG/WebP, cek isi file, maks 5 MB, nama acak) dan CRUD `/api/admin/news` (slug tetap, `-2`/`-3` bila bentrok, hapus = soft delete, hanya SA dan KOMINFO). Frontend: `/berita` (filter jenis, halaman), `/berita/[slug]` (paragraf sebagai teks, bagikan), berita terbaru di Beranda, panel `/admin/berita` (daftar per status, tulis, ubah, arsip, hapus, upload sampul). Bukti: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test` (34 tes) lolos; lint, cek tipe, build frontend lolos; dicoba di browser dengan server uji: validasi form kosong, tulis dan terbitkan dengan foto, tampil di `/berita`, detail, dan Beranda (foto lewat optimasi `next/image`), teks `<script>` tampil sebagai teks, 375 px tanpa geser samping, arsip membuat berita hilang dari situs (detail jadi 404). Belum: tombol Hapus tidak dicoba di browser (hanya lewat tes API); halaman 404 masih bawaan Next (bahasa Inggris); akses role lain ke panel berita hanya diuji lewat API.
- [x] Periode dan pendaftaran (2026-12-03): API publik `GET /api/registration-status` dan `POST /api/registrations` (validasi di server, NIM sekali per periode, WhatsApp dirapikan ke `62...`, centang persetujuan wajib, batas 20 kiriman per IP per 10 menit); API admin periode (buat, ubah tanggal, aktifkan satu) dan pendaftar (daftar per periode dengan jumlah per status dan pencarian, tandai/batal hadir TE, jadikan anggota dalam satu transaksi, hapus yang masih terdaftar), untuk SA, KOMINFO, PAO. Tanpa migrasi baru. Frontend: halaman `/daftar` (formulir atau pesan tutup/segera buka), Beranda memakai status asli, panel `/admin/periode` dan `/admin/pendaftaran`. `LoginLimiter` diganti nama `RateLimiter`. Bukti: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test` (47 tes, 7 baru untuk pendaftaran dengan database sungguhan) lolos; lint, cek tipe, build frontend lolos; dicoba di browser dengan server uji: buat dan aktifkan periode (jam WIB benar), `/daftar` tutup lalu buka, kirim kosong ditolak per isian, kirim data contoh berhasil, NIM ganda ditolak, Beranda menampilkan masa daftar, tandai hadir, jadikan anggota, hapus; 375 px tanpa geser samping. Belum: pesan NIM ganda di formulir hanya diuji lewat API, belum lewat klik; batas laju per IP perlu disesuaikan saat deploy di belakang reverse proxy (lihat `ARCHITECTURE.md`); tombol "Gabung 2027" di pembuka masih bertuliskan 2027 tetap.
- [ ] Jadwal, atlet, pengurus, struktur (termasuk halaman tiap bidang)
- [ ] Beranda dan Tentang
- [ ] Uji bersama KOMINFO, deploy, backup
