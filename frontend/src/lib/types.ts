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

/** GET /news */
export type NewsItem = {
  slug: string;
  title: string;
  type: NewsType;
  activity_status: ActivityStatus | null;
  published_at: string;
  cover_url: string | null;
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
