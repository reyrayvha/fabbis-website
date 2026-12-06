"use client";

import { useId, useState } from "react";
import { ApiError, joinFunGame } from "@/lib/api";
import { formatEventTime } from "@/lib/format";
import type { FunGame, FunGameJoined } from "@/lib/types";

const fieldClass =
  "mt-1.5 block w-full rounded-lg border-2 border-garis bg-white px-3.5 py-2.5 text-[16px] outline-none transition-colors focus:border-arang aria-[invalid=true]:border-merah";

function validWhatsapp(raw: string) {
  const wa = raw.trim().replace(/^\+/, "").replace(/[\s.-]/g, "");
  const national = wa.startsWith("62") ? wa.slice(2) : wa.startsWith("0") ? wa.slice(1) : wa;
  return /^8\d{8,12}$/.test(national);
}

/** Kartu satu acara fun game, dengan formulir daftar yang dibuka di tempat. */
export function FunGameCard({ game }: { game: FunGame }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  // Jebakan bot: tersembunyi dari pengunjung dan pembaca layar, hanya bot yang mengisinya.
  const [website, setWebsite] = useState("");
  const [errors, setErrors] = useState<{ name?: string; whatsapp?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [joined, setJoined] = useState<FunGameJoined | null>(null);

  const full = game.quota !== null && game.participant_count >= game.quota;
  const slots = game.quota === null ? `${game.participant_count} peserta` : `${game.participant_count} dari ${game.quota} peserta`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const found: typeof errors = {};
    const n = name.trim().replace(/\s+/g, " ").length;
    if (n < 2 || n > 60) found.name = "Isi nama (2–60 karakter).";
    if (!validWhatsapp(whatsapp)) found.whatsapp = "Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.";
    setErrors(found);
    setFormError(null);
    if (found.name || found.whatsapp) return;
    setBusy(true);
    try {
      setJoined(await joinFunGame(game.id, { full_name: name, whatsapp, website }));
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Pendaftaran gagal dikirim. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="flex h-full flex-col rounded-[20px] border-4 border-arang bg-white p-6 shadow-[8px_8px_0_var(--color-arang)]">
      <p className="flex flex-wrap items-center gap-2">
        <span className={`rounded-md px-2.5 py-0.5 text-[13px] font-bold tracking-wide uppercase ${game.can_register ? "bg-emas text-arang" : "bg-garis text-arang"}`}>
          {game.can_register ? "Buka" : full ? "Penuh" : "Ditutup"}
        </span>
        <span className="text-[14px] text-abu">{slots}</span>
      </p>
      <h2 className="display mt-3 text-[clamp(32px,4vw,44px)] leading-[0.9] text-merah">{game.title}</h2>
      <p className="mt-3 font-semibold">
        <time dateTime={game.scheduled_at}>{formatEventTime(game.scheduled_at)}</time>
      </p>
      <p className="text-[17px]">{game.location}</p>
      {game.description && <p className="mt-3 whitespace-pre-line">{game.description}</p>}

      <div className="mt-auto pt-5">
        {joined ? (
          <div role="status" className="rounded-[14px] border-2 border-arang bg-blush p-4">
            <p className="font-semibold">{joined.already_registered ? "Nomor ini sudah terdaftar." : "Kamu sudah terdaftar!"}</p>
            {joined.group_url ? (
              <>
                <p className="mt-1 text-[15px]">Info fun game dibagikan di grup WhatsApp. Gabung sekarang:</p>
                <a
                  href={joined.group_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex min-h-[52px] items-center rounded-lg bg-[#1d5b2a] px-6 font-semibold text-white transition hover:-translate-y-0.5"
                >
                  Gabung grup WhatsApp
                </a>
              </>
            ) : (
              <p className="mt-1 text-[15px]">Tautan grup WhatsApp dikirim pengurus FABBIS ke nomormu.</p>
            )}
          </div>
        ) : !game.can_register ? (
          <p className="text-[15px] text-abu">{full ? "Kuota sudah penuh." : "Pendaftaran ditutup."}</p>
        ) : !open ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex min-h-[52px] items-center rounded-lg bg-merah px-6 font-semibold text-white transition hover:-translate-y-0.5 hover:bg-merah-tua"
          >
            Daftar
          </button>
        ) : (
          <form onSubmit={submit} noValidate aria-label={`Daftar ${game.title}`} className="space-y-4">
            <div>
              <label htmlFor={`${id}-nama`} className="font-semibold">Nama</label>
              <input
                id={`${id}-nama`}
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                autoComplete="name"
                className={fieldClass}
                aria-invalid={!!errors.name}
                aria-describedby={errors.name ? `${id}-nama-salah` : undefined}
              />
              {errors.name && <p id={`${id}-nama-salah`} className="mt-1 text-[15px] font-semibold text-merah">{errors.name}</p>}
            </div>
            <div>
              <label htmlFor={`${id}-wa`} className="font-semibold">Nomor WhatsApp</label>
              <input
                id={`${id}-wa`}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                maxLength={20}
                className={fieldClass}
                aria-invalid={!!errors.whatsapp}
                aria-describedby={errors.whatsapp ? `${id}-wa-salah` : undefined}
              />
              {errors.whatsapp && <p id={`${id}-wa-salah`} className="mt-1 text-[15px] font-semibold text-merah">{errors.whatsapp}</p>}
            </div>
            <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label htmlFor={`${id}-web`}>Jangan diisi</label>
              <input id={`${id}-web`} tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
            </div>
            <div aria-live="polite">
              {formError && (
                <p role="alert" className="rounded-lg bg-blush px-4 py-3 font-semibold text-merah">
                  {formError}
                </p>
              )}
            </div>
            <p className="text-[14px] text-abu">Nomor WhatsApp hanya dilihat pengurus FABBIS, tidak tampil di situs.</p>
            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" disabled={busy} className="inline-flex min-h-[52px] items-center rounded-lg bg-merah px-6 font-semibold text-white transition hover:bg-merah-tua disabled:opacity-60">
                {busy ? "Mengirim…" : "Kirim pendaftaran"}
              </button>
              <button type="button" onClick={() => setOpen(false)} className="px-3 py-2 font-semibold text-abu hover:text-arang">
                Batal
              </button>
            </div>
          </form>
        )}
      </div>
    </article>
  );
}
