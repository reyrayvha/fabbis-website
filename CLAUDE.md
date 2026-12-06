# Website UKM Bola Basket FABBIS

Website resmi FABBIS (UIN Sunan Gunung Djati Bandung): informasi publik, pendaftaran anggota per periode, dan panel admin. Pemilik proyek sedang belajar fullstack.

## Dokumen acuan

| Dokumen | Isi | Baca saat |
|---|---|---|
| `docs/PRD.md` | Fitur, aturan bisnis, rilis, role | Sebelum mengerjakan fitur apa pun |
| `docs/ARCHITECTURE.md` | Tech stack, struktur folder, konvensi, keamanan | Sebelum menulis kode |
| `docs/DESIGN.md` | Warna, logo, aturan tampilan | Sebelum menulis UI |
| `docs/DECISIONS.md` | Keputusan yang sudah diambil dan yang belum | Saat ragu |
| `docs/PROGRESS.md` | Posisi sekarang dan tugas berikutnya | Awal tiap sesi |
| `docs/DEPLOY.md` | Pasang di VPS, perbarui, backup, pulihkan | Saat menyentuh deploy atau backup |
| `docs/UJI-KOMINFO.md` | Daftar uji Rilis 1 bersama KOMINFO dan tabel temuan | Saat uji bersama atau memperbaiki temuannya |
| `docs/PANDUAN-PENGURUS.md` | Cara pengurus (bukan anak IT) memakai panel admin, pergantian periode | Saat mengubah label, menu, atau alur panel admin |
| `docs/SERAH-TERIMA.md` | Kontak, tagihan domain dan VPS, akun yang diserahkan | Saat deploy dan pergantian pengurus |
| `migrations/` | Skema database | Saat menyentuh data |

Folder ini adalah sumber kebenaran. Dokumen online di claude.ai hanya untuk dibagikan ke pengurus.

@docs/PROGRESS.md

## Aturan kerja

1. **Satu tugas dalam satu waktu**, diambil dari `docs/PROGRESS.md`. Permintaan lain dari pemilik tetap boleh, tapi sebutkan bila di luar urutan.
2. **Jangan menambah fitur, library besar, atau tabel di luar acuan.** Usulkan dulu, catat di `docs/DECISIONS.md` setelah disetujui.
3. **Keputusan berstatus Usulan atau Terbuka bukan fakta.** Tanyakan sebelum membangun di atasnya.
4. **Kerjakan per fitur dari ujung ke ujung** (migrasi, API, UI, tes), hanya dalam rilis yang sedang aktif.
5. **Acuan berubah lebih dulu, baru kode.** Bila kode perlu menyimpang, jelaskan alasannya dan perbarui dokumen.
6. **Commit dan push hanya bila diminta.** Jangan commit langsung di `main` setelah repo punya commit pertama.
7. **Jangan melaporkan selesai tanpa bukti.** Sebutkan perintah yang dijalankan, hasilnya, dan apa yang belum diuji.

## Selesai berarti

- Sesuai aturan bisnis di PRD.
- Backend (di folder `backend/`): `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, dan `cargo test` lolos.
- Frontend: lint, cek tipe, dan build lolos; tampilan dicek di lebar ponsel dan desktop.
- Input divalidasi di server; endpoint admin menolak yang belum login.
- `docs/PROGRESS.md` diperbarui.

Cara menjalankan saat pengembangan ada di `docs/ARCHITECTURE.md`. Perbarui bagian ini bila perintahnya berubah.

## Cara berkomunikasi

- Bahasa Indonesia. Jelaskan konsep baru (Rust, SQL, React) secara singkat saat pertama kali muncul.
- Beri rekomendasi beserta alasannya, dan jujur soal risiko serta estimasi.

## Larangan

- Jangan membaca atau menampilkan isi `.env`. Pakai `.env.example` untuk daftar variabel.
- Jangan memakai data pribadi asli (NIM, nomor WhatsApp) sebagai data contoh.
- Jangan menghapus data, volume database, atau file pemilik tanpa persetujuan.
