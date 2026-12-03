"use client";

import { useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { NEWS_TYPE_LABEL, type NewsItem, type NewsType } from "@/lib/types";
import { NewsCard } from "./news-card";

type Filter = "semua" | NewsType;
const FILTERS: Filter[] = ["semua", "lomba", "sparring", "umum"];

/** Daftar berita dengan filter jenis; kartu muncul berurutan setiap filter berganti. */
export function NewsList({ items }: { items: NewsItem[] }) {
  const [filter, setFilter] = useState<Filter>("semua");
  const grid = useRef<HTMLDivElement>(null);
  const shown = items.filter((n) => filter === "semua" || n.type === filter);

  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.from(grid.current?.children ?? [], { y: 40, opacity: 0, rotate: 1.5, duration: 0.6, ease: "back.out(1.4)", stagger: 0.08 });
    },
    { dependencies: [filter], scope: grid },
  );

  return (
    <div>
      <div role="group" aria-label="Saring jenis berita" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className="min-h-11 rounded-full border-[1.5px] border-garis bg-white px-4 text-sm font-semibold transition hover:border-arang aria-pressed:border-arang aria-pressed:bg-arang aria-pressed:text-white"
          >
            {f === "semua" ? "Semua" : NEWS_TYPE_LABEL[f]}
          </button>
        ))}
      </div>
      <div ref={grid} className="mt-6 grid grid-cols-[repeat(auto-fit,minmax(min(420px,100%),1fr))] gap-4">
        {shown.map((n, i) => (
          <NewsCard key={n.slug} item={n} tone={i % 3 === 2 ? "terang" : "gelap"} />
        ))}
      </div>
      {shown.length === 0 && <p className="mt-6 rounded-2xl bg-white p-6">Belum ada berita jenis ini.</p>}
    </div>
  );
}
