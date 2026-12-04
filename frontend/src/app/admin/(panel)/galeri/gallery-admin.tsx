"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { NoAccess, useAdmin } from "@/components/admin/admin-shell";
import { adminAlbums, canAccess } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { AdminAlbumItem, Paged } from "@/lib/types";
import { AlbumForm, message } from "./album-form";

type State = { kind: "loading" } | { kind: "ready"; list: Paged<AdminAlbumItem> } | { kind: "error"; message: string };

export function GalleryAdmin() {
  const admin = useAdmin();
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);

  const load = useCallback(
    (p: number) =>
      adminAlbums.list(p).then(
        (list) => setState({ kind: "ready", list }),
        (err) => setState({ kind: "error", message: message(err, "Gagal memuat album.") }),
      ),
    [],
  );

  useEffect(() => {
    load(page);
  }, [load, page]);

  if (!canAccess(admin.role)) return <NoAccess />;

  const pages = state.kind === "ready" ? Math.max(1, Math.ceil(state.list.total / state.list.per_page)) : 1;

  return (
    <div className="max-w-[980px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-[48px]">Galeri</h1>
          <p className="max-w-[62ch] text-abu">
            Satu album untuk satu kegiatan. Album tampil di situs begitu punya foto; foto pertama jadi sampul. Beranda menampilkan sampai tiga foto dari tiap album terbaru.
          </p>
        </div>
        {!adding && (
          <button type="button" onClick={() => setAdding(true)} className="rounded-lg bg-merah px-5 py-3 font-semibold text-white transition-colors hover:bg-merah-tua">
            Album baru
          </button>
        )}
      </div>

      {adding && (
        <div className="mt-6 rounded-[14px] border-2 border-arang p-5">
          <h2 className="display text-[30px]">Album baru</h2>
          <AlbumForm
            submitLabel="Buat album lalu tambah foto"
            onCancel={() => setAdding(false)}
            onSubmit={async (input) => {
              const album = await adminAlbums.create(input);
              router.push(`/admin/galeri/${album.id}?pesan=baru`);
            }}
          />
        </div>
      )}

      <div className="mt-6">
        {state.kind === "loading" && <p className="text-abu">Memuat album…</p>}
        {state.kind === "error" && (
          <div role="alert" className="max-w-[520px] rounded-[14px] border-2 border-merah bg-blush p-5">
            <p className="font-semibold">{state.message}</p>
            <button type="button" onClick={() => { setState({ kind: "loading" }); load(page); }} className="mt-3 rounded-lg bg-arang px-4 py-2 font-semibold text-white">
              Coba lagi
            </button>
          </div>
        )}
        {state.kind === "ready" && state.list.total === 0 && !adding && (
          <div className="rounded-[14px] border-2 border-dashed border-garis p-8">
            <p className="font-semibold">Belum ada album.</p>
            <p className="mt-1 text-abu">Beranda menampilkan &quot;Foto kegiatan FABBIS segera hadir&quot; sampai album pertama punya foto.</p>
          </div>
        )}
        {state.kind === "ready" && state.list.data.length > 0 && (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {state.list.data.map((a) => (
              <li key={a.id}>
                <Link href={`/admin/galeri/${a.id}`} className="block h-full overflow-hidden rounded-[14px] border-2 border-garis transition-colors hover:border-arang">
                  <div className="relative aspect-[4/3] bg-foto-muda">
                    {a.cover_url ? (
                      <Image src={a.cover_url} alt="" fill sizes="(max-width: 640px) 100vw, 320px" className="object-cover" unoptimized />
                    ) : (
                      <span className="absolute inset-0 grid place-items-center p-4 text-center text-[15px] font-semibold text-[#5c1410]">Belum ada foto, belum tampil di situs</span>
                    )}
                  </div>
                  <div className="p-4">
                    <p className="display text-[24px] leading-tight">{a.title}</p>
                    <p className="mt-1 text-[14px] text-abu">
                      {formatDate(a.activity_date)} · {a.photo_count} foto
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {pages > 1 && (
          <nav aria-label="Halaman album" className="mt-6 flex items-center gap-3">
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg border-2 border-arang px-4 py-2 font-semibold disabled:opacity-40">
              Sebelumnya
            </button>
            <span className="text-abu">
              Halaman {page} dari {pages}
            </span>
            <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)} className="rounded-lg border-2 border-arang px-4 py-2 font-semibold disabled:opacity-40">
              Berikutnya
            </button>
          </nav>
        )}
      </div>
    </div>
  );
}
