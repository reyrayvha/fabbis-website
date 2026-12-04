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

  return (
    <div className="max-w-[960px]">
      <h1 className="display text-[48px]">Pengurus{period ? ` ${period.name}` : ""}</h1>
      <p className="max-w-[64ch] text-abu">
        Isi tentang tiap bidang dan siapa pengurusnya di periode aktif. Di situs, jabatan &quot;Anggota&quot; tampil sebagai anggota bidang; jabatan lain sebagai pimpinan. Hanya nama, foto, dan jabatan yang tampil.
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

          <section aria-labelledby="judul-susunan" className="mt-10">
            <h2 id="judul-susunan" className="display text-[34px]">
              Susunan {unit.short_name}
            </h2>
            {!period && (
              <div className="mt-3 max-w-[560px] rounded-[14px] border-2 border-dashed border-garis p-6">
                <p className="font-semibold">Belum ada periode aktif.</p>
                <p className="mt-1 text-abu">
                  Pengurus ditetapkan per periode. Buat dan aktifkan periode di menu <Link href="/admin/periode" className="font-semibold text-merah underline">Periode</Link>.
                </p>
              </div>
            )}
            <ul className="mt-3 space-y-3">
              {unit.positions.map((p) => (
                <PositionCard
                  key={p.id}
                  position={p}
                  periodId={period?.id ?? null}
                  people={data.kind === "ready" ? data.board.data.filter((b) => b.position_id === p.id) : []}
                  onDone={done}
                  onFail={failed}
                />
              ))}
            </ul>
            <AddPosition key={`jabatan-${unit.id}`} unit={unit} onDone={done} />
          </section>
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

function PositionCard({
  position,
  periodId,
  people,
  onDone,
  onFail,
}: {
  position: AdminPosition;
  periodId: number | null;
  people: AdminBoardItem[];
  onDone: (text: string) => Promise<unknown>;
  onFail: (err: unknown, fallback: string) => void;
}) {
  const [mode, setMode] = useState<"lihat" | "tambah" | "ubah">("lihat");
  const [busy, setBusy] = useState<number | "jabatan" | null>(null);

  async function unassign(p: AdminBoardItem) {
    if (periodId === null) return;
    if (!window.confirm(`Lepas ${p.full_name} dari jabatan ${position.name}?`)) return;
    setBusy(p.member_id);
    try {
      await adminOrganization.unassign(periodId, position.id, p.member_id);
      await onDone(`${p.full_name} dilepas dari ${position.name}.`);
    } catch (err) {
      onFail(err, "Gagal melepas. Coba lagi.");
    } finally {
      setBusy(null);
    }
  }

  async function removePosition() {
    if (!window.confirm(`Hapus jabatan ${position.name}?`)) return;
    setBusy("jabatan");
    try {
      await adminOrganization.removePosition(position.id);
      await onDone(`Jabatan ${position.name} dihapus.`);
    } catch (err) {
      onFail(err, "Gagal menghapus jabatan.");
      setBusy(null);
    }
  }

  return (
    <li className="rounded-[14px] border-2 border-garis p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h3 className="text-[18px] font-bold">{position.name}</h3>
        <span className="text-[14px] text-abu">urutan {position.sort_order}</span>
        <div className="ml-auto flex flex-wrap gap-1">
          {periodId !== null && mode !== "tambah" && (
            <button type="button" onClick={() => setMode("tambah")} className="rounded-lg border-2 border-arang px-3 py-1.5 text-[15px] font-semibold transition-colors hover:bg-blush">
              Tambah orang
            </button>
          )}
          {mode !== "ubah" && (
            <button type="button" onClick={() => setMode("ubah")} className="rounded-lg px-3 py-1.5 text-[15px] font-semibold text-merah hover:underline">
              Ubah jabatan
            </button>
          )}
          <button type="button" disabled={busy !== null} onClick={removePosition} className="rounded-lg px-3 py-1.5 text-[15px] font-semibold text-abu hover:text-merah disabled:opacity-60">
            Hapus jabatan
          </button>
        </div>
      </div>

      {periodId !== null &&
        (people.length === 0 ? (
          <p className="mt-2 text-[15px] text-abu">Belum diisi.</p>
        ) : (
          <ul className="mt-3 flex flex-wrap gap-2">
            {people.map((p) => (
              <li key={p.member_id} className="flex items-center gap-3 rounded-full border-2 border-garis py-1 pr-2 pl-1">
                <Thumb name={p.full_name} url={p.photo_url} />
                <span className="font-semibold">{p.full_name}</span>
                <button type="button" disabled={busy !== null} onClick={() => unassign(p)} aria-label={`Lepas ${p.full_name} dari ${position.name}`} className="rounded-full px-2.5 py-1 text-[14px] font-semibold text-abu hover:bg-blush hover:text-merah disabled:opacity-60">
                  {busy === p.member_id ? "…" : "Lepas"}
                </button>
              </li>
            ))}
          </ul>
        ))}

      {mode === "tambah" && periodId !== null && (
        <AddPerson
          position={position}
          taken={new Set(people.map((p) => p.member_id))}
          onCancel={() => setMode("lihat")}
          onPick={async (m) => {
            try {
              await adminOrganization.assign(periodId, position.id, m.id);
              setMode("lihat");
              await onDone(`${m.full_name} sekarang ${position.name}.`);
            } catch (err) {
              onFail(err, "Gagal menempatkan pengurus.");
            }
          }}
        />
      )}
      {mode === "ubah" && (
        <PositionForm
          initial={position}
          submitLabel="Simpan jabatan"
          onCancel={() => setMode("lihat")}
          onSubmit={async (name, sortOrder) => {
            await adminOrganization.updatePosition(position.id, { name, sort_order: sortOrder });
            setMode("lihat");
            await onDone(`Jabatan ${name} tersimpan.`);
          }}
        />
      )}
    </li>
  );
}

type Search = { kind: "idle" } | { kind: "loading" } | { kind: "ready"; members: Member[]; total: number } | { kind: "error"; message: string };

function AddPerson({ position, taken, onPick, onCancel }: { position: AdminPosition; taken: Set<number>; onPick: (m: Member) => Promise<void>; onCancel: () => void }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<Search>({ kind: "idle" });
  const [busy, setBusy] = useState<number | null>(null);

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

  return (
    <div className="mt-4 border-t-2 border-garis pt-4">
      <form role="search" onSubmit={find} className="flex max-w-[560px] items-end gap-2">
        <div className="flex-1">
          <label htmlFor={`${id}-cari`} className="font-semibold">
            Cari anggota aktif untuk {position.name}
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
                    <p className="text-[14px] text-abu">{m.major}</p>
                  </div>
                  {taken.has(m.id) ? (
                    <span className="text-[14px] font-semibold text-abu">Sudah di jabatan ini</span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={async () => {
                        setBusy(m.id);
                        await onPick(m);
                        setBusy(null);
                      }}
                      className="rounded-lg border-2 border-arang px-3 py-1.5 font-semibold transition-colors hover:bg-blush disabled:opacity-60"
                    >
                      {busy === m.id ? "Menyimpan…" : "Pilih"}
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {search.total > search.members.length && <p className="mt-2 text-[14px] text-abu">Menampilkan {search.members.length} dari {search.total}. Ketik nama lebih lengkap untuk mempersempit.</p>}
          </>
        )}
      </div>
      <button type="button" onClick={onCancel} className="mt-3 rounded-lg px-4 py-2 font-semibold text-abu hover:text-arang">
        Batal
      </button>
    </div>
  );
}

function PositionForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: AdminPosition;
  submitLabel: string;
  onSubmit: (name: string, sortOrder: number) => Promise<void>;
  onCancel: () => void;
}) {
  const id = useId();
  const [name, setName] = useState(initial?.name ?? "");
  const [order, setOrder] = useState(String(initial?.sort_order ?? 0));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const sortOrder = Number(order);
    if (!name.trim()) return setError("Nama jabatan wajib diisi.");
    if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 99) return setError("Urutan 0–99. Angka kecil tampil lebih dulu.");
    setBusy(true);
    setError(null);
    try {
      await onSubmit(name.trim(), sortOrder);
    } catch (err) {
      setError(message(err, "Gagal menyimpan jabatan."));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mt-4 space-y-4 border-t-2 border-garis pt-4">
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <div>
          <label htmlFor={`${id}-nama`} className="font-semibold">Nama jabatan</label>
          <input id={`${id}-nama`} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className={fieldClass} />
        </div>
        <div>
          <label htmlFor={`${id}-urutan`} className="font-semibold">
            Urutan <span className="font-normal text-abu">(kecil dulu)</span>
          </label>
          <input id={`${id}-urutan`} value={order} onChange={(e) => setOrder(e.target.value)} inputMode="numeric" maxLength={2} className={fieldClass} />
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
          {busy ? "Menyimpan…" : submitLabel}
        </button>
        <button type="button" onClick={onCancel} disabled={busy} className="rounded-lg px-4 py-2.5 font-semibold text-abu hover:text-arang">
          Batal
        </button>
      </div>
    </form>
  );
}

function AddPosition({ unit, onDone }: { unit: AdminUnit; onDone: (text: string) => Promise<unknown> }) {
  const [open, setOpen] = useState(false);
  const next = unit.positions.reduce((max, p) => Math.max(max, p.sort_order), 0) + 1;

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-4 rounded-lg border-2 border-dashed border-arang/50 px-4 py-2.5 font-semibold transition-colors hover:bg-blush">
        Tambah jabatan di {unit.short_name}
      </button>
    );
  }
  return (
    <div className="mt-4 rounded-[14px] border-2 border-arang p-4">
      <h3 className="text-[18px] font-bold">Jabatan baru di {unit.short_name}</h3>
      <PositionForm
        initial={{ id: 0, unit_id: unit.id, name: "", sort_order: Math.min(next, 99) }}
        submitLabel="Tambah jabatan"
        onCancel={() => setOpen(false)}
        onSubmit={async (name, sortOrder) => {
          await adminOrganization.createPosition(unit.id, name, sortOrder);
          setOpen(false);
          await onDone(`Jabatan ${name} ditambahkan di ${unit.short_name}.`);
        }}
      />
    </div>
  );
}
