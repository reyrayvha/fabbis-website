"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { formatDate } from "@/lib/format";
import { gsap, MOTION_OK, ScrollTrigger, useGSAP } from "@/lib/gsap";
import type { GalleryHighlight } from "@/lib/types";
import { Photo } from "./photo";
import { ArrowButton, PhotoViewer } from "./photo-viewer";

/** Jarak scroll (px) untuk menggeser satu foto ke tengah. */
const STEP = 300;

/**
 * Galeri coverflow: foto tengah besar, foto samping mengecil dan miring 3D.
 * Bagiannya dipaku (pin) selama scroll memutar foto satu per satu.
 * Tanpa JS, bila gerak dikurangi, atau bila hanya ada satu foto: deretan foto biasa yang bisa digeser (scroll-snap).
 * Klik foto membukanya layar penuh (PhotoViewer); saat ditutup, galeri pindah ke foto terakhir yang dilihat.
 */
export function GalleryCoverflow({ items }: { items: GalleryHighlight[] }) {
  const root = useRef<HTMLDivElement>(null);
  const goToRef = useRef<((i: number) => void) | null>(null);
  const [active, setActive] = useState(0);
  const [cover, setCover] = useState(false);
  const [view, setView] = useState<number | null>(null);
  const lastView = useRef(0);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const stage = root.current?.querySelector<HTMLElement>(".cf-stage");
        const section = root.current?.closest("section");
        if (!stage || !section) return;
        const cards = gsap.utils.toArray<HTMLElement>(".cf-card", stage);
        const last = cards.length - 1;
        // Satu foto tidak perlu diputar (dan jarak scroll-nya akan nol).
        if (last < 1) return;

        stage.dataset.mode = "cover";
        setCover(true);

        const layout = (pos: number) => {
          const w = cards[0].offsetWidth;
          cards.forEach((card, i) => {
            const d = i - pos;
            const a = Math.abs(d);
            const s = Math.sign(d);
            // Tiap kartu berperspektif sendiri (tanpa ruang 3D bersama), jadi urutan tumpuk mengikuti
            // zIndex: foto tengah selalu di depan dan tidak terpotong kartu samping yang miring.
            gsap.set(card, {
              x: s * (Math.min(a, 1) * w * 0.66 + Math.max(a - 1, 0) * w * 0.3),
              transformPerspective: 1400,
              rotationY: -s * Math.min(a, 1) * 40,
              scale: 1 - Math.min(a, 1) * 0.14 - Math.max(Math.min(a, 3) - 1, 0) * 0.07,
              autoAlpha: a > 3.5 ? 0 : 1 - Math.max(a - 2.5, 0), // 0 juga menyembunyikan dari fokus keyboard
              zIndex: 1000 - Math.round(a * 100),
            });
            const shade = card.querySelector<HTMLElement>(".cf-shade");
            if (shade) shade.style.opacity = String(Math.min(a, 1) * 0.55);
            // Label album hanya di foto tengah; di samping sudah ada di bawah galeri.
            const label = card.querySelector<HTMLElement>(".cf-label");
            if (label) label.style.opacity = String(1 - Math.min(a * 2, 1));
          });
        };

        const state = { pos: 0 };
        layout(0);
        const tween = gsap.to(state, {
          pos: last,
          ease: "none",
          onUpdate: () => {
            layout(state.pos);
            setActive(Math.round(state.pos));
          },
          scrollTrigger: { trigger: section, start: "top top", end: `+=${last * STEP}`, pin: true, scrub: 0.6 },
        });
        const st = tween.scrollTrigger as ScrollTrigger;

        // Klik/tombol: gulir halaman ke titik foto itu, jadi scroll dan galeri selalu sejalan.
        goToRef.current = (i: number) => {
          const target = Math.max(0, Math.min(last, i));
          window.scrollTo({ top: st.start + (target / last) * (st.end - st.start), behavior: "smooth" });
        };
        const onResize = () => layout(state.pos);
        window.addEventListener("resize", onResize);

        return () => {
          window.removeEventListener("resize", onResize);
          delete stage.dataset.mode;
          goToRef.current = null;
          setCover(false);
        };
      });
    },
    { scope: root },
  );

  const goTo = (i: number) => goToRef.current?.(i);
  const current = items[active];
  const open = (i: number) => {
    lastView.current = i;
    setView(i);
  };
  const viewerPhotos = items.map((p) => ({
    url: p.url,
    alt: p.caption ?? `${p.album_title}, ${formatDate(p.activity_date)}`,
    caption: p.caption,
    link: { href: `/galeri/${p.album_slug}`, label: `${p.album_title}, ${formatDate(p.activity_date)}` },
  }));

  return (
    <div ref={root} className="[--cf-w:clamp(230px,42vw,560px)]">
      <div
        className="cf-stage"
        role="group"
        aria-roledescription="galeri"
        aria-label="Foto kegiatan FABBIS"
        onKeyDown={(e) => {
          if (!cover) return;
          if (e.key === "ArrowRight") goTo(active + 1);
          if (e.key === "ArrowLeft") goTo(active - 1);
        }}
      >
        {items.map((p, i) => (
          <button
            key={p.id}
            type="button"
            className="cf-card group text-left"
            aria-label={`Buka foto ${i + 1} dari ${items.length}: ${p.caption ?? p.album_title}`}
            aria-current={cover && i === active ? "true" : undefined}
            onClick={() => open(i)}
          >
            <span className="relative block overflow-hidden rounded-[18px] border-[5px] border-white shadow-[0_40px_70px_-30px_rgb(0_0_0/0.8)]">
              <Photo
                src={p.url}
                alt={p.caption ?? `${p.album_title}, ${formatDate(p.activity_date)}`}
                label=""
                tone={i % 2 ? "terang" : "gelap"}
                className="aspect-[4/3]"
                sizes="(max-width: 768px) 60vw, 560px"
              />
              <span className="cf-shade pointer-events-none absolute inset-0 bg-arang opacity-0" />
              <span className="cf-label absolute bottom-3 left-3 rounded-md bg-merah px-2.5 py-0.5 text-sm font-semibold text-white">{p.album_title}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <p aria-live="polite" className="text-[#e9dcda]">
          <span className="display mr-3 text-[34px] leading-none text-white">
            {String(active + 1).padStart(2, "0")}
            <span className="text-arang-3"> / {String(items.length).padStart(2, "0")}</span>
          </span>
          {cover && current ? (
            <Link href={`/galeri/${current.album_slug}`} className="font-semibold text-white underline decoration-merah decoration-2 underline-offset-4 hover:decoration-white">
              {current.album_title}, {formatDate(current.activity_date)}
            </Link>
          ) : items.length > 1 ? (
            "Geser untuk melihat foto lainnya"
          ) : null}
        </p>
        {cover && (
          <div className="flex gap-3">
            <ArrowButton dir="prev" label="Foto sebelumnya" onClick={() => goTo(active - 1)} disabled={active === 0} />
            <ArrowButton dir="next" label="Foto berikutnya" onClick={() => goTo(active + 1)} disabled={active === items.length - 1} />
          </div>
        )}
      </div>

      <PhotoViewer
        photos={viewerPhotos}
        index={view}
        onIndex={(i) => {
          lastView.current = i;
          setView(i);
        }}
        onClose={() => {
          setView(null);
          goTo(lastView.current);
        }}
      />
    </div>
  );
}
