"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { ApiError, sendComment } from "@/lib/api";

const fieldClass = "block w-full bg-transparent text-[16px] outline-none placeholder:text-abu";

/** Formulir komentar berupa balon kata kosong bergaris putus-putus. Komentar langsung tampil; pengurus bisa menyembunyikan yang tidak pantas. */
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
    <form onSubmit={submit} noValidate className="mt-8">
      <div className="relative rounded-[22px] border-[3px] border-dashed border-arang bg-white px-5 py-3 focus-within:border-solid focus-within:shadow-[4px_4px_0_var(--color-arang)]">
        <label htmlFor={`${id}-isi`} className="sr-only">
          Komentar
        </label>
        <textarea id={`${id}-isi`} value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} rows={3} placeholder="Tulis komentarmu…" className={`${fieldClass} min-h-16 resize-y text-[17px] leading-relaxed`} />
        {body.length > 800 && <span className="block text-right text-[13px] text-abu">{body.length}/1000</span>}
        <span aria-hidden="true" className="absolute -bottom-[19px] left-8 h-0 w-0 border-x-[11px] border-t-[18px] border-x-transparent border-t-arang" />
        <span aria-hidden="true" className="absolute -bottom-[12px] left-[35px] h-0 w-0 border-x-[8px] border-t-[13px] border-x-transparent border-t-white" />
      </div>
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={`${id}-web`}>Jangan diisi</label>
        <input id={`${id}-web`} tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3 pl-4">
        <label htmlFor={`${id}-nama`} className="sr-only">
          Nama
        </label>
        <input id={`${id}-nama`} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" placeholder="Namamu" className="min-h-11 min-w-0 flex-1 border-b-[3px] border-arang bg-transparent px-1 text-[16px] font-bold outline-none placeholder:font-normal placeholder:text-abu focus:border-merah sm:max-w-[280px]" />
        <button type="submit" disabled={state.kind === "sending" || body.trim().length === 0} className="min-h-11 border-[3px] border-arang bg-merah px-6 font-bold text-white shadow-[3px_3px_0_var(--color-arang)] transition hover:-translate-y-0.5 disabled:opacity-40 disabled:hover:translate-y-0">
          {state.kind === "sending" ? "Mengirim…" : "Kirim"}
        </button>
      </div>
      <div aria-live="polite" className="pl-4">
        {state.kind === "sent" && <p className="mt-2 text-[15px] font-semibold text-[#1d5b2a]">Komentarmu sudah tampil.</p>}
        {state.kind === "error" && (
          <p role="alert" className="mt-2 text-[15px] font-semibold text-merah">
            {state.text}
          </p>
        )}
      </div>
    </form>
  );
}
