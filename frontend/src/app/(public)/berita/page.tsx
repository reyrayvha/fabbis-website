import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { NewsLead, NewsPanels } from "@/components/news-card";
import { NewsFilter } from "@/components/news-list";
import { ScrollFx } from "@/components/scroll-fx";
import { NEWS_FILTERS, newsHref } from "@/lib/news-links";
import { serverGet } from "@/lib/server-api";
import { NEWS_TYPE_LABEL, type NewsItem, type NewsType, type Paged } from "@/lib/types";

export const metadata: Metadata = {
  title: "Berita",
  description: "Kabar terbaru FABBIS: lomba, sparring, dan kegiatan UKM Bola Basket UIN Sunan Gunung Djati Bandung.",
};

const PER_PAGE = 12;

export default function BeritaPage({ searchParams }: PageProps<"/berita">) {
  return (
    <>
      <section aria-labelledby="judul-berita" className="overflow-hidden">
        <div className="wrap pt-20 pb-10">
          <h1 id="judul-berita" data-fx="slide" className="display text-[clamp(60px,13vw,196px)] leading-[0.82]">
            Berita
          </h1>
        </div>
      </section>
      <section aria-label="Daftar berita" className="rounded-t-[32px] bg-white">
        <div className="wrap pt-10 pb-28">
          <Suspense fallback={<NewsSkeleton />}>
            <NewsResults searchParams={searchParams} />
          </Suspense>
        </div>
      </section>
      <ScrollFx />
    </>
  );
}

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

async function NewsResults({ searchParams }: { searchParams: PageProps<"/berita">["searchParams"] }) {
  const sp = await searchParams;
  const jenis = first(sp.jenis);
  const type = NEWS_FILTERS.includes(jenis as NewsType) ? (jenis as NewsType) : null;
  const page = Math.max(1, Number.parseInt(first(sp.halaman) ?? "1", 10) || 1);

  const q = new URLSearchParams({ page: String(page), per_page: String(PER_PAGE) });
  if (type) q.set("type", type);

  let result: Paged<NewsItem> | null;
  try {
    result = await serverGet<Paged<NewsItem>>(`/news?${q}`);
  } catch {
    return (
      <div role="alert" className="rounded-2xl border-2 border-merah bg-blush p-6">
        <p className="font-semibold">Berita sedang tidak bisa dimuat.</p>
        <p className="mt-1 text-abu">Coba muat ulang halaman ini sebentar lagi.</p>
      </div>
    );
  }

  const items = result?.data ?? [];
  const total = result?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  // Berita terbaru jadi panel besar hanya di halaman pertama tanpa saringan.
  const [lead, rest] = page === 1 && !type && items.length > 0 ? [items[0], items.slice(1)] : [null, items];

  if (total === 0) {
    return (
      <>
        <NewsFilter active={type} />
        <p className="mt-6 rounded-2xl border-2 border-dashed border-garis p-8 font-semibold">
          {type ? `Belum ada berita ${NEWS_TYPE_LABEL[type].toLowerCase()}.` : "Belum ada berita. Nantikan kabar dari FABBIS."}
        </p>
      </>
    );
  }

  if (items.length === 0) {
    return (
      <>
        <NewsFilter active={type} />
        <p className="mt-6 rounded-2xl border-2 border-dashed border-garis p-8">
          Halaman ini kosong.{" "}
          <Link href={newsHref(type)} className="font-semibold text-merah underline">
            Kembali ke halaman 1
          </Link>
        </p>
      </>
    );
  }

  return (
    <>
      {lead && (
        <div className="mb-12">
          <NewsLead item={lead} />
        </div>
      )}
      <NewsFilter active={type} />
      {rest.length > 0 && (
        <div className="mt-6">
          <NewsPanels items={rest} />
        </div>
      )}
      {pages > 1 && (
        <nav aria-label="Halaman berita" className="mt-12 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          {page > 1 ? (
            <Link href={newsHref(type, page - 1)} className="inline-flex min-h-[52px] items-center rounded-lg border-2 border-arang px-6 font-semibold transition hover:bg-blush">
              Sebelumnya
            </Link>
          ) : (
            <span aria-hidden="true" />
          )}
          <span className="text-[15px] text-abu">
            Halaman {page} dari {pages}
          </span>
          {page < pages ? (
            <Link href={newsHref(type, page + 1)} className="inline-flex min-h-[52px] items-center rounded-lg bg-merah px-6 font-semibold text-white transition hover:-translate-y-0.5 hover:bg-merah-tua">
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

function NewsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat berita">
      <div className="h-[400px] animate-pulse rounded-[14px] bg-foto-muda motion-reduce:animate-none" />
      <div className="mt-12 grid gap-7 md:grid-cols-3">
        <div className="h-72 animate-pulse rounded-[14px] bg-foto-muda motion-reduce:animate-none md:col-span-2" />
        <div className="h-72 animate-pulse rounded-[14px] bg-foto-muda motion-reduce:animate-none" />
      </div>
    </div>
  );
}
