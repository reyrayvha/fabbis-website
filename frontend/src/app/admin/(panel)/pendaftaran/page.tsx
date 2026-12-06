import type { Metadata } from "next";
import { Suspense } from "react";
import { RegistrationAdmin } from "./registration-admin";

// Isi panel baru tampil setelah cek login di browser (AdminShell), jadi tidak divalidasi sebagai navigasi instan.
export const instant = false;

export const metadata: Metadata = { title: "Pendaftaran" };

export default function AdminPendaftaranPage() {
  // useSearchParams (pilihan periode di alamat) harus di dalam Suspense.
  return (
    <Suspense fallback={<p className="text-abu">Memuat…</p>}>
      <RegistrationAdmin />
    </Suspense>
  );
}
