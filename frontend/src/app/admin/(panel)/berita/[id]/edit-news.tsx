"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { NoAccess, useAdmin } from "@/components/admin/admin-shell";
import { NewsForm } from "@/components/admin/news-form";
import { ApiError, adminNews, canAccess } from "@/lib/api";
import type { AdminNews } from "@/lib/types";

type State = { kind: "loading" } | { kind: "ready"; news: AdminNews } | { kind: "missing" } | { kind: "error"; message: string };

const CREATED_MESSAGE: Record<string, string> = {
  draf: "Draf tersimpan. Belum tampil di situs.",
  terbit: "Berita terbit dan sudah tampil di situs.",
};

export function EditNews() {
  const admin = useAdmin();
  const params = useParams<{ id: string }>();
  const message = CREATED_MESSAGE[useSearchParams().get("pesan") ?? ""];
  const id = Number(params.id);
  const [state, setState] = useState<State>(Number.isInteger(id) && id > 0 ? { kind: "loading" } : { kind: "missing" });

  useEffect(() => {
    if (!Number.isInteger(id) || id <= 0) return;
    adminNews.get(id).then(
      (news) => setState({ kind: "ready", news }),
      (err) => {
        if (err instanceof ApiError && err.status === 404) setState({ kind: "missing" });
        else setState({ kind: "error", message: err instanceof ApiError ? err.message : "Gagal memuat berita." });
      },
    );
  }, [id]);

  if (!canAccess(admin.role)) return <NoAccess />;
  if (state.kind === "loading") return <p className="text-abu">Memuat berita…</p>;
  if (state.kind === "missing")
    return (
      <div className="max-w-[560px] rounded-[14px] border-2 border-garis p-6">
        <h1 className="display text-[36px]">Berita tidak ditemukan</h1>
        <p className="mt-2 text-abu">Mungkin sudah dihapus.</p>
        <Link href="/admin/berita" className="mt-4 inline-block font-semibold text-merah underline">
          Kembali ke daftar berita
        </Link>
      </div>
    );
  if (state.kind === "error")
    return (
      <p role="alert" className="max-w-[560px] rounded-[14px] border-2 border-merah bg-blush p-5 font-semibold">
        {state.message}
      </p>
    );
  return (
    <>
      {message && <p className="mb-6 max-w-[820px] rounded-lg bg-[#eaf6ec] px-4 py-3 font-semibold text-[#1d5b2a]">{message}</p>}
      <NewsForm news={state.news} />
    </>
  );
}
