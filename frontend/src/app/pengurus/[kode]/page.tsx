import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { HeroCard } from "@/components/hero-card";
import { ScrollFx } from "@/components/scroll-fx";
import { getUnit, units } from "@/lib/sample-data";

export function generateStaticParams() {
  return units.map((u) => ({ kode: u.code }));
}

export async function generateMetadata({ params }: PageProps<"/pengurus/[kode]">): Promise<Metadata> {
  const { kode } = await params;
  const unit = getUnit(kode);
  return { title: unit ? `${unit.name}, ${unit.full_name}` : "Bidang tidak ditemukan" };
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

async function BidangContent({ params }: { params: PageProps<"/pengurus/[kode]">["params"] }) {
  const { kode } = await params;
  const unit = getUnit(kode);
  if (!unit) notFound();

  const leads = unit.members.filter((m) => m.rank !== "anggota");
  const members = unit.members.filter((m) => m.rank === "anggota");
  const others = units.filter((u) => u.code !== unit.code);

  return (
    <>
      <section aria-labelledby="judul-bidang" className="overflow-hidden bg-merah text-white">
        <div className="wrap pt-12 pb-18">
          <Link href="/#pengurus" className="inline-block py-2.5 font-semibold underline decoration-emas decoration-2 underline-offset-[6px]">
            Semua pengurus
          </Link>
          <h1 id="judul-bidang" data-fx="slide" className="display mt-8 text-[clamp(64px,16vw,240px)] leading-[0.8] whitespace-nowrap">
            {unit.name}
          </h1>
          <div data-fx="reveal" className="mt-7 flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
            <p className="max-w-[34em] text-[19px] text-[#ffe1dd]">
              <strong className="text-white">{unit.full_name}.</strong> {unit.description}
            </p>
            <p className="flex flex-wrap gap-2 text-sm font-semibold">
              <span className="rounded-md bg-emas px-3 py-1.5 text-arang">{unit.main_duty}</span>
              <span className="rounded-md bg-arang px-3 py-1.5">Periode [periode]</span>
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="judul-pimpinan" className="wrap pt-24">
        <h2 id="judul-pimpinan" className="display mb-8 inline-block rounded-lg bg-white px-3 py-1 text-[clamp(48px,6vw,88px)] leading-[0.9]">
          Pimpinan
        </h2>
        <div className="grid max-w-[900px] grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-6">
          {leads.map((m, i) => (
            <div key={m.id} data-fx="parallax" data-speed={0.05 * (i + 1)} className={`transition duration-300 hover:-translate-y-1.5 ${i % 2 ? "rotate-[1.5deg]" : "-rotate-[1.5deg]"}`}>
              <HeroCard name={m.name} role={m.position_title} badge={m.position_title.split(" ")[0]} photo={m.photo_url} index={i} size="besar" sizes="(max-width: 768px) 100vw, 33vw" />
            </div>
          ))}
        </div>
      </section>

      {members.length > 0 && (
        <section aria-labelledby="judul-anggota" className="wrap py-24">
          <h2 id="judul-anggota" className="display mb-8 inline-block rounded-lg bg-white px-3 py-1 text-[clamp(48px,6vw,88px)] leading-[0.9]">
            Anggota bidang
          </h2>
          <ul data-fx="stagger" className="grid grid-cols-[repeat(auto-fill,minmax(min(190px,100%),1fr))] gap-5">
            {members.map((m, i) => (
              <li key={m.id} className="transition duration-300 hover:-translate-y-1.5 hover:-rotate-[1.5deg]">
                <HeroCard name={m.name} role={m.position_title} photo={m.photo_url} index={i} size="kecil" period={unit.name} sizes="(max-width: 768px) 50vw, 20vw" />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="judul-lain" className="bg-blush">
        <div className="wrap py-18">
          <h2 id="judul-lain" className="display mb-6 text-[clamp(40px,5vw,64px)] leading-[0.9]">
            Bidang lainnya
          </h2>
          <nav aria-label="Bidang lainnya" data-fx="stagger" className="flex flex-wrap gap-2.5">
            {others.map((u) => (
              <Link key={u.code} href={`/pengurus/${u.code}`} className="inline-flex min-h-12 items-center rounded-full border-[1.5px] border-garis bg-white px-5.5 font-semibold transition hover:border-arang hover:bg-arang hover:text-white">
                {u.name}
              </Link>
            ))}
          </nav>
        </div>
      </section>
      <ScrollFx />
    </>
  );
}
