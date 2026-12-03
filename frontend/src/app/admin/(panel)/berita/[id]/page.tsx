import type { Metadata } from "next";
import { Suspense } from "react";
import { EditNews } from "./edit-news";

export const metadata: Metadata = { title: "Ubah berita" };

// Data diambil di browser (butuh cookie login), jadi halaman ini hanya kerangka.
export default function UbahBeritaPage() {
  return (
    <Suspense fallback={<p className="text-abu">Memuat berita…</p>}>
      <EditNews />
    </Suspense>
  );
}
