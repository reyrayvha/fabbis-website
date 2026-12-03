"use client";

import Link from "next/link";
import { useAdmin } from "@/components/admin/admin-shell";
import { ROLE_LABEL, canAccess } from "@/lib/api";

export function AdminHome() {
  const admin = useAdmin();
  const canNews = canAccess(admin.role);

  return (
    <>
      <h1 className="display text-[48px] sm:text-[64px]">Halo, {admin.full_name}</h1>
      <p className="mt-3 text-abu">
        Masuk sebagai <span className="font-semibold text-arang">{ROLE_LABEL[admin.role]}</span> ({admin.email}).
      </p>

      {canNews && (
        <ul className="mt-10 grid max-w-[880px] gap-4 sm:grid-cols-2">
          <li>
            <Link
              href="/admin/berita"
              className="flex min-h-[140px] flex-col justify-between rounded-[14px] bg-arang p-6 text-white transition-colors hover:bg-merah"
            >
              <span className="display text-[36px]">Berita</span>
              <span className="text-[15px] text-[#e9dcda]">Tulis, terbitkan, dan arsipkan berita beserta foto sampulnya.</span>
            </Link>
          </li>
          <li>
            <Link
              href="/admin/berita/baru"
              className="flex min-h-[140px] flex-col justify-between rounded-[14px] border-2 border-arang p-6 transition-colors hover:bg-blush"
            >
              <span className="display text-[36px]">Tulis berita</span>
              <span className="text-[15px] text-abu">Langsung buka formulir berita baru.</span>
            </Link>
          </li>
        </ul>
      )}

      <p className="mt-10 max-w-[60ch] rounded-[14px] border-2 border-garis p-5 text-[15px] text-abu">
        Menu lain menyusul satu per satu: periode dan pendaftaran, jadwal latihan, atlet, lalu pengurus.
      </p>
    </>
  );
}
