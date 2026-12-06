"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { ApiError, sendComment } from "@/lib/api";
import { initials } from "@/lib/format";

const fieldClass = "block w-full bg-transparent text-[16px] outline-none placeholder:text-abu";

/**
 * Formulir komentar dengan pola yang sama seperti komentar: avatar (inisial dari nama yang diketik), lalu satu balon
 * bergaris putus-putus berisi nama, komentar, dan tombol Kirim. Komentar langsung tampil; pengurus bisa menghapusnya.
 */
export function CommentForm({ slug }: { slug: string }) {
  const id = useId();
  const router = useRouter();
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  // Jebakan bot: tersembunyi dari pengunjung dan pembaca layar, hanya bot yang mengisinya.
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<{ kind: "idle" | "sending" | "sent" } | { kind: "error"; text: string }>({ kind: "idle" });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) return setState({ kind: "error", text: "Nama minimal 2 karakter." });
    if (body.trim().length < 2) return setState({ kind: "error", text: "Komentar minimal 2 karakter." });
    setState({ kind: "sending" });
    try {
      await sendComment(slug, { author_name: name, body, website });
      setName("");
      setBody("");
      setState({ kind: "sent" });
      // Muat ulang daftar komentar dari server supaya komentar baru langsung terlihat.
      router.refresh();
    } catch (err) {
      setState({ kind: "error", text: err instanceof ApiError ? err.message : "Komentar gagal dikirim. Coba lagi." });
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mt-10 flex items-start gap-3 sm:gap-4">
      <span aria-hidden="true" className="display grid size-11 shrink-0 place-items-center rounded-full border-[3px] border-dashed border-arang bg-white text-[18px] text-arang">
        {initials(name) || "?"}
      </span>
      <div className="min-w-0 flex-1">
      <div className="relative ml-2 rounded-[18px] border-[3px] border-dashed border-arang bg-white px-4 pt-2 pb-3 focus-within:border-solid focus-within:shadow-[4px_4px_0_var(--color-arang)]">
        <span aria-hidden="true" className="absolute top-2 -left-[17px] h-0 w-0 border-y-[9px] border-r-[15px] border-y-transparent border-r-arang" />
        <span aria-hidden="true" className="absolute top-[13px] -left-[10px] h-0 w-0 border-y-[6px] border-r-[10px] border-y-transparent border-r-white" />
        <label htmlFor={`${id}-nama`} className="sr-only">
          Nama
        </label>
        <input id={`${id}-nama`} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" placeholder="Namamu" className="min-h-10 w-full border-b-2 border-garis bg-transparent text-[16px] font-bold outline-none placeholder:font-normal placeholder:text-abu focus:border-merah" />
        <label htmlFor={`${id}-isi`} className="sr-only">
          Komentar
        </label>
        <textarea id={`${id}-isi`} value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} rows={3} placeholder="Tulis komentarmu…" className={`${fieldClass} mt-2 min-h-20 resize-y text-[17px] leading-relaxed`} />
        <div className="mt-2 flex items-center justify-end gap-3">
          {body.length > 800 && <span className="text-[13px] text-abu">{body.length}/1000</span>}
          <button type="submit" disabled={state.kind === "sending" || body.trim().length === 0} className="min-h-11 border-[3px] border-arang bg-merah px-6 font-bold text-white shadow-[3px_3px_0_var(--color-arang)] transition hover:-translate-y-0.5 disabled:opacity-40 disabled:hover:translate-y-0">
            {state.kind === "sending" ? "Mengirim…" : "Kirim"}
          </button>
        </div>
      </div>
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={`${id}-web`}>Jangan diisi</label>
        <input id={`${id}-web`} tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>
      <div aria-live="polite" className="pl-3">
        {state.kind === "sent" && <p className="mt-2 text-[15px] font-semibold text-[#1d5b2a]">Komentarmu sudah tampil.</p>}
        {state.kind === "error" && (
          <p role="alert" className="mt-2 text-[15px] font-semibold text-merah">
            {state.text}
          </p>
        )}
      </div>
      </div>
    </form>
  );
}
