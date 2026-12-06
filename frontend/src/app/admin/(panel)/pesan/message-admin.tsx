"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { NoAccess, useAdmin } from "@/components/admin/admin-shell";
import { ALUMNI_ROLES, ApiError, adminMessages, canAccess } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { AdminMessage, AdminMessagePage, ReviewStatus } from "@/lib/types";

// Pesan langsung tampil: "ditolak" berarti disembunyikan.
const LABEL: Record<"disetujui" | "ditolak", string> = { disetujui: "Tampil", ditolak: "Disembunyikan" };
const TABS: ("disetujui" | "ditolak" | null)[] = ["disetujui", "ditolak", null];
const EMPTY: Record<string, string> = {
  disetujui: "Belum ada pesan yang tampil.",
  ditolak: "Tidak ada pesan yang disembunyikan.",
  semua: "Belum ada pesan.",
};

type List = { kind: "loading" } | { kind: "ready"; result: AdminMessagePage } | { kind: "error"; message: string };

function message(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : fallback;
}

export function MessageAdmin() {
  const admin = useAdmin();
  const allowed = canAccess(admin.role, ALUMNI_ROLES);
  const [status, setStatus] = useState<ReviewStatus | null>("disetujui");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<List>({ kind: "loading" });
  const [busy, setBusy] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(
    () =>
      adminMessages.list(status, page).then(
        (result) => setList({ kind: "ready", result }),
        (err) => setList({ kind: "error", message: message(err, "Gagal memuat pesan.") }),
      ),
    [status, page],
  );

  useEffect(() => {
    if (allowed) load();
  }, [allowed, load]);

  if (!allowed) return <NoAccess />;

  async function act(m: AdminMessage, next: ReviewStatus, text: string) {
    setBusy(m.id);
    setNotice(null);
    try {
      await adminMessages.setStatus(m.id, next);
      setNotice({ ok: true, text });
      await load();
    } catch (err) {
      setNotice({ ok: false, text: message(err, "Gagal menyimpan. Coba lagi.") });
    } finally {
      setBusy(null);
    }
  }

  async function remove(m: AdminMessage) {
    if (!window.confirm(`Hapus permanen pesan dari ${m.full_name} beserta fotonya? Tindakan ini tidak bisa dibatalkan.`)) return;
    setBusy(m.id);
    setNotice(null);
    try {
      await adminMessages.remove(m.id);
      setNotice({ ok: true, text: `Pesan dari ${m.full_name} dihapus permanen.` });
      await load();
    } catch (err) {
      setNotice({ ok: false, text: message(err, "Gagal menghapus. Coba lagi.") });
    } finally {
      setBusy(null);
    }
  }

  const counts = list.kind === "ready" ? list.result.counts : null;
  const pages = list.kind === "ready" ? Math.max(1, Math.ceil(list.result.total / list.result.per_page)) : 1;

  return (
    <div className="max-w-[960px]">
      <h1 className="display text-[48px]">Pesan dan kesan</h1>
      <p className="max-w-[62ch] text-abu">
        Pesan dari pengunjung langsung tampil di halaman Alumni dan Beranda. Sembunyikan pesan atau foto yang tidak pantas; yang disembunyikan bisa ditampilkan lagi atau dihapus permanen.
      </p>

      <div role="group" aria-label="Saring status" className="mt-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t ?? "semua"}
            type="button"
            aria-pressed={status === t}
            onClick={() => {
              setStatus(t);
              setPage(1);
              setList({ kind: "loading" });
              setNotice(null);
            }}
            className="min-h-11 rounded-full border-2 border-garis px-4 text-[15px] font-semibold transition-colors hover:border-arang aria-pressed:border-arang aria-pressed:bg-arang aria-pressed:text-white"
          >
            {t ? LABEL[t] : "Semua"}
            {t && counts ? ` (${counts[t]})` : ""}
          </button>
        ))}
      </div>

      <div aria-live="polite" className="mt-4">
        {notice && <p className={`rounded-lg px-4 py-3 font-semibold ${notice.ok ? "bg-[#eaf6ec] text-[#1d5b2a]" : "bg-blush text-merah"}`}>{notice.text}</p>}
      </div>

      <div className="mt-4">
        {list.kind === "loading" && <p className="text-abu">Memuat pesan…</p>}
        {list.kind === "error" && (
          <div role="alert" className="max-w-[520px] rounded-[14px] border-2 border-merah bg-blush p-5">
            <p className="font-semibold">{list.message}</p>
            <button type="button" onClick={() => { setList({ kind: "loading" }); load(); }} className="mt-3 rounded-lg bg-arang px-4 py-2 font-semibold text-white">
              Coba lagi
            </button>
          </div>
        )}
        {list.kind === "ready" && list.result.total === 0 && (
          <p className="rounded-[14px] border-2 border-dashed border-garis p-8 font-semibold">{EMPTY[status ?? "semua"]}</p>
        )}
        {list.kind === "ready" && list.result.total > 0 && (
          <>
            <ul className="divide-y-2 divide-garis rounded-[14px] border-2 border-garis">
              {list.result.data.map((m) => (
                <li key={m.id} className="flex gap-4 px-5 py-4">
                  <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-arang bg-emas text-[13px] font-bold">
                    {/* Foto disembunyikan ikut tertutup untuk publik, jadi tidak bisa ditampilkan lewat optimasi gambar. */}
                    {m.photo_url && m.status === "disetujui" ? <Image src={m.photo_url} alt="" fill sizes="48px" className="object-cover" /> : m.photo_url ? "Foto" : ""}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-semibold">{m.full_name}</span>
                      {m.cohort_year && <span className="text-[14px]">Angkatan {m.cohort_year}</span>}
                      <span className="text-[14px] text-abu">{formatDateTime(m.created_at)}</span>
                      {status === null && m.status !== "menunggu" && <span className="rounded-md bg-garis px-2 py-0.5 text-[13px] font-semibold">{LABEL[m.status]}</span>}
                    </div>
                    <p className="mt-2 max-w-[70ch] break-words">{m.message}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {m.status !== "disetujui" && (
                        <button type="button" disabled={busy !== null} onClick={() => act(m, "disetujui", `Pesan dari ${m.full_name} tampil lagi di situs.`)} className="rounded-lg bg-arang px-4 py-1.5 text-[15px] font-semibold text-white transition-colors hover:bg-arang-2 disabled:opacity-60">
                          Tampilkan
                        </button>
                      )}
                      {m.status !== "ditolak" && (
                        <button type="button" disabled={busy !== null} onClick={() => act(m, "ditolak", `Pesan dari ${m.full_name} disembunyikan dari situs.`)} className="rounded-lg border-2 border-merah px-4 py-1.5 text-[15px] font-semibold text-merah transition-colors hover:bg-blush disabled:opacity-60">
                          Sembunyikan
                        </button>
                      )}
                      {m.status === "ditolak" && (
                        <button type="button" disabled={busy !== null} onClick={() => remove(m)} className="rounded-lg px-3 py-1.5 text-[15px] font-semibold text-abu hover:text-merah disabled:opacity-60">
                          {busy === m.id ? "Menghapus…" : "Hapus permanen"}
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            {pages > 1 && (
              <nav aria-label="Halaman" className="mt-5 flex items-center gap-4">
                <button type="button" disabled={page <= 1} onClick={() => { setList({ kind: "loading" }); setPage((p) => p - 1); }} className="rounded-lg border-2 border-garis px-4 py-2 font-semibold disabled:opacity-50">
                  Sebelumnya
                </button>
                <span className="text-[15px] text-abu">
                  Halaman {page} dari {pages}
                </span>
                <button type="button" disabled={page >= pages} onClick={() => { setList({ kind: "loading" }); setPage((p) => p + 1); }} className="rounded-lg border-2 border-garis px-4 py-2 font-semibold disabled:opacity-50">
                  Berikutnya
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  );
}
