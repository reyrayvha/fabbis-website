# Arsitektur

## Gambaran

Browser -> Caddy (HTTPS) -> Next.js (halaman) dan Axum (`/api`) -> PostgreSQL. File unggahan disimpan di disk server pada Rilis 1.

## Tech stack

| Bagian | Pilihan |
|---|---|
| Backend | Rust, Axum, Tokio, SQLx, serde, validator, argon2, tracing, thiserror, tower-http |
| Database | PostgreSQL 16 |
| Frontend (usulan) | Next.js, React, TypeScript strict, Tailwind CSS, TanStack Query, React Hook Form, Zod |
| Auth | Sesi di database, cookie `HttpOnly`, `Secure`, `SameSite=Lax` |
| Deploy | Docker Compose, Caddy, VPS dan domain milik sendiri |

## Struktur folder (rencana)

```
backend/src/
  main.rs
  config.rs
  error.rs
  routes/       # satu file per fitur: handler HTTP
  services/     # aturan bisnis
  repositories/ # query SQLx
frontend/src/
  app/          # halaman: (public) dan admin
  components/
  lib/          # klien API, skema Zod
migrations/
docs/
```

## Konvensi

- Nama di kode dan tabel berbahasa Inggris; nilai enum dan teks antarmuka berbahasa Indonesia.
- API di bawah `/api`, admin di `/api/admin`. Daftar endpoint ditulis di `docs/API.md` (belum dibuat) sebelum diimplementasikan.
- Format error seragam: `{ "error": { "code": "...", "message": "..." } }`.
- Daftar panjang memakai pagination.
- Waktu disimpan `timestamptz`, ditampilkan sebagai WIB.

## Database

- Perubahan skema hanya lewat file migrasi baru. File yang sudah pernah dijalankan tidak diedit.
- `0001` untuk Rilis 1. `0002` sampai `0004` adalah rancangan rilis berikutnya.
- Perhatian: `sqlx migrate run` menjalankan semua file di `migrations/`. Rancangan rilis berikutnya perlu dipindahkan ke `docs/rencana-skema/` saat setup.
- Skema belum diuji di database.

## Keamanan

- Password di-hash Argon2; batas percobaan login.
- Query selalu berparameter.
- Role diperiksa di server, bukan hanya disembunyikan di UI.
- API publik tidak pernah mengirim NIM, WhatsApp, atau berkas privat.
- Form publik dibatasi lajunya.
- Upload: hanya gambar (berkas tim ditentukan di Rilis 3), cek isi file, batasi ukuran, ganti nama file.
- Isi berita disanitasi sebelum ditampilkan.
- Rahasia hanya di `.env`, tidak di-commit.
