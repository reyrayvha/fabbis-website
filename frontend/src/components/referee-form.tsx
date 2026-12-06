"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { ApiError, sendRefereeRequest } from "@/lib/api";
import { formatDate, formatRupiah } from "@/lib/format";
import type { RefereeAccepted } from "@/lib/types";

const MAX_NOTES = 500;
const MIN_DAYS = 3;

type Field = "requester_name" | "organization" | "whatsapp" | "event_name" | "event_date" | "location" | "match_count" | "referees_per_match" | "notes";
type Errors = Partial<Record<Field, string>>;
const ORDER: Field[] = ["requester_name", "organization", "whatsapp", "event_name", "event_date", "location", "match_count", "referees_per_match", "notes"];

const fieldClass =
  "mt-1.5 block w-full rounded-lg border-2 border-garis bg-white px-3.5 py-3 text-[17px] outline-none transition-colors focus:border-arang aria-[invalid=true]:border-merah";

/** Tanggal `days` hari dari hari ini menurut WIB, format `YYYY-MM-DD`. */
function wibDay(days: number): string {
  return new Date(Date.now() + 7 * 3_600_000 + days * 86_400_000).toISOString().slice(0, 10);
}

type Values = Record<Exclude<Field, "match_count" | "referees_per_match">, string> & { match_count: string; referees_per_match: string };

/** Aturan yang sama dengan server (docs/API.md); server tetap memeriksa ulang. */
function check(v: Values, minDate: string, maxDate: string): Errors {
  const e: Errors = {};
  const len = (s: string) => s.trim().replace(/\s+/g, " ").length;
  if (len(v.requester_name) < 2 || len(v.requester_name) > 60) e.requester_name = "Isi nama pemohon (2–60 karakter).";
  if (len(v.organization) < 2 || len(v.organization) > 100) e.organization = "Isi nama instansi atau organisasi.";
  const wa = v.whatsapp.trim().replace(/^\+/, "").replace(/[\s.-]/g, "");
  const national = wa.startsWith("62") ? wa.slice(2) : wa.startsWith("0") ? wa.slice(1) : wa;
  if (!/^8\d{8,12}$/.test(national)) e.whatsapp = "Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.";
  if (len(v.event_name) < 2 || len(v.event_name) > 100) e.event_name = "Isi nama acara (2–100 karakter).";
  if (!v.event_date) e.event_date = "Pilih tanggal acara.";
  else if (v.event_date < minDate) e.event_date = `Tanggal acara minimal ${MIN_DAYS} hari dari hari ini, supaya pengurus sempat mencari wasit.`;
  else if (v.event_date > maxDate) e.event_date = "Tanggal acara paling lambat 1 tahun dari hari ini.";
  if (len(v.location) < 2 || len(v.location) > 150) e.location = "Isi lokasi acara.";
  const m = Number(v.match_count);
  if (!Number.isInteger(m) || m < 1 || m > 50) e.match_count = "Jumlah match 1–50.";
  const r = Number(v.referees_per_match);
  if (!Number.isInteger(r) || r < 1 || r > 5) e.referees_per_match = "Wasit per match 1–5.";
  if (v.notes.length > MAX_NOTES) e.notes = "Paling banyak 500 karakter.";
  return e;
}

/** Formulir permintaan wasit. `fee` null bila tarif gagal dimuat: perkiraan biaya disembunyikan. */
export function RefereeForm({ fee }: { fee: number | null }) {
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<Values>({
    requester_name: "",
    organization: "",
    whatsapp: "",
    event_name: "",
    event_date: "",
    location: "",
    match_count: "1",
    referees_per_match: "2",
    notes: "",
  });
  // Jebakan bot: tersembunyi dari pengunjung dan pembaca layar, hanya bot yang mengisinya.
  const [website, setWebsite] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<(RefereeAccepted & { event_name: string; event_date: string }) | null>(null);
  const minDate = wibDay(MIN_DAYS);
  const maxDate = wibDay(365);

  function set<K extends keyof Values>(key: K, value: Values[K]) {
    setValues((v) => ({ ...v, [key]: value }));
    if (key in errors) setErrors((e) => ({ ...e, [key]: undefined }));
  }

  const matches = Number(values.match_count);
  const refs = Number(values.referees_per_match);
  const countsOk = Number.isInteger(matches) && matches >= 1 && matches <= 50 && Number.isInteger(refs) && refs >= 1 && refs <= 5;

  async function onSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    const found = check(values, minDate, maxDate);
    setErrors(found);
    setFormError(null);
    const first = ORDER.find((f) => found[f]);
    if (first) {
      form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    setBusy(true);
    try {
      const res = await sendRefereeRequest({ ...values, match_count: matches, referees_per_match: refs, website });
      setDone({ ...res, event_name: values.event_name.trim(), event_date: values.event_date });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Permintaan gagal dikirim. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div role="status" className="max-w-[640px] rounded-[20px] border-4 border-arang bg-merah p-8 text-white shadow-[10px_10px_0_var(--color-arang)]">
        <p className="display text-[clamp(44px,8vw,72px)] leading-[0.85] [text-shadow:4px_4px_0_var(--color-arang)]">Terkirim!</p>
        <p className="mt-4 text-[18px] font-medium">
          Permintaan wasit untuk {done.event_name} ({formatDate(done.event_date)}) sudah kami terima.
        </p>
        <p className="mt-2 text-[#ffe1dd]">
          Perkiraan biaya {formatRupiah(done.total_fee)}. Pengurus FABBIS akan menghubungimu lewat WhatsApp untuk konfirmasi dan pembayaran.
        </p>
        <Link href="/" className="mt-6 inline-flex min-h-[52px] items-center rounded-lg border-[3px] border-arang bg-white px-6 font-semibold text-arang transition hover:bg-emas">
          Kembali ke beranda
        </Link>
      </div>
    );
  }

  const err = (f: Field) =>
    errors[f] ? { "aria-invalid": true as const, "aria-describedby": `${id}-${f}-salah` } : { "aria-invalid": false as const };
  const msg = (f: Field) =>
    errors[f] && (
      <p id={`${id}-${f}-salah`} className="mt-1.5 text-[15px] font-semibold text-merah">
        {errors[f]}
      </p>
    );
  const text = (f: Exclude<Field, "match_count" | "referees_per_match" | "event_date" | "notes">, label: string, max: number, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={`${id}-${f}`} className="font-semibold">{label}</label>
      <input id={`${id}-${f}`} name={f} value={values[f]} onChange={(e) => set(f, e.target.value)} maxLength={max} className={fieldClass} {...extra} {...err(f)} />
      {msg(f)}
    </div>
  );

  return (
    <form ref={form} onSubmit={onSubmit} noValidate className="max-w-[720px] space-y-7">
      <div>
        <h2 className="display text-[clamp(34px,5vw,52px)] leading-[0.95]">Formulir permintaan</h2>
        <p className="mt-2 text-abu">Semua isian wajib, kecuali catatan.</p>
      </div>

      <fieldset className="space-y-7">
        <legend className="display mb-4 text-[26px]">Pemohon</legend>
        {text("requester_name", "Nama pemohon", 60, { autoComplete: "name" })}
        {text("organization", "Instansi atau organisasi", 100, { placeholder: "Himpunan, fakultas, sekolah, komunitas" })}
        <div>
          <label htmlFor={`${id}-whatsapp`} className="font-semibold">Nomor WhatsApp</label>
          <p id={`${id}-wa-bantuan`} className="text-[14px] text-abu">Pengurus menghubungi nomor ini. Contoh: 0812 3456 7890.</p>
          <input
            id={`${id}-whatsapp`}
            name="whatsapp"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={values.whatsapp}
            onChange={(e) => set("whatsapp", e.target.value)}
            maxLength={20}
            className={fieldClass}
            {...err("whatsapp")}
            aria-describedby={[`${id}-wa-bantuan`, errors.whatsapp && `${id}-whatsapp-salah`].filter(Boolean).join(" ")}
          />
          {msg("whatsapp")}
        </div>
      </fieldset>

      <fieldset className="space-y-7">
        <legend className="display mb-4 text-[26px]">Acara</legend>
        {text("event_name", "Nama acara", 100)}
        <div className="grid gap-7 sm:grid-cols-2">
          <div>
            <label htmlFor={`${id}-event_date`} className="font-semibold">Tanggal acara</label>
            <input id={`${id}-event_date`} name="event_date" type="date" min={minDate} max={maxDate} value={values.event_date} onChange={(e) => set("event_date", e.target.value)} className={fieldClass} {...err("event_date")} />
            {msg("event_date")}
          </div>
          {text("location", "Lokasi", 150, { placeholder: "Nama GOR atau lapangan" })}
        </div>
        <div className="grid gap-7 sm:grid-cols-2">
          <div>
            <label htmlFor={`${id}-match_count`} className="font-semibold">Jumlah match</label>
            <input id={`${id}-match_count`} name="match_count" type="number" inputMode="numeric" min={1} max={50} value={values.match_count} onChange={(e) => set("match_count", e.target.value)} className={fieldClass} {...err("match_count")} />
            {msg("match_count")}
          </div>
          <div>
            <label htmlFor={`${id}-referees_per_match`} className="font-semibold">Wasit per match</label>
            <input id={`${id}-referees_per_match`} name="referees_per_match" type="number" inputMode="numeric" min={1} max={5} value={values.referees_per_match} onChange={(e) => set("referees_per_match", e.target.value)} className={fieldClass} {...err("referees_per_match")} />
            {msg("referees_per_match")}
          </div>
        </div>
        <div>
          <label htmlFor={`${id}-notes`} className="font-semibold">
            Catatan <span className="font-normal text-abu">(boleh kosong)</span>
          </label>
          <p id={`${id}-notes-bantuan`} className="text-[14px] text-abu">Misalnya jam mulai, kategori putra atau putri.</p>
          <textarea
            id={`${id}-notes`}
            name="notes"
            rows={3}
            value={values.notes}
            onChange={(e) => set("notes", e.target.value)}
            maxLength={MAX_NOTES}
            className={`${fieldClass} leading-relaxed`}
            {...err("notes")}
            aria-describedby={[`${id}-notes-bantuan`, errors.notes && `${id}-notes-salah`].filter(Boolean).join(" ")}
          />
          {msg("notes")}
        </div>
      </fieldset>

      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={`${id}-web`}>Jangan diisi</label>
        <input id={`${id}-web`} tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>

      {fee !== null && (
        <div aria-live="polite" className="rounded-[14px] border-4 border-arang bg-emas p-5 shadow-[6px_6px_0_var(--color-arang)]">
          <p className="font-semibold">Perkiraan biaya</p>
          {countsOk ? (
            <>
              <p className="display mt-1 text-[clamp(36px,6vw,52px)] leading-none">{formatRupiah(matches * refs * fee)}</p>
              <p className="mt-1 text-[15px]">
                {matches} match × {refs} wasit × {formatRupiah(fee)}
              </p>
            </>
          ) : (
            <p className="mt-1 text-[15px]">Isi jumlah match dan wasit per match untuk melihat perkiraan.</p>
          )}
          <p className="mt-2 text-[14px]">Dibayar langsung ke pengurus setelah disetujui, tidak lewat situs ini.</p>
        </div>
      )}

      <div aria-live="polite">
        {formError && (
          <p role="alert" className="rounded-lg bg-blush px-4 py-3 font-semibold text-merah">
            {formError}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={busy}
        className="inline-flex min-h-[58px] items-center rounded-xl border-4 border-arang bg-merah px-8 text-[18px] font-bold text-white shadow-[6px_6px_0_var(--color-arang)] transition hover:-translate-y-0.5 hover:bg-merah-tua active:translate-y-0.5 active:shadow-[3px_3px_0_var(--color-arang)] disabled:opacity-60"
      >
        {busy ? "Mengirim…" : "Kirim permintaan"}
      </button>
    </form>
  );
}
