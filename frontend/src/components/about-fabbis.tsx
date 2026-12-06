import { ComicSticker } from "./comic-sticker";
import type { ReactNode } from "react";

const KEGIATAN = ["Latihan rutin", "Sparring", "Kejuaraan", "Tour and Exhibition", "Fun game"];

/**
 * Kenalan sama FABBIS: tepat di bawah layar pertama.
 * Kiri: judul, arti nama, cerita singkat (paragraf pertama halaman Tentang). Kanan: strip komik
 * 3 panel (siapa, apa, visi). Kenalan singkat, cerita, dan visi diisi pengurus lewat panel admin.
 */
export function AboutFabbis({ intro, story, vision }: { intro: ReactNode; story: ReactNode; vision: ReactNode }) {
  return (
    <section id="tentang" aria-labelledby="judul-tentang" data-mouse className="relative isolate scroll-mt-20 overflow-hidden border-y-[6px] border-arang bg-white">
      <ComicSticker jenis="pow" kata="WOW!" className="top-6 right-[3%] rotate-6" depth={22} />
      <ComicSticker jenis="titik" className="bottom-8 -left-8" depth={-18} />
      <div aria-hidden="true" className="halftone absolute inset-0 [--ht:rgb(209_7_0/0.12)] [mask-image:linear-gradient(200deg,#000,transparent_55%)]" />
      <div className="wrap relative grid items-start gap-x-14 gap-y-14 pt-10 pb-24 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          {/* Tanpa efek muncul: label ini yang mengintip di bawah lapangan pembuka, tanda masih ada isi di bawah. */}
          <p className="display mb-4 inline-block -rotate-2 border-[3px] border-arang bg-emas px-3 py-1 text-[20px] shadow-[5px_5px_0_var(--color-arang)]">Kenalan dulu!</p>
          <div data-fx="reveal">
            <h2 id="judul-tentang" className="display -skew-x-6 text-[clamp(56px,8vw,112px)] leading-[0.85]">
              Apa itu
              <br />
              <span className="text-merah [text-shadow:5px_5px_0_var(--color-arang)]">FABBIS?</span>
            </h2>

            <div className="mt-8 flex items-center gap-4 rounded-2xl border-4 border-arang bg-blush p-4 shadow-[6px_6px_0_var(--color-arang)]">
              <span className="display grid size-16 shrink-0 place-items-center rounded-xl bg-merah text-[26px] text-white">FB</span>
              <p className="text-[17px] leading-snug">
                <strong className="display block text-[26px] leading-none">Family of Basketball</strong>
                Nama kami artinya keluarga, bukan sekadar tim.
              </p>
            </div>

            <div className="mt-7 max-w-[34em] text-[18px] leading-relaxed">{story}</div>
          </div>
        </div>

        <ol data-fx="stagger" className="grid gap-5 sm:grid-cols-2 lg:mt-14">
          <Panel no={1} title="Siapa kami" className="bg-merah text-white sm:col-span-2" art={<ArtTim />}>
            {intro}
          </Panel>
          <Panel no={2} title="Yang kami lakukan" className="bg-emas text-arang" art={<ArtRing />}>
            <span className="flex flex-wrap gap-1.5">
              {KEGIATAN.map((k) => (
                <span key={k} className="rounded-full border-2 border-arang bg-white px-2.5 py-0.5 text-[14px] font-semibold">
                  {k}
                </span>
              ))}
            </span>
          </Panel>
          <Panel no={3} title="Visi kami" className="bg-arang text-white" art={<ArtBintang />}>
            {vision}
          </Panel>
        </ol>
      </div>
    </section>
  );
}

function Panel({ no, title, art, className, children }: { no: number; title: string; art: React.ReactNode; className: string; children: React.ReactNode }) {
  return (
    <li className={`relative flex min-h-[220px] flex-col overflow-hidden rounded-[14px] border-4 border-arang shadow-[8px_8px_0_var(--color-arang)] transition-[translate,rotate] duration-300 hover:-translate-y-1 hover:-rotate-1 ${className}`}>
      <div aria-hidden="true" className="halftone absolute inset-0 [--ht:rgb(0_0_0/0.14)] [mask-image:radial-gradient(circle_at_85%_30%,#000,transparent_60%)]" />
      {/* Kotak keterangan komik di pojok */}
      <p className="relative self-start border-r-4 border-b-4 border-arang bg-white px-3 py-1 text-arang">
        <span className="display text-[20px] leading-none">
          {no}. {title}
        </span>
      </p>
      {/* Gambar di pojok kanan atas, teks di bawah memakai lebar penuh panel */}
      <div aria-hidden="true" className="absolute top-3 right-3">
        {art}
      </div>
      <div className="relative mt-auto p-5 pt-24 text-[17px] leading-snug font-medium">{children}</div>
    </li>
  );
}

const S = { stroke: "#151112", strokeWidth: 3, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

/** Tiga jersey berjajar: satu keluarga. */
function ArtTim() {
  const jersey = "M-22 -30 L-10 -36 Q0 -28 10 -36 L22 -30 L30 -14 L20 -9 L20 30 L-20 30 L-20 -9 L-30 -14 Z";
  return (
    <svg width="150" height="92" viewBox="0 0 150 92">
      <g transform="translate(36 52) rotate(-8) scale(0.85)">
        <path d={jersey} fill="#fff" {...S} />
      </g>
      <g transform="translate(114 52) rotate(8) scale(0.85)">
        <path d={jersey} fill="#fff" {...S} />
      </g>
      <g transform="translate(75 48)">
        <path d={jersey} fill="#F2B705" {...S} />
        <text y="12" textAnchor="middle" fontSize="22" fontWeight="800" fill="#151112" style={{ fontFamily: "var(--font-display)" }}>
          FB
        </text>
      </g>
    </svg>
  );
}

/** Bola meluncur ke ring, dengan garis gerak komik. */
function ArtRing() {
  return (
    <svg width="92" height="92" viewBox="0 0 92 92">
      <rect x="40" y="6" width="44" height="30" rx="3" fill="#fff" {...S} />
      <path d="M48 40 H80" stroke="#D10700" strokeWidth="4" strokeLinecap="round" />
      <path d="M50 42 L55 60 M64 42 V60 M78 42 L73 60" stroke="#151112" strokeWidth="2" />
      <path d="M8 58 L20 54 M6 70 L20 66 M12 82 L24 76" stroke="#151112" strokeWidth="3" strokeLinecap="round" />
      <g transform="translate(36 68)">
        <circle r="14" fill="#E2671F" {...S} />
        <path d="M0 -14 V14 M-14 0 H14 M-9 -10 C-3 -4 -3 4 -9 10 M9 -10 C3 -4 3 4 9 10" fill="none" stroke="#151112" strokeWidth="1.8" />
      </g>
    </svg>
  );
}

/** Bintang ledakan: tujuan yang dikejar. */
function ArtBintang() {
  return (
    <svg width="88" height="88" viewBox="0 0 88 88">
      <path d="M44 6 L53 32 L80 32 L58 49 L66 76 L44 60 L22 76 L30 49 L8 32 L35 32 Z" fill="#F2B705" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
      <path d="M44 22 L49 37 L64 37 L52 46 L56 61 L44 52 L32 61 L36 46 L24 37 L39 37 Z" fill="#D10700" />
    </svg>
  );
}
