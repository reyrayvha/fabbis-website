import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ScrollFx } from "@/components/scroll-fx";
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

      <section aria-label="Cerita FABBIS" className="wrap py-24">
        <Suspense fallback={<div aria-busy="true" aria-label="Memuat cerita" className="h-64 max-w-[40em] animate-pulse rounded-2xl bg-white/70 motion-reduce:animate-none" />}>
          <Story />
        </Suspense>
      </section>

      <Suspense fallback={null}>
        <Vision />
      </Suspense>

      <section id="bidang" aria-labelledby="judul-bidang" className="scroll-mt-20 bg-blush">
        <div className="wrap py-18">
          <h2 id="judul-bidang" className="display text-[clamp(40px,5vw,64px)] leading-[0.9]">
            Kenali pengurusnya
          </h2>
          <p className="mt-2 max-w-[40em] text-abu">FABBIS dijalankan oleh pimpinan inti dan bidang-bidang. Pilih untuk melihat tugas dan pengurusnya.</p>
          <Suspense fallback={null}>
            <Units />
          </Suspense>
        </div>
      </section>

      <section aria-labelledby="judul-gabung" className="wrap flex flex-wrap items-center justify-between gap-x-10 gap-y-6 py-20">
        <div>
          <h2 id="judul-gabung" className="display text-[clamp(44px,6vw,80px)] leading-[0.9]">
            Mau ikut main?
          </h2>
          <Suspense fallback={null}>
            <Contact />
          </Suspense>
        </div>
        <Link href="/daftar" className="inline-flex min-h-[58px] items-center rounded-xl border-4 border-arang bg-merah px-8 text-[18px] font-bold text-white shadow-[8px_8px_0_var(--color-arang)] transition hover:-translate-y-1 hover:bg-merah-tua">
          Lihat info pendaftaran
        </Link>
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
      {facts.map((f) => (
        <div key={f.dt} className="rounded-xl bg-arang px-4 py-3">
          <dt className="text-[13px] font-semibold text-emas">{f.dt}</dt>
          <dd className="display mt-0.5 text-[28px] leading-none">{f.dd}</dd>
        </div>
      ))}
    </dl>
  );
}

async function Story() {
  const about = await loadAbout();
  if (!about) return <p className="rounded-2xl border-2 border-dashed border-garis bg-white/80 p-8 text-abu">Cerita FABBIS sedang tidak bisa dimuat. Coba muat ulang sebentar lagi.</p>;
  const paras = paragraphs(about.body);
  if (paras.length === 0) {
    return <p className="max-w-[560px] rounded-2xl border-2 border-dashed border-garis bg-white/80 p-8 font-semibold">Cerita lengkap FABBIS sedang ditulis pengurus. Nantikan, ya.</p>;
  }
  const [first, ...rest] = paras;
  return (
    <article className="max-w-[40em] rounded-[20px] bg-white/90 p-[clamp(24px,5vw,56px)] text-[19px] leading-relaxed">
      <p className="text-[clamp(21px,2.4vw,26px)] leading-snug font-semibold whitespace-pre-line">{first}</p>
      {rest.map((p, i) => (
        <p key={i} className="mt-5 whitespace-pre-line">
          {p}
        </p>
      ))}
      {about.updated_at && <p className="mt-8 text-[15px] text-abu">Diperbarui {formatDate(about.updated_at)}</p>}
    </article>
  );
}

async function Vision() {
  const vision = (await loadSettings()).vision;
  if (!vision) return null;
  return (
    <section aria-labelledby="judul-visi" className="border-y-[6px] border-arang bg-arang text-white">
      {/* Tanpa data-fx: isi ini dimuat belakangan, efek scroll yang mengubah gaya sebelum hydration memicu galat. */}
      <div className="wrap py-20">
        <h2 id="judul-visi" className="display text-[28px] text-emas">
          Visi kami
        </h2>
        <p className="display mt-3 max-w-[22em] text-[clamp(32px,4.4vw,60px)] leading-[0.98] normal-case">{vision}</p>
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
  return (
    <nav aria-label="Bidang FABBIS" className="mt-6 flex flex-wrap gap-2.5">
      {org.units.map((u) => (
        <Link key={u.code} href={`/pengurus/${u.code}`} className="inline-flex min-h-12 items-center rounded-full border-[1.5px] border-garis bg-white px-5.5 font-semibold transition hover:border-arang hover:bg-arang hover:text-white">
          {u.short_name}
        </Link>
      ))}
    </nav>
  );
}

async function Contact() {
  const s = await loadSettings();
  const links = [
    s.instagram_url && { href: s.instagram_url, label: "Instagram" },
    s.tiktok_url && { href: s.tiktok_url, label: "TikTok" },
  ].filter((l) => !!l);
  if (!s.address && links.length === 0) return null;
  return (
    <div className="mt-3 space-y-1 text-[17px] text-abu">
      {s.address && <p>Sekretariat: {s.address}</p>}
      {links.length > 0 && (
        <p>
          Kabar terbaru di{" "}
          {links.map((l, i) => (
            <span key={l.label}>
              {i > 0 && " dan "}
              <a href={l.href} target="_blank" rel="noopener noreferrer" className="font-semibold text-arang underline decoration-merah decoration-2 underline-offset-4">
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
