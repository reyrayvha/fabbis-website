"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ApiError, adminComments } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { AdminComment, AdminCommentPage, ReviewStatus } from "@/lib/types";

// Komentar langsung tampil (2026-12-06): "ditolak" berarti disembunyikan. "Menunggu" hanya untuk komentar lama.
const LABEL: Record<ReviewStatus, string> = { menunggu: "Menunggu (lama)", disetujui: "Tampil", ditolak: "Disembunyikan" };
const TABS: (ReviewStatus | null)[] = ["disetujui", "ditolak", null];

type List = { kind: "loading" } | { kind: "ready"; result: AdminCommentPage } | { kind: "error"; message: string };

function message(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : fallback;
}

const EMPTY: Record<string, string> = {
  menunggu: "Tidak ada komentar lama yang menunggu.",
  disetujui: "Belum ada komentar yang tampil.",
  ditolak: "Tidak ada komentar yang disembunyikan.",
  semua: "Belum ada komentar.",
};

export function CommentAdmin() {
  const [status, setStatus] = useState<ReviewStatus | null>("disetujui");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<List>({ kind: "loading" });
  const [busy, setBusy] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(
    () =>
      adminComments.list(status, page).then(
        (result) => setList({ kind: "ready", result }),
        (err) => setList({ kind: "error", message: message(err, "Gagal memuat komentar.") }),
      ),
    [status, page],
  );

  useEffect(() => {
    load();
  }, [load]);

  async function act(c: AdminComment, next: ReviewStatus, text: string) {
    setBusy(c.id);
    setNotice(null);
    try {
      await adminComments.setStatus(c.id, next);
      setNotice({ ok: true, text });
      await load();
    } catch (err) {
      setNotice({ ok: false, text: message(err, "Gagal menyimpan. Coba lagi.") });
    } finally {
      setBusy(null);
    }
  }

  async function remove(c: AdminComment) {
    if (!window.confirm(`Hapus permanen komentar dari ${c.author_name}? Tindakan ini tidak bisa dibatalkan.`)) return;
    setBusy(c.id);
    setNotice(null);
    try {
      await adminComments.remove(c.id);
      setNotice({ ok: true, text: `Komentar dari ${c.author_name} dihapus permanen.` });
      await load();
    } catch (err) {
      setNotice({ ok: false, text: message(err, "Gagal menghapus. Coba lagi.") });
    } finally {
      setBusy(null);
    }
  }

  const counts = list.kind === "ready" ? list.result.counts : null;
  // Tab "Menunggu (lama)" hanya muncul bila masih ada komentar dari masa sebelum komentar langsung tampil.
  const tabs: (ReviewStatus | null)[] = (counts?.menunggu ?? 0) > 0 || status === "menunggu" ? ["menunggu", ...TABS] : TABS;
  const pages = list.kind === "ready" ? Math.max(1, Math.ceil(list.result.total / list.result.per_page)) : 1;

  return (
    <div className="max-w-[960px]">
      <h1 className="display text-[48px]">Komentar</h1>
      <p className="max-w-[62ch] text-abu">
        Komentar pengunjung di berita langsung tampil di situs. Sembunyikan komentar yang tidak pantas; yang disembunyikan tetap tersimpan di sini, bisa ditampilkan lagi atau dihapus permanen.
      </p>

      <div role="group" aria-label="Saring status" className="mt-6 flex flex-wrap gap-2">
        {tabs.map((t) => (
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
        {list.kind === "loading" && <p className="text-abu">Memuat komentar…</p>}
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
              {list.result.data.map((c) => (
                <li key={c.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-semibold">{c.author_name}</span>
                    <span className="text-[14px] text-abu">{formatDateTime(c.created_at)}</span>
                    {status === null && <span className="rounded-md bg-garis px-2 py-0.5 text-[13px] font-semibold">{LABEL[c.status]}</span>}
                  </div>
                  <p className="mt-0.5 text-[14px] text-abu">
                    di berita{" "}
                    <Link href={`/berita/${c.news_slug}`} target="_blank" className="font-semibold text-merah underline">
                      {c.news_title}
                    </Link>
                  </p>
                  <p className="mt-2 max-w-[70ch] whitespace-pre-line break-words">{c.body}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {c.status !== "disetujui" && (
                      <button type="button" disabled={busy !== null} onClick={() => act(c, "disetujui", `Komentar dari ${c.author_name} tampil lagi di situs.`)} className="rounded-lg bg-arang px-4 py-1.5 text-[15px] font-semibold text-white transition-colors hover:bg-arang-2 disabled:opacity-60">
                        Tampilkan
                      </button>
                    )}
                    {c.status !== "ditolak" && (
                      <button type="button" disabled={busy !== null} onClick={() => act(c, "ditolak", `Komentar dari ${c.author_name} disembunyikan dari situs.`)} className="rounded-lg border-2 border-merah px-4 py-1.5 text-[15px] font-semibold text-merah transition-colors hover:bg-blush disabled:opacity-60">
                        Sembunyikan
                      </button>
                    )}
                    {c.status === "ditolak" && (
                      <button type="button" disabled={busy !== null} onClick={() => remove(c)} className="rounded-lg px-3 py-1.5 text-[15px] font-semibold text-abu hover:text-merah disabled:opacity-60">
                        {busy === c.id ? "Menghapus…" : "Hapus permanen"}
                      </button>
                    )}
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
