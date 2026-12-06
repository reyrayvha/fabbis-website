import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FlipCard } from "@/components/flip-card";
import { HeroCard } from "@/components/hero-card";
import { ScrollFx } from "@/components/scroll-fx";
import { UnitTiles } from "@/components/unit-tiles";
import { loadAthletes } from "@/lib/athletes";
import { buildFamily } from "@/lib/family";
import { UNIT_CODES, loadOrganization, loadUnit } from "@/lib/organization";

export function generateStaticParams() {
  return Object.keys(UNIT_CODES).map((kode) => ({ kode }));
}

// Judul tab dari daftar kode tetap, supaya tidak menunggu backend.
export async function generateMetadata({ params }: PageProps<"/pengurus/[kode]">): Promise<Metadata> {
  const { kode } = await params;
  const name = UNIT_CODES[kode];
  return { title: name ? `Bidang ${name}` : "Bidang tidak ditemukan" };
}

export default function BidangPage({ params }: PageProps<"/pengurus/[kode]">) {
  return (
    <Suspense fallback={<BidangSkeleton />}>
      <BidangContent params={params} />
    </Suspense>
  );
}

function BidangSkeleton() {
  return (
    <section aria-busy="true" aria-label="Memuat bidang" className="bg-merah text-white">
      <div className="wrap pt-12 pb-18">
        <div className="h-11 w-40 rounded-md bg-white/15" />
        <div className="mt-8 h-[clamp(52px,13vw,192px)] w-3/4 rounded-xl bg-white/15" />
        <div className="mt-7 h-16 max-w-[34em] rounded-md bg-white/10" />
      </div>
    </section>
  );
}

function Unavailable() {
  return (
    <section className="wrap py-24">
      <h1 className="display text-[clamp(48px,8vw,96px)] leading-[0.9]">Bidang sedang tidak bisa dimuat</h1>
      <p className="mt-4 max-w-[40ch] text-abu">Coba muat ulang halaman sebentar lagi.</p>
      <Link href="/#keluarga" className="mt-6 inline-block font-semibold text-merah underline">
        Kembali ke keluarga FABBIS
      </Link>
    </section>
  );
}

async function BidangContent({ params }: { params: PageProps<"/pengurus/[kode]">["params"] }) {
  const { kode } = await params;
  const page = await loadUnit(kode);
  if (page === undefined) notFound();
  if (page === null) return <Unavailable />;

  const { unit, period } = page;
  // Seperti halaman Atlet: satu kisi kartu, urut jabatan; pengurus yang juga atlet ikut menampilkan posisinya.
  const athletes = (await loadAthletes())?.data ?? [];
  const cards = buildFamily(
    athletes.filter((a) => unit.board.some((p) => p.member_id === a.id)),
    [unit],
    false,
  );
  const others = ((await loadOrganization())?.units ?? []).filter((u) => u.code !== unit.code);
  const showFullName = unit.name.trim().toLowerCase() !== unit.short_name.trim().toLowerCase();

  return (
    <>
      <section aria-labelledby="judul-bidang" className="relative isolate overflow-hidden bg-merah text-white">
        <div aria-hidden="true" className="halftone absolute inset-0 -z-10 [--ht:rgb(255_255_255/0.16)] [--ht-mask:linear-gradient(240deg,#000,transparent_55%)]" />
        <div className="wrap relative pt-12 pb-18">
          {cards.length > 0 && (
            <p className="absolute top-14 right-[max(20px,4vw)] hidden rotate-6 lg:block">
              <span className="grid size-44 place-items-center rounded-full border-[6px] border-arang bg-emas text-center text-arang shadow-[8px_8px_0_var(--color-arang)]">
                <span>
                  <span className="display block text-[76px] leading-[0.8]">{cards.length}</span>
                  <span className="display block text-[20px] leading-none">orang di tim</span>
                </span>
              </span>
            </p>
          )}
          <Link href="/#keluarga" className="inline-block py-2.5 font-semibold underline decoration-emas decoration-2 underline-offset-[6px]">
            Keluarga FABBIS
          </Link>
          <h1 id="judul-bidang" data-fx="slide" className="display mt-8 text-[clamp(64px,16vw,240px)] leading-[0.8] whitespace-nowrap">
            {unit.short_name}
          </h1>
          <div data-fx="reveal" className="mt-7 flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
            {(showFullName || unit.description) && (
              <div className="max-w-[34em] space-y-3 text-[19px] text-[#ffe1dd]">
                {showFullName && <p className="font-bold text-white">{unit.name}.</p>}
                {unit.description.split(/\n\s*\n/).map((para, i) => (
                  <p key={i} className="whitespace-pre-line">
                    {para}
                  </p>
                ))}
              </div>
            )}
            <p className="flex flex-wrap gap-2 text-sm font-semibold">
              {unit.main_duty && <span className="rounded-md bg-emas px-3 py-1.5 text-arang">{unit.main_duty}</span>}
              {period && <span className="rounded-md bg-arang px-3 py-1.5">Periode {period}</span>}
            </p>
          </div>
        </div>
      </section>

      {unit.board.length === 0 && (
        <section className="wrap pt-24">
          <p className="max-w-[560px] rounded-2xl border-2 border-dashed border-garis bg-white/80 p-8 font-semibold">Susunan pengurus {unit.short_name} periode ini segera diumumkan.</p>
        </section>
      )}

      {cards.length > 0 && (
        <section aria-labelledby="judul-orang" className="wrap pt-24">
          <h2 id="judul-orang" className="display mb-10 inline-block -skew-x-6 border-4 border-arang bg-merah px-4 py-1.5 text-[clamp(44px,6vw,80px)] leading-[0.9] text-white shadow-[6px_6px_0_var(--color-arang)]">
            <span className="block skew-x-6">Tim {unit.short_name}</span>
          </h2>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(230px,100%),1fr))] gap-6">
            {cards.map((c, i) => (
              <li key={c.id} data-tilt>
                <FlipCard name={c.name} socials={c.socials} period={period ?? ""}>
                  <HeroCard name={c.name} role={c.role} badge={c.badge} sub={c.sub} photo={c.photo} number={c.number} index={i} period={period ?? ""} sizes="(max-width: 768px) 50vw, 25vw" />
                </FlipCard>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="pt-24" />

      {others.length > 0 && (
        <section aria-labelledby="judul-lain" className="relative isolate overflow-hidden bg-blush">
          <div aria-hidden="true" className="halftone absolute inset-0 -z-10 [--ht:rgb(209_7_0/0.14)] [--ht-mask:linear-gradient(200deg,#000,transparent_50%)]" />
          <div className="wrap py-20">
            <h2 id="judul-lain" className="display mb-8 text-[clamp(40px,5vw,64px)] leading-[0.9]">
              Bidang lainnya
            </h2>
            <UnitTiles units={others} label="Bidang lainnya" />
          </div>
        </section>
      )}
      <ScrollFx />
    </>
  );
}
