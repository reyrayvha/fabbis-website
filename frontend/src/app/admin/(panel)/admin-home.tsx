"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAdmin } from "@/components/admin/admin-shell";
import { type Admin, ACHIEVEMENT_ROLES, ALUMNI_ROLES, REFEREE_ROLES, REGISTRATION_ROLES, ROLE_LABEL, api, canAccess } from "@/lib/api";
import { daysUntil } from "@/lib/birthday";
import type { AdminAlumniPage, AdminBirthdays, AdminCommentPage, AdminNewsItem, AdminRefereePage, AdminRegistrationList, Paged } from "@/lib/types";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const RECENT_LIMIT = 50;

/** Satu hal yang perlu dicek: jumlahnya diambil dari API yang sudah ada. `null` = belum dimuat atau gagal. */
type Check = { key: string; label: string; href: string; load: () => Promise<{ n: number; more?: boolean }> };

function checksFor(admin: Admin): Check[] {
  const list: Check[] = [];
  if (canAccess(admin.role, REGISTRATION_ROLES)) {
    // Tanpa period_id dipakai periode aktif; tanpa periode aktif semua jumlah 0.
    const reg = () => api<AdminRegistrationList>("/admin/registrations?per_page=1");
    list.push(
      { key: "daftar", label: "Pendaftar baru", href: "/admin/pendaftaran", load: async () => ({ n: (await reg()).counts.terdaftar }) },
      { key: "hadir", label: "Hadir TE, siap jadi anggota", href: "/admin/pendaftaran", load: async () => ({ n: (await reg()).counts.hadir_te }) },
    );
  }
  if (canAccess(admin.role, ALUMNI_ROLES)) {
    list.push({ key: "alumni", label: "Alumni menunggu dicek", href: "/admin/alumni?tab=menunggu", load: async () => ({ n: (await api<AdminAlumniPage>("/admin/alumni?status=menunggu&per_page=1")).pending }) });
  }
  if (canAccess(admin.role, REFEREE_ROLES)) {
    list.push({ key: "wasit", label: "Permintaan wasit menunggu", href: "/admin/wasit", load: async () => ({ n: (await api<AdminRefereePage>("/admin/referee-requests?per_page=1")).counts.menunggu }) });
  }
  list.push({
    key: "komentar",
    label: "Komentar 7 hari terakhir",
    href: "/admin/komentar",
    load: async () => {
      const page = await api<AdminCommentPage>(`/admin/comments?status=disetujui&per_page=${RECENT_LIMIT}`);
      const since = Date.now() - WEEK_MS;
      const n = page.data.filter((c) => new Date(c.created_at).getTime() >= since).length;
      return { n, more: n === RECENT_LIMIT && page.total > RECENT_LIMIT };
    },
  });
  if (canAccess(admin.role)) {
    // Satu permintaan untuk dua kotak.
    let birthdays: Promise<AdminBirthdays> | null = null;
    const soon = async (from: number, to: number) => {
      birthdays ??= api<AdminBirthdays>("/admin/birthdays");
      const b = await birthdays;
      return { n: b.data.filter((p) => { const d = daysUntil(p.birth_day, p.birth_month, b.today); return d >= from && d <= to; }).length };
    };
    list.push(
      { key: "ultah", label: "Ulang tahun hari ini", href: "/admin/ulang-tahun", load: () => soon(0, 0) },
      { key: "ultah-7", label: "Ulang tahun 7 hari ke depan", href: "/admin/ulang-tahun", load: () => soon(1, 7) },
    );
    list.push({ key: "draf", label: "Draf berita belum terbit", href: "/admin/berita", load: async () => ({ n: (await api<Paged<AdminNewsItem>>("/admin/news?status=draf&per_page=1")).total }) });
  }
  return list;
}

type Shortcut = { href: string; label: string };

function shortcutsFor(admin: Admin): Shortcut[] {
  const list: Shortcut[] = [];
  if (canAccess(admin.role)) list.push({ href: "/admin/berita/baru", label: "Tulis berita" }, { href: "/admin/galeri", label: "Unggah foto kegiatan" });
  if (canAccess(admin.role, ACHIEVEMENT_ROLES)) list.push({ href: "/admin/prestasi", label: "Catat prestasi" });
  if (canAccess(admin.role, REGISTRATION_ROLES)) list.push({ href: "/admin/anggota", label: "Data anggota" });
  return list;
}

export function AdminHome() {
  const admin = useAdmin();
  const [checks] = useState(() => checksFor(admin));
  const [counts, setCounts] = useState<Record<string, { n: number; more?: boolean } | "gagal">>({});

  useEffect(() => {
    let alive = true;
    for (const c of checks) {
      c.load().then(
        (r) => alive && setCounts((prev) => ({ ...prev, [c.key]: r })),
        () => alive && setCounts((prev) => ({ ...prev, [c.key]: "gagal" })),
      );
    }
    return () => {
      alive = false;
    };
  }, [checks]);

  const shortcuts = shortcutsFor(admin);

  return (
    <>
      <h1 className="display text-[44px] sm:text-[56px]">Halo, {admin.full_name}</h1>
      <p className="mt-2 text-abu">
        {ROLE_LABEL[admin.role]} · {admin.email}
      </p>

      <section aria-labelledby="perlu-dicek" className="mt-10">
        <h2 id="perlu-dicek" className="display text-[32px]">
          Perlu dicek
        </h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {checks.map((c) => {
            const v = counts[c.key];
            const n = v && v !== "gagal" ? v.n : null;
            const hot = n !== null && n > 0;
            return (
              <li key={c.key}>
                <Link
                  href={c.href}
                  className={`flex min-h-[88px] items-center gap-5 rounded-[14px] border-2 p-4 sm:min-h-[112px] sm:p-5 transition-colors ${hot ? "border-arang bg-white shadow-[4px_4px_0_var(--color-arang)] hover:bg-blush" : "border-garis text-abu hover:border-arang"}`}
                >
                  <span aria-live="polite" className={`display min-w-[2ch] text-[52px] leading-none ${hot ? "text-merah" : ""}`}>
                    {v === undefined ? "…" : v === "gagal" ? "–" : `${v.n}${v.more ? "+" : ""}`}
                  </span>
                  <span className={`text-[16px] font-semibold ${hot ? "text-arang" : ""}`}>
                    {c.label}
                    {v === "gagal" && <span className="block text-[13px] font-normal text-merah">Gagal dimuat</span>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {shortcuts.length > 0 && (
        <section aria-labelledby="pintasan" className="mt-10">
          <h2 id="pintasan" className="display text-[32px]">
            Pintasan
          </h2>
          <ul className="mt-4 flex flex-wrap gap-3">
            {shortcuts.map((s) => (
              <li key={s.href}>
                <Link href={s.href} className="inline-flex min-h-11 items-center rounded-lg bg-arang px-5 font-semibold text-white transition-colors hover:bg-merah">
                  {s.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
