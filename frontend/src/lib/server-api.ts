// Ambil data dari backend di sisi server (komponen server Next.js).
// Langsung ke alamat backend (API_URL), tidak lewat proxy /api, dan selalu data terbaru.

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8080";

/** Data dari `GET /api{path}`, atau `null` bila 404. Gangguan lain dilempar sebagai error. */
export async function serverGet<T>(path: string): Promise<T | null> {
  const res = await fetch(`${API_URL}/api${path}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /api${path} gagal: ${res.status}`);
  return (await res.json()) as T;
}
