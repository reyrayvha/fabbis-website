import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ComicSticker } from "@/components/comic-sticker";
import { ScrollFx } from "@/components/scroll-fx";
import { UnitTiles } from "@/components/unit-tiles";
import { formatDate, paragraphs } from "@/lib/format";
import { EX_OFFICIO, loadOrganization } from "@/lib/organization";
import { loadAbout, loadSettings } from "@/lib/site";

export const metadata: Metadata = {
  title: "Tentang FABBIS",
  description: "Cerita, visi, dan susunan bidang FABBIS, UKM bola basket UIN Sunan Gunung Djati Bandung.",
};

export default function TentangPage() {
  return (
    <>
      <section aria-labelledby="judul-tentang" className="overflow-hidden bg-merah text-white">
        <div className="wrap grid items-center gap-x-14 gap-y-10 pt-12 pb-18 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="display inline-block -rotate-2 border-[3px] border-arang bg-emas px-3 py-1 text-[20px] text-arang shadow-[5px_5px_0_var(--color-arang)]">
              Family of Basketball
            </p>
            <Suspense fallback={<h1 id="judul-tentang" className="display mt-6 text-[clamp(56px,11vw,168px)] leading-[0.82]">Tentang FABBIS</h1>}>
              <Title />
            </Suspense>
            <Suspense fallback={null}>
              <Facts />
            </Suspense>
          </div>
          {/* Logo lengkap tampil besar (DESIGN.md) */}
          <div data-fx="reveal" className="relative mx-auto aspect-square w-full max-w-[240px] sm:max-w-[320px] lg:max-w-[380px]">
            <div className="absolute inset-0 rounded-full border-[6px] border-arang bg-white shadow-[12px_12px_0_var(--color-arang)]" />
            <Image src="/logo-fabbis.png" alt="Logo FABBIS, UKM Bola Basket UIN Sunan Gunung Djati Bandung" fill priority sizes="(max-width: 1024px) 80vw, 380px" className="rounded-full object-contain p-[7%]" />
          </div>
        </div>
      </section>

      <section aria-labelledby="judul-cerita" className="wrap grid items-start gap-x-10 gap-y-12 py-24 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <Suspense fallback={<div aria-busy="true" aria-label="Memuat cerita" className="h-64 animate-pulse rounded-2xl bg-white/70 motion-reduce:animate-none" />}>
          <Story />
        </Suspense>
        <Suspense fallback={null}>
          <StoryPanels />
        </Suspense>
      </section>

      <Suspense fallback={null}>
        <Vision />
      </Suspense>

      <section id="bidang" aria-labelledby="judul-bidang" data-mouse className="relative isolate scroll-mt-20 overflow-hidden bg-blush">
        <div aria-hidden="true" className="halftone absolute inset-0 -z-10 [--ht:rgb(209_7_0/0.14)] [--ht-mask:linear-gradient(200deg,#000,transparent_50%)]" />
        <ComicSticker jenis="bintang" className="top-10 right-[6%] rotate-12" depth={18} />
        <div className="wrap py-20">
          <h2 id="judul-bidang" className="display mb-8 text-[clamp(40px,5vw,64px)] leading-[0.9]">
            Kenali pengurusnya
          </h2>
          <Suspense fallback={null}>
            <Units />
          </Suspense>
        </div>
      </section>

      <section aria-labelledby="judul-gabung" className="wrap py-20">
        <div className="komik blok relative isolate flex flex-wrap items-center justify-between gap-x-10 gap-y-7 overflow-hidden bg-merah! p-[clamp(24px,5vw,56px)] text-white">
          <div aria-hidden="true" className="halftone absolute inset-0 -z-10 [--ht:rgb(255_255_255/0.16)] [--ht-mask:linear-gradient(110deg,transparent_35%,#000)]" />
          <div>
            <h2 id="judul-gabung" className="display text-[clamp(44px,6vw,80px)] leading-[0.9]">
              Mau ikut main?
            </h2>
            <Suspense fallback={null}>
              <Contact />
            </Suspense>
          </div>
          <Link href="/daftar" className="inline-flex min-h-[58px] items-center gap-2 rounded-xl border-4 border-arang bg-emas px-8 text-[18px] font-bold text-arang shadow-[6px_6px_0_var(--color-arang)] transition-[translate,box-shadow] hover:-translate-y-1 hover:shadow-[9px_9px_0_var(--color-arang)]">
            Lihat info pendaftaran
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </Link>
        </div>
      </section>
      <ScrollFx />
    </>
  );
}

async function Title() {
  const about = await loadAbout();
  return (
    <h1 id="judul-tentang" className="display mt-6 text-[clamp(56px,11vw,168px)] leading-[0.82]">
      {about?.title ?? "Tentang FABBIS"}
    </h1>
  );
}

async function Facts() {
  const [settings, org] = await Promise.all([loadSettings(), loadOrganization()]);
  const bidang = org?.units.filter((u) => u.code !== EX_OFFICIO).length ?? 0;
  const facts = [
    settings.founded_year && { dt: "Berdiri", dd: settings.founded_year },
    bidang > 0 && { dt: "Bidang", dd: String(bidang) },
    { dt: "Kampus", dd: "UIN SGD Bandung" },
  ].filter((f) => !!f);
  return (
    <dl className="mt-8 flex flex-wrap gap-3">
      {facts.map((f, i) => (
        <div key={f.dt} className={`rounded-xl border-[3px] border-arang bg-white px-4 py-3 text-arang shadow-[5px_5px_0_var(--color-arang)] ${i % 2 ? "rotate-1" : "-rotate-1"}`}>
          <dt className="text-[13px] font-bold text-merah">{f.dt}</dt>
          <dd className="display mt-0.5 text-[28px] leading-none">{f.dd}</dd>
        </div>
      ))}
    </dl>
  );
}

async function Story() {
  const about = await loadAbout();
  const heading = (
    <h2 id="judul-cerita" className="display absolute -top-5 left-5 -rotate-2 border-[3px] border-arang bg-emas px-3 py-1 text-[22px] text-arang shadow-[4px_4px_0_var(--color-arang)]">
      Cerita kami
    </h2>
  );
  if (!about) {
    return (
      <div className="komik blok relative p-8 pt-10 text-abu">
        {heading}
        Cerita FABBIS sedang tidak bisa dimuat. Coba muat ulang sebentar lagi.
      </div>
    );
  }
  const paras = paragraphs(about.body);
  if (paras.length === 0) {
    return (
      <div className="komik blok relative p-8 pt-10 font-semibold">
        {heading}
        Cerita lengkap FABBIS sedang ditulis pengurus. Nantikan, ya.
      </div>
    );
  }
  const [first, ...rest] = paras;
  // Huruf awal besar hanya bila paragraf dimulai huruf (seperti detail berita).
  const dropCap = /^\p{L}/u.test(first);
  return (
    <article className="komik blok relative p-[clamp(24px,5vw,56px)] pt-[clamp(36px,5vw,64px)] text-[19px] leading-relaxed">
      {heading}
      <p className="text-[clamp(21px,2.4vw,26px)] leading-snug font-semibold whitespace-pre-line">
        {dropCap ? (
          <>
            <span className="display float-left mt-1 mr-3 text-[84px] leading-[0.75] text-merah">{first[0]}</span>
            {first.slice(1)}
          </>
        ) : (
          first
        )}
      </p>
      {rest.map((p, i) => (
        <p key={i} className="mt-5 whitespace-pre-line">
          {p}
        </p>
      ))}
      {about.updated_at && <p className="mt-8 text-[15px] text-abu">Diperbarui {formatDate(about.updated_at)}</p>}
    </article>
  );
}

/** Panel komik di samping cerita: stempel tahun berdiri dan ajakan untuk semua jurusan. */
async function StoryPanels() {
  const year = (await loadSettings()).founded_year;
  return (
    <div className="grid gap-8 sm:grid-cols-2 lg:sticky lg:top-28 lg:grid-cols-1">
      {year && (
        <div className="komik blok relative isolate rotate-2 overflow-hidden bg-emas! p-7 text-center">
          <div aria-hidden="true" className="halftone absolute inset-0 -z-10 [--ht:rgb(209_7_0/0.35)] [--ht-mask:radial-gradient(circle_at_50%_50%,transparent_35%,#000_90%)]" />
          <p className="display text-[26px] leading-none">Sejak</p>
          <p className="display text-[clamp(88px,10vw,128px)] leading-[0.85] text-merah [paint-order:stroke_fill] [-webkit-text-stroke:6px_var(--color-arang)]">{year}</p>
        </div>
      )}
      <div className="komik blok relative isolate -rotate-1 overflow-hidden bg-arang! p-7 text-white">
        <div aria-hidden="true" className="halftone absolute inset-0 -z-10 [--ht:rgb(255_255_255/0.14)] [--ht-mask:linear-gradient(160deg,#000,transparent_60%)]" />
        <p className="display text-[clamp(30px,3vw,40px)] leading-[0.95]">
          Terbuka untuk <span className="text-emas">semua jurusan</span> dan <span className="text-merah">angkatan</span>.
        </p>
        <p className="mt-3 text-[#e9dcda]">Dari pemula sampai pemain kejuaraan.</p>
      </div>
    </div>
  );
}

async function Vision() {
  const vision = (await loadSettings()).vision;
  if (!vision) return null;
  return (
    <section aria-labelledby="judul-visi" className="relative isolate overflow-hidden border-y-[6px] border-arang bg-arang text-white">
      {/* Tanpa data-fx: isi ini dimuat belakangan, efek scroll yang mengubah gaya sebelum hydration memicu galat. */}
      <div aria-hidden="true" className="halftone absolute inset-0 -z-10 [--ht:rgb(255_255_255/0.13)] [--ht-mask:linear-gradient(250deg,#000,transparent_55%)]" />
      <span aria-hidden="true" className="display pointer-events-none absolute -top-16 right-[4%] -z-10 text-[clamp(220px,26vw,380px)] leading-none text-merah select-none">
        &rdquo;
      </span>
      <div className="wrap py-24">
        <h2 id="judul-visi" className="display inline-block -rotate-2 border-[3px] border-white bg-merah px-3 py-1 text-[24px] shadow-[4px_4px_0_var(--color-emas)]">
          Visi kami
        </h2>
        <p className="display mt-7 max-w-[20em] text-[clamp(34px,4.6vw,64px)] leading-[0.98] normal-case">{vision}</p>
      </div>
    </section>
  );
}

async function Units() {
  const org = await loadOrganization();
  if (!org || org.units.length === 0) {
    return (
      <Link href="/#keluarga" className="mt-6 inline-block font-semibold underline decoration-merah decoration-2 underline-offset-[6px]">
        Lihat keluarga FABBIS di Beranda
      </Link>
    );
  }
  return <UnitTiles units={org.units} label="Bidang FABBIS" fx={false} />;
}

async function Contact() {
  const s = await loadSettings();
  const links = [
    s.instagram_url && { href: s.instagram_url, label: "Instagram" },
    s.tiktok_url && { href: s.tiktok_url, label: "TikTok" },
  ].filter((l) => !!l);
  if (!s.address && links.length === 0) return null;
  return (
    <div className="mt-3 space-y-1 text-[17px] text-[#ffe1dd]">
      {s.address && <p>Sekretariat: {s.address}</p>}
      {links.length > 0 && (
        <p>
          Kabar terbaru di{" "}
          {links.map((l, i) => (
            <span key={l.label}>
              {i > 0 && " dan "}
              <a href={l.href} target="_blank" rel="noopener noreferrer" className="font-semibold text-white underline decoration-emas decoration-2 underline-offset-4">
                {l.label}
              </a>
            </span>
          ))}
          .
        </p>
      )}
    </div>
  );
}
