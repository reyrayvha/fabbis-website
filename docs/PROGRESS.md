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
- [ ] Login admin
- [ ] Berita dan upload foto
- [ ] Periode dan pendaftaran
- [ ] Jadwal, atlet, pengurus, struktur (termasuk halaman tiap bidang)
- [ ] Beranda dan Tentang
- [ ] Uji bersama KOMINFO, deploy, backup
