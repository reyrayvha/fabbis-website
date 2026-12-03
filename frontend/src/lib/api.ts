// Klien API kecil. Semua permintaan ke "/api/..." di domain yang sama;
// saat pengembangan Next.js meneruskannya ke backend (next.config.ts).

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
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      ...init,
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", ...init?.headers },
    });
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

export const auth = {
  me: () => api<Admin>("/admin/auth/me"),
  login: (email: string, password: string) =>
    api<Admin>("/admin/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  logout: () => api<void>("/admin/auth/logout", { method: "POST" }),
};
