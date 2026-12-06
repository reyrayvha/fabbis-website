// Klien API untuk browser. Semua permintaan ke "/api/..." di domain yang sama;
// saat pengembangan Next.js meneruskannya ke backend (next.config.ts).

import type {
  AdminBirthdays,
  BirthdaySettings,
  BirthdayTemplate,
  BirthdayTemplateInput,
  BirthdayTemplates,
  AdminAlbum,
  AdminAlbumItem,
  AdminAlbumPhoto,
  AlbumInput,
  AdminBoard,
  AdminBoardItem,
  AdminUnit,
  UnitInput,
  AdminAthlete,
  AdminAthleteList,
  AthleteInput,
  AchievementInput,
  AdminAchievement,
  AdminAlumniPage,
  AdminCommentPage,
  AdminMessage,
  AdminMessagePage,
  AdminRefereePage,
  AdminFunGame,
  FunGameInput,
  FunGameJoinInput,
  FunGameJoined,
  FunGameParticipant,
  AdminRefereeRequest,
  RefereeAccepted,
  RefereeFee,
  RefereeRequestInput,
  AdminComment,
  Alumnus,
  CommentInput,
  ReviewStatus,
  AlumnusInput,
  AlumniJoinInput,
  Member,
  MemberInput,
  MemberStatus,
  AdminNews,
  AdminNewsItem,
  AdminRegistration,
  AdminRegistrationList,
  AdminSchedule,
  ScheduleInput,
  NewsInput,
  Paged,
  Period,
  PeriodInput,
  PublishStatus,
  RegistrationInput,
  RegistrationState,
  SitePage,
  SiteSettings,
} from "./types";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  // Isi JSON diberi header JSON; FormData (unggah file) dibiarkan supaya browser mengisi batasnya.
  const headers = typeof init?.body === "string" ? { "Content-Type": "application/json", ...init.headers } : init?.headers;
  let res: Response;
  try {
    res = await fetch(`/api${path}`, { ...init, headers, credentials: "same-origin" });
  } catch {
    throw new ApiError(0, "network", "Tidak bisa menghubungi server. Periksa koneksi lalu coba lagi.");
  }

  if (res.status === 204) return undefined as T;

  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const err = body?.error;
    if (err?.code) throw new ApiError(res.status, err.code, err.message);
    // Balasan bukan dari backend, misalnya backend mati di belakang proxy.
    throw new ApiError(res.status, "server", "Server sedang bermasalah. Coba lagi sebentar lagi.");
  }
  return body as T;
}

/** Unduh file dari endpoint admin. Error JSON dari backend dilempar sebagai ApiError. */
export async function download(path: string, fallbackName: string): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, { credentials: "same-origin" });
  } catch {
    throw new ApiError(0, "network", "Tidak bisa menghubungi server. Periksa koneksi lalu coba lagi.");
  }
  if (!res.ok) {
    const err = (await res.json().catch(() => null))?.error;
    if (err?.code) throw new ApiError(res.status, err.code, err.message);
    throw new ApiError(res.status, "server", "Server sedang bermasalah. Coba lagi sebentar lagi.");
  }
  const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? fallbackName;
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export type AdminRole = "super_admin" | "kominfo" | "pao" | "komper" | "manajerial" | "pembinaan";

export type Admin = { full_name: string; email: string; role: AdminRole };

/** Akun di panel `/admin/akun` (hanya super admin). */
export type AdminUser = Admin & { id: number; is_active: boolean };
export type AdminUserInput = { full_name: string; email: string; role: AdminRole; password: string };

export const ROLE_LABEL: Record<AdminRole, string> = {
  super_admin: "Super admin",
  kominfo: "KOMINFO",
  pao: "PAO",
  komper: "KOMPER",
  manajerial: "Manajerial",
  pembinaan: "Pembinaan",
};

/** Super admin dan KOMINFO boleh semua; role lain hanya yang disebut (docs/API.md). */
export function canAccess(role: AdminRole, extra: AdminRole[] = []): boolean {
  return role === "super_admin" || role === "kominfo" || extra.includes(role);
}

export const UPLOAD_ROLES: AdminRole[] = ["pao", "manajerial"];
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
/** Jenis foto yang diterima `POST /admin/media`. */
export const IMAGE_TYPES = "image/jpeg,image/png,image/webp";

export const auth = {
  me: () => api<Admin>("/admin/auth/me"),
  login: (email: string, password: string) =>
    api<Admin>("/admin/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  logout: () => api<void>("/admin/auth/logout", { method: "POST" }),
  changePassword: (currentPassword: string, newPassword: string) =>
    api<void>("/admin/auth/password", {
      method: "PATCH",
      body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
    }),
};

/** Minimal panjang password, sama dengan backend. */
export const MIN_PASSWORD = 10;

export const adminUsers = {
  list: () => api<{ data: AdminUser[] }>("/admin/users").then((r) => r.data),
  create: (input: AdminUserInput) => api<AdminUser>("/admin/users", { method: "POST", body: JSON.stringify(input) }),
  update: (id: number, input: Partial<AdminUserInput> & { is_active?: boolean }) =>
    api<AdminUser>(`/admin/users/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
  deactivate: (id: number) => api<void>(`/admin/users/${id}`, { method: "DELETE" }),
};

export const adminNews = {
  list: (status: PublishStatus | null, page: number) => {
    const q = new URLSearchParams({ page: String(page), per_page: "20" });
    if (status) q.set("status", status);
    return api<Paged<AdminNewsItem>>(`/admin/news?${q}`);
  },
  get: (id: number) => api<AdminNews>(`/admin/news/${id}`),
  create: (input: NewsInput) => api<AdminNews>("/admin/news", { method: "POST", body: JSON.stringify(input) }),
  update: (id: number, input: Partial<NewsInput>) =>
    api<AdminNews>(`/admin/news/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
  remove: (id: number) => api<void>(`/admin/news/${id}`, { method: "DELETE" }),
};

/** Role tambahan yang boleh mengelola periode dan pendaftaran. */
export const REGISTRATION_ROLES: AdminRole[] = ["pao"];

export function register(input: RegistrationInput) {
  return api<{ status: RegistrationState; period: string }>("/registrations", { method: "POST", body: JSON.stringify(input) });
}

export const adminPeriods = {
  list: () => api<Period[]>("/admin/periods"),
  create: (input: PeriodInput) => api<Period>("/admin/periods", { method: "POST", body: JSON.stringify(input) }),
  update: (id: number, input: Partial<PeriodInput> & { is_active?: boolean }) =>
    api<Period>(`/admin/periods/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
};

export const adminRegistrations = {
  list: (periodId: number, status: RegistrationState | null, q: string, page: number) => {
    const p = new URLSearchParams({ period_id: String(periodId), page: String(page), per_page: "25" });
    if (status) p.set("status", status);
    if (q.trim()) p.set("q", q.trim());
    return api<AdminRegistrationList>(`/admin/registrations?${p}`);
  },
  setAttendance: (id: number, status: "terdaftar" | "hadir_te") =>
    api<AdminRegistration>(`/admin/registrations/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }),
  accept: (id: number) => api<AdminRegistration>(`/admin/registrations/${id}/accept`, { method: "POST" }),
  remove: (id: number) => api<void>(`/admin/registrations/${id}`, { method: "DELETE" }),
  /** Unduh pendaftar sesuai saringan sebagai file Excel. */
  exportXlsx: (periodId: number, status: RegistrationState | null, q: string) => {
    const p = new URLSearchParams({ period_id: String(periodId) });
    if (status) p.set("status", status);
    if (q.trim()) p.set("q", q.trim());
    return download(`/admin/registrations/export?${p}`, "pendaftar.xlsx");
  },
};

export const adminSchedules = {
  list: () => api<AdminSchedule[]>("/admin/schedules"),
  create: (input: ScheduleInput) => api<AdminSchedule>("/admin/schedules", { method: "POST", body: JSON.stringify(input) }),
  update: (id: number, input: Partial<ScheduleInput>) =>
    api<AdminSchedule>(`/admin/schedules/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
  remove: (id: number) => api<void>(`/admin/schedules/${id}`, { method: "DELETE" }),
};

/** Role tambahan yang boleh membaca anggota; yang boleh mengubah hanya PAO. */
export const MEMBER_READ_ROLES: AdminRole[] = ["pao", "manajerial"];
export const MEMBER_WRITE_ROLES: AdminRole[] = ["pao"];
/** Role tambahan yang boleh mengisi posisi dan nomor punggung (bagian Main basket di formulir Anggota). */
export const ATHLETE_ROLES: AdminRole[] = ["manajerial"];

/** Ulang tahun anggota: SA dan KOMINFO saja. */
export const adminBirthdays = {
  list: () => api<AdminBirthdays>("/admin/birthdays"),
  templates: () => api<BirthdayTemplates>("/admin/birthday-templates"),
  createTemplate: (input: BirthdayTemplateInput) => api<BirthdayTemplate>("/admin/birthday-templates", { method: "POST", body: JSON.stringify(input) }),
  updateTemplate: (id: number, input: BirthdayTemplateInput) => api<BirthdayTemplate>(`/admin/birthday-templates/${id}`, { method: "PUT", body: JSON.stringify(input) }),
  removeTemplate: (id: number) => api<void>(`/admin/birthday-templates/${id}`, { method: "DELETE" }),
  saveSettings: (input: BirthdaySettings) => api<BirthdaySettings>("/admin/birthday-settings", { method: "PUT", body: JSON.stringify(input) }),
};

export const adminMembers = {
  list: (q: string, status: MemberStatus | null, page: number, perPage = 25) => {
    const p = new URLSearchParams({ page: String(page), per_page: String(perPage) });
    if (status) p.set("status", status);
    if (q.trim()) p.set("q", q.trim());
    return api<Paged<Member>>(`/admin/members?${p}`);
  },
  create: (input: MemberInput) => api<Member>("/admin/members", { method: "POST", body: JSON.stringify(input) }),
  update: (id: number, input: Partial<MemberInput>) =>
    api<Member>(`/admin/members/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
  remove: (id: number) => api<void>(`/admin/members/${id}`, { method: "DELETE" }),
  /** "Jadikan alumni": data anggota disalin ke alumni dan statusnya berubah. */
  toAlumni: (id: number, input: { cohort_year: number | null; graduation_year: number | null }) =>
    api<Alumnus>(`/admin/members/${id}/alumni`, { method: "POST", body: JSON.stringify(input) }),
};

/** Prestasi dikelola SA, KOMINFO, Manajerial. */
export const ACHIEVEMENT_ROLES: AdminRole[] = ["manajerial"];

export const adminAchievements = {
  list: (page: number) => api<Paged<AdminAchievement>>(`/admin/achievements?page=${page}&per_page=20`),
  create: (input: AchievementInput) => api<AdminAchievement>("/admin/achievements", { method: "POST", body: JSON.stringify(input) }),
  update: (id: number, input: Partial<AchievementInput>) =>
    api<AdminAchievement>(`/admin/achievements/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
  remove: (id: number) => api<void>(`/admin/achievements/${id}`, { method: "DELETE" }),
};

/** Kirim komentar berita dari situs publik. Tampil setelah disetujui admin. */
export function sendComment(slug: string, input: CommentInput) {
  return api<{ status: ReviewStatus }>(`/news/${encodeURIComponent(slug)}/comments`, { method: "POST", body: JSON.stringify(input) });
}

/** Komentar dimoderasi semua admin. */
export const adminComments = {
  list: (status: ReviewStatus | null, page: number, perPage = 25) => {
    const p = new URLSearchParams({ page: String(page), per_page: String(perPage) });
    if (status) p.set("status", status);
    return api<AdminCommentPage>(`/admin/comments?${p}`);
  },
  setStatus: (id: number, status: ReviewStatus) =>
    api<AdminComment>(`/admin/comments/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }),
  remove: (id: number) => api<void>(`/admin/comments/${id}`, { method: "DELETE" }),
};

/** Ajukan permintaan wasit dari situs publik. */
export function sendRefereeRequest(input: RefereeRequestInput) {
  return api<RefereeAccepted>("/referee-requests", { method: "POST", body: JSON.stringify(input) });
}

/** Permintaan wasit dan tarifnya dikelola SA, KOMINFO, Pembinaan. */
export const REFEREE_ROLES: AdminRole[] = ["pembinaan"];

export const adminReferees = {
  list: (status: ReviewStatus | null, page: number, perPage = 20) => {
    const p = new URLSearchParams({ page: String(page), per_page: String(perPage) });
    if (status) p.set("status", status);
    return api<AdminRefereePage>(`/admin/referee-requests?${p}`);
  },
  setStatus: (id: number, status: ReviewStatus) =>
    api<AdminRefereeRequest>(`/admin/referee-requests/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }),
  remove: (id: number) => api<void>(`/admin/referee-requests/${id}`, { method: "DELETE" }),
  fee: () => api<RefereeFee>("/admin/referee-fee"),
  saveFee: (fee: number) => api<RefereeFee>("/admin/referee-fee", { method: "PUT", body: JSON.stringify({ fee_per_referee: fee }) }),
};

/** Daftar fun game dari situs publik. */
export function joinFunGame(id: number, input: FunGameJoinInput) {
  return api<FunGameJoined>(`/fun-games/${id}/participants`, { method: "POST", body: JSON.stringify(input) });
}

/** Fun game dikelola SA, KOMINFO, Pembinaan. */
export const FUN_GAME_ROLES: AdminRole[] = ["pembinaan"];

export const adminFunGames = {
  list: (page: number) => api<Paged<AdminFunGame>>(`/admin/fun-games?page=${page}&per_page=20`),
  create: (input: FunGameInput) => api<AdminFunGame>("/admin/fun-games", { method: "POST", body: JSON.stringify(input) }),
  update: (id: number, input: Partial<FunGameInput>) =>
    api<AdminFunGame>(`/admin/fun-games/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
  remove: (id: number) => api<void>(`/admin/fun-games/${id}`, { method: "DELETE" }),
  participants: (id: number) => api<{ data: FunGameParticipant[] }>(`/admin/fun-games/${id}/participants`),
  removeParticipant: (id: number, participantId: number) =>
    api<void>(`/admin/fun-games/${id}/participants/${participantId}`, { method: "DELETE" }),
  link: () => api<{ group_url: string }>("/admin/fun-game-link"),
  saveLink: (url: string) => api<{ group_url: string }>("/admin/fun-game-link", { method: "PUT", body: JSON.stringify({ group_url: url }) }),
};

/** Alumni dikelola pengelola anggota: SA, KOMINFO, PAO. */
export const ALUMNI_ROLES: AdminRole[] = ["pao"];

export const adminAlumni = {
  list: (q: string, page: number, status: "disetujui" | "menunggu" = "disetujui", perPage = 25) => {
    const p = new URLSearchParams({ page: String(page), per_page: String(perPage), status });
    if (q.trim()) p.set("q", q.trim());
    return api<AdminAlumniPage>(`/admin/alumni?${p}`);
  },
  approve: (id: number) => api<Alumnus>(`/admin/alumni/${id}`, { method: "PATCH", body: JSON.stringify({ status: "disetujui" }) }),
  merge: (id: number, intoId: number) => api<Alumnus>(`/admin/alumni/${id}/merge`, { method: "POST", body: JSON.stringify({ into_id: intoId }) }),
  exportFile: () => download("/admin/alumni/export", "alumni-fabbis.xlsx"),
  create: (input: AlumnusInput) => api<Alumnus>("/admin/alumni", { method: "POST", body: JSON.stringify(input) }),
  update: (id: number, input: Partial<AlumnusInput>) =>
    api<Alumnus>(`/admin/alumni/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
  remove: (id: number) => api<void>(`/admin/alumni/${id}`, { method: "DELETE" }),
};

export const adminAthletes = {
  list: (periodId: number | null) => api<AdminAthleteList>(periodId ? `/admin/athletes?period_id=${periodId}` : "/admin/athletes"),
  assign: (periodId: number, memberId: number, input: AthleteInput) =>
    api<AdminAthlete>(`/admin/athletes/${periodId}/${memberId}`, { method: "PUT", body: JSON.stringify(input) }),
  remove: (periodId: number, memberId: number) => api<void>(`/admin/athletes/${periodId}/${memberId}`, { method: "DELETE" }),
};

export const adminOrganization = {
  units: () => api<AdminUnit[]>("/admin/units"),
  updateUnit: (id: number, input: Partial<UnitInput>) =>
    api<Omit<AdminUnit, "positions">>(`/admin/units/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
  board: () => api<AdminBoard>("/admin/board"),
  assign: (periodId: number, positionId: number, memberId: number) =>
    api<AdminBoardItem>(`/admin/board/${periodId}`, { method: "POST", body: JSON.stringify({ position_id: positionId, member_id: memberId }) }),
  changePosition: (periodId: number, positionId: number, memberId: number, newPositionId: number) =>
    api<AdminBoardItem>(`/admin/board/${periodId}/${positionId}/${memberId}`, { method: "PATCH", body: JSON.stringify({ position_id: newPositionId }) }),
  unassign: (periodId: number, positionId: number, memberId: number) =>
    api<void>(`/admin/board/${periodId}/${positionId}/${memberId}`, { method: "DELETE" }),
};

export const adminSite = {
  settings: () => api<SiteSettings>("/admin/settings"),
  saveSettings: (input: SiteSettings) => api<SiteSettings>("/admin/settings", { method: "PUT", body: JSON.stringify(input) }),
  about: () => api<SitePage>("/admin/pages/tentang"),
  saveAbout: (title: string, body: string) =>
    api<SitePage>("/admin/pages/tentang", { method: "PUT", body: JSON.stringify({ title, body }) }),
};

/** Galeri: SA dan KOMINFO saja. */
export const adminAlbums = {
  list: (page: number) => api<Paged<AdminAlbumItem>>(`/admin/albums?page=${page}&per_page=24`),
  /** Semua album (semua halaman), terbaru dulu: untuk pilihan album tujuan. */
  all: async () => {
    const out: AdminAlbumItem[] = [];
    for (let page = 1; ; page++) {
      const res = await adminAlbums.list(page);
      out.push(...res.data);
      if (res.data.length === 0 || out.length >= res.total) return out;
    }
  },
  get: (id: number) => api<AdminAlbum>(`/admin/albums/${id}`),
  create: (input: AlbumInput) => api<AdminAlbum>("/admin/albums", { method: "POST", body: JSON.stringify(input) }),
  update: (id: number, input: Partial<AlbumInput>) =>
    api<AdminAlbum>(`/admin/albums/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
  remove: (id: number) => api<void>(`/admin/albums/${id}`, { method: "DELETE" }),
  addPhoto: (id: number, mediaId: number) =>
    api<AdminAlbumPhoto>(`/admin/albums/${id}/photos`, { method: "POST", body: JSON.stringify({ media_id: mediaId }) }),
  setCaption: (id: number, mediaId: number, caption: string | null) =>
    api<AdminAlbumPhoto>(`/admin/albums/${id}/photos/${mediaId}`, { method: "PATCH", body: JSON.stringify({ caption }) }),
  removePhoto: (id: number, mediaId: number) => api<void>(`/admin/albums/${id}/photos/${mediaId}`, { method: "DELETE" }),
  setOrder: (id: number, mediaIds: number[]) =>
    api<AdminAlbum>(`/admin/albums/${id}/photo-order`, { method: "PUT", body: JSON.stringify({ media_ids: mediaIds }) }),
  movePhoto: (id: number, mediaId: number, toAlbumId: number) =>
    api<void>(`/admin/albums/${id}/photos/${mediaId}/move`, { method: "POST", body: JSON.stringify({ to_album_id: toAlbumId }) }),
};

export type UploadedMedia ={ id: number; url: string; mime_type: string; size_bytes: number };

export function uploadMedia(file: File): Promise<UploadedMedia> {
  const form = new FormData();
  form.append("file", file);
  return api<UploadedMedia>("/admin/media", { method: "POST", body: form });
}

/** Formulir jaringan alumni dari situs publik. Tampil setelah diterima pengurus. */
export function joinAlumni(input: AlumniJoinInput) {
  return api<{ status: ReviewStatus }>("/alumni", { method: "POST", body: JSON.stringify(input) });
}

/** Kirim pesan dan kesan dari situs publik (multipart: full_name, cohort_year, message, website, photo). Langsung tampil. */
export function sendMessage(form: FormData) {
  return api<{ status: ReviewStatus }>("/alumni-messages", { method: "POST", body: form });
}

/** Pesan dan kesan dikelola pengelola alumni: SA, KOMINFO, PAO. */
export const adminMessages = {
  list: (status: ReviewStatus | null, page: number, perPage = 25) => {
    const p = new URLSearchParams({ page: String(page), per_page: String(perPage) });
    if (status) p.set("status", status);
    return api<AdminMessagePage>(`/admin/alumni-messages?${p}`);
  },
  setStatus: (id: number, status: ReviewStatus) =>
    api<AdminMessage>(`/admin/alumni-messages/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }),
  remove: (id: number) => api<void>(`/admin/alumni-messages/${id}`, { method: "DELETE" }),
};
