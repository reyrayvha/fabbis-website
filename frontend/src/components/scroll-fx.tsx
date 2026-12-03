"use client";

import { gsap, MOTION_OK, ScrollTrigger, useGSAP } from "@/lib/gsap";

/**
 * Gerak scroll untuk seluruh halaman, dipasang lewat atribut data-fx agar halaman tetap komponen server.
 *  data-fx="reveal"   muncul dari bawah saat masuk layar
 *  data-fx="stagger"  anak-anaknya muncul berurutan
 *  data-fx="slide"    judul besar bergeser mendatar mengikuti scroll (data-dir="-1" untuk arah balik)
 *  data-fx="parallax" bergerak lebih lambat/cepat dari scroll (data-speed, misalnya 0.2)
 *  data-fx="clip"     foto terbuka dari tengah saat masuk layar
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
        ScrollTrigger.refresh();
      });
    },
    [],
  );

  return null;
}
