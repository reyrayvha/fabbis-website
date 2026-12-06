"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";

/** Menu menggulir ke bagian Beranda. `paths`: halaman lengkap yang membuat menu itu menyala. */
const NAV = [
  { id: "tentang", label: "Tentang", paths: ["/tentang"] },
  { id: "atlet", label: "Atlet", paths: ["/atlet"] },
  { id: "prestasi", label: "Prestasi", paths: ["/prestasi"] },
  { id: "berita", label: "News", paths: ["/berita"] },
  { id: "main-bareng", label: "Main bareng", paths: ["/fun-game", "/wasit"] },
  { id: "pengurus", label: "Pengurus", paths: ["/pengurus", "/alumni"] },
  { id: "daftar", label: "Gabung", paths: ["/daftar"] },
];

/** Bagian Beranda yang dipantau, urut dari atas. Galeri tidak punya menu, jadi tidak menyalakan apa pun. */
const SPY = ["tentang", "atlet", "prestasi", "galeri", "berita", "main-bareng", "pengurus", "daftar"];

const linkClass =
  "bg-[linear-gradient(var(--color-merah),var(--color-merah))] bg-[length:0_3px] bg-left-bottom bg-no-repeat py-2.5 text-[15px] font-semibold whitespace-nowrap transition-[background-size] duration-300 hover:bg-[length:100%_3px] aria-[current=location]:bg-[length:100%_3px] aria-[current=page]:bg-[length:100%_3px]";

function NavLinks({ pathname, current }: { pathname: string | null; current: string | null }) {
  return NAV.map((item) => {
    const onHome = pathname === "/";
    const active = onHome ? current === item.id : pathname !== null && item.paths.some((p) => pathname.startsWith(p));
    return (
      <Link key={item.id} href={`/#${item.id}`} data-nav={item.id} aria-current={active ? (onHome ? "location" : "page") : undefined} className={linkClass}>
        {item.label}
      </Link>
    );
  });
}

/** Di Beranda, menu bagian yang sedang dibaca menyala (bagian yang judulnya sudah lewat sepertiga atas layar). */
function ActiveNavLinks() {
  const pathname = usePathname();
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

  // Di ponsel baris menu bisa digeser: menu yang menyala digeser supaya terlihat.
  useEffect(() => {
    if (!current) {
      document.querySelector("header nav")?.scrollTo({ left: 0, behavior: "smooth" });
      return;
    }
    const link = document.querySelector<HTMLElement>(`[data-nav="${current}"]`);
    const nav = link?.parentElement;
    if (!link || !nav || nav.scrollWidth <= nav.clientWidth) return;
    const left = link.offsetLeft - nav.offsetLeft;
    if (left < nav.scrollLeft || left + link.offsetWidth > nav.scrollLeft + nav.clientWidth) {
      nav.scrollTo({ left: Math.max(0, left - 24), behavior: "smooth" });
    }
  }, [current]);

  return <NavLinks pathname={pathname} current={current} />;
}

export function SiteHeader() {
  const root = useRef<HTMLElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  // Header bersembunyi saat scroll turun dan muncul saat scroll naik; garis merah menunjukkan posisi baca.
  useGSAP(
    () => {
      const show = gsap.quickTo(root.current, "yPercent", { duration: 0.35, ease: "power3.out" });
      const progress = gsap.quickSetter(bar.current, "scaleX");
      ScrollTrigger.create({
        start: 0,
        end: "max",
        onUpdate(self) {
          progress(self.progress);
          const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          if (reduce) return;
          show(self.direction === 1 && self.scroll() > 240 ? -100 : 0);
        },
      });
    },
    { scope: root },
  );

  return (
    <header ref={root} className="sticky top-0 z-40 border-b border-[#efe4e2] bg-white/95 backdrop-blur">
      <div className="wrap flex flex-wrap items-center justify-between gap-x-8 gap-y-2 py-3">
        <Link href="/" className="flex min-h-11 items-center gap-3">
          <Image src="/logo-fabbis.png" alt="Logo FABBIS" width={46} height={46} priority />
          <span className="display text-[26px] leading-none">FABBIS</span>
        </Link>
        <nav aria-label="Navigasi utama" className="order-3 flex max-w-full basis-full gap-7 overflow-x-auto lg:order-none lg:basis-auto">
          <Suspense fallback={<NavLinks pathname={null} current={null} />}>
            <ActiveNavLinks />
          </Suspense>
        </nav>
      </div>
      <div ref={bar} aria-hidden="true" className="h-[3px] origin-left scale-x-0 bg-merah" />
    </header>
  );
}
