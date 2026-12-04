# Uji bersama KOMINFO (Rilis 1)

Daftar uji ini dipakai sebelum situs dipasang di VPS. Tujuannya: KOMINFO, yang nanti mengurus isi situs, mencoba semua fitur Rilis 1 seperti pemakaian sehari-hari, lalu mencatat apa yang membingungkan, salah, atau kurang. Hasilnya diperbaiki sebelum deploy.

Pengujian dilakukan di komputer pengembang. Pengembang menyiapkan server (bagian "Persiapan"); penguji cukup memakai browser.

## Aturan selama uji

- **Pakai data contoh, bukan data asli.** Jangan mengisi NIM, nomor WhatsApp, atau foto orang sungguhan. Contoh: NIM `1209999001`, WhatsApp `081200000001`, nama "Atlet Contoh".
- **Semua isi uji akan dibuang.** Database uji terpisah dari situs asli, dan isinya tidak dipindah ke VPS. Isi asli (cerita, pengurus, jadwal) dimasukkan lagi setelah situs online.
- **Catat apa pun yang terasa janggal**, walau kecil: tulisan yang membingungkan, tombol yang susah ditemukan, langkah yang terlalu panjang. Tulis di tabel "Temuan" di bagian akhir.
- Centang `[x]` langkah yang berjalan sesuai harapan. Kalau tidak, biarkan kosong dan tulis nomornya di tabel Temuan.

## Persiapan (oleh pengembang)

Jalankan di PowerShell dari folder repo. Database uji `fabbis_uji_kominfo` dibuat terpisah supaya data pengembangan tidak tersentuh.

1. Nyalakan PostgreSQL dan buat database uji:

   ```
   docker compose up -d db
   docker compose exec db createdb -U fabbis fabbis_uji_kominfo
   ```

2. Di terminal yang sama, arahkan backend ke database uji. Ganti `PASSWORD_DB` dengan password database yang sama seperti di `.env`:

   ```
   $env:DATABASE_URL = "postgres://fabbis:PASSWORD_DB@127.0.0.1:5432/fabbis_uji_kominfo"
   ```

3. Buat akun super admin untuk penguji. Password diketik dua kali tanpa terlihat. Langkah ini sekaligus menguji perintah `buat-super-admin`, yang belum pernah dicoba sampai selesai:

   ```
   cargo run --manifest-path backend/Cargo.toml -- buat-super-admin --email superadmin@contoh.id --nama "Super Admin Uji"
   ```

4. Nyalakan backend (masih di terminal yang sama), lalu frontend di terminal kedua:

   ```
   cargo run --manifest-path backend/Cargo.toml
   ```

   ```
   npm --prefix frontend run dev
   ```

5. Buka `http://localhost:3000`. Panel admin ada di `http://localhost:3000/admin`.

Setelah uji selesai, database uji boleh dihapus dengan `docker compose exec db dropdb -U fabbis fabbis_uji_kominfo` (hanya bila semua temuan sudah dicatat).

## A. Masuk dan akun

Login sebagai super admin dari langkah persiapan.

- [ ] A1. Buka `/admin` tanpa login. Harapan: langsung dibawa ke halaman Masuk.
- [ ] A2. Login dengan password salah. Harapan: pesan "Email atau password salah.", tidak masuk.
- [ ] A3. Login dengan password benar. Harapan: masuk ke beranda admin, menu atas lengkap termasuk **Akun**.
- [ ] A4. Menu **Akun**: buat tiga akun, satu KOMINFO, satu PAO, satu Manajerial. Catat password awalnya. Harapan: ketiganya muncul di daftar dengan label role.
- [ ] A5. Coba buat akun dengan email yang sudah dipakai. Harapan: ditolak, "Email itu sudah dipakai akun lain."
- [ ] A6. Keluar, lalu login sebagai akun KOMINFO. Harapan: menu Akun tidak ada; menu lain lengkap.
- [ ] A7. Klik **Password** di pojok kanan atas, ganti password akun KOMINFO. Harapan: "Password diganti." Keluar, lalu login lagi dengan password baru.
- [ ] A8. Login sebagai super admin, menu Akun: **Nonaktifkan** akun PAO. Harapan: akun itu tidak bisa login.
- [ ] A9. **Aktifkan** lagi akun PAO, lalu **Ubah** dan isi password baru (pura-pura pemiliknya lupa password). Harapan: akun PAO bisa login dengan password baru.

## B. Profil situs dan halaman Tentang

Login sebagai KOMINFO.

- [ ] B1. Menu **Situs**: isi Kenalan singkat, Visi, Tahun berdiri, Alamat sekretariat, Tautan Instagram, Tautan TikTok, Nama pengembang. Simpan. Harapan: "Isian situs tersimpan dan langsung tampil."
- [ ] B2. Isi tautan Instagram dengan alamat situs lain (misalnya `https://contoh.com`). Harapan: ditolak.
- [ ] B3. Isi Cerita FABBIS dua paragraf (pisahkan dengan baris kosong). Simpan.
- [ ] B4. Buka situs: Beranda, footer, dan `/tentang`. Harapan: isian tadi tampil di tempatnya, paragraf terpisah, tautan Instagram dan TikTok bisa diklik.

## C. Berita

Target PRD: satu berita berfoto bisa terbit dalam kurang dari 10 menit. **Catat waktunya di C1–C3.**

- [ ] C1. Menu **Berita**, **Tulis berita**: isi judul dan isi, pilih jenis "Lomba" dan status kegiatan, pilih foto sampul (JPG atau PNG, di bawah 5 MB). Simpan sebagai draf. Harapan: berita masuk daftar Draf dan belum tampil di situs.
- [ ] C2. Buka berita itu lagi, ubah sedikit isinya, lalu **terbitkan**. Harapan: tampil di `/berita`, di halaman detailnya, dan di Beranda bagian berita terbaru.
- [ ] C3. Catat berapa menit dari mulai menulis sampai terbit: ____ menit.
- [ ] C4. Di halaman detail berita, coba tombol bagikan: WhatsApp dan Salin tautan (di ponsel ada juga menu bagikan bawaan). Harapan: WhatsApp terbuka dengan tautan berita, atau tautan tersalin.
- [ ] C5. Coba unggah foto lebih dari 5 MB atau file bukan gambar. Harapan: ditolak dengan pesan yang jelas.
- [ ] C6. **Arsipkan** berita. Harapan: hilang dari situs, tetap ada di daftar Arsip admin.
- [ ] C7. **Hapus** satu berita lain. Harapan: hilang dari situs dan dari daftar admin.

## D. Jadwal latihan

- [ ] D1. Menu **Jadwal**: tambah dua jadwal (hari, jam mulai dan selesai, lokasi, catatan seperti "Tim inti"). Harapan: tampil di Beranda, kotak "Latihan berikutnya" menunjuk sesi terdekat.
- [ ] D2. Coba jam selesai lebih awal dari jam mulai. Harapan: ditolak.
- [ ] D3. **Sembunyikan** satu jadwal. Harapan: hilang dari Beranda, tetap ada di admin.

## E. Periode dan pendaftaran anggota

Bisa dikerjakan sebagai KOMINFO atau PAO. Sebaiknya sebagian dicoba sebagai PAO.

- [ ] E1. Menu **Periode**: buat periode "2027" dengan masa pendaftaran yang belum dimulai (misalnya Buka bulan depan), lalu **Aktifkan**. Harapan: `/daftar` menampilkan pesan pendaftaran segera dibuka.
- [ ] E2. **Ubah** periode itu: tanggal Buka dan Tutup mencakup hari ini. Harapan: `/daftar` menampilkan formulir, Beranda menampilkan masa pendaftaran.
- [ ] E3. Di `/daftar`, kirim formulir kosong. Harapan: tiap isian yang wajib diberi pesan.
- [ ] E4. Isi dengan data contoh (lihat "Aturan selama uji"), centang persetujuan, kirim. Harapan: pesan berhasil.
- [ ] E5. Kirim lagi dengan NIM yang sama. Harapan: ditolak karena NIM sudah terdaftar di periode ini.
- [ ] E6. Menu **Pendaftaran**: cari pendaftar tadi, **tandai hadir** Tour and Exhibition, lalu **jadikan anggota**. Harapan: status berubah, dan orang itu muncul di menu Anggota.
- [ ] E7. Kirim satu pendaftaran "spam" lalu **hapus** dari menu Pendaftaran. Harapan: hilang dari daftar.
- [ ] E8. Ubah tanggal Tutup menjadi kemarin. Harapan: `/daftar` menampilkan pendaftaran sudah ditutup.

## F. Anggota dan atlet

- [ ] F1. Menu **Anggota**: tambah dua anggota dengan foto contoh (gambar apa saja, bukan foto orang asli). NIM dan WhatsApp boleh kosong.
- [ ] F2. Ubah satu anggota menjadi alumni. Harapan: label berubah, bisa disaring dengan tombol Alumni.
- [ ] F3. Login sebagai **Manajerial**, menu **Atlet**: tetapkan satu anggota aktif sebagai atlet (posisi, kelompok, nomor punggung). Harapan: tampil di `/atlet` dan deret atlet Beranda, tanpa NIM, kelompok, atau nomor punggung.
- [ ] F4. Coba nomor punggung 120. Harapan: ditolak.
- [ ] F5. **Cabut** atlet itu. Harapan: hilang dari `/atlet`.

## G. Pengurus dan halaman bidang

Login sebagai KOMINFO.

- [ ] G1. Menu **Pengurus**: pilih satu bidang (misalnya PAO), isi "Tentang bidang" dan tugas utama. Simpan.
- [ ] G2. Tempatkan anggota di jabatan Kepala bidang dan Anggota. Harapan: tampil di `/pengurus/pao` dan bagian pengurus Beranda.
- [ ] G3. Ubah nama satu jabatan, lalu **Lepas** satu pengurus. Harapan: perubahan langsung terlihat.
- [ ] G4. Coba hapus jabatan yang masih ada pengurusnya. Harapan: ditolak dengan penjelasan.

## H. Hak akses per role

- [ ] H1. Sebagai **PAO**: menu hanya Pendaftaran, Periode, Anggota. Buka `/admin/berita` lewat alamat. Harapan: "Tidak ada akses".
- [ ] H2. Sebagai **Manajerial**: menu hanya Anggota dan Atlet. Daftar anggota hanya bisa dibaca (tanpa tombol Tambah, Ubah, Hapus).
- [ ] H3. Sebagai **KOMINFO**: buka `/admin/akun` lewat alamat. Harapan: "Tidak ada akses".

## I. Tampilan situs publik

Bisa dikerjakan tanpa login.

- [ ] I1. Klik semua menu atas: Beranda, Berita, Jadwal, Atlet, Pengurus, Tentang. Harapan: semuanya membuka bagian yang benar.
- [ ] I2. Perkecil jendela browser sampai selebar ponsel (atau pakai mode perangkat di DevTools). Harapan: tidak ada yang terpotong atau harus digeser ke samping, kecuali baris menu.
- [ ] I3. Buka alamat yang tidak ada, misalnya `/abc`. Harapan: halaman "tidak ditemukan" berbahasa Indonesia.
- [ ] I4. Baca semua tulisan di situs dan panel admin dengan sudut pandang pengurus. Catat kata atau kalimat yang aneh, salah ketik, atau membingungkan.

## Temuan

Isi satu baris per temuan. Kolom "Penting?" diisi: **wajib** (harus diperbaiki sebelum deploy), **sebaiknya**, atau **nanti** (boleh setelah online).

| No | Langkah | Yang terjadi | Yang diharapkan | Penting? | Status |
|---|---|---|---|---|---|
| 1 | | | | | |
| 2 | | | | | |
| 3 | | | | | |

Penguji: ____________  Tanggal: ____________
