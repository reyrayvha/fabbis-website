// DATA CONTOH. Semua isi berupa tempat kosong berlabel [ ... ], bukan data asli.
// Diganti panggilan API (docs/API.md) setelah backend siap.
import type { Athlete, BoardMember, GalleryPhoto, NewsItem, Position, RegistrationStatus, Schedule, Unit } from "./types";

const positions: Position[] = ["PG", "SG", "SF", "PF", "C", "PG", "SF", "C", "SG", "PF"];

export const athletes: Athlete[] = positions.map((position, i) => ({
  id: `atlet-${i + 1}`,
  full_name: `[Nama atlet ${i + 1}]`,
  photo_url: null,
  position,
  major: "[Jurusan]",
}));

export const news: NewsItem[] = [
  { slug: "berita-1", title: "[Judul berita terbaru, satu sampai dua baris]", type: "sparring", activity_status: "selesai", published_at: "[Tanggal terbit]", cover_url: null },
  { slug: "berita-2", title: "[Judul berita lomba]", type: "lomba", activity_status: "berlangsung", published_at: "[Tanggal terbit]", cover_url: null },
  { slug: "berita-3", title: "[Judul berita sparring]", type: "sparring", activity_status: "direncanakan", published_at: "[Tanggal terbit]", cover_url: null },
  { slug: "berita-4", title: "[Judul berita umum]", type: "umum", activity_status: null, published_at: "[Tanggal terbit]", cover_url: null },
  { slug: "berita-5", title: "[Judul berita lomba]", type: "lomba", activity_status: "selesai", published_at: "[Tanggal terbit]", cover_url: null },
];

export const schedules: Schedule[] = [
  { id: "j1", day: "[Hari]", time: "[Jam]", location: "[Tempat]", group: "Tim inti" },
  { id: "j2", day: "[Hari]", time: "[Jam]", location: "[Tempat]", group: "Pembinaan" },
  { id: "j3", day: "[Hari]", time: "[Jam]", location: "[Tempat]", group: "Semua anggota" },
];

const albums = ["[Sparring]", "[Latihan rutin]", "[Kejuaraan]", "[Tour and Exhibition]", "[Fun game]"];

export const gallery: GalleryPhoto[] = Array.from({ length: 9 }, (_, i) => ({
  id: i + 1,
  album_title: albums[i % albums.length],
  taken_at: "[Tanggal]",
  photo_url: null,
}));

export const registration: RegistrationStatus = {
  open: true,
  period: "2027",
  opens_at: "[Tanggal buka]",
  closes_at: "[Tanggal tutup]",
};

function boardOf(code: string, head: string, secretary: string, memberCount: number): BoardMember[] {
  const list: BoardMember[] = [
    { id: `${code}-k`, name: "[Nama lengkap]", photo_url: null, position_title: head, rank: "kepala" },
    { id: `${code}-s`, name: "[Nama lengkap]", photo_url: null, position_title: secretary, rank: "sekretaris" },
  ];
  for (let i = 0; i < memberCount; i++) {
    list.push({ id: `${code}-a${i}`, name: "[Nama]", photo_url: null, position_title: "Anggota", rank: "anggota" });
  }
  return list;
}

export const units: Unit[] = [
  {
    code: "ex-officio", name: "Ex-officio", full_name: "Pimpinan inti",
    description: "[Deskripsi singkat bidang, satu sampai dua kalimat.]", main_duty: "Memimpin organisasi",
    members: [
      { id: "eo-1", name: "[Nama lengkap]", photo_url: null, position_title: "Ketua Umum", rank: "kepala" },
      { id: "eo-2", name: "[Nama lengkap]", photo_url: null, position_title: "Sekretaris Umum", rank: "sekretaris" },
      { id: "eo-3", name: "[Nama lengkap]", photo_url: null, position_title: "Bendahara Umum", rank: "anggota" },
    ],
  },
  { code: "pao", name: "PAO", full_name: "Pengembangan Aparatur dan Organisasi", description: "[Deskripsi singkat bidang, satu sampai dua kalimat.]", main_duty: "Tour and Exhibition, rapat kerja, Musyag", members: boardOf("pao", "Kepala bidang", "Sekretaris bidang", 6) },
  { code: "komper", name: "KOMPER", full_name: "Kompetisi dan Pertandingan", description: "[Deskripsi singkat bidang, satu sampai dua kalimat.]", main_duty: "Event 5on5 antar fakultas dan antar SMA", members: boardOf("komper", "Kepala bidang", "Sekretaris bidang", 6) },
  { code: "kominfo", name: "KOMINFO", full_name: "Komunikasi dan Informasi", description: "[Deskripsi singkat bidang, satu sampai dua kalimat.]", main_duty: "Konten dan publikasi", members: boardOf("kominfo", "Kepala bidang", "Sekretaris bidang", 8) },
  { code: "manajerial", name: "Manajerial", full_name: "Manajer atlet", description: "[Deskripsi singkat bidang, satu sampai dua kalimat.]", main_duty: "Manajer atlet", members: boardOf("manajerial", "Kepala bidang", "Sekretaris bidang", 4) },
  { code: "stikmas", name: "STIKMAS", full_name: "Logistik dan Manajemen Aset", description: "[Deskripsi singkat bidang, satu sampai dua kalimat.]", main_duty: "Aset dan logistik", members: boardOf("stikmas", "Kepala bidang", "Sekretaris bidang", 4) },
  { code: "mikatif", name: "MIKATIF", full_name: "Ekonomi Kreatif", description: "[Deskripsi singkat bidang, satu sampai dua kalimat.]", main_duty: "Sponsor dan penjualan", members: boardOf("mikatif", "Kepala bidang", "Sekretaris bidang", 4) },
  { code: "pembinaan", name: "Pembinaan", full_name: "Atlet non-inti, wasit, fun game", description: "[Deskripsi singkat bidang, satu sampai dua kalimat.]", main_duty: "Latihan atlet non-inti, pembinaan wasit, fun game", members: boardOf("pembinaan", "Kepala bidang", "Sekretaris bidang", 6) },
];

export function getUnit(code: string): Unit | undefined {
  return units.find((u) => u.code === code);
}
