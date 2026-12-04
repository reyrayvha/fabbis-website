"use client";

import { useId, useState } from "react";
import { ApiError, MIN_PASSWORD, auth } from "@/lib/api";

const fieldClass =
  "mt-1.5 block w-full rounded-lg border-2 border-garis bg-white px-3.5 py-2.5 text-[16px] outline-none transition-colors focus:border-arang";

export function PasswordForm() {
  const id = useId();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const fail = (text: string) => setResult({ ok: false, text });
    if (!current) return fail("Isi password sekarang.");
    if (next.length < MIN_PASSWORD) return fail(`Password baru minimal ${MIN_PASSWORD} karakter.`);
    if (next !== repeat) return fail("Ulangan password baru tidak sama.");
    if (next === current) return fail("Password baru harus berbeda dari password sekarang.");
    setBusy(true);
    setResult(null);
    try {
      await auth.changePassword(current, next);
      setCurrent("");
      setNext("");
      setRepeat("");
      setResult({ ok: true, text: "Password diganti. Perangkat lain yang masih login dengan akun ini sudah dikeluarkan." });
    } catch (err) {
      fail(err instanceof ApiError ? err.message : "Gagal mengganti password. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-[480px]">
      <h1 className="display text-[48px]">Ganti password</h1>
      <p className="text-abu">Pakai password yang tidak kamu pakai di akun lain. Lupa password? Minta super admin menggantinya.</p>

      <form onSubmit={submit} noValidate className="mt-6 space-y-5">
        <div>
          <label htmlFor={`${id}-sekarang`} className="font-semibold">Password sekarang</label>
          <input id={`${id}-sekarang`} type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" className={fieldClass} />
        </div>
        <div>
          <label htmlFor={`${id}-baru`} className="font-semibold">Password baru</label>
          <input
            id={`${id}-baru`}
            type="password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            maxLength={128}
            autoComplete="new-password"
            aria-describedby={`${id}-baru-help`}
            className={fieldClass}
          />
          <p id={`${id}-baru-help`} className="mt-1.5 text-[14px] text-abu">Minimal {MIN_PASSWORD} karakter.</p>
        </div>
        <div>
          <label htmlFor={`${id}-ulang`} className="font-semibold">Ulangi password baru</label>
          <input id={`${id}-ulang`} type="password" value={repeat} onChange={(e) => setRepeat(e.target.value)} maxLength={128} autoComplete="new-password" className={fieldClass} />
        </div>
        <div aria-live="polite">
          {result && (
            <p role={result.ok ? "status" : "alert"} className={`rounded-lg px-4 py-3 font-semibold ${result.ok ? "bg-[#eaf6ec] text-[#1d5b2a]" : "bg-blush text-merah"}`}>
              {result.text}
            </p>
          )}
        </div>
        <button type="submit" disabled={busy} className="rounded-lg bg-merah px-5 py-2.5 font-semibold text-white transition-colors hover:bg-merah-tua disabled:opacity-60">
          {busy ? "Menyimpan…" : "Ganti password"}
        </button>
      </form>
    </div>
  );
}
