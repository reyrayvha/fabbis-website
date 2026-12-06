# Uji bersama KOMINFO (Rilis 1 dan 2)

Daftar uji ini dipakai sebelum situs dipasang di VPS. Tujuannya: KOMINFO, yang nanti mengurus isi situs, mencoba semua fitur website (Rilis 1 dan 2; Rilis 3 dan 4 ditiadakan) seperti pemakaian sehari-hari, lalu mencatat apa yang membingungkan, salah, atau kurang. Hasilnya diperbaiki sebelum deploy.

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
- [ ] A3. Login dengan password benar. Harapan: masuk ke beranda admin berisi "Perlu dicek" (angka pendaftar, wasit, komentar, draf berita) dan Pintasan; menu samping berkelompok (Konten, Orang, Pendaftaran, Kegiatan, Pengaturan) lengkap termasuk **Akun**. Di ponsel menu dibuka lewat tombol **Menu**.
- [ ] A4. Menu **Akun**: buat empat akun, satu KOMINFO, satu PAO, satu Manajerial, satu Pembinaan. Catat password awalnya. Harapan: keempatnya muncul di daftar dengan label role.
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
- [ ] B4. Buka situs: Beranda, footer, dan `/tentang`. Harapan: isian tadi tampil di tempatnya (kenalan singkat di panel "Siapa kami" bagian Apa itu FABBIS di Beranda, tahun berdiri di `/tentang`), paragraf terpisah, tautan Instagram dan TikTok bisa diklik.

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
- [ ] E6. Menu **Pendaftar**: cari pendaftar tadi, **tandai hadir** Tour and Exhibition, lalu **jadikan anggota**. Harapan: status berubah, dan orang itu muncul di menu Anggota.
- [ ] E7. Kirim satu pendaftaran "spam" lalu **hapus** dari menu Pendaftar. Harapan: hilang dari daftar.
- [ ] E8. Ubah tanggal Tutup menjadi kemarin. Harapan: `/daftar` menampilkan pendaftaran sudah ditutup.

## F. Anggota, posisi, dan nomor punggung

- [ ] F1. Menu **Anggota**: tambah dua anggota dengan foto contoh (gambar apa saja, bukan foto orang asli). NIM dan WhatsApp boleh kosong.
- [ ] F2. Klik **Jadikan alumni** pada satu anggota. Harapan: label berubah menjadi Alumni, tombolnya hilang, dan orang itu muncul di menu **Alumni** (lihat bagian K).
- [ ] F3. Login sebagai **Manajerial**, menu **Anggota**: klik **Ubah posisi** pada satu anggota aktif, pilih posisi, isi nomor punggung 7, **Simpan**. Harapan: di daftar muncul label posisi dan `#7`; kartunya tampil di `/tim` dan deret Tim Beranda dengan posisi dan `#7`, tanpa NIM. Manajerial tidak bisa mengubah nama atau data lain.
- [ ] F4. Coba nomor punggung `ab`, lalu nomor 7 dengan posisi **Tidak main**. Harapan: keduanya ditolak dengan pesan.
- [ ] F4a. Menu **Anggota**, **Ubah** atlet tadi: isi **Instagram** dengan tautan profil contoh (`https://www.instagram.com/akun.contoh/`) dan **TikTok** dengan `@akun.contoh`, simpan; lalu coba TikTok berisi spasi. Harapan: tersimpan sebagai `akun.contoh`; yang berspasi ditolak dengan pesan. Di `/tim` kartunya berlencana ikon di pojok foto; klik kartu membuatnya berbalik dan menampilkan tombol Instagram dan TikTok (membuka tab baru), **Balik** mengembalikannya. Kartu tanpa media sosial tidak berbalik.
- [ ] F5. **Ubah** orang itu, pilih posisi **Tidak main**, **Simpan**. Harapan: label posisi hilang; bila ia bukan pengurus, kartunya hilang dari `/tim`. Buka `/atlet`: dialihkan ke `/tim`.

- [ ] F6. **Ubah** satu atlet aktif: di **Ulang tahun** pilih tanggal hari ini; lalu satu anggota lain pilih tanggal 3 hari lagi. Coba pilih tanggal 31 lalu bulan April. Harapan: tanggal 31 tidak bisa dipilih di April. Di `/daftar` (saat pendaftaran buka), isi tanggal saja tanpa bulan. Harapan: ditolak dengan pesan.
- [ ] F7. Beranda admin: **Ulang tahun hari ini** 1 dan **Ulang tahun 7 hari ke depan** 1. Menu **Ulang tahun**: atlet tadi di Hari ini, anggota lain di 30 hari ke depan ("3 hari lagi"), anggota tanpa tanggal di Belum diisi. **Salin ucapan** lalu tempel di catatan; **Unduh kartu** lalu buka gambarnya. Harapan: ucapan menyebut nama depannya; kartu berisi foto, nama, dan tanggal. Buka Beranda situs: pita kuning "Selamat ulang tahun, …!" dengan fotonya di paling atas, tanpa tanggal lahir.
- [ ] F8. Menu **Ulang tahun**, klik **Atur template**, **Unduh latar contoh**. Buat desain 1080×1920 di Canva (cukup warna latar dan satu tulisan di bagian atas), unduh sebagai PNG. **+ Unggah template**: simpan tanpa gambar (harapan: ditolak), **Pilih gambar** desain tadi. Harapan: nama terisi dari nama file dan **Contoh hasil** menampilkan desain itu dengan foto, nama, dan tanggal anggota. **Simpan template**, **Pakai**. Kembali ke **Ulang tahun**: **Template kartu** terpilih template tadi; **Unduh kartu** dan **Salin ucapan**. Harapan: kartu memakai desain Canva, tulisan desain tidak tertimpa; ucapan berisi nama depan anggota. Hapus template: kartu kembali ke Bawaan FABBIS.

## G. Pengurus dan halaman bidang

Login sebagai KOMINFO.

- [ ] G1. Menu **Pengurus**: pilih satu bidang (misalnya PAO), isi "Tentang bidang" dan tugas utama. Simpan.
- [ ] G2. Di kotak **Tambah orang**, cari anggota, pilih jabatan Kepala bidang, klik **Tambahkan**. Ulangi untuk satu orang lain sebagai Anggota. Harapan: tampil di susunan, di `/pengurus/pao`, dan di bagian Tim Beranda.
- [ ] G3. Tambah orang ketiga: pilihan Kepala bidang tidak bisa dipilih dan menyebut nama pemegangnya. Orang yang sudah di PAO tidak bisa ditambah lagi di PAO.
- [ ] G4. Di susunan, **Ubah jabatan** seorang Anggota menjadi Staff ahli, lalu **Lepas** satu pengurus. Harapan: perubahan langsung terlihat di situs.

## H. Hak akses per role

Semua admin selalu punya menu Beranda dan Komentar.

- [ ] H1. Sebagai **PAO**: menu Komentar, Anggota, Alumni, Pendaftar, Periode; beranda hanya menampilkan pendaftar dan komentar di "Perlu dicek". Buka `/admin/berita` lewat alamat. Harapan: "Tidak ada akses".
- [ ] H2. Sebagai **Manajerial**: menu Prestasi, Komentar, Anggota (tanpa menu Atlet). Daftar anggota hanya bisa dibaca kecuali posisi dan nomor punggung (tombol **Ubah posisi**; tanpa Tambah, Ubah, Hapus).
- [ ] H3. Sebagai **Pembinaan**: menu Komentar, Wasit, Fun game. Buka `/admin/pendaftaran` lewat alamat. Harapan: "Tidak ada akses".
- [ ] H4. Sebagai **KOMINFO**: buka `/admin/akun` lewat alamat. Harapan: "Tidak ada akses".

## I. Tampilan situs publik

Bisa dikerjakan tanpa login.

- [ ] I1. Klik semua menu atas: Beranda, Berita, Jadwal, Atlet, Pengurus, Tentang. Harapan: semuanya membuka bagian yang benar.
- [ ] I1b. Klik semua tautan di footer, termasuk Galeri, Alumni, Prestasi, Minta wasit, Fun game. Harapan: semuanya terbuka; tidak ada tautan mati.
- [ ] I2. Perkecil jendela browser sampai selebar ponsel (atau pakai mode perangkat di DevTools). Harapan: tidak ada yang terpotong atau harus digeser ke samping; navbar berupa pil dengan tombol **Menu** yang membuka keenam menu.
- [ ] I3. Buka alamat yang tidak ada, misalnya `/abc`. Harapan: halaman "tidak ditemukan" berbahasa Indonesia.
- [ ] I4. Baca semua tulisan di situs dan panel admin dengan sudut pandang pengurus. Catat kata atau kalimat yang aneh, salah ketik, atau membingungkan.

## J. Galeri

Login sebagai KOMINFO. Siapkan 3–4 gambar contoh (bukan foto orang asli).

- [ ] J1. Menu **Galeri**: buat album baru (judul, tanggal kegiatan), boleh ditautkan ke berita dari bagian C. Harapan: album masuk daftar, tetapi belum tampil di `/galeri` karena belum berfoto.
- [ ] J2. **Tambah foto**: pilih beberapa gambar sekaligus, ditambah satu file bukan gambar. Harapan: gambar masuk, file lain dilewati dengan pesan.
- [ ] J3. Isi keterangan satu foto, **Jadikan sampul** foto lain, lalu **Lepas foto** satu foto. Harapan: perubahan tersimpan.
- [ ] J3a. Buat album kedua. Di album pertama, seret foto terakhir ke foto pertama. Harapan: foto itu jadi sampul. Seret satu foto ke album kedua di bilah bawah layar, lalu pindahkan satu foto lagi lewat **Pindah ke…**. Harapan: kedua foto pindah ke album kedua beserta keterangannya dan hilang dari album pertama.
- [ ] J4. Buka `/galeri`, album tadi, dan galeri di Beranda (scroll, tombol panah bulat, panah keyboard). Harapan: sampul sesuai pilihan, keterangan tampil, tautan berita bisa diklik.
- [ ] J4a. Klik satu foto di galeri Beranda dan di halaman album. Harapan: foto terbuka layar penuh; panah bulat, panah keyboard, dan geser jari (ponsel) pindah foto; Escape, tombol ×, atau klik latar gelap menutup.
- [ ] J5. **Hapus album**. Harapan: hilang dari situs.

## K. Alumni dan demisioner

Login sebagai PAO.

- [ ] K1. Menu **Anggota**: ubah status satu anggota yang pernah jadi pengurus (dari bagian G) menjadi Demisioner. Coba juga pada anggota yang bukan pengurus. Harapan: pengurus bisa, bukan pengurus terkunci.
- [ ] K2. Menu **Alumni**: **Tambah alumni** lama (nama, angkatan, tahun lulus). Coba tahun lulus sebelum angkatan. Harapan: yang salah ditolak, yang benar masuk daftar.
- [ ] K3. Buka `/alumni`. Harapan: bagian Demisioner dan alumni per angkatan tampil, hanya nama dan angkatan (tanpa NIM).
- [ ] K4. Hapus data alumni dari F2. Harapan: anggotanya kembali berstatus aktif atau demisioner.
- [ ] K5a. Tanpa login, di `/alumni` klik **Gabung jaringan alumni**, kirim kosong, lalu isi data contoh (nama alumni yang sudah ada di daftar, angkatan, WhatsApp contoh, kota, pekerjaan) dengan centang **Tampilkan kota dan pekerjaanku**. Harapan: kosong ditolak; terkirim, belum tampil di daftar; tombol **Tulis pesan dan kesan** mengisi nama dan angkatan di formulir pesan.
- [ ] K5b. Login sebagai PAO: beranda admin menampilkan **Alumni menunggu dicek**; di menu **Alumni** tab **Menunggu**, klik **Gabungkan ke …** untuk kiriman tadi, lalu kirim satu data lagi dan **Terima**, satu lagi **Tolak**. Unduh **Unduh Excel**. Harapan: data gabungan memuat kota dan WhatsApp; yang diterima tampil di `/alumni` (kota dan pekerjaan hanya bila dicentang, WhatsApp tidak pernah); yang ditolak hilang; file Excel berisi daftar alumni.
- [ ] K5. Tanpa login, di `/alumni` bagian **Pesan dan kesan**: kirim pesan pendek (kurang dari 10 karakter), lalu pesan contoh dengan nama, angkatan, dan foto dari **+ Foto**. Harapan: yang pendek ditolak; yang benar langsung tampil sebagai balon dengan foto, dan berjalan di bagian **Mereka bilang, FABBIS itu...** paling bawah Beranda.
- [ ] K6. Login sebagai PAO, menu **Pesan dan kesan**: **Sembunyikan** pesan tadi, lalu di tab Disembunyikan **Hapus permanen**. Harapan: hilang dari `/alumni` dan Beranda, lalu hilang dari semua tab.

## L. Komentar berita

- [ ] L1. Tanpa login, buka **Berita**. Harapan: berita terbaru tampil sebagai panel besar (foto dan kotak emas berisi jenis, tanggal, judul, cuplikan, **Baca berita**, jumlah komentar), berita lain sebagai panel komik di bawah tombol saring; klik panel membuka beritanya.
- [ ] L2. Di berita terbit dari bagian C, tulis nama dan komentar contoh di balon **Tulis komentarmu…**, klik **Kirim**. Harapan: tombol mati saat komentar kosong; komentar contoh langsung tampil sebagai balon kata dan jumlah komentar di daftar berita bertambah.
- [ ] L3. Login sebagai admin mana pun, menu **Komentar**: **Sembunyikan** komentar tadi. Harapan: hilang dari berita; tampil di tab Disembunyikan.
- [ ] L4. Di tab Disembunyikan: **Tampilkan**. Harapan: tampil lagi di berita.
- [ ] L4a. Di tab Tampil, klik **Hapus** pada komentar tadi dan setujui konfirmasinya. Harapan: komentar hilang dari berita dan dari semua tab.

## M. Prestasi

Login sebagai Manajerial.

- [ ] M1. Menu **Prestasi**: **Tambah prestasi** (gelar, nama kejuaraan, tingkat, tanggal, foto contoh, pilih dua anggota). Harapan: tampil di `/prestasi` dan bagian Prestasi di Beranda dengan nama anggota.
- [ ] M2. Saat menambah prestasi (masih sebagai Manajerial), centang **Jadikan berita** dan **Masukkan ke album** di **Bagikan juga**, lalu coba simpan tanpa memilih **Album tujuan** (harapan: ditolak "Pilih dulu album tujuannya."), pilih **+ Album baru**, simpan. Harapan: setelah disimpan, **Ubah** prestasi itu menampilkan **Sudah jadi berita** dan **Sudah ada albumnya** (tanpa tautan Buka untuk Manajerial); berita belum tampil di `/berita`.
- [ ] M2a. Login sebagai KOMINFO, menu **Prestasi**, **Ubah** prestasi itu, klik **Buka** di **Sudah jadi berita**. Harapan: berita draf terbuka (judul gelar dan kejuaraan, sampul foto prestasi); **Terbitkan**. Kartu prestasi di `/prestasi` lalu menampilkan "Baca berita" dan "Lihat foto"; album berisi foto prestasi tampil di `/galeri`.
- [ ] M2b. Masih sebagai KOMINFO, tambah prestasi berfoto, centang **Masukkan ke album**, pilih album yang sudah ada (dari bagian J). Harapan: foto prestasi masuk di urutan terakhir album itu.
- [ ] M3. Di `/prestasi`, saring per tingkat. Harapan: hanya tingkat yang dipilih yang tampil.
- [ ] M4. Hapus prestasi. Harapan: hilang dari situs; bagian Prestasi di Beranda hilang bila kosong.

## N. Permintaan wasit

- [ ] N1. Tanpa login, buka `/wasit` (dari footer, Minta wasit). Isi jumlah match dan wasit per match. Harapan: perkiraan biaya berubah langsung (tarif awal Rp35.000 per wasit per match).
- [ ] N2. Pilih tanggal acara besok. Harapan: ditolak (minimal 3 hari lagi). Ganti tanggal, isi data contoh, **Kirim permintaan**. Harapan: pesan terkirim.
- [ ] N3. Login sebagai Pembinaan, menu **Wasit**: lihat permintaan, klik **Hubungi lewat WhatsApp**. Harapan: WhatsApp terbuka ke nomor pemohon dengan pesan siap kirim.
- [ ] N4. **Setujui**, lalu ubah tarif. Harapan: permintaan lama tetap memakai tarif lama; perkiraan di `/wasit` memakai tarif baru.
- [ ] N5. **Tolak** dan **Hapus** satu permintaan lain. Harapan: status dan daftar berubah.

## O. Fun game

Login sebagai Pembinaan.

- [ ] O1. Menu **Fun game**: isi tautan grup dengan alamat yang bukan undangan WhatsApp. Harapan: ditolak. Lalu isi tautan undangan contoh `https://chat.whatsapp.com/ContohUji12345`.
- [ ] O2. Buat fun game dengan kuota 1. Harapan: tampil di `/fun-game` dan di Beranda (bagian Fun game).
- [ ] O3. Tanpa login, **Daftar** di kartu fun game dengan data contoh. Harapan: tombol "Gabung grup WhatsApp" muncul; kartu menjadi Penuh setelah dimuat ulang.
- [ ] O4. Di panel, **Lihat peserta**, hapus peserta, lalu **Tutup pendaftaran**. Harapan: kartu publik menampilkan pendaftaran ditutup.
- [ ] O5. Hapus fun game. Harapan: hilang dari `/fun-game`; bagian Fun game di Beranda hilang bila tidak ada acara.

## P. Ekspor pendaftar ke Excel

Login sebagai PAO. Pakai pendaftar contoh dari bagian E (tambah dua lagi bila perlu).

- [ ] P1. Menu **Pendaftar**, klik **Unduh Excel**. Harapan: file `pendaftar-2027-<tanggal>.xlsx` terunduh dan terbuka di Excel atau Google Sheets; NIM dan nomor WhatsApp utuh (angka nol di depan tidak hilang).
- [ ] P2. Pilih tab **Hadir TE**, unduh lagi. Harapan: hanya pendaftar hadir TE.
- [ ] P3. Cari nama yang tidak ada. Harapan: tombol Unduh Excel tidak bisa diklik.

## Temuan

Isi satu baris per temuan. Kolom "Penting?" diisi: **wajib** (harus diperbaiki sebelum deploy), **sebaiknya**, atau **nanti** (boleh setelah online).

| No | Langkah | Yang terjadi | Yang diharapkan | Penting? | Status |
|---|---|---|---|---|---|
| 1 | | | | | |
| 2 | | | | | |
| 3 | | | | | |

Penguji: ____________  Tanggal: ____________
