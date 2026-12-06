"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useId, useState } from "react";
import { NoAccess, useAdmin } from "@/components/admin/admin-shell";
import { PhotoField, type PickedPhoto } from "@/components/admin/photo-field";
import { BirthdayField } from "@/components/birthday-field";
import { checkBirthday } from "@/lib/birthday";
import { ATHLETE_ROLES, ApiError, MEMBER_READ_ROLES, MEMBER_WRITE_ROLES, adminAthletes, adminMembers, canAccess } from "@/lib/api";
import { MEMBER_STATUS_LABEL, POSITION_LABEL, type AdminAthlete, type Member, type MemberInput, type MemberStatus, type Paged, type Position } from "@/lib/types";

const fieldClass =
  "mt-1.5 block w-full rounded-lg border-2 border-garis bg-white px-3.5 py-2.5 text-[16px] outline-none transition-colors focus:border-arang";

const TABS: (MemberStatus | null)[] = [null, "aktif", "demisioner", "alumni"];
const POSITIONS: Position[] = ["PG", "SG", "SF", "PF", "C"];

/** Posisi dan nomor punggung periode aktif (tabel athletes), per id anggota. Null: role tidak boleh mengubah atau belum ada periode aktif. */
type Basket = { periodId: number; periodName: string; byMember: Map<number, AdminAthlete> } | null;

type List = { kind: "loading" } | { kind: "ready"; result: Paged<Member> } | { kind: "error"; message: string };

function message(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : fallback;
}

/** Dibuka dari panel Pengurus: daftar langsung disaring nama itu dan formulir orangnya terbuka. */
export type MemberLink = { id: number | null; name: string; back: boolean };

const NO_LINK: MemberLink = { id: null, name: "", back: false };

export function MemberAdmin({ link = NO_LINK }: { link?: MemberLink }) {
  const admin = useAdmin();
  const allowed = canAccess(admin.role, MEMBER_READ_ROLES);
  const canWrite = canAccess(admin.role, MEMBER_WRITE_ROLES);
  const canBasket = canAccess(admin.role, ATHLETE_ROLES);
  const [basket, setBasket] = useState<Basket>(null);
  const [status, setStatus] = useState<MemberStatus | null>(null);
  const [query, setQuery] = useState(link.name);
  const [search, setSearch] = useState(link.name);
  const [page, setPage] = useState(1);
  const [list, setList] = useState<List>({ kind: "loading" });
  const [editing, setEditing] = useState<number | "baru" | null>(link.id);
  const [graduating, setGraduating] = useState<number | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const loadBasket = useCallback(
    () =>
      adminAthletes.list(null).then(
        (l) => setBasket(l.period ? { periodId: l.period.id, periodName: l.period.name, byMember: new Map(l.data.map((a) => [a.member_id, a])) } : null),
        () => setBasket(null),
      ),
    [],
  );

  const load = useCallback(
    () =>
      adminMembers.list(search, status, page).then(
        (result) => setList({ kind: "ready", result }),
        (err) => setList({ kind: "error", message: message(err, "Gagal memuat anggota.") }),
      ),
    [search, status, page],
  );

  useEffect(() => {
    if (allowed) load();
  }, [allowed, load]);

  useEffect(() => {
    if (canBasket) loadBasket();
  }, [canBasket, loadBasket]);

  // Dari tautan Pengurus, isian foto digulir ke tengah layar setelah daftar dimuat.
  const ready = list.kind === "ready";
  useEffect(() => {
    if (ready && link.id !== null) (document.querySelector(`#anggota-${link.id} [data-foto]`) ?? document.getElementById(`anggota-${link.id}`))?.scrollIntoView({ block: "center" });
  }, [ready, link.id]);

  if (!allowed) return <NoAccess />;

  function reset() {
    setPage(1);
    setList({ kind: "loading" });
    setNotice(null);
  }

  function saved(text: string) {
    setEditing(null);
    setGraduating(null);
    setNotice({ ok: true, text });
    load();
    if (canBasket) loadBasket();
  }

  async function remove(m: Member) {
    if (!window.confirm(`Hapus ${m.full_name} dari daftar anggota? Kartunya juga hilang dari situs. Riwayat pendaftarannya tetap tersimpan.`)) return;
    setBusy(m.id);
    setNotice(null);
    try {
      await adminMembers.remove(m.id);
      saved(`${m.full_name} dihapus dari daftar anggota.`);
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
          <h1 className="display text-[48px]">Anggota</h1>
          <p className="max-w-[62ch] text-abu">
            Anggota masuk dari menu Pendaftaran (Jadikan anggota) atau ditambah langsung di sini. Urutan status: aktif, demisioner (mantan pengurus yang baru selesai menjabat), lalu alumni lewat tombol Jadikan alumni. Alumni lama yang tidak pernah tercatat ditambah di menu Alumni. NIM dan WhatsApp tidak pernah tampil di situs.
          </p>
        </div>
        {canWrite && editing !== "baru" && (
          <button type="button" onClick={() => { setEditing("baru"); setNotice(null); }} className="rounded-lg bg-merah px-5 py-3 font-semibold text-white transition-colors hover:bg-merah-tua">
            Tambah anggota
          </button>
        )}
      </div>

      {editing === "baru" && (
        <div className="mt-6 rounded-[14px] border-2 border-arang p-5">
          <h2 className="display text-[30px]">Anggota baru</h2>
          <MemberForm key={basket?.periodId ?? 0} basket={basket} onCancel={() => setEditing(null)} onSaved={(m) => saved(`${m.full_name} ditambahkan.`)} />
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-end gap-4">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            reset();
            setSearch(query);
          }}
          className="flex flex-[1_1_320px] items-end gap-2"
        >
          <div className="flex-1">
            <label htmlFor="cari-anggota" className="block text-[15px] font-semibold">
              Cari nama atau NIM
            </label>
            <input id="cari-anggota" type="search" value={query} onChange={(e) => setQuery(e.target.value)} className="mt-1 block w-full rounded-lg border-2 border-garis bg-white px-3 py-2.5 outline-none focus:border-arang" />
          </div>
          <button type="submit" className="rounded-lg bg-arang px-4 py-2.5 font-semibold text-white">
            Cari
          </button>
        </form>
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
              {t ? MEMBER_STATUS_LABEL[t] : "Semua"}
            </button>
          ))}
        </div>
      </div>

      <div aria-live="polite" className="mt-4">
        {notice && (
          <p className={`rounded-lg px-4 py-3 font-semibold ${notice.ok ? "bg-[#eaf6ec] text-[#1d5b2a]" : "bg-blush text-merah"}`}>{notice.text}
            {notice.ok && link.back && (
              <>
                {" "}
                <Link href="/admin/pengurus" className="underline">
                  Kembali ke Pengurus
                </Link>
              </>
            )}
          </p>
        )}
      </div>

      <div className="mt-4">
        {list.kind === "loading" && <p className="text-abu">Memuat anggota…</p>}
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
              {search ? `Tidak ada anggota yang cocok dengan "${search}".` : status ? `Belum ada anggota berstatus ${MEMBER_STATUS_LABEL[status]}.` : "Belum ada anggota."}
            </p>
            {!search && !status && <p className="mt-1 text-abu">Jadikan pendaftar sebagai anggota di menu Pendaftaran, atau tambah langsung lewat tombol Tambah anggota.</p>}
          </div>
        )}
        {list.kind === "ready" && list.result.total > 0 && (
          <>
            <p className="mb-2 text-[15px] text-abu">{list.result.total} anggota</p>
            <ul className="divide-y-2 divide-garis rounded-[14px] border-2 border-garis">
              {list.result.data.map((m) => (
                <li key={m.id} id={`anggota-${m.id}`} className="px-5 py-4">
                  <div className="flex flex-wrap items-start gap-x-5 gap-y-3">
                    <Thumb member={m} />
                    <div className="min-w-0 flex-[1_1_280px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{m.full_name}</span>
                        {m.status === "alumni" && <span className="rounded-md bg-garis px-2 py-0.5 text-[13px] font-semibold">Alumni{m.graduation_year ? ` ${m.graduation_year}` : ""}</span>}
                        {m.status === "demisioner" && <span className="rounded-md bg-emas px-2 py-0.5 text-[13px] font-semibold text-arang">Demisioner</span>}
                        {basket?.byMember.get(m.id) && <BasketBadge athlete={basket.byMember.get(m.id)!} />}
                      </div>
                      <p className="mt-0.5 text-[14px] text-abu">
                        {[m.nim ? `NIM ${m.nim}` : "Tanpa NIM", m.major, m.cohort_year ? `angkatan ${m.cohort_year}` : null].filter(Boolean).join(" · ")}
                      </p>
                      {m.whatsapp && (
                        <a href={`https://wa.me/${m.whatsapp}`} target="_blank" rel="noopener noreferrer" className="mt-0.5 inline-block text-[14px] font-semibold text-merah underline">
                          WhatsApp +{m.whatsapp}
                        </a>
                      )}
                    </div>
                    {!canWrite && basket && m.status === "aktif" && editing !== m.id && (
                      <button type="button" onClick={() => { setEditing(m.id); setNotice(null); }} className="rounded-lg border-2 border-arang px-3 py-1.5 text-[15px] font-semibold transition-colors hover:bg-blush">
                        Ubah posisi
                      </button>
                    )}
                    {canWrite && (
                      <div className="flex flex-wrap gap-1">
                        {editing !== m.id && (
                          <button type="button" onClick={() => { setEditing(m.id); setGraduating(null); setNotice(null); }} className="rounded-lg border-2 border-arang px-3 py-1.5 text-[15px] font-semibold transition-colors hover:bg-blush">
                            Ubah
                          </button>
                        )}
                        {m.status !== "alumni" && graduating !== m.id && (
                          <button type="button" onClick={() => { setGraduating(m.id); setEditing(null); setNotice(null); }} className="rounded-lg border-2 border-garis px-3 py-1.5 text-[15px] font-semibold transition-colors hover:border-arang">
                            Jadikan alumni
                          </button>
                        )}
                        <button type="button" disabled={busy !== null} onClick={() => remove(m)} className="rounded-lg px-3 py-1.5 text-[15px] font-semibold text-abu hover:text-merah disabled:opacity-60">
                          {busy === m.id ? "Menghapus…" : "Hapus"}
                        </button>
                      </div>
                    )}
                  </div>
                  {graduating === m.id && (
                    <div className="mt-4 border-t-2 border-garis pt-4">
                      <ToAlumniForm member={m} onCancel={() => setGraduating(null)} onSaved={() => saved(`${m.full_name} sekarang tercatat sebagai alumni dan tampil di halaman Alumni.`)} />
                    </div>
                  )}
                  {editing === m.id && (
                    <div className="mt-4 border-t-2 border-garis pt-4">
                      <MemberForm key={basket?.periodId ?? 0} member={m} canEditMember={canWrite} basket={m.status === "aktif" ? basket : null} onCancel={() => setEditing(null)} onSaved={(saved_) => saved(`Data ${saved_.full_name} tersimpan.`)} />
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

function Thumb({ member }: { member: Member }) {
  if (!member.photo_url) {
    return (
      <span aria-hidden="true" className="display grid size-14 shrink-0 place-items-center rounded-full bg-blush text-[22px] text-merah">
        {member.full_name.charAt(0).toUpperCase()}
      </span>
    );
  }
  return (
    <span className="relative size-14 shrink-0 overflow-hidden rounded-full bg-foto">
      <Image src={member.photo_url} alt="" fill sizes="56px" className="object-cover" />
    </span>
  );
}

function BasketBadge({ athlete }: { athlete: AdminAthlete }) {
  return (
    <span className="rounded-md bg-arang px-2 py-0.5 text-[13px] font-semibold text-white">
      {athlete.position}
      {athlete.jersey_number !== null && ` · #${athlete.jersey_number}`}
    </span>
  );
}

function toYear(value: string): number | null {
  const n = Number(value);
  return value.trim() && Number.isInteger(n) ? n : null;
}

function MemberForm({
  member,
  canEditMember = true,
  basket,
  onSaved,
  onCancel,
}: {
  member?: Member;
  /** False untuk Manajerial: hanya bagian Main basket yang bisa diubah. */
  canEditMember?: boolean;
  basket: Basket;
  onSaved: (m: Member) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const current = member ? basket?.byMember.get(member.id) : undefined;
  const [position, setPosition] = useState<Position | "">(current?.position ?? "");
  const [jersey, setJersey] = useState(current?.jersey_number?.toString() ?? "");
  const [fullName, setFullName] = useState(member?.full_name ?? "");
  const [nim, setNim] = useState(member?.nim ?? "");
  const [major, setMajor] = useState(member?.major ?? "");
  const [cohort, setCohort] = useState(member?.cohort_year?.toString() ?? "");
  const [whatsapp, setWhatsapp] = useState(member?.whatsapp ? `+${member.whatsapp}` : "");
  const [status, setStatus] = useState<MemberStatus>(member?.status ?? "aktif");
  const [graduation, setGraduation] = useState(member?.graduation_year?.toString() ?? "");
  const [instagram, setInstagram] = useState(member?.instagram ?? "");
  const [tiktok, setTiktok] = useState(member?.tiktok ?? "");
  const [birthDay, setBirthDay] = useState<number | null>(member?.birth_day ?? null);
  const [birthMonth, setBirthMonth] = useState<number | null>(member?.birth_month ?? null);
  const [photo, setPhoto] = useState<PickedPhoto>(member?.photo_id && member.photo_url ? { id: member.photo_id, url: member.photo_url } : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const number = jersey.trim() === "" ? null : Number(jersey);
    if (basket) {
      if (number !== null && (!Number.isInteger(number) || number < 0 || number > 99)) return setError("Nomor punggung 0–99, atau kosongkan.");
      if (number !== null && !position) return setError("Pilih posisi dulu untuk mengisi nomor punggung.");
    }
    if (fullName.trim().length < 2) return setError("Nama lengkap minimal 2 karakter.");
    if (major.trim().length < 2) return setError("Jurusan minimal 2 karakter.");
    if (cohort.trim() && toYear(cohort) === null) return setError("Angkatan harus berupa tahun, misalnya 2024.");
    if (graduation.trim() && toYear(graduation) === null) return setError("Tahun lulus harus berupa tahun, misalnya 2020.");
    const birthdayError = checkBirthday(birthDay, birthMonth);
    if (birthdayError) return setError(`Ulang tahun: ${birthdayError}`);
    const input: MemberInput = {
      nim: nim.trim() || null,
      full_name: fullName.trim(),
      major: major.trim(),
      cohort_year: toYear(cohort),
      whatsapp: whatsapp.trim() || null,
      photo_id: photo?.id ?? null,
      status,
      graduation_year: status === "alumni" ? toYear(graduation) : null,
      instagram: instagram.trim() || null,
      tiktok: tiktok.trim() || null,
      birth_day: birthDay,
      birth_month: birthMonth,
    };
    setBusy(true);
    setError(null);
    let result: Member;
    try {
      result = !canEditMember && member ? member : member ? await adminMembers.update(member.id, input) : await adminMembers.create(input);
    } catch (err) {
      setError(message(err, "Gagal menyimpan anggota."));
      setBusy(false);
      return;
    }
    try {
      if (basket) {
        const changed = position !== (current?.position ?? "") || number !== (current?.jersey_number ?? null);
        if (position && changed) {
          await adminAthletes.assign(basket.periodId, result.id, { position, jersey_number: number });
        } else if (!position && current) {
          await adminAthletes.remove(basket.periodId, result.id);
        }
      }
    } catch (err) {
      setError(`Data ${canEditMember ? "anggota tersimpan" : "belum berubah"}, tapi posisi gagal disimpan: ${message(err, "coba lagi.")}`);
      setBusy(false);
      return;
    }
    onSaved(result);
  }

  const basketFields = basket && (
    <fieldset className="rounded-[12px] border-2 border-garis p-4">
      <legend className="px-1 font-semibold">Main basket {basket.periodName}</legend>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-posisi`} className="font-semibold">Posisi</label>
          <select id={`${id}-posisi`} value={position} onChange={(e) => setPosition(e.target.value as Position | "")} className={fieldClass}>
            <option value="">Tidak main</option>
            {POSITIONS.map((p) => (
              <option key={p} value={p}>
                {p}, {POSITION_LABEL[p]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-nomor`} className="font-semibold">
            Nomor punggung <span className="font-normal text-abu">(boleh kosong)</span>
          </label>
          <input id={`${id}-nomor`} value={jersey} onChange={(e) => setJersey(e.target.value)} inputMode="numeric" maxLength={2} placeholder="7" className={fieldClass} />
        </div>
      </div>
      <p className="mt-2 text-[14px] text-abu">Tampil di kartu situs: posisi dan #nomor.</p>
    </fieldset>
  );

  if (!canEditMember) {
    return (
      <form onSubmit={submit} noValidate className="mt-3 space-y-5">
        {basketFields}
        <div aria-live="polite">
          {error && (
            <p role="alert" className="rounded-lg bg-blush px-4 py-3 font-semibold text-merah">
              {error}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={busy} className="rounded-lg bg-merah px-5 py-2.5 font-semibold text-white transition-colors hover:bg-merah-tua disabled:opacity-60">
            {busy ? "Menyimpan…" : "Simpan"}
          </button>
          <button type="button" onClick={onCancel} disabled={busy} className="rounded-lg px-4 py-2.5 font-semibold text-abu hover:text-arang">
            Batal
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="mt-3 space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-nama`} className="font-semibold">Nama lengkap</label>
          <input id={`${id}-nama`} value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={100} autoComplete="off" className={fieldClass} />
        </div>
        <div>
          <label htmlFor={`${id}-nim`} className="font-semibold">
            NIM <span className="font-normal text-abu">(boleh kosong untuk alumni lama)</span>
          </label>
          <input id={`${id}-nim`} value={nim} onChange={(e) => setNim(e.target.value)} inputMode="numeric" maxLength={20} autoComplete="off" className={fieldClass} />
        </div>
        <div>
          <label htmlFor={`${id}-jurusan`} className="font-semibold">Jurusan</label>
          <input id={`${id}-jurusan`} value={major} onChange={(e) => setMajor(e.target.value)} maxLength={100} className={fieldClass} />
        </div>
        <div>
          <label htmlFor={`${id}-angkatan`} className="font-semibold">
            Angkatan <span className="font-normal text-abu">(boleh kosong)</span>
          </label>
          <input id={`${id}-angkatan`} value={cohort} onChange={(e) => setCohort(e.target.value)} inputMode="numeric" maxLength={4} placeholder="2024" className={fieldClass} />
        </div>
        <div>
          <label htmlFor={`${id}-wa`} className="font-semibold">
            WhatsApp <span className="font-normal text-abu">(boleh kosong)</span>
          </label>
          <input id={`${id}-wa`} type="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} maxLength={20} autoComplete="off" className={fieldClass} />
        </div>
        <div className="sm:col-span-2">
          <BirthdayField
            day={birthDay}
            month={birthMonth}
            onChange={(d, m) => {
              setBirthDay(d);
              setBirthMonth(m);
            }}
            fieldClass={fieldClass}
            help="Tanggal dan bulan saja. Dipakai KOMINFO untuk ucapan di menu Ulang tahun."
            disabled={busy}
          />
        </div>
        <div className="sm:col-span-2">
          <p className="font-semibold">Media sosial di kartu situs</p>
          <p className="text-[14px] text-abu">Tampil di balik kartu Tim FABBIS. Isi hanya bila orangnya setuju. Boleh username, @username, atau tautan profil.</p>
          <div className="mt-2 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={`${id}-ig`} className="font-semibold">
                Instagram <span className="font-normal text-abu">(boleh kosong)</span>
              </label>
              <input id={`${id}-ig`} value={instagram} onChange={(e) => setInstagram(e.target.value)} maxLength={120} autoComplete="off" placeholder="username" className={fieldClass} />
            </div>
            <div>
              <label htmlFor={`${id}-tt`} className="font-semibold">
                TikTok <span className="font-normal text-abu">(boleh kosong)</span>
              </label>
              <input id={`${id}-tt`} value={tiktok} onChange={(e) => setTiktok(e.target.value)} maxLength={120} autoComplete="off" placeholder="username" className={fieldClass} />
            </div>
          </div>
        </div>
        {member && member.status !== "alumni" && (
          <fieldset>
            <legend className="font-semibold">Status</legend>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {(["aktif", "demisioner"] as const).map((s) => {
                const locked = s === "demisioner" && !member.was_board;
                return (
                  <label key={s} className={`flex min-h-11 items-center gap-2 rounded-lg border-2 border-garis px-4 font-semibold has-checked:border-arang has-checked:bg-blush ${locked ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}>
                    <input type="radio" name={`${id}-status`} value={s} checked={status === s} disabled={locked} onChange={() => setStatus(s)} className="accent-merah" />
                    {MEMBER_STATUS_LABEL[s]}
                  </label>
                );
              })}
            </div>
            <p className="mt-1.5 text-[14px] text-abu">
              {member.was_board ? "Demisioner: mantan pengurus yang baru selesai menjabat." : "Demisioner hanya untuk yang pernah tercatat sebagai pengurus."} Untuk alumni, pakai tombol Jadikan alumni.
            </p>
          </fieldset>
        )}
        {member?.status === "alumni" && (
          <p className="self-end text-[14px] text-abu">Status: Alumni. Bila salah, hapus data alumninya di menu Alumni; statusnya kembali seperti semula.</p>
        )}
        {status === "alumni" && (
          <div>
            <label htmlFor={`${id}-lulus`} className="font-semibold">
              Tahun lulus <span className="font-normal text-abu">(boleh kosong)</span>
            </label>
            <input id={`${id}-lulus`} value={graduation} onChange={(e) => setGraduation(e.target.value)} inputMode="numeric" maxLength={4} className={fieldClass} />
          </div>
        )}
      </div>
      {basketFields}
      <div data-foto>
      <PhotoField label="Foto" help="Boleh kosong. Tampil di kartu Tim FABBIS. Paling bagus tegak (potret), JPEG, PNG, atau WebP, maksimal 5 MB." value={photo} onChange={setPhoto} disabled={busy} />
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
          {busy ? "Menyimpan…" : member ? "Simpan" : "Tambah anggota"}
        </button>
        <button type="button" onClick={onCancel} disabled={busy} className="rounded-lg px-4 py-2.5 font-semibold text-abu hover:text-arang">
          Batal
        </button>
      </div>
    </form>
  );
}

function ToAlumniForm({ member, onSaved, onCancel }: { member: Member; onSaved: () => void; onCancel: () => void }) {
  const id = useId();
  const [cohort, setCohort] = useState(member.cohort_year?.toString() ?? "");
  const [graduation, setGraduation] = useState(member.graduation_year?.toString() ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (cohort.trim() && toYear(cohort) === null) return setError("Angkatan harus berupa tahun, misalnya 2020.");
    if (graduation.trim() && toYear(graduation) === null) return setError("Tahun lulus harus berupa tahun, misalnya 2024.");
    setBusy(true);
    setError(null);
    try {
      await adminMembers.toAlumni(member.id, { cohort_year: toYear(cohort), graduation_year: toYear(graduation) });
      onSaved();
    } catch (err) {
      setError(message(err, "Gagal menjadikan alumni."));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <p className="max-w-[62ch]">
        Data <strong>{member.full_name}</strong> (nama, angkatan, jurusan, NIM, WhatsApp) disalin ke daftar alumni dan statusnya menjadi Alumni. Di situs hanya nama dan angkatan yang tampil.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-angkatan`} className="font-semibold">
            Angkatan <span className="font-normal text-abu">(boleh kosong)</span>
          </label>
          <input id={`${id}-angkatan`} value={cohort} onChange={(e) => setCohort(e.target.value)} inputMode="numeric" maxLength={4} placeholder="2020" className={fieldClass} />
        </div>
        <div>
          <label htmlFor={`${id}-lulus`} className="font-semibold">
            Tahun lulus <span className="font-normal text-abu">(boleh kosong)</span>
          </label>
          <input id={`${id}-lulus`} value={graduation} onChange={(e) => setGraduation(e.target.value)} inputMode="numeric" maxLength={4} placeholder="2024" className={fieldClass} />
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
          {busy ? "Menyimpan…" : "Jadikan alumni"}
        </button>
        <button type="button" onClick={onCancel} disabled={busy} className="rounded-lg px-4 py-2.5 font-semibold text-abu hover:text-arang">
          Batal
        </button>
      </div>
    </form>
  );
}
