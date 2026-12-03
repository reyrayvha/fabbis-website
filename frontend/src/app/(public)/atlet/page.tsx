import type { Metadata } from "next";
import { Suspense } from "react";
import { AthleteGrid } from "@/components/athlete-grid";
import { ScrollFx } from "@/components/scroll-fx";
import { loadAthletes } from "@/lib/athletes";

export const metadata: Metadata = { title: "Atlet" };

async function PeriodName() {
  const period = (await loadAthletes())?.period;
  return period ? <span className="text-merah"> {period}</span> : null;
}

async function AthleteList() {
  const list = await loadAthletes();
  if (!list) return <p className="rounded-2xl border border-white/30 p-8 text-white/80">Daftar atlet sedang tidak bisa dimuat. Coba lagi sebentar.</p>;
  if (list.data.length === 0) return <p className="rounded-2xl border border-dashed border-white/40 p-8 font-semibold">Daftar atlet periode ini segera diumumkan.</p>;
  return <AthleteGrid athletes={list.data} period={list.period ?? ""} />;
}

export default function AtletPage() {
  return (
    <>
      <section aria-labelledby="judul-atlet" className="overflow-hidden bg-arang/92 text-white">
        <div className="wrap pt-20 pb-28">
          <h1 id="judul-atlet" data-fx="slide" className="display text-[clamp(60px,13vw,196px)] leading-[0.82]">
            Atlet
            <Suspense fallback={null}>
              <PeriodName />
            </Suspense>
          </h1>
          <div className="mt-10">
            <Suspense fallback={<p className="text-white/80">Memuat atlet…</p>}>
              <AthleteList />
            </Suspense>
          </div>
        </div>
      </section>
      <ScrollFx />
    </>
  );
}
