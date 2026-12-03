// Bentuk data mengikuti docs/API.md (Rilis 1). Nama field berbahasa Inggris,
// nilai enum dan teks tampilan berbahasa Indonesia.

export type Position = "PG" | "SG" | "SF" | "PF" | "C";

export const POSITION_LABEL: Record<Position, string> = {
  PG: "Point guard",
  SG: "Shooting guard",
  SF: "Small forward",
  PF: "Power forward",
  C: "Center",
};

/** GET /athletes: hanya nama, foto, posisi, jurusan yang publik. */
export type Athlete = {
  id: string;
  full_name: string;
  photo_url: string | null;
  position: Position;
  major: string;
};

export type NewsType = "umum" | "lomba" | "sparring";
export type ActivityStatus = "direncanakan" | "berlangsung" | "selesai";

export const NEWS_TYPE_LABEL: Record<NewsType, string> = {
  umum: "Umum",
  lomba: "Lomba",
  sparring: "Sparring",
};

export const ACTIVITY_STATUS_LABEL: Record<ActivityStatus, string> = {
  direncanakan: "Direncanakan",
  berlangsung: "Berlangsung",
  selesai: "Selesai",
};

export type PublishStatus = "draf" | "terbit" | "arsip";

export const PUBLISH_STATUS_LABEL: Record<PublishStatus, string> = {
  draf: "Draf",
  terbit: "Terbit",
  arsip: "Arsip",
};

/** Balasan daftar berhalaman (docs/API.md). */
export type Paged<T> = { data: T[]; page: number; per_page: number; total: number };

/** GET /news. Tanggal dalam ISO 8601 (UTC). */
export type NewsItem = {
  slug: string;
  title: string;
  type: NewsType;
  activity_status: ActivityStatus | null;
  published_at: string;
  cover_url: string | null;
};

/** GET /news/{slug} */
export type NewsDetail = NewsItem & { body: string; updated_at: string };

/** GET /admin/news */
export type AdminNewsItem = {
  id: number;
  slug: string;
  title: string;
  type: NewsType;
  activity_status: ActivityStatus | null;
  status: PublishStatus;
  published_at: string | null;
  updated_at: string;
  cover_url: string | null;
};

/** GET /admin/news/{id} */
export type AdminNews = AdminNewsItem & { body: string; cover_id: number | null; created_at: string };

/** POST dan PATCH /admin/news */
export type NewsInput = {
  title: string;
  body: string;
  type: NewsType;
  activity_status: ActivityStatus | null;
  cover_id: number | null;
  status: PublishStatus;
};

/** GET /schedules */
export type Schedule = {
  id: string;
  day: string;
  time: string;
  location: string;
  group: string;
};

export type BoardRank = "kepala" | "sekretaris" | "anggota";

export type BoardMember = {
  id: string;
  name: string;
  photo_url: string | null;
  position_title: string;
  rank: BoardRank;
};

/** GET /organization dan GET /organization/{code} */
export type Unit = {
  code: string;
  name: string;
  full_name: string;
  description: string;
  main_duty: string;
  members: BoardMember[];
};

/** GET /registration-status */
/** Satu foto galeri (Rilis 2: tabel galeri). Sementara dari data contoh. */
export type GalleryPhoto = {
  id: number;
  album_title: string;
  taken_at: string;
  photo_url: string | null;
};

export type RegistrationStatus = {
  open: boolean;
  period: string;
  opens_at: string;
  closes_at: string;
};
