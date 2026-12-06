// Yang berulang tahun hari ini (WIB) di Tim, untuk pita ucapan di Beranda (komponen server).
import { connection } from "next/server";
import { serverGet } from "./server-api";
import type { PublicBirthday } from "./types";

/** Kosong bila tidak ada, atau bila backend sedang tidak bisa dihubungi (pita tidak tampil). */
export async function loadBirthdaysToday(): Promise<PublicBirthday[]> {
  // Bergantung pada tanggal hari ini: selalu diambil per kunjungan, tidak di-prerender.
  await connection();
  try {
    return (await serverGet<{ data: PublicBirthday[] }>("/birthdays/today"))?.data ?? [];
  } catch {
    return [];
  }
}
