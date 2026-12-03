import type { Metadata } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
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
  // Alamat situs untuk tautan lengkap di pratinjau berbagi (WhatsApp, dsb.). Isi SITE_URL di server.
  metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
  title: { default: "FABBIS, UKM Bola Basket UIN Sunan Gunung Djati Bandung", template: "%s | FABBIS" },
  description: "Family of Basketball: jadwal latihan, atlet, pengurus, berita, dan pendaftaran anggota FABBIS UIN Sunan Gunung Djati Bandung.",
};

// Kerangka bersama. Situs publik menambah header, footer, dan latar lapangan di (public)/layout.tsx;
// panel admin memakai admin/layout.tsx tanpa hiasan.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${barlow.variable} ${barlowCondensed.variable} antialiased`}>
      <body className="flex min-h-screen flex-col">
        <a href="#isi" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2">
          Langsung ke isi
        </a>
        {children}
      </body>
    </html>
  );
}
