"use client";

import { useState } from "react";
import type { FamilyCard, FamilyFilter } from "@/lib/family";
import { CardCarousel } from "./card-carousel";

/**
 * Keluarga FABBIS: tombol saring (Semua, Atlet, tiap unit) lalu deret kartu yang bisa digeser.
 * Ganti saringan memasang ulang deret (key), supaya ukuran geser dihitung ulang dan kartu masuk lagi.
 */
export function FamilySection({ cards, filters, period }: { cards: FamilyCard[]; filters: FamilyFilter[]; period: string }) {
  const [active, setActive] = useState("semua");
  const filter = filters.find((f) => f.key === active) ?? filters[0];
  const shown = active === "semua" ? cards : cards.filter((c) => c.groups.includes(active));

  return (
    <>
      <div role="group" aria-label="Saring keluarga FABBIS" className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f.key}
            type="button"
            aria-pressed={active === f.key}
            onClick={() => setActive(f.key)}
            className="min-h-11 rounded-full border-[1.5px] border-arang/25 bg-white px-4 text-[15px] font-semibold transition hover:border-arang aria-pressed:border-arang aria-pressed:bg-arang aria-pressed:text-white"
          >
            {f.label}
          </button>
        ))}
      </div>
      <p aria-live="polite" className="sr-only">
        {shown.length} orang ditampilkan.
      </p>
      <div className="mt-4">
        <CardCarousel key={active} cards={shown} period={period} more={{ href: filter.href, label: filter.linkLabel }} />
      </div>
    </>
  );
}
