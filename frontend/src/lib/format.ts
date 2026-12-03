// Format tampilan bersama. Waktu dari API berupa ISO 8601 (UTC); tampil sebagai WIB.

const tanggal = new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" });
const tanggalJam = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});

/** "3 Desember 2026" */
export function formatDate(iso: string): string {
  return tanggal.format(new Date(iso));
}

/** "3 Des 2026, 19.30" */
export function formatDateTime(iso: string): string {
  return tanggalJam.format(new Date(iso));
}

/** Isi berita: paragraf dipisah baris kosong. Baris tunggal tetap di dalam paragraf yang sama. */
export function paragraphs(body: string): string[] {
  return body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** Ringkasan untuk deskripsi halaman (mesin pencari, pratinjau tautan). */
export function excerpt(body: string, max = 160): string {
  const text = body.replace(/\s+/g, " ").trim();
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}
