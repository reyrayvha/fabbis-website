"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { NoAccess, useAdmin } from "@/components/admin/admin-shell";
import { ApiError, FUN_GAME_ROLES, adminFunGames, canAccess } from "@/lib/api";
import { formatDateTime, formatEventTime, isoToWibInput, wibInputToIso } from "@/lib/format";
import type { AdminFunGame, FunGameInput, FunGameParticipant, Paged } from "@/lib/types";

type List = { kind: "loading" } | { kind: "ready"; result: Paged<AdminFunGame>; at: number } | { kind: "error"; message: string };
type Notice = { ok: boolean; text: string } | null;

function message(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : fallback;
}

const fieldClass =
  "mt-1.5 block w-full rounded-lg border-2 border-garis bg-white px-3.5 py-2.5 text-[16px] outline-none transition-colors focus:border-arang";

function NoticeLine({ notice }: { notice: Notice }) {
  return (
    <div aria-live="polite">
      {notice && <p className={`mt-3 rounded-lg px-4 py-2.5 font-semibold ${notice.ok ? "bg-[#eaf6ec] text-[#1d5b2a]" : "bg-blush text-merah"}`}>{notice.text}</p>}
    </div>
  );
}

export function FunGameAdmin() {
  const admin = useAdmin();
  if (!canAccess(admin.role, FUN_GAME_ROLES)) return <NoAccess />;
  return (
    <div className="max-w-[960px]">
      <h1 className="display text-[48px]">Fun game</h1>
      <p className="max-w-[62ch] text-abu">
        Acara fun game tampil di halaman Fun game sampai waktunya lewat. Pendaftar langsung mendapat tautan grup WhatsApp di bawah ini.
      </p>
      <LinkBox />
      <Games />
    </div>
  );
}

function LinkBox() {
  const id = useId();
  const [value, setValue] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  useEffect(() => {
    adminFunGames.link().then(
      (l) => {
        setValue(l.group_url);
        setLoaded(true);
      },
      (err) => setNotice({ ok: false, text: message(err, "Gagal memuat tautan grup.") }),
    );
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const saved = await adminFunGames.saveLink(value);
      setValue(saved.group_url);
      setNotice({ ok: true, text: saved.group_url ? "Tautan grup disimpan. Pendaftar baru langsung mendapatkannya." : "Tautan grup dikosongkan. Pendaftar diberi tahu tautan dikirim pengurus." });
    } catch (err) {
      setNotice({ ok: false, text: message(err, "Gagal menyimpan tautan.") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} noValidate className="mt-6 max-w-[640px] rounded-[14px] border-2 border-arang p-5">
      <label htmlFor={`${id}-url`} className="font-semibold">
        Tautan grup WhatsApp
      </label>
      <p className="text-[14px] text-abu">Satu tautan untuk semua fun game. Salin dari WhatsApp: Info grup → Undang lewat tautan.</p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <input
          id={`${id}-url`}
          type="url"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="https://chat.whatsapp.com/..."
          className="min-w-0 flex-1 basis-64 rounded-lg border-2 border-garis bg-white px-3.5 py-2 text-[16px] outline-none focus:border-arang"
        />
        <button type="submit" disabled={busy || !loaded} className="rounded-lg bg-arang px-4 py-2 font-semibold text-white disabled:opacity-60">
          {busy ? "Menyimpan…" : "Simpan tautan"}
        </button>
      </div>
      {loaded && !value && <p className="mt-2 text-[14px] font-semibold text-merah">Belum diisi: pendaftar belum mendapat tautan grup.</p>}
      <NoticeLine notice={notice} />
    </form>
  );
}

function Games() {
  const [page, setPage] = useState(1);
  const [list, setList] = useState<List>({ kind: "loading" });
  const [editing, setEditing] = useState<number | "baru" | null>(null);
  const [showing, setShowing] = useState<number | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  const load = useCallback(
    () =>
      adminFunGames.list(page).then(
        (result) => setList({ kind: "ready", result, at: Date.now() }),
        (err) => setList({ kind: "error", message: message(err, "Gagal memuat fun game.") }),
      ),
    [page],
  );

  useEffect(() => {
    load();
  }, [load]);

  function saved(text: string) {
    setEditing(null);
    setNotice({ ok: true, text });
    load();
  }

  async function toggle(g: AdminFunGame) {
    setBusy(g.id);
    setNotice(null);
    try {
      await adminFunGames.update(g.id, { is_open: !g.is_open });
      setNotice({ ok: true, text: g.is_open ? `Pendaftaran ${g.title} ditutup.` : `Pendaftaran ${g.title} dibuka.` });
      await load();
    } catch (err) {
      setNotice({ ok: false, text: message(err, "Gagal menyimpan. Coba lagi.") });
    } finally {
      setBusy(null);
    }
  }

  async function remove(g: AdminFunGame) {
    if (!window.confirm(`Hapus fun game "${g.title}" beserta ${g.participant_count} pesertanya? Tindakan ini tidak bisa dibatalkan.`)) return;
    setBusy(g.id);
    setNotice(null);
    try {
      await adminFunGames.remove(g.id);
      setNotice({ ok: true, text: `Fun game ${g.title} dihapus.` });
      await load();
    } catch (err) {
      setNotice({ ok: false, text: message(err, "Gagal menghapus. Coba lagi.") });
    } finally {
      setBusy(null);
    }
  }

  const pages = list.kind === "ready" ? Math.max(1, Math.ceil(list.result.total / list.result.per_page)) : 1;
  const now = list.kind === "ready" ? list.at : 0;

  return (
    <section aria-label="Acara fun game" className="mt-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="display text-[32px]">Acara</h2>
        {editing !== "baru" && (
          <button type="button" onClick={() => { setEditing("baru"); setNotice(null); }} className="rounded-lg bg-merah px-5 py-2.5 font-semibold text-white hover:bg-merah-tua">
            Tambah fun game
          </button>
        )}
      </div>
      <NoticeLine notice={notice} />
      {editing === "baru" && (
        <div className="mt-4">
          <FunGameForm onCancel={() => setEditing(null)} onSaved={(g) => saved(`Fun game ${g.title} dibuat.`)} />
        </div>
      )}

      <div className="mt-4">
        {list.kind === "loading" && <p className="text-abu">Memuat fun game…</p>}
        {list.kind === "error" && (
          <div role="alert" className="max-w-[520px] rounded-[14px] border-2 border-merah bg-blush p-5">
            <p className="font-semibold">{list.message}</p>
            <button type="button" onClick={() => { setList({ kind: "loading" }); load(); }} className="mt-3 rounded-lg bg-arang px-4 py-2 font-semibold text-white">
              Coba lagi
            </button>
          </div>
        )}
        {list.kind === "ready" && list.result.total === 0 && (
          <p className="rounded-[14px] border-2 border-dashed border-garis p-8 font-semibold">Belum ada fun game.</p>
        )}
        {list.kind === "ready" && list.result.total > 0 && (
          <>
            <ul className="divide-y-2 divide-garis rounded-[14px] border-2 border-garis">
              {list.result.data.map((g) => {
                const past = new Date(g.scheduled_at).getTime() <= now;
                const label = past ? "Sudah lewat" : g.is_open ? "Buka" : "Ditutup";
                return (
                  <li key={g.id} className="px-5 py-4">
                    {editing === g.id ? (
                      <FunGameForm game={g} onCancel={() => setEditing(null)} onSaved={(s) => saved(`Fun game ${s.title} tersimpan.`)} />
                    ) : (
                      <>
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <span className="text-[19px] font-bold">{g.title}</span>
                          <span className={`rounded-md px-2 py-0.5 text-[13px] font-semibold ${!past && g.is_open ? "bg-emas" : "bg-garis"}`}>{label}</span>
                        </div>
                        <p className="text-[15px]">{formatEventTime(g.scheduled_at)}</p>
                        <p className="text-[15px] text-abu">{g.location}</p>
                        <p className="mt-1 text-[15px] font-semibold">
                          {g.quota === null ? `${g.participant_count} peserta (tanpa kuota)` : `${g.participant_count} dari ${g.quota} peserta`}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button type="button" aria-expanded={showing === g.id} onClick={() => setShowing(showing === g.id ? null : g.id)} className="rounded-lg border-2 border-arang px-4 py-1.5 text-[15px] font-semibold hover:bg-blush">
                            {showing === g.id ? "Tutup peserta" : "Lihat peserta"}
                          </button>
                          <button type="button" disabled={busy !== null} onClick={() => { setEditing(g.id); setNotice(null); }} className="rounded-lg border-2 border-garis px-4 py-1.5 text-[15px] font-semibold hover:border-arang disabled:opacity-60">
                            Ubah
                          </button>
                          {!past && (
                            <button type="button" disabled={busy !== null} onClick={() => toggle(g)} className="rounded-lg border-2 border-garis px-4 py-1.5 text-[15px] font-semibold hover:border-arang disabled:opacity-60">
                              {g.is_open ? "Tutup pendaftaran" : "Buka pendaftaran"}
                            </button>
                          )}
                          <button type="button" disabled={busy !== null} onClick={() => remove(g)} className="rounded-lg px-3 py-1.5 text-[15px] font-semibold text-abu hover:text-merah disabled:opacity-60">
                            {busy === g.id ? "Memproses…" : "Hapus"}
                          </button>
                        </div>
                        {showing === g.id && <Participants game={g} onChanged={load} />}
                      </>
                    )}
                  </li>
                );
              })}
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
    </section>
  );
}

function Participants({ game, onChanged }: { game: AdminFunGame; onChanged: () => void }) {
  const [items, setItems] = useState<FunGameParticipant[] | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  const load = useCallback(
    () =>
      adminFunGames.participants(game.id).then(
        (r) => setItems(r.data),
        (err) => setNotice({ ok: false, text: message(err, "Gagal memuat peserta.") }),
      ),
    [game.id],
  );

  useEffect(() => {
    load();
  }, [load]);

  async function remove(p: FunGameParticipant) {
    if (!window.confirm(`Hapus ${p.full_name} dari peserta ${game.title}?`)) return;
    setNotice(null);
    try {
      await adminFunGames.removeParticipant(game.id, p.id);
      setNotice({ ok: true, text: `${p.full_name} dihapus dari peserta.` });
      await load();
      onChanged();
    } catch (err) {
      setNotice({ ok: false, text: message(err, "Gagal menghapus. Coba lagi.") });
    }
  }

  return (
    <div className="mt-4 rounded-[14px] bg-blush p-4">
      <h3 className="font-bold">Peserta {game.title}</h3>
      <NoticeLine notice={notice} />
      {items === null && !notice && <p className="mt-2 text-abu">Memuat peserta…</p>}
      {items?.length === 0 && <p className="mt-2">Belum ada peserta.</p>}
      {items && items.length > 0 && (
        <ol className="mt-2 space-y-2">
          {items.map((p, i) => (
            <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-white px-3 py-2">
              <span className="w-6 text-right text-[14px] text-abu">{i + 1}.</span>
              <span className="font-semibold">{p.full_name}</span>
              <a href={`https://wa.me/${p.whatsapp}`} target="_blank" rel="noopener noreferrer" className="text-[15px] font-semibold text-[#1d5b2a] underline">
                +{p.whatsapp}
              </a>
              <span className="text-[13px] text-abu">{formatDateTime(p.created_at)}</span>
              <button type="button" onClick={() => remove(p)} className="ml-auto px-2 text-[14px] font-semibold text-abu hover:text-merah">
                Hapus
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function FunGameForm({ game, onCancel, onSaved }: { game?: AdminFunGame; onCancel: () => void; onSaved: (g: AdminFunGame) => void }) {
  const id = useId();
  const [title, setTitle] = useState(game?.title ?? "");
  const [when, setWhen] = useState(game ? isoToWibInput(game.scheduled_at) : "");
  const [location, setLocation] = useState(game?.location ?? "");
  const [description, setDescription] = useState(game?.description ?? "");
  const [quota, setQuota] = useState(game?.quota ? String(game.quota) : "");
  const [isOpen, setIsOpen] = useState(game?.is_open ?? true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const t = title.trim();
    if (t.length < 2 || t.length > 100) return setError("Judul fun game 2–100 karakter.");
    const scheduled = wibInputToIso(when);
    if (!scheduled) return setError("Isi tanggal dan jam fun game.");
    if (!game && new Date(scheduled).getTime() <= Date.now()) return setError("Waktu fun game sudah lewat.");
    if (location.trim().length < 2) return setError("Isi lokasi fun game.");
    const q = quota.trim() ? Number(quota) : null;
    if (q !== null && (!Number.isInteger(q) || q < 1 || q > 500)) return setError("Kuota 1–500, atau kosongkan.");
    const input: FunGameInput = { title, scheduled_at: scheduled, location, description: description.trim() ? description : null, quota: q, is_open: isOpen };
    setBusy(true);
    setError(null);
    try {
      onSaved(game ? await adminFunGames.update(game.id, input) : await adminFunGames.create(input));
    } catch (err) {
      setError(message(err, "Gagal menyimpan. Coba lagi."));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate aria-label={game ? `Ubah ${game.title}` : "Fun game baru"} className="space-y-4 rounded-[14px] border-2 border-arang p-5">
      <div>
        <label htmlFor={`${id}-judul`} className="font-semibold">Judul</label>
        <input id={`${id}-judul`} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder="Fun game Sabtu sore" className={fieldClass} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-waktu`} className="font-semibold">Tanggal dan jam (WIB)</label>
          <input id={`${id}-waktu`} type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className={fieldClass} />
        </div>
        <div>
          <label htmlFor={`${id}-kuota`} className="font-semibold">
            Kuota <span className="font-normal text-abu">(boleh kosong)</span>
          </label>
          <input id={`${id}-kuota`} inputMode="numeric" value={quota} onChange={(e) => setQuota(e.target.value.replace(/\D/g, "").slice(0, 3))} placeholder="Tanpa batas" className={fieldClass} />
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-lokasi`} className="font-semibold">Lokasi</label>
        <input id={`${id}-lokasi`} value={location} onChange={(e) => setLocation(e.target.value)} maxLength={150} className={fieldClass} />
      </div>
      <div>
        <label htmlFor={`${id}-ket`} className="font-semibold">
          Keterangan <span className="font-normal text-abu">(boleh kosong)</span>
        </label>
        <textarea id={`${id}-ket`} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} rows={3} placeholder="Misalnya biaya lapangan, yang perlu dibawa" className={`${fieldClass} resize-y`} />
      </div>
      <label className="flex cursor-pointer items-center gap-3">
        <input type="checkbox" checked={isOpen} onChange={(e) => setIsOpen(e.target.checked)} className="size-5 accent-merah" />
        <span className="font-semibold">Pendaftaran dibuka</span>
      </label>
      <div aria-live="polite">
        {error && (
          <p role="alert" className="rounded-lg bg-blush px-4 py-3 font-semibold text-merah">
            {error}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className="rounded-lg bg-merah px-5 py-2.5 font-semibold text-white hover:bg-merah-tua disabled:opacity-60">
          {busy ? "Menyimpan…" : game ? "Simpan" : "Buat fun game"}
        </button>
        <button type="button" onClick={onCancel} className="rounded-lg px-4 py-2.5 font-semibold text-abu hover:text-arang">
          Batal
        </button>
      </div>
    </form>
  );
}
