"use client";

import Image from "next/image";
import { useCallback, useEffect, useId, useState } from "react";
import { NoAccess, useAdmin } from "@/components/admin/admin-shell";
import { ATHLETE_ROLES, ApiError, adminAthletes, adminMembers, canAccess } from "@/lib/api";
import { POSITION_LABEL, SQUAD_LABEL, type AdminAthlete, type AdminAthleteList, type AthleteInput, type Member, type Position, type Squad } from "@/lib/types";

const fieldClass =
  "mt-1.5 block w-full rounded-lg border-2 border-garis bg-white px-3.5 py-2.5 text-[16px] outline-none transition-colors focus:border-arang";

const POSITIONS: Position[] = ["PG", "SG", "SF", "PF", "C"];
const SQUADS: Squad[] = ["inti", "pembinaan"];

type State = { kind: "loading" } | { kind: "ready"; list: AdminAthleteList } | { kind: "error"; message: string };

function message(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : fallback;
}

export function AthleteAdmin() {
  const admin = useAdmin();
  const allowed = canAccess(admin.role, ATHLETE_ROLES);
  const [state, setState] = useState<State>({ kind: "loading" });
  const [editing, setEditing] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(
    () =>
      adminAthletes.list(null).then(
        (list) => setState({ kind: "ready", list }),
        (err) => setState({ kind: "error", message: message(err, "Gagal memuat atlet.") }),
      ),
    [],
  );

  useEffect(() => {
    if (allowed) load();
  }, [allowed, load]);

  if (!allowed) return <NoAccess />;

  function saved(text: string) {
    setEditing(null);
    setAdding(false);
    setNotice({ ok: true, text });
    load();
  }

  async function revoke(periodId: number, a: AdminAthlete) {
    if (!window.confirm(`Cabut ${a.full_name} dari daftar atlet periode ini? Data anggotanya tetap ada.`)) return;
    setBusy(a.member_id);
    setNotice(null);
    try {
      await adminAthletes.remove(periodId, a.member_id);
      saved(`${a.full_name} dicabut dari daftar atlet.`);
    } catch (err) {
      setNotice({ ok: false, text: message(err, "Gagal mencabut. Coba lagi.") });
    } finally {
      setBusy(null);
    }
  }

  const period = state.kind === "ready" ? state.list.period : null;

  return (
    <div className="max-w-[960px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-[48px]">Atlet{period ? ` ${period.name}` : ""}</h1>
          <p className="max-w-[62ch] text-abu">
            Atlet periode aktif tampil di halaman Atlet dan Beranda: nama, foto, posisi, dan jurusan. Kelompok dan nomor punggung hanya terlihat di sini.
          </p>
        </div>
        {period && !adding && (
          <button type="button" onClick={() => { setAdding(true); setNotice(null); }} className="rounded-lg bg-merah px-5 py-3 font-semibold text-white transition-colors hover:bg-merah-tua">
            Tetapkan atlet
          </button>
        )}
      </div>

      <div aria-live="polite" className="mt-4">
        {notice && <p className={`rounded-lg px-4 py-3 font-semibold ${notice.ok ? "bg-[#eaf6ec] text-[#1d5b2a]" : "bg-blush text-merah"}`}>{notice.text}</p>}
      </div>

      {period && adding && state.kind === "ready" && (
        <div className="mt-6 rounded-[14px] border-2 border-arang p-5">
          <h2 className="display text-[30px]">Tetapkan atlet</h2>
          <AddAthlete periodId={period.id} taken={new Set(state.list.data.map((a) => a.member_id))} onCancel={() => setAdding(false)} onSaved={(a) => saved(`${a.full_name} sekarang atlet ${period.name}.`)} />
        </div>
      )}

      <div className="mt-6">
        {state.kind === "loading" && <p className="text-abu">Memuat atlet…</p>}
        {state.kind === "error" && (
          <div role="alert" className="max-w-[520px] rounded-[14px] border-2 border-merah bg-blush p-5">
            <p className="font-semibold">{state.message}</p>
            <button type="button" onClick={() => { setState({ kind: "loading" }); load(); }} className="mt-3 rounded-lg bg-arang px-4 py-2 font-semibold text-white">
              Coba lagi
            </button>
          </div>
        )}
        {state.kind === "ready" && !period && (
          <div className="max-w-[560px] rounded-[14px] border-2 border-dashed border-garis p-8">
            <p className="font-semibold">Belum ada periode aktif.</p>
            <p className="mt-1 text-abu">Atlet ditetapkan per periode. Minta PAO atau KOMINFO membuat dan mengaktifkan periode di menu Periode.</p>
          </div>
        )}
        {state.kind === "ready" && period && state.list.data.length === 0 && !adding && (
          <div className="rounded-[14px] border-2 border-dashed border-garis p-8">
            <p className="font-semibold">Belum ada atlet untuk periode {period.name}.</p>
            <p className="mt-1 text-abu">Halaman Atlet menampilkan &quot;segera diumumkan&quot; sampai atlet pertama ditetapkan. Atlet dipilih dari daftar anggota.</p>
          </div>
        )}
        {state.kind === "ready" &&
          period &&
          SQUADS.map((squad) => {
            const group = state.list.data.filter((a) => a.squad === squad);
            if (group.length === 0) return null;
            return (
              <section key={squad} aria-labelledby={`kelompok-${squad}`} className="mt-6 first:mt-0">
                <h2 id={`kelompok-${squad}`} className="display text-[30px]">
                  {SQUAD_LABEL[squad]} <span className="text-abu">{group.length}</span>
                </h2>
                <ul className="mt-2 divide-y-2 divide-garis rounded-[14px] border-2 border-garis">
                  {group.map((a) => (
                    <li key={a.member_id} className="px-5 py-4">
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                        <Thumb name={a.full_name} url={a.photo_url} />
                        <div className="min-w-0 flex-[1_1_240px]">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold">{a.full_name}</span>
                            <span className="rounded-md bg-arang px-2 py-0.5 text-[13px] font-semibold text-white" title={POSITION_LABEL[a.position]}>
                              {a.position}
                            </span>
                            {a.jersey_number !== null && <span className="rounded-md bg-emas px-2 py-0.5 text-[13px] font-semibold">No. {a.jersey_number}</span>}
                          </div>
                          <p className="mt-0.5 text-[14px] text-abu">{a.major}</p>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {editing !== a.member_id && (
                            <button type="button" onClick={() => { setEditing(a.member_id); setNotice(null); }} className="rounded-lg border-2 border-arang px-3 py-1.5 text-[15px] font-semibold transition-colors hover:bg-blush">
                              Ubah
                            </button>
                          )}
                          <button type="button" disabled={busy !== null} onClick={() => revoke(period.id, a)} className="rounded-lg px-3 py-1.5 text-[15px] font-semibold text-abu hover:text-merah disabled:opacity-60">
                            {busy === a.member_id ? "Mencabut…" : "Cabut"}
                          </button>
                        </div>
                      </div>
                      {editing === a.member_id && (
                        <div className="mt-4 border-t-2 border-garis pt-4">
                          <AthleteForm periodId={period.id} memberId={a.member_id} initial={a} onCancel={() => setEditing(null)} onSaved={() => saved(`Data atlet ${a.full_name} tersimpan.`)} />
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
      </div>
    </div>
  );
}

function Thumb({ name, url }: { name: string; url: string | null }) {
  if (!url) {
    return (
      <span aria-hidden="true" className="display grid size-12 shrink-0 place-items-center rounded-full bg-blush text-[20px] text-merah">
        {name.charAt(0).toUpperCase()}
      </span>
    );
  }
  return (
    <span className="relative size-12 shrink-0 overflow-hidden rounded-full bg-foto">
      <Image src={url} alt="" fill sizes="48px" className="object-cover" />
    </span>
  );
}

type Search = { kind: "idle" } | { kind: "loading" } | { kind: "ready"; members: Member[]; total: number } | { kind: "error"; message: string };

/** Cari anggota aktif, pilih satu, lalu isi posisi dan kelompok. */
function AddAthlete({ periodId, taken, onSaved, onCancel }: { periodId: number; taken: Set<number>; onSaved: (a: AdminAthlete) => void; onCancel: () => void }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<Search>({ kind: "idle" });
  const [picked, setPicked] = useState<Member | null>(null);

  async function find(e: React.FormEvent) {
    e.preventDefault();
    setSearch({ kind: "loading" });
    try {
      const result = await adminMembers.list(query, "aktif", 1, 10);
      setSearch({ kind: "ready", members: result.data, total: result.total });
    } catch (err) {
      setSearch({ kind: "error", message: message(err, "Gagal mencari anggota.") });
    }
  }

  if (picked) {
    return (
      <div className="mt-3">
        <p>
          Anggota: <span className="font-semibold">{picked.full_name}</span> <span className="text-abu">({picked.major})</span>{" "}
          <button type="button" onClick={() => setPicked(null)} className="ml-1 font-semibold text-merah underline">
            Ganti
          </button>
        </p>
        <AthleteForm periodId={periodId} memberId={picked.id} onCancel={onCancel} onSaved={onSaved} />
      </div>
    );
  }

  return (
    <div className="mt-3">
      <form role="search" onSubmit={find} className="flex max-w-[560px] items-end gap-2">
        <div className="flex-1">
          <label htmlFor={`${id}-cari`} className="font-semibold">
            Cari anggota aktif (nama atau NIM)
          </label>
          <input id={`${id}-cari`} type="search" value={query} onChange={(e) => setQuery(e.target.value)} className={fieldClass} />
        </div>
        <button type="submit" className="rounded-lg bg-arang px-4 py-2.5 font-semibold text-white">
          Cari
        </button>
      </form>
      <div aria-live="polite" className="mt-3">
        {search.kind === "loading" && <p className="text-abu">Mencari…</p>}
        {search.kind === "error" && <p className="font-semibold text-merah">{search.message}</p>}
        {search.kind === "ready" && search.members.length === 0 && <p className="text-abu">Tidak ada anggota aktif yang cocok. Anggota baru ditambah di menu Anggota.</p>}
        {search.kind === "ready" && search.members.length > 0 && (
          <>
            <ul className="max-w-[640px] divide-y-2 divide-garis rounded-[14px] border-2 border-garis">
              {search.members.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                  <Thumb name={m.full_name} url={m.photo_url} />
                  <div className="min-w-0 flex-[1_1_200px]">
                    <p className="font-semibold">{m.full_name}</p>
                    <p className="text-[14px] text-abu">{[m.major, m.nim ? `NIM ${m.nim}` : null].filter(Boolean).join(" · ")}</p>
                  </div>
                  {taken.has(m.id) ? (
                    <span className="text-[14px] font-semibold text-abu">Sudah atlet</span>
                  ) : (
                    <button type="button" onClick={() => setPicked(m)} className="rounded-lg border-2 border-arang px-3 py-1.5 font-semibold transition-colors hover:bg-blush">
                      Pilih
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {search.total > search.members.length && <p className="mt-2 text-[14px] text-abu">Menampilkan {search.members.length} dari {search.total}. Ketik nama lebih lengkap untuk mempersempit.</p>}
          </>
        )}
      </div>
      <button type="button" onClick={onCancel} className="mt-4 rounded-lg px-4 py-2.5 font-semibold text-abu hover:text-arang">
        Batal
      </button>
    </div>
  );
}

function AthleteForm({
  periodId,
  memberId,
  initial,
  onSaved,
  onCancel,
}: {
  periodId: number;
  memberId: number;
  initial?: AdminAthlete;
  onSaved: (a: AdminAthlete) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const [position, setPosition] = useState<Position>(initial?.position ?? "PG");
  const [squad, setSquad] = useState<Squad>(initial?.squad ?? "pembinaan");
  const [jersey, setJersey] = useState(initial?.jersey_number?.toString() ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const number = jersey.trim() === "" ? null : Number(jersey);
    if (number !== null && (!Number.isInteger(number) || number < 0 || number > 99)) return setError("Nomor punggung 0–99, atau kosongkan.");
    const input: AthleteInput = { position, squad, jersey_number: number };
    setBusy(true);
    setError(null);
    try {
      onSaved(await adminAthletes.assign(periodId, memberId, input));
    } catch (err) {
      setError(message(err, "Gagal menyimpan atlet."));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mt-3 space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor={`${id}-posisi`} className="font-semibold">Posisi</label>
          <select id={`${id}-posisi`} value={position} onChange={(e) => setPosition(e.target.value as Position)} className={fieldClass}>
            {POSITIONS.map((p) => (
              <option key={p} value={p}>
                {p}, {POSITION_LABEL[p]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-kelompok`} className="font-semibold">Kelompok</label>
          <select id={`${id}-kelompok`} value={squad} onChange={(e) => setSquad(e.target.value as Squad)} className={fieldClass}>
            {SQUADS.map((s) => (
              <option key={s} value={s}>
                {SQUAD_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-nomor`} className="font-semibold">
            Nomor punggung <span className="font-normal text-abu">(boleh kosong)</span>
          </label>
          <input id={`${id}-nomor`} value={jersey} onChange={(e) => setJersey(e.target.value)} inputMode="numeric" maxLength={2} className={fieldClass} />
        </div>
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
          {busy ? "Menyimpan…" : initial ? "Simpan" : "Tetapkan atlet"}
        </button>
        <button type="button" onClick={onCancel} disabled={busy} className="rounded-lg px-4 py-2.5 font-semibold text-abu hover:text-arang">
          Batal
        </button>
      </div>
    </form>
  );
}
