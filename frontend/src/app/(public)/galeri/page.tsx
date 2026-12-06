import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Photo } from "@/components/photo";
import { ScrollFx } from "@/components/scroll-fx";
import { formatDate } from "@/lib/format";
import { serverGet } from "@/lib/server-api";
import type { AlbumItem, Paged } from "@/lib/types";

export const metadata: Metadata = {
  title: "Galeri",
  description: "Foto kegiatan FABBIS: latihan, sparring, kejuaraan, dan acara UKM Bola Basket UIN Sunan Gunung Djati Bandung.",
};

const PER_PAGE = 12;

export default function GaleriPage({ searchParams }: PageProps<"/galeri">) {
  return (
    <>
      <section aria-labelledby="judul-galeri" className="overflow-hidden">
        <div className="wrap pt-20 pb-10">
          <h1 id="judul-galeri" data-fx="slide" className="display text-[clamp(60px,13vw,196px)] leading-[0.82]">
            Galeri
          </h1>
        </div>
      </section>
      <section aria-label="Daftar album" className="rounded-t-[32px] bg-white">
        <div className="wrap pt-10 pb-28">
          <Suspense fallback={<AlbumSkeleton />}>
            <AlbumResults searchParams={searchParams} />
          </Suspense>
        </div>
      </section>
      <ScrollFx />
    </>
  );
}

function pageHref(page: number) {
  return page > 1 ? `/galeri?halaman=${page}` : "/galeri";
}

async function AlbumResults({ searchParams }: { searchParams: PageProps<"/galeri">["searchParams"] }) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.halaman) ? sp.halaman[0] : sp.halaman;
  const page = Math.max(1, Number.parseInt(raw ?? "1", 10) || 1);

  let result: Paged<AlbumItem> | null;
  try {
    result = await serverGet<Paged<AlbumItem>>(`/albums?page=${page}&per_page=${PER_PAGE}`);
  } catch {
    return (
      <div role="alert" className="rounded-2xl border-2 border-merah bg-blush p-6">
        <p className="font-semibold">Galeri sedang tidak bisa dimuat.</p>
        <p className="mt-1 text-abu">Coba muat ulang halaman ini sebentar lagi.</p>
      </div>
    );
  }

  const items = result?.data ?? [];
  const total = result?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));

  if (total === 0) {
    return <p className="rounded-2xl border-2 border-dashed border-garis p-8 font-semibold">Belum ada album. Foto kegiatan FABBIS segera hadir.</p>;
  }
  if (items.length === 0) {
    return (
      <p className="rounded-2xl border-2 border-dashed border-garis p-8">
        Halaman ini kosong.{" "}
        <Link href="/galeri" className="font-semibold text-merah underline">
          Kembali ke halaman 1
        </Link>
      </p>
    );
  }

  return (
    <>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(300px,100%),1fr))] gap-6">
        {items.map((a, i) => (
          <li key={a.slug} data-tilt>
            <Link href={`/galeri/${a.slug}`} className="group komik blok flex h-full flex-col overflow-hidden transition hover:-translate-y-1">
              <div className="relative">
                <Photo src={a.cover_url} alt="" label="" tone={i % 2 ? "terang" : "gelap"} className="aspect-[4/3] transition-transform duration-500 group-hover:scale-[1.03]" sizes="(max-width: 768px) 100vw, 33vw" />
                <span className="absolute right-3 bottom-3 rounded-md bg-arang px-2.5 py-0.5 text-sm font-semibold text-white">{a.photo_count} foto</span>
              </div>
              <div className="flex flex-1 flex-col gap-1 px-4 pt-3 pb-4">
                <h2 className="display text-[26px] leading-tight">{a.title}</h2>
                <p className="text-[14px] text-abu">{formatDate(a.activity_date)}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <nav aria-label="Halaman galeri" className="mt-12 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          {page > 1 ? (
            <Link href={pageHref(page - 1)} className="inline-flex min-h-[52px] items-center rounded-lg border-2 border-arang px-6 font-semibold transition hover:bg-blush">
              Sebelumnya
            </Link>
          ) : (
            <span aria-hidden="true" />
          )}
          <span className="text-[15px] text-abu">
            Halaman {page} dari {pages}
          </span>
          {page < pages ? (
            <Link href={pageHref(page + 1)} className="inline-flex min-h-[52px] items-center rounded-lg bg-merah px-6 font-semibold text-white transition hover:-translate-y-0.5 hover:bg-merah-tua">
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

function AlbumSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat galeri" className="grid grid-cols-[repeat(auto-fill,minmax(min(300px,100%),1fr))] gap-6">
      {[0, 1, 2].map((i) => (
        <div key={i} className="aspect-[4/3] animate-pulse rounded-2xl bg-foto-muda motion-reduce:animate-none" />
      ))}
    </div>
  );
}
