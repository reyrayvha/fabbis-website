import type { Metadata } from "next";
import { NewsAdminList } from "./news-admin-list";

// Isi panel baru tampil setelah cek login di browser (AdminShell), jadi tidak divalidasi sebagai navigasi instan.
export const instant = false;

export const metadata: Metadata = { title: "Berita" };

export default function AdminBeritaPage() {
  return <NewsAdminList />;
}
