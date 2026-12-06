"use client";

import { useState } from "react";
import { Photo } from "./photo";
import { PhotoViewer } from "./photo-viewer";

/** Kisi foto satu album; klik foto membukanya layar penuh di penampil foto. */
export function AlbumPhotos({ title, photos }: { title: string; photos: { url: string; caption: string | null }[] }) {
  const [view, setView] = useState<number | null>(null);
  const alt = (i: number) => photos[i].caption ?? `Foto ${i + 1} dari ${photos.length}, ${title}`;

  return (
    <>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(280px,100%),1fr))] gap-5">
        {photos.map((p, i) => (
          <li key={p.url}>
            <figure>
              <button
                type="button"
                onClick={() => setView(i)}
                aria-label={`Buka ${alt(i)}`}
                className="group block w-full cursor-zoom-in overflow-hidden rounded-[14px] border-4 border-arang"
              >
                <Photo
                  src={p.url}
                  alt=""
                  label=""
                  className="aspect-[4/3] transition-transform duration-500 group-hover:scale-[1.03]"
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                />
              </button>
              {p.caption && <figcaption className="mt-2 text-[15px]">{p.caption}</figcaption>}
            </figure>
          </li>
        ))}
      </ul>
      <PhotoViewer photos={photos.map((p, i) => ({ url: p.url, alt: alt(i), caption: p.caption }))} index={view} onIndex={setView} onClose={() => setView(null)} />
    </>
  );
}
