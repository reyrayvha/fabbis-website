import Link from "next/link";
import { Suspense, cache } from "react";
import { AboutFabbis } from "@/components/about-fabbis";
import { AchievementCard } from "@/components/achievement-card";
import { FunGameCard } from "@/components/fun-game-card";
import { GalleryCoverflow } from "@/components/gallery-coverflow";
import { Hero } from "@/components/hero";
import { JoinMap } from "@/components/join-map";
import { AthleteCarousel } from "@/components/athlete-carousel";
import { HeroCard } from "@/components/hero-card";
import { NewsCard, NewsFeature } from "@/components/news-card";
import { ScrollFx } from "@/components/scroll-fx";
import { describeRegistration, getRegistrationStatus } from "@/lib/registration-status";
import { loadAthletes } from "@/lib/athletes";
import { EX_OFFICIO, badgeOf, loadOrganization } from "@/lib/organization";
import { paragraphs } from "@/lib/format";
import { DEFAULT_INTRO, loadAbout, loadSettings } from "@/lib/site";
import { dayName, nextSession, timeRange } from "@/lib/schedule";
import { serverGet } from "@/lib/server-api";
import type { Achievement, FunGame, GalleryHighlight, NewsItem, Paged, RegistrationStatus, Schedule } from "@/lib/types";

// Satu permintaan jadwal dipakai bersama oleh kartu "Latihan berikutnya" dan daftar jadwal.
const getSchedules = cache(() => serverGet<Schedule[]>("/schedules"));

const TILE_COLORS = [
  "bg-merah text-white",
  "bg-arang text-white",
  "bg-emas text-arang",
  "bg-blush text-arang",
  "bg-arang text-white",
  "bg-white text-arang",
  "bg-merah text-white",
  "bg-blush text-arang",
];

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

async function HeroIntro() {
  return (await loadSettings()).intro || DEFAULT_INTRO;
}

const FACT_COLS = ["", "grid-cols-1", "grid-cols-2", "grid-cols-3"];

function FactsSkeleton() {
  return (
    <div aria-hidden="true" className="grid grid-cols-3 gap-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-[66px] rounded-xl bg-white/60" />
      ))}
    </div>
  );
}

/** Fakta singkat dari data asli. Yang belum ada (tahun berdiri kosong, belum ada atlet) tidak tampil. */
async function HeroFacts() {
  const [settings, athletes, org] = await Promise.all([loadSettings(), loadAthletes(), loadOrganization()]);
  const facts: { dt: string; dd: string }[] = [];
  if (settings.founded_year) facts.push({ dt: "Berdiri", dd: settings.founded_year });
  if (athletes && athletes.data.length > 0) facts.push({ dt: `Atlet${athletes.period ? ` ${athletes.period}` : ""}`, dd: String(athletes.data.length) });
  const bidang = org?.units.filter((u) => u.code !== EX_OFFICIO).length ?? 0;
  if (bidang > 0) facts.push({ dt: "Bidang", dd: String(bidang) });
  if (facts.length === 0) return null;
  return (
    <dl className={`grid gap-3 ${FACT_COLS[facts.length]}`}>
      {facts.map((f) => (
        <div key={f.dt} className="min-w-0 rounded-xl bg-white/85 px-3 py-3 sm:px-4">
          <dt className="text-[13px] font-semibold text-abu">{f.dt}</dt>
          <dd className="display mt-0.5 text-[clamp(20px,5.6vw,30px)] leading-none break-words">{f.dd}</dd>
        </div>
      ))}
    </dl>
  );
}

async function HeroStamp() {
  const year = (await loadSettings()).founded_year;
  if (!year) return null;
  return (
    <span aria-hidden="true" className="display absolute bottom-[4%] left-[2%] -rotate-[8deg] border-[3px] border-arang bg-emas px-3 py-1 text-[clamp(18px,2.2vw,26px)] shadow-[5px_5px_0_var(--color-arang)]">
      Sejak {year}!
    </span>
  );
}

async function JoinLabel() {
  const period = (await loadRegistration())?.period;
  return period ? `Gabung ${period}` : "Gabung FABBIS";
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

/** Tiga berita terbaru: satu utama, dua kartu. Diambil saat halaman diminta, jadi berita baru langsung tampil. */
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
      <NewsFeature item={first} />
      {rest.length > 0 && (
        <ul className="mt-9 grid items-stretch gap-x-7 gap-y-9 md:grid-cols-2">
          {rest.map((n) => (
            <li key={n.slug}>
              <NewsCard item={n} level={3} />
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
          <ul className="relative grid items-start gap-6 border-l-4 border-arang pl-6 sm:grid-cols-2 md:pl-10">
            <span aria-hidden="true" className="absolute top-4 -left-[14px] size-6 rounded-full border-4 border-arang bg-emas" />
            {list.map((a) => (
              <li key={a.id}>
                <AchievementCard item={a} />
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

/** Dua fun game terdekat untuk bagian Main bareng. */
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
async function loadSchedules(): Promise<Schedule[] | null> {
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

async function AthletePeriod() {
  const period = (await loadAthletes())?.period;
  return period ? ` ${period}` : null;
}

async function HomeAthletes() {
  const list = await loadAthletes();
  if (!list) return <p className="rounded-2xl border-2 border-dashed border-garis p-8 text-abu">Daftar atlet sedang tidak bisa dimuat.</p>;
  if (list.data.length === 0) return <p className="rounded-2xl border-2 border-dashed border-garis p-8 font-semibold">Daftar atlet periode ini segera diumumkan.</p>;
  return <AthleteCarousel athletes={list.data} period={list.period ?? ""} />;
}

async function BoardPeriod() {
  const period = (await loadOrganization())?.period;
  return period ? ` ${period}` : null;
}

/** Ex-officio sebagai kartu besar, lalu ubin tiap bidang. */
async function HomeBoard() {
  const org = await loadOrganization();
  if (!org) return <p className="rounded-2xl border-2 border-dashed border-garis bg-white/80 p-8 text-abu">Daftar pengurus sedang tidak bisa dimuat.</p>;
  const exOfficio = org.units.find((u) => u.code === EX_OFFICIO);
  const bidang = org.units.filter((u) => u.code !== EX_OFFICIO);
  return (
    <>
      {exOfficio && exOfficio.board.length > 0 ? (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-6">
          {exOfficio.board.map((m, i) => (
            <div key={`${m.position}-${m.full_name}-${i}`} className={`transition duration-300 hover:-translate-y-1.5 ${i % 2 ? "rotate-[1.5deg]" : "-rotate-[1.5deg]"}`}>
              <HeroCard name={m.full_name} role={m.position} badge={badgeOf(m.position)} photo={m.photo_url} index={i} period={org.period ?? ""} size="besar" sizes="(max-width: 768px) 100vw, 33vw" />
            </div>
          ))}
        </div>
      ) : (
        <p className="max-w-[560px] rounded-2xl border-2 border-dashed border-garis bg-white/80 p-8 font-semibold">Susunan pengurus periode ini segera diumumkan.</p>
      )}

      {bidang.length > 0 && (
        <>
          <h3 className="display mt-24 mb-6 inline-block rounded-lg bg-white px-3 py-1 text-[clamp(40px,5vw,64px)] leading-[0.9]">Bidang</h3>
          <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-3">
            {bidang.map((u, i) => (
              <li key={u.code}>
                <Link
                  href={`/pengurus/${u.code}`}
                  className={`flex min-h-[180px] flex-col justify-between gap-6 rounded-2xl p-5.5 shadow-[0_18px_40px_-24px_rgb(40_8_8/0.5)] transition duration-300 hover:-translate-y-1.5 hover:rotate-[-1deg] ${TILE_COLORS[i % TILE_COLORS.length]}`}
                >
                  <span className="display text-[clamp(36px,3.6vw,52px)] leading-[0.9]">{u.short_name}</span>
                  <span className="text-sm font-medium">{u.name !== u.short_name ? u.name : u.main_duty}</span>
                </Link>
              </li>
            ))}
            {exOfficio && (
              <li>
                <Link href={`/pengurus/${EX_OFFICIO}`} className="flex min-h-[180px] flex-col justify-between gap-6 rounded-2xl border-2 border-dashed border-arang/40 bg-white/70 p-5.5 transition duration-300 hover:-translate-y-1.5">
                  <span className="display text-[clamp(36px,3.6vw,52px)] leading-[0.9]">{exOfficio.short_name}</span>
                  <span className="text-sm font-medium">{exOfficio.name}</span>
                </Link>
              </li>
            )}
          </ul>
        </>
      )}
    </>
  );
}

/** Status pendaftaran, atau null bila backend sedang tidak bisa dihubungi. */
async function loadRegistration(): Promise<RegistrationStatus | null> {
  try {
    return await getRegistrationStatus();
  } catch {
    return null;
  }
}

/** Pita di atas pembuka (tepat di bawah navbar), hanya saat pendaftaran sedang buka. */
async function RegistrationRibbon() {
  const status = await loadRegistration();
  if (!status) return null;
  const info = describeRegistration(status);
  if (info.phase !== "buka") return null;
  return (
    <aside aria-label="Pendaftaran anggota" className="border-b-4 border-arang bg-merah text-white">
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
      <Suspense fallback={null}>
        <RegistrationRibbon />
      </Suspense>
      <Hero
        intro={
          <Suspense fallback={<span aria-hidden="true" className="block h-[3.3em] rounded-md bg-white/60" />}>
            <HeroIntro />
          </Suspense>
        }
        facts={
          <Suspense fallback={<FactsSkeleton />}>
            <HeroFacts />
          </Suspense>
        }
        joinLabel={
          <Suspense fallback="Gabung FABBIS">
            <JoinLabel />
          </Suspense>
        }
        stamp={
          <Suspense fallback={null}>
            <HeroStamp />
          </Suspense>
        }
      />
      <AboutFabbis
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

      <section id="atlet" aria-labelledby="judul-atlet" className="scroll-mt-20 overflow-hidden pt-28 pb-10">
        <div className="wrap">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
            <SectionTitle id="judul-atlet">
              Atlet
              <Suspense fallback={null}>
                <AthletePeriod />
              </Suspense>
            </SectionTitle>
            <Link href="/atlet" className="py-2 font-semibold underline decoration-merah decoration-2 underline-offset-[6px] transition-[text-underline-offset] hover:underline-offset-[10px]">
              Semua atlet
            </Link>
          </div>
          <div className="mt-6">
            <Suspense fallback={<div aria-busy="true" aria-label="Memuat atlet" className="h-[420px] animate-pulse rounded-[20px] bg-foto-muda motion-reduce:animate-none" />}>
              <HomeAthletes />
            </Suspense>
          </div>
        </div>
      </section>

      <section id="prestasi" aria-labelledby="judul-prestasi" className="scroll-mt-20 overflow-x-clip bg-blush py-28">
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

      <section id="galeri" aria-labelledby="judul-galeri" className="flex min-h-svh scroll-mt-20 flex-col justify-center overflow-hidden bg-arang-2 py-16 text-white">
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

      <section id="berita" aria-labelledby="judul-berita" className="scroll-mt-20 overflow-hidden bg-white py-28">
        <div className="wrap">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
            <SectionTitle id="judul-berita" dir={-1}>News</SectionTitle>
            <Link href="/berita" className="py-2 font-semibold underline decoration-merah decoration-2 underline-offset-[6px] transition-[text-underline-offset] hover:underline-offset-[10px]">
              Semua berita
            </Link>
          </div>
          <Suspense fallback={<div aria-busy="true" aria-label="Memuat berita" className="aspect-[16/8] min-h-[420px] animate-pulse rounded-[20px] bg-foto-muda motion-reduce:animate-none" />}>
            <LatestNews />
          </Suspense>
        </div>
      </section>

      <section id="main-bareng" aria-labelledby="judul-main-bareng" className="scroll-mt-20 overflow-hidden bg-arang text-white">
        <div className="wrap py-28">
          <SectionTitle id="judul-main-bareng" light>Main bareng</SectionTitle>
          <p className="mt-4 max-w-[60ch] text-[18px] text-[#e9dcda]">Latihan rutin untuk anggota, fun game untuk siapa saja, dan wasit untuk acaramu.</p>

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
              <div aria-hidden="true" className="halftone absolute inset-0 [--ht:rgb(0_0_0/0.2)] [mask-image:radial-gradient(circle_at_90%_10%,#000,transparent_60%)]" />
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

      <section id="pengurus" aria-labelledby="judul-pengurus" className="scroll-mt-20 overflow-hidden py-28">
        <div className="wrap">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
            <SectionTitle id="judul-pengurus">
              Pengurus
              <Suspense fallback={null}>
                <BoardPeriod />
              </Suspense>
            </SectionTitle>
            <Link href={`/pengurus/${EX_OFFICIO}`} className="rounded-md bg-white/80 px-3 py-2 font-semibold underline decoration-merah decoration-2 underline-offset-[6px]">
              Lihat Ex-officio
            </Link>
          </div>
          <Suspense fallback={<div aria-busy="true" aria-label="Memuat pengurus" className="h-[420px] animate-pulse rounded-[20px] bg-foto-muda motion-reduce:animate-none" />}>
            <HomeBoard />
          </Suspense>
        </div>
      </section>
      <section id="daftar" aria-labelledby="judul-daftar" className="relative scroll-mt-20 overflow-hidden border-y-[6px] border-arang bg-merah text-white">
        <div aria-hidden="true" className="halftone absolute inset-0 [--ht:rgb(0_0_0/0.22)] [mask-image:linear-gradient(115deg,#000,transparent_65%)]" />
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
            <JoinMap steps={["Isi formulir online", "Hadir di Tour and Exhibition", "Resmi jadi anggota FABBIS"]} />
          </div>
        </div>
      </section>

      <ScrollFx />
    </>
  );
}
