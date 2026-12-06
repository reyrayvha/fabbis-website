import type { Metadata } from "next";
import { NewNews } from "./new-news";

// Isi panel baru tampil setelah cek login di browser (AdminShell), jadi tidak divalidasi sebagai navigasi instan.
export const instant = false;

export const metadata: Metadata = { title: "Tulis berita" };

export default function BeritaBaruPage() {
  return <NewNews />;
}
