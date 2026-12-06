import type { Metadata } from "next";
import { ScheduleAdmin } from "./schedule-admin";

// Isi panel baru tampil setelah cek login di browser (AdminShell), jadi tidak divalidasi sebagai navigasi instan.
export const instant = false;

export const metadata: Metadata = { title: "Jadwal latihan" };

export default function AdminJadwalPage() {
  return <ScheduleAdmin />;
}
