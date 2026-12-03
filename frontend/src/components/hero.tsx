"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { gsap, MOTION_OK, useGSAP } from "@/lib/gsap";

const KEGIATAN = ["Latihan rutin", "Sparring", "Kejuaraan", "Fun game"];

const FAKTA = [
  { dt: "Berdiri", dd: "[Tahun]" },
  { dt: "Anggota aktif", dd: "[Jumlah]" },
  { dt: "Bidang", dd: "7" },
];

/** Pembuka Beranda: pengenalan FABBIS (siapa kami, apa yang kami lakukan), lalu foto tim. */
export function Hero() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
        tl.from(".intro-logo", { x: -30, opacity: 0, duration: 0.7 })
          .from(".intro-baris > span", { yPercent: 110, duration: 1, stagger: 0.08 }, "-=0.5")
          .from(".intro-muncul", { y: 20, opacity: 0, duration: 0.7, stagger: 0.07 }, "-=0.6")
          .from(".intro-foto", { scale: 0.7, opacity: 0, duration: 1.1, ease: "back.out(1.5)" }, "-=0.9");

        // Saat scroll keluar: logo naik sedikit lebih cepat dari teks (parallax lembut).
        const st = { trigger: root.current, start: "top top", end: "bottom top", scrub: 1 };
        gsap.to(".intro-teks", { y: 60, ease: "none", scrollTrigger: st });
        gsap.to(".intro-foto", { y: -60, ease: "none", scrollTrigger: st });

        // Ledakan di belakang logo berputar sangat pelan.
        gsap.to(".logo-ledakan", { rotation: 360, duration: 60, repeat: -1, ease: "none" });

        const section = root.current;
        const logo = section?.querySelector<HTMLElement>(".logo-miring");
        const glare = section?.querySelector<HTMLElement>(".logo-kilau");
        if (!section || !logo || !glare) return;

        if (window.matchMedia("(hover: hover)").matches) {
          // Logo miring 3D ke arah mouse; kilau mengikuti posisi mouse.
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
        // Layar sentuh: logo bergoyang pelan.
        gsap.to(logo, { rotationY: 14, rotationX: -6, duration: 2.6, ease: "sine.inOut", yoyo: true, repeat: -1 });
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} aria-labelledby="judul-hero" className="relative overflow-hidden">
      <div className="wrap grid min-h-[calc(100svh-80px)] items-center gap-x-14 gap-y-12 pt-12 pb-20 lg:grid-cols-[1.05fr_1fr]">
        <div className="intro-teks">
          <div className="intro-muncul mb-6 flex items-center gap-4">
            <p className="intro-logo border-l-[5px] border-merah pl-3 text-[15px] leading-snug font-semibold">
              UKM Bola Basket
              <br />
              <span className="font-medium text-abu">UIN Sunan Gunung Djati Bandung</span>
            </p>
          </div>

          <h1 id="judul-hero" className="display leading-[0.82]">
            <span className="intro-baris block overflow-hidden text-[clamp(84px,14vw,200px)]">
              <span className="block">FABBIS</span>
            </span>
            <span className="intro-baris block overflow-hidden text-[clamp(30px,4.2vw,58px)]">
              <span className="block text-merah">Family of Basketball</span>
            </span>
          </h1>

          <p className="intro-muncul mt-6 max-w-[34em] text-[19px] leading-relaxed">
            [Kenalan singkat FABBIS: siapa kami, sejak kapan, dan untuk siapa. Dua kalimat, menunggu teks Tentang dari pengurus.]
          </p>

          <ul aria-label="Kegiatan FABBIS" className="intro-muncul mt-5 flex flex-wrap gap-2">
            {KEGIATAN.map((k) => (
              <li key={k} className="rounded-full border-[1.5px] border-arang/15 bg-white/80 px-3.5 py-1 text-[15px] font-semibold">
                {k}
              </li>
            ))}
          </ul>

          <dl className="intro-muncul mt-8 grid max-w-[520px] grid-cols-3 gap-3">
            {FAKTA.map((f) => (
              <div key={f.dt} className="min-w-0 rounded-xl bg-white/85 px-3 py-3 sm:px-4">
                <dt className="text-[13px] font-semibold text-abu">{f.dt}</dt>
                <dd className="display mt-0.5 text-[clamp(20px,5.6vw,30px)] leading-none break-words">{f.dd}</dd>
              </div>
            ))}
          </dl>

          <div className="intro-muncul mt-8 flex flex-wrap gap-3">
            <Link href="/#pengurus" className="inline-flex min-h-[52px] items-center rounded-lg bg-arang px-7 font-semibold text-white transition hover:-translate-y-0.5 hover:bg-arang-2">
              Kenali pengurus
            </Link>
            <Link href="/#daftar" className="inline-flex min-h-[52px] items-center rounded-lg bg-merah px-7 font-semibold text-white transition hover:-translate-y-0.5 hover:bg-merah-tua">
              Gabung 2027
            </Link>
          </div>
        </div>

        <div className="intro-foto relative mx-auto grid w-full max-w-[560px] place-items-center [perspective:1100px]">
          {/* Ledakan halftone di belakang logo */}
          <div aria-hidden="true" className="logo-ledakan ledakan absolute inset-[-6%] bg-merah">
            <div className="halftone absolute inset-0 [--ht:rgb(255_255_255/0.35)]" />
          </div>
          <div className="logo-miring relative aspect-square w-[86%] [transform-style:preserve-3d]">
            <div className="absolute inset-0 rounded-full border-[6px] border-arang bg-white shadow-[14px_14px_0_var(--color-arang)]" />
            <Image src="/logo-fabbis.png" alt="Logo FABBIS, UKM Bola Basket UIN Sunan Gunung Djati Bandung" fill priority sizes="(max-width: 1024px) 80vw, 480px" className="rounded-full object-contain p-[7%] [transform:translateZ(40px)]" />
            <div aria-hidden="true" className="logo-kilau pointer-events-none absolute inset-0 rounded-full opacity-0 mix-blend-soft-light" />
          </div>
          <span aria-hidden="true" className="display absolute bottom-[4%] left-[2%] -rotate-[8deg] border-[3px] border-arang bg-emas px-3 py-1 text-[clamp(18px,2.2vw,26px)] shadow-[5px_5px_0_var(--color-arang)]">
            Sejak [tahun]!
          </span>
        </div>
      </div>
    </section>
  );
}
