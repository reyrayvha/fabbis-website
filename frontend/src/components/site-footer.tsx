import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { loadSettings } from "@/lib/site";

/** Tautan dikelompokkan supaya mudah dipindai; Beranda cukup lewat logo. */
const GRUP = [
  {
    title: "Kenalan",
    links: [
      { href: "/tentang", label: "Tentang FABBIS" },
      { href: "/#keluarga", label: "Keluarga FABBIS" },
      { href: "/atlet", label: "Atlet" },
      { href: "/prestasi", label: "Prestasi" },
      { href: "/alumni", label: "Alumni" },
    ],
  },
  {
    title: "Kabar",
    links: [
      { href: "/berita", label: "Berita" },
      { href: "/galeri", label: "Galeri" },
      { href: "/#jadwal", label: "Jadwal latihan" },
    ],
  },
  {
    title: "Ikut main",
    links: [
      { href: "/daftar", label: "Daftar anggota" },
      { href: "/fun-game", label: "Fun game" },
      { href: "/wasit", label: "Minta wasit" },
    ],
  },
];

const linkClass = "inline-block py-1 text-[15px] text-[#cdbfbc] transition-colors hover:text-white hover:underline hover:decoration-merah hover:decoration-2 hover:underline-offset-4";

export function SiteFooter() {
  return (
    <footer className="border-t-[6px] border-merah bg-arang text-white">
      <div className="wrap pt-16 pb-8">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-16">
          <div className="max-w-[440px]">
            <Link href="/" className="inline-flex items-center gap-3">
              <span className="grid size-14 shrink-0 place-items-center rounded-full border-[3px] border-merah bg-white">
                <Image src="/logo-fabbis.png" alt="" width={44} height={44} />
              </span>
              <span className="display text-[26px] leading-[0.95]">
                UKM Bola Basket
                <span className="block text-emas">FABBIS</span>
              </span>
            </Link>
            <p className="mt-5 text-[15px] leading-relaxed text-[#cdbfbc]">
              Family of Basketball, UKM bola basket UIN Sunan Gunung Djati Bandung. Terbuka untuk semua jurusan dan angkatan, dari pemula sampai pemain kejuaraan.
            </p>
            <Suspense fallback={null}>
              <AddressAndSocials />
            </Suspense>
          </div>

          <nav aria-label="Tautan situs" className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3">
            {GRUP.map((g) => (
              <div key={g.title}>
                <h2 className="display text-[15px] tracking-wide text-emas uppercase">{g.title}</h2>
                <ul className="mt-3">
                  {g.links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} className={linkClass}>
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="mt-14 flex flex-col gap-2 border-t border-arang-3 pt-6 text-[14px] text-[#a99c99] sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-8">
          <span>
            © 2026 UKM Bola Basket FABBIS ·{" "}
            <a href="https://uinsgd.ac.id" target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:text-white hover:underline">
              UIN Sunan Gunung Djati Bandung
            </a>
          </span>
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
      {settings.address && (
        <p className="mt-4 flex gap-2 text-[15px] text-[#cdbfbc]">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0 text-merah">
            <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" />
            <circle cx="12" cy="9.5" r="2.5" />
          </svg>
          <span>{settings.address}</span>
        </p>
      )}
      {links.length > 0 && (
        <div className="mt-6 flex gap-2.5">
          {links.map((l) => (
            <a key={l.key} href={l.href} target="_blank" rel="noopener noreferrer" aria-label={l.label} className="grid size-11 place-items-center rounded-full border-2 border-white bg-arang shadow-[3px_3px_0_var(--color-merah)] transition hover:-translate-y-0.5 hover:bg-merah hover:shadow-[3px_3px_0_var(--color-white)]">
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

async function Developer() {
  const name = (await loadSettings()).developer_name;
  if (!name) return null;
  return (
    <span>
      Dikembangkan oleh <span className="font-semibold text-white">{name}</span>
    </span>
  );
}
