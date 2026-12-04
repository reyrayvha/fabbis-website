// Unit dan pengurus untuk komponen server (GET /organization). `cache` membuat beberapa komponen
// di satu halaman berbagi satu permintaan ke backend.
import { cache } from "react";
import { serverGet } from "./server-api";
import type { BoardPerson, Organization, UnitPage } from "./types";

/**
 * Kode unit tetap (dari migrasi 0002) dan tidak bisa diubah lewat admin, jadi aman dipakai untuk
 * membuat halaman bidang lebih dulu dan judul tab tanpa menunggu backend.
 */
export const UNIT_CODES: Record<string, string> = {
  "ex-officio": "Ex-officio",
  pao: "PAO",
  komper: "KOMPER",
  kominfo: "KOMINFO",
  manajerial: "Manajerial",
  stikmas: "STIKMAS",
  mikatif: "MIKATIF",
  pembinaan: "Pembinaan",
};

export const EX_OFFICIO = "ex-officio";

const getOrganization = cache(async (): Promise<Organization> => {
  return (await serverGet<Organization>("/organization")) ?? { period: null, units: [] };
});

/** Semua unit, atau null bila backend sedang tidak bisa dihubungi. */
export async function loadOrganization(): Promise<Organization | null> {
  try {
    return await getOrganization();
  } catch {
    return null;
  }
}

/** Satu unit; `undefined` bila kodenya tidak ada, null bila backend sedang tidak bisa dihubungi. */
export async function loadUnit(code: string): Promise<UnitPage | null | undefined> {
  try {
    return (await serverGet<UnitPage>(`/organization/${encodeURIComponent(code)}`)) ?? undefined;
  } catch {
    return null;
  }
}

/** Jabatan "Anggota" tampil sebagai anggota bidang; jabatan lain sebagai pimpinan. */
export function isLead(person: BoardPerson): boolean {
  return person.position.trim().toLowerCase() !== "anggota";
}

/** Teks pendek di ledakan kartu: kata pertama jabatan, misalnya "Ketua" atau "Kepala". */
export function badgeOf(position: string): string {
  return position.split(" ")[0];
}
