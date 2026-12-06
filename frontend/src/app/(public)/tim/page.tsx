import type { Metadata } from "next";
import { Suspense } from "react";
import { FlipCard } from "@/components/flip-card";
import { HeroCard } from "@/components/hero-card";
import { ScrollFx } from "@/components/scroll-fx";
import { loadAthletes } from "@/lib/athletes";
import { buildFamily } from "@/lib/family";
import { loadOrganization } from "@/lib/organization";

export const metadata: Metadata = { title: "Tim FABBIS" };

// Atlet dan pengurus tidak dibedakan: satu kisi kartu, satu orang satu kartu (docs/DECISIONS.md).
async function loadFamily() {
  const [athletes, org] = await Promise.all([loadAthletes(), loadOrganization()]);
  if (!athletes && !org) return null;
  return { period: athletes?.period ?? org?.period ?? "", cards: buildFamily(athletes?.data ?? [], org?.units ?? []) };
}

async function PeriodName() {
  const period = (await loadFamily())?.period;
  return period ? <span className="text-merah"> {period}</span> : null;
}

async function FamilyGrid() {
  const family = await loadFamily();
  if (!family) return <p className="rounded-2xl border border-white/30 p-8 text-white/80">Tim FABBIS sedang tidak bisa dimuat. Coba lagi sebentar.</p>;
  if (family.cards.length === 0) return <p className="rounded-2xl border border-dashed border-white/40 p-8 font-semibold">Tim FABBIS periode ini segera diumumkan.</p>;
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(230px,100%),1fr))] gap-6">
      {family.cards.map((c, i) => (
        <li key={c.id}>
          <div data-tilt className="h-full text-arang [transform-style:preserve-3d]">
            <FlipCard name={c.name} socials={c.socials} period={family.period}>
              <HeroCard name={c.name} role={c.role} badge={c.badge} sub={c.sub} photo={c.photo} number={c.number} index={i} period={family.period} sizes="(max-width: 768px) 50vw, 25vw" />
            </FlipCard>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function TimPage() {
  return (
    <>
      <section aria-labelledby="judul-tim" className="overflow-hidden bg-arang/92 text-white">
        <div className="wrap pt-20 pb-28">
          <h1 id="judul-tim" data-fx="slide" className="display text-[clamp(52px,11vw,176px)] leading-[0.82]">
            Tim
            <Suspense fallback={null}>
              <PeriodName />
            </Suspense>
          </h1>
          <div className="mt-10">
            <Suspense fallback={<p className="text-white/80">Memuat Tim FABBIS…</p>}>
              <FamilyGrid />
            </Suspense>
          </div>
        </div>
      </section>
      <ScrollFx />
    </>
  );
}
