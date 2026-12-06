"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useId, useState } from "react";
import { NoAccess, useAdmin } from "@/components/admin/admin-shell";
import { ALUMNI_ROLES, ApiError, adminAlumni, canAccess } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { AdminAlumniPage, Alumnus, AlumnusInput } from "@/lib/types";

const fieldClass =
  "mt-1.5 block w-full rounded-lg border-2 border-garis bg-white px-3.5 py-2.5 text-[16px] outline-none transition-colors focus:border-arang";

type Tab = "disetujui" | "menunggu";
type List = { kind: "loading" } | { kind: "ready"; result: AdminAlumniPage } | { kind: "error"; message: string };

function message(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : fallback;
}

function toYear(value: string): number | null {
  const n = Number(value);
  return value.trim() && Number.isInteger(n) ? n : null;
}

/** Ringkasan data pribadi satu alumni untuk panel (bukan untuk situs). */
function details(a: Alumnus) {
  return [a.nim ? `NIM ${a.nim}` : null, a.major, a.graduation_year ? `lulus ${a.graduation_year}` : null, a.domicile, a.occupation].filter(Boolean).join(" · ");
}

function WhatsAppLink({ number }: { number: string }) {
  return (
    <a href={`https://wa.me/${number}`} target="_blank" rel="noopener noreferrer" className="mt-0.5 inline-block text-[14px] font-semibold text-merah underline">
      WhatsApp +{number}
    </a>
  );
}

export function AlumniAdmin() {
  const admin = useAdmin();
  const allowed = canAccess(admin.role, ALUMNI_ROLES);
  // ?tab=menunggu dari kotak "Alumni menunggu dicek" di beranda admin.
  const [tab, setTab] = useState<Tab>(useSearchParams().get("tab") === "menunggu" ? "menunggu" : "disetujui");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<List>({ kind: "loading" });
  const [editing, setEditing] = useState<number | "baru" | null>(null);
  const [busy, setBusy] = useState<number | "unduh" | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(
    () =>
      adminAlumni.list(search, page, tab).then(
        (result) => setList({ kind: "ready", result }),
        (err) => setList({ kind: "error", message: message(err, "Gagal memuat alumni.") }),
      ),
    [search, page, tab],
  );

  useEffect(() => {
    if (allowed) load();
  }, [allowed, load]);

  if (!allowed) return <NoAccess />;

  function done(text: string) {
    setEditing(null);
    setNotice({ ok: true, text });
    load();
  }

  async function run(a: Alumnus, action: () => Promise<unknown>, text: string, fallback: string) {
    setBusy(a.id);
    setNotice(null);
    try {
      await action();
      done(text);
    } catch (err) {
      setNotice({ ok: false, text: message(err, fallback) });
    } finally {
      setBusy(null);
    }
  }

  function remove(a: Alumnus) {
    const note = a.member_id
      ? " Ia berasal dari data anggota, jadi statusnya kembali menjadi demisioner (bila pernah jadi pengurus) atau aktif."
      : "";
    if (!window.confirm(`Hapus ${a.full_name} dari daftar alumni?${note}`)) return;
    run(a, () => adminAlumni.remove(a.id), `${a.full_name} dihapus dari daftar alumni.`, "Gagal menghapus. Coba lagi.");
  }

  function reject(a: Alumnus) {
    if (!window.confirm(`Tolak kiriman ${a.full_name}? Datanya dihapus permanen.`)) return;
    run(a, () => adminAlumni.remove(a.id), `Kiriman ${a.full_name} ditolak dan dihapus.`, "Gagal menolak. Coba lagi.");
  }

  function merge(a: Alumnus, into: Alumnus["matches"][number]) {
    const label = `${into.full_name}${into.cohort_year ? ` (angkatan ${into.cohort_year})` : ""}`;
    if (!window.confirm(`Gabungkan kiriman ini ke ${label}? Isian kiriman yang terisi menggantikan data lama; nama dan NIM lama tetap.`)) return;
    run(a, () => adminAlumni.merge(a.id, into.id), `Kiriman ${a.full_name} digabung ke ${into.full_name}.`, "Gagal menggabungkan. Coba lagi.");
  }

  async function exportExcel() {
    setBusy("unduh");
    setNotice(null);
    try {
      await adminAlumni.exportFile();
    } catch (err) {
      setNotice({ ok: false, text: message(err, "Gagal mengunduh. Coba lagi.") });
    } finally {
      setBusy(null);
    }
  }

  function switchTab(next: Tab) {
    setTab(next);
    setPage(1);
    setEditing(null);
    setList({ kind: "loading" });
    setNotice(null);
  }

  const pending = list.kind === "ready" ? list.result.pending : null;
  const pages = list.kind === "ready" ? Math.max(1, Math.ceil(list.result.total / list.result.per_page)) : 1;

  return (
    <div className="max-w-[960px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-[48px]">Alumni</h1>
          <p className="max-w-[62ch] text-abu">
            Alumni bisa mendaftarkan diri lewat formulir jaringan alumni di situs; kirimannya masuk tab Menunggu. Anggota masuk lewat tombol Jadikan alumni di menu Anggota. Situs menampilkan nama dan angkatan, serta kota dan pekerjaan bila alumni mengizinkan.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy !== null} onClick={exportExcel} className="rounded-lg border-2 border-arang px-4 py-2.5 font-semibold transition-colors hover:bg-blush disabled:opacity-60">
            {busy === "unduh" ? "Menyiapkan…" : "Unduh Excel"}
          </button>
          {editing !== "baru" && tab === "disetujui" && (
            <button type="button" onClick={() => { setEditing("baru"); setNotice(null); }} className="rounded-lg bg-merah px-5 py-2.5 font-semibold text-white transition-colors hover:bg-merah-tua">
              Tambah alumni
            </button>
          )}
        </div>
      </div>

      <div role="group" aria-label="Saring alumni" className="mt-6 flex flex-wrap gap-2">
        {(["disetujui", "menunggu"] as const).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tab === t}
            onClick={() => switchTab(t)}
            className="min-h-11 rounded-full border-2 border-garis px-4 text-[15px] font-semibold transition-colors hover:border-arang aria-pressed:border-arang aria-pressed:bg-arang aria-pressed:text-white"
          >
            {t === "disetujui" ? "Terdaftar" : `Menunggu${pending !== null ? ` (${pending})` : ""}`}
          </button>
        ))}
      </div>

      {editing === "baru" && (
        <div className="mt-6 rounded-[14px] border-2 border-arang p-5">
          <h2 className="display text-[30px]">Alumni baru</h2>
          <AlumnusForm onCancel={() => setEditing(null)} onSaved={(a) => done(`${a.full_name} ditambahkan.`)} />
        </div>
      )}

      {tab === "disetujui" && (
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
      )}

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
            {tab === "menunggu" ? (
              <p className="font-semibold">Tidak ada kiriman yang menunggu.</p>
            ) : (
              <>
                <p className="font-semibold">{search ? `Tidak ada alumni yang cocok dengan "${search}".` : "Belum ada alumni."}</p>
                {!search && <p className="mt-1 text-abu">Pakai tombol Jadikan alumni di menu Anggota, atau tambah alumni lama lewat tombol Tambah alumni.</p>}
              </>
            )}
          </div>
        )}
        {list.kind === "ready" && list.result.total > 0 && (
          <>
            {tab === "disetujui" && <p className="mb-2 text-[15px] text-abu">{list.result.total} alumni</p>}
            <ul className="divide-y-2 divide-garis rounded-[14px] border-2 border-garis">
              {list.result.data.map((a) => (
                <li key={a.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-start gap-x-5 gap-y-3">
                    <div className="min-w-0 flex-[1_1_280px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{a.full_name}</span>
                        <span className="rounded-md bg-garis px-2 py-0.5 text-[13px] font-semibold">{a.cohort_year ? `Angkatan ${a.cohort_year}` : "Angkatan belum diisi"}</span>
                        {a.member_id && <span className="text-[13px] text-abu">dari data anggota</span>}
                        {tab === "disetujui" && a.self_submitted && <span className="text-[13px] text-abu">diisi sendiri</span>}
                        {tab === "menunggu" && <span className="text-[13px] text-abu">dikirim {formatDateTime(a.created_at)}</span>}
                      </div>
                      <p className="mt-0.5 text-[14px] text-abu">{details(a) || "Tanpa data lain"}</p>
                      {(a.domicile || a.occupation) && (
                        <p className="mt-0.5 text-[13px] text-abu">{a.show_details ? "Kota dan pekerjaan tampil di situs" : "Kota dan pekerjaan tidak tampil di situs"}</p>
                      )}
                      {a.whatsapp && <WhatsAppLink number={a.whatsapp} />}
                    </div>
                    {tab === "disetujui" ? (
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
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        <button type="button" disabled={busy !== null} onClick={() => run(a, () => adminAlumni.approve(a.id), `${a.full_name} diterima dan tampil di daftar alumni.`, "Gagal menerima. Coba lagi.")} className="rounded-lg bg-arang px-4 py-1.5 text-[15px] font-semibold text-white transition-colors hover:bg-arang-2 disabled:opacity-60">
                          Terima
                        </button>
                        {editing !== a.id && (
                          <button type="button" onClick={() => { setEditing(a.id); setNotice(null); }} className="rounded-lg border-2 border-arang px-3 py-1.5 text-[15px] font-semibold transition-colors hover:bg-blush">
                            Ubah
                          </button>
                        )}
                        <button type="button" disabled={busy !== null} onClick={() => reject(a)} className="rounded-lg px-3 py-1.5 text-[15px] font-semibold text-abu hover:text-merah disabled:opacity-60">
                          Tolak
                        </button>
                      </div>
                    )}
                  </div>
                  {tab === "menunggu" && a.matches.length > 0 && (
                    <div className="mt-3 rounded-lg bg-[#fff3c4] px-4 py-3">
                      <p className="text-[14px] font-semibold">Nama ini sudah ada di daftar alumni. Orang yang sama?</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {a.matches.map((m) => (
                          <button key={m.id} type="button" disabled={busy !== null} onClick={() => merge(a, m)} className="rounded-lg border-2 border-arang bg-white px-3 py-1.5 text-[14px] font-semibold transition-colors hover:bg-emas disabled:opacity-60">
                            Gabungkan ke {m.full_name}
                            {m.cohort_year ? ` (${m.cohort_year})` : ""}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {editing === a.id && (
                    <div className="mt-4 border-t-2 border-garis pt-4">
                      <AlumnusForm alumnus={a} onCancel={() => setEditing(null)} onSaved={(s) => done(`Data ${s.full_name} tersimpan.`)} />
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
  const [domicile, setDomicile] = useState(alumnus?.domicile ?? "");
  const [occupation, setOccupation] = useState(alumnus?.occupation ?? "");
  const [showDetails, setShowDetails] = useState(alumnus?.show_details ?? false);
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
      domicile: domicile.trim() || null,
      occupation: occupation.trim() || null,
      show_details: showDetails,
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
        <div>
          <label htmlFor={`${id}-kota`} className="font-semibold">
            Kota <span className="font-normal text-abu">(boleh kosong)</span>
          </label>
          <input id={`${id}-kota`} value={domicile} onChange={(e) => setDomicile(e.target.value)} maxLength={60} className={fieldClass} />
        </div>
        <div>
          <label htmlFor={`${id}-kerja`} className="font-semibold">
            Pekerjaan <span className="font-normal text-abu">(boleh kosong)</span>
          </label>
          <input id={`${id}-kerja`} value={occupation} onChange={(e) => setOccupation(e.target.value)} maxLength={80} className={fieldClass} />
        </div>
      </div>
      <label className="flex items-start gap-3">
        <input type="checkbox" checked={showDetails} onChange={(e) => setShowDetails(e.target.checked)} className="mt-1 size-5 accent-merah" />
        <span>Tampilkan kota dan pekerjaan di situs (hanya dengan izin alumni)</span>
      </label>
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
