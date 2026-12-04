"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Flip, gsap, useGSAP } from "@/lib/gsap";
import { POSITION_LABEL, type Athlete, type Position } from "@/lib/types";
import { HeroCard } from "./hero-card";

type Filter = "semua" | Position;
const FILTERS: Filter[] = ["semua", "PG", "SG", "SF", "PF", "C"];

/** Grid atlet: filter posisi dengan animasi Flip, kartu miring mengikuti kursor. */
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

  // Kartu sedikit miring mengikuti posisi kursor.
  useGSAP(
    (_, contextSafe) => {
      if (!contextSafe || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const cards = gsap.utils.toArray<HTMLElement>("[data-tilt]");
      const cleanups = cards.map((card) => {
        const rx = gsap.quickTo(card, "rotationX", { duration: 0.4, ease: "power3" });
        const ry = gsap.quickTo(card, "rotationY", { duration: 0.4, ease: "power3" });
        const move = contextSafe((e: PointerEvent) => {
          const r = card.getBoundingClientRect();
          ry(((e.clientX - r.left) / r.width - 0.5) * 14);
          rx(-((e.clientY - r.top) / r.height - 0.5) * 14);
        });
        const leave = contextSafe(() => {
          rx(0);
          ry(0);
        });
        card.addEventListener("pointermove", move);
        card.addEventListener("pointerleave", leave);
        return () => {
          card.removeEventListener("pointermove", move);
          card.removeEventListener("pointerleave", leave);
        };
      });
      return () => cleanups.forEach((c) => c());
    },
    { scope: root },
  );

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
      <ul className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(min(230px,100%),1fr))] gap-6 [perspective:900px]">
        {athletes.map((a, i) => {
          const hidden = !(filter === "semua" || a.position === filter);
          return (
            <li key={a.id} data-atlet hidden={hidden}>
              <div data-tilt className="h-full text-arang [transform-style:preserve-3d]">
                <HeroCard name={a.full_name} role={POSITION_LABEL[a.position]} badge={a.position} sub={a.major} photo={a.photo_url} number={a.jersey_number} index={i} period={period} sizes="(max-width: 768px) 50vw, 25vw" />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
