import Image from "next/image";
import Link from "next/link";

/** Isi 404 bersama; di situs publik dipakai di dalam `<main>` milik layout (lihat app/(public)/not-found.tsx). */
export function NotFoundContent({ logo = true }: { logo?: boolean }) {
  return (
    <div className="grid place-items-center bg-merah px-5 py-16 text-white">
      <div className="w-full max-w-[640px]">
        {logo && (
          <Link href="/" className="mb-10 flex w-fit items-center gap-3">
            <span className="grid size-12 place-items-center rounded-full bg-white">
              <Image src="/logo-fabbis.png" alt="" width={40} height={40} />
            </span>
            <span className="display text-[24px] leading-none">FABBIS</span>
          </Link>
        )}
        <p className="display inline-block -rotate-2 border-[3px] border-arang bg-emas px-3 py-1 text-[22px] text-arang shadow-[5px_5px_0_var(--color-arang)]">Air ball!</p>
        <h1 className="display mt-5 text-[clamp(56px,12vw,128px)] leading-[0.85] [text-shadow:5px_5px_0_var(--color-arang)]">Halaman tidak ditemukan</h1>
        <p className="mt-5 max-w-[34em] text-[19px] text-[#ffe1dd]">Alamatnya mungkin salah ketik, atau halamannya sudah dipindah atau diarsipkan.</p>
        <nav aria-label="Pilihan halaman" className="mt-9 flex flex-wrap gap-3">
          <Link href="/" className="inline-flex min-h-[52px] items-center rounded-lg border-4 border-arang bg-white px-6 font-bold text-arang shadow-[6px_6px_0_var(--color-arang)] transition hover:-translate-y-0.5 hover:bg-emas">
            Ke Beranda
          </Link>
          <Link href="/berita" className="inline-flex min-h-[52px] items-center rounded-lg px-4 font-semibold underline decoration-emas decoration-2 underline-offset-[6px]">
            Baca berita
          </Link>
        </nav>
      </div>
    </div>
  );
}
