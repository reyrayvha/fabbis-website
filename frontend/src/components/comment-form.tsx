"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { ApiError, sendComment } from "@/lib/api";

const fieldClass =
  "mt-1.5 block w-full rounded-lg border-2 border-garis bg-white px-3.5 py-2.5 text-[16px] outline-none transition-colors focus:border-arang";

/** Formulir komentar. Komentar langsung tampil; pengurus bisa menyembunyikan yang tidak pantas. */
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
    <form onSubmit={submit} noValidate className="mt-6 space-y-4 rounded-[14px] border-2 border-arang p-5">
      <h3 className="display text-[26px]">Tulis komentar</h3>
      <div>
        <label htmlFor={`${id}-nama`} className="font-semibold">Nama</label>
        <input id={`${id}-nama`} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" className={fieldClass} />
      </div>
      <div>
        <label htmlFor={`${id}-isi`} className="font-semibold">Komentar</label>
        <textarea id={`${id}-isi`} value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} rows={4} className={`${fieldClass} resize-y`} />
        <p className="mt-1 text-right text-[13px] text-abu">{body.length}/1000</p>
      </div>
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={`${id}-web`}>Jangan diisi</label>
        <input id={`${id}-web`} tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>
      <div aria-live="polite">
        {state.kind === "sent" && (
          <p className="rounded-lg bg-[#eaf6ec] px-4 py-3 font-semibold text-[#1d5b2a]">Terima kasih! Komentarmu sudah tampil.</p>
        )}
        {state.kind === "error" && (
          <p role="alert" className="rounded-lg bg-blush px-4 py-3 font-semibold text-merah">
            {state.text}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={state.kind === "sending"} className="rounded-lg bg-merah px-5 py-2.5 font-semibold text-white transition-colors hover:bg-merah-tua disabled:opacity-60">
          {state.kind === "sending" ? "Mengirim…" : "Kirim komentar"}
        </button>
        <p className="text-[14px] text-abu">Komentar langsung tampil. Jaga sopan santun: pengurus bisa menyembunyikan komentar yang tidak pantas.</p>
      </div>
    </form>
  );
}
