"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Draggable, gsap, MOTION_OK, useGSAP } from "@/lib/gsap";
import type { FamilyCard } from "@/lib/family";
import { FlipCard } from "./flip-card";
import { HeroCard } from "./hero-card";

/** Ruang untuk bayangan komik kartu (8 px) ditambah sedikit jarak di ujung deretan. */
const SHADOW_ROOM = 12;

/**
 * Deret kartu komik (atlet dan pengurus) yang bisa digeser: seret (mouse) atau swipe (sentuh), dengan inersia,
 * berhenti tepat di kartu. Kartu miring mengikuti kecepatan geser. Tombol panah dan keyboard juga bisa.
 * Tanpa JS: deret biasa yang bisa digulir mendatar.
 */
export function CardCarousel({ cards: people, period, more }: { cards: FamilyCard[]; period: string; more: { href: string; label: string } }) {
  const root = useRef<HTMLDivElement>(null);
  const goRef = useRef<((i: number) => void) | null>(null);
  // Indeks aktif juga disimpan di ref supaya klik beruntun memakai nilai terbaru, bukan nilai render sebelumnya.
  const activeRef = useRef(0);
  const [active, setActiveState] = useState(0);
  const setActive = (i: number) => {
    activeRef.current = i;
    setActiveState(i);
  };
  const [ready, setReady] = useState(false);
  const [count, setCount] = useState(people.length);

  useGSAP(
    () => {
      const viewport = root.current?.querySelector<HTMLElement>(".car-viewport");
      const track = root.current?.querySelector<HTMLElement>(".car-track");
      if (!viewport || !track) return;
      const cards = gsap.utils.toArray<HTMLElement>(".car-card", track);
      const motion = window.matchMedia(MOTION_OK).matches;

      let snaps: number[] = [];
      const measure = () => {
        // Batas paling kiri: kartu terakhir berhenti di dalam padding kanan, bayangan kartunya (8 px) ikut terlihat.
        const pad = getComputedStyle(viewport);
        const room = viewport.clientWidth - parseFloat(pad.paddingLeft) - parseFloat(pad.paddingRight) - SHADOW_ROOM;
        const minX = Math.min(0, room - track.scrollWidth);
        // offsetLeft diukur dari pembungkus halaman, jadi dikurangi posisi kartu pertama agar relatif ke deretan.
        const base = cards[0]?.offsetLeft ?? 0;
        snaps = [...new Set(cards.map((c) => Math.max(minX, -(c.offsetLeft - base))))];
        setCount(snaps.length);
        return minX;
      };
      const nearest = (x: number) => snaps.reduce((best, s, i) => (Math.abs(s - x) < Math.abs(snaps[best] - x) ? i : best), 0);

      setReady(true);
      let minX = measure();

      // Kemiringan mengikuti kecepatan geser.
      const tilt = gsap.quickTo(cards, "rotation", { duration: 0.5, ease: "power3" });
      let lastX = 0;
      const onMove = function (this: Draggable) {
        setActive(nearest(this.x));
        if (motion) tilt(gsap.utils.clamp(-9, 9, (this.x - lastX) * 0.5));
        lastX = this.x;
      };

      const [drag] = Draggable.create(track, {
        type: "x",
        bounds: { minX, maxX: 0 },
        inertia: motion,
        edgeResistance: 0.85,
        allowNativeTouchScrolling: true,
        // Kartu bermedia sosial tertutup tombol balik; tanpa ini kartu itu tidak bisa diseret.
        // Klik setelah menyeret tidak diteruskan, jadi kartu tidak ikut berbalik.
        dragClickables: true,
        cursor: "grab",
        activeCursor: "grabbing",
        snap: { x: (v: number) => snaps[nearest(v)] },
        onPress() {
          lastX = this.x;
        },
        onDrag: onMove,
        onThrowUpdate: onMove,
        onRelease() {
          if (!motion) gsap.set(track, { x: snaps[nearest(this.x)] });
        },
        onThrowComplete() {
          tilt(0);
        },
        onDragEnd() {
          if (!motion) setActive(nearest(this.x));
          tilt(0);
        },
      });

      goRef.current = (i: number) => {
        const target = gsap.utils.clamp(0, snaps.length - 1, i);
        setActive(target);
        // Hentikan luncuran inersia yang masih jalan, lalu animasikan ke posisi yang dijaga tetap di dalam batas.
        drag.tween?.kill();
        gsap.killTweensOf(track, "x");
        const x = gsap.utils.clamp(minX, 0, snaps[target] ?? 0);
        gsap.to(track, { x, duration: motion ? 0.7 : 0, ease: "power3.out", overwrite: true, onUpdate: () => drag.update() });
      };

      const onResize = () => {
        minX = measure();
        drag.applyBounds({ minX, maxX: 0 });
        goRef.current?.(nearest(drag.x));
      };
      window.addEventListener("resize", onResize);

      // Kartu masuk berurutan saat bagian ini terlihat.
      if (motion) {
        gsap.from(cards, { y: 80, rotation: (i) => (i % 2 ? 6 : -6), opacity: 0, duration: 0.8, ease: "back.out(1.4)", stagger: 0.06, scrollTrigger: { trigger: viewport, start: "top 85%" } });
      }

      return () => {
        window.removeEventListener("resize", onResize);
        drag.kill();
        goRef.current = null;
      };
    },
    { scope: root },
  );

  const go = (i: number) => goRef.current?.(i);
  const step = (d: number) => go(activeRef.current + d);

  return (
    <div ref={root}>
      <div
        className={`car-viewport -mx-4 px-4 pt-4 pb-6 outline-none ${ready ? "overflow-hidden" : "overflow-x-auto"}`}
        data-kiri={active > 0}
        data-kanan={active < count - 1}
        tabIndex={0}
        role="region"
        aria-roledescription="deret geser"
        aria-label="Kartu keluarga FABBIS. Gunakan panah kiri dan kanan untuk menggeser."
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") {
            e.preventDefault();
            step(1);
          }
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            step(-1);
          }
        }}
      >
        <ul className="car-track flex w-max gap-6 select-none">
          {people.map((c, i) => (
            <li key={c.id} className="car-card w-[clamp(220px,24vw,270px)] shrink-0">
              <FlipCard name={c.name} socials={c.socials} period={period}>
                <HeroCard name={c.name} role={c.role} badge={c.badge} sub={c.sub} photo={c.photo} number={c.number} index={i} period={period} sizes="270px" />
              </FlipCard>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => step(-1)} disabled={active === 0} aria-label="Kartu sebelumnya" className="komik blok grid size-12 place-items-center !rounded-full font-bold transition hover:-translate-y-0.5 disabled:opacity-40">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18"><path d="M11 3 5 9l6 6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <button type="button" onClick={() => step(1)} disabled={active >= count - 1} aria-label="Kartu berikutnya" className="grid size-12 place-items-center rounded-full border-4 border-arang bg-merah text-white shadow-[8px_8px_0_var(--color-arang)] transition hover:-translate-y-0.5 disabled:opacity-40">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18"><path d="m7 3 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </div>
        <Link href={more.href} className="komik blok inline-flex min-h-12 items-center px-5 font-bold transition hover:-translate-y-0.5 hover:bg-emas">
          {more.label}
        </Link>
      </div>
    </div>
  );
}
