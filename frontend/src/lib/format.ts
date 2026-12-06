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

const hariTanggalJam = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

const tanggalPendek = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });

/** Waktu singkat untuk komentar: "baru saja", "5 menit", "3 jam", "2 hari", lalu "3 Des 2026". */
export function timeAgo(iso: string, now: number = Date.now()): string {
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000);
  if (s < 60) return "baru saja";
  if (s < 3600) return `${Math.floor(s / 60)} menit`;
  if (s < 86400) return `${Math.floor(s / 3600)} jam`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} hari`;
  return tanggalPendek.format(new Date(iso));
}

/** "Sabtu, 12 Desember 2026 pukul 15.00 WIB" */
export function formatEventTime(iso: string): string {
  return `${hariTanggalJam.format(new Date(iso))} WIB`;
}

/** "Rp35.000" */
export function formatRupiah(n: number): string {
  return `Rp${n.toLocaleString("id-ID")}`;
}

/** "3 Des 2026, 19.30" */
export function formatDateTime(iso: string): string {
  return tanggalJam.format(new Date(iso));
}

/**
 * Nilai `<input type="datetime-local">` ("2027-01-10T08:00") dibaca sebagai WIB dan diubah
 * menjadi ISO 8601 berzona. Admin selalu mengisi jam WIB, di mana pun komputernya.
 */
export function wibInputToIso(value: string): string | null {
  return value ? `${value}:00+07:00` : null;
}

/** Kebalikan `wibInputToIso`: ISO dari API menjadi nilai `datetime-local` dalam WIB. */
export function isoToWibInput(iso: string | null): string {
  if (!iso) return "";
  const wib = new Date(new Date(iso).getTime() + 7 * 60 * 60 * 1000);
  return wib.toISOString().slice(0, 16);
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

/** Inisial dari dua kata pertama nama, untuk avatar tanpa foto. */
export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}
