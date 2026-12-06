import type { Metadata } from "next";
import { Suspense } from "react";
import { AlumniJoin } from "@/components/alumni-join";
import { MessageBalloon } from "@/components/message-balloon";
import { MessageForm } from "@/components/message-form";
import { ScrollFx } from "@/components/scroll-fx";
import { serverGet } from "@/lib/server-api";
import type { AlumniList, AlumniPerson, PublicMessage } from "@/lib/types";

export const metadata: Metadata = {
  title: "Alumni",
  description: "Demisioner dan alumni FABBIS, UKM Bola Basket UIN Sunan Gunung Djati Bandung, per angkatan.",
};

export default function AlumniPage() {
  return (
    <>
      <section aria-labelledby="judul-alumni" className="overflow-hidden">
        <div className="wrap pt-20 pb-10">
          <h1 id="judul-alumni" data-fx="slide" className="display text-[clamp(60px,13vw,196px)] leading-[0.82]">
            Alumni
          </h1>
          <p className="mt-6 max-w-[52ch] text-[19px]">Sekali FABBIS, tetap keluarga. Mereka yang pernah bermain dan mengurus FABBIS, dari angkatan ke angkatan.</p>
          <div className="mt-10 max-w-[880px]">
            <AlumniJoin />
          </div>
        </div>
      </section>
      <section aria-label="Daftar demisioner dan alumni" className="rounded-t-[32px] bg-white">
        <div className="wrap pt-10 pb-28">
          <Suspense fallback={<ListSkeleton />}>
            <AlumniResults />
          </Suspense>
        </div>
      </section>
      <section id="pesan" aria-labelledby="judul-pesan" className="scroll-mt-20 border-t-[6px] border-arang bg-blush">
        <div className="wrap pt-20 pb-28">
          <h2 id="judul-pesan" data-fx="slide" className="display text-[clamp(48px,8vw,104px)] leading-[0.9]">
            Pesan dan kesan
          </h2>
          <div className="mt-8">
            <MessageForm />
          </div>
          <Suspense fallback={<ListSkeleton />}>
            <MessageWall />
          </Suspense>
        </div>
      </section>
      <ScrollFx />
    </>
  );
}

/** Kelompokkan per angkatan; urutan dari backend (angkatan terbaru dulu, kosong di akhir) dipertahankan. */
function byCohort(people: AlumniPerson[]) {
  const groups: { cohort: number | null; people: AlumniPerson[] }[] = [];
  for (const p of people) {
    const last = groups.at(-1);
    if (last && last.cohort === p.cohort_year) last.people.push(p);
    else groups.push({ cohort: p.cohort_year, people: [p] });
  }
  return groups;
}

async function AlumniResults() {
  let result: AlumniList | null;
  try {
    result = await serverGet<AlumniList>("/alumni");
  } catch {
    return (
      <div role="alert" className="rounded-2xl border-2 border-merah bg-blush p-6">
        <p className="font-semibold">Daftar alumni sedang tidak bisa dimuat.</p>
        <p className="mt-1 text-abu">Coba muat ulang halaman ini sebentar lagi.</p>
      </div>
    );
  }
  const demisioner = result?.demisioner ?? [];
  const alumni = result?.alumni ?? [];

  if (demisioner.length === 0 && alumni.length === 0) {
    return <p className="rounded-2xl border-2 border-dashed border-garis p-8 font-semibold">Daftar alumni sedang disusun pengurus.</p>;
  }

  return (
    <div className="space-y-16">
      {demisioner.length > 0 && (
        <section aria-labelledby="judul-demisioner">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h2 id="judul-demisioner" className="display text-[clamp(40px,6vw,64px)] leading-none">
              Demisioner
            </h2>
            <p className="text-abu">Pengurus yang baru menyelesaikan masa jabatannya.</p>
          </div>
          <ul className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(min(240px,100%),1fr))] gap-4">
            {demisioner.map((p, i) => (
              <li key={`${p.full_name}-${i}`} data-fx="rise" className="komik blok flex flex-col gap-1 px-4 py-3 text-arang" style={{ background: "var(--color-emas)" }}>
                <span className="display text-[24px] leading-tight">{p.full_name}</span>
                <span className="text-[14px] font-semibold">{p.cohort_year ? `Angkatan ${p.cohort_year}` : "Angkatan belum tercatat"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {alumni.length > 0 && (
        <section aria-labelledby="judul-daftar-alumni">
          <h2 id="judul-daftar-alumni" className="display text-[clamp(40px,6vw,64px)] leading-none">
            Per angkatan
          </h2>
          <div className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(min(280px,100%),1fr))] gap-6">
            {byCohort(alumni).map((g) => (
              <section key={g.cohort ?? "tanpa"} aria-label={g.cohort ? `Angkatan ${g.cohort}` : "Angkatan belum tercatat"} data-fx="rise" className="komik blok overflow-hidden">
                <h3 className="display bg-arang px-4 py-2 text-[26px] text-white">{g.cohort ? `Angkatan ${g.cohort}` : "Angkatan belum tercatat"}</h3>
                <ul className="divide-y divide-garis px-4 py-2">
                  {g.people.map((p, i) => {
                    const extra = [p.domicile, p.occupation].filter(Boolean).join(" · ");
                    return (
                      <li key={`${p.full_name}-${i}`} className="py-1.5">
                        <span className="block font-semibold">{p.full_name}</span>
                        {extra && <span className="block text-[14px] text-abu">{extra}</span>}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/** Semua pesan yang tampil, terbaru dulu, sebagai dinding balon kata. */
async function MessageWall() {
  let messages: PublicMessage[];
  try {
    messages = (await serverGet<{ data: PublicMessage[] }>("/alumni-messages"))?.data ?? [];
  } catch {
    return <p className="mt-12 text-abu">Pesan sedang tidak bisa dimuat.</p>;
  }
  if (messages.length === 0) return null;
  return (
    <ul className="mt-16 columns-[300px] gap-8">
      {messages.map((m, i) => (
        <li key={m.id} className="mb-10 break-inside-avoid">
          <MessageBalloon m={m} index={i} />
        </li>
      ))}
    </ul>
  );
}

function ListSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat alumni" className="grid grid-cols-[repeat(auto-fill,minmax(min(280px,100%),1fr))] gap-6">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-48 animate-pulse rounded-2xl bg-foto-muda motion-reduce:animate-none" />
      ))}
    </div>
  );
}
