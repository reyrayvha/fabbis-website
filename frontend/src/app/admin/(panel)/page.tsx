import type { Metadata } from "next";
import { AdminHome } from "./admin-home";

// Isi panel baru tampil setelah cek login di browser (AdminShell), jadi tidak divalidasi sebagai navigasi instan.
export const instant = false;

export const metadata: Metadata = { title: "Beranda admin" };

export default function AdminPage() {
  return <AdminHome />;
}
