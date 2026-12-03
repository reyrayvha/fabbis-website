"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, auth } from "@/lib/api";

const inputClass =
  "mt-1.5 block w-full rounded-lg border-2 border-garis bg-white px-3.5 py-3 text-[17px] outline-none transition-colors focus:border-arang aria-[invalid=true]:border-merah";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Sudah login? Langsung ke panel.
  useEffect(() => {
    auth.me().then(
      () => router.replace("/admin"),
      () => {},
    );
  }, [router]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("Email dan password wajib diisi.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await auth.login(email.trim(), password);
      router.replace("/admin");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Login gagal. Coba lagi.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="mt-8 space-y-5">
      <div>
        <label htmlFor="email" className="text-[15px] font-semibold">
          Email
        </label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "login-error" : undefined}
          className={inputClass}
          required
        />
      </div>

      <div>
        <div className="flex items-baseline justify-between">
          <label htmlFor="password" className="text-[15px] font-semibold">
            Password
          </label>
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-controls="password"
            aria-pressed={showPassword}
            className="-my-2 px-1 py-2 text-[14px] font-semibold text-merah hover:underline"
          >
            {showPassword ? "Sembunyikan" : "Tampilkan"}
          </button>
        </div>
        <input
          id="password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "login-error" : undefined}
          className={inputClass}
          required
        />
      </div>

      <p id="login-error" role="alert" className="min-h-[1.5em] text-[15px] font-semibold text-merah">
        {error}
      </p>

      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-lg bg-merah px-5 py-3.5 text-[17px] font-semibold text-white transition-colors hover:bg-merah-tua disabled:cursor-wait disabled:opacity-70"
      >
        {busy ? "Memeriksa…" : "Masuk"}
      </button>
    </form>
  );
}
