"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useState } from "react";
import { NoAccess, useAdmin } from "@/components/admin/admin-shell";
import { ApiError, adminSite, canAccess } from "@/lib/api";
import type { SitePage, SiteSettings } from "@/lib/types";

const fieldClass =
  "mt-1.5 block w-full rounded-lg border-2 border-garis bg-white px-3.5 py-2.5 text-[16px] outline-none transition-colors focus:border-arang";

type Loaded = { settings: SiteSettings; about: SitePage };
type State = { kind: "loading" } | { kind: "ready"; data: Loaded } | { kind: "error"; message: string };

function message(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : fallback;
}

/** Isian situs (kenalan, visi, tahun, alamat, media sosial, pengembang) dan halaman Tentang. */
export function SiteAdmin() {
  const admin = useAdmin();
  const [state, setState] = useState<State>({ kind: "loading" });

  const load = useCallback(
    () =>
      Promise.all([adminSite.settings(), adminSite.about()]).then(
        ([settings, about]) => setState({ kind: "ready", data: { settings, about } }),
        (err) => setState({ kind: "error", message: message(err, "Gagal memuat isian situs.") }),
      ),
    [],
  );

  useEffect(() => {
    load();
  }, [load]);

  if (!canAccess(admin.role)) return <NoAccess />;

  return (
    <div className="max-w-[880px]">
      <h1 className="display text-[48px]">Profil situs</h1>
      <p className="max-w-[62ch] text-abu">
        Teks yang tampil di Beranda, halaman{" "}
        <Link href="/tentang" target="_blank" className="font-semibold text-merah underline">
          Tentang
        </Link>
        , dan footer. Isian yang dikosongkan tidak tampil di situs.
      </p>

      <div className="mt-6">
        {state.kind === "loading" && <p className="text-abu">Memuat…</p>}
        {state.kind === "error" && (
          <div role="alert" className="max-w-[520px] rounded-[14px] border-2 border-merah bg-blush p-5">
            <p className="font-semibold">{state.message}</p>
            <button type="button" onClick={() => { setState({ kind: "loading" }); load(); }} className="mt-3 rounded-lg bg-arang px-4 py-2 font-semibold text-white">
              Coba lagi
            </button>
          </div>
        )}
        {state.kind === "ready" && (
          <div className="space-y-8">
            <SettingsForm initial={state.data.settings} />
            <AboutForm initial={state.data.about} />
          </div>
        )}
      </div>
    </div>
  );
}

type Notice = { ok: boolean; text: string } | null;

function NoticeLine({ notice }: { notice: Notice }) {
  return (
    <div aria-live="polite">
      {notice && (
        <p role={notice.ok ? undefined : "alert"} className={`rounded-lg px-4 py-3 font-semibold ${notice.ok ? "bg-[#eaf6ec] text-[#1d5b2a]" : "bg-blush text-merah"}`}>
          {notice.text}
        </p>
      )}
    </div>
  );
}

function Counter({ value, max }: { value: string; max: number }) {
  return (
    <span className={`text-[13px] ${value.length > max ? "font-semibold text-merah" : "text-abu"}`}>
      {value.length}/{max}
    </span>
  );
}

/** Pemeriksaan ringan di browser; aturan lengkapnya tetap di server. */
function checkSettings(s: SiteSettings): string | null {
  if (s.founded_year.trim() && !/^\d{4}$/.test(s.founded_year.trim())) return "Tahun berdiri berupa 4 angka, misalnya 2010.";
  if (s.instagram_url.trim() && !s.instagram_url.trim().startsWith("https://")) return "Tautan Instagram harus diawali https://";
  if (s.tiktok_url.trim() && !s.tiktok_url.trim().startsWith("https://")) return "Tautan TikTok harus diawali https://";
  if (s.intro.length > 300 || s.vision.length > 300) return "Kenalan singkat dan visi paling banyak 300 karakter.";
  return null;
}

function SettingsForm({ initial }: { initial: SiteSettings }) {
  const id = useId();
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const set = (key: keyof SiteSettings) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const problem = checkSettings(form);
    if (problem) return setNotice({ ok: false, text: problem });
    setBusy(true);
    setNotice(null);
    try {
      setForm(await adminSite.saveSettings(form));
      setNotice({ ok: true, text: "Isian situs tersimpan dan langsung tampil." });
    } catch (err) {
      setNotice({ ok: false, text: message(err, "Gagal menyimpan. Coba lagi.") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5 rounded-[14px] border-2 border-arang p-5 sm:p-6">
      <h2 className="display text-[32px]">Isian situs</h2>

      <div>
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor={`${id}-intro`} className="font-semibold">Kenalan singkat</label>
          <Counter value={form.intro} max={300} />
        </div>
        <p className="text-[14px] text-abu">Dua kalimat di pembuka Beranda: siapa FABBIS dan untuk siapa.</p>
        <textarea id={`${id}-intro`} rows={3} value={form.intro} onChange={set("intro")} className={fieldClass} />
      </div>

      <div>
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor={`${id}-visi`} className="font-semibold">Visi</label>
          <Counter value={form.vision} max={300} />
        </div>
        <p className="text-[14px] text-abu">Satu kalimat. Tampil di Beranda dan halaman Tentang.</p>
        <textarea id={`${id}-visi`} rows={2} value={form.vision} onChange={set("vision")} className={fieldClass} />
      </div>

      <div className="grid gap-5 sm:grid-cols-[160px_1fr]">
        <div>
          <label htmlFor={`${id}-tahun`} className="font-semibold">Tahun berdiri</label>
          <input id={`${id}-tahun`} inputMode="numeric" maxLength={4} placeholder="2010" value={form.founded_year} onChange={set("founded_year")} className={fieldClass} />
        </div>
        <div>
          <label htmlFor={`${id}-alamat`} className="font-semibold">Alamat sekretariat</label>
          <input id={`${id}-alamat`} maxLength={200} value={form.address} onChange={set("address")} className={fieldClass} />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-ig`} className="font-semibold">Tautan Instagram</label>
          <input id={`${id}-ig`} type="url" inputMode="url" maxLength={200} placeholder="https://www.instagram.com/…" value={form.instagram_url} onChange={set("instagram_url")} className={fieldClass} />
        </div>
        <div>
          <label htmlFor={`${id}-tt`} className="font-semibold">Tautan TikTok</label>
          <input id={`${id}-tt`} type="url" inputMode="url" maxLength={200} placeholder="https://www.tiktok.com/@…" value={form.tiktok_url} onChange={set("tiktok_url")} className={fieldClass} />
        </div>
      </div>

      <div className="max-w-[420px]">
        <label htmlFor={`${id}-dev`} className="font-semibold">Nama pengembang</label>
        <p className="text-[14px] text-abu">Tampil di footer: &quot;Dikembangkan oleh …&quot;.</p>
        <input id={`${id}-dev`} maxLength={100} value={form.developer_name} onChange={set("developer_name")} className={fieldClass} />
      </div>

      <NoticeLine notice={notice} />
      <button type="submit" disabled={busy} className="rounded-lg bg-merah px-5 py-2.5 font-semibold text-white transition-colors hover:bg-merah-tua disabled:opacity-60">
        {busy ? "Menyimpan…" : "Simpan isian situs"}
      </button>
    </form>
  );
}

function AboutForm({ initial }: { initial: SitePage }) {
  const id = useId();
  const [title, setTitle] = useState(initial.title);
  const [body, setBody] = useState(initial.body);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return setNotice({ ok: false, text: "Judul halaman wajib diisi." });
    setBusy(true);
    setNotice(null);
    try {
      const saved = await adminSite.saveAbout(title, body);
      setTitle(saved.title);
      setBody(saved.body);
      setNotice({ ok: true, text: "Halaman Tentang tersimpan." });
    } catch (err) {
      setNotice({ ok: false, text: message(err, "Gagal menyimpan. Coba lagi.") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5 rounded-[14px] border-2 border-arang p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="display text-[32px]">Halaman Tentang</h2>
        <Link href="/tentang" target="_blank" className="font-semibold text-merah underline">
          Lihat halaman
        </Link>
      </div>
      <div className="max-w-[480px]">
        <label htmlFor={`${id}-judul`} className="font-semibold">Judul</label>
        <input id={`${id}-judul`} maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} className={fieldClass} />
      </div>
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor={`${id}-isi`} className="font-semibold">Cerita FABBIS</label>
          <Counter value={body} max={20000} />
        </div>
        <p className="text-[14px] text-abu">
          Sejarah dan perjalanan FABBIS. Pisahkan paragraf dengan baris kosong. Paragraf pertama juga tampil di Beranda, jadi buat ringkas.
        </p>
        <textarea id={`${id}-isi`} rows={14} value={body} onChange={(e) => setBody(e.target.value)} className={`${fieldClass} leading-relaxed`} />
      </div>
      <NoticeLine notice={notice} />
      <button type="submit" disabled={busy} className="rounded-lg bg-merah px-5 py-2.5 font-semibold text-white transition-colors hover:bg-merah-tua disabled:opacity-60">
        {busy ? "Menyimpan…" : "Simpan halaman Tentang"}
      </button>
    </form>
  );
}
