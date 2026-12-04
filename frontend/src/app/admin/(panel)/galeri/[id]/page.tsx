import type { Metadata } from "next";
import { Suspense } from "react";
import { AlbumEditor } from "./album-editor";

export const metadata: Metadata = { title: "Ubah album" };

// Data diambil di browser (butuh cookie login), jadi halaman ini hanya kerangka.
export default function UbahAlbumPage() {
  return (
    <Suspense fallback={<p className="text-abu">Memuat album…</p>}>
      <AlbumEditor />
    </Suspense>
  );
}
