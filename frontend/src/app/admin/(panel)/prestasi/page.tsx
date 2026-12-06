import type { Metadata } from "next";
import { AchievementAdmin } from "./achievement-admin";

// Isi panel baru tampil setelah cek login di browser (AdminShell), jadi tidak divalidasi sebagai navigasi instan.
export const instant = false;

export const metadata: Metadata = { title: "Prestasi" };

export default function AdminPrestasiPage() {
  return <AchievementAdmin />;
}
