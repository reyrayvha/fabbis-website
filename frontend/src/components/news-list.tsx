"use client";

import Link from "next/link";
import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { NEWS_FILTERS, newsHref } from "@/lib/news-links";
import { NEWS_TYPE_LABEL, type NewsItem, type NewsType } from "@/lib/types";
import { NewsCard } from "./news-card";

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

/** Kisi kartu berita; kartu muncul berurutan setiap isinya berganti. */
export function NewsGrid({ items }: { items: NewsItem[] }) {
  const grid = useRef<HTMLDivElement>(null);
  const key = items.map((n) => n.slug).join();

  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.from(grid.current?.children ?? [], { y: 40, opacity: 0, rotate: 1.5, duration: 0.6, ease: "back.out(1.4)", stagger: 0.08 });
    },
    { dependencies: [key], scope: grid },
  );

  return (
    <div ref={grid} className="grid grid-cols-[repeat(auto-fit,minmax(min(420px,100%),1fr))] gap-4">
      {items.map((n, i) => (
        <NewsCard key={n.slug} item={n} tone={i % 3 === 2 ? "terang" : "gelap"} />
      ))}
    </div>
  );
}
