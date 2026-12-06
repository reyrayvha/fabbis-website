# Arah desain

Karakter: elegan, fungsional, terasa sebagai UKM basket sungguhan.

## Arah terpilih: Lapangan (2026-12-03)

Menggantikan Opsi B. Acuan visual: kanvas https://claude.ai/artifact/WsRNsd1VYp7h4tzGK3RryQ (Beranda, Atlet, Berita, Bidang). Gaya "Vibrant & Block-based" dari skill UI UX Pro Max, disesuaikan ke warna logo.

- Latar: lapangan basket digambar di atas kayu terang. Tenang: tidak berputar atau membesar, hanya bergeser pelan (parallax). Cat area kunci merah samar (2026-12-03, atas masukan pemilik: lapangan lama "gaenak dilihat").
- Latar tanpa bola (2026-12-06, menggantikan bola memantul): hiasan bergerak ada di tiap bagian Beranda berupa stiker komik (ledakan emas bertulisan seperti "WOW!" dan "JUARA!", bintang, petir, lingkaran titik halftone), dua per bagian di sudut, di belakang isi dan tidak bisa diklik. Stiker muncul dengan efek pop saat bagiannya masuk layar, bergoyang pelan, dan bergeser mengikuti mouse dengan kedalaman berbeda (parallax mouse) sehingga terasa berlapis. Kartu berita, prestasi, album galeri, dan atlet miring sedikit ke arah mouse (tilt 3D, paling besar 7 derajat). Stiker hanya tampil di layar 768 px ke atas; efek mouse hanya untuk perangkat bermouse. Bila gerak dikurangi, stiker diam dan kartu tidak miring.
- Garis lapangan menyala (2026-12-06, menggantikan taktik pelatih O dan X yang dihapus atas permintaan pemilik): di lapangan latar situs publik dan lantai pembuka Beranda, cahaya putih berpendar merah berjalan menyusuri tiap garis lapangan terus tanpa scroll (satu putaran 7 detik, sepertiga garis mulai di titik berbeda). Tidak tampil bila gerak dikurangi.
- Interaktif: tiap bagian punya gerak saat scroll (GSAP ScrollTrigger). Kartu atlet bertali bisa diayun, ditarik, dan dibalik.
- Sedikit teks, banyak foto. Nama dan jabatan ditulis di atas foto.
- Gaya komik pahlawan untuk foto orang (atlet, pengurus): panel bergaris arang tebal, titik halftone merah, label nama miring, "ledakan" komik untuk posisi/jabatan. Terinspirasi film superhero, tapi tanpa nama, logo, atau tokoh Marvel (merek pihak lain). Warna tetap merah, arang, emas.
- Logo FABBIS besar di pembuka, miring 3D mengikuti arah mouse dengan kilau yang ikut bergerak. Di layar sentuh logo diam (2026-12-06: goyang terus di layar sentuh dan ledakan merah berputar di belakang logo dihapus atas permintaan pemilik).
- Keluarga FABBIS di Beranda (2026-12-06, menggantikan bagian Atlet dan Pengurus; atlet dan pengurus tidak dibedakan, semuanya FABBIS): satu deret kartu komik yang bisa digeser (seret atau swipe, dengan inersia dan berhenti tepat di kartu), plus tombol panah. Satu orang satu kartu; perannya digabung di bawah nama, misalnya "Ketua Umum · Point guard" atau "Kepala bidang PAO". Ledakan kartu: jabatan (kata pertama) untuk pimpinan, posisi untuk atlet. Urutan: Ex-officio, lalu bidang menurut urutan unit (pimpinan dulu), lalu atlet lainnya. Di atas deret ada tombol saring: Semua, Atlet, lalu tiap unit (nama pendek) yang punya orang; menyaring mengganti isi deret. Tautan di bawah deret mengikuti saringan: "Lihat semua atlet" atau "Lihat bidang ...". Menggantikan kartu bertali, deret atlet, dan ubin bidang.
- Halaman bidang (`/pengurus/[kode]`, 2026-12-06): pengurus tampil seperti halaman Atlet, satu kisi kartu komik berukuran sama (urut jabatan), tanpa memisahkan pimpinan dan anggota bidang. Pengurus yang juga atlet menampilkan posisi dan nomor punggungnya. Kartu miring mengikuti mouse.
- Titik halftone di semua latar komik (2026-12-06) bergerak terus tanpa scroll: bergeser pelan menyerong dan membesar-mengecil seperti bernapas. Titik di atas foto kartu tetap diam supaya foto tidak ramai. Bila gerak dikurangi, titik diam.
- Pendaftaran: panel komik merah bertitik halftone, balon kata, dan stempel "2027", disusul peta perjalanan.
- Navbar (2026-12-06): Beranda satu halaman panjang, jadi menu menggulir ke bagiannya: Tentang, Keluarga, Prestasi, News, Main bareng, Gabung. Logo kembali ke atas Beranda. Di Beranda, menu bagian yang sedang dibaca bergaris bawah; di halaman lain, menu yang sesuai halaman itu (misalnya `/berita` → News, `/atlet` dan `/pengurus/...` → Keluarga, `/fun-game` dan `/wasit` → Main bareng). Halaman lengkap (`/tentang`, `/atlet`, `/prestasi`, `/berita`, `/galeri`, dst.) tetap ada, dibuka dari tautan "Semua ..." dan footer.
- Footer: gelap (arang) dan ringkas, berkolom. Kiri: logo, nama, satu paragraf tentang FABBIS, alamat sekretariat, ikon Instagram dan TikTok. Kolom "Navigasi": halaman utama. Kolom "Tautan": daftar anggota, Instagram, TikTok, situs UIN. Baris bawah: hak cipta dan "Dikembangkan oleh". Referensi susunan: footer ikapmibandung.site.
- Pembuka Beranda = lantai lapangan FABBIS (2026-12-06, menggantikan susunan judul, chip kegiatan, dan tiga kotak fakta yang dinilai pemilik terlalu mirip template AI; sempat dicoba sampul komik, pemilik meminta ide lain): pembuka berupa lantai lapangan kayu sendiri (mendatar di layar lebar, tegak di ponsel) seperti gedung basket yang mengecat timnya di lantai: logo FABBIS besar di lingkaran tengah (miring mengikuti mouse), "FABBIS" dicat raksasa merah bergaris putih melintang di belakang logo, "Family of Basketball · UKM Bola Basket UIN Sunan Gunung Djati Bandung" dicat di sepanjang garis samping. Makna: lapangan = kandang FABBIS; logo di lingkaran tengah = tempat setiap pertandingan dimulai; nama keluarga mengapit bola. Sengaja tanpa teks atau tombol lain di pembuka supaya pengunjung penasaran dan menggulir (2026-12-06; papan iklan dan bangku cadangan sempat dicoba). Lantai memenuhi layar pertama. Kenalan singkat dari panel admin tampil di panel "Siapa kami" bagian Apa itu FABBIS; tombol daftar ada di pita pendaftaran, navbar, dan bagian Gabung. Saat pendaftaran buka, pita merah tipis di atas pembuka (tepat di bawah navbar, jadi terlihat di layar pertama): "Pendaftaran 2027 dibuka", batas waktunya, dan tombol ke formulir; disembunyikan saat tutup.
- Urutan Beranda (2026-12-06, satu alur cerita: kenalan, bukti, kegiatan, lalu ajakan): pembuka, Apa itu FABBIS (strip komik 3 panel dan potongan cerita Tentang), Keluarga FABBIS (atlet dan pengurus dalam satu deret geser), Jejak prestasi, Galeri coverflow (gelap), News, Main bareng (gelap: latihan berikutnya, jadwal latihan, fun game terdekat, ajakan minta wasit), Gabung (langkah dan kartu anggota yang terisi) sebagai penutup, footer. Blok info merah-arang-emas di bawah pembuka dihapus; isinya pindah ke Main bareng dan Gabung. Tiap bagian selalu tampil (dengan pesan kosong) supaya menu navbar selalu punya tujuan.
- Kenalan sama FABBIS: tepat di bawah layar pertama. Judul miring, arti nama (Family of Basketball), lalu strip komik 3 panel: Siapa kami, Apa yang kami lakukan, Visi kami. Teks sejarah dan visi berupa placeholder sampai teks Tentang dari pengurus ada.
- Bagian Daftar (2026-12-06, menggantikan peta level dan tembakan tiga angka): tiga langkah bernomor di samping kartu anggota komik kosong (sama dengan kartu Keluarga) bertuliskan "NAMAMU DI SINI". Saat bagian ini masuk layar, animasi berjalan sendiri sekali (tidak ikut scroll, sekitar 3 detik): langkah 1 tercentang dan nama berubah jadi "KAMU!", langkah 2 tercentang dan siluet foto naik, langkah 3 tercentang lalu stempel "RESMI!" dihantamkan ke kartu (kartu bergetar) dengan konfeti. Di ponsel kartu di atas, langkah di bawah. Bila gerak dikurangi, kartu tampil terisi dan berstempel, langkah bernomor tanpa centang.
- Galeri coverflow: foto tengah besar, foto samping mengecil dan miring 3D. Scroll memutar galeri; bisa juga digeser, diklik, atau memakai panah keyboard. Bila gerak dikurangi, galeri menjadi deretan foto yang digeser biasa. Isinya foto dari album terbaru (paling banyak 3 per album, total 9); keterangan di bawahnya menautkan ke album. Halaman `/galeri` (kartu album komik, sampul 4:3, jumlah foto) dan `/galeri/[slug]` (grid foto 4:3 berketerangan, klik membuka ukuran penuh) tidak ada di navbar; dibuka dari Beranda ("Semua album") dan footer.
- Halaman `/alumni`: judul besar seperti Galeri, bagian Demisioner berupa kartu komik emas (nama dan angkatan), lalu alumni per angkatan dalam kartu komik berjudul arang. Hanya nama dan angkatan. Tidak di navbar; dibuka dari footer.
- News sebagai halaman komik (2026-12-06, menggantikan berita utama berjudul di atas foto, lalu gaya utas yang ditolak pemilik; referensi: situs klub seperti Manchester City dan Arsenal untuk grid dan foto besar, tata letak panel komik, kotak narasi kuning, sampul majalah SLAM): berita terbaru jadi panel besar, foto lebar di kiri dan kotak narasi emas di kanan (label jenis dan status, tanggal, judul besar, cuplikan, "Baca berita", jumlah komentar), teks tidak menimpa foto. Berita lain jadi panel komik berselang-seling ukurannya (baris lebar-sempit lalu sempit-lebar): foto dengan kotak narasi emas kecil di pojok (jenis dan tanggal), judul tebal, cuplikan 2 baris, jumlah komentar. Seluruh panel bisa diklik. Beranda: panel besar lalu dua panel kecil. Di ponsel semua panel satu kolom.
- Detail berita (2026-12-06): gaya artikel majalah: kotak narasi emas (jenis, status, tanggal), judul sangat besar, foto dalam panel komik berbayang, isi selebar bacaan dengan huruf pertama besar merah, lalu tombol bagikan. Komentar berupa balon kata komik bergantian kiri dan kanan (putih dan merah muda), nama dan waktu di bawah ekor balon; formulir berupa balon bergaris putus-putus "Tulis komentarmu…" dengan nama dan tombol Kirim. Komentar langsung tampil setelah dikirim.
- Prestasi: kartu komik berisi foto (bila ada), label tingkat emas, tanggal, gelar besar merah, nama kejuaraan, nama anggota, lalu tautan "Baca berita" dan "Lihat foto". Kartu setinggi isinya. Halaman `/prestasi` bersaring tingkat. Beranda: bagian "Jejak prestasi" di latar emas dengan sinar komik (seperti panggung juara) yang berputar sangat pelan dan titik halftone merah di tepinya (2026-12-06, menggantikan merah muda polos), berupa garis waktu per tahun (terbaru di atas, paling banyak 6), tiap tahun bertanda angka besar dan kartu prestasinya; kosong menampilkan pesan. Tidak di navbar; dibuka dari Beranda dan footer.
- Minta wasit: halaman `/wasit` bergaya sama dengan `/daftar` (judul besar, tiga langkah berupa pil bernomor, formulir di panel putih). Perkiraan biaya tampil di kotak emas berbayang komik di atas tombol kirim dan berubah saat jumlah diisi. Tidak di navbar; dibuka dari footer.
- Fun game: halaman `/fun-game` berpola sama dengan `/wasit` (judul besar, tiga langkah). Tiap acara berupa kartu putih berbingkai tebal dan berbayang komik: label Buka (emas), Penuh, atau Ditutup, jumlah peserta, judul merah, hari-tanggal-jam WIB, lokasi, keterangan. Tombol Daftar membuka formulir di dalam kartu; setelah daftar, kartu menampilkan tombol hijau "Gabung grup WhatsApp". Tidak di navbar; dibuka dari Beranda dan footer. Di Beranda, paling banyak 2 acara terdekat tampil dengan kartu yang sama di bagian Main bareng; tanpa acara, tampil pesan pendek.
- Huruf: Barlow Condensed 600–700 kapital untuk judul, Barlow 400–600 untuk isi (17 px).
- Tombol sudut 8 px, kartu 14–20 px.
- Semua gerak mati bila pengguna memilih kurangi gerakan.
- Panel admin (`/admin`): tanpa latar lapangan, header publik, footer, atau animasi. Putih dan arang dengan aksen merah, huruf dan warna sama dengan situs publik. Tidak diindeks mesin pencari.
- Kerangka panel admin (2026-12-06): di layar lebar (1024 px ke atas) menu berada di samping kiri berwarna arang, dikelompokkan: Konten (Berita, Galeri, Prestasi, Komentar), Orang (Anggota, Atlet, Pengurus, Alumni), Pendaftaran (Pendaftar, Periode), Kegiatan (Jadwal, Fun game, Wasit), Pengaturan (Situs, Akun); kelompok tanpa menu yang boleh dibuka role itu disembunyikan. Nama, role, Password, Lihat situs, dan Keluar di bawah menu. Di ponsel dan tablet: bilah atas dengan tombol Menu yang membuka laci berisi menu yang sama. Beranda admin berisi "Perlu dicek" (jumlah asli: pendaftar baru dan siap dijadikan anggota di periode aktif, permintaan wasit menunggu, komentar 7 hari terakhir, draf berita; hanya yang boleh dibuka role itu; angka 0 tampil redup) dan pintasan, tanpa ubin penjelasan.

## Warna

| Nama | Kode | Pakai |
|---|---|---|
| Merah FABBIS | `#FF0800` | Warna logo: garis, aksen, elemen besar |
| Merah tua (usulan) | `#D10700` | Tombol dan teks merah (kontras cukup di putih) |
| Arang | `#151112` | Teks, blok gelap, footer |
| Emas | `#F2B705` | Aksen kecil: label, angka langkah, fokus keyboard. Teks di atasnya selalu arang |
| Merah muda | `#FFF1EF` | Blok lembut |
| Kayu lapangan | `#E9C48F` / `#D9A866` | Latar lapangan, garis putih di atasnya |
| Bola | `#E2671F` | Hanya untuk gambar bola basket (Apa itu FABBIS), dengan garis arang |
| Latar | `#FFFFFF` | Latar utama |

## Logo

- File: `LOGO FABBIS.png` di akar proyek (725 x 725, transparan). Saat setup, salin ke folder aset frontend sebagai `logo-fabbis.png`.
- Jangan mengubah warna, meregangkan, atau menggambar ulang logo.
- Navbar: logo kecil di samping teks "FABBIS", karena tulisan melingkar tidak terbaca saat kecil.
- Logo lengkap tampil besar di Beranda atau Tentang.

## Aturan tampilan

- Foto asli kegiatan FABBIS sebagai daya tarik utama. Tanpa foto stok atau foto buatan AI; tempat kosong diberi label.
- Tipografi tegas, hierarki jelas, ruang kosong lega.
- Hindari: gradasi berlebihan, ikon hiasan, emoji, deretan kartu seragam, angka atau testimoni karangan.
- Rancang dari lebar ponsel dulu.
- Kontras minimal WCAG AA, bisa dipakai dengan keyboard, semua input berlabel.
- Setiap halaman data punya keadaan memuat, kosong, dan gagal.

## Proses

Wireframe atau contoh halaman disetujui pemilik sebelum dibangun penuh. Pakai skill `frontend-design` saat merancang dan `ui-design-review` saat mengulas.
