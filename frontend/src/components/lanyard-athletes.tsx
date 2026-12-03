"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { attachLanyard } from "@/lib/lanyard-physics";
import { ScrollTrigger } from "@/lib/gsap";
import { POSITION_LABEL, type Athlete } from "@/lib/types";
import { Photo } from "./photo";

const LENGTHS = [96, 150, 116, 164, 104, 138];
const STRAP_TEXT = "FABBIS  FAMILY OF BASKETBALL  FABBIS  FAMILY OF BASKETBALL";

function FlipIcon() {
  return (
    <svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.5 8a5.5 5.5 0 0 1 9.4-3.9L13.5 5.6" />
      <path d="M13.5 2.5v3.1h-3.1" />
      <path d="M13.5 8a5.5 5.5 0 0 1-9.4 3.9L2.5 10.4" />
      <path d="M2.5 13.5v-3.1h3.1" />
    </svg>
  );
}

/** Kartu atlet bertali: tarik untuk mengayun, klik untuk membalik. Scroll juga mengayunkannya. */
export function LanyardAthletes({ athletes, period }: { athletes: Athlete[]; period: string }) {
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!stage.current) return;
    const handle = attachLanyard(stage.current);
    const st = ScrollTrigger.create({
      trigger: stage.current,
      start: "top bottom",
      end: "bottom top",
      onUpdate: (self) => handle.nudge(Math.max(-1.5, Math.min(1.5, self.getVelocity() / 1500))),
    });
    return () => {
      st.kill();
      handle.detach();
    };
  }, []);

  return (
    <div ref={stage} role="list" aria-label="Atlet FABBIS" className="lan-stage">
      <div className="lan-row">
        <div className="lan-rail" aria-hidden="true" />
        {athletes.slice(0, LENGTHS.length).map((a, i) => {
          const len = LENGTHS[i];
          const dark = i % 2 === 1;
          const pos = POSITION_LABEL[a.position];
          return (
            <div key={a.id} className="lan-col" role="listitem" data-lan>
              <div className="lan-hook" aria-hidden="true" />
              <div className="lan-g" data-len={len} style={{ height: len }}>
                <div className="lan-strap" aria-hidden="true" style={{ height: len, background: dark ? "var(--color-arang)" : "var(--color-merah)" }}>
                  <span>{STRAP_TEXT}</span>
                </div>
                <div className="lan-card" style={{ top: len }}>
                  <svg aria-hidden="true" viewBox="0 0 40 34" className="absolute top-[-18px] left-1/2 z-[3] w-9 -translate-x-1/2 text-arang-3">
                    <rect x="11" y="0" width="18" height="12" rx="3" fill="currentColor" />
                    <path d="M15 11 L15 22 a5 5 0 0 0 10 0 L25 11" fill="none" stroke="currentColor" strokeWidth="2.6" />
                  </svg>
                  <div className="lan-shadow" aria-hidden="true" />
                  <div className="lan-in">
                    <div className="lan-face flex flex-col bg-white">
                      <div className={`relative flex h-[34px] flex-none items-center justify-between px-3 pt-1.5 text-white ${dark ? "bg-arang" : "bg-merah"}`}>
                        <span aria-hidden="true" className="absolute top-1.5 left-1/2 h-[7px] w-11 -translate-x-1/2 rounded-full bg-white shadow-[inset_0_1px_2px_rgb(0_0_0/0.45)]" />
                        <span className="display text-[15px]">FABBIS</span>
                        <span className="display text-[15px] text-emas">Atlet</span>
                      </div>
                      <Photo src={a.photo_url} alt={`Foto ${a.full_name}`} label="[Foto atlet]" tone="terang" className="lan-foto h-[166px] flex-none" sizes="184px" />
                      <div className="py-2 pr-[52px] pl-3.5">
                        <p className="display text-[22px] leading-none">{a.full_name}</p>
                        <p className="mt-1 text-[13px] font-semibold text-merah">{pos}</p>
                      </div>
                      <button type="button" className="lan-flip border-[1.5px] border-garis bg-white text-arang" aria-label={`Balik kartu ${a.full_name}`} aria-pressed="false">
                        <FlipIcon />
                      </button>
                    </div>
                    <div className="lan-face lan-back flex flex-col bg-arang px-4 pt-[22px] pb-4 text-white">
                      <span aria-hidden="true" className="absolute top-1.5 left-1/2 h-[7px] w-11 -translate-x-1/2 rounded-full bg-white shadow-[inset_0_1px_2px_rgb(0_0_0/0.45)]" />
                      <p className="display mt-2 text-[26px] leading-none">{a.full_name}</p>
                      <dl className="mt-3.5 text-sm">
                        <dt className="text-xs font-semibold text-emas">Posisi</dt>
                        <dd className="mb-2">{pos}</dd>
                        <dt className="text-xs font-semibold text-emas">Jurusan</dt>
                        <dd>{a.major}</dd>
                      </dl>
                      <div className="mt-auto flex items-center gap-2.5">
                        <span className="flex size-11 flex-none items-center justify-center rounded-full bg-white">
                          <Image src="/logo-fabbis.png" alt="" width={34} height={34} />
                        </span>
                        <span className="text-xs leading-snug text-[#cdbfbc]">
                          Atlet FABBIS
                          <br />
                          {period}
                        </span>
                      </div>
                      <button type="button" className="lan-flip border-[1.5px] border-white/35 bg-transparent text-white" aria-label={`Balik kartu ${a.full_name} ke depan`}>
                        <FlipIcon />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
