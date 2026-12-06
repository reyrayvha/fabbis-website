"use client";

import Image from "next/image";
import { useCallback, useEffect, useId, useState } from "react";
import { NoAccess, useAdmin } from "@/components/admin/admin-shell";
import { PhotoField, type PickedPhoto } from "@/components/admin/photo-field";
import Link from "next/link";
import { ACHIEVEMENT_ROLES, ApiError, adminAchievements, adminAlbums, adminMembers, canAccess } from "@/lib/api";
import { formatDate } from "@/lib/format";
import {
  ACHIEVEMENT_LEVELS,
  LEVEL_LABEL,
  type AchievementInput,
  type AchievementLevel,
  type AdminAchievement,
  type AdminAlbumItem,
  type Member,
  type Paged,
} from "@/lib/types";

const fieldClass =
  "mt-1.5 block w-full rounded-lg border-2 border-garis bg-white px-3.5 py-2.5 text-[16px] outline-none transition-colors focus:border-arang";

type List = { kind: "loading" } | { kind: "ready"; result: Paged<AdminAchievement> } | { kind: "error"; message: string };

function message(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : fallback;
}

/** Hari ini (WIB) sebagai YYYY-MM-DD, batas atas tanggal prestasi. */
function todayWib() {
  return new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
}

export function AchievementAdmin() {
  const admin = useAdmin();
  const allowed = canAccess(admin.role, ACHIEVEMENT_ROLES);
  const [page, setPage] = useState(1);
  const [list, setList] = useState<List>({ kind: "loading" });
  const [editing, setEditing] = useState<number | "baru" | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(
    () =>
      adminAchievements.list(page).then(
        (result) => setList({ kind: "ready", result }),
        (err) => setList({ kind: "error", message: message(err, "Gagal memuat prestasi.") }),
      ),
    [page],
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

  async function remove(a: AdminAchievement) {
    if (!window.confirm(`Hapus prestasi "${a.title} ${a.competition}"? Tindakan ini tidak bisa dibatalkan.`)) return;
    setBusy(a.id);
    setNotice(null);
    try {
      await adminAchievements.remove(a.id);
      saved(`Prestasi ${a.title} ${a.competition} dihapus.`);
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
          <h1 className="display text-[48px]">Prestasi</h1>
          <p className="max-w-[62ch] text-abu">Kejuaraan yang diraih FABBIS. Tampil di halaman Prestasi; tiga terbaru juga di Beranda. Anggota yang ikut hanya tampil namanya.</p>
        </div>
        {editing !== "baru" && (
          <button type="button" onClick={() => { setEditing("baru"); setNotice(null); }} className="rounded-lg bg-merah px-5 py-3 font-semibold text-white transition-colors hover:bg-merah-tua">
            Tambah prestasi
          </button>
        )}
      </div>

      {editing === "baru" && (
        <div className="mt-6 rounded-[14px] border-2 border-arang p-5">
          <h2 className="display text-[30px]">Prestasi baru</h2>
          <AchievementForm canLink={canAccess(admin.role)} onCancel={() => setEditing(null)} onSaved={(a) => saved(`Prestasi ${a.title} ${a.competition} disimpan.`)} />
        </div>
      )}

      <div aria-live="polite" className="mt-4">
        {notice && <p className={`rounded-lg px-4 py-3 font-semibold ${notice.ok ? "bg-[#eaf6ec] text-[#1d5b2a]" : "bg-blush text-merah"}`}>{notice.text}</p>}
      </div>

      <div className="mt-4">
        {list.kind === "loading" && <p className="text-abu">Memuat prestasi…</p>}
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
            <p className="font-semibold">Belum ada prestasi.</p>
            <p className="mt-1 text-abu">Catat kejuaraan pertama lewat tombol Tambah prestasi.</p>
          </div>
        )}
        {list.kind === "ready" && list.result.total > 0 && (
          <>
            <ul className="divide-y-2 divide-garis rounded-[14px] border-2 border-garis">
              {list.result.data.map((a) => (
                <li key={a.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-start gap-x-5 gap-y-3">
                    {a.photo_url ? (
                      <span className="relative h-14 w-[74px] shrink-0 overflow-hidden rounded-lg bg-foto">
                        <Image src={a.photo_url} alt="" fill sizes="74px" className="object-cover" />
                      </span>
                    ) : (
                      <span aria-hidden="true" className="display grid h-14 w-[74px] shrink-0 place-items-center rounded-lg bg-blush text-[15px] text-merah">
                        {LEVEL_LABEL[a.level]}
                      </span>
                    )}
                    <div className="min-w-0 flex-[1_1_280px]">
                      <p className="font-semibold">
                        {a.title} · {a.competition}
                      </p>
                      <p className="mt-0.5 text-[14px] text-abu">
                        {[LEVEL_LABEL[a.level], formatDate(a.achieved_on), a.members.length ? `${a.members.length} anggota` : "prestasi tim"].join(" · ")}
                      </p>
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
                      <AchievementForm achievement={a} canLink={canAccess(admin.role)} onCancel={() => setEditing(null)} onSaved={(s) => saved(`Prestasi ${s.title} ${s.competition} tersimpan.`)} />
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

function AchievementForm({
  achievement,
  canLink,
  onSaved,
  onCancel,
}: {
  achievement?: AdminAchievement;
  canLink: boolean;
  onSaved: (a: AdminAchievement) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const [title, setTitle] = useState(achievement?.title ?? "");
  const [competition, setCompetition] = useState(achievement?.competition ?? "");
  const [level, setLevel] = useState<AchievementLevel>(achievement?.level ?? "kampus");
  const [date, setDate] = useState(achievement?.achieved_on ?? "");
  const [description, setDescription] = useState(achievement?.description ?? "");
  const [photo, setPhoto] = useState<PickedPhoto>(achievement?.photo_id && achievement.photo_url ? { id: achievement.photo_id, url: achievement.photo_url } : null);
  const [makeNews, setMakeNews] = useState(false);
  const [toAlbum, setToAlbum] = useState(false);
  // "baru" = buatkan album baru; angka = id album yang sudah ada. Manajerial hanya bisa album baru.
  const [albumChoice, setAlbumChoice] = useState(canLink ? "" : "baru");
  const [albums, setAlbums] = useState<AdminAlbumItem[] | null>(null);
  const [members, setMembers] = useState(achievement?.members ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!toAlbum || !canLink || albums !== null) return;
    adminAlbums.all().then(setAlbums, () => setAlbums([]));
  }, [toAlbum, canLink, albums]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 2) return setError("Gelar prestasi minimal 2 karakter, misalnya Juara 1.");
    if (competition.trim().length < 2) return setError("Nama kejuaraan minimal 2 karakter.");
    if (!date) return setError("Tanggal prestasi wajib diisi.");
    if (toAlbum && !albumChoice) return setError("Pilih dulu album tujuannya.");
    const input: AchievementInput = {
      title: title.trim(),
      competition: competition.trim(),
      level,
      achieved_on: date,
      description: description.trim() || null,
      photo_id: photo?.id ?? null,
      member_ids: members.map((m) => m.id),
    };
    if (makeNews) input.make_news = true;
    if (toAlbum && albumChoice === "baru") input.make_album = true;
    else if (toAlbum) input.album_id = Number(albumChoice);
    setBusy(true);
    setError(null);
    try {
      onSaved(achievement ? await adminAchievements.update(achievement.id, input) : await adminAchievements.create(input));
    } catch (err) {
      setError(message(err, "Gagal menyimpan prestasi."));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mt-3 space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-gelar`} className="font-semibold">
            Gelar <span className="font-normal text-abu">(misalnya Juara 1)</span>
          </label>
          <input id={`${id}-gelar`} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} className={fieldClass} />
        </div>
        <div>
          <label htmlFor={`${id}-kejuaraan`} className="font-semibold">Nama kejuaraan</label>
          <input id={`${id}-kejuaraan`} value={competition} onChange={(e) => setCompetition(e.target.value)} maxLength={120} className={fieldClass} />
        </div>
        <div>
          <label htmlFor={`${id}-tingkat`} className="font-semibold">Tingkat</label>
          <select id={`${id}-tingkat`} value={level} onChange={(e) => setLevel(e.target.value as AchievementLevel)} className={fieldClass}>
            {ACHIEVEMENT_LEVELS.map((l) => (
              <option key={l} value={l}>
                {LEVEL_LABEL[l]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-tanggal`} className="font-semibold">Tanggal</label>
          <input id={`${id}-tanggal`} type="date" value={date} max={todayWib()} min="1980-01-01" onChange={(e) => setDate(e.target.value)} className={fieldClass} />
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-keterangan`} className="font-semibold">
          Keterangan <span className="font-normal text-abu">(boleh kosong)</span>
        </label>
        <textarea id={`${id}-keterangan`} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} rows={3} className={`${fieldClass} resize-y`} />
      </div>
      <MemberPicker members={members} onChange={setMembers} />
      <PhotoField label="Foto" help="Boleh kosong. Foto tim atau piala, JPEG, PNG, atau WebP, maksimal 5 MB." value={photo} onChange={setPhoto} disabled={busy} />
      <fieldset>
        <legend className="font-semibold">Bagikan juga</legend>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {achievement?.news_id ? (
            <LinkedItem label="Sudah jadi berita" href={canLink ? `/admin/berita/${achievement.news_id}` : null} />
          ) : (
            <Check checked={makeNews} onChange={setMakeNews} label="Jadikan berita" />
          )}
          {achievement?.album_id ? (
            <LinkedItem label="Sudah ada albumnya" href={canLink ? `/admin/galeri/${achievement.album_id}` : null} />
          ) : (
            <Check checked={toAlbum} onChange={setToAlbum} label="Masukkan ke album" />
          )}
        </div>
        {toAlbum && !achievement?.album_id && canLink && (
          <div className="mt-3 max-w-[420px]">
            <label htmlFor={`${id}-album`} className="font-semibold">
              Album tujuan
            </label>
            <select id={`${id}-album`} value={albumChoice} onChange={(e) => setAlbumChoice(e.target.value)} className={fieldClass}>
              <option value="">{albums === null ? "Memuat album…" : "Pilih album"}</option>
              <option value="baru">+ Album baru{competition.trim() ? `: ${competition.trim()}` : ""}</option>
              {(albums ?? []).map((a) => (
                <option key={a.id} value={a.id} disabled={a.photo_count >= 100}>
                  {a.title} · {formatDate(a.activity_date)}
                  {a.photo_count >= 100 ? " (penuh)" : ""}
                </option>
              ))}
            </select>
          </div>
        )}
        {(makeNews || toAlbum) && (
          <p className="mt-1.5 text-[14px] text-abu">
            {makeNews && "Berita disimpan sebagai draf dan tampil setelah KOMINFO menerbitkannya. "}
            {toAlbum &&
              (albumChoice === "baru"
                ? photo
                  ? `Dibuatkan album baru "${competition.trim() || "nama kejuaraan"}" berisi foto prestasi ini.`
                  : "Album baru masih kosong sampai fotonya ditambah di menu Galeri."
                : albumChoice
                  ? photo
                    ? "Foto prestasi ini ditambahkan ke album itu."
                    : "Prestasi ditautkan ke album itu; belum ada foto yang ditambahkan."
                  : "")}
          </p>
        )}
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
          {busy ? "Menyimpan…" : achievement ? "Simpan" : "Tambah prestasi"}
        </button>
        <button type="button" onClick={onCancel} disabled={busy} className="rounded-lg px-4 py-2.5 font-semibold text-abu hover:text-arang">
          Batal
        </button>
      </div>
    </form>
  );
}

type Search = { kind: "idle" } | { kind: "loading" } | { kind: "ready"; members: Member[] } | { kind: "error"; message: string };

/** Pilih anggota yang ikut meraih prestasi. Bukan <form> karena berada di dalam formulir prestasi. */
function MemberPicker({ members, onChange }: { members: { id: number; full_name: string }[]; onChange: (m: { id: number; full_name: string }[]) => void }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<Search>({ kind: "idle" });

  async function find() {
    setSearch({ kind: "loading" });
    try {
      const result = await adminMembers.list(query, null, 1, 10);
      setSearch({ kind: "ready", members: result.data });
    } catch (err) {
      setSearch({ kind: "error", message: message(err, "Gagal mencari anggota.") });
    }
  }

  return (
    <fieldset>
      <legend className="font-semibold">
        Anggota yang ikut <span className="font-normal text-abu">(boleh kosong untuk prestasi tim; hanya nama yang tampil)</span>
      </legend>
      {members.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {members.map((m) => (
            <li key={m.id} className="flex items-center gap-1 rounded-full bg-blush py-1 pr-1 pl-3 text-[15px] font-semibold">
              {m.full_name}
              <button type="button" aria-label={`Lepas ${m.full_name}`} onClick={() => onChange(members.filter((x) => x.id !== m.id))} className="grid size-7 place-items-center rounded-full hover:bg-white">
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex max-w-[560px] items-end gap-2">
        <div className="flex-1">
          <label htmlFor={`${id}-cari`} className="text-[15px]">
            Cari anggota (nama atau NIM)
          </label>
          <input
            id={`${id}-cari`}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                find();
              }
            }}
            className={fieldClass}
          />
        </div>
        <button type="button" onClick={find} className="rounded-lg bg-arang px-4 py-2.5 font-semibold text-white">
          Cari
        </button>
      </div>
      <div aria-live="polite" className="mt-2">
        {search.kind === "loading" && <p className="text-abu">Mencari…</p>}
        {search.kind === "error" && <p className="font-semibold text-merah">{search.message}</p>}
        {search.kind === "ready" && search.members.length === 0 && <p className="text-abu">Tidak ada anggota yang cocok.</p>}
        {search.kind === "ready" && search.members.length > 0 && (
          <ul className="max-w-[560px] divide-y-2 divide-garis rounded-[14px] border-2 border-garis">
            {search.members.map((m) => {
              const chosen = members.some((x) => x.id === m.id);
              return (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
                  <span>
                    <span className="font-semibold">{m.full_name}</span> <span className="text-[14px] text-abu">{m.major}</span>
                  </span>
                  <button
                    type="button"
                    disabled={chosen || members.length >= 30}
                    onClick={() => onChange([...members, { id: m.id, full_name: m.full_name }])}
                    className="rounded-lg border-2 border-arang px-3 py-1 text-[15px] font-semibold transition-colors hover:bg-blush disabled:border-garis disabled:text-abu"
                  >
                    {chosen ? "Sudah dipilih" : "Pilih"}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </fieldset>
  );
}

function Check({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border-2 border-garis px-4 font-semibold has-checked:border-arang has-checked:bg-blush">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-merah" />
      {label}
    </label>
  );
}

/** Berita atau album yang sudah dibuat. Manajerial tidak bisa membuka panel Berita dan Galeri, jadi tanpa tautan. */
function LinkedItem({ label, href }: { label: string; href: string | null }) {
  return (
    <span className="flex min-h-11 items-center gap-2 rounded-lg bg-[#eaf6ec] px-4 font-semibold text-[#1d5b2a]">
      <span aria-hidden="true">✓</span>
      {label}
      {href && (
        <Link href={href} className="underline">
          Buka
        </Link>
      )}
    </span>
  );
}
