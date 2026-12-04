import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Masuk" };

export default function LoginPage() {
  return (
    <main id="isi" className="grid flex-1 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="hidden flex-col justify-between bg-arang p-12 text-white md:flex">
        <Link href="/" className="inline-flex items-center gap-3 self-start text-[15px] text-[#cdbfbc] hover:text-white">
          <span aria-hidden="true">←</span> Kembali ke situs
        </Link>
        <div>
          <span className="grid size-28 place-items-center rounded-full bg-white">
            <Image src="/logo-fabbis.png" alt="" width={96} height={96} priority />
          </span>
          <p className="display mt-8 text-[64px] leading-[0.9]">
            Panel admin
            <br />
            <span className="text-merah">FABBIS</span>
          </p>
          <p className="mt-5 max-w-[34ch] text-[#cdbfbc]">
            Kelola berita, pendaftaran, jadwal, atlet, dan pengurus.
          </p>
        </div>
        <p className="text-[14px] text-[#a99c99]">Akun dibuat oleh super admin. Lupa password? Minta super admin menggantinya.</p>
      </div>

      <div className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 flex items-center gap-3 md:hidden">
            <Image src="/logo-fabbis.png" alt="" width={44} height={44} priority />
            <span className="display text-[24px]">Panel admin FABBIS</span>
          </div>
          <h1 className="display text-[44px]">Masuk</h1>
          <p className="mt-2 text-abu">Pakai email dan password akun admin kamu.</p>
          <LoginForm />
          <p className="mt-8 text-[14px] text-abu md:hidden">
            Lupa password? Minta super admin menggantinya. <Link href="/" className="underline">Kembali ke situs</Link>
          </p>
        </div>
      </div>
    </main>
  );
}
