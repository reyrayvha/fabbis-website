"use client";

import { useId } from "react";
import { MONTHS, lastDay } from "@/lib/birthday";

/**
 * Isian ulang tahun: tanggal dan bulan saja, boleh kosong. Pilihan tanggal menyesuaikan bulan
 * (Februari sampai 29). Pemeriksaan isian dilakukan pemanggil (`checkBirthday`) dan server.
 */
export function BirthdayField({
  day,
  month,
  onChange,
  fieldClass,
  help,
  error,
  disabled,
}: {
  day: number | null;
  month: number | null;
  onChange: (day: number | null, month: number | null) => void;
  fieldClass: string;
  help?: string;
  error?: string | null;
  disabled?: boolean;
}) {
  const id = useId();
  const max = month ? lastDay(month) : 31;
  const describedBy = [help && `${id}-bantuan`, error && `${id}-salah`].filter(Boolean).join(" ") || undefined;
  return (
    <fieldset aria-describedby={describedBy}>
      <legend className="font-semibold">
        Ulang tahun <span className="font-normal text-abu">(boleh kosong)</span>
      </legend>
      {help && (
        <p id={`${id}-bantuan`} className="text-[14px] text-abu">
          {help}
        </p>
      )}
      <div className="grid max-w-[420px] grid-cols-[1fr_1.6fr] gap-3">
        <div>
          <label htmlFor={`${id}-tanggal`} className="sr-only">
            Tanggal lahir
          </label>
          <select
            id={`${id}-tanggal`}
            name="birth_day"
            value={day ?? ""}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null, month)}
            className={fieldClass}
            aria-invalid={error ? true : undefined}
          >
            <option value="">Tanggal</option>
            {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
              <option key={d} value={d} disabled={d > max}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-bulan`} className="sr-only">
            Bulan lahir
          </label>
          <select
            id={`${id}-bulan`}
            name="birth_month"
            value={month ?? ""}
            disabled={disabled}
            onChange={(e) => {
              const m = e.target.value ? Number(e.target.value) : null;
              // Tanggal yang tidak ada di bulan baru (misalnya 31 lalu April) dikosongkan.
              onChange(day !== null && m !== null && day > lastDay(m) ? null : day, m);
            }}
            className={fieldClass}
            aria-invalid={error ? true : undefined}
          >
            <option value="">Bulan</option>
            {MONTHS.map((name, i) => (
              <option key={name} value={i + 1}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </div>
      {error && (
        <p id={`${id}-salah`} className="mt-1.5 text-[15px] font-semibold text-merah">
          {error}
        </p>
      )}
    </fieldset>
  );
}
