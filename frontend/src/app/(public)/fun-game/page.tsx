import type { Metadata } from "next";
import { Suspense } from "react";
import { FunGameCard } from "@/components/fun-game-card";
import { serverGet } from "@/lib/server-api";
import type { FunGame } from "@/lib/types";

export const metadata: Metadata = {
  title: "Fun game",
  description: "Fun game basket bersama FABBIS, UKM Bola Basket UIN Sunan Gunung Djati Bandung. Terbuka untuk siapa saja: daftar, lalu gabung grup WhatsApp.",
};

const STEPS = ["Pilih fun game", "Daftar dengan nama dan WhatsApp", "Gabung grup WhatsApp"];

export default function FunGamePage() {
  return (
    <>
      <section aria-labelledby="judul-fun-game" className="overflow-hidden">
        <div className="wrap pt-20 pb-10">
          <h1 id="judul-fun-game" className="display text-[clamp(60px,13vw,196px)] leading-[0.82]">
            Fun game
          </h1>
          <ol className="mt-6 flex flex-wrap gap-2">
            {STEPS.map((s, i) => (
              <li key={s} className="flex items-center gap-2 rounded-full border-2 border-arang bg-white px-4 py-1.5 text-[15px] font-semibold">
                <span className="display grid size-6 place-items-center rounded-full bg-merah text-[15px] text-white">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section aria-label="Daftar fun game" className="rounded-t-[32px] bg-white">
        <div className="wrap pt-10 pb-28">
          <p className="mb-10 max-w-[62ch] text-[18px]">Main basket santai bareng FABBIS. Terbuka untuk siapa saja, tidak harus anggota.</p>
          <Suspense fallback={<ListSkeleton />}>
            <Games />
          </Suspense>
        </div>
      </section>
    </>
  );
}

async function Games() {
  let games: FunGame[];
  try {
    games = (await serverGet<{ data: FunGame[] }>("/fun-games"))?.data ?? [];
  } catch {
    return (
      <div role="alert" className="rounded-2xl border-2 border-merah bg-blush p-6">
        <p className="font-semibold">Fun game sedang tidak bisa dimuat.</p>
        <p className="mt-1 text-abu">Coba muat ulang halaman ini sebentar lagi.</p>
      </div>
    );
  }
  if (games.length === 0) {
    return <p className="rounded-2xl border-2 border-dashed border-garis p-8 font-semibold">Belum ada fun game terjadwal. Pantau terus halaman ini dan Instagram FABBIS.</p>;
  }
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(340px,100%),1fr))] items-start gap-8">
      {games.map((g) => (
        <li key={g.id}>
          <FunGameCard game={g} />
        </li>
      ))}
    </ul>
  );
}

function ListSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat fun game" className="grid grid-cols-[repeat(auto-fill,minmax(min(340px,100%),1fr))] gap-8">
      {[0, 1].map((i) => (
        <div key={i} className="h-72 animate-pulse rounded-[20px] bg-foto-muda motion-reduce:animate-none" />
      ))}
    </div>
  );
}
