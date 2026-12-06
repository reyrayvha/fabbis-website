import type { Metadata } from "next";
import { SiteAdmin } from "./site-admin";

// Isi panel baru tampil setelah cek login di browser (AdminShell), jadi tidak divalidasi sebagai navigasi instan.
export const instant = false;

export const metadata: Metadata = { title: "Profil situs" };

export default function AdminSitusPage() {
  return <SiteAdmin />;
}
