// DATA CONTOH. Semua isi berupa tempat kosong berlabel [ ... ], bukan data asli.
// Tinggal galeri (Rilis 2). Atlet, berita, jadwal, pendaftaran, unit, dan pengurus sudah dari backend.
import type { GalleryPhoto } from "./types";

const albums = ["[Sparring]", "[Latihan rutin]", "[Kejuaraan]", "[Tour and Exhibition]", "[Fun game]"];

export const gallery: GalleryPhoto[] = Array.from({ length: 9 }, (_, i) => ({
  id: i + 1,
  album_title: albums[i % albums.length],
  taken_at: "[Tanggal]",
  photo_url: null,
}));
