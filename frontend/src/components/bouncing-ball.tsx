"use client";

import { useRef } from "react";
import { gsap, MOTION_OK, useGSAP } from "@/lib/gsap";

/** Jarak scroll (px) untuk satu pantulan penuh. */
const BOUNCE = 700;

/**
 * Bola basket di latar, digerakkan SATU timeline yang di-scrub oleh scroll.
 * Scrub memberi pelunakan yang sama untuk semua gerak (naik-turun, geser, putar),
 * jadi tidak ada bagian yang tertinggal dan bola terasa halus walau roda mouse melompat.
 * Tiap pantulan: naik melambat (power2.out), turun makin cepat (power2.in), gepeng sebentar di lantai.
 */
export function BouncingBall() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const wrap = root.current?.querySelector<HTMLElement>(".bola");
        const shadow = root.current?.querySelector<HTMLElement>(".bola-bayang");
        const tekan = root.current?.querySelector<HTMLElement>(".bola-tekan");
        const putar = root.current?.querySelector<SVGElement>(".bola-putar");
        if (!wrap || !shadow || !tekan || !putar) return;

        gsap.set([wrap, shadow], { left: 0, top: 0, right: "auto", bottom: "auto" });

        // Ukuran layar dibaca ulang setiap refresh (invalidateOnRefresh), jadi aman saat jendela diubah.
        const size = () => wrap.offsetWidth;
        const floorY = () => window.innerHeight * 0.9 - size();
        const peakY = () => floorY() - window.innerHeight * 0.38;
        const xAt = (f: number) => () => f * window.innerWidth - size() / 2;
        const shadowY = () => window.innerHeight * 0.9 - size() * 0.16;

        const scrollable = document.documentElement.scrollHeight - window.innerHeight;
        const n = Math.max(4, Math.round(scrollable / BOUNCE));

        gsap.set(wrap, { x: xAt(0.8)(), y: floorY() });
        gsap.set(shadow, { x: xAt(0.8)(), y: shadowY(), scale: 1, opacity: 0.4 });

        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: { start: 0, end: "max", scrub: 1.2, invalidateOnRefresh: true },
        });

        for (let i = 0; i < n; i++) {
          tl.to(wrap, { y: peakY, duration: 0.5, ease: "power2.out" }, i)
            .to(wrap, { y: floorY, duration: 0.5, ease: "power2.in" }, i + 0.5)
            .to(shadow, { scale: 0.45, opacity: 0.15, duration: 0.5, ease: "power2.out" }, i)
            .to(shadow, { scale: 1, opacity: 0.4, duration: 0.5, ease: "power2.in" }, i + 0.5)
            .to(tekan, { scaleY: 0.86, scaleX: 1.1, duration: 0.06, ease: "power1.out" }, i + 0.94)
            .to(tekan, { scaleY: 1, scaleX: 1, duration: 0.1, ease: "power1.out" }, i + 1);
        }

        // Geser kiri-kanan pelan: kanan → kiri → kanan sepanjang halaman.
        tl.to([wrap, shadow], { x: xAt(0.2), duration: n / 2, ease: "sine.inOut" }, 0)
          .to([wrap, shadow], { x: xAt(0.8), duration: n / 2, ease: "sine.inOut" }, n / 2)
          .to(putar, { rotation: n * 200, transformOrigin: "50% 50%", duration: n }, 0);

        // Bola jatuh dari atas saat halaman dibuka.
        gsap.from(tekan, { yPercent: -500, duration: 1.3, ease: "bounce.out", delay: 0.5 });
      });
    },
    { scope: root },
  );

  return (
    <div ref={root}>
      <div className="bola-bayang absolute right-[6vw] bottom-[6vh] h-[calc(var(--bola)*0.22)] w-[var(--bola)] rounded-[50%] bg-arang/60 blur-md" />
      <div className="bola absolute right-[6vw] bottom-[8vh] w-[var(--bola)] will-change-transform">
        <div className="bola-tekan origin-bottom">
          <svg className="bola-putar block h-auto w-full" viewBox="0 0 100 100">
            <defs>
              <radialGradient id="bola-kilap" cx="35%" cy="30%" r="75%">
                <stop offset="0" stopColor="#F59A55" />
                <stop offset="0.55" stopColor="#E2671F" />
                <stop offset="1" stopColor="#9E3F0C" />
              </radialGradient>
            </defs>
            <circle cx="50" cy="50" r="48" fill="url(#bola-kilap)" />
            <g fill="none" stroke="#151112" strokeWidth="2.6" strokeLinecap="round">
              <circle cx="50" cy="50" r="48" />
              <path d="M50 2 V98" />
              <path d="M2 50 H98" />
              <path d="M17 15 C35 33 35 67 17 85" />
              <path d="M83 15 C65 33 65 67 83 85" />
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
}
