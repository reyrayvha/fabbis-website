"use client";

import Image from "next/image";
import { useRef } from "react";
import { gsap, MOTION_OK, useGSAP } from "@/lib/gsap";
import { CourtLines } from "./court-lines";

/** Huruf yang dicat di lantai: merah bergaris putih, seperti cat tim di lapangan. */
const PAINT = "display block leading-[0.78] text-[rgb(209_7_0/0.88)] [paint-order:stroke_fill] [-webkit-text-stroke:6px_#fff]";

/**
 * Pembuka Beranda: lantai lapangan FABBIS seperti gedung basket yang mengecat timnya di lantai.
 * Logo di lingkaran tengah, "FAB" dan "BIS" dicat di kiri-kanan (ponsel: atas-bawah) logo,
 * dan tulisan di garis samping. Sengaja tanpa teks lain supaya pengunjung penasaran dan menggulir.
 */
export function Hero() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
        tl.from(".cat-kiri", { xPercent: -40, opacity: 0, duration: 0.9 })
          .from(".cat-kanan", { xPercent: 40, opacity: 0, duration: 0.9 }, "<")
          .from(".intro-foto", { scale: 0.6, rotation: -20, opacity: 0, duration: 1, ease: "back.out(1.6)" }, "<0.15")
          .from(".cat-samping", { opacity: 0, y: 12, duration: 0.6 }, "-=0.5");

        const section = root.current;
        const logo = section?.querySelector<HTMLElement>(".logo-miring");
        const glare = section?.querySelector<HTMLElement>(".logo-kilau");
        if (!section || !logo || !glare) return;

        if (window.matchMedia("(hover: hover)").matches) {
          // Logo miring 3D ke arah mouse; kilau mengikuti posisi mouse. Layar sentuh: logo diam.
          const rx = gsap.quickTo(logo, "rotationX", { duration: 0.6, ease: "power3" });
          const ry = gsap.quickTo(logo, "rotationY", { duration: 0.6, ease: "power3" });
          const move = (e: PointerEvent) => {
            const r = logo.getBoundingClientRect();
            const nx = gsap.utils.clamp(-1, 1, (e.clientX - (r.left + r.width / 2)) / (r.width * 0.9));
            const ny = gsap.utils.clamp(-1, 1, (e.clientY - (r.top + r.height / 2)) / (r.height * 0.9));
            ry(nx * 22);
            rx(-ny * 22);
            gsap.set(glare, {
              opacity: 0.9,
              background: `radial-gradient(circle at ${50 + nx * 35}% ${50 + ny * 35}%, rgb(255 255 255 / 0.95), transparent 55%)`,
            });
          };
          const leave = () => {
            rx(0);
            ry(0);
            gsap.to(glare, { opacity: 0, duration: 0.5 });
          };
          section.addEventListener("pointermove", move);
          section.addEventListener("pointerleave", leave);
          return () => {
            section.removeEventListener("pointermove", move);
            section.removeEventListener("pointerleave", leave);
          };
        }
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} aria-labelledby="judul-hero" className="relative">
      {/* Lantai lapangan. */}
      <div className="kayu relative isolate h-[max(620px,calc(100svh-160px))] overflow-hidden sm:h-[clamp(520px,calc(100svh-110px),940px)]">
        <CourtLines vertical glow className="absolute inset-0 h-full w-full sm:hidden" />
        <CourtLines glow className="absolute inset-0 hidden h-full w-full sm:block" />
        <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgb(255_250_242/0.35),rgb(255_250_242/0.1))]" />

        <h1 id="judul-hero" className="sr-only">
          FABBIS, Family of Basketball. UKM Bola Basket UIN Sunan Gunung Djati Bandung
        </h1>

        {/* "FAB" (logo) "BIS": di layar lebar berjajar, di ponsel bertumpuk. */}
        <div aria-hidden="true" className="absolute inset-0 flex flex-col items-center justify-center gap-2 pt-16 pb-14 sm:flex-row sm:gap-[1.5vw] sm:pt-[84px] sm:pb-10">
          <span className={`cat-kiri ${PAINT} text-[clamp(104px,30vw,130px)] sm:text-[clamp(110px,17vw,260px)]`}>FAB</span>
          <span className="intro-foto relative z-10 grid size-[200px] shrink-0 place-items-center [perspective:1100px] sm:size-[clamp(220px,25vw,330px)]">
            <span className="logo-miring relative block size-full [transform-style:preserve-3d]">
              <span className="absolute inset-0 rounded-full border-[6px] border-arang bg-white shadow-[10px_10px_0_var(--color-arang)]" />
              <Image src="/logo-fabbis.png" alt="" fill priority sizes="(max-width: 640px) 200px, 330px" className="rounded-full object-contain p-[7%] [transform:translateZ(40px)]" />
              <span className="logo-kilau pointer-events-none absolute inset-0 rounded-full opacity-0 mix-blend-soft-light" />
            </span>
          </span>
          <span className={`cat-kanan ${PAINT} text-[clamp(104px,30vw,130px)] sm:text-[clamp(110px,17vw,260px)]`}>BIS</span>
        </div>

        {/* Tulisan di sepanjang garis samping. */}
        <p aria-hidden="true" className="cat-samping absolute inset-x-0 bottom-3 flex flex-col items-center gap-0.5 px-4 text-center text-white sm:bottom-5 lg:flex-row lg:justify-between lg:px-[6%]">
          <span className="display text-[clamp(22px,2.6vw,34px)] tracking-[0.12em] [text-shadow:2px_2px_0_rgb(21_17_18/0.35)]">Family of Basketball</span>
          <span className="text-[11px] font-bold tracking-[0.1em] uppercase [text-shadow:1px_1px_0_rgb(21_17_18/0.4)] sm:text-[13px] sm:tracking-[0.18em]">UKM Bola Basket · UIN Sunan Gunung Djati Bandung</span>
        </p>
      </div>

    </section>
  );
}
