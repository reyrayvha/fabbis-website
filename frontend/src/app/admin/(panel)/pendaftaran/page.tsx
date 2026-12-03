import type { Metadata } from "next";
import { Suspense } from "react";
import { RegistrationAdmin } from "./registration-admin";

export const metadata: Metadata = { title: "Pendaftaran" };

export default function AdminPendaftaranPage() {
  // useSearchParams (pilihan periode di alamat) harus di dalam Suspense.
  return (
    <Suspense fallback={<p className="text-abu">Memuat…</p>}>
      <RegistrationAdmin />
    </Suspense>
  );
}
