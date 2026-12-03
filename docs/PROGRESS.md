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
- [ ] Pasang Rust (`cargo` belum ada); Node.js 24 sudah ada
- [ ] Setup backend, frontend, Docker Compose; pindahkan skema `0002`–`0004` ke `docs/rencana-skema/`
- [ ] Login admin
- [ ] Berita dan upload foto
- [ ] Periode dan pendaftaran
- [ ] Jadwal, atlet, pengurus, struktur (termasuk halaman tiap bidang)
- [ ] Beranda dan Tentang
- [ ] Uji bersama KOMINFO, deploy, backup
