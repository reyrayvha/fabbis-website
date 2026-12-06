"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useId, useState } from "react";
import { NoAccess, useAdmin } from "@/components/admin/admin-shell";
import { ApiError, adminMembers, adminOrganization, canAccess } from "@/lib/api";
import type { AdminBoard, AdminBoardItem, AdminPosition, AdminUnit, Member } from "@/lib/types";

const fieldClass =
  "mt-1.5 block w-full rounded-lg border-2 border-garis bg-white px-3.5 py-2.5 text-[16px] outline-none transition-colors focus:border-arang";

type Data = { kind: "loading" } | { kind: "ready"; units: AdminUnit[]; board: AdminBoard } | { kind: "error"; message: string };
type Notice = { ok: boolean; text: string } | null;

function message(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : fallback;
}

export function BoardAdmin() {
  const admin = useAdmin();
  const allowed = canAccess(admin.role);
  const [data, setData] = useState<Data>({ kind: "loading" });
  const [unitId, setUnitId] = useState<number | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  const load = useCallback(
    () =>
      Promise.all([adminOrganization.units(), adminOrganization.board()]).then(
        ([units, board]) => setData({ kind: "ready", units, board }),
        (err) => setData({ kind: "error", message: message(err, "Gagal memuat unit dan pengurus.") }),
      ),
    [],
  );

  useEffect(() => {
    if (allowed) load();
  }, [allowed, load]);

  if (!allowed) return <NoAccess />;

  const done = (text: string) => {
    setNotice({ ok: true, text });
    return load();
  };
  const failed = (err: unknown, fallback: string) => setNotice({ ok: false, text: message(err, fallback) });

  const units = data.kind === "ready" ? data.units : [];
  const unit = units.find((u) => u.id === unitId) ?? units[0];
  const period = data.kind === "ready" ? data.board.period : null;
  const positionIds = new Set(unit?.positions.map((p) => p.id) ?? []);
  const people = data.kind === "ready" ? data.board.data.filter((b) => positionIds.has(b.position_id)) : [];

  return (
    <div className="max-w-[960px]">
      <h1 className="display text-[48px]">Pengurus{period ? ` ${period.name}` : ""}</h1>
      <p className="max-w-[64ch] text-abu">
        Isi tentang tiap bidang dan siapa pengurusnya di periode aktif. Di situs hanya nama, foto, dan jabatan yang tampil.
      </p>

      {data.kind === "loading" && <p className="mt-6 text-abu">Memuat…</p>}
      {data.kind === "error" && (
        <div role="alert" className="mt-6 max-w-[520px] rounded-[14px] border-2 border-merah bg-blush p-5">
          <p className="font-semibold">{data.message}</p>
          <button type="button" onClick={() => { setData({ kind: "loading" }); load(); }} className="mt-3 rounded-lg bg-arang px-4 py-2 font-semibold text-white">
            Coba lagi
          </button>
        </div>
      )}

      {data.kind === "ready" && unit && (
        <>
          <div role="group" aria-label="Pilih unit" className="mt-6 flex flex-wrap gap-2">
            {units.map((u) => (
              <button
                key={u.id}
                type="button"
                aria-pressed={u.id === unit.id}
                onClick={() => { setUnitId(u.id); setNotice(null); }}
                className="min-h-11 rounded-full border-2 border-garis px-4 text-[15px] font-semibold transition-colors hover:border-arang aria-pressed:border-arang aria-pressed:bg-arang aria-pressed:text-white"
              >
                {u.short_name}
              </button>
            ))}
          </div>

          <div aria-live="polite" className="mt-4">
            {notice && <p className={`rounded-lg px-4 py-3 font-semibold ${notice.ok ? "bg-[#eaf6ec] text-[#1d5b2a]" : "bg-blush text-merah"}`}>{notice.text}</p>}
          </div>

          {/* key: isian form diulang dari awal saat unit diganti. */}
          <UnitForm key={`unit-${unit.id}`} unit={unit} onSaved={() => done(`Data ${unit.short_name} tersimpan.`)} />

          {!period ? (
            <div className="mt-10 max-w-[560px] rounded-[14px] border-2 border-dashed border-garis p-6">
              <p className="font-semibold">Belum ada periode aktif.</p>
              <p className="mt-1 text-abu">
                Pengurus ditetapkan per periode. Buat dan aktifkan periode di menu <Link href="/admin/periode" className="font-semibold text-merah underline">Periode</Link>.
              </p>
            </div>
          ) : (
            <>
              <AddPerson key={`tambah-${unit.id}`} unit={unit} periodId={period.id} board={people} onDone={done} />
              <BoardList key={`susunan-${unit.id}`} unit={unit} periodId={period.id} board={people} onDone={done} onFail={failed} />
            </>
          )}
        </>
      )}
    </div>
  );
}

function UnitForm({ unit, onSaved }: { unit: AdminUnit; onSaved: () => void }) {
  const id = useId();
  const [shortName, setShortName] = useState(unit.short_name);
  const [name, setName] = useState(unit.name);
  const [mainDuty, setMainDuty] = useState(unit.main_duty);
  const [description, setDescription] = useState(unit.description);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!shortName.trim()) return setError("Nama pendek wajib diisi.");
    if (!name.trim()) return setError("Kepanjangan wajib diisi.");
    setBusy(true);
    setError(null);
    try {
      await adminOrganization.updateUnit(unit.id, { short_name: shortName.trim(), name: name.trim(), main_duty: mainDuty.trim(), description: description.trim() });
      onSaved();
    } catch (err) {
      setError(message(err, "Gagal menyimpan unit."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mt-6 space-y-4 rounded-[14px] border-2 border-garis p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="display text-[30px]">Tentang bidang</h2>
        <Link href={`/pengurus/${unit.code}`} target="_blank" className="text-[15px] font-semibold text-merah underline">
          Lihat halaman /pengurus/{unit.code}
        </Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
        <div>
          <label htmlFor={`${id}-pendek`} className="font-semibold">Nama pendek</label>
          <input id={`${id}-pendek`} value={shortName} onChange={(e) => setShortName(e.target.value)} maxLength={20} className={fieldClass} />
        </div>
        <div>
          <label htmlFor={`${id}-nama`} className="font-semibold">Kepanjangan</label>
          <input id={`${id}-nama`} value={name} onChange={(e) => setName(e.target.value)} maxLength={100} className={fieldClass} />
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-tugas`} className="font-semibold">
          Tugas utama <span className="font-normal text-abu">(satu baris)</span>
        </label>
        <input id={`${id}-tugas`} value={mainDuty} onChange={(e) => setMainDuty(e.target.value)} maxLength={200} className={fieldClass} />
      </div>
      <div>
        <label htmlFor={`${id}-deskripsi`} className="font-semibold">
          Tentang bidang <span className="font-normal text-abu">(boleh kosong, paling banyak 1.000 karakter; baris kosong memisahkan paragraf)</span>
        </label>
        <textarea id={`${id}-deskripsi`} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} rows={4} className={fieldClass} />
      </div>
      <div aria-live="polite">
        {error && (
          <p role="alert" className="rounded-lg bg-blush px-4 py-3 font-semibold text-merah">
            {error}
          </p>
        )}
      </div>
      <button type="submit" disabled={busy} className="rounded-lg bg-merah px-5 py-2.5 font-semibold text-white transition-colors hover:bg-merah-tua disabled:opacity-60">
        {busy ? "Menyimpan…" : "Simpan"}
      </button>
    </form>
  );
}

function Thumb({ name, url }: { name: string; url: string | null }) {
  if (!url) {
    return (
      <span aria-hidden="true" className="display grid size-11 shrink-0 place-items-center rounded-full bg-blush text-[18px] text-merah">
        {name.charAt(0).toUpperCase()}
      </span>
    );
  }
  return (
    <span className="relative size-11 shrink-0 overflow-hidden rounded-full bg-foto">
      <Image src={url} alt="" fill sizes="44px" className="object-cover" />
    </span>
  );
}

/** Pemegang jabatan tunggal yang sudah terisi, selain `except`. */
function holderOf(position: AdminPosition, board: AdminBoardItem[], except?: number) {
  if (position.max_holders === null) return null;
  const holders = board.filter((b) => b.position_id === position.id && b.member_id !== except);
  return holders.length >= position.max_holders ? holders.map((h) => h.full_name).join(", ") : null;
}

function PositionSelect({
  id,
  positions,
  board,
  member,
  value,
  onChange,
}: {
  id: string;
  positions: AdminPosition[];
  board: AdminBoardItem[];
  member?: number;
  value: number | null;
  onChange: (id: number) => void;
}) {
  return (
    <select id={id} value={value ?? ""} onChange={(e) => onChange(Number(e.target.value))} className={fieldClass}>
      <option value="" disabled>
        Pilih jabatan
      </option>
      {positions.map((p) => {
        const holder = holderOf(p, board, member);
        return (
          <option key={p.id} value={p.id} disabled={holder !== null}>
            {holder ? `${p.name} (sudah diisi ${holder})` : p.name}
          </option>
        );
      })}
    </select>
  );
}

type Search = { kind: "idle" } | { kind: "loading" } | { kind: "ready"; members: Member[]; total: number } | { kind: "error"; message: string };

/** Langkah 1 cari dan pilih anggota, langkah 2 pilih jabatan, lalu Tambahkan. */
function AddPerson({ unit, periodId, board, onDone }: { unit: AdminUnit; periodId: number; board: AdminBoardItem[]; onDone: (text: string) => Promise<unknown> }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<Search>({ kind: "idle" });
  const [picked, setPicked] = useState<Member | null>(null);
  const [positionId, setPositionId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const positionName = (pid: number) => unit.positions.find((p) => p.id === pid)?.name ?? "";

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

  function pick(m: Member) {
    setPicked(m);
    setError(null);
    setPositionId(unit.positions.find((p) => holderOf(p, board) === null)?.id ?? null);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!picked) return;
    if (positionId === null) return setError("Pilih jabatannya dulu.");
    setBusy(true);
    setError(null);
    try {
      await adminOrganization.assign(periodId, positionId, picked.id);
      const text = `${picked.full_name} sekarang ${positionName(positionId)} ${unit.short_name}.`;
      setPicked(null);
      setSearch({ kind: "idle" });
      setQuery("");
      await onDone(text);
    } catch (err) {
      setError(message(err, "Gagal menambahkan. Coba lagi."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby={`${id}-judul`} className="mt-10 rounded-[14px] border-2 border-arang p-5">
      <h2 id={`${id}-judul`} className="display text-[30px]">
        Tambah orang ke {unit.short_name}
      </h2>

      {picked ? (
        <form onSubmit={save} noValidate className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Thumb name={picked.full_name} url={picked.photo_url} />
            <div className="min-w-0">
              <p className="font-semibold">{picked.full_name}</p>
              <p className="text-[14px] text-abu">{picked.major}</p>
            </div>
            <button type="button" onClick={() => setPicked(null)} disabled={busy} className="rounded-lg px-3 py-1.5 font-semibold text-merah hover:underline">
              Ganti orang
            </button>
          </div>
          <div className="max-w-[420px]">
            <label htmlFor={`${id}-jabatan`} className="font-semibold">
              Jabatan
            </label>
            <PositionSelect id={`${id}-jabatan`} positions={unit.positions} board={board} value={positionId} onChange={setPositionId} />
          </div>
          <div aria-live="polite">
            {error && (
              <p role="alert" className="rounded-lg bg-blush px-4 py-3 font-semibold text-merah">
                {error}
              </p>
            )}
          </div>
          <button type="submit" disabled={busy} className="rounded-lg bg-merah px-5 py-2.5 font-semibold text-white transition-colors hover:bg-merah-tua disabled:opacity-60">
            {busy ? "Menyimpan…" : "Tambahkan"}
          </button>
        </form>
      ) : (
        <>
          <form role="search" onSubmit={find} className="mt-4 flex max-w-[560px] items-end gap-2">
            <div className="flex-1">
              <label htmlFor={`${id}-cari`} className="font-semibold">
                Cari anggota aktif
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
                  {search.members.map((m) => {
                    const current = board.find((b) => b.member_id === m.id);
                    return (
                      <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                        <Thumb name={m.full_name} url={m.photo_url} />
                        <div className="min-w-0 flex-[1_1_200px]">
                          <p className="font-semibold">{m.full_name}</p>
                          <p className="text-[14px] text-abu">{m.major}</p>
                        </div>
                        {current ? (
                          <span className="text-[14px] font-semibold text-abu">Sudah {positionName(current.position_id)}</span>
                        ) : (
                          <button type="button" onClick={() => pick(m)} className="rounded-lg border-2 border-arang px-3 py-1.5 font-semibold transition-colors hover:bg-blush">
                            Pilih
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {search.total > search.members.length && <p className="mt-2 text-[14px] text-abu">Menampilkan {search.members.length} dari {search.total}. Ketik nama lebih lengkap untuk mempersempit.</p>}
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function BoardList({
  unit,
  periodId,
  board,
  onDone,
  onFail,
}: {
  unit: AdminUnit;
  periodId: number;
  board: AdminBoardItem[];
  onDone: (text: string) => Promise<unknown>;
  onFail: (err: unknown, fallback: string) => void;
}) {
  return (
    <section aria-labelledby="judul-susunan" className="mt-10">
      <h2 id="judul-susunan" className="display text-[34px]">
        Susunan {unit.short_name}
      </h2>
      <div className="mt-3 space-y-5">
        {unit.positions.map((p) => {
          const people = board.filter((b) => b.position_id === p.id);
          return (
            <div key={p.id}>
              <h3 className="text-[15px] font-bold tracking-wide text-abu uppercase">{p.name}</h3>
              {people.length === 0 ? (
                <p className="mt-1.5 text-[15px] text-abu">Belum diisi.</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {people.map((person) => (
                    <PersonRow key={person.member_id} unit={unit} position={p} person={person} periodId={periodId} board={board} onDone={onDone} onFail={onFail} />
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function PersonRow({
  unit,
  position,
  person,
  periodId,
  board,
  onDone,
  onFail,
}: {
  unit: AdminUnit;
  position: AdminPosition;
  person: AdminBoardItem;
  periodId: number;
  board: AdminBoardItem[];
  onDone: (text: string) => Promise<unknown>;
  onFail: (err: unknown, fallback: string) => void;
}) {
  const id = useId();
  const [editing, setEditing] = useState(false);
  const [next, setNext] = useState<number | null>(position.id);
  const [busy, setBusy] = useState(false);

  async function unassign() {
    if (!window.confirm(`Lepas ${person.full_name} dari ${position.name} ${unit.short_name}?`)) return;
    setBusy(true);
    try {
      await adminOrganization.unassign(periodId, position.id, person.member_id);
      await onDone(`${person.full_name} dilepas dari ${position.name}.`);
    } catch (err) {
      onFail(err, "Gagal melepas. Coba lagi.");
      setBusy(false);
    }
  }

  async function change(e: React.FormEvent) {
    e.preventDefault();
    if (next === null || next === position.id) return setEditing(false);
    setBusy(true);
    try {
      await adminOrganization.changePosition(periodId, position.id, person.member_id, next);
      const name = unit.positions.find((p) => p.id === next)?.name ?? "";
      await onDone(`${person.full_name} sekarang ${name}.`);
    } catch (err) {
      onFail(err, "Gagal mengubah jabatan. Coba lagi.");
      setBusy(false);
    }
  }

  return (
    <li className="rounded-[14px] border-2 border-garis px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Thumb name={person.full_name} url={person.photo_url} />
        <div className="min-w-0 flex-[1_1_180px]">
          <p className="font-semibold">{person.full_name}</p>
          <p className="text-[14px] text-abu">{person.major}</p>
        </div>
        {!editing && (
          <div className="flex flex-wrap gap-1">
            <Link
              href={`/admin/anggota?ubah=${person.member_id}&cari=${encodeURIComponent(person.full_name)}&dari=pengurus`}
              aria-label={`Ubah data dan foto ${person.full_name}`}
              className="rounded-lg px-3 py-1.5 text-[15px] font-semibold text-arang hover:underline"
            >
              Ubah data/foto
            </Link>
            <button type="button" disabled={busy} onClick={() => setEditing(true)} className="rounded-lg px-3 py-1.5 text-[15px] font-semibold text-merah hover:underline disabled:opacity-60">
              Ubah jabatan
            </button>
            <button type="button" disabled={busy} onClick={unassign} aria-label={`Lepas ${person.full_name} dari ${position.name}`} className="rounded-lg px-3 py-1.5 text-[15px] font-semibold text-abu hover:bg-blush hover:text-merah disabled:opacity-60">
              {busy ? "…" : "Lepas"}
            </button>
          </div>
        )}
      </div>
      {editing && (
        <form onSubmit={change} className="mt-3 flex flex-wrap items-end gap-2 border-t-2 border-garis pt-3">
          <div className="min-w-[220px] flex-1 sm:max-w-[380px]">
            <label htmlFor={`${id}-jabatan`} className="font-semibold">
              Jabatan {person.full_name}
            </label>
            <PositionSelect id={`${id}-jabatan`} positions={unit.positions} board={board} member={person.member_id} value={next} onChange={setNext} />
          </div>
          <button type="submit" disabled={busy} className="rounded-lg bg-merah px-4 py-2.5 font-semibold text-white transition-colors hover:bg-merah-tua disabled:opacity-60">
            {busy ? "Menyimpan…" : "Simpan"}
          </button>
          <button type="button" disabled={busy} onClick={() => { setEditing(false); setNext(position.id); }} className="rounded-lg px-4 py-2.5 font-semibold text-abu hover:text-arang">
            Batal
          </button>
        </form>
      )}
    </li>
  );
}
