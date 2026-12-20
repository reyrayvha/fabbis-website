# Website FABBIS

Website resmi **FABBIS** (Family of Basketball), UKM Bola Basket UIN Sunan Gunung Djati Bandung. Pengunjung bisa mengenal FABBIS, membaca kabar, dan mendaftar jadi anggota. Pengurus mengisi semuanya lewat panel admin, tanpa perlu menyentuh kode.

![Beranda FABBIS](docs/gambar/beranda.webp)

> Status: fitur selesai, belum di-deploy. Nama, foto, dan isi pada gambar di halaman ini adalah data contoh.

## Tampilan

| Tim | Kabar |
|---|---|
| ![Halaman Tim berisi kartu pemain dan pengurus](docs/gambar/tim.webp) | ![Halaman Kabar dengan berita utama](docs/gambar/kabar.webp) |
| **Prestasi** | **Galeri** |
| ![Jejak prestasi di Beranda](docs/gambar/prestasi.webp) | ![Halaman Galeri berisi album kegiatan](docs/gambar/galeri.webp) |
| **Tentang** | **Panel admin** |
| ![Halaman Tentang FABBIS](docs/gambar/tentang.webp) | ![Beranda panel admin](docs/gambar/admin.webp) |

Di ponsel:

<p>
  <img src="docs/gambar/hp-beranda.webp" width="260" alt="Beranda di ponsel">
  <img src="docs/gambar/hp-tim.webp" width="260" alt="Halaman Tim di ponsel">
</p>

## Fitur

**Untuk pengunjung** (tanpa login)

- Profil FABBIS, bidang, dan kartu tim per periode
- Berita dengan komentar, galeri foto per kegiatan, dan jejak prestasi
- Pendaftaran anggota baru selama masa pendaftaran dibuka
- Jadwal latihan, pendaftaran fun game, dan permintaan wasit
- Halaman alumni: daftar per angkatan, gabung jaringan alumni, pesan dan kesan

**Untuk pengurus** (`/admin`)

- Kelola berita, galeri, prestasi, anggota, pengurus, alumni, jadwal, dan isi situs
- Kelola pendaftar per periode dan unduh datanya ke Excel
- Kartu ucapan ulang tahun anggota, bisa memakai desain sendiri
- Hak akses per role: super admin, KOMINFO, PAO, KOMPER, Manajerial, Pembinaan

## Teknologi

| Bagian | Dipakai |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4, GSAP |
| Backend | Rust, Axum, SQLx |
| Database | PostgreSQL 16 |
| Deploy | Docker Compose, Caddy (HTTPS otomatis) |

```
browser -> Caddy -> Next.js (halaman)
                 -> Axum (/api) -> PostgreSQL
```

## Menjalankan di komputer sendiri

Perlu Docker, Rust stable, dan Node.js 24. Jalankan dari folder repo.

1. Salin `.env.example` menjadi `.env`, lalu ganti password database di `POSTGRES_PASSWORD` dan `DATABASE_URL` (harus sama).
2. Pasang paket frontend:

   ```
   npm --prefix frontend ci
   ```

3. Nyalakan database:

   ```
   docker compose up -d db
   ```

4. Nyalakan backend. Tabel database dibuat otomatis:

   ```
   cargo run --manifest-path backend/Cargo.toml
   ```

5. Di terminal lain, nyalakan frontend:

   ```
   npm --prefix frontend run dev
   ```

6. Buka <http://localhost:3000>. Situs masih kosong sampai diisi lewat panel admin.

Untuk masuk ke panel admin, buat super admin pertama. Password diketik di terminal dan tidak terlihat:

```
cargo run --manifest-path backend/Cargo.toml -- buat-super-admin --email kominfo@contoh.id --nama "Nama Admin"
```

Lalu masuk di <http://localhost:3000/admin>.

## Pemeriksaan sebelum commit

Backend, dari folder `backend/` (tes butuh database menyala):

```
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
```

Frontend, dari folder `frontend/`:

```
npm run lint
npx tsc --noEmit
npm run build
```

## Isi repo

| Folder | Isi |
|---|---|
| `frontend/` | Situs publik dan panel admin |
| `backend/` | API dan tesnya |
| `migrations/` | Skema database |
| `deploy/` | Caddy, backup, dan pemulihan |
| `docs/` | Dokumentasi |

## Dokumentasi

- [Panduan pengurus](docs/PANDUAN-PENGURUS.md): cara memakai panel admin
- [Deploy dan backup](docs/DEPLOY.md): memasang situs di VPS
- [Serah terima](docs/SERAH-TERIMA.md): kontak, tagihan, dan akun saat ganti pengurus
- [PRD](docs/PRD.md): fitur dan aturan bisnis
- [Arsitektur](docs/ARCHITECTURE.md), [API](docs/API.md), dan [desain](docs/DESIGN.md)
- [Progres](docs/PROGRESS.md) dan [keputusan](docs/DECISIONS.md)
