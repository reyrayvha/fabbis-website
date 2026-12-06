// Status pendaftaran untuk komponen server. `cache` membuat beberapa komponen di satu halaman
// berbagi satu permintaan ke backend.
import { connection } from "next/server";
import { cache } from "react";
import { formatDate, formatDateTime } from "./format";
import { serverGet } from "./server-api";
import type { RegistrationStatus } from "./types";

const fetchRegistrationStatus = cache(async (): Promise<RegistrationStatus> => {
  const status = await serverGet<RegistrationStatus>("/registration-status");
  return status ?? { open: false, period: null, opens_at: null, closes_at: null };
});

/**
 * Status pendaftaran untuk satu kunjungan. connection() menandai pemanggilnya dihitung per kunjungan, supaya
 * describeRegistration boleh memakai waktu sekarang. Tanpa ini, komponen kedua yang memakai hasil cache tidak
 * menunggu data apa pun, dan Next menolak new Date() saat prerender.
 */
export async function getRegistrationStatus(): Promise<RegistrationStatus> {
  await connection();
  return fetchRegistrationStatus();
}

export type RegistrationPhase = "buka" | "segera" | "selesai" | "belum-ada";

/** Keadaan pendaftaran dilihat dari pengunjung, dengan kalimat singkat yang siap tampil. */
export function describeRegistration(s: RegistrationStatus, now = new Date()): { phase: RegistrationPhase; text: string } {
  if (s.open && s.closes_at) {
    return { phase: "buka", text: `Dibuka sampai ${formatDateTime(s.closes_at)} WIB` };
  }
  if (s.opens_at && s.closes_at) {
    if (now < new Date(s.opens_at)) return { phase: "segera", text: `Dibuka ${formatDateTime(s.opens_at)} WIB` };
    return { phase: "selesai", text: `Ditutup ${formatDate(s.closes_at)}` };
  }
  return { phase: "belum-ada", text: "Jadwal pendaftaran segera diumumkan" };
}
