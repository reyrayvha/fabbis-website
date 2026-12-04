"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { NoAccess, useAdmin } from "@/components/admin/admin-shell";
import { ApiError, IMAGE_TYPES, MAX_UPLOAD_BYTES, adminAlbums, canAccess, uploadMedia } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { AdminAlbum, AdminAlbumPhoto } from "@/lib/types";
import { AlbumForm, fieldClass, message } from "../album-form";

type State = { kind: "loading" } | { kind: "ready"; album: AdminAlbum } | { kind: "missing" } | { kind: "error"; message: string };
type Notice = { ok: boolean; text: string } | null;

const MAX_PHOTOS = 100;

export function AlbumEditor() {
  const admin = useAdmin();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const fresh = useSearchParams().get("pesan") === "baru";
  const id = Number(params.id);
  const valid = Number.isInteger(id) && id > 0;
  const [state, setState] = useState<State>(valid ? { kind: "loading" } : { kind: "missing" });
  const [editingInfo, setEditingInfo] = useState(false);
  const [notice, setNotice] = useState<Notice>(fresh ? { ok: true, text: "Album dibuat. Tambahkan foto supaya tampil di situs." } : null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      adminAlbums.get(id).then(
        (album) => setState({ kind: "ready", album }),
        (err) => {
          if (err instanceof ApiError && err.status === 404) setState({ kind: "missing" });
          else setState({ kind: "error", message: message(err, "Gagal memuat album.") });
        },
      ),
    [id],
  );

  useEffect(() => {
    if (valid) load();
  }, [load, valid]);

  // Pesan "album dibuat" cukup sekali: hapus `?pesan=baru` supaya tidak muncul lagi saat dimuat ulang.
  useEffect(() => {
    if (fresh) router.replace(`/admin/galeri/${id}`, { scroll: false });
  }, [fresh, id, router]);

  if (!canAccess(admin.role)) return <NoAccess />;
  if (state.kind === "loading") return <p className="text-abu">Memuat album…</p>;
  if (state.kind === "missing")
    return (
      <div className="max-w-[560px] rounded-[14px] border-2 border-garis p-6">
        <h1 className="display text-[36px]">Album tidak ditemukan</h1>
        <p className="mt-2 text-abu">Mungkin sudah dihapus.</p>
        <Link href="/admin/galeri" className="mt-4 inline-block font-semibold text-merah underline">
          Kembali ke daftar album
        </Link>
      </div>
    );
  if (state.kind === "error")
    return (
      <p role="alert" className="max-w-[560px] rounded-[14px] border-2 border-merah bg-blush p-5 font-semibold">
        {state.message}
      </p>
    );

  const album = state.album;
  const setAlbum = (a: AdminAlbum) => setState({ kind: "ready", album: a });

  /** Jalankan satu aksi foto, lalu muat ulang album. */
  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    setNotice(null);
    try {
      await action();
      await load();
      setNotice({ ok: true, text: done });
    } catch (err) {
      setNotice({ ok: false, text: message(err, "Gagal menyimpan. Coba lagi.") });
    } finally {
      setBusy(false);
    }
  }

  function move(index: number, delta: number) {
    const ids = album.photos.map((p) => p.media_id);
    const [moved] = ids.splice(index, 1);
    ids.splice(index + delta, 0, moved);
    setBusy(true);
    setNotice(null);
    adminAlbums
      .setOrder(album.id, ids)
      .then(
        (a) => {
          setAlbum(a);
          setNotice({ ok: true, text: index + delta === 0 ? "Urutan tersimpan. Foto ini sekarang jadi sampul." : "Urutan tersimpan." });
        },
        (err) => setNotice({ ok: false, text: message(err, "Gagal mengubah urutan.") }),
      )
      .finally(() => setBusy(false));
  }

  async function removeAlbum() {
    if (!window.confirm(`Hapus album "${album.title}"? Album hilang dari situs. File fotonya tetap tersimpan di server.`)) return;
    setBusy(true);
    try {
      await adminAlbums.remove(album.id);
      router.push("/admin/galeri");
    } catch (err) {
      setNotice({ ok: false, text: message(err, "Gagal menghapus album.") });
      setBusy(false);
    }
  }

  return (
    <div className="max-w-[980px]">
      <Link href="/admin/galeri" className="font-semibold text-abu hover:text-arang">
        ← Semua album
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="display text-[44px] leading-none">{album.title}</h1>
          <p className="mt-2 text-abu">
            {formatDate(album.activity_date)} · {album.photo_count} foto
            {album.news_title && <> · Berita: {album.news_title}</>}
          </p>
          <p className="mt-1 text-[15px]">
            {album.photo_count > 0 ? (
              <Link href={`/galeri/${album.slug}`} target="_blank" className="font-semibold text-merah underline">
                Lihat di situs
              </Link>
            ) : (
              <span className="rounded-md bg-garis px-2 py-0.5 text-[13px] font-semibold">Belum tampil di situs</span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!editingInfo && (
            <button type="button" onClick={() => setEditingInfo(true)} className="rounded-lg border-2 border-arang px-4 py-2 font-semibold transition-colors hover:bg-blush">
              Ubah info album
            </button>
          )}
          <button type="button" onClick={removeAlbum} disabled={busy} className="rounded-lg px-4 py-2 font-semibold text-abu hover:text-merah disabled:opacity-60">
            Hapus album
          </button>
        </div>
      </div>

      {editingInfo && (
        <div className="mt-6 rounded-[14px] border-2 border-arang p-5">
          <h2 className="display text-[30px]">Info album</h2>
          <AlbumForm
            initial={{ title: album.title, activity_date: album.activity_date, news_id: album.news_id, news_title: album.news_title }}
            submitLabel="Simpan"
            onCancel={() => setEditingInfo(false)}
            onSubmit={async (input) => {
              setAlbum(await adminAlbums.update(album.id, input));
              setEditingInfo(false);
              setNotice({ ok: true, text: "Info album tersimpan." });
            }}
          />
        </div>
      )}

      <div aria-live="polite" className="mt-4">
        {notice && <p className={`rounded-lg px-4 py-3 font-semibold ${notice.ok ? "bg-[#eaf6ec] text-[#1d5b2a]" : "bg-blush text-merah"}`}>{notice.text}</p>}
      </div>

      <PhotoUploader
        album={album}
        disabled={busy}
        onBusy={setBusy}
        onDone={async (text, ok) => {
          await load();
          setNotice({ ok, text });
        }}
      />

      {album.photos.length > 0 && (
        <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {album.photos.map((p, i) => (
            <PhotoCard
              key={p.media_id}
              photo={p}
              index={i}
              total={album.photos.length}
              disabled={busy}
              onMove={(delta) => move(i, delta)}
              onCaption={(caption) => run(() => adminAlbums.setCaption(album.id, p.media_id, caption), "Keterangan tersimpan.")}
              onRemove={() => {
                if (!window.confirm(`Lepas foto ${i + 1} dari album? File fotonya tetap tersimpan di server.`)) return;
                run(() => adminAlbums.removePhoto(album.id, p.media_id), "Foto dilepas dari album.");
              }}
            />
          ))}
        </ol>
      )}
    </div>
  );
}

/** Pilih beberapa foto sekaligus; diunggah satu per satu lalu ditambahkan ke album. */
function PhotoUploader({
  album,
  disabled,
  onBusy,
  onDone,
}: {
  album: AdminAlbum;
  disabled: boolean;
  onBusy: (busy: boolean) => void;
  onDone: (text: string, ok: boolean) => Promise<void>;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const room = MAX_PHOTOS - album.photo_count;

  async function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    const accepted = IMAGE_TYPES.split(",");
    const valid = files.filter((f) => accepted.includes(f.type) && f.size <= MAX_UPLOAD_BYTES).slice(0, room);
    const skipped = files.length - valid.length;

    onBusy(true);
    let added = 0;
    let failed = 0;
    for (const [i, file] of valid.entries()) {
      setProgress(`Mengunggah foto ${i + 1} dari ${valid.length}…`);
      try {
        const up = await uploadMedia(file);
        await adminAlbums.addPhoto(album.id, up.id);
        added++;
      } catch {
        failed++;
      }
    }
    setProgress(null);
    onBusy(false);

    const parts = [`${added} foto ditambahkan.`];
    if (skipped > 0) parts.push(`${skipped} dilewati (bukan JPEG/PNG/WebP, lebih dari 5 MB, atau album penuh).`);
    if (failed > 0) parts.push(`${failed} gagal diunggah, coba lagi.`);
    await onDone(parts.join(" "), failed === 0 && skipped === 0);
  }

  return (
    <div className="mt-6 rounded-[14px] border-2 border-dashed border-garis p-5">
      <p id={`${id}-label`} className="font-semibold">
        Tambah foto
      </p>
      <p id={`${id}-help`} className="text-[14px] text-abu">
        Boleh pilih beberapa sekaligus. JPEG, PNG, atau WebP, maksimal 5 MB per foto, sampai {MAX_PHOTOS} foto per album. Foto baru masuk di urutan terakhir.
      </p>
      <input ref={input} id={id} type="file" multiple accept={IMAGE_TYPES} onChange={onFiles} className="sr-only" aria-labelledby={`${id}-label`} aria-describedby={`${id}-help`} />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={disabled || room <= 0}
          className="rounded-lg bg-merah px-5 py-2.5 font-semibold text-white transition-colors hover:bg-merah-tua disabled:opacity-60"
        >
          {room <= 0 ? "Album sudah penuh" : "Pilih foto"}
        </button>
        <span aria-live="polite" className="font-semibold">
          {progress}
        </span>
      </div>
    </div>
  );
}

function PhotoCard({
  photo,
  index,
  total,
  disabled,
  onMove,
  onCaption,
  onRemove,
}: {
  photo: AdminAlbumPhoto;
  index: number;
  total: number;
  disabled: boolean;
  onMove: (delta: number) => void;
  onCaption: (caption: string | null) => void;
  onRemove: () => void;
}) {
  const id = useId();
  const [caption, setCaption] = useState(photo.caption ?? "");
  const changed = caption.trim() !== (photo.caption ?? "");
  const small = "rounded-lg border-2 border-garis px-3 py-1.5 text-[14px] font-semibold transition-colors hover:border-arang disabled:opacity-40";

  return (
    <li className="overflow-hidden rounded-[14px] border-2 border-garis">
      <div className="relative aspect-[4/3] bg-foto-muda">
        <Image src={photo.url} alt={photo.caption ?? `Foto ${index + 1}`} fill sizes="(max-width: 640px) 100vw, 320px" className="object-cover" unoptimized />
        <span className="absolute top-2 left-2 rounded-md bg-arang px-2 py-0.5 text-[13px] font-semibold text-white">{index === 0 ? "1 · Sampul" : index + 1}</span>
      </div>
      <div className="space-y-3 p-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onCaption(caption.trim() || null);
          }}
        >
          <label htmlFor={`${id}-ket`} className="text-[14px] font-semibold">
            Keterangan <span className="font-normal text-abu">(boleh kosong)</span>
          </label>
          <div className="flex gap-2">
            <input id={`${id}-ket`} value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={200} className={`${fieldClass} !mt-1 !py-2 text-[15px]`} />
            {changed && (
              <button type="submit" disabled={disabled} className="mt-1 shrink-0 rounded-lg bg-arang px-3 text-[14px] font-semibold text-white disabled:opacity-60">
                Simpan
              </button>
            )}
          </div>
        </form>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" className={small} disabled={disabled || index === 0} onClick={() => onMove(-1)} aria-label={`Geser foto ${index + 1} ke depan`}>
            ← Depan
          </button>
          <button type="button" className={small} disabled={disabled || index === total - 1} onClick={() => onMove(1)} aria-label={`Geser foto ${index + 1} ke belakang`}>
            Belakang →
          </button>
          {index > 0 && (
            <button type="button" className={small} disabled={disabled} onClick={() => onMove(-index)}>
              Jadikan sampul
            </button>
          )}
          <button type="button" disabled={disabled} onClick={onRemove} className="ml-auto rounded-lg px-2 py-1.5 text-[14px] font-semibold text-abu hover:text-merah disabled:opacity-40">
            Lepas
          </button>
        </div>
      </div>
    </li>
  );
}
