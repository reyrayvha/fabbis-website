"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { NoAccess, useAdmin } from "@/components/admin/admin-shell";
import { ApiError, adminSchedules, canAccess } from "@/lib/api";
import { DAY_NAMES, dayName, timeRange } from "@/lib/schedule";
import type { AdminSchedule, ScheduleInput } from "@/lib/types";

const fieldClass =
  "mt-1.5 block w-full rounded-lg border-2 border-garis bg-white px-3.5 py-2.5 text-[16px] outline-none transition-colors focus:border-arang";

const NOTE_SUGGESTIONS = ["Tim inti", "Pembinaan", "Semua anggota"];

type State = { kind: "loading" } | { kind: "ready"; list: AdminSchedule[] } | { kind: "error"; message: string };

function message(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : fallback;
}

export function ScheduleAdmin() {
  const admin = useAdmin();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [editing, setEditing] = useState<number | "baru" | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

  const load = useCallback(
    () =>
      adminSchedules.list().then(
        (list) => setState({ kind: "ready", list }),
        (err) => setState({ kind: "error", message: message(err, "Gagal memuat jadwal.") }),
      ),
    [],
  );

  useEffect(() => {
    load();
  }, [load]);

  if (!canAccess(admin.role)) return <NoAccess />;

  function saved(text: string) {
    setEditing(null);
    setNotice({ ok: true, text });
    load();
  }

  async function run(s: AdminSchedule, action: () => Promise<unknown>, done: string) {
    setBusy(s.id);
    setNotice(null);
    try {
      await action();
      saved(done);
    } catch (err) {
      setNotice({ ok: false, text: message(err, "Gagal menyimpan. Coba lagi.") });
    } finally {
      setBusy(null);
    }
  }

  function remove(s: AdminSchedule) {
    if (!window.confirm(`Hapus jadwal ${dayName(s.day_of_week)} ${timeRange(s)} di ${s.location}? Untuk menyembunyikan sementara, pakai Sembunyikan.`)) return;
    run(s, () => adminSchedules.remove(s.id), "Jadwal dihapus.");
  }

  return (
    <div className="max-w-[880px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-[48px]">Jadwal latihan</h1>
          <p className="max-w-[60ch] text-abu">Jadwal yang tampil di Beranda. Jam dalam WIB. Catatan tampil sebagai label kartu, misalnya &quot;Tim inti&quot;.</p>
        </div>
        {editing !== "baru" && (
          <button type="button" onClick={() => { setEditing("baru"); setNotice(null); }} className="rounded-lg bg-merah px-5 py-3 font-semibold text-white transition-colors hover:bg-merah-tua">
            Tambah jadwal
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
          <h2 className="display text-[30px]">Jadwal baru</h2>
          <ScheduleForm onCancel={() => setEditing(null)} onSaved={() => saved("Jadwal ditambahkan dan tampil di Beranda.")} />
        </div>
      )}

      <div className="mt-6">
        {state.kind === "loading" && <p className="text-abu">Memuat jadwal…</p>}
        {state.kind === "error" && (
          <div role="alert" className="max-w-[520px] rounded-[14px] border-2 border-merah bg-blush p-5">
            <p className="font-semibold">{state.message}</p>
            <button type="button" onClick={() => { setState({ kind: "loading" }); load(); }} className="mt-3 rounded-lg bg-arang px-4 py-2 font-semibold text-white">
              Coba lagi
            </button>
          </div>
        )}
        {state.kind === "ready" && state.list.length === 0 && editing !== "baru" && (
          <div className="rounded-[14px] border-2 border-dashed border-garis p-8">
            <p className="font-semibold">Belum ada jadwal latihan.</p>
            <p className="mt-1 text-abu">Beranda menampilkan &quot;Jadwal latihan segera diumumkan&quot; sampai jadwal pertama ditambahkan.</p>
          </div>
        )}
        {state.kind === "ready" && state.list.length > 0 && (
          <ul className="space-y-3">
            {state.list.map((s) => (
              <li key={s.id} className={`rounded-[14px] border-2 p-5 ${s.is_active ? "border-garis" : "border-dashed border-garis bg-[#faf7f6]"}`}>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className="display text-[30px] leading-none">{dayName(s.day_of_week)}</span>
                  <span className="font-semibold">{timeRange(s)} WIB</span>
                  {s.note && <span className="rounded-md bg-emas px-2 py-0.5 text-[13px] font-semibold">{s.note}</span>}
                  {!s.is_active && <span className="rounded-md bg-garis px-2 py-0.5 text-[13px] font-semibold">Disembunyikan</span>}
                  <div className="ml-auto flex flex-wrap gap-1">
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() =>
                        run(s, () => adminSchedules.update(s.id, { is_active: !s.is_active }), s.is_active ? "Jadwal disembunyikan dari Beranda." : "Jadwal tampil lagi di Beranda.")
                      }
                      className="rounded-lg border-2 border-arang px-3 py-1.5 text-[15px] font-semibold transition-colors hover:bg-blush disabled:opacity-60"
                    >
                      {s.is_active ? "Sembunyikan" : "Tampilkan"}
                    </button>
                    {editing !== s.id && (
                      <button type="button" onClick={() => { setEditing(s.id); setNotice(null); }} className="rounded-lg px-3 py-1.5 text-[15px] font-semibold text-merah hover:underline">
                        Ubah
                      </button>
                    )}
                    <button type="button" disabled={busy !== null} onClick={() => remove(s)} className="rounded-lg px-3 py-1.5 text-[15px] font-semibold text-abu hover:text-merah disabled:opacity-60">
                      Hapus
                    </button>
                  </div>
                </div>
                <p className="mt-1.5 text-[15px] text-abu">{s.location}</p>
                {editing === s.id && (
                  <div className="mt-4 border-t-2 border-garis pt-4">
                    <ScheduleForm schedule={s} onCancel={() => setEditing(null)} onSaved={() => saved("Jadwal tersimpan.")} />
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

function ScheduleForm({ schedule, onSaved, onCancel }: { schedule?: AdminSchedule; onSaved: () => void; onCancel: () => void }) {
  const id = useId();
  const [day, setDay] = useState(schedule?.day_of_week ?? 1);
  const [starts, setStarts] = useState(schedule?.starts_at ?? "16:00");
  const [ends, setEnds] = useState(schedule?.ends_at ?? "18:00");
  const [location, setLocation] = useState(schedule?.location ?? "");
  const [note, setNote] = useState(schedule?.note ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!starts || !ends) return setError("Isi jam mulai dan selesai.");
    if (ends <= starts) return setError("Jam selesai harus sesudah jam mulai.");
    if (!location.trim()) return setError("Lokasi wajib diisi.");
    const input: ScheduleInput = {
      day_of_week: day,
      starts_at: starts,
      ends_at: ends,
      location: location.trim(),
      note: note.trim() || null,
      is_active: schedule?.is_active ?? true,
    };
    setBusy(true);
    setError(null);
    try {
      if (schedule) await adminSchedules.update(schedule.id, input);
      else await adminSchedules.create(input);
      onSaved();
    } catch (err) {
      setError(message(err, "Gagal menyimpan jadwal."));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mt-3 space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor={`${id}-hari`} className="font-semibold">Hari</label>
          <select id={`${id}-hari`} value={day} onChange={(e) => setDay(Number(e.target.value))} className={fieldClass}>
            {DAY_NAMES.map((d, i) => (
              <option key={d} value={i + 1}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-mulai`} className="font-semibold">Mulai (WIB)</label>
          <input id={`${id}-mulai`} type="time" value={starts} onChange={(e) => setStarts(e.target.value)} className={fieldClass} />
        </div>
        <div>
          <label htmlFor={`${id}-selesai`} className="font-semibold">Selesai (WIB)</label>
          <input id={`${id}-selesai`} type="time" value={ends} onChange={(e) => setEnds(e.target.value)} className={fieldClass} />
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-lokasi`} className="font-semibold">Lokasi</label>
        <input id={`${id}-lokasi`} value={location} onChange={(e) => setLocation(e.target.value)} maxLength={100} className={fieldClass} />
      </div>
      <div className="max-w-[360px]">
        <label htmlFor={`${id}-catatan`} className="font-semibold">
          Catatan <span className="font-normal text-abu">(boleh kosong)</span>
        </label>
        <input id={`${id}-catatan`} list={`${id}-saran`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={60} placeholder="Tim inti" className={fieldClass} />
        <datalist id={`${id}-saran`}>
          {NOTE_SUGGESTIONS.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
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
          {busy ? "Menyimpan…" : schedule ? "Simpan" : "Tambah jadwal"}
        </button>
        <button type="button" onClick={onCancel} disabled={busy} className="rounded-lg px-4 py-2.5 font-semibold text-abu hover:text-arang">
          Batal
        </button>
      </div>
    </form>
  );
}
