// Klien API untuk browser. Semua permintaan ke "/api/..." di domain yang sama;
// saat pengembangan Next.js meneruskannya ke backend (next.config.ts).

import type { AdminNews, AdminNewsItem, NewsInput, Paged, PublishStatus } from "./types";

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

export type AdminRole = "super_admin" | "kominfo" | "pao" | "komper" | "manajerial" | "pembinaan";

export type Admin = { full_name: string; email: string; role: AdminRole };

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

export const auth = {
  me: () => api<Admin>("/admin/auth/me"),
  login: (email: string, password: string) =>
    api<Admin>("/admin/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  logout: () => api<void>("/admin/auth/logout", { method: "POST" }),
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

export type UploadedMedia = { id: number; url: string; mime_type: string; size_bytes: number };

export function uploadMedia(file: File): Promise<UploadedMedia> {
  const form = new FormData();
  form.append("file", file);
  return api<UploadedMedia>("/admin/media", { method: "POST", body: form });
}
