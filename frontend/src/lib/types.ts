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

/** GET /athletes: hanya nama, foto, posisi, jurusan, nomor punggung yang publik. `id` adalah id anggota. */
export type Athlete = {
  id: number;
  full_name: string;
  photo_url: string | null;
  position: Position;
  major: string;
  jersey_number: number | null;
} & Socials;

/** Username media sosial tanpa @ (sisi belakang kartu), atau null. */
export type Socials = { instagram: string | null; tiktok: string | null };

/** GET /athletes. Tanpa periode aktif: `period` null dan `data` kosong. */
export type AthleteList = { period: string | null; data: Athlete[] };

/** Urutan: aktif, demisioner (mantan pengurus yang baru selesai menjabat), alumni. */
export type MemberStatus = "aktif" | "demisioner" | "alumni";

export const MEMBER_STATUS_LABEL: Record<MemberStatus, string> = {
  aktif: "Aktif",
  demisioner: "Demisioner",
  alumni: "Alumni",
};

/** GET /admin/members (data pribadi: hanya untuk admin). */
export type Member = {
  id: number;
  nim: string | null;
  full_name: string;
  major: string;
  cohort_year: number | null;
  whatsapp: string | null;
  photo_id: number | null;
  photo_url: string | null;
  status: MemberStatus;
  graduation_year: number | null;
  instagram: string | null;
  tiktok: string | null;
  birth_day: number | null;
  birth_month: number | null;
  /** Pernah tercatat di susunan pengurus (syarat demisioner). */
  was_board: boolean;
  created_at: string;
  updated_at: string;
};

/** GET /alumni: hanya nama dan angkatan. */
/** Kota dan pekerjaan hanya ada bila alumni mengizinkan. */
export type AlumniPerson = { full_name: string; cohort_year: number | null; domicile?: string; occupation?: string };
export type AlumniList = { demisioner: AlumniPerson[]; alumni: AlumniPerson[] };

/** GET /admin/alumni (data pribadi: hanya untuk admin). */
export type Alumnus = {
  id: number;
  full_name: string;
  cohort_year: number | null;
  major: string | null;
  graduation_year: number | null;
  nim: string | null;
  whatsapp: string | null;
  domicile: string | null;
  occupation: string | null;
  show_details: boolean;
  /** `menunggu`: kiriman dari formulir jaringan alumni yang belum diterima. */
  status: ReviewStatus;
  self_submitted: boolean;
  member_id: number | null;
  created_at: string;
  updated_at: string;
  /** Alumni terdaftar bernama sama (hanya untuk kiriman menunggu). */
  matches: { id: number; full_name: string; cohort_year: number | null }[];
};

export type AdminAlumniPage = Paged<Alumnus> & { pending: number };

/** POST /alumni: formulir jaringan alumni. `website` = jebakan bot, selalu kosong untuk manusia. */
export type AlumniJoinInput = {
  full_name: string;
  cohort_year: number | null;
  graduation_year: number | null;
  major: string;
  whatsapp: string;
  domicile: string;
  occupation: string;
  show_details: boolean;
  website: string;
};

/** POST dan PATCH /admin/alumni */
export type AlumnusInput = {
  full_name: string;
  cohort_year: number | null;
  major: string | null;
  graduation_year: number | null;
  nim: string | null;
  whatsapp: string | null;
  domicile: string | null;
  occupation: string | null;
  show_details: boolean;
};

/** POST dan PATCH /admin/members */
export type MemberInput = {
  nim: string | null;
  full_name: string;
  major: string;
  cohort_year: number | null;
  whatsapp: string | null;
  photo_id: number | null;
  status: MemberStatus;
  graduation_year: number | null;
  instagram: string | null;
  tiktok: string | null;
  birth_day: number | null;
  birth_month: number | null;
};

/** GET /admin/athletes */
export type AdminAthlete = {
  member_id: number;
  nim: string | null;
  full_name: string;
  major: string;
  photo_url: string | null;
  position: Position;
  jersey_number: number | null;
};

export type AdminAthleteList = { period: { id: number; name: string } | null; data: AdminAthlete[] };

/** PUT /admin/athletes/{period_id}/{member_id} */
export type AthleteInput = { position: Position; jersey_number: number | null };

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
  /** Cuplikan isi (paling banyak 280 karakter). */
  excerpt: string;
  /** Jumlah komentar yang tampil. */
  comment_count: number;
};

/** GET /news/{slug} */
export type NewsDetail = Omit<NewsItem, "excerpt" | "comment_count"> & { body: string; updated_at: string };

/** Tingkat kejuaraan. */
export type AchievementLevel = "kampus" | "kota" | "provinsi" | "nasional" | "internasional";

export const ACHIEVEMENT_LEVELS: AchievementLevel[] = ["kampus", "kota", "provinsi", "nasional", "internasional"];

export const LEVEL_LABEL: Record<AchievementLevel, string> = {
  kampus: "Kampus",
  kota: "Kota",
  provinsi: "Provinsi",
  nasional: "Nasional",
  internasional: "Internasional",
};

type LinkRef = { slug: string; title: string };

/** GET /achievements. `members` hanya nama. */
export type Achievement = {
  id: number;
  title: string;
  competition: string;
  level: AchievementLevel;
  achieved_on: string;
  description: string | null;
  photo_url: string | null;
  members: string[];
  news: LinkRef | null;
  album: LinkRef | null;
};

/** GET /admin/achievements */
export type AdminAchievement = {
  id: number;
  title: string;
  competition: string;
  level: AchievementLevel;
  achieved_on: string;
  description: string | null;
  photo_id: number | null;
  photo_url: string | null;
  news_id: number | null;
  album_id: number | null;
  members: { id: number; full_name: string }[];
  created_at: string;
  updated_at: string;
};

/** POST dan PATCH /admin/achievements */
export type AchievementInput = {
  title: string;
  competition: string;
  level: AchievementLevel;
  achieved_on: string;
  description: string | null;
  photo_id: number | null;
  news_id?: number | null;
  album_id?: number | null;
  member_ids: number[];
  /** Buatkan berita draf dari prestasi ini (diabaikan bila sudah bertaut berita). */
  make_news?: boolean;
  /** Buatkan album berisi foto prestasi (diabaikan bila sudah bertaut album). */
  make_album?: boolean;
};

/** Status moderasi komentar. */
export type ReviewStatus = "menunggu" | "disetujui" | "ditolak";

export const REVIEW_STATUS_LABEL: Record<ReviewStatus, string> = {
  menunggu: "Menunggu",
  disetujui: "Disetujui",
  ditolak: "Ditolak",
};

/** GET /news/{slug}/comments: hanya yang disetujui. */
export type PublicComment = { id: number; author_name: string; body: string; created_at: string };

/** POST /news/{slug}/comments. `website` = isian jebakan bot, selalu kosong untuk manusia. */
export type CommentInput = { author_name: string; body: string; website: string };

/** GET /admin/comments */
export type AdminComment = {
  id: number;
  author_name: string;
  body: string;
  status: ReviewStatus;
  created_at: string;
  reviewed_at: string | null;
  news_slug: string;
  news_title: string;
};

export type AdminCommentPage = Paged<AdminComment> & { counts: Record<ReviewStatus, number> };

/** GET /fun-games: acara yang belum lewat. Data peserta tidak pernah tampil di publik. */
export type FunGame = {
  id: number;
  title: string;
  scheduled_at: string;
  location: string;
  description: string | null;
  quota: number | null;
  participant_count: number;
  is_open: boolean;
  can_register: boolean;
};

/** POST /fun-games/{id}/participants. `website` = isian jebakan bot. */
export type FunGameJoinInput = { full_name: string; whatsapp: string; website: string };
export type FunGameJoined = { group_url: string | null; already_registered: boolean };

/** GET /admin/fun-games */
export type AdminFunGame = Omit<FunGame, "can_register"> & { created_at: string };

export type FunGameInput = {
  title: string;
  scheduled_at: string;
  location: string;
  description: string | null;
  quota: number | null;
  is_open: boolean;
};

export type FunGameParticipant = { id: number; full_name: string; whatsapp: string; created_at: string };

/** GET /referee-fee dan /admin/referee-fee: rupiah per wasit untuk satu match. */
export type RefereeFee = { fee_per_referee: number };

/** POST /referee-requests. `website` = isian jebakan bot, selalu kosong untuk manusia. */
export type RefereeRequestInput = {
  requester_name: string;
  organization: string;
  whatsapp: string;
  event_name: string;
  event_date: string;
  location: string;
  match_count: number;
  referees_per_match: number;
  notes: string;
  website: string;
};

export type RefereeAccepted = { status: ReviewStatus; fee_per_referee: number; total_fee: number };

/** GET /admin/referee-requests */
export type AdminRefereeRequest = {
  id: number;
  requester_name: string;
  organization: string;
  whatsapp: string;
  event_name: string;
  event_date: string;
  location: string;
  match_count: number;
  referees_per_match: number;
  fee_per_referee: number;
  total_fee: number;
  notes: string | null;
  status: ReviewStatus;
  created_at: string;
  reviewed_at: string | null;
};

export type AdminRefereePage = Paged<AdminRefereeRequest> & { counts: Record<ReviewStatus, number> };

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

/** GET /schedules. Jam `HH:MM` dalam WIB; hari 1 = Senin sampai 7 = Minggu. */
export type Schedule = {
  id: number;
  day_of_week: number;
  starts_at: string;
  ends_at: string;
  location: string;
  /** Tampil sebagai label kelompok, misalnya "Tim inti". */
  note: string | null;
};

/** GET /admin/schedules */
export type AdminSchedule = Schedule & { is_active: boolean };

export type ScheduleInput = {
  day_of_week: number;
  starts_at: string;
  ends_at: string;
  location: string;
  note: string | null;
  is_active: boolean;
};

/** Satu pengurus di halaman publik: hanya nama, foto, dan jabatan. */
export type BoardPerson = {
  /** Sama dengan `id` atlet, untuk menyatukan orang yang atlet sekaligus pengurus. */
  member_id: number;
  full_name: string;
  photo_url: string | null;
  position: string;
} & Socials;

/** Satu unit di GET /organization dan GET /organization/{code}. */
export type Unit = {
  code: string;
  /** Nama pendek untuk judul, misalnya "PAO". */
  short_name: string;
  /** Kepanjangan, misalnya "Pengembangan Aparatur dan Organisasi". */
  name: string;
  description: string;
  main_duty: string;
  /** Pengurus periode aktif, urut jabatan lalu nama. */
  board: BoardPerson[];
};

export type Organization = { period: string | null; units: Unit[] };
export type UnitPage = { period: string | null; unit: Unit };

/** GET /admin/units */
/** Jabatan tetap (migrasi 0012). `max_holders` 1 = jabatan tunggal; null = tanpa batas. */
export type AdminPosition = { id: number; unit_id: number; name: string; sort_order: number; max_holders: number | null };
export type AdminUnit = Omit<Unit, "board"> & { id: number; positions: AdminPosition[] };
export type UnitInput = { short_name: string; name: string; description: string; main_duty: string };

/** GET /admin/board */
export type AdminBoardItem = { position_id: number; member_id: number; full_name: string; major: string; photo_url: string | null };
export type AdminBoard = { period: { id: number; name: string } | null; data: AdminBoardItem[] };

// ---------- Galeri (Rilis 2). Tanggal kegiatan berformat "YYYY-MM-DD". ----------

/** GET /gallery/highlights: foto coverflow Beranda. `id` adalah id foto. */
export type GalleryHighlight = {
  id: number;
  url: string;
  caption: string | null;
  album_slug: string;
  album_title: string;
  activity_date: string;
};

/** GET /albums */
export type AlbumItem = { slug: string; title: string; activity_date: string; photo_count: number; cover_url: string | null };

/** GET /albums/{slug} */
export type AlbumDetail = {
  slug: string;
  title: string;
  activity_date: string;
  news: { slug: string; title: string } | null;
  photos: { url: string; caption: string | null }[];
};

/** GET /admin/albums */
export type AdminAlbumItem = {
  id: number;
  slug: string;
  title: string;
  activity_date: string;
  news_id: number | null;
  photo_count: number;
  cover_url: string | null;
};

export type AdminAlbumPhoto = { media_id: number; url: string; caption: string | null; sort_order: number };

/** GET /admin/albums/{id} */
export type AdminAlbum = AdminAlbumItem & { news_title: string | null; updated_at: string; photos: AdminAlbumPhoto[] };

/** POST /admin/albums, PATCH /admin/albums/{id} */
export type AlbumInput = { title: string; activity_date: string; news_id: number | null };

/** GET /registration-status. Tanpa periode aktif semua field selain `open` bernilai null. */
export type RegistrationStatus = {
  open: boolean;
  period: string | null;
  opens_at: string | null;
  closes_at: string | null;
};

/** POST /registrations */
export type RegistrationInput = {
  nim: string;
  full_name: string;
  major: string;
  cohort_year: number;
  whatsapp: string;
  preferred_position: Position | null;
  experience: string;
  birth_day: number | null;
  birth_month: number | null;
  agree: boolean;
};

export type RegistrationState = "terdaftar" | "hadir_te" | "anggota";

export const REGISTRATION_STATE_LABEL: Record<RegistrationState, string> = {
  terdaftar: "Terdaftar",
  hadir_te: "Hadir TE",
  anggota: "Anggota",
};

/** GET /admin/periods */
export type Period = {
  id: number;
  name: string;
  registration_opens_at: string | null;
  registration_closes_at: string | null;
  is_active: boolean;
  registration_count: number;
  created_at: string;
};

export type PeriodInput = {
  name: string;
  registration_opens_at: string | null;
  registration_closes_at: string | null;
};

/** GET /admin/registrations (data pribadi: hanya untuk admin). */
export type AdminRegistration = {
  id: number;
  nim: string;
  full_name: string;
  major: string;
  cohort_year: number;
  whatsapp: string;
  preferred_position: Position | null;
  experience: string | null;
  birth_day: number | null;
  birth_month: number | null;
  status: RegistrationState;
  member_id: number | null;
  created_at: string;
};

export type RegistrationCounts = Record<RegistrationState, number>;

export type AdminRegistrationList = Paged<AdminRegistration> & { counts: RegistrationCounts };

/** Pengaturan situs (GET /settings). Yang belum diisi bernilai "". */
export type SiteSettings = {
  intro: string;
  vision: string;
  founded_year: string;
  address: string;
  instagram_url: string;
  tiktok_url: string;
  developer_name: string;
};

/** Halaman berisi teks berparagraf (GET /pages/tentang). */
export type SitePage = { slug: string; title: string; body: string; updated_at: string | null };

/** GET /alumni-messages: pesan dan kesan yang tampil, terbaru dulu. */
export type PublicMessage = {
  id: number;
  full_name: string;
  cohort_year: number | null;
  message: string;
  photo_url: string | null;
  created_at: string;
};

/** GET /admin/alumni-messages */
export type AdminMessage = PublicMessage & { status: ReviewStatus; reviewed_at: string | null };

export type AdminMessagePage = Paged<AdminMessage> & { counts: Record<ReviewStatus, number> };

/** GET /admin/birthdays (SA, KOMINFO). `today` dalam WIB. */
export type AdminBirthday = { id: number; full_name: string; photo_url: string | null; birth_day: number; birth_month: number; in_team: boolean };
export type AdminBirthdays = { today: string; data: AdminBirthday[]; missing: { id: number; full_name: string }[] };

/** Template = gambar latar dari Canva; foto, nama, dan tanggal ditaruh situs di posisi tetap. */
export type BirthdayTemplate = { id: number; name: string; background_id: number; background_url: string; updated_at: string };
export type BirthdayTemplateInput = { name: string; background_id: number };
/** `active_id` null = Bawaan FABBIS. */
export type BirthdaySettings = { active_id: number | null };
export type BirthdayTemplates = BirthdaySettings & { data: BirthdayTemplate[] };

/** GET /birthdays/today: nama dan foto saja. */
export type PublicBirthday = { full_name: string; photo_url: string | null };
