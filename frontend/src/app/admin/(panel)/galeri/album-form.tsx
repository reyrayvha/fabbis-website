"use client";

import { useEffect, useId, useState } from "react";
import { ApiError, api } from "@/lib/api";
import type { AdminNewsItem, AlbumInput, Paged } from "@/lib/types";

export const fieldClass =
  "mt-1.5 block w-full rounded-lg border-2 border-garis bg-white px-3.5 py-2.5 text-[16px] outline-none transition-colors focus:border-arang";

export function message(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : fallback;
}

/** Tanggal hari ini dalam WIB, format YYYY-MM-DD. */
function todayWib() {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

type NewsOption = { id: number; title: string };

/** Judul, tanggal kegiatan, dan berita tertaut (boleh kosong). */
export function AlbumForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: AlbumInput & { news_title: string | null };
  submitLabel: string;
  onSubmit: (input: AlbumInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const id = useId();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [date, setDate] = useState(initial?.activity_date ?? todayWib());
  const [newsId, setNewsId] = useState(initial?.news_id ? String(initial.news_id) : "");
  const [news, setNews] = useState<NewsOption[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 50 berita terakhir diubah; berita yang sedang tertaut tetap jadi pilihan walau lebih lama.
  useEffect(() => {
    api<Paged<AdminNewsItem>>("/admin/news?per_page=50").then(
      (r) => {
        const options = r.data.map((n) => ({ id: n.id, title: n.title }));
        if (initial?.news_id && initial.news_title && !options.some((o) => o.id === initial.news_id)) {
          options.unshift({ id: initial.news_id, title: initial.news_title });
        }
        setNews(options);
      },
      () => setNews([]),
    );
  }, [initial?.news_id, initial?.news_title]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return setError("Judul album wajib diisi.");
    if (!date) return setError("Tanggal kegiatan wajib diisi.");
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ title: title.trim(), activity_date: date, news_id: newsId ? Number(newsId) : null });
    } catch (err) {
      setError(message(err, "Gagal menyimpan album."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mt-3 space-y-5">
      <div>
        <label htmlFor={`${id}-judul`} className="font-semibold">
          Judul album
        </label>
        <input id={`${id}-judul`} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Sparring vs Kampus Contoh" className={fieldClass} />
      </div>
      <div className="grid gap-4 sm:grid-cols-[220px_1fr]">
        <div>
          <label htmlFor={`${id}-tanggal`} className="font-semibold">
            Tanggal kegiatan
          </label>
          <input id={`${id}-tanggal`} type="date" value={date} onChange={(e) => setDate(e.target.value)} className={fieldClass} />
        </div>
        <div>
          <label htmlFor={`${id}-berita`} className="font-semibold">
            Berita terkait <span className="font-normal text-abu">(boleh kosong)</span>
          </label>
          <select id={`${id}-berita`} value={newsId} onChange={(e) => setNewsId(e.target.value)} disabled={news === null} className={fieldClass}>
            <option value="">{news === null ? "Memuat berita…" : "Tanpa berita"}</option>
            {news?.map((n) => (
              <option key={n.id} value={n.id}>
                {n.title}
              </option>
            ))}
          </select>
          <p className="mt-1 text-[14px] text-abu">Tautan ke berita tampil di halaman album setelah beritanya terbit.</p>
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
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={busy} className="rounded-lg px-4 py-2.5 font-semibold text-abu hover:text-arang">
            Batal
          </button>
        )}
      </div>
    </form>
  );
}
