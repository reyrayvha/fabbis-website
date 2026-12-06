"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";

export type ViewerPhoto = {
  url: string;
  alt: string;
  caption?: string | null;
  /** Tautan kecil di bawah foto, misalnya ke albumnya. */
  link?: { href: string; label: string };
};

/** Tombol panah bulat bergaya komik, dipakai di galeri Beranda dan penampil foto. */
export function ArrowButton({ dir, label, onClick, disabled = false, className = "" }: { dir: "prev" | "next"; label: string; onClick: () => void; disabled?: boolean; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={`grid size-14 shrink-0 place-items-center rounded-full border-[3px] border-white bg-merah text-white shadow-[4px_4px_0_var(--color-arang)] transition-[translate,background-color,box-shadow,opacity] duration-200 hover:-translate-y-0.5 hover:bg-merah-tua hover:shadow-[6px_6px_0_var(--color-arang)] disabled:pointer-events-none disabled:opacity-35 ${className}`}
    >
      <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        {dir === "prev" ? <path d="M15 5l-7 7 7 7" /> : <path d="M9 5l7 7-7 7" />}
      </svg>
    </button>
  );
}

/**
 * Penampil foto layar penuh (lightbox) dengan <dialog> bawaan browser: fokus terkunci di dalamnya, Escape menutup,
 * dan fokus kembali ke foto yang diklik. Panah kiri/kanan, tombol panah bulat, atau geser jari untuk pindah foto.
 * `index` null berarti tertutup.
 */
export function PhotoViewer({ photos, index, onIndex, onClose }: { photos: ViewerPhoto[]; index: number | null; onIndex: (i: number) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const swipe = useRef<number | null>(null);
  const open = index !== null;

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      // Halaman di belakang tidak ikut bergulir selama foto dibuka.
      document.documentElement.style.overflow = "hidden";
    } else if (!open && d.open) {
      d.close();
    }
  }, [open]);

  useEffect(
    () => () => {
      document.documentElement.style.overflow = "";
    },
    [],
  );

  const photo = index !== null ? photos[index] : null;
  const go = (i: number) => {
    if (i >= 0 && i < photos.length) onIndex(i);
  };

  return (
    <dialog
      ref={dialog}
      aria-label="Penampil foto"
      onClose={() => {
        document.documentElement.style.overflow = "";
        onClose();
      }}
      onKeyDown={(e) => {
        if (index === null) return;
        if (e.key === "ArrowRight") go(index + 1);
        if (e.key === "ArrowLeft") go(index - 1);
      }}
      // Klik di latar gelap (di luar foto dan tombol) menutup.
      onClick={(e) => {
        if (e.target === e.currentTarget) dialog.current?.close();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-arang p-0 text-white backdrop:bg-arang"
    >
      {photo && index !== null && (
        <div className="flex h-full flex-col" onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}>
          <div className="flex items-center justify-between px-4 pt-4 sm:px-8 sm:pt-6">
            <p className="display text-[30px] leading-none" aria-live="polite">
              {String(index + 1).padStart(2, "0")}
              <span className="text-arang-3"> / {String(photos.length).padStart(2, "0")}</span>
            </p>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              aria-label="Tutup foto"
              autoFocus
              className="grid size-12 place-items-center rounded-full border-[3px] border-white text-white transition-colors hover:bg-white hover:text-arang"
            >
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          <div
            className="relative flex min-h-0 flex-1 items-center justify-center gap-4 px-3 py-4 sm:px-8"
            onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
            onPointerDown={(e) => (swipe.current = e.pointerType === "mouse" ? null : e.clientX)}
            onPointerUp={(e) => {
              if (swipe.current === null) return;
              const dx = e.clientX - swipe.current;
              swipe.current = null;
              if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1));
            }}
          >
            <ArrowButton dir="prev" label="Foto sebelumnya" onClick={() => go(index - 1)} disabled={index === 0} className="absolute left-3 z-10 sm:static" />
            <figure key={photo.url} className="foto-muncul relative h-full w-full max-w-[1200px]">
              <Image src={photo.url} alt={photo.alt} fill sizes="100vw" className="object-contain" priority />
            </figure>
            <ArrowButton dir="next" label="Foto berikutnya" onClick={() => go(index + 1)} disabled={index === photos.length - 1} className="absolute right-3 z-10 sm:static" />
          </div>

          {(photo.caption || photo.link) && (
            <div className="mx-auto w-full max-w-[900px] px-5 pb-6 text-center sm:pb-8">
              {photo.caption && <p className="text-[17px]">{photo.caption}</p>}
              {photo.link && (
                <Link
                  href={photo.link.href}
                  onClick={() => dialog.current?.close()}
                  className="mt-1 inline-block font-semibold text-[#e9dcda] underline decoration-merah decoration-2 underline-offset-4 hover:text-white"
                >
                  {photo.link.label}
                </Link>
              )}
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}
