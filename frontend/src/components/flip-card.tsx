"use client";

import { useRef, useState } from "react";
import type { Socials } from "@/lib/types";

function InstagramIcon({ size = 20 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function TiktokIcon({ size = 20 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M16.6 2h-3.4v13.3a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6 0 .9.1V9a6.4 6.4 0 1 0 5.4 6.3V8.6a8 8 0 0 0 4.4 1.3V6.5a4.5 4.5 0 0 1-4.4-4.5Z" />
    </svg>
  );
}

const LINK =
  "flex min-h-12 w-full items-center gap-3 border-[3px] border-white bg-white px-3 text-left text-arang shadow-[4px_4px_0_var(--color-merah)] transition hover:-translate-y-0.5 hover:bg-emas hover:shadow-[6px_6px_0_var(--color-merah)]";

/**
 * Kartu komik yang bisa dibalik untuk melihat Instagram dan TikTok orangnya. Tanpa media sosial: kartu biasa.
 * Depan: kartu apa adanya (children) dengan tombol transparan menutupi seluruh kartu dan lencana ikon di pojok foto.
 * Belakang: nama, tombol ke profil (tab baru), dan tombol Balik. Sisi yang tidak terlihat dibuat `inert`
 * supaya tidak bisa difokus. Gerak dikurangi: kartu berganti sisi tanpa animasi putar (lihat globals.css).
 */
export function FlipCard({ name, socials, period, children }: { name: string; socials: Socials; period: string; children: React.ReactNode }) {
  const [flipped, setFlipped] = useState(false);
  const front = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLDivElement>(null);
  if (!socials.instagram && !socials.tiktok) return <>{children}</>;

  const turn = (to: boolean) => {
    setFlipped(to);
    // Pindahkan fokus ke sisi yang baru terlihat setelah React melepas `inert`.
    requestAnimationFrame(() => (to ? back.current?.querySelector<HTMLElement>("a, button") : front.current)?.focus({ preventScroll: true }));
  };

  return (
    <div className="kartu-balik h-full" data-balik={flipped}>
      <div className="kartu-balik-isi relative h-full">
        <div className="kartu-depan relative h-full" inert={flipped}>
          {children}
          <span aria-hidden="true" className="pointer-events-none absolute top-11 left-2.5 z-10 flex items-center gap-1 rounded-full border-[3px] border-arang bg-white px-2 py-1 text-arang shadow-[2px_2px_0_var(--color-arang)]">
            {socials.instagram && <InstagramIcon size={15} />}
            {socials.tiktok && <TiktokIcon size={15} />}
          </span>
          <button
            ref={front}
            type="button"
            onClick={() => turn(true)}
            aria-label={`Lihat media sosial ${name}`}
            className="absolute inset-0 z-20 cursor-pointer outline-none focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-merah"
          />
        </div>

        <div ref={back} className="kartu-belakang komik blok absolute inset-0 flex flex-col overflow-hidden bg-arang! text-white" inert={!flipped}>
          <div aria-hidden="true" className="halftone absolute inset-0 [--ht:rgb(255_255_255/0.12)] [mask-image:linear-gradient(160deg,#000,transparent_60%)]" />
          <span aria-hidden="true" className="display pointer-events-none absolute -right-4 -bottom-10 text-[220px] leading-none text-merah/25 select-none">@</span>
          <div className="relative flex items-center justify-between bg-emas px-3 py-1.5 text-[12px] font-bold tracking-wide text-arang">
            <span className="display text-[15px]">FABBIS</span>
            <span>{period}</span>
          </div>
          <div className="relative flex flex-1 flex-col justify-center gap-3 px-4 py-5">
            <p className="display self-start -skew-x-6 border-[3px] border-arang bg-merah px-2.5 py-1 text-[24px] leading-[0.95] text-white">
              <span className="block skew-x-6">{name}</span>
            </p>
            <div className="mt-2 flex flex-col gap-3">
              {socials.instagram && (
                <a href={`https://www.instagram.com/${socials.instagram}/`} target="_blank" rel="noopener noreferrer" className={LINK}>
                  <InstagramIcon />
                  <span className="min-w-0 leading-tight">
                    <span className="block text-[12px] font-bold tracking-wide uppercase">Instagram</span>
                    <span className="block truncate font-bold">@{socials.instagram}</span>
                  </span>
                </a>
              )}
              {socials.tiktok && (
                <a href={`https://www.tiktok.com/@${socials.tiktok}`} target="_blank" rel="noopener noreferrer" className={LINK}>
                  <TiktokIcon />
                  <span className="min-w-0 leading-tight">
                    <span className="block text-[12px] font-bold tracking-wide uppercase">TikTok</span>
                    <span className="block truncate font-bold">@{socials.tiktok}</span>
                  </span>
                </a>
              )}
            </div>
          </div>
          <button type="button" onClick={() => turn(false)} className="relative m-4 mt-0 inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-full border-[3px] border-white px-4 font-bold transition hover:bg-white hover:text-arang">
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" />
            </svg>
            Balik
          </button>
        </div>
      </div>
    </div>
  );
}
