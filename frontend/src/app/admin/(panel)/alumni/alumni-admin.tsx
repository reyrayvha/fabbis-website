"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { NoAccess, useAdmin } from "@/components/admin/admin-shell";
import { ALUMNI_ROLES, ApiError, adminAlumni, canAccess } from "@/lib/api";
import type { Alumnus, AlumnusInput, Paged } from "@/lib/types";

const fieldClass =
  "mt-1.5 block w-full rounded-lg border-2 border-garis bg-white px-3.5 py-2.5 text-[16px] outline-none transition-colors focus:border-arang";

type List = { kind: "loading" } | { kind: "ready"; result: Paged<Alumnus> } | { kind: "error"; message: string };

function message(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : fallback;
}

function toYear(value: string): number | null {
  const n = Number(value);
  return value.trim() && Number.isInteger(n) ? n : null;
}

export function AlumniAdmin() {
  const admin = useAdmin();
  const allowed = canAccess(admin.role, ALUMNI_ROLES);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<List>({ kind: "loading" });
  const [editing, setEditing] = useState<number | "baru" | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(
    () =>
      adminAlumni.list(search, page).then(
        (result) => setList({ kind: "ready", result }),
        (err) => setList({ kind: "error", message: message(err, "Gagal memuat alumni.") }),
      ),
    [search, page],
  );

  useEffect(() => {
    if (allowed) load();
  }, [allowed, load]);

  if (!allowed) return <NoAccess />;

  function saved(text: string) {
    setEditing(null);
    setNotice({ ok: true, text });
    load();
  }

  async function remove(a: Alumnus) {
    const note = a.member_id
      ? " Ia berasal dari data anggota, jadi statusnya kembali menjadi demisioner (bila pernah jadi pengurus) atau aktif."
      : "";
    if (!window.confirm(`Hapus ${a.full_name} dari daftar alumni?${note}`)) return;
    setBusy(a.id);
    setNotice(null);
    try {
      await adminAlumni.remove(a.id);
      saved(`${a.full_name} dihapus dari daftar alumni.`);
    } catch (err) {
      setNotice({ ok: false, text: message(err, "Gagal menghapus. Coba lagi.") });
    } finally {
      setBusy(null);
    }
  }

  const pages = list.kind === "ready" ? Math.max(1, Math.ceil(list.result.total / list.result.per_page)) : 1;

  return (
    <div className="max-w-[960px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-[48px]">Alumni</h1>
          <p className="max-w-[62ch] text-abu">
            Anggota masuk ke sini lewat tombol Jadikan alumni di menu Anggota. Alumni lama yang tidak pernah tercatat sebagai anggota ditambah langsung di sini. Situs hanya menampilkan nama dan angkatan.
          </p>
        </div>
        {editing !== "baru" && (
          <button type="button" onClick={() => { setEditing("baru"); setNotice(null); }} className="rounded-lg bg-merah px-5 py-3 font-semibold text-white transition-colors hover:bg-merah-tua">
            Tambah alumni
          </button>
        )}
      </div>

      {editing === "baru" && (
        <div className="mt-6 rounded-[14px] border-2 border-arang p-5">
          <h2 className="display text-[30px]">Alumni baru</h2>
          <AlumnusForm onCancel={() => setEditing(null)} onSaved={(a) => saved(`${a.full_name} ditambahkan.`)} />
        </div>
      )}

      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setList({ kind: "loading" });
          setNotice(null);
          setSearch(query);
        }}
        className="mt-6 flex max-w-[520px] items-end gap-2"
      >
        <div className="flex-1">
          <label htmlFor="cari-alumni" className="block text-[15px] font-semibold">
            Cari nama atau NIM
          </label>
          <input id="cari-alumni" type="search" value={query} onChange={(e) => setQuery(e.target.value)} className="mt-1 block w-full rounded-lg border-2 border-garis bg-white px-3 py-2.5 outline-none focus:border-arang" />
        </div>
        <button type="submit" className="rounded-lg bg-arang px-4 py-2.5 font-semibold text-white">
          Cari
        </button>
      </form>

      <div aria-live="polite" className="mt-4">
        {notice && <p className={`rounded-lg px-4 py-3 font-semibold ${notice.ok ? "bg-[#eaf6ec] text-[#1d5b2a]" : "bg-blush text-merah"}`}>{notice.text}</p>}
      </div>

      <div className="mt-4">
        {list.kind === "loading" && <p className="text-abu">Memuat alumni…</p>}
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
            <p className="font-semibold">{search ? `Tidak ada alumni yang cocok dengan "${search}".` : "Belum ada alumni."}</p>
            {!search && <p className="mt-1 text-abu">Pakai tombol Jadikan alumni di menu Anggota, atau tambah alumni lama lewat tombol Tambah alumni.</p>}
          </div>
        )}
        {list.kind === "ready" && list.result.total > 0 && (
          <>
            <p className="mb-2 text-[15px] text-abu">{list.result.total} alumni</p>
            <ul className="divide-y-2 divide-garis rounded-[14px] border-2 border-garis">
              {list.result.data.map((a) => (
                <li key={a.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-start gap-x-5 gap-y-3">
                    <div className="min-w-0 flex-[1_1_280px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{a.full_name}</span>
                        <span className="rounded-md bg-garis px-2 py-0.5 text-[13px] font-semibold">{a.cohort_year ? `Angkatan ${a.cohort_year}` : "Angkatan belum diisi"}</span>
                        {a.member_id && <span className="text-[13px] text-abu">dari data anggota</span>}
                      </div>
                      <p className="mt-0.5 text-[14px] text-abu">
                        {[a.nim ? `NIM ${a.nim}` : "Tanpa NIM", a.major, a.graduation_year ? `lulus ${a.graduation_year}` : null].filter(Boolean).join(" · ")}
                      </p>
                      {a.whatsapp && (
                        <a href={`https://wa.me/${a.whatsapp}`} target="_blank" rel="noopener noreferrer" className="mt-0.5 inline-block text-[14px] font-semibold text-merah underline">
                          WhatsApp +{a.whatsapp}
                        </a>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {editing !== a.id && (
                        <button type="button" onClick={() => { setEditing(a.id); setNotice(null); }} className="rounded-lg border-2 border-arang px-3 py-1.5 text-[15px] font-semibold transition-colors hover:bg-blush">
                          Ubah
                        </button>
                      )}
                      <button type="button" disabled={busy !== null} onClick={() => remove(a)} className="rounded-lg px-3 py-1.5 text-[15px] font-semibold text-abu hover:text-merah disabled:opacity-60">
                        {busy === a.id ? "Menghapus…" : "Hapus"}
                      </button>
                    </div>
                  </div>
                  {editing === a.id && (
                    <div className="mt-4 border-t-2 border-garis pt-4">
                      <AlumnusForm alumnus={a} onCancel={() => setEditing(null)} onSaved={(s) => saved(`Data ${s.full_name} tersimpan.`)} />
                    </div>
                  )}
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
    </div>
  );
}

function AlumnusForm({ alumnus, onSaved, onCancel }: { alumnus?: Alumnus; onSaved: (a: Alumnus) => void; onCancel: () => void }) {
  const id = useId();
  const [fullName, setFullName] = useState(alumnus?.full_name ?? "");
  const [cohort, setCohort] = useState(alumnus?.cohort_year?.toString() ?? "");
  const [major, setMajor] = useState(alumnus?.major ?? "");
  const [graduation, setGraduation] = useState(alumnus?.graduation_year?.toString() ?? "");
  const [nim, setNim] = useState(alumnus?.nim ?? "");
  const [whatsapp, setWhatsapp] = useState(alumnus?.whatsapp ? `+${alumnus.whatsapp}` : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (fullName.trim().length < 2) return setError("Nama lengkap minimal 2 karakter.");
    if (major.trim() && major.trim().length < 2) return setError("Jurusan minimal 2 karakter, atau kosongkan.");
    if (cohort.trim() && toYear(cohort) === null) return setError("Angkatan harus berupa tahun, misalnya 2015.");
    if (graduation.trim() && toYear(graduation) === null) return setError("Tahun lulus harus berupa tahun, misalnya 2019.");
    const input: AlumnusInput = {
      full_name: fullName.trim(),
      cohort_year: toYear(cohort),
      major: major.trim() || null,
      graduation_year: toYear(graduation),
      nim: nim.trim() || null,
      whatsapp: whatsapp.trim() || null,
    };
    setBusy(true);
    setError(null);
    try {
      onSaved(alumnus ? await adminAlumni.update(alumnus.id, input) : await adminAlumni.create(input));
    } catch (err) {
      setError(message(err, "Gagal menyimpan alumni."));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mt-3 space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-nama`} className="font-semibold">Nama lengkap</label>
          <input id={`${id}-nama`} value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={100} autoComplete="off" className={fieldClass} />
        </div>
        <div>
          <label htmlFor={`${id}-angkatan`} className="font-semibold">
            Angkatan <span className="font-normal text-abu">(tampil di situs)</span>
          </label>
          <input id={`${id}-angkatan`} value={cohort} onChange={(e) => setCohort(e.target.value)} inputMode="numeric" maxLength={4} placeholder="2015" className={fieldClass} />
        </div>
        <div>
          <label htmlFor={`${id}-jurusan`} className="font-semibold">
            Jurusan <span className="font-normal text-abu">(boleh kosong)</span>
          </label>
          <input id={`${id}-jurusan`} value={major} onChange={(e) => setMajor(e.target.value)} maxLength={100} className={fieldClass} />
        </div>
        <div>
          <label htmlFor={`${id}-lulus`} className="font-semibold">
            Tahun lulus <span className="font-normal text-abu">(boleh kosong)</span>
          </label>
          <input id={`${id}-lulus`} value={graduation} onChange={(e) => setGraduation(e.target.value)} inputMode="numeric" maxLength={4} placeholder="2019" className={fieldClass} />
        </div>
        <div>
          <label htmlFor={`${id}-nim`} className="font-semibold">
            NIM <span className="font-normal text-abu">(boleh kosong)</span>
          </label>
          <input id={`${id}-nim`} value={nim} onChange={(e) => setNim(e.target.value)} inputMode="numeric" maxLength={20} autoComplete="off" className={fieldClass} />
        </div>
        <div>
          <label htmlFor={`${id}-wa`} className="font-semibold">
            WhatsApp <span className="font-normal text-abu">(boleh kosong)</span>
          </label>
          <input id={`${id}-wa`} type="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} maxLength={20} autoComplete="off" className={fieldClass} />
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
          {busy ? "Menyimpan…" : alumnus ? "Simpan" : "Tambah alumni"}
        </button>
        <button type="button" onClick={onCancel} disabled={busy} className="rounded-lg px-4 py-2.5 font-semibold text-abu hover:text-arang">
          Batal
        </button>
      </div>
    </form>
  );
}
