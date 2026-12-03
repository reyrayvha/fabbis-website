import type { Metadata } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import { CourtBackground } from "@/components/court-background";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const barlow = Barlow({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const barlowCondensed = Barlow_Condensed({
  variable: "--font-barlow-condensed",
  subsets: ["latin"],
  weight: ["600", "700"],
});

export const metadata: Metadata = {
  title: { default: "FABBIS, UKM Bola Basket UIN Sunan Gunung Djati Bandung", template: "%s | FABBIS" },
  description: "Family of Basketball: jadwal latihan, atlet, pengurus, berita, dan pendaftaran anggota FABBIS UIN Sunan Gunung Djati Bandung.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${barlow.variable} ${barlowCondensed.variable} antialiased`}>
      <body className="flex min-h-screen flex-col">
        <a href="#isi" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2">
          Langsung ke isi
        </a>
        <CourtBackground />
        <SiteHeader />
        <main id="isi" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
