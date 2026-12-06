"use client";

import { useRef } from "react";
import { gsap, MOTION_OK, useGSAP } from "@/lib/gsap";

const KONFETI = ["#f2b705", "#ffffff", "#151112", "#f2b705", "#ffffff", "#e2671f"];

/**
 * Langkah pendaftaran di samping kartu anggota komik kosong. Saat masuk layar, animasi berjalan sendiri sekali:
 * tiap langkah tercentang dan kartu terisi (nama, siluet), lalu stempel "RESMI!" dan konfeti.
 * Tanpa JS atau gerak dikurangi: kartu tampil terisi dan berstempel, langkah bernomor tanpa centang.
 */
export function JoinCard({ steps, period }: { steps: string[]; period: string }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const q = (s: string) => gsap.utils.toArray<HTMLElement>(s, root.current);
        const nums = q(".langkah-no");
        const checks = q(".langkah-cek");
        const rows = q(".langkah");
        const card = q(".kartu-gabung");
        const confetti = q(".konfeti-kartu");

        gsap.set(checks, { scale: 0, autoAlpha: 0 });
        gsap.set(".nama-kosong", { autoAlpha: 1 });
        gsap.set(".nama-isi", { scale: 0, autoAlpha: 0, rotation: -12 });
        gsap.set(".siluet", { yPercent: 40, autoAlpha: 0 });
        gsap.set(".stempel", { scale: 3, autoAlpha: 0, rotation: 8 });
        gsap.set(confetti, { autoAlpha: 0 });

        const tl = gsap.timeline({ delay: 0.3, scrollTrigger: { trigger: card[0], start: "top 75%", once: true } });
        const tick = (i: number) => {
          tl.to(rows[i], { x: 8, duration: 0.15, yoyo: true, repeat: 1, ease: "power1.out" })
            .to(nums[i], { scale: 0, autoAlpha: 0, duration: 0.2 }, "<")
            .to(checks[i], { scale: 1, autoAlpha: 1, duration: 0.45, ease: "back.out(3)" }, "<0.1");
        };

        tick(0);
        tl.to(".nama-kosong", { autoAlpha: 0, duration: 0.2 }, "<").to(".nama-isi", { scale: 1, autoAlpha: 1, rotation: 0, duration: 0.5, ease: "back.out(2.5)" }, "<0.1");
        tl.to({}, { duration: 0.45 }); // jeda antar langkah
        tick(1);
        tl.to(".siluet", { yPercent: 0, autoAlpha: 1, duration: 0.6, ease: "power3.out" }, "<");
        tl.to({}, { duration: 0.5 });
        tick(2);
        tl.to(".stempel", { scale: 1, autoAlpha: 1, rotation: -12, duration: 0.3, ease: "power4.in" }, "<0.1")
          .to(card, { x: 6, duration: 0.05, repeat: 5, yoyo: true, ease: "none" })
          .set(card, { x: 0 });
        confetti.forEach((c, i) => {
          const angle = (i / confetti.length) * Math.PI * 2;
          const dist = gsap.utils.random(110, 190);
          tl.fromTo(
            c,
            { x: 0, y: 0, rotation: 0, autoAlpha: 1 },
            { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist - 40, rotation: gsap.utils.random(-260, 260), autoAlpha: 0, duration: 1.1, ease: "power2.out", immediateRender: false },
            "<",
          );
        });
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className="grid items-center gap-x-14 gap-y-10 md:grid-cols-[1fr_auto]">
      <ol className="order-2 space-y-3 md:order-1">
        {steps.map((s, i) => (
          <li key={s} className="langkah flex items-center gap-4 rounded-2xl border-4 border-arang bg-white px-5 py-4 text-arang shadow-[6px_6px_0_var(--color-arang)]">
            <span className="relative grid size-11 shrink-0 place-items-center">
              <span className="langkah-no display grid size-11 place-items-center rounded-full bg-arang text-[24px] text-white">{i + 1}</span>
              <span aria-hidden="true" className="langkah-cek invisible absolute inset-0 grid place-items-center rounded-full border-[3px] border-arang bg-emas">
                <svg width="22" height="22" viewBox="0 0 22 22">
                  <path d="M4 11.5 9 16.5 18 6" fill="none" stroke="#151112" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </span>
            <span className="display text-[clamp(24px,2.6vw,32px)] leading-[0.95]">{s}</span>
          </li>
        ))}
      </ol>

      <div aria-hidden="true" className="relative order-1 mx-auto w-[min(290px,100%)] md:order-2">
        <div className="kartu-gabung komik blok relative rotate-2 overflow-hidden text-arang">
          <div className="flex items-center justify-between bg-arang px-3 py-1.5 text-[12px] font-bold tracking-wide text-white">
            <span className="display text-[15px]">FABBIS</span>
            <span>{period}</span>
          </div>
          <div className="komik-foto relative grid aspect-[4/5] place-items-end overflow-hidden bg-blush">
            <div className="halftone absolute inset-0 [--ht:rgb(209_7_0/0.25)]" />
            <svg className="siluet relative block w-[78%] justify-self-center" viewBox="0 0 200 190">
              <circle cx="100" cy="62" r="42" fill="#151112" />
              <path d="M18 190 C 22 130, 60 112, 100 112 C 140 112, 178 130, 182 190 Z" fill="#d10700" stroke="#151112" strokeWidth="6" />
              <text x="100" y="172" textAnchor="middle" fontFamily="var(--font-display)" fontSize="46" fill="#fff">
                ?
              </text>
            </svg>
          </div>
          <div className="relative px-3 pt-3 pb-4">
            <div className="relative -mt-9 h-[46px]">
              <span className="nama-kosong invisible absolute top-0 left-0 -skew-x-6 border-[3px] border-dashed border-arang/50 bg-white px-2.5 py-1 text-[22px] leading-[0.95] text-abu">
                <span className="display block skew-x-6">NAMAMU DI SINI</span>
              </span>
              <span className="nama-isi absolute top-0 left-0 -skew-x-6 border-[3px] border-arang bg-merah px-2.5 py-1 text-[30px] leading-[0.95] text-white">
                <span className="display block skew-x-6">KAMU!</span>
              </span>
            </div>
            <p className="mt-1 text-[14px] font-bold text-merah">Anggota FABBIS</p>
          </div>
          <div className="stempel absolute top-[15%] left-1/2 -ml-[92px] w-[184px] -rotate-12 rounded-xl border-[5px] border-merah bg-white/85 px-3 py-2 text-center text-merah shadow-[4px_4px_0_var(--color-arang)]">
            <span className="display block text-[46px] leading-[0.9]">RESMI!</span>
            <span className="block text-[12px] font-bold tracking-wider">FABBIS {period}</span>
          </div>
        </div>
        {KONFETI.concat(KONFETI, KONFETI).map((c, i) => (
          <span key={i} className="konfeti-kartu pointer-events-none invisible absolute top-1/2 left-1/2 h-3.5 w-2 rounded-sm border border-arang" style={{ background: c }} />
        ))}
      </div>
    </div>
  );
}
