"use client";

import { useId, useState } from "react";
import { ApiError, joinAlumni } from "@/lib/api";
import type { AlumniJoinInput } from "@/lib/types";

/** Nama event yang mengisi formulir pesan dan kesan dengan nama dan angkatan (lihat MessageForm). */
export const FILL_MESSAGE_EVENT = "fabbis:isi-pesan";
export type FillMessageDetail = { name: string; cohort: string };

const fieldClass =
  "mt-1.5 block w-full rounded-lg border-[3px] border-arang bg-white px-3.5 py-2.5 text-[16px] outline-none transition-shadow focus:shadow-[3px_3px_0_var(--color-merah)]";

const EMPTY: AlumniJoinInput = {
  full_name: "",
  cohort_year: null,
  graduation_year: null,
  major: "",
  whatsapp: "",
  domicile: "",
  occupation: "",
  show_details: false,
  website: "",
};

function toYear(value: string): number | null {
  const n = Number(value);
  return value.trim() && Number.isInteger(n) ? n : null;
}

/**
 * Kotak "Kamu alumni FABBIS?" di /alumni. Tombol membuka formulir jaringan alumni; kiriman
 * menunggu dicek pengurus. Setelah terkirim, alumni diajak menulis pesan dan kesan.
 */
export function AlumniJoin() {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [cohort, setCohort] = useState("");
  const [graduation, setGraduation] = useState("");
  const [state, setState] = useState<{ kind: "idle" | "sending" } | { kind: "sent"; name: string; cohort: string } | { kind: "error"; text: string }>({ kind: "idle" });

  const set = <K extends keyof AlumniJoinInput>(key: K, value: AlumniJoinInput[K]) => setForm((f) => ({ ...f, [key]: value }));
  const digits = (v: string) => v.replace(/\D/g, "").slice(0, 4);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (form.full_name.trim().length < 2) return setState({ kind: "error", text: "Nama lengkap minimal 2 karakter." });
    if (cohort.length !== 4) return setState({ kind: "error", text: "Isi angkatan, misalnya 2015." });
    if (graduation && graduation.length !== 4) return setState({ kind: "error", text: "Tahun lulus berupa tahun, misalnya 2019." });
    if (form.whatsapp.replace(/\D/g, "").length < 9) return setState({ kind: "error", text: "Isi nomor WhatsApp yang aktif." });
    setState({ kind: "sending" });
    try {
      await joinAlumni({ ...form, cohort_year: toYear(cohort), graduation_year: toYear(graduation) });
      setState({ kind: "sent", name: form.full_name.trim(), cohort });
      setForm(EMPTY);
      setCohort("");
      setGraduation("");
    } catch (err) {
      setState({ kind: "error", text: err instanceof ApiError ? err.message : "Data gagal dikirim. Coba lagi." });
    }
  }

  function writeMessage(name: string, cohortYear: string) {
    window.dispatchEvent(new CustomEvent<FillMessageDetail>(FILL_MESSAGE_EVENT, { detail: { name, cohort: cohortYear } }));
    document.getElementById("pesan")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  return (
    <div className="komik blok bg-emas! px-6 py-6 sm:px-8">
      {state.kind === "sent" ? (
        <div aria-live="polite">
          <p className="display text-[clamp(30px,4vw,44px)] leading-none">Terima kasih, {state.name}!</p>
          <p className="mt-2 max-w-[52ch] text-[17px]">Datamu menunggu dicek pengurus, lalu namamu masuk daftar alumni.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" onClick={() => writeMessage(state.name, state.cohort)} className="min-h-12 border-[3px] border-arang bg-merah px-5 font-bold text-white shadow-[3px_3px_0_var(--color-arang)] transition hover:-translate-y-0.5">
              Tulis pesan dan kesan
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="display text-[clamp(30px,4vw,44px)] leading-none">Kamu alumni FABBIS?</p>
            {!open && (
              <button type="button" aria-expanded={open} aria-controls={`${id}-form`} onClick={() => setOpen(true)} className="min-h-12 border-[3px] border-arang bg-white px-5 font-bold shadow-[3px_3px_0_var(--color-arang)] transition hover:-translate-y-0.5 hover:bg-blush">
                Gabung jaringan alumni
              </button>
            )}
          </div>
          {open && (
            <form id={`${id}-form`} onSubmit={submit} noValidate className="mt-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor={`${id}-nama`} className="font-semibold">Nama lengkap</label>
                  <input id={`${id}-nama`} value={form.full_name} onChange={(e) => set("full_name", e.target.value)} maxLength={100} autoComplete="name" className={fieldClass} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor={`${id}-angkatan`} className="font-semibold">Angkatan</label>
                    <input id={`${id}-angkatan`} value={cohort} onChange={(e) => setCohort(digits(e.target.value))} inputMode="numeric" placeholder="2015" className={fieldClass} />
                  </div>
                  <div>
                    <label htmlFor={`${id}-lulus`} className="font-semibold">
                      Lulus <span className="font-normal">(opsional)</span>
                    </label>
                    <input id={`${id}-lulus`} value={graduation} onChange={(e) => setGraduation(digits(e.target.value))} inputMode="numeric" placeholder="2019" className={fieldClass} />
                  </div>
                </div>
                <div>
                  <label htmlFor={`${id}-wa`} className="font-semibold">
                    WhatsApp <span className="font-normal">(hanya untuk pengurus)</span>
                  </label>
                  <input id={`${id}-wa`} type="tel" value={form.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} maxLength={20} autoComplete="tel" placeholder="08…" className={fieldClass} />
                </div>
                <div>
                  <label htmlFor={`${id}-jurusan`} className="font-semibold">
                    Jurusan <span className="font-normal">(opsional)</span>
                  </label>
                  <input id={`${id}-jurusan`} value={form.major} onChange={(e) => set("major", e.target.value)} maxLength={100} className={fieldClass} />
                </div>
                <div>
                  <label htmlFor={`${id}-kota`} className="font-semibold">
                    Kota sekarang <span className="font-normal">(opsional)</span>
                  </label>
                  <input id={`${id}-kota`} value={form.domicile} onChange={(e) => set("domicile", e.target.value)} maxLength={60} autoComplete="address-level2" className={fieldClass} />
                </div>
                <div>
                  <label htmlFor={`${id}-kerja`} className="font-semibold">
                    Pekerjaan <span className="font-normal">(opsional)</span>
                  </label>
                  <input id={`${id}-kerja`} value={form.occupation} onChange={(e) => set("occupation", e.target.value)} maxLength={80} autoComplete="organization-title" className={fieldClass} />
                </div>
              </div>
              <label className="mt-5 flex items-start gap-3">
                <input type="checkbox" checked={form.show_details} onChange={(e) => set("show_details", e.target.checked)} className="mt-1 size-5 shrink-0 accent-merah" />
                <span>Tampilkan kota dan pekerjaanku di daftar alumni</span>
              </label>
              <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                <label htmlFor={`${id}-web`}>Jangan diisi</label>
                <input id={`${id}-web`} tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => set("website", e.target.value)} />
              </div>
              <div aria-live="polite">
                {state.kind === "error" && (
                  <p role="alert" className="mt-4 font-semibold text-merah-tua">
                    {state.text}
                  </p>
                )}
              </div>
              <button type="submit" disabled={state.kind === "sending"} className="mt-5 min-h-12 border-[3px] border-arang bg-merah px-6 font-bold text-white shadow-[3px_3px_0_var(--color-arang)] transition hover:-translate-y-0.5 disabled:opacity-60">
                {state.kind === "sending" ? "Mengirim…" : "Kirim data"}
              </button>
            </form>
          )}
        </>
      )}
    </div>
  );
}
