import type { Metadata } from "next";
import { Suspense } from "react";
import { AlumniAdmin } from "./alumni-admin";

// Isi panel baru tampil setelah cek login di browser (AdminShell), jadi tidak divalidasi sebagai navigasi instan.
export const instant = false;

export const metadata: Metadata = { title: "Alumni" };

export default function AdminAlumniPage() {
  // useSearchParams (tab dari alamat) harus di dalam Suspense.
  return (
    <Suspense fallback={<p className="text-abu">Memuat…</p>}>
      <AlumniAdmin />
    </Suspense>
  );
}
