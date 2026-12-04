"use client";

import { useState, useSyncExternalStore } from "react";

const noop = () => () => {};

/** Bagikan halaman (berita, album): menu bagikan bawaan ponsel bila ada, WhatsApp, dan salin tautan. */
export function ShareButtons({ title, heading = "Bagikan berita ini" }: { title: string; heading?: string }) {
  // Alamat halaman dan dukungan menu bagikan baru diketahui di browser.
  const url = useSyncExternalStore(noop, () => window.location.href, () => "");
  const canShare = useSyncExternalStore(noop, () => typeof navigator.share === "function", () => false);
  const [copied, setCopied] = useState<"ya" | "gagal" | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("ya");
    } catch {
      setCopied("gagal");
    }
  }

  const button =
    "inline-flex min-h-12 items-center gap-2 rounded-lg border-2 border-arang px-5 font-semibold transition-colors hover:bg-blush";

  return (
    <div>
      <p className="display text-[28px]">{heading}</p>
      <div className="mt-3 flex flex-wrap gap-2.5">
        {canShare && (
          <button type="button" onClick={() => navigator.share({ title, url }).catch(() => {})} className={`${button} border-merah bg-merah text-white hover:bg-merah-tua`}>
            Bagikan
          </button>
        )}
        <a href={`https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`} target="_blank" rel="noopener noreferrer" className={button}>
          WhatsApp
        </a>
        <button type="button" onClick={copy} className={button}>
          Salin tautan
        </button>
      </div>
      <p aria-live="polite" className="mt-2 min-h-[1.5em] text-[15px] text-abu">
        {copied === "ya" && "Tautan disalin."}
        {copied === "gagal" && `Tidak bisa menyalin otomatis. Salin dari sini: ${url}`}
      </p>
    </div>
  );
}
