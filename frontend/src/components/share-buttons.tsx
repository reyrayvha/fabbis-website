"use client";

import { useState, useSyncExternalStore } from "react";

const noop = () => () => {};

const BUTTON =
  "inline-flex min-h-11 items-center gap-2 border-[3px] border-arang bg-white px-4 font-bold shadow-[3px_3px_0_var(--color-arang)] transition hover:-translate-y-0.5 hover:bg-blush";

/** Bagikan halaman (berita, album) dalam satu baris komik: menu bagikan bawaan ponsel bila ada, WhatsApp, dan salin tautan. */
export function ShareButtons({ title, heading = "Bagikan berita ini", className = "" }: { title: string; heading?: string; className?: string }) {
  // Alamat halaman dan dukungan menu bagikan baru diketahui di browser.
  const url = useSyncExternalStore(noop, () => window.location.href, () => "");
  const canShare = useSyncExternalStore(noop, () => typeof navigator.share === "function", () => false);
  const [copied, setCopied] = useState<"ya" | "gagal" | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("ya");
      window.setTimeout(() => setCopied(null), 2500);
    } catch {
      setCopied("gagal");
    }
  }

  return (
    <div className={`komik blok bg-white px-5 py-4 ${className}`}>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <p className="display text-[24px] leading-none">{heading}</p>
        <div className="flex flex-wrap gap-2.5">
          {canShare && (
            <button type="button" onClick={() => navigator.share({ title, url }).catch(() => {})} className={`${BUTTON} bg-merah! text-white hover:bg-merah-tua!`}>
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3v12M7 8l5-5 5 5M5 14v5h14v-5" />
              </svg>
              Bagikan
            </button>
          )}
          <a href={`https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`} target="_blank" rel="noopener noreferrer" className={BUTTON}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="#1fa855">
              <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7a11.6 11.6 0 0 1-4.6-4.1c-.4-.5-1-1.6-1-3s.8-2.1 1-2.4c.3-.3.6-.4.8-.4h.6c.2 0 .5 0 .7.6l1 2.3c0 .2.1.4 0 .6l-.3.5-.5.5c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2.2 1c.3.2.5.2.6.4 0 .1 0 .6-.2 1.2Z" />
            </svg>
            WhatsApp
          </a>
          <button type="button" onClick={copy} className={BUTTON}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              {copied === "ya" ? <path d="m5 12 5 5 9-10" /> : <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />}
            </svg>
            {copied === "ya" ? "Tersalin" : "Salin tautan"}
          </button>
        </div>
      </div>
      <p aria-live="polite" className={copied === "gagal" ? "mt-3 text-[15px] break-all text-abu" : "sr-only"}>
        {copied === "ya" && "Tautan disalin."}
        {copied === "gagal" && `Tidak bisa menyalin otomatis. Salin dari sini: ${url}`}
      </p>
    </div>
  );
}
