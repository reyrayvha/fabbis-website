"use client";

import Image from "next/image";
import { useId, useRef, useState } from "react";
import { ApiError, IMAGE_TYPES, MAX_UPLOAD_BYTES, uploadMedia } from "@/lib/api";
import { useFileDrop } from "./file-drop";

export type PickedPhoto = { id: number; url: string } | null;

/** Pilih (atau seret ke sini), unggah, dan lepas satu foto potret (4:5). Foto langsung diunggah saat dipilih. */
export function PhotoField({
  label,
  help,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  help: string;
  value: PickedPhoto;
  onChange: (photo: PickedPhoto) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) upload(file);
  }

  async function upload(file: File) {
    setError(null);
    if (!IMAGE_TYPES.split(",").includes(file.type)) return setError("Foto harus berupa JPEG, PNG, atau WebP.");
    if (file.size > MAX_UPLOAD_BYTES) return setError("Foto maksimal 5 MB. Kecilkan dulu lalu coba lagi.");
    setUploading(true);
    try {
      const up = await uploadMedia(file);
      onChange({ id: up.id, url: up.url });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Foto gagal diunggah.");
    } finally {
      setUploading(false);
    }
  }

  const drop = useFileDrop((files) => upload(files[0]), disabled || uploading);
  return (
    <div>
      <span id={`${id}-label`} className="font-semibold">
        {label}
      </span>
      <p id={`${id}-help`} className="text-[14px] text-abu">
        {help}
      </p>
      <div {...drop.props} className={`mt-2 flex flex-wrap items-start gap-4 rounded-[14px] outline-2 outline-offset-4 transition-colors ${drop.over ? "bg-blush outline-merah outline-dashed" : "outline-transparent"}`}>
        {value ? (
          <div className="relative aspect-[4/5] w-[120px] overflow-hidden rounded-[12px] bg-foto">
            <Image src={value.url} alt={`Pratinjau ${label.toLowerCase()}`} fill sizes="120px" className="object-cover" unoptimized />
          </div>
        ) : (
          <div className="grid aspect-[4/5] w-[120px] place-items-center rounded-[12px] border-2 border-dashed border-garis p-2 text-center text-[13px] text-abu">{drop.over ? "Lepas di sini" : "Seret foto ke sini"}</div>
        )}
        <div className="flex flex-col gap-2">
          <input ref={input} type="file" accept={IMAGE_TYPES} onChange={onFile} className="sr-only" id={id} aria-labelledby={`${id}-label`} aria-describedby={`${id}-help`} />
          <button type="button" onClick={() => input.current?.click()} disabled={disabled || uploading} className="rounded-lg border-2 border-arang px-4 py-2.5 font-semibold transition-colors hover:bg-blush disabled:opacity-60">
            {uploading ? "Mengunggah…" : value ? "Ganti foto" : "Pilih foto"}
          </button>
          {value && (
            <button type="button" onClick={() => onChange(null)} disabled={disabled || uploading} className="rounded-lg px-4 py-2 font-semibold text-abu hover:text-merah disabled:opacity-60">
              Lepas foto
            </button>
          )}
        </div>
      </div>
      <div aria-live="polite">{error && <p className="mt-2 font-semibold text-merah">{error}</p>}</div>
    </div>
  );
}
