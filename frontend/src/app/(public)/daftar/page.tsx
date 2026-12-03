import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { RegistrationForm } from "@/components/registration-form";
import { describeRegistration, getRegistrationStatus } from "@/lib/registration-status";
import type { RegistrationStatus } from "@/lib/types";

export const metadata: Metadata = {
  title: "Daftar anggota",
  description: "Formulir pendaftaran anggota FABBIS, UKM Bola Basket UIN Sunan Gunung Djati Bandung. Semua jurusan dan angkatan, pemula boleh.",
};

const STEPS = ["Isi formulir ini", "Hadir di Tour and Exhibition", "Resmi jadi anggota FABBIS"];

export default function DaftarPage() {
  return (
    <>
      <section aria-labelledby="judul-daftar" className="overflow-hidden">
        <div className="wrap pt-20 pb-10">
          <h1 id="judul-daftar" className="display text-[clamp(60px,13vw,196px)] leading-[0.82]">
            Daftar
          </h1>
          <ol className="mt-6 flex flex-wrap gap-2">
            {STEPS.map((s, i) => (
              <li key={s} className="flex items-center gap-2 rounded-full border-2 border-arang bg-white px-4 py-1.5 text-[15px] font-semibold">
                <span className="display grid size-6 place-items-center rounded-full bg-merah text-[15px] text-white">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section aria-label="Formulir pendaftaran" className="rounded-t-[32px] bg-white">
        <div className="wrap pt-10 pb-28">
          <Suspense fallback={<FormSkeleton />}>
            <DaftarContent />
          </Suspense>
        </div>
      </section>
    </>
  );
}

async function DaftarContent() {
  let status: RegistrationStatus;
  try {
    status = await getRegistrationStatus();
  } catch {
    return (
      <div role="alert" className="max-w-[640px] rounded-2xl border-2 border-merah bg-blush p-6">
        <p className="font-semibold">Info pendaftaran sedang tidak bisa dimuat.</p>
        <p className="mt-1 text-abu">Coba muat ulang halaman ini sebentar lagi.</p>
      </div>
    );
  }

  const info = describeRegistration(status);
  if (info.phase !== "buka" || !status.period) {
    const title = {
      segera: `Pendaftaran ${status.period ?? ""} segera dibuka`,
      selesai: `Pendaftaran ${status.period ?? ""} sudah ditutup`,
      "belum-ada": "Pendaftaran belum dibuka",
      buka: "",
    }[info.phase];
    return (
      <div className="max-w-[640px] rounded-[20px] border-4 border-arang p-7 shadow-[8px_8px_0_var(--color-arang)]">
        <h2 className="display text-[clamp(34px,5vw,48px)] leading-[0.95]">{title}</h2>
        <p className="mt-3 text-[17px]">{info.text}.</p>
        <p className="mt-1 text-abu">Ikuti kabar terbaru di halaman berita FABBIS.</p>
        <Link href="/berita" className="mt-5 inline-flex min-h-[52px] items-center rounded-lg bg-merah px-6 font-semibold text-white transition hover:-translate-y-0.5 hover:bg-merah-tua">
          Baca berita FABBIS
        </Link>
      </div>
    );
  }

  return <RegistrationForm period={status.period} closesText={info.text} />;
}

function FormSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat formulir" className="max-w-[720px] space-y-6">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="h-[76px] animate-pulse rounded-lg bg-foto-muda motion-reduce:animate-none" />
      ))}
    </div>
  );
}
