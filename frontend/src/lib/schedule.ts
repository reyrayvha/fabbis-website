// Tampilan jadwal latihan. Dipakai komponen server dan klien.
import type { Schedule } from "./types";

export const DAY_NAMES = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

export function dayName(dayOfWeek: number): string {
  return DAY_NAMES[dayOfWeek - 1] ?? "?";
}

/** "16.00–18.00" (titik sebagai pemisah jam, sesuai kebiasaan Indonesia). */
export function timeRange(s: Pick<Schedule, "starts_at" | "ends_at">): string {
  return `${s.starts_at.replace(":", ".")}–${s.ends_at.replace(":", ".")}`;
}

/** Hari (1 = Senin) dan menit sejak tengah malam, menurut WIB. */
function wibNow(now: Date): { day: number; minutes: number } {
  const wib = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const day = ((wib.getUTCDay() + 6) % 7) + 1;
  return { day, minutes: wib.getUTCHours() * 60 + wib.getUTCMinutes() };
}

function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/**
 * Sesi latihan berikutnya yang belum selesai, dihitung dalam WIB.
 * `today` true bila sesinya hari ini.
 */
export function nextSession(schedules: Schedule[], now = new Date()): { schedule: Schedule; today: boolean } | null {
  if (schedules.length === 0) return null;
  const { day, minutes } = wibNow(now);
  let best: { schedule: Schedule; wait: number } | null = null;
  for (const s of schedules) {
    let daysAhead = (s.day_of_week - day + 7) % 7;
    if (daysAhead === 0 && minutesOf(s.ends_at) <= minutes) daysAhead = 7;
    const wait = daysAhead * 24 * 60 + minutesOf(s.starts_at) - minutes;
    if (!best || wait < best.wait) best = { schedule: s, wait };
  }
  return best && { schedule: best.schedule, today: (best.schedule.day_of_week - day + 7) % 7 === 0 && best.wait < 24 * 60 };
}
