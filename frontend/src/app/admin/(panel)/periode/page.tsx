import type { Metadata } from "next";
import { PeriodAdmin } from "./period-admin";

// Isi panel baru tampil setelah cek login di browser (AdminShell), jadi tidak divalidasi sebagai navigasi instan.
export const instant = false;

export const metadata: Metadata = { title: "Periode" };

export default function AdminPeriodePage() {
  return <PeriodAdmin />;
}
