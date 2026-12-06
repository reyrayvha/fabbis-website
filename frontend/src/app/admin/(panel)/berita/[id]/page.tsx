import type { Metadata } from "next";
import { Suspense } from "react";
import { EditNews } from "./edit-news";

// Isi panel baru tampil setelah cek login di browser (AdminShell), jadi tidak divalidasi sebagai navigasi instan.
export const instant = false;

export const metadata: Metadata = { title: "Ubah berita" };

// Data diambil di browser (butuh cookie login), jadi halaman ini hanya kerangka.
export default function UbahBeritaPage() {
  return (
    <Suspense fallback={<p className="text-abu">Memuat berita…</p>}>
      <EditNews />
    </Suspense>
  );
}
