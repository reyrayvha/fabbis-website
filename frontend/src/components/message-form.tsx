"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ApiError, sendMessage } from "@/lib/api";
import { FILL_MESSAGE_EVENT, type FillMessageDetail } from "./alumni-join";

const MAX_BYTES = 5 * 1024 * 1024;
const lineClass =
  "min-h-11 min-w-0 border-b-[3px] border-arang bg-transparent px-1 text-[16px] font-bold outline-none placeholder:font-normal placeholder:text-abu focus:border-merah";

/** Formulir pesan dan kesan: balon kata kosong, nama, angkatan, dan foto profil opsional. Pesan langsung tampil. */
export function MessageForm() {
  const id = useId();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [cohort, setCohort] = useState("");
  const [message, setMessage] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  // Jebakan bot: tersembunyi dari pengunjung dan pembaca layar, hanya bot yang mengisinya.
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<{ kind: "idle" | "sending" | "sent" } | { kind: "error"; text: string }>({ kind: "idle" });

  // Alamat pratinjau (blob:) dilepas saat foto diganti, dihapus, atau formulir ditutup.
  const previewRef = useRef<string | null>(null);
  function showPreview(file: File | null) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = file ? URL.createObjectURL(file) : null;
    setPreview(previewRef.current);
  }
  useEffect(() => () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
  }, []);

  // Dari formulir jaringan alumni: nama dan angkatan diisikan, lalu kursor ke kotak pesan.
  useEffect(() => {
    const fill = (e: Event) => {
      const { name, cohort } = (e as CustomEvent<FillMessageDetail>).detail;
      setName(name);
      setCohort(cohort);
      document.getElementById(`${id}-pesan`)?.focus({ preventScroll: true });
    };
    window.addEventListener(FILL_MESSAGE_EVENT, fill);
    return () => window.removeEventListener(FILL_MESSAGE_EVENT, fill);
  }, [id]);

  function pick(file: File | undefined) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setState({ kind: "error", text: "Foto harus berupa JPG, PNG, atau WebP." });
    } else if (file.size > MAX_BYTES) {
      setState({ kind: "error", text: "Foto maksimal 5 MB." });
    } else {
      setPhoto(file);
      showPreview(file);
      setState({ kind: "idle" });
      return;
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  function clearPhoto() {
    setPhoto(null);
    showPreview(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (message.trim().length < 10) return setState({ kind: "error", text: "Pesan minimal 10 karakter." });
    if (name.trim().length < 2) return setState({ kind: "error", text: "Nama minimal 2 karakter." });
    const form = new FormData();
    form.append("full_name", name);
    form.append("cohort_year", cohort);
    form.append("message", message);
    form.append("website", website);
    if (photo) form.append("photo", photo);
    setState({ kind: "sending" });
    try {
      await sendMessage(form);
      setName("");
      setCohort("");
      setMessage("");
      clearPhoto();
      setState({ kind: "sent" });
      router.refresh();
    } catch (err) {
      setState({ kind: "error", text: err instanceof ApiError ? err.message : "Pesan gagal dikirim. Coba lagi." });
    }
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-[640px]">
      <div className="relative rounded-[22px] border-[3px] border-dashed border-arang bg-white px-5 py-3 focus-within:border-solid focus-within:shadow-[4px_4px_0_var(--color-arang)]">
        <label htmlFor={`${id}-pesan`} className="sr-only">
          Pesan dan kesan
        </label>
        <textarea id={`${id}-pesan`} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={280} rows={3} placeholder="Tulis pesan dan kesanmu untuk FABBIS…" className="block min-h-16 w-full resize-y bg-transparent text-[17px] leading-relaxed outline-none placeholder:text-abu" />
        {message.length > 200 && <span className="block text-right text-[13px] text-abu">{message.length}/280</span>}
        <span aria-hidden="true" className="absolute -bottom-[19px] left-8 h-0 w-0 border-x-[11px] border-t-[18px] border-x-transparent border-t-arang" />
        <span aria-hidden="true" className="absolute -bottom-[12px] left-[35px] h-0 w-0 border-x-[8px] border-t-[13px] border-x-transparent border-t-white" />
      </div>
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={`${id}-web`}>Jangan diisi</label>
        <input id={`${id}-web`} tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3 pl-2">
        {/* Foto profil: lingkaran yang bisa diklik; tanpa foto tampil inisial di situs. */}
        <div className="flex items-center gap-2">
          <label htmlFor={`${id}-foto`} className="relative grid size-14 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-full border-[3px] border-dashed border-arang bg-blush text-[12px] font-bold leading-tight text-center transition hover:bg-emas has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-emas">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element -- pratinjau lokal (blob:), bukan gambar dari server
              <img src={preview} alt="Foto yang dipilih" className="absolute inset-0 size-full object-cover" />
            ) : (
              <span>+ Foto</span>
            )}
            <span className="sr-only">Foto profil (opsional)</span>
          </label>
          <input ref={fileRef} id={`${id}-foto`} type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => pick(e.target.files?.[0])} className="sr-only" />
          {photo && (
            <button type="button" onClick={clearPhoto} className="min-h-11 px-2 text-[14px] font-semibold text-abu underline hover:text-merah">
              Hapus foto
            </button>
          )}
        </div>
        <label htmlFor={`${id}-nama`} className="sr-only">
          Nama
        </label>
        <input id={`${id}-nama`} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" placeholder="Namamu" className={`${lineClass} flex-1 sm:max-w-[240px]`} />
        <label htmlFor={`${id}-angkatan`} className="sr-only">
          Angkatan (opsional)
        </label>
        <input id={`${id}-angkatan`} value={cohort} onChange={(e) => setCohort(e.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" placeholder="Angkatan" className={`${lineClass} w-28`} />
        <button type="submit" disabled={state.kind === "sending" || message.trim().length === 0} className="min-h-11 border-[3px] border-arang bg-merah px-6 font-bold text-white shadow-[3px_3px_0_var(--color-arang)] transition hover:-translate-y-0.5 disabled:opacity-40 disabled:hover:translate-y-0">
          {state.kind === "sending" ? "Mengirim…" : "Kirim"}
        </button>
      </div>
      <div aria-live="polite" className="pl-2">
        {state.kind === "sent" && <p className="mt-3 text-[15px] font-semibold text-[#1d5b2a]">Pesanmu sudah tampil. Terima kasih!</p>}
        {state.kind === "error" && (
          <p role="alert" className="mt-3 text-[15px] font-semibold text-merah">
            {state.text}
          </p>
        )}
      </div>
    </form>
  );
}
