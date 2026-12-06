"use client";

import { gsap, MOTION_OK, ScrollTrigger, useGSAP } from "@/lib/gsap";

/**
 * Gerak scroll untuk seluruh halaman, dipasang lewat atribut data-fx agar halaman tetap komponen server.
 *  data-fx="reveal"   muncul dari bawah saat masuk layar
 *  data-fx="stagger"  anak-anaknya muncul berurutan
 *  data-fx="slide"    judul besar bergeser mendatar mengikuti scroll (data-dir="-1" untuk arah balik)
 *  data-fx="parallax" bergerak lebih lambat/cepat dari scroll (data-speed, misalnya 0.2)
 *  data-fx="clip"     foto terbuka dari tengah saat masuk layar
 *  data-fx="pop"      stiker komik meletup saat masuk layar, lalu bergoyang pelan
 *
 * Efek mouse (hanya perangkat bermouse), lewat satu pendengar di document supaya isi yang dimuat belakangan ikut:
 *  data-tilt          elemen miring sedikit ke arah mouse (tilt 3D)
 *  data-mouse         area (section); stiker di dalamnya bergeser sejauh data-depth px mengikuti mouse
 *  .halftone          latar titik; di bawah mouse muncul cahaya dan titiknya tersingkir ke tepi (globals.css)
 *
 * Pasang <ScrollFx /> di akhir tiap halaman (bukan di layout). Halaman di-hydrate terpisah dari layout,
 * jadi efek ini harus menunggu halamannya hidup dulu; kalau tidak, React melihat gaya GSAP dan protes (hydration mismatch).
 */
export function ScrollFx() {
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.utils.toArray<HTMLElement>('[data-fx="reveal"]').forEach((el) => {
          gsap.from(el, { y: 56, opacity: 0, duration: 0.9, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 88%" } });
        });
        gsap.utils.toArray<HTMLElement>('[data-fx="stagger"]').forEach((group) => {
          gsap.from(group.children, {
            y: 40,
            opacity: 0,
            scale: 0.92,
            duration: 0.6,
            ease: "back.out(1.4)",
            stagger: { each: 0.07, grid: "auto", from: "start" },
            scrollTrigger: { trigger: group, start: "top 85%" },
          });
        });
        gsap.utils.toArray<HTMLElement>('[data-fx="slide"]').forEach((el) => {
          const dir = Number(el.dataset.dir ?? 1);
          gsap.fromTo(
            el,
            { xPercent: 6 * dir },
            { xPercent: -4 * dir, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } },
          );
        });
        gsap.utils.toArray<HTMLElement>('[data-fx="parallax"]').forEach((el) => {
          const speed = Number(el.dataset.speed ?? 0.2);
          gsap.to(el, { yPercent: -100 * speed, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } });
        });
        gsap.utils.toArray<HTMLElement>('[data-fx="clip"]').forEach((el) => {
          gsap.fromTo(
            el,
            { clipPath: "inset(14% 10% 14% 10% round 28px)" },
            { clipPath: "inset(0% 0% 0% 0% round 20px)", ease: "none", scrollTrigger: { trigger: el, start: "top 95%", end: "top 35%", scrub: true } },
          );
        });
        gsap.utils.toArray<HTMLElement>('[data-fx="pop"]').forEach((el, i) => {
          gsap.from(el, { scale: 0, rotation: -25, duration: 0.7, ease: "back.out(2.2)", scrollTrigger: { trigger: el, start: "top 92%" } });
          const goyang = el.firstElementChild;
          if (goyang) gsap.to(goyang, { rotation: i % 2 ? 5 : -5, duration: 2.4 + (i % 3) * 0.5, ease: "sine.inOut", yoyo: true, repeat: -1 });
        });
        ScrollTrigger.refresh();
      });
      mm.add(`${MOTION_OK} and (hover: hover) and (pointer: fine)`, () => mouseFx());
    },
    [],
  );

  return null;
}

/**
 * Sudah di-hydrate React? React menandai elemen yang sudah ia ambil alih dengan properti __reactFiber$....
 * Isi yang dimuat belakangan (Suspense) bisa sudah tampil tapi belum di-hydrate; gaya inline dari GSAP pada elemen
 * seperti itu membuat React protes (hydration mismatch), jadi elemennya dilewati sampai siap.
 */
function hydrated(el: Element) {
  return Object.keys(el).some((k) => k.startsWith("__reactFiber$"));
}

/** Tilt 3D untuk [data-tilt], parallax mouse untuk stiker di [data-mouse], dan cahaya di latar .halftone. Mengembalikan pembersih. */
function mouseFx() {
  type Move = { x: (v: number) => void; y: (v: number) => void; depth: number };
  const tilts = new WeakMap<HTMLElement, { rx: (v: number) => void; ry: (v: number) => void }>();
  const stickers = new WeakMap<HTMLElement, Move[]>();
  let tilted: HTMLElement | null = null;
  let area: HTMLElement | null = null;
  let frame = 0;
  let last: PointerEvent | null = null;

  const tiltOf = (el: HTMLElement) => {
    let t = tilts.get(el);
    if (!t) {
      gsap.set(el, { transformPerspective: 900 });
      t = { rx: gsap.quickTo(el, "rotationX", { duration: 0.5, ease: "power3" }), ry: gsap.quickTo(el, "rotationY", { duration: 0.5, ease: "power3" }) };
      tilts.set(el, t);
    }
    return t;
  };
  const stickersOf = (el: HTMLElement) => {
    let m = stickers.get(el);
    if (!m) {
      m = gsap.utils.toArray<HTMLElement>(".stiker", el).map((s) => ({
        x: gsap.quickTo(s, "x", { duration: 0.9, ease: "power3" }),
        y: gsap.quickTo(s, "y", { duration: 0.9, ease: "power3" }),
        depth: Number(s.dataset.depth ?? 20),
      }));
      stickers.set(el, m);
    }
    return m;
  };

  /** Latar titik di bawah mouse mendapat posisi mouse (--mx/--my) dan data-ht="on"; yang lain dilepas. */
  const halftones = (x: number | null, y: number | null) => {
    document.querySelectorAll<HTMLElement>(".halftone").forEach((el) => {
      if (!hydrated(el)) return;
      const r = el.getBoundingClientRect();
      const inside = x !== null && y !== null && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
      if (inside) {
        el.style.setProperty("--mx", `${x - r.left}px`);
        el.style.setProperty("--my", `${y - r.top}px`);
        el.dataset.ht = "on";
      } else if (el.dataset.ht) {
        // Posisi terakhir dibiarkan supaya lingkaran mengecil di tempatnya.
        delete el.dataset.ht;
      }
    });
  };

  const update = () => {
    frame = 0;
    const e = last;
    if (!e) return;
    halftones(e.clientX, e.clientY);
    const target = e.target instanceof Element ? e.target : null;

    const found = target?.closest<HTMLElement>("[data-tilt]") ?? null;
    const nextTilt = found && hydrated(found) ? found : null;
    if (tilted && tilted !== nextTilt) {
      const t = tiltOf(tilted);
      t.rx(0);
      t.ry(0);
    }
    tilted = nextTilt;
    if (nextTilt) {
      const r = nextTilt.getBoundingClientRect();
      const t = tiltOf(nextTilt);
      t.ry(gsap.utils.clamp(-1, 1, (e.clientX - r.left) / r.width * 2 - 1) * 7);
      t.rx(-gsap.utils.clamp(-1, 1, (e.clientY - r.top) / r.height * 2 - 1) * 7);
    }

    const foundArea = target?.closest<HTMLElement>("[data-mouse]") ?? null;
    const nextArea = foundArea && hydrated(foundArea) ? foundArea : null;
    if (area && area !== nextArea) stickersOf(area).forEach((m) => (m.x(0), m.y(0)));
    area = nextArea;
    if (nextArea) {
      const r = nextArea.getBoundingClientRect();
      const nx = gsap.utils.clamp(-1, 1, ((e.clientX - r.left) / r.width) * 2 - 1);
      const ny = gsap.utils.clamp(-1, 1, ((e.clientY - r.top) / r.height) * 2 - 1);
      stickersOf(nextArea).forEach((m) => (m.x(nx * m.depth), m.y(ny * m.depth)));
    }
  };

  const move = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    last = e;
    if (!frame) frame = requestAnimationFrame(update);
  };
  const leave = () => {
    last = null;
    halftones(null, null);
    if (tilted) {
      const t = tiltOf(tilted);
      t.rx(0);
      t.ry(0);
      tilted = null;
    }
    if (area) stickersOf(area).forEach((m) => (m.x(0), m.y(0)));
    area = null;
  };

  // Saat halaman di-scroll tanpa menggerakkan mouse, latar di bawah mouse berganti: hitung ulang.
  const scroll = () => {
    if (last && !frame) frame = requestAnimationFrame(update);
  };
  document.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("scroll", scroll, { passive: true });
  document.documentElement.addEventListener("pointerleave", leave);
  return () => {
    cancelAnimationFrame(frame);
    document.removeEventListener("pointermove", move);
    window.removeEventListener("scroll", scroll);
    document.documentElement.removeEventListener("pointerleave", leave);
  };
}
