import Link from "next/link";
import { formatDate } from "@/lib/format";
import { ACTIVITY_STATUS_LABEL, NEWS_TYPE_LABEL, type NewsItem } from "@/lib/types";
import { Photo } from "./photo";

const TYPE_STYLE: Record<NewsItem["type"], string> = {
  lomba: "bg-merah text-white",
  sparring: "bg-arang text-white",
  umum: "bg-emas text-arang",
};

export function NewsMeta({ item }: { item: NewsItem }) {
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
      <span className={`rounded-md px-2.5 py-0.5 font-semibold ${TYPE_STYLE[item.type]}`}>{NEWS_TYPE_LABEL[item.type]}</span>
      {item.activity_status && <span className="rounded-md border border-arang/25 bg-white px-2.5 py-0.5 font-semibold text-arang">{ACTIVITY_STATUS_LABEL[item.activity_status]}</span>}
      <time dateTime={item.published_at}>{formatDate(item.published_at)}</time>
    </p>
  );
}

/**
 * Berita utama: foto lebar, judul di atas foto.
 * Tanpa efek scroll data-fx: kartu ini dimuat belakangan (Suspense), jadi efek yang dipasang saat halaman hidup
 * tidak mengenainya dan malah membuat atribut HTML berbeda dengan hasil server.
 */
export function NewsFeature({ item }: { item: NewsItem }) {
  const href = `/berita/${item.slug}`;
  return (
    <article className="group relative overflow-hidden rounded-[20px]">
      <div className="transition-transform duration-[900ms] group-hover:scale-[1.04]">
        <Photo src={item.cover_url} alt="" label="Berita tanpa foto sampul" className="aspect-[16/8] min-h-[420px]" sizes="100vw" />
      </div>
      <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-x-10 gap-y-5 bg-gradient-to-b from-transparent to-arang/90 px-[clamp(20px,4vw,48px)] pt-24 pb-[clamp(20px,4vw,40px)] text-white">
        <div className="min-w-0 flex-[1_1_420px]">
          <NewsMeta item={item} />
          <h3 className="display mt-3.5 text-[clamp(40px,4.6vw,68px)] leading-[0.9]">
            <Link href={href}>{item.title}</Link>
          </h3>
        </div>
        <Link href={href} aria-hidden="true" tabIndex={-1} className="inline-flex min-h-[52px] items-center rounded-lg bg-white px-7 font-semibold text-arang transition hover:-translate-y-0.5 hover:bg-emas">
          Baca berita
        </Link>
      </div>
    </article>
  );
}

/** Kartu komik satu berita: foto di atas, label dan judul di panel putih. Seluruh kartu bisa diklik. */
export function NewsCard({ item, level = 2 }: { item: NewsItem; level?: 2 | 3 }) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <article className="komik blok group relative flex h-full flex-col overflow-hidden transition duration-300 hover:-translate-y-1">
      <div className="komik-foto">
        <Photo src={item.cover_url} alt="" label="Tanpa foto sampul" tone="terang" className="aspect-[16/10] transition-transform duration-[900ms] group-hover:scale-[1.04]" sizes="(max-width: 768px) 100vw, 33vw" />
      </div>
      <div className="flex flex-1 flex-col gap-3 px-5 pt-4 pb-5">
        <NewsMeta item={item} />
        <Heading className="display text-[clamp(28px,2.6vw,34px)] leading-[0.95]">
          {/* Seluruh kartu bisa diklik lewat tautan judul yang direntangkan. */}
          <Link href={`/berita/${item.slug}`} className="transition-colors after:absolute after:inset-0 group-hover:text-merah">
            {item.title}
          </Link>
        </Heading>
        <span aria-hidden="true" className="mt-auto pt-1 text-[15px] font-semibold text-merah">
          Baca berita →
        </span>
      </div>
    </article>
  );
}
