import type { Metadata } from "next";
import { NotFoundContent } from "@/components/not-found-content";

export const metadata: Metadata = { title: "Halaman tidak ditemukan", robots: { index: false } };

/** Halaman 404 untuk alamat yang tidak ada, di luar situs publik (tanpa header dan footer). */
export default function NotFound() {
  return (
    <main id="isi" className="grid flex-1">
      <NotFoundContent />
    </main>
  );
}
