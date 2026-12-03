import Image from "next/image";
import Link from "next/link";

const NAVIGASI = [
  { href: "/", label: "Beranda" },
  { href: "/#tentang", label: "Tentang FABBIS" },
  { href: "/berita", label: "Berita" },
  { href: "/#jadwal", label: "Jadwal latihan" },
  { href: "/atlet", label: "Atlet" },
  { href: "/#pengurus", label: "Pengurus" },
];

// Tautan Instagram dan TikTok nanti diambil dari GET /settings; sementara "#".
const TAUTAN = [
  { href: "/#daftar", label: "Daftar anggota 2027" },
  { href: "#", label: "Instagram FABBIS" },
  { href: "#", label: "TikTok FABBIS" },
  { href: "https://uinsgd.ac.id", label: "UIN Sunan Gunung Djati Bandung", external: true },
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
            <p className="mt-3 text-[15px] text-[#cdbfbc]">[Alamat sekretariat]</p>
            <div className="mt-6 flex gap-2.5">
              <a href="#" aria-label="Instagram FABBIS" className="grid size-11 place-items-center rounded-lg bg-arang-2 transition hover:bg-merah">
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="18" height="18" rx="5" />
                  <circle cx="12" cy="12" r="4" />
                  <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
                </svg>
              </a>
              <a href="#" aria-label="TikTok FABBIS" className="grid size-11 place-items-center rounded-lg bg-arang-2 transition hover:bg-merah">
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5" />
                  <path d="M14 3c.5 3 2.5 5 5.5 5.2" />
                </svg>
              </a>
            </div>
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
              {TAUTAN.map((l) => (
                <li key={l.label}>
                  {l.external ? (
                    <a href={l.href} target="_blank" rel="noopener noreferrer" className={linkClass}>
                      {l.label}
                    </a>
                  ) : (
                    <Link href={l.href} className={linkClass}>
                      {l.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t border-arang-3 pt-6 text-[14px] text-[#a99c99]">
          <span>© 2026 UKM Bola Basket FABBIS.</span>
          <span>
            Dikembangkan oleh <span className="font-semibold text-white">[Nama pengembang]</span>
          </span>
        </div>
      </div>
    </footer>
  );
}
