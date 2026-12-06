"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useId, useRef, useState } from "react";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";

/** Menu menggulir ke bagian Beranda. `paths`: halaman lengkap yang membuat menu itu menyala. */
const NAV = [
  { id: "tentang", label: "Tentang", paths: ["/tentang"] },
  { id: "tim", label: "Tim", paths: ["/tim", "/pengurus", "/alumni"] },
  { id: "prestasi", label: "Prestasi", paths: ["/prestasi"] },
  { id: "kabar", label: "Kabar", paths: ["/berita"] },
  { id: "kegiatan", label: "Kegiatan", paths: ["/fun-game", "/wasit"] },
  { id: "daftar", label: "Gabung", paths: ["/daftar"] },
];

/** Bagian Beranda yang dipantau, urut dari atas. Galeri tidak punya menu, jadi tidak menyalakan apa pun. */
const SPY = ["tentang", "tim", "prestasi", "galeri", "kabar", "kegiatan", "daftar"];

/** Garis bawah merah yang tumbuh saat hover dan tetap penuh pada menu yang menyala. */
const UNDERLINE =
  "bg-[linear-gradient(var(--color-merah),var(--color-merah))] bg-no-repeat bg-left-bottom transition-[background-size] duration-300 hover:bg-[length:100%_3px] aria-[current=location]:bg-[length:100%_3px] aria-[current=page]:bg-[length:100%_3px]";
const BAR_LINK = `${UNDERLINE} bg-[length:0_3px] py-2 text-[15px] font-semibold whitespace-nowrap`;
const DRAWER_LINK = `${UNDERLINE} bg-[length:0_4px] display block py-2 text-[34px] leading-none`;

/** Gulir ke bagian Beranda (memakai scroll-margin dan scroll-behavior dari CSS), lalu perbarui alamat. */
function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  // Tunggu laci menu tertutup (kunci scroll halaman dilepas) sebelum menggulir.
  requestAnimationFrame(() => requestAnimationFrame(() => el.scrollIntoView({ block: "start" })));
  if (location.hash !== `#${id}`) history.pushState(history.state, "", `#${id}`);
}

/** Di Beranda, bagian yang sedang dibaca (judulnya sudah lewat sepertiga atas layar). */
function useCurrentSection(pathname: string | null) {
  const [current, setCurrent] = useState<string | null>(null);
  useEffect(() => {
    if (pathname !== "/") return;
    const update = () => {
      const line = window.innerHeight * 0.35;
      let found: string | null = null;
      for (const id of SPY) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) found = id;
      }
      setCurrent(found);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      setCurrent(null);
    };
  }, [pathname]);
  return current;
}

function NavLinks({ className, onNavigate }: { className: string; onNavigate?: () => void }) {
  const pathname = usePathname();
  const current = useCurrentSection(pathname);
  return NAV.map((item) => {
    const onHome = pathname === "/";
    const active = onHome ? current === item.id : pathname !== null && item.paths.some((p) => pathname.startsWith(p));
    return (
      <Link
        key={item.id}
        href={`/#${item.id}`}
        onClick={(e) => {
          onNavigate?.();
          if (onHome) {
            // Di Beranda gulir sendiri: Next tidak menggulir lagi bila alamat sudah berakhiran #bagian
            // yang sama (misalnya Tentang diklik dua kali dengan scroll di antaranya).
            e.preventDefault();
            scrollToSection(item.id);
          }
        }}
        aria-current={active ? (onHome ? "location" : "page") : undefined} className={className}>
        {item.label}
      </Link>
    );
  });
}

/** Tanpa data rute (saat prarender): menu tanpa yang menyala. */
function PlainLinks({ className }: { className: string }) {
  return NAV.map((item) => (
    <Link key={item.id} href={`/#${item.id}`} className={className}>
      {item.label}
    </Link>
  ));
}

/**
 * Navbar mengambang: pil komik di atas halaman. Layar lebar: enam menu di dalam pil.
 * Ponsel dan tablet: tombol Menu yang membuka kartu berisi menu.
 */
export function SiteHeader() {
  const root = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLDivElement>(null);
  const drawerId = useId();
  const [open, setOpen] = useState(false);

  // Pil bersembunyi saat scroll turun dan muncul saat scroll naik. Fokus keyboard di dalam pil
  // (Tab) memunculkannya dan menahannya tetap tampil, supaya menu yang terfokus selalu terlihat.
  useGSAP(
    () => {
      const header = root.current;
      if (!header) return;
      const show = gsap.quickTo(header, "yPercent", { duration: 0.35, ease: "power3.out" });
      const keyboardFocus = () => header.querySelector(":focus-visible") !== null;
      ScrollTrigger.create({
        start: 0,
        end: "max",
        onUpdate(self) {
          const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          if (reduce) return;
          // -130%: bayangan komik di bawah pil ikut tersembunyi.
          show(self.direction === 1 && self.scroll() > 240 && !keyboardFocus() ? -130 : 0);
        },
      });
      const reveal = () => keyboardFocus() && show(0);
      header.addEventListener("focusin", reveal);
      return () => header.removeEventListener("focusin", reveal);
    },
    { scope: root },
  );

  // Kartu menu terbuka: fokus ke menu pertama, Escape menutup, halaman di belakang tidak bergulir.
  useEffect(() => {
    if (!open) return;
    const button = toggle.current;
    drawer.current?.querySelector<HTMLElement>("a")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const close = () => window.innerWidth >= 1024 && setOpen(false);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", close);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", close);
      button?.focus();
    };
  }, [open]);

  return (
    <>
      <header ref={root} className="pointer-events-none fixed inset-x-0 top-0 z-40 px-3 pt-3">
        <div className="pointer-events-auto relative mx-auto flex max-w-[1180px] items-center justify-between gap-6 rounded-full border-[3px] border-arang bg-white py-1.5 pr-2 pl-2 shadow-[5px_5px_0_var(--color-arang)] lg:pr-7">
          <Link
            href="/"
            onClick={(e) => {
              // Di Beranda: kembali ke atas sendiri (Next tidak menggulir bila alamatnya sama).
              if (location.pathname !== "/") return;
              e.preventDefault();
              window.scrollTo({ top: 0 });
              if (location.hash) history.pushState(history.state, "", "/");
            }}
            className="flex min-h-11 items-center gap-2.5 rounded-full pr-2"
          >
            <Image src="/logo-fabbis.png" alt="Logo FABBIS" width={44} height={44} priority />
            <span className="display text-[26px] leading-none">FABBIS</span>
          </Link>
          <nav aria-label="Navigasi utama" className="hidden gap-7 lg:flex">
            <Suspense fallback={<PlainLinks className={BAR_LINK} />}>
              <NavLinks className={BAR_LINK} />
            </Suspense>
          </nav>
          <button
            ref={toggle}
            type="button"
            aria-expanded={open}
            aria-controls={drawerId}
            onClick={() => setOpen((o) => !o)}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-arang px-5 font-bold text-white transition-colors hover:bg-merah lg:hidden"
          >
            <span aria-hidden="true" className="relative block h-3 w-4">
              <span className={`absolute left-0 h-[2.5px] w-4 bg-current transition-transform ${open ? "top-[5px] rotate-45" : "top-0"}`} />
              <span className={`absolute left-0 h-[2.5px] w-4 bg-current transition-transform ${open ? "top-[5px] -rotate-45" : "top-[9.5px]"}`} />
            </span>
            {open ? "Tutup" : "Menu"}
          </button>
        </div>

        {open && (
          <div id={drawerId} ref={drawer} className="pointer-events-auto relative mx-auto mt-3 max-w-[1180px] lg:hidden">
            <nav aria-label="Menu" className="komik blok flex flex-col px-6 py-4">
              <Suspense fallback={<PlainLinks className={DRAWER_LINK} />}>
                <NavLinks className={`${DRAWER_LINK} self-start`} onNavigate={() => setOpen(false)} />
              </Suspense>
            </nav>
          </div>
        )}
      </header>
      {open && <div aria-hidden="true" onClick={() => setOpen(false)} className="fixed inset-0 z-30 bg-arang/40 lg:hidden" />}
      {/* Ruang setinggi pil supaya judul halaman tidak tertutup. Beranda menariknya ke atas (margin negatif) supaya pil melayang di atas pembuka. */}
      <div aria-hidden="true" className="h-[84px]" />
    </>
  );
}
