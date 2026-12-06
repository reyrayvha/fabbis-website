import Link from "next/link";
import { NEWS_FILTERS, newsHref } from "@/lib/news-links";
import { NEWS_TYPE_LABEL, type NewsType } from "@/lib/types";

/** Pilihan jenis berita. Berupa tautan, jadi filter ikut tersimpan di alamat dan bisa dibagikan. */
export function NewsFilter({ active }: { active: NewsType | null }) {
  return (
    <nav aria-label="Saring jenis berita" className="flex flex-wrap gap-2">
      {[null, ...NEWS_FILTERS].map((f) => (
        <Link
          key={f ?? "semua"}
          href={newsHref(f)}
          scroll={false}
          aria-current={active === f ? "page" : undefined}
          className="inline-flex min-h-11 items-center rounded-full border-[1.5px] border-garis bg-white px-4 text-sm font-semibold transition hover:border-arang aria-[current=page]:border-arang aria-[current=page]:bg-arang aria-[current=page]:text-white"
        >
          {f ? NEWS_TYPE_LABEL[f] : "Semua"}
        </Link>
      ))}
    </nav>
  );
}
