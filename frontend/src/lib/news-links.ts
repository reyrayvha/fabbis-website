// Dipakai komponen server dan klien, jadi sengaja tidak di file "use client":
// nilai dari file "use client" hanya bisa dipakai sebagai komponen oleh komponen server.
import type { NewsType } from "./types";

export const NEWS_FILTERS: NewsType[] = ["lomba", "sparring", "umum"];

/** Alamat daftar berita dengan filter jenis dan nomor halaman (`/berita?jenis=lomba&halaman=2`). */
export function newsHref(type: NewsType | null, page = 1): string {
  const q = new URLSearchParams();
  if (type) q.set("jenis", type);
  if (page > 1) q.set("halaman", String(page));
  const s = q.toString();
  return s ? `/berita?${s}` : "/berita";
}
