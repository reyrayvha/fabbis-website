"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useRef } from "react";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";

const NAV = [
  { href: "/", label: "Beranda" },
  { href: "/berita", label: "Berita" },
  { href: "/#jadwal", label: "Jadwal" },
  { href: "/atlet", label: "Atlet" },
  { href: "/#pengurus", label: "Pengurus" },
  { href: "/tentang", label: "Tentang" },
];

const linkClass =
  "bg-[linear-gradient(var(--color-merah),var(--color-merah))] bg-[length:0_3px] bg-left-bottom bg-no-repeat py-2.5 text-[15px] font-semibold whitespace-nowrap transition-[background-size] duration-300 hover:bg-[length:100%_3px] aria-[current=page]:bg-[length:100%_3px]";

function NavLinks({ pathname }: { pathname: string | null }) {
  const active = (href: string) =>
    pathname !== null && (href === "/" ? pathname === "/" : href.startsWith("/#") ? false : pathname.startsWith(href));
  return NAV.map((item) => (
    <Link key={item.href} href={item.href} aria-current={active(item.href) ? "page" : undefined} className={linkClass}>
      {item.label}
    </Link>
  ));
}

/** Alamat halaman baru diketahui saat diminta (rute dinamis), jadi dipisah dan dibungkus Suspense. */
function ActiveNavLinks() {
  return <NavLinks pathname={usePathname()} />;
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
          <Suspense fallback={<NavLinks pathname={null} />}>
            <ActiveNavLinks />
          </Suspense>
        </nav>
      </div>
      <div ref={bar} aria-hidden="true" className="h-[3px] origin-left scale-x-0 bg-merah" />
    </header>
  );
}
