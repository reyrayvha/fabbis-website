import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AchievementCard } from "@/components/achievement-card";
import { ScrollFx } from "@/components/scroll-fx";
import { serverGet } from "@/lib/server-api";
import { ACHIEVEMENT_LEVELS, LEVEL_LABEL, type Achievement, type AchievementLevel, type Paged } from "@/lib/types";

export const metadata: Metadata = {
  title: "Prestasi",
  description: "Kejuaraan dan prestasi FABBIS, UKM Bola Basket UIN Sunan Gunung Djati Bandung, dari tingkat kampus sampai nasional.",
};

const PER_PAGE = 12;

type SP = PageProps<"/prestasi">["searchParams"];

function first(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

function href(level: AchievementLevel | null, page = 1) {
  const p = new URLSearchParams();
  if (level) p.set("tingkat", level);
  if (page > 1) p.set("halaman", String(page));
  const q = p.toString();
  return q ? `/prestasi?${q}` : "/prestasi";
}

export default function PrestasiPage({ searchParams }: PageProps<"/prestasi">) {
  return (
    <>
      <section aria-labelledby="judul-prestasi" className="overflow-hidden">
        <div className="wrap pt-20 pb-10">
          <h1 id="judul-prestasi" data-fx="slide" className="display text-[clamp(60px,13vw,196px)] leading-[0.82]">
            Prestasi
          </h1>
        </div>
      </section>
      <section aria-label="Daftar prestasi" className="rounded-t-[32px] bg-white">
        <div className="wrap pt-10 pb-28">
          <Suspense fallback={<ListSkeleton />}>
            <Results searchParams={searchParams} />
          </Suspense>
        </div>
      </section>
      <ScrollFx />
    </>
  );
}

async function Results({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const rawLevel = first(sp.tingkat);
  const level = ACHIEVEMENT_LEVELS.find((l) => l === rawLevel) ?? null;
  const page = Math.max(1, Number.parseInt(first(sp.halaman) ?? "1", 10) || 1);

  let result: Paged<Achievement> | null;
  try {
    const q = new URLSearchParams({ page: String(page), per_page: String(PER_PAGE) });
    if (level) q.set("level", level);
    result = await serverGet<Paged<Achievement>>(`/achievements?${q}`);
  } catch {
    return (
      <div role="alert" className="rounded-2xl border-2 border-merah bg-blush p-6">
        <p className="font-semibold">Prestasi sedang tidak bisa dimuat.</p>
        <p className="mt-1 text-abu">Coba muat ulang halaman ini sebentar lagi.</p>
      </div>
    );
  }
  const items = result?.data ?? [];
  const total = result?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));

  return (
    <>
      <nav aria-label="Saring tingkat" className="mb-8 flex flex-wrap gap-2">
        {[null, ...ACHIEVEMENT_LEVELS].map((l) => (
          <Link
            key={l ?? "semua"}
            href={href(l)}
            aria-current={l === level ? "page" : undefined}
            className="inline-flex min-h-11 items-center rounded-full border-2 border-garis px-4 text-[15px] font-semibold transition-colors hover:border-arang aria-[current=page]:border-arang aria-[current=page]:bg-arang aria-[current=page]:text-white"
          >
            {l ? LEVEL_LABEL[l] : "Semua"}
          </Link>
        ))}
      </nav>

      {total === 0 && (
        <p className="rounded-2xl border-2 border-dashed border-garis p-8 font-semibold">
          {level ? `Belum ada prestasi tingkat ${LEVEL_LABEL[level].toLowerCase()}.` : "Prestasi FABBIS sedang dicatat pengurus."}
        </p>
      )}
      {total > 0 && items.length === 0 && (
        <p className="rounded-2xl border-2 border-dashed border-garis p-8">
          Halaman ini kosong.{" "}
          <Link href={href(level)} className="font-semibold text-merah underline">
            Kembali ke halaman 1
          </Link>
        </p>
      )}
      {items.length > 0 && (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(300px,100%),1fr))] items-start gap-6">
          {items.map((a) => (
            <li key={a.id} data-tilt>
              <AchievementCard item={a} full />
            </li>
          ))}
        </ul>
      )}
      {pages > 1 && (
        <nav aria-label="Halaman prestasi" className="mt-12 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          {page > 1 ? (
            <Link href={href(level, page - 1)} className="inline-flex min-h-[52px] items-center rounded-lg border-2 border-arang px-6 font-semibold transition hover:bg-blush">
              Sebelumnya
            </Link>
          ) : (
            <span aria-hidden="true" />
          )}
          <span className="text-[15px] text-abu">
            Halaman {page} dari {pages}
          </span>
          {page < pages ? (
            <Link href={href(level, page + 1)} className="inline-flex min-h-[52px] items-center rounded-lg bg-merah px-6 font-semibold text-white transition hover:-translate-y-0.5 hover:bg-merah-tua">
              Berikutnya
            </Link>
          ) : (
            <span aria-hidden="true" />
          )}
        </nav>
      )}
    </>
  );
}

function ListSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat prestasi" className="grid grid-cols-[repeat(auto-fill,minmax(min(300px,100%),1fr))] gap-6">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-72 animate-pulse rounded-2xl bg-foto-muda motion-reduce:animate-none" />
      ))}
    </div>
  );
}
