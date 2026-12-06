import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense, cache } from "react";
import { AboutFabbis } from "@/components/about-fabbis";
import { AchievementCard } from "@/components/achievement-card";
import { FunGameCard } from "@/components/fun-game-card";
import { GalleryCoverflow } from "@/components/gallery-coverflow";
import { Hero } from "@/components/hero";
import { JoinCard } from "@/components/join-card";
import { ComicSticker } from "@/components/comic-sticker";
import { CardCarousel } from "@/components/card-carousel";
import { MessageMarquee } from "@/components/message-marquee";
import { NewsLead, NewsPanel } from "@/components/news-card";
import { ScrollFx } from "@/components/scroll-fx";
import { describeRegistration, getRegistrationStatus } from "@/lib/registration-status";
import { loadAthletes } from "@/lib/athletes";
import { loadBirthdaysToday } from "@/lib/birthdays";
import { buildFamily } from "@/lib/family";
import { loadOrganization } from "@/lib/organization";
import { initials, paragraphs } from "@/lib/format";
import { DEFAULT_INTRO, loadAbout, loadSettings } from "@/lib/site";
import { dayName, nextSession, timeRange } from "@/lib/schedule";
import { serverGet } from "@/lib/server-api";
import type { Achievement, PublicBirthday, FunGame, GalleryHighlight, NewsItem, Paged, PublicMessage, RegistrationStatus, Schedule } from "@/lib/types";

// Satu permintaan jadwal dipakai bersama oleh kartu "Latihan berikutnya" dan daftar jadwal.
const getSchedules = cache(() => serverGet<Schedule[]>("/schedules"));

const GROUP_STYLE: Record<string, string> = {
  "Tim inti": "bg-merah text-white",
  Pembinaan: "bg-emas text-arang",
};

function SectionTitle({ id, children, light = false, dir = 1 }: { id: string; children: React.ReactNode; light?: boolean; dir?: number }) {
  return (
    <h2 id={id} data-fx="slide" data-dir={dir} className={`display text-[clamp(52px,8vw,120px)] whitespace-nowrap ${light ? "text-white" : ""}`}>
      {children}
    </h2>
  );
}

/** Kenalan singkat dari pengaturan situs, untuk panel "Siapa kami". */
async function AboutIntro() {
  return (await loadSettings()).intro || DEFAULT_INTRO;
}

/** Paragraf pertama halaman Tentang, dengan tautan ke cerita lengkapnya. */
async function AboutStory() {
  const about = await loadAbout();
  const first = about ? paragraphs(about.body)[0] : undefined;
  return (
    <>
      {first && <p className="whitespace-pre-line">{first}</p>}
      <Link href="/tentang" className={`inline-block py-2 font-semibold underline decoration-merah decoration-2 underline-offset-[6px] transition-[text-underline-offset] hover:underline-offset-[10px] ${first ? "mt-3" : ""}`}>
        Baca cerita lengkap FABBIS
      </Link>
    </>
  );
}

async function AboutVision() {
  return (await loadSettings()).vision || "Visi FABBIS segera diumumkan pengurus.";
}

/** Tiga berita terbaru: panel besar lalu dua panel kecil. Diambil saat halaman diminta, jadi berita baru langsung tampil. */
async function LatestNews() {
  let items: NewsItem[];
  try {
    items = (await serverGet<Paged<NewsItem>>("/news?per_page=3"))?.data ?? [];
  } catch {
    return <p className="rounded-2xl border-2 border-dashed border-garis p-8 text-abu">Berita sedang tidak bisa dimuat.</p>;
  }
  const [first, ...rest] = items;
  if (!first) return <p className="rounded-2xl border-2 border-dashed border-garis p-8 font-semibold">Belum ada berita. Nantikan kabar dari FABBIS.</p>;
  return (
    <>
      <NewsLead item={first} level={3} />
      {rest.length > 0 && (
        <ul className="mt-9 grid gap-7 md:grid-cols-2">
          {rest.map((n) => (
            <li key={n.slug} data-tilt>
              <NewsPanel item={n} level={3} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** Prestasi terbaru (paling banyak 6) sebagai garis waktu per tahun, terbaru di atas. */
async function AchievementTrail() {
  let items: Achievement[];
  try {
    items = (await serverGet<Paged<Achievement>>("/achievements?per_page=6"))?.data ?? [];
  } catch {
    return <p className="rounded-2xl border-2 border-dashed border-garis bg-white/70 p-8 text-abu">Prestasi sedang tidak bisa dimuat.</p>;
  }
  if (items.length === 0) {
    return <p className="rounded-2xl border-2 border-dashed border-garis bg-white/70 p-8 font-semibold">Jejak prestasi FABBIS segera dicatat di sini.</p>;
  }
  const years: [string, Achievement[]][] = [];
  for (const a of items) {
    const year = a.achieved_on.slice(0, 4);
    const last = years.at(-1);
    if (last && last[0] === year) last[1].push(a);
    else years.push([year, [a]]);
  }
  return (
    <ol className="space-y-14">
      {years.map(([year, list]) => (
        <li key={year} className="grid gap-x-10 gap-y-5 md:grid-cols-[minmax(0,190px)_1fr]">
          <p className="display text-[clamp(64px,9vw,112px)] leading-[0.85] text-merah [text-shadow:4px_4px_0_var(--color-arang)] md:sticky md:top-28 md:self-start">{year}</p>
          <div className="relative border-l-4 border-arang pl-6 md:pl-10">
            <span aria-hidden="true" className="absolute top-4 -left-[14px] size-6 rounded-full border-4 border-arang bg-emas" />
            {/* Ponsel: satu kolom urut waktu. Layar lebar: dua kolom yang menumpuk sendiri-sendiri (zigzag 1 kiri,
                2 kanan, 3 kiri, ...), supaya kartu pendek tidak menunggu kartu tinggi di sebelahnya. */}
            <ul className="flex flex-col gap-6 sm:hidden">
              {list.map((a) => (
                <li key={a.id}>
                  <AchievementCard item={a} />
                </li>
              ))}
            </ul>
            <div className="hidden items-start gap-6 sm:flex">
              {[0, 1].map((side) => (
                <ul key={side} className={`flex min-w-0 flex-1 flex-col gap-6 ${side === 1 ? "pt-14" : ""}`}>
                  {list
                    .filter((_, i) => i % 2 === side)
                    .map((a) => (
                      <li key={a.id} data-tilt>
                        <AchievementCard item={a} />
                      </li>
                    ))}
                </ul>
              ))}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Dua fun game terdekat untuk bagian Kegiatan. */
async function HomeFunGames() {
  let games: FunGame[];
  try {
    games = (await serverGet<{ data: FunGame[] }>("/fun-games"))?.data ?? [];
  } catch {
    return <p className="rounded-2xl border border-arang-3 p-6 text-[#e9dcda]">Fun game sedang tidak bisa dimuat.</p>;
  }
  if (games.length === 0) {
    return <p className="rounded-2xl border border-dashed border-arang-3 p-6 font-semibold">Belum ada fun game terjadwal. Pantau terus halaman ini dan Instagram FABBIS.</p>;
  }
  return (
    <ul className="grid items-start gap-6 md:grid-cols-2">
      {games.slice(0, 2).map((g) => (
        <li key={g.id} className="text-arang">
          <FunGameCard game={g} />
        </li>
      ))}
    </ul>
  );
}

/** Pesan dan kesan berjalan di paling bawah Beranda (paling banyak 24 terbaru). */
async function HomeMessages() {
  let messages: PublicMessage[];
  try {
    messages = (await serverGet<{ data: PublicMessage[] }>("/alumni-messages"))?.data ?? [];
  } catch {
    return <p className="wrap mt-10 text-abu">Pesan sedang tidak bisa dimuat.</p>;
  }
  return (
    <>
      {messages.length > 0 && (
        <div className="mt-12">
          <MessageMarquee messages={messages.slice(0, 24)} />
        </div>
      )}
      <div className="wrap mt-12">
        {/* Ajakan berupa balon kosong bergaris putus-putus: giliran pengunjung melanjutkan kalimatnya. */}
        <Link
          href="/alumni#pesan"
          className="group relative inline-flex min-h-14 items-center gap-3 rounded-[22px] border-[3px] border-dashed border-arang bg-white/70 px-6 py-3 font-bold transition hover:-translate-y-0.5 hover:border-solid hover:bg-white hover:shadow-[4px_4px_0_var(--color-arang)]"
        >
          <span className="display text-[24px] leading-none">{messages.length > 0 ? "Kalau kata kamu?" : "Jadi yang pertama bilang"}</span>
          <span aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-merah text-white transition group-hover:translate-x-1">
            →
          </span>
          <span aria-hidden="true" className="absolute -bottom-[19px] left-8 h-0 w-0 border-x-[11px] border-t-[18px] border-x-transparent border-t-arang" />
        </Link>
      </div>
    </>
  );
}

/** Foto pilihan dari album terbaru (paling banyak 3 per album). */
async function GalleryHighlights() {
  let items: GalleryHighlight[];
  try {
    items = (await serverGet<GalleryHighlight[]>("/gallery/highlights")) ?? [];
  } catch {
    return <p className="rounded-2xl border-2 border-dashed border-arang-3 p-8 text-[#e9dcda]">Galeri sedang tidak bisa dimuat.</p>;
  }
  if (items.length === 0) {
    return <p className="rounded-2xl border-2 border-dashed border-arang-3 p-8 font-semibold text-[#e9dcda]">Foto kegiatan FABBIS segera hadir.</p>;
  }
  return <GalleryCoverflow items={items} />;
}

/** Jadwal aktif, atau null bila backend sedang tidak bisa dihubungi. */
/**
 * Jadwal untuk satu kunjungan. connection() menandai pemanggilnya dihitung per kunjungan, supaya nextSession boleh
 * memakai waktu sekarang; tanpa ini, komponen kedua yang memakai hasil cache tidak menunggu apa pun dan Next
 * menolak new Date() saat prerender (sama seperti lib/registration-status.ts).
 */
async function loadSchedules(): Promise<Schedule[] | null> {
  await connection();
  try {
    return (await getSchedules()) ?? [];
  } catch {
    return null;
  }
}

async function NextTraining() {
  const schedules = await loadSchedules();
  const next = schedules ? nextSession(schedules) : null;
  const when = next ? `${next.today ? "Hari ini" : dayName(next.schedule.day_of_week)}, ${next.schedule.starts_at.replace(":", ".")} WIB` : schedules === null ? "Cek lagi sebentar" : "Segera diumumkan";
  return (
    <>
      <dd className="display mt-1.5 text-[clamp(32px,4vw,44px)] leading-none">{when}</dd>
      {next && <dd className="mt-2 text-[17px] font-semibold">{next.schedule.location}</dd>}
    </>
  );
}

async function ScheduleList() {
  const list = await loadSchedules();
  if (list === null) return <p className="rounded-2xl border border-arang-3 p-6 text-[#e9dcda]">Jadwal latihan sedang tidak bisa dimuat.</p>;
  if (list.length === 0) return <p className="rounded-2xl border border-dashed border-arang-3 p-6 font-semibold">Jadwal latihan segera diumumkan.</p>;
  return (
    <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-4">
      {list.map((s) => (
        <li key={s.id} className="flex flex-col gap-4.5 rounded-2xl border border-arang-3 bg-arang-2 p-6.5 transition hover:-translate-y-1.5 hover:border-merah">
          {s.note && <span className={`self-start rounded-md px-2.5 py-0.5 text-sm font-semibold ${GROUP_STYLE[s.note] ?? "bg-white text-arang"}`}>{s.note}</span>}
          <span className="display text-[56px] leading-[0.9]">{dayName(s.day_of_week)}</span>
          <span className="flex flex-col text-base text-[#e9dcda]">
            <span>{timeRange(s)} WIB</span>
            <span>{s.location}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

const JOIN_STEPS = ["Isi formulir online", "Hadir di Tour and Exhibition", "Resmi jadi anggota FABBIS"];

async function JoinCardLoaded() {
  return <JoinCard steps={JOIN_STEPS} period={(await loadRegistration())?.period ?? ""} />;
}

async function FamilyPeriod() {
  const [athletes, org] = await Promise.all([loadAthletes(), loadOrganization()]);
  const period = athletes?.period ?? org?.period;
  return period ? ` ${period}` : null;
}

/** Atlet dan pengurus dalam satu deret kartu tanpa saringan; satu orang satu kartu. */
async function HomeFamily() {
  const [athletes, org] = await Promise.all([loadAthletes(), loadOrganization()]);
  if (!athletes && !org) return <p className="rounded-2xl border-2 border-dashed border-garis bg-white/80 p-8 text-abu">Tim FABBIS sedang tidak bisa dimuat.</p>;
  const units = org?.units ?? [];
  const cards = buildFamily(athletes?.data ?? [], units);
  if (cards.length === 0) return <p className="rounded-2xl border-2 border-dashed border-garis bg-white/80 p-8 font-semibold">Atlet dan pengurus periode ini segera diumumkan.</p>;
  return <CardCarousel cards={cards} period={athletes?.period ?? org?.period ?? ""} more={{ href: "/tentang#bidang", label: "Kenali tiap bidang" }} />;
}

/** Status pendaftaran, atau null bila backend sedang tidak bisa dihubungi. */
async function loadRegistration(): Promise<RegistrationStatus | null> {
  try {
    return await getRegistrationStatus();
  } catch {
    return null;
  }
}

/**
 * Pita di atas pembuka (tepat di bawah navbar): ucapan ulang tahun orang di Tim hari ini, lalu
 * pendaftaran bila sedang buka. Pita pertama memberi ruang setinggi navbar (84 px).
 */
async function TopRibbons() {
  const [birthdays, status] = await Promise.all([loadBirthdaysToday(), loadRegistration()]);
  const registration = status && describeRegistration(status).phase === "buka" ? status : null;
  if (birthdays.length === 0 && !registration) return null;
  return (
    <>
      {birthdays.length > 0 && <BirthdayRibbon people={birthdays} top />}
      {registration && <RegistrationRibbon status={registration} top={birthdays.length === 0} />}
    </>
  );
}

/** Daftar nama: "A", "A dan B", "A, B, dan C". */
function joinNames(names: string[]) {
  if (names.length <= 2) return names.join(" dan ");
  return `${names.slice(0, -1).join(", ")}, dan ${names[names.length - 1]}`;
}

function BirthdayRibbon({ people, top }: { people: PublicBirthday[]; top: boolean }) {
  const shown = people.slice(0, 4);
  return (
    <aside aria-label="Ulang tahun hari ini" className={`border-b-4 border-arang bg-emas text-arang ${top ? "pt-[84px]" : ""}`}>
      <div className="wrap flex items-center gap-4 py-3 sm:gap-6">
        <ul aria-hidden="true" className="flex shrink-0 -space-x-4">
          {shown.map((p, i) => (
            <li key={i} className="relative size-14 overflow-hidden rounded-full border-[3px] border-arang bg-white sm:size-16" style={{ rotate: `${i % 2 ? 6 : -6}deg` }}>
              {p.photo_url ? (
                <Image src={p.photo_url} alt="" fill sizes="64px" className="object-cover" />
              ) : (
                <span className="display grid size-full place-items-center bg-merah text-[22px] text-white">{initials(p.full_name)}</span>
              )}
            </li>
          ))}
        </ul>
        <p className="min-w-0">
          <span className="display mr-2 inline-block -rotate-3 border-[3px] border-arang bg-merah px-2 py-0.5 text-[18px] leading-none text-white shadow-[3px_3px_0_var(--color-arang)]">HBD!</span>
          <strong className="display text-[clamp(22px,3vw,32px)] leading-tight">Selamat ulang tahun, {joinNames(people.map((p) => p.full_name))}!</strong>
        </p>
      </div>
    </aside>
  );
}

function RegistrationRibbon({ status, top }: { status: RegistrationStatus; top: boolean }) {
  const info = describeRegistration(status);
  return (
    <aside aria-label="Pendaftaran anggota" className={`border-b-4 border-arang bg-merah text-white ${top ? "pt-[84px]" : ""}`}>
      <div className="wrap flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-3">
        <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <strong className="display text-[clamp(24px,3vw,32px)] leading-none">Pendaftaran {status.period} dibuka!</strong>
          <span className="text-[16px] text-[#ffe1dd]">{info.text}</span>
        </p>
        <Link href="/daftar" className="inline-flex min-h-11 items-center rounded-lg border-[3px] border-arang bg-white px-5 font-bold text-arang shadow-[4px_4px_0_var(--color-arang)] transition hover:-translate-y-0.5 hover:bg-emas">
          Isi formulir
        </Link>
      </div>
    </aside>
  );
}

const JOIN_BADGE: Record<string, string> = {
  buka: "Pendaftaran dibuka!",
  segera: "Segera dibuka!",
  selesai: "Pendaftaran ditutup",
  "belum-ada": "Nantikan!",
};

/** Teks ajakan daftar. Tombol selalu ke /daftar; halaman itu yang menjelaskan bila sedang tutup. */
function JoinCopy({ status }: { status: RegistrationStatus | null }) {
  const info = status ? describeRegistration(status) : null;
  return (
    <div>
      <p className="display mb-3 inline-block -rotate-2 border-[3px] border-arang bg-emas px-3 py-1 text-[20px] text-arang shadow-[5px_5px_0_var(--color-arang)]">
        {info ? JOIN_BADGE[info.phase] : "Gabung, yuk!"}
      </p>
      <h2 id="judul-daftar" className="display -skew-x-6 text-[clamp(64px,10vw,150px)] leading-[0.82] [text-shadow:6px_6px_0_var(--color-arang)]">
        Gabung
        <br />
        FABBIS{status?.period ? ` ${status.period}` : ""}
      </h2>
      <Link
        href="/daftar"
        className="mt-10 inline-flex min-h-[58px] items-center gap-3 rounded-xl border-4 border-arang bg-white px-8 text-[18px] font-bold text-arang shadow-[8px_8px_0_var(--color-arang)] transition hover:-translate-y-1 hover:bg-emas hover:shadow-[11px_11px_0_var(--color-arang)] active:translate-y-0.5 active:shadow-[4px_4px_0_var(--color-arang)]"
      >
        {info?.phase === "buka" ? "Isi formulir pendaftaran" : "Lihat info pendaftaran"}
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20"><path d="M4 10h12m-5-5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </Link>
      {info && <p className="mt-4 text-[15px] text-[#ffe1dd]">{info.text}</p>}
    </div>
  );
}

async function JoinCopyLoaded() {
  return <JoinCopy status={await loadRegistration()} />;
}

async function JoinStamp() {
  const period = (await loadRegistration())?.period;
  if (!period) return null;
  return (
    <span aria-hidden="true" className="ledakan display absolute -top-6 -right-4 grid size-[112px] rotate-12 place-items-center bg-emas text-[30px] text-arang">
      {period}
    </span>
  );
}

export default function HomePage() {
  return (
    <>
      {/* Ditarik setinggi ruang navbar (84 px, lihat SiteHeader) supaya pil navbar melayang di atas pembuka. */}
      <div className="-mt-[84px]">
        <Suspense fallback={null}>
          <TopRibbons />
        </Suspense>
        <Hero />
      </div>
      <AboutFabbis
        intro={
          <Suspense fallback={DEFAULT_INTRO}>
            <AboutIntro />
          </Suspense>
        }
        story={
          <Suspense fallback={<span aria-hidden="true" className="block h-24 rounded-md bg-blush" />}>
            <AboutStory />
          </Suspense>
        }
        vision={
          <Suspense fallback="Memuat…">
            <AboutVision />
          </Suspense>
        }
      />

      <section id="tim" aria-labelledby="judul-tim" data-mouse className="relative isolate scroll-mt-20 overflow-hidden pt-28 pb-10">
        <ComicSticker jenis="petir" className="top-6 right-[6%] rotate-12" depth={26} />
        <ComicSticker jenis="bola" className="top-4 left-[2%] -rotate-12" depth={-24} />
        <div className="wrap">
          <SectionTitle id="judul-tim">
            FABBIS
            <Suspense fallback={null}>
              <FamilyPeriod />
            </Suspense>
          </SectionTitle>
          <div className="mt-6">
            <Suspense fallback={<div aria-busy="true" aria-label="Memuat Tim FABBIS" className="h-[420px] animate-pulse rounded-[20px] bg-foto-muda motion-reduce:animate-none" />}>
              <HomeFamily />
            </Suspense>
          </div>
        </div>
      </section>

      <section id="prestasi" aria-labelledby="judul-prestasi" data-mouse className="relative isolate scroll-mt-20 overflow-clip bg-emas py-28">
        {/* Panggung juara: sinar komik berputar pelan, titik halftone merah di tepi. */}
        <div aria-hidden="true" className="sinar absolute top-1/2 left-1/2 -z-10 size-[220vmax] -translate-x-1/2 -translate-y-1/2 bg-[repeating-conic-gradient(#ffd23f_0deg_9deg,#f2b705_9deg_18deg)]" />
        <div aria-hidden="true" className="halftone absolute inset-0 -z-10 [--ht:rgb(209_7_0/0.35)] [--ht-mask:radial-gradient(ellipse_at_center,transparent_45%,#000_95%)]" />
        <ComicSticker jenis="pow" kata="JUARA!" terang className="top-6 right-[4%] -rotate-6" depth={24} />
        <ComicSticker jenis="petir" className="bottom-10 left-[3%] rotate-12" depth={-28} />
        <div className="wrap">
          <div className="mb-12 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
            <SectionTitle id="judul-prestasi">Jejak prestasi</SectionTitle>
            <Link href="/prestasi" className="py-2 font-semibold underline decoration-merah decoration-2 underline-offset-[6px] transition-[text-underline-offset] hover:underline-offset-[10px]">
              Semua prestasi
            </Link>
          </div>
          <Suspense fallback={<div aria-busy="true" aria-label="Memuat prestasi" className="h-[360px] animate-pulse rounded-[20px] bg-white/70 motion-reduce:animate-none" />}>
            <AchievementTrail />
          </Suspense>
        </div>
      </section>

      <section id="galeri" aria-labelledby="judul-galeri" data-mouse className="relative isolate flex min-h-svh scroll-mt-20 flex-col justify-center overflow-hidden bg-arang-2 py-16 text-white">
        <ComicSticker jenis="titik" terang className="top-8 -left-6" depth={-20} />
        <ComicSticker jenis="petir" className="right-[5%] bottom-8 -rotate-12" depth={26} />
        <div className="wrap">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
            <SectionTitle id="judul-galeri" light dir={-1}>Galeri</SectionTitle>
            <Link href="/galeri" className="py-2 font-semibold text-white underline decoration-merah decoration-2 underline-offset-[6px] transition-[text-underline-offset] hover:underline-offset-[10px]">
              Semua album
            </Link>
          </div>
          <Suspense fallback={<div aria-busy="true" aria-label="Memuat galeri" className="aspect-[16/7] animate-pulse rounded-[20px] bg-arang motion-reduce:animate-none" />}>
            <GalleryHighlights />
          </Suspense>
        </div>
      </section>

      <section id="kabar" aria-labelledby="judul-kabar" data-mouse className="relative isolate scroll-mt-20 overflow-clip bg-white py-28">
        <ComicSticker jenis="pow" kata="BARU!" className="top-6 right-[3%] rotate-3" depth={22} />
        <ComicSticker jenis="titik" className="bottom-12 -left-7" depth={-18} />
        <div className="wrap">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
            <SectionTitle id="judul-kabar" dir={-1}>Kabar</SectionTitle>
            <Link href="/berita" className="py-2 font-semibold underline decoration-merah decoration-2 underline-offset-[6px] transition-[text-underline-offset] hover:underline-offset-[10px]">
              Semua berita
            </Link>
          </div>
          <Suspense fallback={<div aria-busy="true" aria-label="Memuat berita" className="h-[420px] animate-pulse rounded-[20px] bg-foto-muda motion-reduce:animate-none" />}>
            <LatestNews />
          </Suspense>
        </div>
      </section>

      <section id="kegiatan" aria-labelledby="judul-kegiatan" data-mouse className="relative isolate scroll-mt-20 overflow-hidden bg-arang text-white">
        <ComicSticker jenis="bola" terang className="top-8 right-[5%] rotate-6" depth={26} />
        <ComicSticker jenis="pow" kata="AYO!" className="bottom-8 left-[2%] -rotate-6" depth={-22} />
        <div className="wrap py-28">
          <SectionTitle id="judul-kegiatan" light>Kegiatan</SectionTitle>

          <div id="jadwal" className="mt-14 scroll-mt-24">
            <h3 className="display text-[clamp(36px,4.4vw,56px)] leading-none">Jadwal latihan</h3>
            <div className="mt-6 grid items-start gap-4 lg:grid-cols-[minmax(0,320px)_1fr]">
              <dl className="rounded-2xl border-4 border-arang-3 bg-emas p-6.5 text-arang shadow-[8px_8px_0_var(--color-merah)]">
                <dt className="text-sm font-semibold">Latihan berikutnya</dt>
                <Suspense fallback={<dd className="display mt-1.5 text-[40px] leading-none">Memuat…</dd>}>
                  <NextTraining />
                </Suspense>
              </dl>
              <Suspense fallback={<p className="text-[#e9dcda]">Memuat jadwal…</p>}>
                <ScheduleList />
              </Suspense>
            </div>
          </div>

          <div className="mt-20 grid items-start gap-x-10 gap-y-14 lg:grid-cols-[1fr_minmax(0,360px)]">
            <div>
              <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
                <h3 className="display text-[clamp(36px,4.4vw,56px)] leading-none">Fun game</h3>
                <Link href="/fun-game" className="py-2 font-semibold text-white underline decoration-merah decoration-2 underline-offset-[6px] transition-[text-underline-offset] hover:underline-offset-[10px]">
                  Semua fun game
                </Link>
              </div>
              <p className="mt-2 mb-6 text-[17px] text-[#e9dcda]">Main basket santai bareng FABBIS. Terbuka untuk siapa saja, tidak harus anggota.</p>
              <Suspense fallback={<div aria-busy="true" aria-label="Memuat fun game" className="h-60 animate-pulse rounded-[20px] bg-arang-2 motion-reduce:animate-none" />}>
                <HomeFunGames />
              </Suspense>
            </div>
            <div className="relative overflow-hidden rounded-[20px] border-4 border-arang-3 bg-merah p-7 shadow-[8px_8px_0_var(--color-emas)]">
              <div aria-hidden="true" className="halftone absolute inset-0 [--ht:rgb(0_0_0/0.2)] [--ht-mask:radial-gradient(circle_at_90%_10%,#000,transparent_60%)]" />
              <div className="relative">
                <h3 className="display text-[clamp(36px,4vw,48px)] leading-[0.9]">Butuh wasit?</h3>
                <p className="mt-3 text-[17px] text-[#ffe1dd]">Wasit FABBIS siap memimpin turnamen, class meeting, atau sparring di acaramu. Lihat tarif dan ajukan lewat formulir.</p>
                <Link href="/wasit" className="mt-6 inline-flex min-h-12 items-center rounded-lg border-[3px] border-arang bg-white px-6 font-bold text-arang shadow-[5px_5px_0_var(--color-arang)] transition hover:-translate-y-0.5 hover:bg-emas">
                  Minta wasit
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="daftar" aria-labelledby="judul-daftar" className="relative scroll-mt-20 overflow-hidden border-y-[6px] border-arang bg-merah text-white">
        <div aria-hidden="true" className="halftone absolute inset-0 [--ht:rgb(0_0_0/0.22)] [--ht-mask:linear-gradient(115deg,#000,transparent_65%)]" />
        <div className="wrap relative py-24">
          <div data-fx="reveal" className="grid items-center gap-x-12 gap-y-10 lg:grid-cols-[1.3fr_1fr]">
            <Suspense fallback={<JoinCopy status={null} />}>
              <JoinCopyLoaded />
            </Suspense>

            <div className="relative mx-auto w-full max-w-[420px] pt-6">
              {/* Balon kata komik */}
              <div className="relative rounded-[28px] border-4 border-arang bg-white px-7 py-6 text-arang shadow-[8px_8px_0_var(--color-arang)]">
                <p className="display text-[clamp(28px,3vw,38px)] leading-[0.95]">Pemula boleh!</p>
                <p className="mt-2 text-[17px] font-medium">Semua jurusan dan angkatan. Belum jago? Justru di sini tempat belajarnya.</p>
                <span aria-hidden="true" className="absolute -bottom-[26px] left-12 h-0 w-0 border-x-[16px] border-t-[26px] border-x-transparent border-t-arang" />
                <span aria-hidden="true" className="absolute -bottom-[18px] left-[52px] h-0 w-0 border-x-[12px] border-t-[19px] border-x-transparent border-t-white" />
              </div>
              <Suspense fallback={null}>
                <JoinStamp />
              </Suspense>
            </div>
          </div>
          <div className="mt-12">
            <Suspense fallback={<JoinCard steps={JOIN_STEPS} period="" />}>
              <JoinCardLoaded />
            </Suspense>
          </div>
        </div>
      </section>

      <section id="kata-mereka" aria-labelledby="judul-kata-mereka" data-mouse className="relative isolate overflow-hidden bg-blush py-24">
        <ComicSticker jenis="pow" kata="SETUJU!" className="top-10 right-[4%] rotate-6" depth={22} />
        <ComicSticker jenis="titik" className="bottom-6 -left-8" depth={-18} />
        <div aria-hidden="true" className="halftone absolute inset-0 -z-10 [--ht:rgb(209_7_0/0.12)] [--ht-mask:linear-gradient(160deg,#000,transparent_45%)]" />
        <div className="wrap">
          {/* Judul yang menggantung: balon-balon di bawahnya adalah lanjutan kalimatnya. */}
          <h2 id="judul-kata-mereka" data-fx="reveal" className="display leading-[0.85]">
            <span className="mb-4 inline-block -rotate-2 border-[3px] border-arang bg-emas px-3 py-1 text-[clamp(20px,2.4vw,28px)] shadow-[5px_5px_0_var(--color-arang)]">Mereka bilang,</span>
            <span className="block -skew-x-6 text-[clamp(60px,9.5vw,136px)]">
              FABBIS{" "}
              <span className="text-merah [text-shadow:5px_5px_0_var(--color-arang)]">
                itu
                <span aria-hidden="true" className="titik-ketik ml-[0.08em] inline-flex gap-[0.07em] [text-shadow:none]">
                  <span />
                  <span />
                  <span />
                </span>
                <span className="sr-only">…</span>
              </span>
            </span>
          </h2>
        </div>
        <Suspense fallback={<div aria-busy="true" aria-label="Memuat pesan" className="mt-12 h-48 animate-pulse bg-white/60 motion-reduce:animate-none" />}>
          <HomeMessages />
        </Suspense>
      </section>

      <ScrollFx />
    </>
  );
}
