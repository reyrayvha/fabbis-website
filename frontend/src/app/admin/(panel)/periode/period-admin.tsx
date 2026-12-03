"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useState } from "react";
import { NoAccess, useAdmin } from "@/components/admin/admin-shell";
import { ApiError, REGISTRATION_ROLES, adminPeriods, canAccess } from "@/lib/api";
import { formatDateTime, isoToWibInput, wibInputToIso } from "@/lib/format";
import type { Period, PeriodInput } from "@/lib/types";

const fieldClass =
  "mt-1.5 block w-full rounded-lg border-2 border-garis bg-white px-3.5 py-2.5 text-[16px] outline-none transition-colors focus:border-arang";

type State = { kind: "loading" } | { kind: "ready"; periods: Period[] } | { kind: "error"; message: string };

function message(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : fallback;
}

/** Keadaan pendaftaran satu periode, dihitung di browser dari tanggalnya. */
function registrationLabel(p: Period): string {
  if (!p.registration_opens_at || !p.registration_closes_at) return "Tanggal pendaftaran belum diatur";
  const now = Date.now();
  const open = new Date(p.registration_opens_at).getTime();
  const close = new Date(p.registration_closes_at).getTime();
  const range = `${formatDateTime(p.registration_opens_at)} – ${formatDateTime(p.registration_closes_at)} WIB`;
  if (now < open) return `Belum buka: ${range}`;
  if (now >= close) return `Sudah tutup: ${range}`;
  return `Sedang buka: ${range}`;
}

export function PeriodAdmin() {
  const admin = useAdmin();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [editing, setEditing] = useState<number | "baru" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(
    () =>
      adminPeriods.list().then(
        (periods) => setState({ kind: "ready", periods }),
        (err) => setState({ kind: "error", message: message(err, "Gagal memuat periode.") }),
      ),
    [],
  );

  useEffect(() => {
    load();
  }, [load]);

  if (!canAccess(admin.role, REGISTRATION_ROLES)) return <NoAccess />;

  function saved(text: string) {
    setEditing(null);
    setNotice(text);
    load();
  }

  async function activate(p: Period) {
    const active = state.kind === "ready" ? state.periods.find((x) => x.is_active) : undefined;
    const warn = active ? ` Periode ${active.name} tidak aktif lagi, dan situs memakai periode ${p.name}.` : "";
    if (!window.confirm(`Jadikan ${p.name} periode aktif?${warn}`)) return;
    setNotice(null);
    try {
      await adminPeriods.update(p.id, { is_active: true });
      saved(`Periode ${p.name} sekarang aktif.`);
    } catch (err) {
      setNotice(message(err, "Gagal mengaktifkan periode."));
    }
  }

  return (
    <div className="max-w-[880px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-[48px]">Periode</h1>
          <p className="max-w-[60ch] text-abu">
            Formulir pendaftaran di situs memakai periode yang aktif, dan hanya buka di antara tanggal buka dan tutupnya. Hanya satu periode yang bisa aktif.
          </p>
        </div>
        {editing !== "baru" && (
          <button type="button" onClick={() => { setEditing("baru"); setNotice(null); }} className="rounded-lg bg-merah px-5 py-3 font-semibold text-white transition-colors hover:bg-merah-tua">
            Periode baru
          </button>
        )}
      </div>

      <div aria-live="polite" className="mt-4">
        {notice && <p className="rounded-lg bg-[#eaf6ec] px-4 py-3 font-semibold text-[#1d5b2a]">{notice}</p>}
      </div>

      {editing === "baru" && (
        <div className="mt-6 rounded-[14px] border-2 border-arang p-5">
          <h2 className="display text-[30px]">Periode baru</h2>
          <PeriodForm onCancel={() => setEditing(null)} onSaved={(p) => saved(`Periode ${p.name} dibuat. Aktifkan bila sudah siap dipakai.`)} />
        </div>
      )}

      <div className="mt-6">
        {state.kind === "loading" && <p className="text-abu">Memuat periode…</p>}
        {state.kind === "error" && (
          <div role="alert" className="max-w-[520px] rounded-[14px] border-2 border-merah bg-blush p-5">
            <p className="font-semibold">{state.message}</p>
            <button type="button" onClick={() => { setState({ kind: "loading" }); load(); }} className="mt-3 rounded-lg bg-arang px-4 py-2 font-semibold text-white">
              Coba lagi
            </button>
          </div>
        )}
        {state.kind === "ready" && state.periods.length === 0 && editing !== "baru" && (
          <div className="rounded-[14px] border-2 border-dashed border-garis p-8">
            <p className="font-semibold">Belum ada periode.</p>
            <p className="mt-1 text-abu">Buat periode pertama (misalnya 2027), atur tanggal pendaftarannya, lalu aktifkan.</p>
          </div>
        )}
        {state.kind === "ready" && state.periods.length > 0 && (
          <ul className="space-y-3">
            {state.periods.map((p) => (
              <li key={p.id} className={`rounded-[14px] border-2 p-5 ${p.is_active ? "border-merah" : "border-garis"}`}>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <h2 className="display text-[34px] leading-none">{p.name}</h2>
                  {p.is_active && <span className="rounded-md bg-merah px-2.5 py-0.5 text-sm font-semibold text-white">Aktif</span>}
                  <Link href={`/admin/pendaftaran?periode=${p.id}`} className="text-[15px] font-semibold text-merah underline">
                    {p.registration_count} pendaftar
                  </Link>
                  <div className="ml-auto flex flex-wrap gap-2">
                    {!p.is_active && (
                      <button type="button" onClick={() => activate(p)} className="rounded-lg border-2 border-arang px-4 py-2 font-semibold transition-colors hover:bg-blush">
                        Jadikan aktif
                      </button>
                    )}
                    {editing !== p.id && (
                      <button type="button" onClick={() => { setEditing(p.id); setNotice(null); }} className="rounded-lg px-4 py-2 font-semibold text-merah hover:underline">
                        Ubah
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-2 text-[15px] text-abu">{registrationLabel(p)}</p>
                {editing === p.id && (
                  <div className="mt-4 border-t-2 border-garis pt-4">
                    <PeriodForm period={p} onCancel={() => setEditing(null)} onSaved={(x) => saved(`Periode ${x.name} tersimpan.`)} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function PeriodForm({ period, onSaved, onCancel }: { period?: Period; onSaved: (p: Period) => void; onCancel: () => void }) {
  const id = useId();
  const [name, setName] = useState(period?.name ?? "");
  const [opens, setOpens] = useState(isoToWibInput(period?.registration_opens_at ?? null));
  const [closes, setCloses] = useState(isoToWibInput(period?.registration_closes_at ?? null));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Nama periode wajib diisi, misalnya 2027.");
    if (Boolean(opens) !== Boolean(closes)) return setError("Isi tanggal buka dan tutup berdua, atau kosongkan keduanya.");
    if (opens && closes && closes <= opens) return setError("Tanggal tutup harus sesudah tanggal buka.");
    const input: PeriodInput = {
      name: name.trim(),
      registration_opens_at: wibInputToIso(opens),
      registration_closes_at: wibInputToIso(closes),
    };
    setBusy(true);
    setError(null);
    try {
      onSaved(period ? await adminPeriods.update(period.id, input) : await adminPeriods.create(input));
    } catch (err) {
      setError(message(err, "Gagal menyimpan periode."));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mt-3 space-y-5">
      <div className="max-w-[240px]">
        <label htmlFor={`${id}-nama`} className="font-semibold">Nama periode</label>
        <input id={`${id}-nama`} value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder="2027" className={fieldClass} />
      </div>
      <fieldset>
        <legend className="font-semibold">Masa pendaftaran (WIB)</legend>
        <p className="text-[14px] text-abu">Boleh dikosongkan dulu; formulir tetap tutup sampai tanggalnya diisi.</p>
        <div className="mt-2 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`${id}-buka`} className="text-[15px] font-semibold">Buka</label>
            <input id={`${id}-buka`} type="datetime-local" value={opens} onChange={(e) => setOpens(e.target.value)} className={fieldClass} />
          </div>
          <div>
            <label htmlFor={`${id}-tutup`} className="text-[15px] font-semibold">Tutup</label>
            <input id={`${id}-tutup`} type="datetime-local" value={closes} onChange={(e) => setCloses(e.target.value)} className={fieldClass} />
          </div>
        </div>
      </fieldset>
      <div aria-live="polite">
        {error && (
          <p role="alert" className="rounded-lg bg-blush px-4 py-3 font-semibold text-merah">
            {error}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className="rounded-lg bg-merah px-5 py-2.5 font-semibold text-white transition-colors hover:bg-merah-tua disabled:opacity-60">
          {busy ? "Menyimpan…" : period ? "Simpan" : "Buat periode"}
        </button>
        <button type="button" onClick={onCancel} disabled={busy} className="rounded-lg px-4 py-2.5 font-semibold text-abu hover:text-arang">
          Batal
        </button>
      </div>
    </form>
  );
}
