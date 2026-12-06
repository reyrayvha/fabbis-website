# API Rilis 1

Status: disetujui pemilik (2026-12-03). Belum diimplementasikan.

## Aturan umum

- Awalan `/api`. Isi permintaan dan balasan berupa JSON, kecuali unggah file.
- Endpoint admin ada di `/api/admin` dan butuh cookie sesi. Role diperiksa di server.
- Permintaan yang mengubah data diperiksa header `Origin`-nya (perlindungan CSRF).
- Daftar: `?page=1&per_page=12` (maksimal 50). Balasan `{ "data": [], "page": 1, "per_page": 12, "total": 0 }`.
- Error: `{ "error": { "code": "...", "message": "..." } }`.

| Status | Arti |
|---|---|
| 200, 201, 204 | Berhasil, dibuat, berhasil tanpa isi |
| 400 / 422 | Format salah / isian tidak valid |
| 401 / 403 | Belum login / role tidak boleh |
| 404 | Tidak ditemukan |
| 409 | Bentrok (data ganda, atau pendaftaran sedang tutup) |
| 429 | Terlalu sering |

## Publik

| Method | Path | Fungsi |
|---|---|---|
| GET | `/health` | Cek backend dan database: `200 { "status": "ok", "database": "ok" }`, atau `503` bila database tidak tersambung |
| GET | `/pages/{slug}` | Isi halaman; di Rilis 1 hanya `tentang` |
| GET | `/settings` | Pengaturan publik: kenalan singkat, visi, tahun berdiri, alamat, Instagram, TikTok, nama pengembang |
| GET | `/news?type=&activity_status=` | Berita terbit |
| GET | `/news/{slug}` | Satu berita |
| GET | `/schedules` | Jadwal latihan aktif |
| GET | `/athletes` | Atlet periode aktif: nama, foto, posisi, jurusan, nomor punggung |
| GET | `/organization` | Unit, jabatan, dan pengurus periode aktif |
| GET | `/organization/{code}` | Satu unit: nama, deskripsi, jabatan, dan pengurusnya (nama, foto, jabatan) periode aktif. 404 bila kode tidak ada |
| GET | `/registration-status` | Apakah pendaftaran buka, periode, dan batas waktunya |
| POST | `/registrations` | Daftar anggota (dibatasi lajunya) |
| GET | `/media/{path}` | File publik. File privat tidak dilayani |
| GET | `/albums` | Album galeri yang sudah berfoto (Rilis 2) |
| GET | `/albums/{slug}` | Satu album beserta fotonya (Rilis 2) |
| GET | `/gallery/highlights` | Foto pilihan untuk coverflow Beranda (Rilis 2) |
| GET | `/alumni` | Demisioner dan alumni: nama, angkatan, dan kota/pekerjaan bila diizinkan (Rilis 2) |
| POST | `/alumni` | Alumni mendaftarkan diri ke jaringan alumni; menunggu persetujuan (dibatasi lajunya) (Rilis 2) |
| GET, POST | `/alumni-messages` | Pesan dan kesan yang tampil; kirim pesan dengan foto opsional (dibatasi lajunya) (Rilis 2) |
| GET | `/achievements?level=` | Prestasi, terbaru dulu (Rilis 2) |
| GET, POST | `/news/{slug}/comments` | Komentar yang disetujui; kirim komentar (dibatasi lajunya) (Rilis 2) |
| GET | `/referee-fee` | Tarif wasit per match (Rilis 2) |
| POST | `/referee-requests` | Ajukan permintaan wasit (dibatasi lajunya) (Rilis 2) |
| GET | `/fun-games` | Fun game yang belum lewat (Rilis 2) |
| POST | `/fun-games/{id}/participants` | Daftar fun game, balasan berisi tautan grup (dibatasi lajunya) (Rilis 2) |
| GET | `/birthdays/today` | Orang di Tim yang berulang tahun hari ini (WIB): nama dan foto saja (Rilis 2) |

### Contoh: daftar anggota

`POST /api/registrations` (data contoh)

```json
{
  "nim": "0000000001",
  "full_name": "Peserta Contoh",
  "major": "Jurusan Contoh",
  "cohort_year": 2027,
  "whatsapp": "080000000000",
  "preferred_position": "PG",
  "experience": "Tim SMA"
}
```

`201` → `{ "status": "terdaftar", "period": "2027" }`

- `preferred_position` (`PG`, `SG`, `SF`, `PF`, `C`) dan `experience` boleh kosong.
- Periode ditentukan server, bukan dikirim pengunjung.
- `409 registration_closed` di luar masa pendaftaran.
- `409 already_registered` bila NIM sudah ada di periode itu.

## Login

| Method | Path | Fungsi |
|---|---|---|
| POST | `/admin/auth/login` | Email dan password; memasang cookie sesi (dibatasi lajunya) |
| POST | `/admin/auth/logout` | Menghapus sesi |
| GET | `/admin/auth/me` | Nama dan role yang sedang login |

Gagal login selalu memberi pesan yang sama, tanpa membocorkan apakah email terdaftar.

Rincian (diimplementasikan 2026-12-03):

- `POST /admin/auth/login` isi `{ "email": "...", "password": "..." }`.
  - `200` → `{ "full_name": "...", "email": "...", "role": "kominfo" }`, dan cookie `fabbis_sesi` dipasang.
  - `401 invalid_credentials`: email atau password salah, atau akun nonaktif.
  - `422 invalid_input`: email atau password kosong.
  - `429 too_many_attempts`: 5 kali gagal untuk email yang sama dalam 15 menit.
- `POST /admin/auth/logout`: `204`. Sesi dihapus dan cookie dikosongkan. Tetap `204` walau belum login.
- `GET /admin/auth/me`: `200` dengan isi yang sama seperti login, atau `401 unauthorized`.
- Cookie `fabbis_sesi`: `HttpOnly`, `SameSite=Lax`, `Path=/`, berlaku 7 hari. `Secure` dipasang bila `COOKIE_SECURE=true` (wajib di server HTTPS). Database hanya menyimpan hash SHA-256 token, bukan tokennya.
- Permintaan `POST`, `PUT`, `PATCH`, dan `DELETE` ke `/api/admin` ditolak `403 bad_origin` bila header `Origin` tidak sama dengan `APP_ORIGIN`.
- Format salah (bukan JSON) memberi `400 bad_request`.

## Admin

SA = super admin, KI = KOMINFO. Keduanya boleh semua baris kecuali yang disebut khusus SA.

| Method | Path | Fungsi | Role tambahan |
|---|---|---|---|
| GET, POST | `/admin/users` | Daftar dan tambah akun | Hanya SA |
| PATCH, DELETE | `/admin/users/{id}` | Ubah atau nonaktifkan akun | Hanya SA |
| PATCH | `/admin/auth/password` | Ganti password sendiri | Semua |
| POST | `/admin/media` | Unggah gambar (multipart) | PAO, Manajerial |
| GET, POST | `/admin/news` | Semua berita termasuk draf; tulis berita | |
| GET, PATCH, DELETE | `/admin/news/{id}` | Ubah, terbitkan, arsipkan, hapus | |
| GET, PUT | `/admin/pages/{slug}` | Isi halaman | |
| GET, PUT | `/admin/settings` | Pengaturan situs | |
| GET | `/admin/comments?status=` | Komentar berita (Rilis 2) | Semua admin |
| GET, POST | `/admin/achievements` | Prestasi (Rilis 2) | Manajerial |
| GET, PATCH, DELETE | `/admin/achievements/{id}` | Ubah atau hapus prestasi | Manajerial |
| PATCH, DELETE | `/admin/comments/{id}` | Setujui, tolak, atau hapus permanen | Semua admin |
| GET | `/admin/referee-requests?status=` | Permintaan wasit (Rilis 2) | Pembinaan |
| PATCH, DELETE | `/admin/referee-requests/{id}` | Setujui, tolak, atau hapus permanen | Pembinaan |
| GET, PUT | `/admin/referee-fee` | Tarif wasit | Pembinaan |
| GET, POST | `/admin/fun-games` | Acara fun game (Rilis 2) | Pembinaan |
| PATCH, DELETE | `/admin/fun-games/{id}` | Ubah, buka/tutup, atau hapus acara | Pembinaan |
| GET | `/admin/fun-games/{id}/participants` | Peserta satu acara | Pembinaan |
| DELETE | `/admin/fun-games/{id}/participants/{participant_id}` | Hapus peserta | Pembinaan |
| GET, PUT | `/admin/fun-game-link` | Tautan grup WhatsApp fun game | Pembinaan |
| GET, POST | `/admin/albums` | Album galeri (Rilis 2) | |
| GET, PATCH, DELETE | `/admin/albums/{id}` | Ubah atau hapus album | |
| POST | `/admin/albums/{id}/photos` | Tambah foto ke album | |
| PATCH, DELETE | `/admin/albums/{id}/photos/{media_id}` | Ubah keterangan atau lepas foto | |
| PUT | `/admin/albums/{id}/photo-order` | Atur urutan foto | |
| POST | `/admin/albums/{id}/photos/{media_id}/move` | Pindah foto ke album lain | |
| GET, POST | `/admin/periods` | Periode | PAO |
| PATCH | `/admin/periods/{id}` | Jadwal pendaftaran, aktifkan periode | PAO |
| GET | `/admin/registrations?period_id=&status=` | Daftar pendaftar | PAO |
| PATCH | `/admin/registrations/{id}` | Tandai hadir Tour and Exhibition | PAO |
| POST | `/admin/registrations/{id}/accept` | Jadikan anggota | PAO |
| DELETE | `/admin/registrations/{id}` | Hapus spam; hanya yang masih `terdaftar` | PAO |
| GET | `/admin/registrations/export?period_id=&status=&q=` | Unduh pendaftar sebagai Excel `.xlsx` | PAO |
| GET, POST | `/admin/members` | Anggota | PAO, Manajerial (baca) |
| PATCH, DELETE | `/admin/members/{id}` | Ubah atau hapus (soft delete) | PAO |
| POST | `/admin/members/{id}/alumni` | Jadikan alumni (Rilis 2) | PAO |
| GET, POST | `/admin/alumni` | Alumni (Rilis 2) | PAO |
| PATCH, DELETE | `/admin/alumni/{id}` | Ubah, terima, atau hapus alumni | PAO |
| POST | `/admin/alumni/{id}/merge` | Gabungkan kiriman ke data alumni lama | PAO |
| GET | `/admin/alumni/export` | Unduh alumni sebagai Excel `.xlsx` | PAO |
| GET | `/admin/alumni-messages?status=` | Pesan dan kesan | PAO |
| GET | `/admin/birthdays` | Ulang tahun anggota (Rilis 2) | |
| GET, POST | `/admin/birthday-templates` | Template kartu ulang tahun dan pengaturannya | |
| PUT, DELETE | `/admin/birthday-templates/{id}` | Ubah atau hapus template | |
| PUT | `/admin/birthday-settings` | Template yang dipakai | |
| PATCH, DELETE | `/admin/alumni-messages/{id}` | Sembunyikan, tampilkan, atau hapus pesan | PAO |
| GET | `/admin/athletes?period_id=` | Atlet per periode | Manajerial |
| PUT, DELETE | `/admin/athletes/{period_id}/{member_id}` | Isi atau kosongkan posisi dan nomor punggung (dipakai bagian Main basket di formulir Anggota sejak 2026-12-06) | Manajerial |
| GET | `/admin/units` | Unit beserta jabatannya | |
| PATCH | `/admin/units/{id}` | Nama, deskripsi, tugas utama unit | |
| GET | `/admin/board?period_id=` | Susunan pengurus satu periode | |
| POST | `/admin/board/{period_id}` | Tempatkan anggota di satu jabatan | |
| PATCH, DELETE | `/admin/board/{period_id}/{position_id}/{member_id}` | Ubah jabatan atau lepas | |
| GET, POST | `/admin/schedules` | Jadwal latihan | |
| PATCH, DELETE | `/admin/schedules/{id}` | Ubah jadwal | |

## Berita dan media (diimplementasikan 2026-12-03)

Tanggal dikirim dalam format ISO 8601 (UTC), ditampilkan frontend sebagai WIB. `cover_url` berupa `/api/media/{path}` atau `null`.

**Publik**

- `GET /news?type=&activity_status=&page=&per_page=`: berita berstatus `terbit` dan belum dihapus, terbaru dulu. Tiap item: `slug`, `title`, `type`, `activity_status`, `published_at`, `cover_url`, `excerpt` (isi dengan spasi dan baris baru dirapikan jadi satu spasi, paling banyak 280 karakter), `comment_count` (jumlah komentar yang tampil). Nilai `type` atau `activity_status` yang tidak dikenal memberi `400 bad_request`.
- `GET /news/{slug}`: tambah `body` dan `updated_at`. `404 not_found` bila tidak ada, masih draf, diarsipkan, atau dihapus.
- `GET /media/{path}`: isi file dengan `Content-Type` sesuai jenisnya dan cache satu tahun (nama file acak tidak pernah dipakai ulang). `404` bila file privat atau tidak ada.

**Admin** (berita: SA dan KI; unggah: SA, KI, PAO, Manajerial; role lain `403 forbidden`)

- `POST /admin/media`: `multipart/form-data`, field `file`. `201` → `{ "id": 1, "url": "/api/media/2026/12/....jpg", "mime_type": "image/jpeg", "size_bytes": 123 }`. Ditolak `422 invalid_input` bila bukan JPEG, PNG, atau WebP. Ditolak `413 file_too_large` bila lebih dari 5 MB.
- `GET /admin/news?status=&page=&per_page=`: semua berita yang belum dihapus, termasuk draf dan arsip, yang terakhir diubah dulu. Tiap item: `id`, `slug`, `title`, `type`, `activity_status`, `status`, `published_at`, `updated_at`, `cover_url`.
- `POST /admin/news`: `{ "title", "body", "type", "activity_status", "cover_id", "status" }`. `status` boleh kosong (bawaan `draf`). `201` → isi lengkap seperti `GET /admin/news/{id}`.
- `GET /admin/news/{id}`: field daftar admin ditambah `body`, `cover_id`, `created_at`.
- `PATCH /admin/news/{id}`: field mana saja dari `POST`; `cover_id: null` melepas sampul. `200` → isi lengkap.
- `DELETE /admin/news/{id}`: hapus lunak (`deleted_at`), `204`. Berita hilang dari publik dan dari daftar admin.

Aturan isian:
- `title`: 1–200 karakter.
- `body`: 1–50.000 karakter. Paragraf dipisah baris kosong.
- `type` `umum` wajib tanpa `activity_status`; `lomba` dan `sparring` wajib dengan `activity_status`.
- `cover_id` harus foto publik yang ada.
- Pertama kali berstatus `terbit`, `published_at` diisi waktu sekarang. Terbit ulang dari arsip memakai tanggal lama.

## Periode dan pendaftaran (diimplementasikan 2026-12-03)

Waktu dikirim dan diterima dalam ISO 8601 dengan zona (contoh `2027-01-10T00:00:00+07:00`); balasan selalu UTC. Pendaftaran **buka** bila ada periode aktif, kedua tanggalnya terisi, dan `opens_at <= sekarang < closes_at`.

**Publik**

- `GET /registration-status` → `{ "open": true, "period": "2027", "opens_at": "...", "closes_at": "..." }`. Tanpa periode aktif: `{ "open": false, "period": null, "opens_at": null, "closes_at": null }`.
- `POST /registrations`: isi seperti contoh di atas ditambah `"agree": true`. `201` → `{ "status": "terdaftar", "period": "2027" }`.
  - `nim`: angka saja, 8–15 digit (spasi dibuang).
  - `full_name`, `major`: 2–100 karakter.
  - `cohort_year`: 2000 sampai tahun depan.
  - `whatsapp`: 10–15 digit setelah dirapikan. Awalan `0` atau `+62` disimpan sebagai `62`, supaya bisa dibuka lewat `wa.me`.
  - `experience`: paling banyak 1.000 karakter; kosong disimpan `null`.
  - `birth_day`, `birth_month` (sejak 2026-12-07): tanggal dan bulan lahir tanpa tahun, boleh kosong; diisi berdua atau tidak sama sekali; harus tanggal yang ada (29 Februari boleh).
  - `agree` harus `true`, bila tidak `422 invalid_input`.
  - `409 registration_closed`, `409 already_registered`.
  - `429 too_many_requests`: lebih dari 20 kiriman dari satu alamat IP dalam 10 menit. Batasnya longgar karena banyak mahasiswa memakai Wi-Fi kampus yang sama.

**Admin** (SA, KI, PAO; role lain `403 forbidden`)

- `GET /admin/periods`: semua periode, terbaru dulu. Tiap item: `id`, `name`, `registration_opens_at`, `registration_closes_at`, `is_active`, `registration_count`, `created_at`.
- `POST /admin/periods`: `{ "name", "registration_opens_at", "registration_closes_at" }`. Nama 1–20 karakter dan unik (`409 period_name_taken`). Tanggal boleh kosong, tetapi harus terisi berdua dan tutup sesudah buka. Periode baru tidak aktif. `201` → satu item.
- `PATCH /admin/periods/{id}`: field mana saja dari `POST` ditambah `is_active`. Tanggal bisa dikosongkan dengan `null`. `is_active: true` menonaktifkan periode lain.
- `GET /admin/registrations?period_id=&status=&q=&page=&per_page=`: pendaftar satu periode, terbaru dulu. Tanpa `period_id` dipakai periode aktif. `q` mencari nama atau NIM. Balasan berhalaman ditambah `counts: { "terdaftar", "hadir_te", "anggota" }` untuk periode itu (tanpa saringan status dan `q`). Tiap item: `id`, `nim`, `full_name`, `major`, `cohort_year`, `whatsapp`, `preferred_position`, `experience`, `birth_day`, `birth_month`, `status`, `member_id`, `created_at`.
- `PATCH /admin/registrations/{id}`: `{ "status": "hadir_te" }` atau `{ "status": "terdaftar" }` (batal hadir). Yang sudah `anggota` tidak bisa diubah (`409 already_member`).
- `POST /admin/registrations/{id}/accept`: hanya dari `hadir_te` (`409 not_attended`). Mengembalikan pendaftaran yang sudah berstatus `anggota`. Tanggal dan bulan lahir ikut tersalin ke anggota bila anggotanya belum punya.
- `DELETE /admin/registrations/{id}`: hapus permanen, hanya yang `terdaftar` (`409 cannot_delete`). `204`.
- `GET /admin/registrations/export?period_id=&status=&q=` (Rilis 2, 2026-12-06): saringan sama dengan daftar, tanpa halaman, urut tanggal daftar terlama dulu, paling banyak 5000 baris (`409 export_too_large` bila lebih). Tanpa `period_id` dipakai periode aktif; tidak ada periode `404`. `200` dengan `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, `Content-Disposition: attachment; filename="pendaftar-<periode>-<YYYY-MM-DD>.xlsx"`, `Cache-Control: no-store`. Satu lembar "Pendaftar": No, Tanggal daftar (WIB), NIM, Nama, Jurusan, Angkatan, WhatsApp (`+62...`), Posisi, Pengalaman, Status; baris judul tebal, terkunci saat scroll, dan bersaring.

## Jadwal latihan (diimplementasikan 2026-12-03)

Jam ditulis `HH:MM` dan berarti WIB. `day_of_week`: 1 = Senin sampai 7 = Minggu.

- `GET /schedules`: jadwal yang aktif, urut hari lalu jam mulai. Tiap item: `id`, `day_of_week`, `starts_at`, `ends_at`, `location`, `note`. `note` tampil sebagai label kelompok, misalnya "Tim inti".
- Admin (SA, KI; role lain `403 forbidden`):
  - `GET /admin/schedules`: semua jadwal, termasuk yang nonaktif, ditambah `is_active`.
  - `POST /admin/schedules`: `{ "day_of_week", "starts_at", "ends_at", "location", "note", "is_active" }`. `note` boleh kosong (disimpan `null`); `is_active` bawaan `true`. `201` → satu item.
  - `PATCH /admin/schedules/{id}`: field mana saja dari `POST`; `note: null` mengosongkan catatan. `200` → satu item.
  - `DELETE /admin/schedules/{id}`: hapus permanen, `204`. Untuk menyembunyikan sementara, pakai `is_active: false`.
- Aturan isian (`422 invalid_input`): hari 1–7; jam `HH:MM` valid dan selesai sesudah mulai; lokasi 1–100 karakter; catatan paling banyak 60 karakter.

## Anggota dan atlet (diimplementasikan 2026-12-03)

`photo_url` berupa `/api/media/{path}` atau `null`. Posisi: `PG`, `SG`, `SF`, `PF`, `C`. Kelompok (`squad`) dihapus 2026-12-07.

**Publik**

- `GET /athletes` → `{ "period": "2027", "data": [{ "id", "full_name", "photo_url", "position", "major", "jersey_number", "instagram", "tiktok" }] }`. Atlet periode aktif yang anggotanya belum dihapus, urut posisi (PG sampai C) lalu nama. `id` adalah id anggota. `jersey_number` 0–99 atau `null` bila belum ditetapkan (publik sejak 2026-12-04). `instagram` dan `tiktok` berupa username tanpa `@`, atau `null` (sejak 2026-12-06). Tanpa periode aktif: `{ "period": null, "data": [] }`. Kelompok tidak ditampilkan.

**Anggota** (baca: SA, KI, PAO, Manajerial; ubah: SA, KI, PAO; role lain `403 forbidden`)

- `GET /admin/members?q=&status=&page=&per_page=`: anggota yang belum dihapus, urut nama. `q` mencari nama atau NIM. Tiap item: `id`, `nim`, `full_name`, `major`, `cohort_year`, `whatsapp`, `photo_id`, `photo_url`, `status`, `graduation_year`, `instagram`, `tiktok`, `birth_day`, `birth_month`, `was_board` (pernah tercatat di susunan pengurus, sejak Rilis 2), `created_at`, `updated_at`.
- `POST /admin/members`: `{ "nim", "full_name", "major", "cohort_year", "whatsapp", "photo_id", "status", "graduation_year", "instagram", "tiktok", "birth_day", "birth_month" }`. Hanya `full_name` dan `major` yang wajib; `status` bawaan `aktif` (sejak Rilis 2 hanya `aktif` yang diterima saat membuat). `201` → satu item.
- `PATCH /admin/members/{id}`: field mana saja dari `POST`; field yang boleh kosong bisa dikosongkan dengan `null`. `200` → satu item.
- `DELETE /admin/members/{id}`: hapus lunak (`deleted_at`), `204`. Anggota hilang dari daftar admin dan dari halaman atlet; riwayat pendaftaran tetap.
- Aturan isian (`422 invalid_input`):
  - `nim`: seperti pendaftaran (8–15 angka), boleh kosong untuk alumni lama. Unik: `409 nim_taken` bila sudah dipakai anggota lain. Bila NIM milik anggota yang pernah dihapus, data itu dipulihkan dengan isian baru (sama seperti "Jadikan anggota").
  - `full_name`, `major`: 2–100 karakter.
  - `cohort_year`, `graduation_year`: 1980 sampai tahun depan, boleh kosong; tahun lulus tidak boleh sebelum angkatan.
  - `whatsapp`: dirapikan ke `62...` seperti pendaftaran, boleh kosong.
  - `photo_id`: foto publik yang ada.
  - `instagram`, `tiktok` (sejak 2026-12-06): boleh kosong. Boleh dikirim sebagai username, `@username`, atau tautan profil (`instagram.com/username`, `tiktok.com/@username`); disimpan sebagai username huruf kecil. Instagram 1–30 karakter, TikTok 2–24 karakter; hanya huruf, angka, titik, dan garis bawah. Tampil di publik pada kartu atlet dan pengurus.
  - `birth_day`, `birth_month` (sejak 2026-12-07): seperti pendaftaran; boleh kosong, diisi berdua.
  - `status` (Rilis 2): `aktif`, `demisioner`, atau `alumni`. `demisioner` hanya untuk anggota yang pernah tercatat di susunan pengurus periode mana pun. `alumni` tidak bisa dipilih lewat `PATCH`; pakai `POST /admin/members/{id}/alumni`. Anggota berstatus `alumni` tidak bisa diubah statusnya: `409 member_is_alumni` (hapus data alumninya dulu bila salah).

**Atlet** (SA, KI, Manajerial; role lain `403 forbidden`)

- `GET /admin/athletes?period_id=`: tanpa `period_id` dipakai periode aktif. → `{ "period": { "id", "name" } atau null, "data": [...] }`. Tiap item: `member_id`, `nim`, `full_name`, `major`, `photo_url`, `position`, `jersey_number`. Urut posisi, lalu nama.
- `PUT /admin/athletes/{period_id}/{member_id}`: `{ "position", "jersey_number" }`. Menetapkan atau mengubah atlet. `jersey_number` 0–99 atau `null`. `404` bila periode atau anggota tidak ada (atau anggota sudah dihapus). `200` → satu item.
- `DELETE /admin/athletes/{period_id}/{member_id}`: mencabut status atlet di periode itu, `204`. Data anggota tidak berubah.

**Ulang tahun** (sejak 2026-12-07)

- `GET /birthdays/today` (publik): `{ "data": [{ "full_name", "photo_url" }] }`. Anggota yang belum dihapus, berstatus aktif atau demisioner, tercatat sebagai atlet atau pengurus periode aktif, dan tanggal serta bulan lahirnya hari ini (WIB; lahir 29 Februari dirayakan 28 Februari di tahun bukan kabisat). Urut nama. Tanggal lahir tidak dikirim.
- `GET /admin/birthdays` (SA, KI; role lain `403 forbidden`): `{ "today": "YYYY-MM-DD" (WIB), "data": [...], "missing": [{ "id", "full_name" }] }`. `data`: anggota aktif dan demisioner yang sudah mengisi, tiap item `id`, `full_name`, `photo_url`, `birth_day`, `birth_month`, `in_team` (atlet atau pengurus periode aktif); urut bulan lalu tanggal. `missing`: anggota aktif yang belum mengisi, urut nama.

**Template kartu ulang tahun** (sejak 2026-12-07; SA, KI; role lain `403 forbidden`)

Template = gambar latar 1080×1920 yang didesain KOMINFO di Canva lalu diunggah lewat `POST /admin/media`. Kartu digambar di browser: foto berbingkai, nama di kotak arang, dan tanggal selalu di posisi tetap yang sama dengan desain bawaan (tidak ada tata letak yang disimpan).

- `GET /admin/birthday-templates`: `{ "active_id": id|null, "data": [{ "id", "name", "background_id", "background_url", "updated_at" }] }`. `active_id` null = desain Bawaan FABBIS (tidak tersimpan). Urut nama.
- `POST /admin/birthday-templates`: `{ "name" (1–60), "background_id" }` → `201` template. `422` bila latar bukan gambar publik yang ada atau nama kosong; `409 too_many_templates` bila sudah 20.
- `PUT /admin/birthday-templates/{id}`: isian sama (ganti nama atau gambar) → `200`. `DELETE` → `204`; bila template itu sedang dipakai, kembali ke bawaan dalam transaksi yang sama.
- `PUT /admin/birthday-settings`: `{ "active_id": id|null }` → `200 { active_id }`. `404` bila `active_id` tidak ada. Disimpan di `site_settings` kunci `birthday_template_id`. Teks Salin ucapan tetap di kode frontend dan tidak bisa diubah dari panel (pemilik, 2026-12-07).


## Unit, jabatan, dan pengurus (diimplementasikan 2026-12-03)

Unit punya `code` (huruf kecil, dipakai di alamat `/pengurus/{code}`, tidak bisa diubah), `short_name` (misalnya "PAO"), `name` (kepanjangan), `description`, dan `main_duty`. Urutan unit tetap (`sort_order` dari migrasi). Jabatan tetap dari migrasi (0012) dan tidak bisa ditambah, diubah, atau dihapus lewat API: tiap bidang Kepala bidang, Sekretaris bidang, Staff ahli, Anggota; Ex-officio Ketua Umum, Sekretaris Umum, Bendahara Umum. Jabatan diurutkan `sort_order` lalu nama. Di halaman publik, pengurus berjabatan "Anggota" tampil di bagian anggota bidang; jabatan lain di bagian pimpinan.

**Publik** (hanya nama, foto, dan jabatan; anggota yang dihapus tidak tampil)

- `GET /organization` → `{ "period": "2027", "units": [{ "code", "short_name", "name", "description", "main_duty", "board": [{ "member_id", "full_name", "photo_url", "position", "instagram", "tiktok" }] }] }`. `board` berisi pengurus periode aktif, urut jabatan lalu nama. `member_id` sama dengan `id` di `GET /athletes`, untuk menyatukan orang yang atlet sekaligus pengurus. Tanpa periode aktif: `period` null dan semua `board` kosong.
- `GET /organization/{code}` → `{ "period", "unit": { ...satu unit seperti di atas } }`. `404` bila kode tidak ada.

**Admin** (SA dan KI; role lain `403 forbidden`)

- `GET /admin/units` → daftar unit, tiap unit ditambah `id` dan `positions: [{ "id", "name", "sort_order", "max_holders" }]`. `max_holders` 1 untuk jabatan tunggal (Kepala bidang, Sekretaris bidang, jabatan Ex-officio), `null` bila tanpa batas.
- `PATCH /admin/units/{id}`: `{ "short_name", "name", "description", "main_duty" }`, field mana saja. `200` → satu unit.
- `GET /admin/board?period_id=`: tanpa `period_id` dipakai periode aktif. → `{ "period": { "id", "name" } atau null, "data": [{ "position_id", "member_id", "full_name", "major", "photo_url" }] }`.
- `POST /admin/board/{period_id}`: `{ "position_id", "member_id" }`. `201` → satu item. `404` bila periode, jabatan, atau anggota tidak ada. `409 already_in_unit` bila anggota itu sudah memegang jabatan di bidang yang sama pada periode itu (satu orang satu jabatan per bidang; rangkap di bidang lain boleh). `409 position_filled` bila jabatan tunggal sudah dipegang orang lain; lepas dulu orang itu.
- `PATCH /admin/board/{period_id}/{position_id}/{member_id}`: `{ "position_id" }` jabatan baru di bidang yang sama. `200` → satu item. `404` bila penempatan atau jabatan baru tidak ada; `422 invalid_input` bila jabatan baru di bidang lain; `409 position_filled` seperti di atas.
- `DELETE /admin/board/{period_id}/{position_id}/{member_id}`: `204`.
- Aturan isian (`422 invalid_input`): `short_name` 1–20 karakter; `name` 1–100; `description` paling banyak 1.000; `main_duty` paling banyak 200.

## Halaman Tentang dan pengaturan situs (diimplementasikan 2026-12-03)

Tanpa migrasi baru: memakai tabel `site_pages` dan `site_settings` dari `0001`. Satu-satunya halaman di Rilis 1 adalah `tentang`; slug lain memberi `404`. Isi halaman berupa teks biasa berparagraf (baris kosong memisahkan paragraf), sama seperti berita.

Pengaturan situs terdiri dari kunci tetap berikut. Semuanya publik dan bernilai teks; yang belum diisi bernilai `""` dan situs menampilkan teks bawaan atau menyembunyikannya.

| Kunci | Isi | Aturan |
|---|---|---|
| `intro` | Kenalan singkat di pembuka Beranda | Paling banyak 300 karakter |
| `vision` | Visi FABBIS, satu kalimat | Paling banyak 300 karakter |
| `founded_year` | Tahun berdiri | Kosong, atau tahun 1950 sampai tahun ini |
| `address` | Alamat sekretariat | Paling banyak 200 karakter |
| `instagram_url` | Profil Instagram | Kosong, atau `https://` ke `instagram.com` |
| `tiktok_url` | Profil TikTok | Kosong, atau `https://` ke `tiktok.com` |
| `developer_name` | Nama di "Dikembangkan oleh" | Paling banyak 100 karakter |

Teks satu baris dirapikan: spasi di ujung dibuang, spasi ganda dan baris baru menjadi satu spasi.

**Publik**

- `GET /pages/tentang` → `{ "slug": "tentang", "title", "body", "updated_at" }`. Bila belum pernah diisi: `title` "Tentang FABBIS", `body` `""`, `updated_at` null.
- `GET /settings` → objek berisi ketujuh kunci di atas.

**Admin** (SA dan KI; role lain `403 forbidden`)

- `GET /admin/pages/tentang`: sama seperti publik.
- `PUT /admin/pages/tentang`: `{ "title", "body" }`, keduanya wajib dikirim. `title` 1–100 karakter, `body` paling banyak 20.000 karakter (boleh kosong). `200` → halaman.
- `GET /admin/settings`: sama seperti publik.
- `PUT /admin/settings`: objek berisi ketujuh kunci, semuanya wajib dikirim (kirim `""` untuk mengosongkan). Disimpan sekaligus dalam satu transaksi. `200` → pengaturan. Isian salah memberi `422 invalid_input` dan tidak ada yang tersimpan.

## Alumni dan demisioner (Rilis 2, diimplementasikan 2026-12-04)

Urutan status anggota: `aktif`, lalu `demisioner` (mantan pengurus yang baru selesai menjabat), lalu alumni. Admin mengubahnya manual. Demisioner tetap di tabel `members`; alumni disimpan di tabel `alumni`, bisa berasal dari anggota (`member_id`) atau ditambahkan langsung untuk alumni lama.

**Publik**

- `GET /alumni` → `{ "demisioner": [{ "full_name", "cohort_year" }], "alumni": [{ "full_name", "cohort_year", "domicile"?, "occupation"? }] }`. Demisioner dari anggota berstatus `demisioner` yang belum dihapus; alumni dari tabel `alumni` yang belum dihapus dan berstatus `disetujui`. `domicile` (kota) dan `occupation` (pekerjaan) hanya ada bila terisi dan alumni itu mengizinkan (`show_details`); selain itu field-nya tidak dikirim. Urut angkatan terbaru dulu (angkatan kosong di akhir), lalu nama. Tanpa halaman, karena isinya hanya nama dan tahun; paling banyak 2000 baris per daftar. NIM, WhatsApp, jurusan, dan tahun lulus tidak dikirim.

- `POST /alumni` (jaringan alumni, 2026-12-06): `{ "full_name", "cohort_year", "graduation_year", "major", "whatsapp", "domicile", "occupation", "show_details", "website" }`. Wajib: `full_name`, `cohort_year`, `whatsapp`; lainnya boleh kosong, `show_details` bawaan `false`. Disimpan berstatus `menunggu` dan bertanda diisi sendiri; tampil di situs setelah diterima admin. `202` → `{ "status": "menunggu" }`. `website` adalah jebakan bot: bila terisi, balasan sama tetapi tidak disimpan. Batas laju 3 kiriman per alamat IP per 10 menit. Aturan isian seperti admin, ditambah `domicile` 2–60 karakter dan `occupation` 2–80 karakter (atau kosong).

**Admin** (SA, KI, PAO; role lain `403 forbidden`)

- `POST /admin/members/{id}/alumni`: `{ "graduation_year", "cohort_year" }`, keduanya boleh kosong (dipakai isian anggota bila tidak dikirim). Dalam satu transaksi: membuat data alumni dari anggota (nama, angkatan, jurusan, NIM, WhatsApp, tahun lulus), menautkannya, dan mengubah status anggota menjadi `alumni` (tahun lulus dan angkatan anggota ikut diperbarui). `201` → satu alumni. `409 member_is_alumni` bila sudah alumni; `404` bila anggota tidak ada.
- `GET /admin/alumni?status=&q=&cohort_year=&page=&per_page=`: alumni yang belum dihapus, urut angkatan terbaru lalu nama (`status=menunggu`: kiriman terlama dulu). `status` bawaan `disetujui`. `q` mencari nama atau NIM. Balasan berisi `pending` (jumlah kiriman menunggu). Tiap item: `id`, `full_name`, `cohort_year`, `major`, `graduation_year`, `nim`, `whatsapp`, `domicile`, `occupation`, `show_details`, `status`, `self_submitted`, `member_id`, `created_at`, `updated_at`; untuk kiriman menunggu juga `matches` (alumni disetujui bernama sama tanpa membedakan huruf besar: `[{ "id", "full_name", "cohort_year" }]`), selain itu `[]`.
- `GET /admin/alumni/export`: semua alumni disetujui sebagai `.xlsx` (Nama, Angkatan, Tahun lulus, Jurusan, NIM, WhatsApp, Kota, Pekerjaan, Tampil di situs), urut angkatan; `Cache-Control: no-store`; isian ditulis sebagai teks.
- `POST /admin/alumni`: `{ "full_name", "cohort_year", "major", "graduation_year", "nim", "whatsapp", "domicile", "occupation", "show_details" }`. Hanya `full_name` yang wajib. Langsung `disetujui`. `201` → satu item.
- `PATCH /admin/alumni/{id}`: field mana saja dari `POST`, ditambah `"status": "disetujui"` untuk menerima kiriman (status tidak bisa dikembalikan ke `menunggu`); yang boleh kosong bisa dikosongkan dengan `null`. `200` → satu item.
- `POST /admin/alumni/{id}/merge`: `{ "into_id" }`. Kiriman menunggu `{id}` digabung ke alumni disetujui `into_id`: isian kiriman yang terisi menggantikan isian lama (nama dan NIM lama tetap), lalu kiriman dihapus permanen. `200` → alumni hasil gabungan. `404` bila salah satu tidak ada; `422` bila `{id}` bukan kiriman menunggu atau `into_id` belum disetujui.
- `DELETE /admin/alumni/{id}`: kiriman menunggu dihapus permanen ("Tolak", supaya data pribadinya tidak tersimpan); selain itu hapus lunak. `204`. Bila alumni itu berasal dari anggota, status anggotanya kembali menjadi `demisioner` (bila pernah menjadi pengurus) atau `aktif`.
- Aturan isian (`422 invalid_input`): `full_name` 2–100 karakter; `major` 2–100 karakter atau kosong; `cohort_year` dan `graduation_year` 1980 sampai tahun depan, tahun lulus tidak sebelum angkatan; `nim` dan `whatsapp` seperti anggota. NIM unik di antara alumni yang belum dihapus: `409 nim_taken`.

## Pesan dan kesan (Rilis 2, diimplementasikan 2026-12-06)

Siapa saja boleh menulis (alumni, pengurus, atau siapa pun), tanpa login dan tanpa persetujuan: pesan langsung tampil. Pengurus menyembunyikan atau menghapus yang tidak pantas. Tidak ditautkan ke data alumni.

**Publik**

- `GET /alumni-messages` → `{ "data": [...] }`: pesan yang tampil (`disetujui`), terbaru dulu, paling banyak 100. Tiap item: `id`, `full_name`, `cohort_year` (boleh `null`), `message`, `photo_url` (boleh `null`), `created_at`.
- `POST /alumni-messages`: `multipart/form-data` dengan isian `full_name`, `cohort_year` (boleh kosong), `message`, `website` (jebakan bot), dan file `photo` (opsional). `201` → `{ "status": "disetujui" }`. Foto diperiksa seperti unggahan admin (JPEG, PNG, atau WebP dari isi file, maks 5 MB, nama acak) dan disimpan di `media` tanpa pengunggah. Bila `website` terisi, balasan sama tetapi tidak ada yang disimpan. Batas laju 3 kiriman per alamat IP per 10 menit.
- Aturan isian (`422 invalid_input`): `full_name` 2–60 karakter; `cohort_year` 1980 sampai tahun depan atau kosong; `message` 10–280 karakter (spasi dan baris baru dirapikan menjadi satu spasi).

**Admin** (SA, KI, PAO; role lain `403 forbidden`)

- `GET /admin/alumni-messages?status=&page=&per_page=`: terbaru dulu, dengan `counts` (`menunggu`, `disetujui`, `ditolak`). Tiap item seperti publik ditambah `status` dan `reviewed_at`.
- `PATCH /admin/alumni-messages/{id}`: `{ "status": "disetujui" | "ditolak" }` (di panel: Tampilkan, Sembunyikan). Foto pesan yang disembunyikan ikut tidak bisa dibuka publik. `200` → satu item.
- `DELETE /admin/alumni-messages/{id}`: hapus permanen beserta fotonya, `204`.

## Kejuaraan dan prestasi (Rilis 2, diimplementasikan 2026-12-04)

Tingkat (`level`): `kampus`, `kota`, `provinsi`, `nasional`, `internasional`. Tanggal berformat `YYYY-MM-DD`.

**Publik**

- `GET /achievements?level=&page=&per_page=`: tanggal terbaru dulu. Tiap item: `id`, `title`, `competition`, `level`, `achieved_on`, `description`, `photo_url`, `members` (daftar nama anggota yang ikut dan belum dihapus, urut nama), `news` (`{ "slug", "title" }` bila berita tertaut terbit, selain itu `null`), `album` (`{ "slug", "title" }` bila album tertaut berfoto, selain itu `null`). Beranda memakai `per_page=3`.

**Admin** (SA, KI, Manajerial; role lain `403 forbidden`)

- `GET /admin/achievements?page=&per_page=`: tanggal terbaru dulu. Tiap item: `id`, `title`, `competition`, `level`, `achieved_on`, `description`, `photo_id`, `photo_url`, `news_id`, `album_id`, `members` (`[{ "id", "full_name" }]`), `created_at`, `updated_at`.
- `GET /admin/achievements/{id}`: satu item.
- `POST /admin/achievements`: `{ "title", "competition", "level", "achieved_on", "description", "photo_id", "news_id", "album_id", "member_ids", "make_news", "make_album" }`. `description`, `photo_id`, `news_id`, `album_id` boleh kosong; `member_ids` boleh kosong (prestasi tim). `201` → satu item.
- `make_news: true` (sejak 2026-12-06; diabaikan bila prestasi sudah bertaut berita): membuat berita **draf** jenis `lomba`, status kegiatan `selesai`, judul "{title} {competition}" (dipotong 200 karakter), isi = `description` atau "FABBIS meraih {title} di {competition}.", sampul = `photo_id`, penulis = admin yang menyimpan; slug seperti berita biasa. `make_album: true` (diabaikan bila sudah bertaut album): membuat album berjudul `competition`, tanggal `achieved_on`, bertaut berita prestasi itu bila ada, berisi `photo_id` bila ada. Keduanya disimpan dalam satu transaksi dengan prestasinya. Boleh dipakai Manajerial. `album_id` berisi album yang sudah ada dan berbeda dari sebelumnya (sejak 2026-12-07): foto prestasi (bila ada) ikut ditambahkan di urutan terakhir album itu dalam transaksi yang sama; `403` untuk Manajerial; `422` bila album itu sudah berisi 100 foto.
- `PATCH /admin/achievements/{id}`: field mana saja dari `POST` (termasuk `make_news`, `make_album`); yang boleh kosong bisa dikosongkan dengan `null`. `member_ids` mengganti seluruh daftar. `200` → satu item.
- `DELETE /admin/achievements/{id}`: hapus permanen, `204`. Foto tetap tersimpan di `media`.
- Aturan isian (`422 invalid_input`): `title` 2–80 karakter; `competition` 2–120 karakter; `achieved_on` tanggal sah dari 1980 sampai hari ini (WIB); `description` paling banyak 1000 karakter, kosong menjadi `null`; `photo_id` foto publik yang ada; `news_id` berita yang belum dihapus; `album_id` album yang ada; `member_ids` paling banyak 30, anggota yang ada dan belum dihapus, ganda diabaikan.

## Fun game (Rilis 2, diimplementasikan 2026-12-06)

Satu tautan grup WhatsApp untuk semua fun game, disimpan di `site_settings` kunci `fun_game_group_url`. Waktu acara berupa ISO 8601 berzona (panel mengisi WIB).

**Publik**

- `GET /fun-games` → `{ "data": [...] }`: acara yang waktunya belum lewat, terdekat dulu, paling banyak 50. Tiap item: `id`, `title`, `scheduled_at`, `location`, `description`, `quota` (`null` = tanpa batas), `participant_count`, `is_open`, `can_register` (buka, belum lewat, dan kuota belum penuh).
- `POST /fun-games/{id}/participants`: `{ "full_name", "whatsapp", "website" }`. `201` → `{ "group_url", "already_registered" }`; `group_url` `null` bila tautan belum diisi admin. Nomor yang sudah terdaftar di acara itu tidak disimpan ulang (`already_registered: true`) dan tetap mendapat tautan, walau kuota sudah penuh. `website` adalah isian jebakan bot: bila terisi, balasan `201` dengan `group_url: null` dan tidak disimpan. `404` bila acara tidak ada. `409 fun_game_closed` bila acara ditutup atau sudah lewat; `409 fun_game_full` bila kuota penuh. Batas laju 5 kiriman per alamat IP per 10 menit.
- Aturan isian (`422 invalid_input`): `full_name` 2–60 karakter; `whatsapp` seperti pendaftaran, disimpan berawalan `62`.

**Admin** (SA, KI, Pembinaan; role lain `403 forbidden`)

- `GET /admin/fun-games?page=&per_page=`: waktu terbaru dulu, termasuk yang sudah lewat. Tiap item: `id`, `title`, `scheduled_at`, `location`, `description`, `quota`, `participant_count`, `is_open`, `created_at`.
- `POST /admin/fun-games`: `{ "title", "scheduled_at", "location", "description", "quota", "is_open" }`. `201` → satu item.
- `PATCH /admin/fun-games/{id}`: field mana saja dari `POST`; `description` dan `quota` bisa dikosongkan dengan `null`. `200` → satu item.
- `DELETE /admin/fun-games/{id}`: hapus permanen beserta pesertanya, `204`.
- `GET /admin/fun-games/{id}/participants` → `{ "data": [{ "id", "full_name", "whatsapp", "created_at" }] }`: urut waktu daftar.
- `DELETE /admin/fun-games/{id}/participants/{participant_id}`: `204`.
- `GET /admin/fun-game-link` → `{ "group_url" }` (`""` bila kosong). `PUT /admin/fun-game-link`: `{ "group_url" }`, kosong atau `https://chat.whatsapp.com/...`.
- Aturan isian (`422 invalid_input`): `title` 2–100 karakter; `location` 2–150; `description` paling banyak 1000, kosong menjadi `null`; `scheduled_at` waktu berzona, saat membuat acara tidak boleh sudah lewat; `quota` 1–500 atau `null`. Kuota boleh diturunkan di bawah jumlah peserta (peserta yang ada tidak dihapus, pendaftaran baru tertutup).

## Permintaan wasit (Rilis 2, diimplementasikan 2026-12-06)

Tarif dalam rupiah per wasit untuk satu match. Total = `match_count` × `referees_per_match` × tarif. Tarif disalin ke permintaan saat diajukan. Status sama dengan komentar: `menunggu`, `disetujui`, `ditolak`. Pembayaran di luar website.

**Publik**

- `GET /referee-fee` → `{ "fee_per_referee": 35000 }`.
- `POST /referee-requests`: `{ "requester_name", "organization", "whatsapp", "event_name", "event_date", "location", "match_count", "referees_per_match", "notes", "website" }`. `202` → `{ "status": "menunggu", "fee_per_referee", "total_fee" }`. `website` adalah isian jebakan bot: bila terisi, balasan tetap `202` tetapi permintaan tidak disimpan. Batas laju 5 kiriman per alamat IP per 10 menit (`429 too_many_requests`).
- Aturan isian (`422 invalid_input`): `requester_name` 2–60 karakter; `organization` 2–100; `event_name` 2–100; `location` 2–150 (spasi berlebih dirapikan); `whatsapp` seperti pendaftaran, disimpan berawalan `62`; `event_date` `YYYY-MM-DD`, minimal 3 hari setelah hari ini dan paling lambat 365 hari dari hari ini (WIB); `match_count` 1–50; `referees_per_match` 1–5; `notes` paling banyak 500 karakter, kosong menjadi `null`.

**Admin** (SA, KI, Pembinaan; role lain `403 forbidden`)

- `GET /admin/referee-requests?status=&page=&per_page=`: terbaru dulu. Tiap item: `id`, `requester_name`, `organization`, `whatsapp`, `event_name`, `event_date`, `location`, `match_count`, `referees_per_match`, `fee_per_referee`, `total_fee`, `notes`, `status`, `created_at`, `reviewed_at`. Ditambah `counts`: `{ "menunggu", "disetujui", "ditolak" }`.
- `PATCH /admin/referee-requests/{id}`: `{ "status" }`. Mencatat `reviewed_at` (kosong lagi bila kembali `menunggu`). `200` → satu item.
- `DELETE /admin/referee-requests/{id}`: hapus permanen, `204`.
- `GET /admin/referee-fee` → `{ "fee_per_referee" }`. `PUT /admin/referee-fee`: `{ "fee_per_referee" }`, bilangan bulat 1.000–1.000.000. `200` → isi yang sama. Hanya berlaku untuk permintaan baru.

## Komentar berita (Rilis 2, diimplementasikan 2026-12-04)

Komentar berupa teks biasa (ditampilkan sebagai teks, baris baru dipertahankan). Status: `menunggu`, `disetujui`, `ditolak`. Hanya yang `disetujui` tampil di situs. Sejak 2026-12-06 komentar baru langsung `disetujui`; `ditolak` berarti disembunyikan admin; `menunggu` hanya ada pada komentar lama atau yang dikembalikan admin.

**Publik**

- `GET /news/{slug}/comments` → `{ "data": [{ "id", "author_name", "body", "created_at" }] }`: komentar disetujui, terlama dulu, paling banyak 200. `404` bila berita tidak ada atau belum terbit.
- `POST /news/{slug}/comments`: `{ "author_name", "body", "website" }`. `201` → `{ "status": "disetujui" }` (sejak 2026-12-06; sebelumnya `202` menunggu). `website` adalah isian jebakan bot yang disembunyikan di formulir: bila terisi, balasan tetap `201` tetapi komentar tidak disimpan. Batas laju 5 kiriman per alamat IP per 10 menit (`429 too_many_requests`). `404` bila berita tidak ada atau belum terbit.
- Aturan isian (`422 invalid_input`): `author_name` 2–60 karakter (spasi berlebih dirapikan); `body` 2–1000 karakter setelah spasi di awal dan akhir dibuang, paling banyak dua baris kosong berturut-turut.

**Admin** (semua admin yang login)

- `GET /admin/comments?status=&page=&per_page=`: terbaru dulu. Tiap item: `id`, `author_name`, `body`, `status`, `created_at`, `reviewed_at`, `news_slug`, `news_title`. Ditambah `counts`: `{ "menunggu", "disetujui", "ditolak" }` (semua komentar, tanpa saringan).
- `PATCH /admin/comments/{id}`: `{ "status" }`. Mencatat `reviewed_at` (kosong lagi bila dikembalikan ke `menunggu`). `200` → satu item.
- `DELETE /admin/comments/{id}`: hapus permanen, `204`.
- Komentar ikut terhapus bila beritanya dihapus permanen dari database. Berita yang diarsipkan atau dihapus lunak menyembunyikan komentarnya dari situs.

## Galeri per kegiatan (Rilis 2, diimplementasikan 2026-12-04)

Album berisi foto satu kegiatan. Foto diunggah dulu lewat `POST /admin/media`, lalu ditambahkan ke album. Foto pertama (urutan terkecil) menjadi sampul. Tanggal kegiatan berformat `YYYY-MM-DD`.

**Publik**

- `GET /albums?page=&per_page=`: hanya album yang punya minimal satu foto, tanggal kegiatan terbaru dulu. Tiap item: `slug`, `title`, `activity_date`, `photo_count`, `cover_url`.
- `GET /albums/{slug}`: `slug`, `title`, `activity_date`, `news` (`{ "slug", "title" }` bila berita tertaut sudah terbit, selain itu `null`), `photos` (`[{ "url", "caption" }]` urut). `404` bila tidak ada atau belum berfoto.
- `GET /gallery/highlights`: sampai 9 foto untuk coverflow Beranda, dari album terbaru, paling banyak 3 foto per album. Tiap item: `id` (id foto), `url`, `caption`, `album_slug`, `album_title`, `activity_date`. Kosong bila belum ada foto.

**Admin** (SA dan KI)

- `GET /admin/albums?page=&per_page=`: semua album, termasuk yang belum berfoto, tanggal kegiatan terbaru dulu. Tiap item: `id`, `slug`, `title`, `activity_date`, `news_id`, `photo_count`, `cover_url`.
- `POST /admin/albums`: `{ "title", "activity_date", "news_id" }`; `news_id` boleh kosong. `201` → isi lengkap seperti `GET /admin/albums/{id}`.
- `GET /admin/albums/{id}`: field daftar ditambah `news_title` dan `photos` (`[{ "media_id", "url", "caption", "sort_order" }]` urut).
- `PATCH /admin/albums/{id}`: field mana saja dari `POST`; `news_id: null` melepas tautan berita. `200` → isi lengkap.
- `DELETE /admin/albums/{id}`: hapus album beserta daftar fotonya, `204`. File foto tetap tersimpan di `media`.
- `POST /admin/albums/{id}/photos`: `{ "media_id", "caption" }`; `caption` boleh kosong. Foto ditaruh di urutan terakhir. `201` → satu foto. `409 photo_in_album` bila foto itu sudah ada di album.
- `PATCH /admin/albums/{id}/photos/{media_id}`: `{ "caption" }`, `null` mengosongkan. `200` → satu foto.
- `DELETE /admin/albums/{id}/photos/{media_id}`: lepas foto dari album, `204`.
- `PUT /admin/albums/{id}/photo-order`: `{ "media_ids": [...] }` berisi semua foto album tepat sekali, dalam urutan baru. `200` → isi lengkap.
- `POST /admin/albums/{id}/photos/{media_id}/move` (sejak 2026-12-07): `{ "to_album_id" }`. Foto dilepas dari album ini dan ditaruh di urutan terakhir album tujuan beserta keterangannya, dalam satu transaksi. `204`. `422` bila tujuan sama dengan asal atau album tujuan sudah berisi 100 foto; `404` bila album tujuan tidak ada atau foto tidak ada di album asal; `409 photo_in_album` bila foto itu sudah ada di album tujuan.

Aturan isian (`422 invalid_input`):
- `title`: 1–120 karakter.
- `activity_date`: tanggal sah, tidak lebih dari satu tahun ke depan.
- `news_id`: berita yang ada dan belum dihapus (status apa saja).
- `media_id`: foto publik yang ada.
- `caption`: paling banyak 200 karakter; kosong disimpan `null`.
- Satu album paling banyak 100 foto.
- Slug album dibuat dari judul seperti slug berita (cadangan `album`), tetap walau judul diubah.

## Akun admin (diimplementasikan 2026-12-04)

Tanpa migrasi baru: memakai tabel `admin_users` dan `sessions` dari `0001`. Akun pertama tetap dibuat lewat perintah `buat-super-admin`; akun berikutnya lewat panel `/admin/akun`.

Akun di balasan: `{ "id", "full_name", "email", "role", "is_active" }`. Hash password tidak pernah dikirim. `role` salah satu dari `super_admin`, `kominfo`, `pao`, `komper`, `manajerial`, `pembinaan`.

**Hanya SA** (role lain, termasuk KOMINFO, `403 forbidden`)

- `GET /admin/users` → `{ "data": [akun] }`, yang aktif dulu, lalu urut nama.
- `POST /admin/users`: `{ "full_name", "email", "role", "password" }`. `201` → akun. `409 email_taken` bila email sudah dipakai akun lain (huruf besar dan kecil dianggap sama). Password awal diberikan SA ke pemilik akun di luar website.
- `PATCH /admin/users/{id}`: `{ "full_name", "email", "role", "is_active", "password" }`, field mana saja. `password` dipakai bila pemilik akun lupa password. Mengganti password atau menonaktifkan akun menghapus semua sesi akun itu. `409 cannot_change_self` bila SA mengubah role atau status akunnya sendiri; `409 last_super_admin` bila perubahan membuat tidak ada SA aktif.
- `DELETE /admin/users/{id}`: menonaktifkan (bukan menghapus), `204`. Aturan `409` sama dengan `PATCH`.

**Semua admin**

- `PATCH /admin/auth/password`: `{ "current_password", "new_password" }`. `204`. Sesi lain milik akun itu dihapus; sesi yang sedang dipakai tetap. `422 wrong_password` bila password sekarang salah. Lima kali salah dalam 15 menit memberi `429 too_many_attempts`.

Aturan isian (`422 invalid_input`): `full_name` 1–100 karakter; `email` berisi `@`, paling banyak 254 karakter, disimpan huruf kecil; password 10–128 karakter.

## Aturan perilaku

- Slug berita dibuat server dari judul saat berita dibuat (huruf kecil, angka, tanda hubung, maksimal 80 karakter); bila bentrok diberi akhiran angka (`-2`, `-3`). Slug tidak berubah saat judul diubah.
- Menerima anggota berjalan dalam satu transaksi: hanya dari `hadir_te`; bila NIM sudah ada di `members`, data itu dipakai (dan dipulihkan bila pernah dihapus); status pendaftaran menjadi `anggota`.
- Mengaktifkan satu periode menonaktifkan periode lain dalam transaksi yang sama.
- Akun yang dinonaktifkan kehilangan semua sesinya. SA terakhir tidak bisa dinonaktifkan. `DELETE` akun berarti menonaktifkan.
- Balasan publik tidak pernah memuat NIM, WhatsApp, atau angkatan.
