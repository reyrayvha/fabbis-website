# Arah desain

Karakter: elegan, fungsional, terasa sebagai UKM basket sungguhan.

## Arah terpilih: Lapangan (2026-12-03)

Menggantikan Opsi B. Acuan visual: kanvas https://claude.ai/artifact/WsRNsd1VYp7h4tzGK3RryQ (Beranda, Atlet, Berita, Bidang). Gaya "Vibrant & Block-based" dari skill UI UX Pro Max, disesuaikan ke warna logo.

- Latar: lapangan basket digambar di atas kayu terang. Tenang: tidak berputar atau membesar, hanya bergeser pelan (parallax). Cat area kunci merah samar (2026-12-03, atas masukan pemilik: lapangan lama "gaenak dilihat").
- Bola basket di latar: memantul, menggelinding, dan berpindah sisi mengikuti scroll, dengan bayangan di lantai. Digerakkan satu timeline yang mengikuti scroll dengan pelunakan seragam, supaya halus. Selalu di belakang isi, tidak bisa diklik. Bila gerak dikurangi, bola diam di pojok kanan bawah.
- Interaktif: tiap bagian punya gerak saat scroll (GSAP ScrollTrigger). Kartu atlet bertali bisa diayun, ditarik, dan dibalik.
- Sedikit teks, banyak foto. Nama dan jabatan ditulis di atas foto.
- Gaya komik pahlawan untuk foto orang (atlet, pengurus): panel bergaris arang tebal, titik halftone merah, label nama miring, "ledakan" komik untuk posisi/jabatan. Terinspirasi film superhero, tapi tanpa nama, logo, atau tokoh Marvel (merek pihak lain). Warna tetap merah, arang, emas.
- Logo FABBIS besar di pembuka, miring 3D mengikuti arah mouse dengan kilau yang ikut bergerak. Di layar sentuh, logo bergoyang pelan.
- Atlet di Beranda: deret kartu komik yang bisa digeser (seret atau swipe, dengan inersia dan berhenti tepat di kartu), plus tombol panah. Menggantikan kartu bertali.
- Pendaftaran: panel komik merah bertitik halftone, balon kata, dan stempel "2027", disusul peta perjalanan.
- Navbar (2026-12-06): Beranda satu halaman panjang, jadi menu menggulir ke bagiannya: Tentang, Atlet, Prestasi, News, Main bareng, Pengurus, Gabung. Logo kembali ke atas Beranda. Di Beranda, menu bagian yang sedang dibaca bergaris bawah; di halaman lain, menu yang sesuai halaman itu (misalnya `/berita` → News, `/fun-game` dan `/wasit` → Main bareng). Halaman lengkap (`/tentang`, `/atlet`, `/prestasi`, `/berita`, `/galeri`, dst.) tetap ada, dibuka dari tautan "Semua ..." dan footer.
- Footer: gelap (arang) dan ringkas, berkolom. Kiri: logo, nama, satu paragraf tentang FABBIS, alamat sekretariat, ikon Instagram dan TikTok. Kolom "Navigasi": halaman utama. Kolom "Tautan": daftar anggota, Instagram, TikTok, situs UIN. Baris bawah: hak cipta dan "Dikembangkan oleh". Referensi susunan: footer ikapmibandung.site.
- Pembuka Beranda = pengenalan FABBIS: logo besar, nama FABBIS, "Family of Basketball", kenalan 2 kalimat, kegiatan (chip), fakta singkat (berdiri, anggota, 7 bidang), tombol "Kenalan dulu" (ke bagian Apa itu FABBIS) dan "Gabung" (ke bagian Gabung). Saat pendaftaran buka, pita merah tipis di atas pembuka (tepat di bawah navbar, jadi terlihat di layar pertama): "Pendaftaran 2027 dibuka", batas waktunya, dan tombol ke formulir; disembunyikan saat tutup.
- Urutan Beranda (2026-12-06, satu alur cerita: kenalan, bukti, kegiatan, lalu ajakan): pembuka, Apa itu FABBIS (strip komik 3 panel dan potongan cerita Tentang), Atlet (deret geser), Jejak prestasi, Galeri coverflow (gelap), News, Main bareng (gelap: latihan berikutnya, jadwal latihan, fun game terdekat, ajakan minta wasit), Pengurus (Ex-officio dan ubin bidang), Gabung (peta level) sebagai penutup, footer. Blok info merah-arang-emas di bawah pembuka dihapus; isinya pindah ke Main bareng dan Gabung. Tiap bagian selalu tampil (dengan pesan kosong) supaya menu navbar selalu punya tujuan.
- Kenalan sama FABBIS: tepat di bawah layar pertama. Judul miring, arti nama (Family of Basketball), lalu strip komik 3 panel: Siapa kami, Apa yang kami lakukan, Visi kami. Teks sejarah dan visi berupa placeholder sampai teks Tentang dari pengurus ada.
- Bagian Daftar berupa peta level ala papan permainan di atas lapangan: jalur putus-putus dari "Kamu di sini" melewati Level 1 dan Level 2 (lencana ledakan dengan ikon) ke ring basket. Papannya lapangan basket kartun yang jelas: garis batas, garis tengah, lingkaran tengah, area kunci merah, lingkaran lemparan bebas, dan garis tiga angka di kedua sisi; ring final berdiri di posisi ring lapangan. Hiasan: cone dan tanda X dan O seperti papan taktik. Saat scroll, jalur tergambar, bola memantul (dribel) di sepanjang jalur, dan level muncul saat dilewati. Garis tiga angka selalu lebih jauh dari lingkaran lemparan bebas. Jalur berakhir di luar garis tiga angka; begitu sampai ujung, tembakan tiga angka berjalan sendiri sampai selesai (tidak ikut scroll): bola melambung tinggi, masuk ring lewat jaring, jatuh ke lantai, lalu muncul "SWISH!" dan konfeti. Scroll kembali ke atas memutar balik tembakan. Di ponsel jalurnya vertikal. Bila gerak dikurangi, peta tampil utuh tanpa animasi.
- Galeri coverflow: foto tengah besar, foto samping mengecil dan miring 3D. Scroll memutar galeri; bisa juga digeser, diklik, atau memakai panah keyboard. Bila gerak dikurangi, galeri menjadi deretan foto yang digeser biasa. Isinya foto dari album terbaru (paling banyak 3 per album, total 9); keterangan di bawahnya menautkan ke album. Halaman `/galeri` (kartu album komik, sampul 4:3, jumlah foto) dan `/galeri/[slug]` (grid foto 4:3 berketerangan, klik membuka ukuran penuh) tidak ada di navbar; dibuka dari Beranda ("Semua album") dan footer.
- Halaman `/alumni`: judul besar seperti Galeri, bagian Demisioner berupa kartu komik emas (nama dan angkatan), lalu alumni per angkatan dalam kartu komik berjudul arang. Hanya nama dan angkatan. Tidak di navbar; dibuka dari footer.
- News (2026-12-06): Beranda menampilkan satu berita utama (foto lebar, judul di atas foto) ditambah dua berita berikutnya sebagai kartu. Kartu berita (Beranda dan `/berita`) bergaya komik seperti kartu prestasi: foto 16:10 di atas berbingkai arang, lalu panel putih berisi label jenis, status kegiatan, tanggal, dan judul; seluruh kartu bisa diklik. Judul tidak lagi ditaruh di atas foto kecil supaya terbaca.
- Komentar di detail berita: di bawah tombol bagikan. Judul "Komentar (n)", komentar disetujui dalam kotak merah muda (nama, tanggal, isi berbaris), lalu kotak formulir bergaris arang. Setelah kirim, komentar langsung muncul di daftar dan ada pesan terima kasih (diubah 2026-12-06).
- Prestasi: kartu komik berisi foto (bila ada), label tingkat emas, tanggal, gelar besar merah, nama kejuaraan, nama anggota, lalu tautan "Baca berita" dan "Lihat foto". Kartu setinggi isinya. Halaman `/prestasi` bersaring tingkat. Beranda: bagian "Jejak prestasi" di latar merah muda berupa garis waktu per tahun (terbaru di atas, paling banyak 6), tiap tahun bertanda angka besar dan kartu prestasinya; kosong menampilkan pesan. Tidak di navbar; dibuka dari Beranda dan footer.
- Minta wasit: halaman `/wasit` bergaya sama dengan `/daftar` (judul besar, tiga langkah berupa pil bernomor, formulir di panel putih). Perkiraan biaya tampil di kotak emas berbayang komik di atas tombol kirim dan berubah saat jumlah diisi. Tidak di navbar; dibuka dari footer.
- Fun game: halaman `/fun-game` berpola sama dengan `/wasit` (judul besar, tiga langkah). Tiap acara berupa kartu putih berbingkai tebal dan berbayang komik: label Buka (emas), Penuh, atau Ditutup, jumlah peserta, judul merah, hari-tanggal-jam WIB, lokasi, keterangan. Tombol Daftar membuka formulir di dalam kartu; setelah daftar, kartu menampilkan tombol hijau "Gabung grup WhatsApp". Tidak di navbar; dibuka dari Beranda dan footer. Di Beranda, paling banyak 2 acara terdekat tampil dengan kartu yang sama di bagian Main bareng; tanpa acara, tampil pesan pendek.
- Huruf: Barlow Condensed 600–700 kapital untuk judul, Barlow 400–600 untuk isi (17 px).
- Tombol sudut 8 px, kartu 14–20 px.
- Semua gerak mati bila pengguna memilih kurangi gerakan.
- Panel admin (`/admin`): tanpa latar lapangan, header publik, footer, atau animasi. Putih dan arang dengan aksen merah, huruf dan warna sama dengan situs publik. Tidak diindeks mesin pencari.

## Warna

| Nama | Kode | Pakai |
|---|---|---|
| Merah FABBIS | `#FF0800` | Warna logo: garis, aksen, elemen besar |
| Merah tua (usulan) | `#D10700` | Tombol dan teks merah (kontras cukup di putih) |
| Arang | `#151112` | Teks, blok gelap, footer |
| Emas | `#F2B705` | Aksen kecil: label, angka langkah, fokus keyboard. Teks di atasnya selalu arang |
| Merah muda | `#FFF1EF` | Blok lembut |
| Kayu lapangan | `#E9C48F` / `#D9A866` | Latar lapangan, garis putih di atasnya |
| Bola | `#E2671F` | Hanya untuk bola basket di latar, dengan garis arang |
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
