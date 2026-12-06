import type { Metadata } from "next";
import { RefereeAdmin } from "./referee-admin";

// Isi panel baru tampil setelah cek login di browser (AdminShell), jadi tidak divalidasi sebagai navigasi instan.
export const instant = false;

export const metadata: Metadata = { title: "Permintaan wasit" };

export default function AdminWasitPage() {
  return <RefereeAdmin />;
}
