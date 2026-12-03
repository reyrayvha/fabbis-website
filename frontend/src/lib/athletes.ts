// Atlet periode aktif untuk komponen server. `cache` membuat judul dan daftar di satu halaman
// berbagi satu permintaan ke backend.
import { cache } from "react";
import { serverGet } from "./server-api";
import type { AthleteList } from "./types";

const getAthletes = cache(async (): Promise<AthleteList> => {
  return (await serverGet<AthleteList>("/athletes")) ?? { period: null, data: [] };
});

/** Atlet periode aktif, atau null bila backend sedang tidak bisa dihubungi. */
export async function loadAthletes(): Promise<AthleteList | null> {
  try {
    return await getAthletes();
  } catch {
    return null;
  }
}
