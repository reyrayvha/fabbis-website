"use client";

import { useRef } from "react";
import { gsap, MOTION_OK, useGSAP } from "@/lib/gsap";
import { BouncingBall } from "./bouncing-ball";
import { CourtLines } from "./court-lines";

/**
 * Lantai lapangan di belakang seluruh halaman, terlihat di bagian yang latarnya transparan.
 * Sengaja tenang: tidak berputar atau membesar. Garis tergambar sekali saat dibuka,
 * lalu lapangan hanya bergeser pelan saat scroll (parallax).
 */
export function CourtBackground() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const shapes = root.current?.querySelectorAll<SVGGeometryElement>(".garis-lap rect, .garis-lap line, .garis-lap circle, .garis-lap path");
        shapes?.forEach((el) => {
          if (el.classList.contains("cat")) return;
          const len = el.getTotalLength();
          gsap.fromTo(el, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 1.8, ease: "power2.inOut", delay: 0.2 });
        });
        gsap.from(".cat", { opacity: 0, duration: 1.2, delay: 1.2 });
        gsap.fromTo(
          ".lapangan",
          { yPercent: 4 },
          { yPercent: -4, ease: "none", scrollTrigger: { trigger: document.documentElement, start: "top top", end: "bottom bottom", scrub: 1.5 } },
        );
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} aria-hidden="true" className="kayu pointer-events-none fixed inset-0 -z-10 overflow-hidden [--bola:clamp(110px,18vw,210px)]">
      <div className="lapangan absolute inset-[-8%] flex items-center justify-center">
        <CourtLines className="h-full w-full" />
      </div>
      {/* Lapisan terang supaya kayu tidak terlalu ramai di belakang teks. */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgb(255_250_242/0.55),rgb(255_250_242/0.25))]" />
      <BouncingBall />
    </div>
  );
}
