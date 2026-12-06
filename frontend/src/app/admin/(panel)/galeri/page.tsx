import type { Metadata } from "next";
import { GalleryAdmin } from "./gallery-admin";

// Isi panel baru tampil setelah cek login di browser (AdminShell), jadi tidak divalidasi sebagai navigasi instan.
export const instant = false;

export const metadata: Metadata = { title: "Galeri" };

export default function AdminGaleriPage() {
  return <GalleryAdmin />;
}
