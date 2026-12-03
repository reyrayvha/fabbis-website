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
      {item.activity_status && <span className="rounded-md bg-white px-2.5 py-0.5 font-semibold text-arang">{ACTIVITY_STATUS_LABEL[item.activity_status]}</span>}
      <time dateTime={item.published_at}>{formatDate(item.published_at)}</time>
    </p>
  );
}

/** Berita utama: foto lebar, judul di atas foto. */
export function NewsFeature({ item }: { item: NewsItem }) {
  const href = `/berita/${item.slug}`;
  return (
    <article data-fx="clip" className="group relative overflow-hidden rounded-[20px]">
      <div className="transition-transform duration-[900ms] group-hover:scale-[1.04]" data-fx="parallax" data-speed="-0.06">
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

export function NewsCard({ item, tone = "gelap" }: { item: NewsItem; tone?: "gelap" | "terang" }) {
  return (
    <article className="group relative overflow-hidden rounded-2xl">
      <div className="transition-transform duration-[900ms] group-hover:scale-[1.05]">
        <Photo src={item.cover_url} alt="" label="Tanpa foto sampul" tone={tone} className="aspect-[4/3]" sizes="(max-width: 768px) 100vw, 50vw" />
      </div>
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-b from-transparent to-arang/90 px-5 pt-16 pb-5 text-white">
        <NewsMeta item={item} />
        <h2 className="display mt-2.5 text-[clamp(30px,3vw,40px)] leading-[0.95]">
          {/* Seluruh kartu bisa diklik lewat tautan judul yang direntangkan. */}
          <Link href={`/berita/${item.slug}`} className="after:absolute after:inset-0">
            {item.title}
          </Link>
        </h2>
      </div>
    </article>
  );
}
