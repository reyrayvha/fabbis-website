import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { loadSettings } from "@/lib/site";

const NAVIGASI = [
  { href: "/", label: "Beranda" },
  { href: "/tentang", label: "Tentang FABBIS" },
  { href: "/berita", label: "Berita" },
  { href: "/galeri", label: "Galeri" },
  { href: "/#jadwal", label: "Jadwal latihan" },
  { href: "/atlet", label: "Atlet" },
  { href: "/#keluarga", label: "Keluarga FABBIS" },
  { href: "/prestasi", label: "Prestasi" },
  { href: "/alumni", label: "Alumni" },
  { href: "/fun-game", label: "Fun game" },
  { href: "/wasit", label: "Minta wasit" },
];

const linkClass = "inline-block py-1 text-[15px] text-[#cdbfbc] transition hover:text-white hover:underline hover:decoration-merah hover:decoration-2 hover:underline-offset-4";

export function SiteFooter() {
  return (
    <footer className="border-t-[6px] border-merah bg-arang text-white">
      <div className="wrap pt-16 pb-8">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-[1.6fr_1fr_1fr] md:gap-x-12">
          <div className="col-span-2 max-w-[440px] md:col-span-1">
            <Link href="/" className="inline-flex items-center gap-3">
              <span className="grid size-12 place-items-center rounded-full bg-white">
                <Image src="/logo-fabbis.png" alt="" width={40} height={40} />
              </span>
              <span className="display text-[24px] leading-none">
                UKM Bola Basket FABBIS
              </span>
            </Link>
            <p className="mt-5 text-[15px] leading-relaxed text-[#cdbfbc]">
              Family of Basketball, UKM bola basket UIN Sunan Gunung Djati Bandung. Terbuka untuk semua jurusan dan angkatan, dari pemula sampai pemain kejuaraan.
            </p>
            <Suspense fallback={null}>
              <AddressAndSocials />
            </Suspense>
          </div>

          <nav aria-labelledby="footer-navigasi">
            <h2 id="footer-navigasi" className="display text-[20px] text-white">
              Navigasi
            </h2>
            <ul className="mt-3">
              {NAVIGASI.map((l) => (
                <li key={l.label}>
                  <Link href={l.href} className={linkClass}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-labelledby="footer-tautan">
            <h2 id="footer-tautan" className="display text-[20px] text-white">
              Tautan
            </h2>
            <ul className="mt-3">
              <li>
                <Link href="/daftar" className={linkClass}>
                  Daftar anggota
                </Link>
              </li>
              <Suspense fallback={null}>
                <SocialLinks />
              </Suspense>
              <li>
                <a href="https://uinsgd.ac.id" target="_blank" rel="noopener noreferrer" className={linkClass}>
                  UIN Sunan Gunung Djati Bandung
                </a>
              </li>
            </ul>
          </nav>
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t border-arang-3 pt-6 text-[14px] text-[#a99c99]">
          <span>© 2026 UKM Bola Basket FABBIS.</span>
          <Suspense fallback={null}>
            <Developer />
          </Suspense>
        </div>
      </div>
    </footer>
  );
}

const SOCIAL = [
  {
    key: "instagram_url",
    label: "Instagram FABBIS",
    icon: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
      </>
    ),
  },
  {
    key: "tiktok_url",
    label: "TikTok FABBIS",
    icon: (
      <>
        <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5" />
        <path d="M14 3c.5 3 2.5 5 5.5 5.2" />
      </>
    ),
  },
] as const;

/** Akun media sosial yang sudah diisi admin; yang kosong tidak tampil. */
async function socials() {
  const settings = await loadSettings();
  return SOCIAL.map((s) => ({ ...s, href: settings[s.key] })).filter((s) => s.href);
}

async function AddressAndSocials() {
  const [settings, links] = await Promise.all([loadSettings(), socials()]);
  return (
    <>
      {settings.address && <p className="mt-3 text-[15px] text-[#cdbfbc]">{settings.address}</p>}
      {links.length > 0 && (
        <div className="mt-6 flex gap-2.5">
          {links.map((l) => (
            <a key={l.key} href={l.href} target="_blank" rel="noopener noreferrer" aria-label={l.label} className="grid size-11 place-items-center rounded-lg bg-arang-2 transition hover:bg-merah">
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                {l.icon}
              </svg>
            </a>
          ))}
        </div>
      )}
    </>
  );
}

async function SocialLinks() {
  return (await socials()).map((l) => (
    <li key={l.key}>
      <a href={l.href} target="_blank" rel="noopener noreferrer" className={linkClass}>
        {l.label}
      </a>
    </li>
  ));
}

async function Developer() {
  const name = (await loadSettings()).developer_name;
  if (!name) return null;
  return (
    <span>
      Dikembangkan oleh <span className="font-semibold text-white">{name}</span>
    </span>
  );
}
