"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Flip, gsap } from "@/lib/gsap";
import { POSITION_LABEL, type Athlete, type Position } from "@/lib/types";
import { FlipCard } from "./flip-card";
import { HeroCard } from "./hero-card";

type Filter = "semua" | Position;
const FILTERS: Filter[] = ["semua", "PG", "SG", "SF", "PF", "C"];

/** Grid atlet: filter posisi dengan animasi Flip. Kartu miring mengikuti kursor lewat data-tilt (ScrollFx). */
export function AthleteGrid({ athletes, period }: { athletes: Athlete[]; period: string }) {
  const root = useRef<HTMLDivElement>(null);
  const flipState = useRef<Flip.FlipState | null>(null);
  const [filter, setFilter] = useState<Filter>("semua");

  const choose = (f: Filter) => {
    if (f === filter) return;
    flipState.current = Flip.getState(root.current?.querySelectorAll("[data-atlet]") ?? []);
    setFilter(f);
  };

  useLayoutEffect(() => {
    const state = flipState.current;
    if (!state) return;
    flipState.current = null;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    Flip.from(state, {
      duration: 0.6,
      ease: "power2.inOut",
      scale: true,
      absolute: true,
      onEnter: (els) => gsap.fromTo(els, { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: 0.5 }),
      onLeave: (els) => gsap.to(els, { opacity: 0, scale: 0.85, duration: 0.4 }),
    });
  }, [filter]);

  const shown = athletes.filter((a) => filter === "semua" || a.position === filter);

  return (
    <div ref={root}>
      <div role="group" aria-label="Saring posisi" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => choose(f)}
            className="min-h-11 rounded-full border-[1.5px] border-white/40 px-4 text-sm font-semibold text-white transition hover:border-white aria-pressed:border-white aria-pressed:bg-white aria-pressed:text-arang"
          >
            {f === "semua" ? "Semua" : POSITION_LABEL[f]}
          </button>
        ))}
      </div>
      <p className="mt-10 text-[15px] text-white/80" aria-live="polite">
        {shown.length} atlet ditampilkan.
      </p>
      <ul className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(min(230px,100%),1fr))] gap-6">
        {athletes.map((a, i) => {
          const hidden = !(filter === "semua" || a.position === filter);
          return (
            <li key={a.id} data-atlet hidden={hidden}>
              <div data-tilt className="h-full text-arang [transform-style:preserve-3d]">
                <FlipCard name={a.full_name} socials={{ instagram: a.instagram, tiktok: a.tiktok }} period={period}>
                  <HeroCard name={a.full_name} role={POSITION_LABEL[a.position]} badge={a.position} sub={a.major} photo={a.photo_url} number={a.jersey_number} index={i} period={period} sizes="(max-width: 768px) 50vw, 25vw" />
                </FlipCard>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
