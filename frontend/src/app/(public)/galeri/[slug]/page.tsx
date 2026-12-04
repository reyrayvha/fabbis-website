import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, cache } from "react";
import { Photo } from "@/components/photo";
import { ShareButtons } from "@/components/share-buttons";
import { formatDate } from "@/lib/format";
import { serverGet } from "@/lib/server-api";
import type { AlbumDetail } from "@/lib/types";

// Satu permintaan ke backend dipakai bersama oleh metadata dan isi halaman.
const getAlbum = cache((slug: string) => serverGet<AlbumDetail>(`/albums/${encodeURIComponent(slug)}`));

export async function generateMetadata({ params }: PageProps<"/galeri/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const album = await getAlbum(slug).catch(() => null);
  if (!album) return { title: "Galeri" };
  const description = `${album.photos.length} foto kegiatan FABBIS, ${formatDate(album.activity_date)}.`;
  return {
    title: album.title,
    description,
    openGraph: { title: album.title, description, images: [album.photos[0].url] },
  };
}

export default function AlbumPage({ params }: PageProps<"/galeri/[slug]">) {
  return (
    <Suspense fallback={<AlbumSkeleton />}>
      <Album params={params} />
    </Suspense>
  );
}

async function Album({ params }: { params: PageProps<"/galeri/[slug]">["params"] }) {
  const { slug } = await params;
  let album: AlbumDetail | null;
  try {
    album = await getAlbum(slug);
  } catch {
    return (
      <div className="wrap py-24">
        <div role="alert" className="max-w-[640px] rounded-2xl border-2 border-merah bg-blush p-6">
          <p className="font-semibold">Album sedang tidak bisa dimuat.</p>
          <p className="mt-1 text-abu">Coba muat ulang halaman ini sebentar lagi.</p>
        </div>
      </div>
    );
  }
  if (!album) notFound();

  return (
    <article>
      <header className="wrap pt-14 pb-10">
        <Link href="/galeri" className="inline-block rounded-md bg-white/80 px-2 py-1 text-[15px] font-semibold hover:underline">
          ← Semua album
        </Link>
        <div className="mt-8 max-w-[1100px]">
          <p className="flex flex-wrap gap-2 text-[15px] font-semibold">
            <time dateTime={album.activity_date} className="rounded-md bg-white/80 px-2 py-0.5">
              {formatDate(album.activity_date)}
            </time>
            <span className="rounded-md bg-arang px-2 py-0.5 text-white">{album.photos.length} foto</span>
          </p>
          <h1 className="display mt-5 text-[clamp(44px,7vw,104px)] leading-[0.88] text-balance">{album.title}</h1>
          {album.news && (
            <p className="mt-5">
              <Link href={`/berita/${album.news.slug}`} className="inline-block rounded-md bg-white/80 px-2 py-1 font-semibold underline decoration-merah decoration-2 underline-offset-4">
                Baca beritanya: {album.news.title}
              </Link>
            </p>
          )}
        </div>
      </header>

      <div className="rounded-t-[32px] bg-white">
        <div className="wrap pt-10 pb-28">
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(280px,100%),1fr))] gap-5">
            {album.photos.map((p, i) => (
              <li key={p.url}>
                <figure>
                  <a href={p.url} target="_blank" rel="noopener" className="group block overflow-hidden rounded-[14px] border-4 border-arang">
                    <Photo
                      src={p.url}
                      alt={p.caption ?? `Foto ${i + 1} dari ${album.photos.length}, ${album.title}`}
                      label=""
                      className="aspect-[4/3] transition-transform duration-500 group-hover:scale-[1.03]"
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    />
                    <span className="sr-only"> (buka ukuran penuh di tab baru)</span>
                  </a>
                  {p.caption && <figcaption className="mt-2 text-[15px]">{p.caption}</figcaption>}
                </figure>
              </li>
            ))}
          </ul>
          <div className="mt-12 border-t-2 border-garis pt-8">
            <ShareButtons title={album.title} heading="Bagikan album ini" />
          </div>
        </div>
      </div>
    </article>
  );
}

function AlbumSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat album" className="wrap py-14">
      <div className="h-6 w-40 animate-pulse rounded bg-foto-muda motion-reduce:animate-none" />
      <div className="mt-10 h-24 max-w-[900px] animate-pulse rounded-xl bg-foto-muda motion-reduce:animate-none" />
      <div className="mt-10 grid grid-cols-[repeat(auto-fill,minmax(min(280px,100%),1fr))] gap-5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="aspect-[4/3] animate-pulse rounded-[14px] bg-foto-muda motion-reduce:animate-none" />
        ))}
      </div>
    </div>
  );
}
