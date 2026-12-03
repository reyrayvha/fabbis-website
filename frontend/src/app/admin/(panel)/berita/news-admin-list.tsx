"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { NoAccess, useAdmin } from "@/components/admin/admin-shell";
import { StatusBadge } from "@/components/admin/status-badge";
import { ApiError, adminNews, canAccess } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { ACTIVITY_STATUS_LABEL, type AdminNewsItem, NEWS_TYPE_LABEL, PUBLISH_STATUS_LABEL, type Paged, type PublishStatus } from "@/lib/types";

const TABS: (PublishStatus | null)[] = [null, "draf", "terbit", "arsip"];

type State = { kind: "loading" } | { kind: "ready"; result: Paged<AdminNewsItem> } | { kind: "error"; message: string };

export function NewsAdminList() {
  const admin = useAdmin();
  const [status, setStatus] = useState<PublishStatus | null>(null);
  const [page, setPage] = useState(1);
  const [state, setState] = useState<State>({ kind: "loading" });

  const load = useCallback(
    () =>
      adminNews.list(status, page).then(
        (result) => setState({ kind: "ready", result }),
        (err) => setState({ kind: "error", message: err instanceof ApiError ? err.message : "Gagal memuat berita." }),
      ),
    [status, page],
  );

  useEffect(() => {
    load();
  }, [load]);

  if (!canAccess(admin.role)) return <NoAccess />;

  function choose(next: PublishStatus | null) {
    setStatus(next);
    setPage(1);
    setState({ kind: "loading" });
  }

  const pages = state.kind === "ready" ? Math.max(1, Math.ceil(state.result.total / state.result.per_page)) : 1;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="display text-[48px]">Berita</h1>
        <Link href="/admin/berita/baru" className="rounded-lg bg-merah px-5 py-3 font-semibold text-white transition-colors hover:bg-merah-tua">
          Tulis berita
        </Link>
      </div>

      <div role="group" aria-label="Saring status" className="mt-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t ?? "semua"}
            type="button"
            aria-pressed={status === t}
            onClick={() => choose(t)}
            className="min-h-11 rounded-full border-2 border-garis px-4 text-[15px] font-semibold transition-colors hover:border-arang aria-pressed:border-arang aria-pressed:bg-arang aria-pressed:text-white"
          >
            {t ? PUBLISH_STATUS_LABEL[t] : "Semua"}
          </button>
        ))}
      </div>

      <div className="mt-6" aria-live="polite">
        {state.kind === "loading" && <p className="text-abu">Memuat berita…</p>}

        {state.kind === "error" && (
          <div role="alert" className="max-w-[520px] rounded-[14px] border-2 border-merah bg-blush p-5">
            <p className="font-semibold">{state.message}</p>
            <button
              type="button"
              onClick={() => {
                setState({ kind: "loading" });
                load();
              }}
              className="mt-3 rounded-lg bg-arang px-4 py-2 font-semibold text-white"
            >
              Coba lagi
            </button>
          </div>
        )}

        {state.kind === "ready" && state.result.total === 0 && (
          <div className="rounded-[14px] border-2 border-dashed border-garis p-8">
            <p className="font-semibold">{status ? `Belum ada berita berstatus ${PUBLISH_STATUS_LABEL[status].toLowerCase()}.` : "Belum ada berita."}</p>
            <Link href="/admin/berita/baru" className="mt-2 inline-block font-semibold text-merah underline">
              Tulis berita pertama
            </Link>
          </div>
        )}

        {state.kind === "ready" && state.result.total > 0 && (
          <>
            <ul className="divide-y-2 divide-garis rounded-[14px] border-2 border-garis">
              {state.result.data.map((n) => (
                <li key={n.id}>
                  <Link href={`/admin/berita/${n.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 transition-colors hover:bg-blush">
                    <span className="min-w-0 flex-[1_1_320px]">
                      <span className="block font-semibold">{n.title}</span>
                      <span className="mt-0.5 block text-[14px] text-abu">
                        {NEWS_TYPE_LABEL[n.type]}
                        {n.activity_status && `, ${ACTIVITY_STATUS_LABEL[n.activity_status].toLowerCase()}`}
                        {" · diubah "}
                        {formatDateTime(n.updated_at)}
                      </span>
                    </span>
                    <StatusBadge status={n.status} />
                  </Link>
                </li>
              ))}
            </ul>
            {pages > 1 && (
              <nav aria-label="Halaman" className="mt-5 flex items-center gap-4">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => {
                    setState({ kind: "loading" });
                    setPage((p) => p - 1);
                  }}
                  className="rounded-lg border-2 border-garis px-4 py-2 font-semibold disabled:opacity-50"
                >
                  Sebelumnya
                </button>
                <span className="text-[15px] text-abu">
                  Halaman {page} dari {pages}
                </span>
                <button
                  type="button"
                  disabled={page >= pages}
                  onClick={() => {
                    setState({ kind: "loading" });
                    setPage((p) => p + 1);
                  }}
                  className="rounded-lg border-2 border-garis px-4 py-2 font-semibold disabled:opacity-50"
                >
                  Berikutnya
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </>
  );
}
