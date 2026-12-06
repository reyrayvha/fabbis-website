# PRD Website UKM Bola Basket FABBIS

Status: draf. Disalin dari dokumen online pada 2026-12-03.

## Tujuan

- Mengenalkan FABBIS: profil, struktur, atlet, prestasi, alumni.
- Menerima pendaftaran calon anggota periode 2027 secara online.
- Menyebarkan berita lomba dan sparring.
- KOMINFO bisa memperbarui konten tanpa programmer.

Ukuran sukses (usulan): pendaftaran 2027 masuk lewat website; satu berita berfoto bisa terbit dalam kurang dari 10 menit.

## Rilis

| Rilis | Isi |
|---|---|
| 1 (target 1 minggu) | Beranda, Tentang, jadwal latihan, berita + share, form pendaftaran, struktur organisasi, atlet, login admin dan pengelolaannya |
| 2 | Komentar bermoderasi, kejuaraan, alumni, galeri per kegiatan, permintaan wasit, fun game, ekspor pendaftar ke Excel |
| 3 | Event KOMPER dan pendaftaran tim online (perkiraan 4–6 hari kerja) |
| 4 | Absensi latihan (1–2 hari) |
| Tidak dikerjakan | Pembayaran di website, akun anggota, aplikasi mobile, bagan pertandingan, profil atlet per orang, statistik pemain (keduanya ditiadakan 2026-12-04) |

Sponsor, merchandise, dan inventaris aset: belum masuk rilis mana pun.

## Pengguna

Pengunjung, calon anggota, dan tim peserta tidak login. Hanya admin yang punya akun.

| Role admin | Bisa mengelola |
|---|---|
| Super admin | Semua, termasuk akun admin |
| KOMINFO | Akses penuh ke semua konten dan data, termasuk unggah foto di modul mana pun |
| PAO | Periode, pendaftaran, kehadiran Tour and Exhibition |
| KOMPER | Event dan tim peserta |
| Manajerial | Atlet, prestasi, absensi tim inti |
| Pembinaan | Absensi di luar tim inti, permintaan wasit, fun game |

Usulan: super admin dipegang ketua KOMINFO; hanya super admin yang menambah atau menghapus akun. Tabel role ada sejak Rilis 1.

KOMINFO memegang Instagram dan TikTok FABBIS; website menautkan keduanya.

## Aturan bisnis

### Pendaftaran anggota (Rilis 1)

1. Admin membuat periode, lalu membuka dan menutup pendaftaran. Tanggal buka, tutup, dan Tour and Exhibition diisi PAO lewat panel Periode begitu sudah ditetapkan.
2. Calon anggota mengisi form: status **Terdaftar**.
3. Admin menandai yang hadir di Tour and Exhibition.
4. Yang sudah mengikuti menjadi **Anggota FABBIS**.
5. Admin menetapkan peran: atlet, pengurus, atau keduanya.

- Form tertutup di luar masa pendaftaran.
- Satu NIM sekali per periode.
- Isian: nama, NIM, jurusan, angkatan, WhatsApp (wajib); posisi diminati dan pengalaman (boleh kosong). Pendaftar menyetujui pemberitahuan penggunaan data sebelum mengirim.

### Berita (Rilis 1)

- Jenis: umum, lomba, sparring. Lomba dan sparring berstatus direncanakan, berlangsung, atau selesai.
- Draf, terbit, arsip; dengan foto.
- Share: WhatsApp, X, Facebook, salin tautan.
- Komentar (Rilis 2): nama (2–60 karakter) dan isi (2–1000 karakter), hanya di berita terbit, tampil setelah disetujui. Semua admin boleh menyetujui atau menolak; yang ditolak tetap tersimpan dan bisa dihapus permanen. Anti-spam: 5 komentar per IP per 10 menit dan isian jebakan bot. Selesai 2026-12-04, rincian di `docs/API.md`.

### Organisasi (Rilis 1)

- Atlet publik hanya menampilkan **nama, foto, posisi, jurusan, nomor punggung**. Kelompok (inti atau pembinaan) hanya untuk admin. Tidak ada halaman profil per atlet.
- Atlet, pengurus, dan struktur disimpan per periode.
- Jadwal latihan: hari, jam, lokasi, catatan.
- Nama orang di tiap unit diisi pemilik lewat admin.
- Tiap unit punya halaman sendiri: tentang bidang (deskripsi unit), tugas utama, lalu foto, nama, dan jabatan pengurusnya (kepala bidang, sekretaris bidang, anggota) untuk periode aktif. Hanya nama, foto, dan jabatan yang tampil.

| Unit | Kepanjangan | Peran |
|---|---|---|
| Ex-officio | Pimpinan inti | Ketua Umum, Sekretaris Umum, Bendahara Umum |
| PAO | Pengembangan Aparatur dan Organisasi | Tour and Exhibition, rapat kerja, pleno tengah, Musyag |
| KOMPER | Kompetisi dan Pertandingan | Event 5on5 antar fakultas dan antar SMA |
| KOMINFO | Komunikasi dan Informasi | Konten dan publikasi |
| Manajerial | | Manajer atlet |
| STIKMAS | Logistik dan Manajemen Aset | Aset dan logistik |
| MIKATIF | Ekonomi Kreatif | Sponsor dan penjualan |
| Pembinaan | | Latihan atlet non-inti, pembinaan wasit, fun game |

### Wasit dan fun game (Rilis 2)

- Permintaan wasit: nama acara, tanggal, lokasi, jumlah match, jumlah wasit per match, kontak. Tarif Rp35.000 per wasit untuk satu match, bisa diubah admin; total otomatis (jumlah match × jumlah wasit per match × tarif); disetujui atau ditolak; bayar di luar website. Siapa saja boleh mengajukan lewat `/wasit` (nama pemohon, instansi, WhatsApp, catatan opsional). Tanggal acara minimal 3 hari lagi, 1–50 match, 1–5 wasit per match. Dikelola SA, KOMINFO, Pembinaan (termasuk tarif); admin mengabari pemohon lewat WhatsApp. Selesai 2026-12-06, rincian di `docs/API.md`.
- Fun game: peserta daftar (nama, WhatsApp), lalu mendapat tautan grup yang diisi admin. Satu tautan grup dipakai untuk semua fun game. Pendaftaran per acara (judul, waktu, lokasi, keterangan, kuota opsional, buka/tutup), terbuka untuk siapa saja; tautan grup tampil langsung setelah daftar. Halaman `/fun-game` berisi acara yang belum lewat. Dikelola SA, KOMINFO, Pembinaan. Selesai 2026-12-06, rincian di `docs/API.md`.

### Ekspor pendaftar (Rilis 2)

Admin yang boleh melihat pendaftar (SA, KOMINFO, PAO) bisa mengunduh daftar pendaftar satu periode sebagai file Excel (`.xlsx`), sesuai saringan status dan pencarian yang sedang dipakai di panel. Selesai 2026-12-06, rincian di `docs/API.md`.

### Galeri (Rilis 2)

Album per kegiatan: judul, tanggal, foto berketerangan; bisa ditautkan ke berita (event di Rilis 3); publik. Album tampil begitu punya foto; foto pertama jadi sampul. Dikelola SA dan KOMINFO. Beranda menampilkan galeri coverflow (foto tengah besar, samping miring) berisi foto dari album terbaru. Selesai 2026-12-04, rincian di `docs/API.md`.

### Kejuaraan dan prestasi (Rilis 2)

Prestasi: gelar (misalnya Juara 1), nama kejuaraan, tingkat (kampus, kota, provinsi, nasional, internasional), tanggal, keterangan, foto, anggota yang ikut meraih (hanya nama yang tampil), serta tautan opsional ke berita dan album galeri. Halaman `/prestasi` berisi semua prestasi, terbaru dulu, bisa disaring per tingkat; Beranda menampilkan 3 terbaru. Dikelola SA, KOMINFO, Manajerial. Tanpa profil atlet. Selesai 2026-12-04, rincian di `docs/API.md`.

### Alumni (Rilis 2)

Disimpan di tabel sendiri (`alumni`), terpisah dari anggota. Data publik hanya nama dan angkatan. Nomor WhatsApp dan NIM hanya terlihat admin.

Urutan status: anggota aktif, lalu **demisioner** (mantan pengurus yang baru selesai menjabat, sekitar 1 tahun), lalu **alumni**. Demisioner hanya untuk yang pernah menjadi pengurus. Admin mengubah status secara manual. Halaman Alumni menampilkan bagian Demisioner dan bagian Alumni, masing-masing hanya nama dan angkatan. Selesai 2026-12-04, rincian di `docs/API.md`.

### Event dan pendaftaran tim (Rilis 3)

1. Admin membuat event: nama, tingkat (kampus atau SMA), kategori, tanggal, lokasi, poster, syarat, kuota, masa pendaftaran, info biaya dan cara bayar, dan dokumen persyaratan (berkas formulir yang dibuat panitia untuk event itu).
2. Perwakilan tim mengisi data tim, instansi, kontak, official, pemain, lalu mengunduh dokumen persyaratan, mengisinya, dan mengunggahnya kembali sebagai soft file. Berkas wajib mengikuti dokumen yang disediakan tiap event.
3. Tim mendapat kode pendaftaran, status **Menunggu verifikasi**.
4. Admin: **Diterima**, **Perlu perbaikan**, atau **Ditolak**.
5. Admin mengisi hasil dan juara.

Info biaya dan cara bayar berupa teks yang bisa diubah admin kapan saja, karena bisa berubah sewaktu-waktu. Pembayaran tetap di luar website.

Usulan: tertutup di luar jadwal atau saat kuota penuh; nama tim unik per kategori. Event punya halaman sendiri; berita menautkannya.

### Absensi (Rilis 4)

- Absensi per sesi: hadir, izin, sakit, alpa. Rekap hanya untuk admin.

## Halaman

Beranda, Tentang, Berita, Jadwal, Tim (atlet, pengurus, struktur, halaman tiap bidang), Daftar, lalu menyusul Event, Prestasi, Galeri, Fun Game, Minta Wasit, Alumni. Panel admin di `/admin`.

## Jadwal Rilis 1 (perkiraan, pengerjaan penuh tiap hari)

1. PRD, ERD, daftar API, wireframe; pesan domain dan VPS.
2. Setup proyek, database, migrasi, login admin.
3. Berita dan upload foto.
4. Periode dan pendaftaran.
5. Jadwal, atlet, pengurus, struktur.
6. Beranda, Tentang, perapian di ponsel.
7. Uji bersama KOMINFO, deploy, backup.

Bila hari 3 belum selesai di akhir hari 4, pertimbangkan menunda atlet dan struktur.
