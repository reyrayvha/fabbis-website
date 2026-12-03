// Pengaturan situs dan halaman Tentang untuk komponen server. `cache` membuat header, Beranda,
// dan footer di satu halaman berbagi satu permintaan ke backend.
import { cache } from "react";
import { serverGet } from "./server-api";
import type { SitePage, SiteSettings } from "./types";

export const EMPTY_SETTINGS: SiteSettings = {
  intro: "",
  vision: "",
  founded_year: "",
  address: "",
  instagram_url: "",
  tiktok_url: "",
  developer_name: "",
};

/** Kenalan bawaan selama pengurus belum mengisi `intro`. */
export const DEFAULT_INTRO = "UKM bola basket UIN Sunan Gunung Djati Bandung. Terbuka untuk semua jurusan dan angkatan, pemula juga.";

const getSettings = cache(async () => (await serverGet<SiteSettings>("/settings")) ?? EMPTY_SETTINGS);

/** Pengaturan situs. Bila backend sedang tidak bisa dihubungi, semua kosong (teks bawaan yang tampil). */
export async function loadSettings(): Promise<SiteSettings> {
  try {
    return await getSettings();
  } catch {
    return EMPTY_SETTINGS;
  }
}

const getAbout = cache(() => serverGet<SitePage>("/pages/tentang"));

/** Halaman Tentang, atau null bila backend sedang tidak bisa dihubungi. */
export async function loadAbout(): Promise<SitePage | null> {
  try {
    return await getAbout();
  } catch {
    return null;
  }
}
