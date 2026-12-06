"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { NoAccess, useAdmin } from "@/components/admin/admin-shell";
import { ApiError, adminBirthdays, canAccess } from "@/lib/api";
import { MONTHS, daysUntil, formatBirthday, greeting } from "@/lib/birthday";
import { cardFileName, drawBirthdayCard, saveBlob } from "@/lib/birthday-card";
import { initials } from "@/lib/format";
import type { AdminBirthday, AdminBirthdays, BirthdayTemplates } from "@/lib/types";

type State = { kind: "loading" } | { kind: "ready"; result: AdminBirthdays; templates: BirthdayTemplates } | { kind: "error"; message: string };

const SOON_DAYS = 30;

function whenLabel(days: number) {
  if (days === 0) return "Hari ini";
  if (days === 1) return "Besok";
  return `${days} hari lagi`;
}

export function BirthdayAdmin() {
  const admin = useAdmin();
  if (!canAccess(admin.role)) return <NoAccess />;
  return <BirthdayList />;
}

function BirthdayList() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  /** Template untuk Unduh kartu: "bawaan" atau id; awalnya template yang Dipakai. */
  const [choice, setChoice] = useState<string | null>(null);

  const load = useCallback(
    () =>
      Promise.all([adminBirthdays.list(), adminBirthdays.templates()]).then(
        ([result, templates]) => setState({ kind: "ready", result, templates }),
        (err) => setState({ kind: "error", message: err instanceof ApiError ? err.message : "Gagal memuat ulang tahun." }),
      ),
    [],
  );

  useEffect(() => {
    load();
  }, [load]);

  const templates = state.kind === "ready" ? state.templates : null;
  const chosen = choice ?? (templates?.active_id ? String(templates.active_id) : "bawaan");
  const template = templates?.data.find((t) => String(t.id) === chosen) ?? null;

  async function copy(p: AdminBirthday) {
    try {
      await navigator.clipboard.writeText(greeting(p.full_name));
      setNotice({ ok: true, text: `Ucapan untuk ${p.full_name} tersalin. Tinggal tempel di Instagram atau WhatsApp.` });
    } catch {
      setNotice({ ok: false, text: "Browser menolak menyalin. Coba lagi, atau salin manual dari kartu." });
    }
  }

  async function download(p: AdminBirthday) {
    setBusy(p.id);
    setNotice(null);
    try {
      saveBlob(await drawBirthdayCard(p, template?.background_url ?? null), cardFileName(p.full_name));
      setNotice({ ok: true, text: `Kartu ${p.full_name} terunduh (1080×1920, ukuran story).` });
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : "Gagal membuat kartu." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="max-w-[960px]">
      <h1 className="display text-[48px]">Ulang tahun</h1>
      <p className="max-w-[62ch] text-abu">
        Anggota aktif dan demisioner yang mengisi tanggal ulang tahun. Salin ucapan atau unduh kartunya untuk diunggah. Orang yang ada di kartu Tim FABBIS juga disapa di Beranda situs pada harinya.
      </p>

      {templates && (
        <div className="mt-5 flex flex-wrap items-end gap-x-4 gap-y-2 rounded-[14px] border-2 border-garis p-4">
          <div>
            <label htmlFor="ut-template" className="font-semibold">
              Template kartu
            </label>
            <select id="ut-template" value={chosen} onChange={(e) => setChoice(e.target.value)} className="mt-1 block min-h-11 rounded-lg border-2 border-garis bg-white px-3 font-semibold outline-none focus:border-arang">
              <option value="bawaan">Bawaan FABBIS{templates.active_id === null ? " (dipakai)" : ""}</option>
              {templates.data.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {t.id === templates.active_id ? " (dipakai)" : ""}
                </option>
              ))}
            </select>
          </div>
          <Link href="/admin/ulang-tahun/template" className="inline-flex min-h-11 items-center rounded-lg bg-arang px-4 font-semibold text-white transition-colors hover:bg-merah">
            Atur template
          </Link>
        </div>
      )}

      <div aria-live="polite" className="mt-4">
        {notice && <p className={`rounded-lg px-4 py-3 font-semibold ${notice.ok ? "bg-[#eaf6ec] text-[#1d5b2a]" : "bg-blush text-merah"}`}>{notice.text}</p>}
      </div>

      {state.kind === "loading" && <p className="mt-6 text-abu">Memuat ulang tahun…</p>}
      {state.kind === "error" && (
        <div role="alert" className="mt-6 max-w-[520px] rounded-[14px] border-2 border-merah bg-blush p-5">
          <p className="font-semibold">{state.message}</p>
          <button type="button" onClick={() => { setState({ kind: "loading" }); load(); }} className="mt-3 rounded-lg bg-arang px-4 py-2 font-semibold text-white">
            Coba lagi
          </button>
        </div>
      )}
      {state.kind === "ready" && <Sections result={state.result} busy={busy} onCopy={copy} onDownload={download} />}
    </div>
  );
}

function Sections({ result, busy, onCopy, onDownload }: { result: AdminBirthdays; busy: number | null; onCopy: (p: AdminBirthday) => void; onDownload: (p: AdminBirthday) => void }) {
  const withDays = result.data.map((p) => ({ p, days: daysUntil(p.birth_day, p.birth_month, result.today) }));
  const today = withDays.filter((x) => x.days === 0).map((x) => x.p);
  const soon = withDays.filter((x) => x.days > 0 && x.days <= SOON_DAYS).sort((a, b) => a.days - b.days);
  const byMonth = MONTHS.map((name, i) => ({ name, people: result.data.filter((p) => p.birth_month === i + 1) }));
  const actions = { busy, onCopy, onDownload };

  return (
    <>
      <section aria-labelledby="ut-hari-ini" className="mt-6">
        <h2 id="ut-hari-ini" className="display text-[30px]">Hari ini</h2>
        {today.length === 0 ? (
          <p className="mt-2 rounded-[14px] border-2 border-dashed border-garis p-6 font-semibold">Tidak ada yang berulang tahun hari ini.</p>
        ) : (
          <ul className="mt-3 grid gap-4 sm:grid-cols-2">
            {today.map((p) => (
              <li key={p.id} className="flex gap-4 rounded-[14px] border-[3px] border-arang bg-blush p-4 shadow-[6px_6px_0_var(--color-arang)]">
                <Avatar p={p} size={72} />
                <div className="min-w-0">
                  <p className="text-[20px] font-bold leading-tight">{p.full_name}</p>
                  <p className="text-[15px] text-abu">
                    {formatBirthday(p.birth_day, p.birth_month)}
                    {!p.in_team && " · belum di kartu Tim"}
                  </p>
                  <Actions p={p} {...actions} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="ut-segera" className="mt-10">
        <h2 id="ut-segera" className="display text-[30px]">{SOON_DAYS} hari ke depan</h2>
        {soon.length === 0 ? (
          <p className="mt-2 text-abu">Tidak ada.</p>
        ) : (
          <ul className="mt-3 divide-y-2 divide-garis rounded-[14px] border-2 border-garis">
            {soon.map(({ p, days }) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                <Avatar p={p} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{p.full_name}</p>
                  <p className="text-[14px] text-abu">
                    {formatBirthday(p.birth_day, p.birth_month)} · {whenLabel(days)}
                  </p>
                </div>
                <Actions p={p} {...actions} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="ut-bulan" className="mt-10">
        <h2 id="ut-bulan" className="display text-[30px]">Per bulan</h2>
        {result.data.length === 0 ? (
          <p className="mt-2 text-abu">Belum ada anggota yang mengisi tanggal ulang tahun.</p>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {byMonth.map((m) => (
              <div key={m.name} className="rounded-[14px] border-2 border-garis p-4">
                <h3 className="font-bold">
                  {m.name} <span className="font-normal text-abu">({m.people.length})</span>
                </h3>
                {m.people.length > 0 && (
                  <ul className="mt-1.5 space-y-1 text-[15px]">
                    {m.people.map((p) => (
                      <li key={p.id} className="flex gap-2">
                        <span className="w-6 shrink-0 text-right font-semibold tabular-nums">{p.birth_day}</span>
                        <span className="min-w-0 break-words">{p.full_name}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="ut-kosong" className="mt-10">
        <h2 id="ut-kosong" className="display text-[30px]">Belum diisi ({result.missing.length})</h2>
        {result.missing.length === 0 ? (
          <p className="mt-2 text-abu">Semua anggota aktif sudah mengisi.</p>
        ) : (
          <>
            <p className="mt-1 max-w-[62ch] text-[15px] text-abu">Anggota aktif yang belum punya tanggal ulang tahun. Tanyakan ke orangnya, lalu isi di formulir Anggota.</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {result.missing.map((m) => (
                <li key={m.id}>
                  <Link
                    href={`/admin/anggota?ubah=${m.id}&cari=${encodeURIComponent(m.full_name)}`}
                    className="inline-flex min-h-10 items-center rounded-full border-2 border-garis px-3.5 text-[15px] font-semibold transition-colors hover:border-arang"
                  >
                    {m.full_name}
                    <span className="ml-2 text-merah">Isi</span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </>
  );
}

function Avatar({ p, size }: { p: AdminBirthday; size: number }) {
  return p.photo_url ? (
    <Image src={p.photo_url} alt="" width={size} height={size} className="shrink-0 rounded-full border-2 border-arang object-cover" style={{ width: size, height: size }} />
  ) : (
    <span aria-hidden className="grid shrink-0 place-items-center rounded-full border-2 border-arang bg-emas font-bold" style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {initials(p.full_name)}
    </span>
  );
}

function Actions({ p, busy, onCopy, onDownload }: { p: AdminBirthday; busy: number | null; onCopy: (p: AdminBirthday) => void; onDownload: (p: AdminBirthday) => void }) {
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      <button type="button" onClick={() => onCopy(p)} className="rounded-lg border-2 border-arang bg-white px-3.5 py-1.5 text-[15px] font-semibold transition-colors hover:bg-garis">
        Salin ucapan
      </button>
      <button type="button" disabled={busy !== null} onClick={() => onDownload(p)} className="rounded-lg bg-merah px-3.5 py-1.5 text-[15px] font-semibold text-white transition-colors hover:bg-merah-tua disabled:opacity-60">
        {busy === p.id ? "Membuat kartu…" : "Unduh kartu"}
      </button>
    </div>
  );
}
