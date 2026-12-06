"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { BirthdayField } from "@/components/birthday-field";
import { ApiError, register } from "@/lib/api";
import { checkBirthday } from "@/lib/birthday";
import { POSITION_LABEL, type Position, type RegistrationInput } from "@/lib/types";

const POSITIONS: Position[] = ["PG", "SG", "SF", "PF", "C"];
const MAX_EXPERIENCE = 1000;

type Field = "full_name" | "nim" | "major" | "cohort_year" | "whatsapp" | "birth_day" | "experience" | "agree";
type Errors = Partial<Record<Field, string>>;

const fieldClass =
  "mt-1.5 block w-full rounded-lg border-2 border-garis bg-white px-3.5 py-3 text-[17px] outline-none transition-colors focus:border-arang aria-[invalid=true]:border-merah";

/** Aturan yang sama dengan server (docs/API.md); server tetap memeriksa ulang. */
function check(v: RegistrationInput, maxYear: number): Errors {
  const e: Errors = {};
  const name = v.full_name.trim();
  if (name.length < 2 || name.length > 100) e.full_name = "Isi nama lengkap (2–100 karakter).";
  const nim = v.nim.replace(/\s/g, "");
  if (!/^\d{8,15}$/.test(nim)) e.nim = "NIM berupa 8–15 angka.";
  const major = v.major.trim();
  if (major.length < 2 || major.length > 100) e.major = "Isi nama jurusan.";
  if (!Number.isInteger(v.cohort_year) || v.cohort_year < 2000 || v.cohort_year > maxYear) e.cohort_year = `Isi tahun angkatan, 2000–${maxYear}.`;
  const wa = v.whatsapp.trim().replace(/^\+/, "").replace(/[\s.-]/g, "");
  const national = wa.startsWith("62") ? wa.slice(2) : wa.startsWith("0") ? wa.slice(1) : wa;
  if (!/^8\d{8,12}$/.test(national)) e.whatsapp = "Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.";
  const birthday = checkBirthday(v.birth_day, v.birth_month);
  if (birthday) e.birth_day = birthday;
  if (v.experience.length > MAX_EXPERIENCE) e.experience = "Paling banyak 1.000 karakter.";
  if (!v.agree) e.agree = "Centang dulu persetujuan ini.";
  return e;
}

const ORDER: Field[] = ["full_name", "nim", "major", "cohort_year", "whatsapp", "birth_day", "experience", "agree"];

export function RegistrationForm({ period, closesText }: { period: string; closesText: string }) {
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState({
    full_name: "",
    nim: "",
    major: "",
    cohort_year: "",
    whatsapp: "",
    preferred_position: null as Position | null,
    experience: "",
    birth_day: null as number | null,
    birth_month: null as number | null,
    agree: false,
  });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const maxYear = new Date().getFullYear() + 1;

  function set<K extends keyof typeof values>(key: K, value: (typeof values)[K]) {
    setValues((v) => ({ ...v, [key]: value }));
    // Pesan salah untuk isian ini hilang begitu diperbaiki.
    if (key in errors) setErrors((e) => ({ ...e, [key]: undefined }));
  }

  function focusFirst(e: Errors) {
    const first = ORDER.find((f) => e[f]);
    if (first) form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  }

  async function onSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    const input: RegistrationInput = {
      ...values,
      cohort_year: Number(values.cohort_year),
    };
    const found = check(input, maxYear);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) {
      focusFirst(found);
      return;
    }
    setBusy(true);
    try {
      await register(input);
      setDone(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      if (err instanceof ApiError && err.code === "already_registered") {
        const e = { nim: "NIM ini sudah terdaftar di periode ini. Tidak perlu daftar lagi." };
        setErrors(e);
        focusFirst(e);
      } else {
        setFormError(err instanceof ApiError ? err.message : "Pendaftaran gagal dikirim. Coba lagi.");
      }
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div role="status" className="relative max-w-[640px] rounded-[20px] border-4 border-arang bg-merah p-8 text-white shadow-[10px_10px_0_var(--color-arang)]">
        <span aria-hidden="true" className="ledakan display absolute -top-8 -right-5 grid size-[104px] rotate-12 place-items-center bg-emas text-[26px] text-arang">
          {period}
        </span>
        <p className="display text-[clamp(44px,8vw,72px)] leading-[0.85] [text-shadow:4px_4px_0_var(--color-arang)]">Terdaftar!</p>
        <p className="mt-4 text-[18px] font-medium">Pendaftaranmu untuk FABBIS {period} sudah kami terima.</p>
        <p className="mt-2 text-[#ffe1dd]">Langkah berikutnya: hadir di Tour and Exhibition. Info waktu dan tempatnya diumumkan pengurus FABBIS.</p>
        <Link href="/" className="mt-6 inline-flex min-h-[52px] items-center rounded-lg border-[3px] border-arang bg-white px-6 font-semibold text-arang transition hover:bg-emas">
          Kembali ke beranda
        </Link>
      </div>
    );
  }

  const err = (f: Field) =>
    errors[f]
      ? { "aria-invalid": true as const, "aria-describedby": `${id}-${f}-salah` }
      : { "aria-invalid": false as const };
  const msg = (f: Field) =>
    errors[f] && (
      <p id={`${id}-${f}-salah`} className="mt-1.5 text-[15px] font-semibold text-merah">
        {errors[f]}
      </p>
    );

  return (
    <form ref={form} onSubmit={onSubmit} noValidate className="max-w-[720px] space-y-7">
      <div>
        <h2 className="display text-[clamp(34px,5vw,52px)] leading-[0.95]">Formulir FABBIS {period}</h2>
        <p className="mt-2 text-abu">{closesText}. Semua isian wajib, kecuali yang ditandai boleh kosong.</p>
      </div>

      <div>
        <label htmlFor={`${id}-nama`} className="font-semibold">Nama lengkap</label>
        <input id={`${id}-nama`} name="full_name" autoComplete="name" value={values.full_name} onChange={(e) => set("full_name", e.target.value)} maxLength={100} className={fieldClass} {...err("full_name")} />
        {msg("full_name")}
      </div>

      <div className="grid gap-7 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-nim`} className="font-semibold">NIM</label>
          <input id={`${id}-nim`} name="nim" inputMode="numeric" autoComplete="off" value={values.nim} onChange={(e) => set("nim", e.target.value)} maxLength={20} className={fieldClass} {...err("nim")} />
          {msg("nim")}
        </div>
        <div>
          <label htmlFor={`${id}-angkatan`} className="font-semibold">Angkatan</label>
          <input id={`${id}-angkatan`} name="cohort_year" inputMode="numeric" placeholder={String(maxYear - 1)} value={values.cohort_year} onChange={(e) => set("cohort_year", e.target.value.replace(/\D/g, "").slice(0, 4))} className={fieldClass} {...err("cohort_year")} />
          {msg("cohort_year")}
        </div>
      </div>

      <div>
        <label htmlFor={`${id}-jurusan`} className="font-semibold">Jurusan</label>
        <input id={`${id}-jurusan`} name="major" value={values.major} onChange={(e) => set("major", e.target.value)} maxLength={100} className={fieldClass} {...err("major")} />
        {msg("major")}
      </div>

      <div>
        <label htmlFor={`${id}-wa`} className="font-semibold">Nomor WhatsApp</label>
        <p id={`${id}-wa-bantuan`} className="text-[14px] text-abu">Untuk info Tour and Exhibition. Contoh: 0812 3456 7890.</p>
        <input
          id={`${id}-wa`}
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

      <BirthdayField
        day={values.birth_day}
        month={values.birth_month}
        onChange={(day, month) => {
          setValues((v) => ({ ...v, birth_day: day, birth_month: month }));
          if (errors.birth_day) setErrors((e) => ({ ...e, birth_day: undefined }));
        }}
        fieldClass={fieldClass}
        help="Tanggal dan bulan saja, supaya FABBIS bisa mengucapkan selamat ulang tahun."
        error={errors.birth_day}
      />

      <fieldset>
        <legend className="font-semibold">
          Posisi yang diminati <span className="font-normal text-abu">(boleh kosong)</span>
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {[null, ...POSITIONS].map((p) => (
            <label key={p ?? "belum"} className="flex min-h-11 cursor-pointer items-center rounded-full border-2 border-garis px-4 has-checked:border-arang has-checked:bg-arang has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-emas">
              <input type="radio" name="preferred_position" checked={values.preferred_position === p} onChange={() => set("preferred_position", p)} className="sr-only" />
              <span className="font-semibold">{p ? `${p} · ${POSITION_LABEL[p]}` : "Belum tahu"}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor={`${id}-pengalaman`} className="font-semibold">
          Pengalaman basket <span className="font-normal text-abu">(boleh kosong)</span>
        </label>
        <p id={`${id}-pengalaman-bantuan`} className="text-[14px] text-abu">Misalnya tim sekolah, klub, atau belum pernah sama sekali.</p>
        <textarea
          id={`${id}-pengalaman`}
          name="experience"
          rows={4}
          value={values.experience}
          onChange={(e) => set("experience", e.target.value)}
          maxLength={MAX_EXPERIENCE}
          className={`${fieldClass} leading-relaxed`}
          {...err("experience")}
          aria-describedby={[`${id}-pengalaman-bantuan`, errors.experience && `${id}-experience-salah`].filter(Boolean).join(" ")}
        />
        {msg("experience")}
      </div>

      <div className="rounded-xl bg-blush p-5">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            name="agree"
            checked={values.agree}
            onChange={(e) => set("agree", e.target.checked)}
            className="mt-1 size-5 shrink-0 accent-merah"
            {...err("agree")}
          />
          <span>
            Saya setuju data ini (termasuk NIM dan nomor WhatsApp) hanya dipakai pengurus FABBIS untuk keperluan pendaftaran dan keanggotaan, dan tidak ditampilkan di situs.
          </span>
        </label>
        {msg("agree")}
      </div>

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
        {busy ? "Mengirim…" : "Kirim pendaftaran"}
      </button>
    </form>
  );
}
