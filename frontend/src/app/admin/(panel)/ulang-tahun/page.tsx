import type { Metadata } from "next";
import { BirthdayAdmin } from "./birthday-admin";

// Isi panel baru tampil setelah cek login di browser (AdminShell), jadi tidak divalidasi sebagai navigasi instan.
export const instant = false;

export const metadata: Metadata = { title: "Ulang tahun" };

export default function AdminUlangTahunPage() {
  return <BirthdayAdmin />;
}
