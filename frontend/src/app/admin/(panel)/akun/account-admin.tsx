"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { NoAccess, useAdmin } from "@/components/admin/admin-shell";
import { type AdminRole, type AdminUser, ApiError, MIN_PASSWORD, ROLE_LABEL, adminUsers } from "@/lib/api";

const fieldClass =
  "mt-1.5 block w-full rounded-lg border-2 border-garis bg-white px-3.5 py-2.5 text-[16px] outline-none transition-colors focus:border-arang";

/** Urutan dan penjelasan role di formulir, dari tabel role di PRD. */
const ROLE_HELP: Record<AdminRole, string> = {
  super_admin: "Semua, termasuk mengelola akun",
  kominfo: "Semua konten dan data, kecuali akun",
  pao: "Periode, pendaftaran, anggota",
  manajerial: "Posisi dan nomor punggung di Anggota, prestasi",
  komper: "Event (Rilis 3); belum ada menu",
  pembinaan: "Fun game dan wasit (Rilis 2); belum ada menu",
};
const ROLES = Object.keys(ROLE_HELP) as AdminRole[];

type State = { kind: "loading" } | { kind: "ready"; list: AdminUser[] } | { kind: "error"; message: string };

function message(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : fallback;
}

export function AccountAdmin() {
  const me = useAdmin();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [editing, setEditing] = useState<number | "baru" | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const isSuper = me.role === "super_admin";

  const load = useCallback(
    () =>
      adminUsers.list().then(
        (list) => setState({ kind: "ready", list }),
        (err) => setState({ kind: "error", message: message(err, "Gagal memuat akun.") }),
      ),
    [],
  );

  useEffect(() => {
    if (isSuper) load();
  }, [isSuper, load]);

  if (!isSuper) return <NoAccess />;

  function saved(text: string) {
    setEditing(null);
    setNotice({ ok: true, text });
    load();
  }

  async function toggleActive(u: AdminUser) {
    if (u.is_active && !window.confirm(`Nonaktifkan akun ${u.full_name}? Akun ini langsung keluar dan tidak bisa login sampai diaktifkan lagi.`)) return;
    setBusy(u.id);
    setNotice(null);
    try {
      if (u.is_active) await adminUsers.deactivate(u.id);
      else await adminUsers.update(u.id, { is_active: true });
      saved(u.is_active ? `Akun ${u.full_name} dinonaktifkan.` : `Akun ${u.full_name} aktif lagi.`);
    } catch (err) {
      setNotice({ ok: false, text: message(err, "Gagal menyimpan. Coba lagi.") });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="max-w-[880px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-[48px]">Akun admin</h1>
          <p className="max-w-[60ch] text-abu">
            Satu akun untuk satu pengurus. Berikan password awal langsung ke orangnya (bukan lewat grup), lalu minta dia menggantinya setelah login.
          </p>
        </div>
        {editing !== "baru" && (
          <button type="button" onClick={() => { setEditing("baru"); setNotice(null); }} className="rounded-lg bg-merah px-5 py-3 font-semibold text-white transition-colors hover:bg-merah-tua">
            Tambah akun
          </button>
        )}
      </div>

      <div aria-live="polite" className="mt-4">
        {notice && (
          <p className={`rounded-lg px-4 py-3 font-semibold ${notice.ok ? "bg-[#eaf6ec] text-[#1d5b2a]" : "bg-blush text-merah"}`}>{notice.text}</p>
        )}
      </div>

      {editing === "baru" && (
        <div className="mt-6 rounded-[14px] border-2 border-arang p-5">
          <h2 className="display text-[30px]">Akun baru</h2>
          <AccountForm onCancel={() => setEditing(null)} onSaved={(u) => saved(`Akun ${u.full_name} dibuat. Sekarang ${u.email} bisa login di /admin.`)} />
        </div>
      )}

      <div className="mt-6">
        {state.kind === "loading" && <p className="text-abu">Memuat akun…</p>}
        {state.kind === "error" && (
          <div role="alert" className="max-w-[520px] rounded-[14px] border-2 border-merah bg-blush p-5">
            <p className="font-semibold">{state.message}</p>
            <button type="button" onClick={() => { setState({ kind: "loading" }); load(); }} className="mt-3 rounded-lg bg-arang px-4 py-2 font-semibold text-white">
              Coba lagi
            </button>
          </div>
        )}
        {state.kind === "ready" && (
          <ul className="space-y-3">
            {state.list.map((u) => {
              const self = u.email === me.email;
              return (
                <li key={u.id} className={`rounded-[14px] border-2 p-5 ${u.is_active ? "border-garis" : "border-dashed border-garis bg-[#faf7f6]"}`}>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <div className="min-w-0">
                      <p className="text-[18px] font-semibold">
                        {u.full_name}
                        {self && <span className="font-normal text-abu"> (kamu)</span>}
                      </p>
                      <p className="break-all text-[15px] text-abu">{u.email}</p>
                    </div>
                    <span className="rounded-md bg-emas px-2 py-0.5 text-[13px] font-semibold">{ROLE_LABEL[u.role]}</span>
                    {!u.is_active && <span className="rounded-md bg-garis px-2 py-0.5 text-[13px] font-semibold">Nonaktif</span>}
                    <div className="ml-auto flex flex-wrap gap-1">
                      {editing !== u.id && (
                        <button type="button" onClick={() => { setEditing(u.id); setNotice(null); }} className="rounded-lg px-3 py-1.5 text-[15px] font-semibold text-merah hover:underline">
                          Ubah
                        </button>
                      )}
                      {!self && (
                        <button
                          type="button"
                          disabled={busy !== null}
                          onClick={() => toggleActive(u)}
                          className="rounded-lg border-2 border-arang px-3 py-1.5 text-[15px] font-semibold transition-colors hover:bg-blush disabled:opacity-60"
                        >
                          {u.is_active ? "Nonaktifkan" : "Aktifkan"}
                        </button>
                      )}
                    </div>
                  </div>
                  {editing === u.id && (
                    <div className="mt-4 border-t-2 border-garis pt-4">
                      <AccountForm user={u} self={self} onCancel={() => setEditing(null)} onSaved={(saved_) => saved(`Akun ${saved_.full_name} tersimpan.`)} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function AccountForm({
  user,
  self = false,
  onSaved,
  onCancel,
}: {
  user?: AdminUser;
  self?: boolean;
  onSaved: (u: AdminUser) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const [name, setName] = useState(user?.full_name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [role, setRole] = useState<AdminRole>(user?.role ?? "kominfo");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Nama wajib diisi.");
    if (!email.includes("@")) return setError("Isi email yang benar.");
    if (!user && !password) return setError("Isi password awal.");
    if (password && password.length < MIN_PASSWORD) return setError(`Password minimal ${MIN_PASSWORD} karakter.`);
    setBusy(true);
    setError(null);
    try {
      const result = user
        ? await adminUsers.update(user.id, {
            full_name: name,
            email,
            ...(self ? {} : { role }),
            ...(password ? { password } : {}),
          })
        : await adminUsers.create({ full_name: name, email, role, password });
      onSaved(result);
    } catch (err) {
      setError(message(err, "Gagal menyimpan akun."));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mt-3 space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-nama`} className="font-semibold">Nama</label>
          <input id={`${id}-nama`} value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoComplete="off" className={fieldClass} />
        </div>
        <div>
          <label htmlFor={`${id}-email`} className="font-semibold">Email untuk login</label>
          <input id={`${id}-email`} type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} autoComplete="off" className={fieldClass} />
        </div>
      </div>

      {self ? (
        <p className="text-[15px] text-abu">Role akunmu sendiri tidak bisa diubah di sini, supaya tidak terkunci tanpa sengaja.</p>
      ) : (
        <fieldset>
          <legend className="font-semibold">Role</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {ROLES.map((r) => (
              <label key={r} className="flex cursor-pointer items-start gap-3 rounded-lg border-2 border-garis p-3 has-[:checked]:border-arang has-[:checked]:bg-blush">
                <input type="radio" name={`${id}-role`} value={r} checked={role === r} onChange={() => setRole(r)} className="mt-1 size-4 accent-merah" />
                <span>
                  <span className="block font-semibold">{ROLE_LABEL[r]}</span>
                  <span className="block text-[14px] text-abu">{ROLE_HELP[r]}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="max-w-[420px]">
        <label htmlFor={`${id}-password`} className="font-semibold">
          {user ? (
            <>
              Password baru <span className="font-normal text-abu">(kosongkan bila tidak diganti)</span>
            </>
          ) : (
            "Password awal"
          )}
        </label>
        <input
          id={`${id}-password`}
          type={showPassword ? "text" : "password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          maxLength={128}
          autoComplete="new-password"
          aria-describedby={`${id}-password-help`}
          className={fieldClass}
        />
        <p id={`${id}-password-help`} className="mt-1.5 text-[14px] text-abu">
          Minimal {MIN_PASSWORD} karakter.{user && !self ? " Mengganti password membuat akun ini keluar dari semua perangkat." : ""}
        </p>
        <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-[15px]">
          <input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} className="size-4 accent-merah" />
          Tampilkan password
        </label>
      </div>

      <div aria-live="polite">
        {error && (
          <p role="alert" className="rounded-lg bg-blush px-4 py-3 font-semibold text-merah">
            {error}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className="rounded-lg bg-merah px-5 py-2.5 font-semibold text-white transition-colors hover:bg-merah-tua disabled:opacity-60">
          {busy ? "Menyimpan…" : user ? "Simpan" : "Buat akun"}
        </button>
        <button type="button" onClick={onCancel} disabled={busy} className="rounded-lg px-4 py-2.5 font-semibold text-abu hover:text-arang">
          Batal
        </button>
      </div>
    </form>
  );
}
