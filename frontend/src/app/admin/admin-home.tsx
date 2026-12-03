"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { type Admin, ApiError, ROLE_LABEL, auth } from "@/lib/api";

type State = { kind: "loading" } | { kind: "ready"; admin: Admin } | { kind: "error"; message: string };

export function AdminHome() {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [leaving, setLeaving] = useState(false);

  // Belum login dikirim ke halaman masuk; gangguan lain ditampilkan dengan tombol coba lagi.
  const fetchMe = useCallback(
    () =>
      auth.me().then(
        (admin) => setState({ kind: "ready", admin }),
        (err) => {
          if (err instanceof ApiError && err.status === 401) router.replace("/admin/login");
          else setState({ kind: "error", message: err instanceof ApiError ? err.message : "Gagal memuat data." });
        },
      ),
    [router],
  );

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  function retry() {
    setState({ kind: "loading" });
    fetchMe();
  }

  async function logout() {
    setLeaving(true);
    try {
      await auth.logout();
    } finally {
      router.replace("/admin/login");
    }
  }

  return (
    <>
      <header className="border-b-[6px] border-merah bg-arang text-white">
        <div className="wrap flex h-16 items-center justify-between gap-4">
          <Link href="/admin" className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-full bg-white">
              <Image src="/logo-fabbis.png" alt="" width={30} height={30} />
            </span>
            <span className="display text-[22px]">Admin FABBIS</span>
          </Link>
          {state.kind === "ready" && (
            <button
              type="button"
              onClick={logout}
              disabled={leaving}
              className="rounded-lg border-2 border-arang-3 px-4 py-2 text-[15px] font-semibold transition-colors hover:border-merah hover:bg-merah disabled:opacity-60"
            >
              {leaving ? "Keluar…" : "Keluar"}
            </button>
          )}
        </div>
      </header>

      <main id="isi" className="wrap flex-1 py-12">
        {state.kind === "loading" && <p className="text-abu">Memuat…</p>}

        {state.kind === "error" && (
          <div role="alert" className="max-w-[520px] rounded-[14px] border-2 border-merah bg-blush p-6">
            <p className="font-semibold">{state.message}</p>
            <button type="button" onClick={retry} className="mt-4 rounded-lg bg-arang px-4 py-2 font-semibold text-white">
              Coba lagi
            </button>
          </div>
        )}

        {state.kind === "ready" && (
          <>
            <h1 className="display text-[48px] sm:text-[64px]">Halo, {state.admin.full_name}</h1>
            <p className="mt-3 text-abu">
              Masuk sebagai <span className="font-semibold text-arang">{ROLE_LABEL[state.admin.role]}</span> ({state.admin.email}).
            </p>
            <p className="mt-8 max-w-[60ch] rounded-[14px] border-2 border-garis p-5 text-[15px] text-abu">
              Menu pengelolaan ditambahkan satu per satu: berita, periode dan pendaftaran, jadwal latihan, atlet, lalu pengurus.
            </p>
          </>
        )}
      </main>
    </>
  );
}
