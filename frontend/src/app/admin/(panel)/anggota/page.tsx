import type { Metadata } from "next";
import { Suspense } from "react";
import { MemberAdmin, type MemberLink } from "./member-admin";

// Isi panel baru tampil setelah cek login di browser (AdminShell), jadi tidak divalidasi sebagai navigasi instan.
export const instant = false;

export const metadata: Metadata = { title: "Anggota" };

export default function AdminAnggotaPage({ searchParams }: PageProps<"/admin/anggota">) {
  return (
    <Suspense fallback={null}>
      <WithLink searchParams={searchParams} />
    </Suspense>
  );
}

/** Dibuka dari panel Pengurus lewat `?ubah={id}&cari={nama}&dari=pengurus`. */
async function WithLink({ searchParams }: { searchParams: PageProps<"/admin/anggota">["searchParams"] }) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const id = Number(one(sp.ubah));
  const link: MemberLink = { id: Number.isInteger(id) && id > 0 ? id : null, name: one(sp.cari).slice(0, 100), back: one(sp.dari) === "pengurus" };
  // key: tautan berbeda dari halaman yang sama membuka formulir orang lain dari awal.
  return <MemberAdmin key={`${link.id}-${link.name}`} link={link} />;
}
