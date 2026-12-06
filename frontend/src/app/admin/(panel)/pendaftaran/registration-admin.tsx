"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { NoAccess, useAdmin } from "@/components/admin/admin-shell";
import { ApiError, REGISTRATION_ROLES, adminPeriods, adminRegistrations, canAccess } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import {
  type AdminRegistration,
  type AdminRegistrationList,
  type Period,
  REGISTRATION_STATE_LABEL,
  type RegistrationState,
} from "@/lib/types";

const TABS: (RegistrationState | null)[] = [null, "terdaftar", "hadir_te", "anggota"];

const BADGE: Record<RegistrationState, string> = {
  terdaftar: "bg-garis text-arang",
  hadir_te: "bg-emas text-arang",
  anggota: "bg-merah text-white",
};

type Periods = { kind: "loading" } | { kind: "ready"; periods: Period[] } | { kind: "error"; message: string };
type List = { kind: "loading" } | { kind: "ready"; result: AdminRegistrationList } | { kind: "error"; message: string };

function message(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : fallback;
}

export function RegistrationAdmin() {
  const admin = useAdmin();
  const allowed = canAccess(admin.role, REGISTRATION_ROLES);
  const [periods, setPeriods] = useState<Periods>({ kind: "loading" });

  useEffect(() => {
    if (!allowed) return;
    adminPeriods.list().then(
      (list) => setPeriods({ kind: "ready", periods: list }),
      (err) => setPeriods({ kind: "error", message: message(err, "Gagal memuat periode.") }),
    );
  }, [allowed]);

  if (!allowed) return <NoAccess />;

  return (
    <>
      <h1 className="display text-[48px]">Pendaftaran</h1>
      {periods.kind === "loading" && <p className="mt-4 text-abu">Memuat periode…</p>}
      {periods.kind === "error" && (
        <p role="alert" className="mt-4 max-w-[520px] rounded-[14px] border-2 border-merah bg-blush p-5 font-semibold">
          {periods.message} Muat ulang halaman untuk mencoba lagi.
        </p>
      )}
      {periods.kind === "ready" && periods.periods.length === 0 && (
        <div className="mt-6 max-w-[560px] rounded-[14px] border-2 border-dashed border-garis p-8">
          <p className="font-semibold">Belum ada periode.</p>
          <Link href="/admin/periode" className="mt-2 inline-block font-semibold text-merah underline">
            Buat periode dulu
          </Link>
        </div>
      )}
      {periods.kind === "ready" && periods.periods.length > 0 && <Registrations periods={periods.periods} />}
    </>
  );
}

function Registrations({ periods }: { periods: Period[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const fromUrl = Number(params.get("periode"));
  const period =
    periods.find((p) => p.id === fromUrl) ?? periods.find((p) => p.is_active) ?? periods[0];

  const [status, setStatus] = useState<RegistrationState | null>(null);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<List>({ kind: "loading" });
  const [busy, setBusy] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(
    () =>
      adminRegistrations.list(period.id, status, search, page).then(
        (result) => setList({ kind: "ready", result }),
        (err) => setList({ kind: "error", message: message(err, "Gagal memuat pendaftar.") }),
      ),
    [period.id, status, search, page],
  );

  useEffect(() => {
    load();
  }, [load]);

  function reset() {
    setPage(1);
    setList({ kind: "loading" });
    setNotice(null);
  }

  async function act(r: AdminRegistration, run: () => Promise<unknown>, done: string) {
    setBusy(r.id);
    setNotice(null);
    try {
      await run();
      setNotice({ ok: true, text: done });
      await load();
    } catch (err) {
      setNotice({ ok: false, text: message(err, "Gagal menyimpan. Coba lagi.") });
    } finally {
      setBusy(null);
    }
  }

  function remove(r: AdminRegistration) {
    if (!window.confirm(`Hapus pendaftaran ${r.full_name} (${r.nim})? Data ini hilang permanen. Pakai hanya untuk isian iseng atau ganda.`)) return;
    act(r, () => adminRegistrations.remove(r.id), `Pendaftaran ${r.full_name} dihapus.`);
  }

  async function exportXlsx() {
    setExporting(true);
    setNotice(null);
    try {
      await adminRegistrations.exportXlsx(period.id, status, search);
      setNotice({ ok: true, text: "File Excel diunduh. Isinya data pribadi: simpan baik-baik dan jangan disebar." });
    } catch (err) {
      setNotice({ ok: false, text: message(err, "Gagal mengunduh Excel. Coba lagi.") });
    } finally {
      setExporting(false);
    }
  }

  const counts = list.kind === "ready" ? list.result.counts : null;
  const total = counts ? counts.terdaftar + counts.hadir_te + counts.anggota : null;
  const pages = list.kind === "ready" ? Math.max(1, Math.ceil(list.result.total / list.result.per_page)) : 1;

  return (
    <>
      <div className="mt-4 flex flex-wrap items-end gap-4">
        <div>
          <label htmlFor="pilih-periode" className="block text-[15px] font-semibold">
            Periode
          </label>
          <select
            id="pilih-periode"
            value={period.id}
            onChange={(e) => {
              reset();
              router.replace(`/admin/pendaftaran?periode=${e.target.value}`);
            }}
            className="mt-1 rounded-lg border-2 border-garis bg-white px-3 py-2.5 font-semibold outline-none focus:border-arang"
          >
            {periods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.is_active ? " (aktif)" : ""}
              </option>
            ))}
          </select>
        </div>
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            reset();
            setSearch(query);
          }}
          className="flex flex-[1_1_280px] items-end gap-2"
        >
          <div className="flex-1">
            <label htmlFor="cari-pendaftar" className="block text-[15px] font-semibold">
              Cari nama atau NIM
            </label>
            <input
              id="cari-pendaftar"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="mt-1 block w-full rounded-lg border-2 border-garis bg-white px-3 py-2.5 outline-none focus:border-arang"
            />
          </div>
          <button type="submit" className="rounded-lg bg-arang px-4 py-2.5 font-semibold text-white">
            Cari
          </button>
        </form>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div role="group" aria-label="Saring status" className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t ?? "semua"}
              type="button"
              aria-pressed={status === t}
              onClick={() => {
                reset();
                setStatus(t);
              }}
              className="min-h-11 rounded-full border-2 border-garis px-4 text-[15px] font-semibold transition-colors hover:border-arang aria-pressed:border-arang aria-pressed:bg-arang aria-pressed:text-white"
            >
              {t ? REGISTRATION_STATE_LABEL[t] : "Semua"}
              {counts && <span className="ml-1.5 tabular-nums opacity-75">{t ? counts[t] : total}</span>}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={exportXlsx}
          disabled={exporting || list.kind !== "ready" || list.result.total === 0}
          title="Sesuai periode, status, dan pencarian yang sedang dipakai"
          className="min-h-11 rounded-lg border-2 border-arang bg-white px-4 font-semibold transition-colors hover:bg-arang hover:text-white disabled:opacity-50 disabled:hover:bg-white disabled:hover:text-arang"
        >
          {exporting ? "Menyiapkan…" : "Unduh Excel"}
        </button>
      </div>

      <div aria-live="polite" className="mt-4">
        {notice && (
          <p className={`rounded-lg px-4 py-3 font-semibold ${notice.ok ? "bg-[#eaf6ec] text-[#1d5b2a]" : "bg-blush text-merah"}`}>{notice.text}</p>
        )}
      </div>

      <div className="mt-4">
        {list.kind === "loading" && <p className="text-abu">Memuat pendaftar…</p>}
        {list.kind === "error" && (
          <div role="alert" className="max-w-[520px] rounded-[14px] border-2 border-merah bg-blush p-5">
            <p className="font-semibold">{list.message}</p>
            <button type="button" onClick={() => { setList({ kind: "loading" }); load(); }} className="mt-3 rounded-lg bg-arang px-4 py-2 font-semibold text-white">
              Coba lagi
            </button>
          </div>
        )}
        {list.kind === "ready" && list.result.total === 0 && (
          <div className="rounded-[14px] border-2 border-dashed border-garis p-8">
            <p className="font-semibold">
              {search ? `Tidak ada pendaftar yang cocok dengan "${search}".` : status ? `Belum ada pendaftar berstatus ${REGISTRATION_STATE_LABEL[status]}.` : `Belum ada pendaftar untuk periode ${period.name}.`}
            </p>
            {!search && !status && (
              <p className="mt-1 text-abu">
                Pendaftar masuk lewat formulir di <Link href="/daftar" target="_blank" className="font-semibold text-merah underline">/daftar</Link> selama masa pendaftaran periode aktif.
              </p>
            )}
          </div>
        )}
        {list.kind === "ready" && list.result.total > 0 && (
          <>
            <ul className="divide-y-2 divide-garis rounded-[14px] border-2 border-garis">
              {list.result.data.map((r) => (
                <li key={r.id} className="flex flex-wrap items-start gap-x-6 gap-y-3 px-5 py-4">
                  <div className="min-w-0 flex-[1_1_320px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{r.full_name}</span>
                      <span className={`rounded-md px-2 py-0.5 text-[13px] font-semibold ${BADGE[r.status]}`}>{REGISTRATION_STATE_LABEL[r.status]}</span>
                    </div>
                    <p className="mt-0.5 text-[14px] text-abu">
                      NIM {r.nim} · {r.major} · angkatan {r.cohort_year}
                      {r.preferred_position && ` · ${r.preferred_position}`}
                    </p>
                    <p className="mt-0.5 text-[14px] text-abu">
                      <a href={`https://wa.me/${r.whatsapp}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-merah underline">
                        WhatsApp +{r.whatsapp}
                      </a>
                      {" · daftar "}
                      {formatDateTime(r.created_at)}
                    </p>
                    {r.experience && (
                      <details className="mt-1 text-[14px]">
                        <summary className="cursor-pointer font-semibold text-abu">Pengalaman</summary>
                        <p className="mt-1 whitespace-pre-line">{r.experience}</p>
                      </details>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {r.status === "terdaftar" && (
                      <>
                        <button type="button" disabled={busy !== null} onClick={() => act(r, () => adminRegistrations.setAttendance(r.id, "hadir_te"), `${r.full_name} ditandai hadir Tour and Exhibition.`)} className="rounded-lg bg-arang px-4 py-2 font-semibold text-white disabled:opacity-60">
                          {busy === r.id ? "Menyimpan…" : "Tandai hadir"}
                        </button>
                        <button type="button" disabled={busy !== null} onClick={() => remove(r)} className="rounded-lg px-3 py-2 font-semibold text-merah hover:underline disabled:opacity-60">
                          Hapus
                        </button>
                      </>
                    )}
                    {r.status === "hadir_te" && (
                      <>
                        <button type="button" disabled={busy !== null} onClick={() => act(r, () => adminRegistrations.accept(r.id), `${r.full_name} sekarang anggota FABBIS.`)} className="rounded-lg bg-merah px-4 py-2 font-semibold text-white hover:bg-merah-tua disabled:opacity-60">
                          {busy === r.id ? "Menyimpan…" : "Jadikan anggota"}
                        </button>
                        <button type="button" disabled={busy !== null} onClick={() => act(r, () => adminRegistrations.setAttendance(r.id, "terdaftar"), `Tanda hadir ${r.full_name} dibatalkan.`)} className="rounded-lg px-3 py-2 font-semibold text-abu hover:text-arang disabled:opacity-60">
                          Batal hadir
                        </button>
                      </>
                    )}
                    {r.status === "anggota" && <span className="text-[14px] font-semibold text-abu">Sudah anggota</span>}
                  </div>
                </li>
              ))}
            </ul>
            {pages > 1 && (
              <nav aria-label="Halaman" className="mt-5 flex items-center gap-4">
                <button type="button" disabled={page <= 1} onClick={() => { setList({ kind: "loading" }); setPage((p) => p - 1); }} className="rounded-lg border-2 border-garis px-4 py-2 font-semibold disabled:opacity-50">
                  Sebelumnya
                </button>
                <span className="text-[15px] text-abu">
                  Halaman {page} dari {pages}
                </span>
                <button type="button" disabled={page >= pages} onClick={() => { setList({ kind: "loading" }); setPage((p) => p + 1); }} className="rounded-lg border-2 border-garis px-4 py-2 font-semibold disabled:opacity-50">
                  Berikutnya
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </>
  );
}
