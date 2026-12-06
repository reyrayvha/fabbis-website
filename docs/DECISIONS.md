# Keputusan

Status: **Disetujui** (dinyatakan pemilik), **Usulan** (belum dikonfirmasi), **Terbuka** (belum ada jawaban).

## Disetujui

- Backend Rust, frontend React.
- Warna merah dan putih mengikuti logo.
- Domain dan hosting dibeli sendiri.
- Target 1 minggu.
- Pendaftaran event dan tim tidak dibuat di website; pemilik membuat aplikasi pendaftaran sendiri, terpisah dari proyek ini. Website hanya memberitakan event lewat Berita (jenis lomba). Rilis 3 ditiadakan; rancangan `docs/rencana-skema/0004_rilis3_event.sql` tidak dipakai (2026-12-06). Menggantikan keputusan "Event menerima pendaftaran tim online" dan keputusan biaya serta dokumen persyaratan event (2026-12-04).
- Role admin per bidang; KOMINFO berakses penuh.
- Tambahan fitur: galeri per kegiatan. Absensi latihan semula ikut, lalu ditiadakan (2026-12-06); statistik pemain ditiadakan (2026-12-04).
- Tarif wasit Rp35.000 per match.
- Fun game: daftar dulu, lalu masuk grup.
- Pembagian Rilis 1 sampai 4 (2026-12-03).
- Next.js, demi SEO (2026-12-03).
- Anggota tidak punya akun login (2026-12-03).
- Profil atlet per orang tidak masuk Rilis 1; Rilis 1 hanya daftar atlet (2026-12-03).
- Desain arah Lapangan menggantikan Opsi B: latar lapangan basket digambar, Barlow Condensed + Barlow, merah, arang, emas (2026-12-03).
- Animasi scroll memakai GSAP + ScrollTrigger (2026-12-03).
- Foto yang tampil publik hanya atlet dan pengurus, bukan semua anggota (2026-12-03).
- Frontend dibangun lebih dulu dengan data contoh; diganti panggilan API setelah backend siap (2026-12-03).
- Halaman tiap bidang masuk Rilis 1: tentang bidang, kepala, sekretaris, dan anggota bidang berfoto. Tanpa tabel baru; tambah `GET /organization/{code}` (2026-12-03).
- Referensi gaya scroll: ikapmibandung.site (banyak foto, tiap bagian punya interaksi sendiri). Diambil idenya, tidak ditiru tampilannya (2026-12-03).
- Galeri coverflow di Beranda dibuat sekarang di frontend dengan data contoh. Tabel dan API galeri tetap Rilis 2 (2026-12-03).
- Foto orang bergaya komik pahlawan dengan warna FABBIS, tanpa aset atau nama Marvel. Kartu bertali di Beranda diganti deret kartu komik yang bisa digeser (GSAP Draggable + Inertia, sudah termasuk paket gsap) (2026-12-03).
- Alumni tetap Rilis 2. Data alumni yang tampil publik hanya nama dan angkatan; WhatsApp dan NIM hanya untuk admin (2026-12-03).
- Axum, SQLx, PostgreSQL 16, sesi cookie (2026-12-03).
- Isi berita berupa teks biasa berparagraf (baris kosong memisahkan paragraf), tanpa HTML atau Markdown. Ditampilkan sebagai teks, jadi tidak bisa menyisipkan skrip (2026-12-03).
- Foto unggahan: JPEG, PNG, atau WebP (dicek dari isi file), maksimal 5 MB, nama file diganti acak, disimpan apa adanya tanpa diubah ukurannya. Next.js mengecilkan saat ditampilkan (2026-12-03).
- Satu berita punya satu foto sampul di Rilis 1. Foto di dalam isi berita tidak ada; galeri per kegiatan tetap Rilis 2 (2026-12-03).
- Slug berita dibuat sekali saat berita dibuat dan tidak berubah walau judul diubah, supaya tautan yang sudah dibagikan tetap jalan (2026-12-03).
- Isian formulir pendaftaran: nama, NIM, jurusan, angkatan, WhatsApp (wajib), posisi diminati dan pengalaman (boleh kosong) (2026-12-03).
- "Jadikan anggota" dikerjakan bersama pendaftaran di Rilis 1, jadi alur daftar, hadir Tour and Exhibition, lalu anggota utuh. Penetapan peran atlet atau pengurus ada di tugas atlet dan pengurus (2026-12-03).
- Formulir pendaftaran memuat pemberitahuan bahwa data hanya dipakai pengurus FABBIS untuk pendaftaran, dan wajib dicentang sebelum kirim. Centangnya diperiksa server tetapi tidak disimpan (2026-12-03).
- Migrasi baru `0002` untuk Rilis 1 (dikerjakan bersama unit dan pengurus): kolom `units.short_name` dan `units.main_duty`, kode unit huruf kecil sesuai alamat (`ex-officio`, `pao`, ...), dan jabatan awal tiap bidang (Kepala bidang, Sekretaris bidang, Anggota). Rancangan Rilis 2–4 di `docs/rencana-skema/` digeser menjadi `0003`–`0005` (2026-12-03).
- Kelompok atlet `inti` dan `pembinaan` dipakai, hanya terlihat admin. Publik tetap hanya nama, foto, posisi, jurusan (2026-12-03).
- Label kelompok di kartu jadwal latihan diambil dari kolom `note` jadwal, tanpa kolom baru (2026-12-03).
- Tugas "Jadwal, atlet, pengurus, struktur" dipecah tiga bagian berurutan: jadwal; anggota dan atlet; unit, jabatan, dan susunan pengurus (2026-12-03).
- Di halaman bidang, pengurus berjabatan "Anggota" tampil sebagai anggota bidang, jabatan lain sebagai pimpinan, tanpa kolom baru. Susunan pengurus diubah per orang (`POST`/`DELETE /admin/board/...`), bukan diganti sekaligus lewat `PUT` (2026-12-03).
- Teks Tentang dan isian situs yang masih placeholder (kenalan singkat, visi, tahun berdiri, alamat sekretariat, Instagram, TikTok, nama pengembang) diisi lewat panel admin `/admin/situs` oleh SA dan KOMINFO, tanpa tabel baru (`site_pages`, `site_settings`). Isian kosong tidak menampilkan placeholder berkurung: teks bawaan atau bagiannya disembunyikan. Halaman `/tentang` berisi cerita lengkap; paragraf pertamanya tampil di bagian "Apa itu FABBIS?" Beranda (2026-12-03).
- Fakta di pembuka Beranda: tahun berdiri (bila diisi), jumlah atlet periode aktif, dan jumlah bidang, semuanya dari data asli. "Anggota aktif" diganti jumlah atlet karena jumlah anggota belum punya endpoint publik. Tombol "Gabung 2027" memakai nama periode pendaftaran (2026-12-03).
- Tugas "Uji bersama KOMINFO, deploy, backup" dipecah tiga bagian: persiapan deploy dan backup (diuji di komputer pengembang), deploy ke VPS, lalu uji bersama KOMINFO beserta perbaikannya. VPS dan domain belum dibeli; file deploy disiapkan lebih dulu (2026-12-03).
- Backup harian otomatis di VPS (database dan foto unggahan, disimpan 14 hari) ditambah salinan ke penyimpanan luar lewat rclone, misalnya Google Drive (2026-12-03).
- Pengelolaan akun admin dikerjakan sebelum uji KOMINFO karena terlewat dari Rilis 1. Hanya super admin yang mengelola akun (KOMINFO tidak), sesuai PRD. Lupa password diatasi super admin dengan mengisi password baru, tanpa email reset. Super admin tidak bisa mengubah role atau menonaktifkan akunnya sendiri, supaya situs tidak terkunci tanpa super admin (2026-12-04).
- (Diperbarui 2026-12-06: Rilis 3 dan 4 ditiadakan, jadi yang ditunggu cukup Rilis 2.) Deploy dan uji bersama KOMINFO ditunda sampai Rilis 1–4 selesai dan situs siap seluruhnya; urutannya Rilis 2, 3, 4, lalu uji bersama KOMINFO, lalu deploy. Menggantikan keputusan sebelumnya (Rilis 1 di-deploy dulu, Rilis 2–4 setelah online). Risiko yang diterima: bila pendaftaran 2027 dibuka sebelum semua rilis selesai, situs belum online untuk menerimanya; saat itu Rilis 1 masih bisa di-deploy lebih dulu karena berkas deploy sudah siap (2026-12-04).
- Navbar publik menjadi enam menu: Beranda, Berita, Jadwal, Atlet, Pengurus, Tentang (2026-12-04).
- Tarif wasit Rp35.000 per wasit untuk satu match. Pemohon mengisi jumlah match dan jumlah wasit per match; total = match × wasit × tarif (2026-12-04).
- Profil atlet per orang ditiadakan, termasuk `GET /athletes/{id}`. Kejuaraan dan prestasi tetap Rilis 2 tanpa profil atlet (2026-12-04).
- Nomor punggung atlet tampil di publik. Kelompok (inti atau pembinaan) tetap hanya untuk admin (2026-12-04).
- Statistik pemain ditiadakan; Rilis 4 hanya absensi latihan. Tabel `matches` dan `player_stats` dibuang dari rancangan skema (2026-12-04).
- Tujuan website ditegaskan: mengenalkan FABBIS. Rilis 4 (absensi latihan) ditiadakan karena pemilik membuat aplikasi sendiri untuk absensi dan statistik; rancangan `docs/rencana-skema/0005_rilis4_absensi.sql` tidak dipakai. Dengan Rilis 3 dan 4 ditiadakan, pengembangan fitur selesai di Rilis 2; berikutnya uji bersama KOMINFO lalu deploy (2026-12-06).
- Alumni disimpan di tabel sendiri (`alumni`), terpisah dari `members` (2026-12-04).
- Tanggal pendaftaran 2027 dan Tour and Exhibition diisi PAO lewat panel Periode begitu ditetapkan; tidak perlu menunggu pengembang (2026-12-04).
- Ekspor pendaftar berupa file Excel asli (`.xlsx`), bukan CSV (2026-12-04).
- Satu tautan grup untuk semua fun game, diisi admin di pengaturan situs (`fun_game_group_url`) (2026-12-04).
- Status setelah anggota aktif: **demisioner** dulu, baru **alumni**. Demisioner = mantan pengurus yang baru selesai menjabat (sekitar 1 tahun atau 1 periode); hanya untuk yang pernah menjadi pengurus. Perpindahan status diubah manual oleh admin, tidak otomatis. Demisioner tampil di halaman Alumni sebagai bagian tersendiri, hanya nama dan angkatan (2026-12-04).
- Alumni dan demisioner (2026-12-04):
  - Tabel `alumni`: nama, angkatan, jurusan, tahun lulus; NIM dan WhatsApp boleh kosong; tautan opsional ke anggota asal (`member_id`). Alumni lama yang tidak pernah tercatat sebagai anggota bisa ditambahkan langsung.
  - Demisioner tetap di tabel `members` sebagai status ketiga (`aktif`, `demisioner`, `alumni`). Admin hanya bisa memilih demisioner untuk anggota yang pernah tercatat di susunan pengurus.
  - Tombol "Jadikan alumni" di panel anggota: membuat data alumni dari data anggota (nama, angkatan, jurusan, NIM, WhatsApp), menautkannya, dan mengubah status anggota menjadi `alumni`, dalam satu langkah. Tahun lulus diisi admin.
  - Kelola alumni: SA, KOMINFO, PAO (sama dengan pengelola anggota).
- Galeri (2026-12-04): album tanpa status draf, langsung tampil begitu punya foto; hanya SA dan KOMINFO yang mengelola; hapus album bersifat permanen (file foto tetap di server); maksimal 100 foto per album; coverflow Beranda 9 foto, paling banyak 3 per album; Galeri tidak ditambahkan ke navbar (tetap enam menu), dibuka dari Beranda dan footer.
- Komentar langsung tampil (2026-12-06, permintaan pemilik): komentar baru disimpan berstatus disetujui dan langsung tampil; admin menyembunyikan (status ditolak, di panel disebut "Disembunyikan") komentar yang tidak pantas dan bisa menampilkannya lagi. Risiko yang diterima: komentar spam atau kasar terlihat publik sampai admin menyembunyikannya; batas laju dan jebakan bot tetap ada. Menggantikan aturan "tampil setelah disetujui" di bawah.
- Komentar berita (2026-12-04): semua admin boleh menyetujui atau menolak; anti-spam berupa batas laju 5 komentar per IP per 10 menit ditambah isian jebakan bot tersembunyi (tanpa library baru); komentar ditolak tetap tersimpan berstatus ditolak dan bisa dihapus permanen oleh admin; nama 2–60 karakter, isi 2–1000 karakter.
- Kejuaraan dan prestasi (2026-12-04): halaman `/prestasi` (tautan di footer, navbar tetap enam menu) ditambah 3 prestasi terbaru di Beranda. Tingkat dari daftar tetap: kampus, kota, provinsi, nasional, internasional. Anggota yang ikut meraih dipilih admin dan tampil di situs hanya namanya (tanpa profil). Prestasi boleh ditautkan ke berita dan album galeri; tautan tampil hanya bila berita terbit atau album berfoto. Dikelola SA, KOMINFO, Manajerial.
- Permintaan wasit (2026-12-06): siapa saja boleh mengajukan lewat halaman `/wasit` (tanpa login; isian instansi bebas). Dikelola SA, KOMINFO, Pembinaan; Pembinaan juga boleh mengubah tarif (disimpan di `site_settings`, kunci `referee_fee`, awal 35000). Tarif disalin ke tiap permintaan saat diajukan, jadi perubahan tarif tidak mengubah permintaan lama. Pemohon diberi kabar lewat WhatsApp oleh admin (tombol berisi pesan siap kirim di panel), tanpa email dan tanpa kode cek status. Batas: tanggal acara minimal 3 hari dari hari ini (WIB) dan paling jauh 1 tahun, 1–50 match, 1–5 wasit per match. Anti-spam sama dengan komentar (5 kiriman per IP per 10 menit, isian jebakan bot). Ditambah isian catatan opsional (jam mulai, kategori) karena wasit perlu tahu jamnya. Hapus bersifat permanen.
- Fun game (2026-12-06): pendaftaran per acara. Admin (SA, KOMINFO, Pembinaan) membuat acara: judul, waktu, lokasi, keterangan, kuota opsional, buka atau tutup. Siapa saja boleh daftar dengan nama dan WhatsApp (tanpa NIM). Tautan grup WhatsApp (satu untuk semua acara, `fun_game_group_url` di `site_settings`, harus `https://chat.whatsapp.com/...`) langsung tampil setelah daftar; risiko tautan disebar ke orang yang tidak daftar diterima. Daftar ulang dengan nomor yang sama tidak membuat data ganda dan tetap mendapat tautan. Halaman `/fun-game` (tautan di footer, navbar tetap enam menu) hanya menampilkan acara yang belum lewat; data peserta tidak tampil di publik, hanya jumlahnya. Anti-spam sama dengan komentar. Hapus acara bersifat permanen beserta pesertanya.
- Ekspor pendaftar (2026-12-06, library disetujui pemilik): file `.xlsx` dibuat di backend dengan `rust_xlsxwriter`, supaya data pendaftar hanya keluar lewat endpoint admin yang memeriksa login dan role (SA, KOMINFO, PAO). Isinya mengikuti saringan yang sedang dipakai di panel (periode, status, pencarian), paling banyak 5000 baris. Kolom: No, Tanggal daftar (WIB), NIM, Nama, Jurusan, Angkatan, WhatsApp, Posisi, Pengalaman, Status. NIM dan WhatsApp ditulis sebagai teks supaya angka nol dan panjangnya tidak berubah; semua isian ditulis sebagai teks, bukan rumus. Tiap unduhan dicatat di log (admin dan jumlah baris, tanpa data pribadi).
- Beranda satu alur (2026-12-06, disetujui pemilik): Beranda dibaca sebagai cerita yang terus di-scroll: kenalan (Apa itu FABBIS), bukti (Atlet, Jejak prestasi, Galeri, News), kegiatan (Main bareng: latihan, fun game, minta wasit), Pengurus, lalu Gabung di akhir. Navbar menggulir ke bagian Beranda (Tentang, Atlet, Prestasi, News, Main bareng, Pengurus, Gabung); halaman lengkap tetap ada. Saat pendaftaran buka, pita di atas pembuka mengarah ke formulir supaya calon anggota tidak perlu scroll sampai bawah. Menggantikan susunan Beranda dan navbar enam menu sebelumnya.
- Fun game di Beranda (2026-12-06, diputuskan pengembang atas permintaan pemilik): footer saja membuat fun game sulit ditemukan. Beranda menampilkan bagian "Fun game" berisi paling banyak 2 acara terdekat (kartu yang sama dengan `/fun-game`, bisa langsung daftar) dan tautan "Semua fun game"; disembunyikan bila tidak ada acara atau gagal dimuat. Navbar tetap enam menu, karena menu ketujuh membuat baris menu ponsel makin panjang dan fun game tidak selalu ada.
- Stiker komik dan efek mouse menggantikan bola latar (2026-12-06, pemilik meminta animasi latar yang lebih bagus dan efek yang mengikuti mouse per bagian, lalu menyetujui usulan pengembang): bola memantul dihapus; tiap bagian Beranda mendapat dua stiker komik yang bergeser mengikuti mouse (parallax mouse), dan kartu miring ke arah mouse (tilt 3D). Dipilih karena khas gaya komik, tidak menutupi bacaan, dan ringan. Tidak dipilih: cahaya mengikuti mouse (spotlight), kurang cocok dengan warna komik yang tegas; efek benturan "DUG!" pada bola (sempat dibuat, diganti sebelum dipakai). Tanpa library baru.
- Keluarga FABBIS (2026-12-06, pemilik: atlet dan pengurus tidak dibedakan karena semuanya FABBIS; usulan pengembang disetujui): bagian Atlet dan Pengurus di Beranda digabung jadi satu deret kartu bersaring (Semua, Atlet, tiap unit); menu navbar Atlet dan Pengurus menjadi satu menu Keluarga; halaman bidang memakai kisi kartu seperti halaman Atlet. Satu orang satu kartu, jadi `GET /api/organization` menambah `member_id` (sama dengan `id` di `GET /api/athletes`); NIM dan WhatsApp tetap tidak tampil. Yang tampil hanya atlet dan pengurus, bukan semua anggota aktif (daftar panjang dan menampilkan nama semua anggota perlu izin pengurus).
- Animasi bagian Gabung: kartu anggota yang terisi (2026-12-06, pemilik meminta animasi lain untuk peta pendaftaran; usulan pengembang dipilih dari tiga): peta level dengan bola dan tembakan tiga angka diganti kartu anggota komik yang terisi seiring tiga langkah, ditutup stempel "RESMI!". Dipilih karena menyambung ke bagian Keluarga (pengunjung melihat dirinya bisa jadi salah satu kartu). Tidak dipilih: batang poin "LEVEL UP!" (mirip peta lama) dan panel komik bertahap (mengulang strip 3 panel di Apa itu FABBIS). Tanpa library baru.
- Latar Jejak prestasi dan titik halftone bergerak (2026-12-06, permintaan pemilik: latar prestasi terlalu monoton, titik komik ingin bergerak tanpa scroll): prestasi memakai latar emas bersinar komik berputar; semua latar `halftone` bergeser dan bernapas lewat animasi CSS (variabel `--ht-r` terdaftar dengan `@property`). Titik di atas foto kartu tidak ikut, supaya foto tetap jelas dan halaman tidak berat. Tanpa library baru.
- Berita sebagai halaman komik (2026-12-06; pemilik menolak tampilan lama dan gaya utas seperti Threads yang sempat dibuat, lalu meminta referensi terbaik sesuai tema): panel besar (foto kiri, kotak narasi emas kanan) dan panel komik berselang-seling, detail bergaya artikel majalah, komentar sebagai balon kata komik. Gaya utas tidak dipakai karena terlalu polos untuk identitas komik FABBIS. `GET /api/news` tetap menambah `excerpt` (paling banyak 280 karakter) dan `comment_count`. Tombol suka tidak dibuat.
- Panel admin dirapikan (2026-12-06; pemilik merasa panel super admin membingungkan karena 16 menu berderet di header dan beranda berisi ubin penjelasan): menu samping berkelompok, laci Menu di ponsel, beranda "Perlu dicek" dari API yang sudah ada (tanpa endpoint baru, tanpa perubahan hak akses). Rincian di `DESIGN.md`.
- Saat pengembangan, Docker Compose hanya menjalankan PostgreSQL; backend (`cargo run`) dan frontend (`npm run dev`) jalan langsung di komputer. Next.js meneruskan `/api` ke backend, supaya cookie sesi berada di domain yang sama seperti di produksi (2026-12-03).

## Usulan

- Super admin dipegang ketua KOMINFO.
- Satu akun satu role.
- Merah tua `#D10700` untuk tombol dan teks.

## Terbuka

- Jumlah akun admin per bidang?
- Teks Tentang, jadwal latihan, nama pengurus, foto.
