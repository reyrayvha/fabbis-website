import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, cache } from "react";
import { NewsCaption } from "@/components/news-card";
import { CommentsSkeleton, NewsComments } from "@/components/news-comments";
import { Photo } from "@/components/photo";
import { ShareButtons } from "@/components/share-buttons";
import { excerpt, formatDate, paragraphs } from "@/lib/format";
import { serverGet } from "@/lib/server-api";
import type { NewsDetail } from "@/lib/types";

/** Paragraf pertama mendapat huruf awal besar bila dimulai huruf (bukan tanda baca atau angka). */
const DROP_CAP = /^\p{L}/u;

// Satu permintaan ke backend dipakai bersama oleh metadata dan isi halaman.
const getNews = cache((slug: string) => serverGet<NewsDetail>(`/news/${encodeURIComponent(slug)}`));

export async function generateMetadata({ params }: PageProps<"/berita/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const news = await getNews(slug).catch(() => null);
  if (!news) return { title: "Berita" };
  const description = excerpt(news.body);
  return {
    title: news.title,
    description,
    openGraph: {
      type: "article",
      title: news.title,
      description,
      publishedTime: news.published_at,
      images: news.cover_url ? [news.cover_url] : undefined,
    },
  };
}

export default function BeritaDetailPage({ params }: PageProps<"/berita/[slug]">) {
  return (
    <Suspense fallback={<ArticleSkeleton />}>
      <Article params={params} />
    </Suspense>
  );
}

async function Article({ params }: { params: PageProps<"/berita/[slug]">["params"] }) {
  const { slug } = await params;
  let news: NewsDetail | null;
  try {
    news = await getNews(slug);
  } catch {
    return (
      <div className="wrap py-24">
        <div role="alert" className="max-w-[640px] rounded-2xl border-2 border-merah bg-blush p-6">
          <p className="font-semibold">Berita sedang tidak bisa dimuat.</p>
          <p className="mt-1 text-abu">Coba muat ulang halaman ini sebentar lagi.</p>
        </div>
      </div>
    );
  }
  if (!news) notFound();

  const edited = news.updated_at.slice(0, 10) !== news.published_at.slice(0, 10);

  return (
    <article>
      <header className="wrap pt-12 pb-10">
        <Link href="/berita" className="inline-block rounded-md bg-white/85 px-2 py-1 text-[15px] font-semibold hover:underline">
          ← Semua berita
        </Link>
        <div className="mt-8 max-w-[1100px]">
          <NewsCaption item={news} />
          <h1 className="display mt-5 text-[clamp(44px,7vw,100px)] leading-[0.88] text-balance">{news.title}</h1>
        </div>
      </header>

      <div className="rounded-t-[32px] bg-white">
        <div className="wrap pt-10 pb-28">
          {news.cover_url && (
            <div className="komik blok mx-auto max-w-[1100px] overflow-hidden">
              <Photo src={news.cover_url} alt={`Foto sampul berita ${news.title}`} label="" className="aspect-[16/9] max-h-[70vh] w-full" sizes="(max-width: 1200px) 100vw, 1100px" />
            </div>
          )}
          <div className="mx-auto mt-12 max-w-[68ch]">
            <div className="space-y-6 text-[18px] leading-[1.75]">
              {paragraphs(news.body).map((p, i) =>
                i === 0 && DROP_CAP.test(p) ? (
                  <p key={i} className="whitespace-pre-line">
                    {/* Huruf awal besar hanya bila paragraf dimulai huruf; ::first-letter ikut mengambil tanda baca seperti "(". */}
                    <span className="display float-left mt-1.5 mr-2.5 text-[74px] leading-[0.75] text-merah">{p[0]}</span>
                    {p.slice(1)}
                  </p>
                ) : (
                  <p key={i} className="whitespace-pre-line">
                    {p}
                  </p>
                ),
              )}
            </div>
            {edited && <p className="mt-8 text-[14px] text-abu">Diperbarui {formatDate(news.updated_at)}.</p>}
            <ShareButtons title={news.title} className="mt-12" />
            <Suspense fallback={<CommentsSkeleton />}>
              <NewsComments slug={news.slug} />
            </Suspense>
          </div>
        </div>
      </div>
    </article>
  );
}

function ArticleSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat berita" className="wrap py-14">
      <div className="h-6 w-40 animate-pulse rounded bg-foto-muda motion-reduce:animate-none" />
      <div className="mt-10 h-24 max-w-[900px] animate-pulse rounded-xl bg-foto-muda motion-reduce:animate-none" />
      <div className="mt-10 aspect-[16/9] animate-pulse rounded-[20px] bg-foto-muda motion-reduce:animate-none" />
    </div>
  );
}
