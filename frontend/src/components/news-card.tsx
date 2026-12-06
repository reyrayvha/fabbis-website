import Link from "next/link";
import { formatDate } from "@/lib/format";
import { ACTIVITY_STATUS_LABEL, NEWS_TYPE_LABEL, type NewsItem } from "@/lib/types";
import { Photo } from "./photo";

type Meta = Pick<NewsItem, "type" | "activity_status" | "published_at">;

/** Kotak narasi komik: kotak emas bergaris arang berisi jenis berita, status kegiatan, dan tanggal. */
export function NewsCaption({ item, withStatus = true, className = "" }: { item: Meta; withStatus?: boolean; className?: string }) {
  return (
    <p className={`inline-flex flex-wrap items-center gap-x-2 border-[3px] border-arang bg-emas px-2.5 py-1 text-[13px] font-bold tracking-wide text-arang uppercase shadow-[3px_3px_0_var(--color-arang)] ${className}`}>
      <span>{NEWS_TYPE_LABEL[item.type]}</span>
      {withStatus && item.activity_status && (
        <>
          <span aria-hidden="true">·</span>
          <span>{ACTIVITY_STATUS_LABEL[item.activity_status]}</span>
        </>
      )}
      <span aria-hidden="true">·</span>
      <time dateTime={item.published_at}>{formatDate(item.published_at)}</time>
    </p>
  );
}

function CommentCount({ n }: { n: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[15px] font-semibold">
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round">
        <path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.2A8 8 0 1 1 20 12Z" />
      </svg>
      {n}
      <span className="sr-only">komentar</span>
    </span>
  );
}

/** Panel besar berita terbaru: foto lebar di kiri, kotak narasi emas di kanan. Teks tidak menimpa foto. */
export function NewsLead({ item, level = 2 }: { item: NewsItem; level?: 2 | 3 }) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <article className="komik blok group relative grid overflow-hidden transition duration-300 hover:-translate-y-1 md:grid-cols-[1.35fr_1fr]">
      {/* Foto juga membuka berita. Tautan kedua ini dilewati keyboard dan pembaca layar (sudah ada di judul). */}
      <Link href={`/berita/${item.slug}`} tabIndex={-1} aria-hidden="true" className="komik-foto block md:border-r-4 md:border-b-0">
        <Photo src={item.cover_url} alt="" label="Tanpa foto sampul" className="aspect-[16/10] transition-transform duration-700 group-hover:scale-[1.03] md:aspect-auto md:h-full md:min-h-[400px]" sizes="(max-width: 768px) 100vw, 60vw" />
      </Link>
      <div className="relative isolate flex flex-col gap-4 bg-emas p-6 text-arang md:p-8">
        <div aria-hidden="true" className="halftone absolute inset-0 -z-10 [--ht:rgb(209_7_0/0.18)] [mask-image:linear-gradient(200deg,#000,transparent_60%)]" />
        <NewsCaption item={item} className="self-start bg-white" />
        {/* Judul tanpa "relative": area klik tautan (after) menutup seluruh kolom ini. */}
        <Heading className="display text-[clamp(34px,3.8vw,54px)] leading-[0.92] text-balance">
          <Link href={`/berita/${item.slug}`} className="after:absolute after:inset-0 after:z-10">
            {item.title}
          </Link>
        </Heading>
        {item.excerpt && <p className="line-clamp-4 text-[17px] leading-relaxed">{item.excerpt}</p>}
        <div className="mt-auto flex items-center justify-between gap-4 pt-2">
          <span aria-hidden="true" className="inline-flex min-h-12 items-center border-[3px] border-arang bg-arang px-5 font-bold text-white transition group-hover:bg-merah">
            Baca berita →
          </span>
          <CommentCount n={item.comment_count} />
        </div>
      </div>
    </article>
  );
}

/** Panel komik satu berita: foto dengan kotak narasi di pojok, judul, cuplikan 2 baris, jumlah komentar. */
export function NewsPanel({ item, wide = false, level = 2 }: { item: NewsItem; wide?: boolean; level?: 2 | 3 }) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <article className="komik blok group relative flex h-full flex-col overflow-hidden transition duration-300 hover:-translate-y-1">
      <div className="komik-foto relative">
        <Photo src={item.cover_url} alt="" label="Tanpa foto sampul" tone="terang" className={`${wide ? "aspect-[16/8]" : "aspect-[4/3]"} transition-transform duration-700 group-hover:scale-[1.04]`} sizes={wide ? "(max-width: 768px) 100vw, 66vw" : "(max-width: 768px) 100vw, 33vw"} />
        <NewsCaption item={item} withStatus={false} className="absolute top-3 left-3 z-10" />
      </div>
      <div className="flex flex-1 flex-col gap-2 px-5 pt-4 pb-4">
        <Heading className={`display leading-[0.95] text-balance ${wide ? "text-[clamp(30px,3vw,40px)]" : "text-[clamp(26px,2.4vw,32px)]"}`}>
          <Link href={`/berita/${item.slug}`} className="transition-colors after:absolute after:inset-0 group-hover:text-merah">
            {item.title}
          </Link>
        </Heading>
        {item.excerpt && <p className="line-clamp-2 text-[15px] leading-relaxed text-abu">{item.excerpt}</p>}
        <div className="mt-auto flex items-center justify-between pt-2 text-arang">
          <span aria-hidden="true" className="text-[15px] font-bold text-merah">
            Baca →
          </span>
          <CommentCount n={item.comment_count} />
        </div>
      </div>
    </article>
  );
}

/**
 * Halaman komik: panel berselang-seling (lebar-sempit, lalu sempit-lebar) seperti satu halaman komik.
 * Di ponsel satu kolom.
 */
export function NewsPanels({ items, level = 2 }: { items: NewsItem[]; level?: 2 | 3 }) {
  return (
    <ul className="grid gap-7 md:grid-cols-3">
      {items.map((n, i) => {
        // Pola per empat panel: baris lebar-sempit, lalu sempit-lebar. Panel yang sendirian di baris terakhir dibuat penuh.
        const alone = i === items.length - 1 && (i % 4 === 0 || i % 4 === 2);
        const wide = i % 4 === 0 || i % 4 === 3;
        return (
          <li key={n.slug} data-tilt className={alone ? "md:col-span-3" : wide ? "md:col-span-2" : ""}>
            <NewsPanel item={n} wide={wide || alone} level={level} />
          </li>
        );
      })}
    </ul>
  );
}
