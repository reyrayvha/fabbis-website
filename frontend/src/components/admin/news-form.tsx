"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { StatusBadge } from "@/components/admin/status-badge";
import { ApiError, MAX_UPLOAD_BYTES, adminNews, uploadMedia } from "@/lib/api";
import { useFileDrop } from "./file-drop";
import { formatDateTime, paragraphs } from "@/lib/format";
import {
  ACTIVITY_STATUS_LABEL,
  type ActivityStatus,
  type AdminNews,
  NEWS_TYPE_LABEL,
  type NewsInput,
  type NewsType,
  type PublishStatus,
} from "@/lib/types";

const TYPES: NewsType[] = ["umum", "lomba", "sparring"];
const ACTIVITY: ActivityStatus[] = ["direncanakan", "berlangsung", "selesai"];
const ACCEPT = "image/jpeg,image/png,image/webp";

const fieldClass =
  "mt-1.5 block w-full rounded-lg border-2 border-garis bg-white px-3.5 py-3 text-[17px] outline-none transition-colors focus:border-arang aria-[invalid=true]:border-merah";

type Cover = { id: number; url: string } | null;

/** Formulir berita baru (tanpa `news`) atau ubah berita (dengan `news`). */
export function NewsForm({ news }: { news?: AdminNews }) {
  const router = useRouter();
  const [title, setTitle] = useState(news?.title ?? "");
  const [body, setBody] = useState(news?.body ?? "");
  const [type, setType] = useState<NewsType>(news?.type ?? "umum");
  const [activity, setActivity] = useState<ActivityStatus | null>(news?.activity_status ?? null);
  const [cover, setCover] = useState<Cover>(news?.cover_id && news.cover_url ? { id: news.cover_id, url: news.cover_url } : null);
  const [saved, setSaved] = useState<AdminNews | undefined>(news);
  const [busy, setBusy] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const status: PublishStatus = saved?.status ?? "draf";
  const needsActivity = type !== "umum";

  function chooseType(next: NewsType) {
    setType(next);
    // Berita umum tidak memakai status kegiatan; lomba dan sparring wajib.
    if (next === "umum") setActivity(null);
    else if (!activity) setActivity("direncanakan");
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) uploadCover(file);
  }

  async function uploadCover(file: File) {
    setError(null);
    if (!ACCEPT.split(",").includes(file.type)) {
      setError("Foto harus berupa JPEG, PNG, atau WebP.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError("Foto maksimal 5 MB. Kecilkan dulu lalu coba lagi.");
      return;
    }
    setUploading(true);
    try {
      const up = await uploadMedia(file);
      setCover({ id: up.id, url: up.url });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Foto gagal diunggah.");
    } finally {
      setUploading(false);
    }
  }

  function validate(): string | null {
    if (!title.trim()) return "Judul wajib diisi.";
    if (title.trim().length > 200) return "Judul maksimal 200 karakter.";
    if (!body.trim()) return "Isi berita wajib diisi.";
    if (needsActivity && !activity) return "Pilih status kegiatan untuk berita lomba atau sparring.";
    return null;
  }

  async function save(nextStatus: PublishStatus, label: string, doneMessage: string) {
    const problem = validate();
    if (problem) {
      setError(problem);
      setNotice(null);
      return;
    }
    const input: NewsInput = {
      title: title.trim(),
      body,
      type,
      activity_status: needsActivity ? activity : null,
      cover_id: cover?.id ?? null,
      status: nextStatus,
    };
    setBusy(label);
    setError(null);
    setNotice(null);
    try {
      if (saved) {
        const updated = await adminNews.update(saved.id, input);
        setSaved(updated);
        setNotice(doneMessage);
      } else {
        const created = await adminNews.create(input);
        router.replace(`/admin/berita/${created.id}?pesan=${nextStatus === "terbit" ? "terbit" : "draf"}`);
        return;
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menyimpan. Coba lagi.");
    }
    setBusy(null);
  }

  async function remove() {
    if (!saved) return;
    if (!window.confirm(`Hapus berita "${saved.title}"? Berita hilang dari situs dan dari daftar admin.`)) return;
    setBusy("hapus");
    setError(null);
    try {
      await adminNews.remove(saved.id);
      router.replace("/admin/berita");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menghapus. Coba lagi.");
      setBusy(null);
    }
  }

  const disabled = busy !== null || uploading;
  const coverDrop = useFileDrop((files) => uploadCover(files[0]), disabled);
  const paragraphCount = paragraphs(body).length;

  return (
    <div className="max-w-[820px]">
      <Link href="/admin/berita" className="text-[15px] font-semibold text-abu hover:text-arang">
        ← Semua berita
      </Link>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="display text-[44px]">{saved ? "Ubah berita" : "Tulis berita"}</h1>
        {saved && <StatusBadge status={status} />}
      </div>
      {saved && (
        <p className="mt-1 text-[14px] text-abu">
          {saved.published_at ? `Terbit ${formatDateTime(saved.published_at)}. ` : ""}
          Terakhir diubah {formatDateTime(saved.updated_at)}.
          {saved.status === "terbit" && (
            <>
              {" "}
              <Link href={`/berita/${saved.slug}`} target="_blank" className="font-semibold text-merah underline">
                Lihat di situs
              </Link>
            </>
          )}
        </p>
      )}

      <form onSubmit={(e) => e.preventDefault()} noValidate className="mt-8 space-y-7">
        <div>
          <label htmlFor="judul" className="font-semibold">
            Judul
          </label>
          <input id="judul" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} className={fieldClass} required />
        </div>

        <fieldset>
          <legend className="font-semibold">Jenis berita</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {TYPES.map((t) => (
              <label key={t} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-2 border-garis px-4 has-checked:border-arang has-checked:bg-arang has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-emas">
                <input type="radio" name="jenis" value={t} checked={type === t} onChange={() => chooseType(t)} className="sr-only" />
                <span className="font-semibold">{NEWS_TYPE_LABEL[t]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {needsActivity && (
          <fieldset>
            <legend className="font-semibold">Status kegiatan</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {ACTIVITY.map((a) => (
                <label key={a} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-2 border-garis px-4 has-checked:border-merah has-checked:bg-merah has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-emas">
                  <input type="radio" name="kegiatan" value={a} checked={activity === a} onChange={() => setActivity(a)} className="sr-only" />
                  <span className="font-semibold">{ACTIVITY_STATUS_LABEL[a]}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <div>
          <span id="sampul-label" className="font-semibold">
            Foto sampul
          </span>
          <p id="sampul-bantuan" className="text-[14px] text-abu">
            Boleh kosong. JPEG, PNG, atau WebP, maksimal 5 MB. Paling bagus mendatar (lebar).
          </p>
          <div {...coverDrop.props} className={`mt-2 flex flex-wrap items-start gap-4 rounded-[16px] outline-2 outline-offset-4 transition-colors ${coverDrop.over ? "bg-blush outline-merah outline-dashed" : "outline-transparent"}`}>
            {cover ? (
              <div className="relative aspect-[16/9] w-full max-w-[360px] overflow-hidden rounded-[14px] bg-foto">
                <Image src={cover.url} alt="Pratinjau foto sampul" fill sizes="360px" className="object-cover" unoptimized />
              </div>
            ) : (
              <div className="grid aspect-[16/9] w-full max-w-[360px] place-items-center rounded-[14px] border-2 border-dashed border-garis text-[14px] text-abu">
                {coverDrop.over ? "Lepas di sini" : "Seret foto ke sini"}
              </div>
            )}
            <div className="flex flex-col gap-2">
              <input ref={fileInput} type="file" accept={ACCEPT} onChange={onFile} className="sr-only" id="sampul" aria-labelledby="sampul-label" aria-describedby="sampul-bantuan" />
              <button type="button" onClick={() => fileInput.current?.click()} disabled={disabled} className="rounded-lg border-2 border-arang px-4 py-2.5 font-semibold transition-colors hover:bg-blush disabled:opacity-60">
                {uploading ? "Mengunggah…" : cover ? "Ganti foto" : "Pilih foto"}
              </button>
              {cover && (
                <button type="button" onClick={() => setCover(null)} disabled={disabled} className="rounded-lg px-4 py-2 font-semibold text-merah hover:underline disabled:opacity-60">
                  Lepas foto
                </button>
              )}
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="isi" className="font-semibold">
            Isi berita
          </label>
          <p id="isi-bantuan" className="text-[14px] text-abu">
            Tekan Enter dua kali untuk memulai paragraf baru.
            {paragraphCount > 0 && ` Sekarang ${paragraphCount} paragraf.`}
          </p>
          <textarea id="isi" value={body} onChange={(e) => setBody(e.target.value)} rows={14} aria-describedby="isi-bantuan" className={`${fieldClass} leading-relaxed`} required />
        </div>

        <div aria-live="polite">
          {error && (
            <p role="alert" className="rounded-lg bg-blush px-4 py-3 font-semibold text-merah">
              {error}
            </p>
          )}
          {notice && <p className="rounded-lg bg-[#eaf6ec] px-4 py-3 font-semibold text-[#1d5b2a]">{notice}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t-2 border-garis pt-6">
          {status === "terbit" ? (
            <>
              <button type="button" disabled={disabled} onClick={() => save("terbit", "simpan", "Perubahan tersimpan dan sudah tampil di situs.")} className="rounded-lg bg-merah px-5 py-3 font-semibold text-white transition-colors hover:bg-merah-tua disabled:opacity-60">
                {busy === "simpan" ? "Menyimpan…" : "Simpan perubahan"}
              </button>
              <button type="button" disabled={disabled} onClick={() => save("arsip", "arsip", "Berita diarsipkan dan tidak tampil lagi di situs.")} className="rounded-lg border-2 border-arang px-5 py-2.5 font-semibold transition-colors hover:bg-blush disabled:opacity-60">
                {busy === "arsip" ? "Mengarsipkan…" : "Arsipkan"}
              </button>
            </>
          ) : (
            <>
              <button type="button" disabled={disabled} onClick={() => save("terbit", "terbit", "Berita terbit dan sudah tampil di situs.")} className="rounded-lg bg-merah px-5 py-3 font-semibold text-white transition-colors hover:bg-merah-tua disabled:opacity-60">
                {busy === "terbit" ? "Menerbitkan…" : status === "arsip" ? "Terbitkan lagi" : "Terbitkan"}
              </button>
              <button type="button" disabled={disabled} onClick={() => save(status, "simpan", status === "arsip" ? "Perubahan tersimpan. Berita masih diarsipkan." : "Draf tersimpan. Belum tampil di situs.")} className="rounded-lg border-2 border-arang px-5 py-2.5 font-semibold transition-colors hover:bg-blush disabled:opacity-60">
                {busy === "simpan" ? "Menyimpan…" : status === "arsip" ? "Simpan" : "Simpan draf"}
              </button>
            </>
          )}
          {saved && (
            <button type="button" disabled={disabled} onClick={remove} className="ml-auto rounded-lg px-4 py-2.5 font-semibold text-merah hover:underline disabled:opacity-60">
              {busy === "hapus" ? "Menghapus…" : "Hapus berita"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
