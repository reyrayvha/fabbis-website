import type { Metadata } from "next";
import { Suspense } from "react";
import { RefereeForm } from "@/components/referee-form";
import { formatRupiah } from "@/lib/format";
import { serverGet } from "@/lib/server-api";
import type { RefereeFee } from "@/lib/types";

export const metadata: Metadata = {
  title: "Minta wasit",
  description: "Ajukan wasit bola basket dari FABBIS, UKM Bola Basket UIN Sunan Gunung Djati Bandung, untuk turnamen atau pertandinganmu.",
};

const STEPS = ["Isi formulir ini", "Pengurus menghubungi lewat WhatsApp", "Bayar langsung, wasit datang"];

export default function WasitPage() {
  return (
    <>
      <section aria-labelledby="judul-wasit" className="overflow-hidden">
        <div className="wrap pt-20 pb-10">
          <h1 id="judul-wasit" className="display text-[clamp(60px,13vw,196px)] leading-[0.82]">
            Minta wasit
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
      <section aria-label="Formulir permintaan wasit" className="rounded-t-[32px] bg-white">
        <div className="wrap pt-10 pb-28">
          <Suspense fallback={<FormSkeleton />}>
            <WasitContent />
          </Suspense>
        </div>
      </section>
    </>
  );
}

async function WasitContent() {
  let fee: number | null = null;
  try {
    fee = (await serverGet<RefereeFee>("/referee-fee"))?.fee_per_referee ?? null;
  } catch {
    // Formulir tetap bisa dipakai; perkiraan biaya disembunyikan.
  }
  return (
    <>
      <p className="mb-10 max-w-[62ch] text-[18px]">
        Wasit FABBIS bisa diminta siapa saja: himpunan, fakultas, sekolah, atau komunitas.
        {fee !== null && (
          <>
            {" "}Tarifnya <strong>{formatRupiah(fee)} per wasit untuk satu match</strong>.
          </>
        )}{" "}
        Ajukan paling lambat 3 hari sebelum acara.
      </p>
      <RefereeForm fee={fee} />
    </>
  );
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
