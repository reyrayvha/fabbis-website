// Ulang tahun anggota: hanya tanggal dan bulan (docs/API.md, "Ulang tahun").

export const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

/** Hari terakhir tiap bulan; Februari 29 supaya yang lahir 29 Februari bisa dicatat. */
export function lastDay(month: number): number {
  return month === 2 ? 29 : [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/** Aturan yang sama dengan server: kosong berdua, atau tanggal yang ada. */
export function checkBirthday(day: number | null, month: number | null): string | null {
  if (day === null && month === null) return null;
  if (day === null || month === null) return "Isi tanggal dan bulannya, atau kosongkan keduanya.";
  if (day > lastDay(month)) return `${MONTHS[month - 1]} hanya sampai tanggal ${lastDay(month)}.`;
  return null;
}

export function formatBirthday(day: number, month: number): string {
  return `${day} ${MONTHS[month - 1]}`;
}

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/**
 * Berapa hari lagi ulang tahun berikutnya dari `today` (`YYYY-MM-DD`, WIB). 0 = hari ini.
 * Yang lahir 29 Februari dirayakan 28 Februari di tahun bukan kabisat.
 */
export function daysUntil(day: number, month: number, today: string): number {
  const [y, m, d] = today.split("-").map(Number);
  const start = Date.UTC(y, m - 1, d);
  for (const year of [y, y + 1]) {
    const dd = month === 2 && day === 29 && !isLeap(year) ? 28 : day;
    const at = Date.UTC(year, month - 1, dd);
    if (at >= start) return Math.round((at - start) / 86_400_000);
  }
  return 365;
}

/** Teks ucapan. `{nama}` = nama depan, `{nama_lengkap}` = nama lengkap. */
const GREETING =
  "Selamat ulang tahun, {nama}! 🎉🏀\n\nSemoga sehat selalu, makin jago di lapangan, dan semua yang kamu impikan tercapai. Terima kasih sudah jadi bagian dari FABBIS.\n\nSalam hangat dari keluarga FABBIS, Family of Basketball UIN Sunan Gunung Djati Bandung.\n\n#FABBIS #FamilyOfBasketball";

/** Teks ucapan siap tempel ke Instagram atau WhatsApp. */
export function greeting(name: string): string {
  const full = name.trim().replace(/\s+/g, " ");
  const first = full.split(" ")[0];
  return GREETING.replaceAll("{nama_lengkap}", full).replaceAll("{nama}", first);
}
