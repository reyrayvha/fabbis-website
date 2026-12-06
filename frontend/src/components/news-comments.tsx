import { CommentForm } from "@/components/comment-form";
import { formatDate, initials, timeAgo } from "@/lib/format";
import { serverGet } from "@/lib/server-api";
import type { PublicComment } from "@/lib/types";

/** Warna avatar bergantian supaya penulis yang berurutan mudah dibedakan. */
const AVATAR = ["bg-emas text-arang", "bg-merah text-white", "bg-arang text-white"];

/**
 * Komentar sebagai utas rata kiri: avatar inisial, lalu nama dan waktu, lalu balon kata komik yang ekornya
 * menunjuk ke avatar. Hanya yang tampil (tidak disembunyikan admin), terlama dulu. Isi ditampilkan sebagai teks biasa.
 */
export async function NewsComments({ slug }: { slug: string }) {
  let comments: PublicComment[] | null;
  try {
    comments = (await serverGet<{ data: PublicComment[] }>(`/news/${encodeURIComponent(slug)}/comments`))?.data ?? [];
  } catch {
    comments = null;
  }

  return (
    <section id="komentar" aria-labelledby="judul-komentar" className="mt-12 scroll-mt-24 border-t-2 border-garis pt-8">
      <h2 id="judul-komentar" className="display flex items-center gap-3 text-[36px] leading-none">
        Komentar
        {comments && comments.length > 0 && (
          <span className="grid h-9 min-w-9 place-items-center rounded-full border-[3px] border-arang bg-emas px-2 text-[20px]">{comments.length}</span>
        )}
      </h2>
      {comments === null && <p className="mt-3 text-abu">Komentar sedang tidak bisa dimuat.</p>}
      {comments && comments.length > 0 && (
        <ol className="mt-8 space-y-6">
          {comments.map((c, i) => (
            <li key={c.id} className="flex items-start gap-3 sm:gap-4">
              <span aria-hidden="true" className={`display grid size-11 shrink-0 place-items-center rounded-full border-[3px] border-arang text-[18px] ${AVATAR[i % AVATAR.length]}`}>
                {initials(c.author_name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-baseline gap-x-2 pl-1 text-[15px]">
                  <span className="font-bold">{c.author_name}</span>
                  <time dateTime={c.created_at} title={formatDate(c.created_at)} className="text-abu">
                    {timeAgo(c.created_at)}
                  </time>
                </p>
                <div className="relative mt-1.5 ml-2 inline-block max-w-full rounded-[18px] border-[3px] border-arang bg-white px-4 py-2.5 shadow-[4px_4px_0_var(--color-arang)]">
                  <p className="text-[17px] leading-relaxed whitespace-pre-line break-words">{c.body}</p>
                  {/* Ekor balon ke arah avatar: segitiga arang lalu segitiga putih di atasnya. */}
                  <span aria-hidden="true" className="absolute top-2 -left-[17px] h-0 w-0 border-y-[9px] border-r-[15px] border-y-transparent border-r-arang" />
                  <span aria-hidden="true" className="absolute top-[13px] -left-[10px] h-0 w-0 border-y-[6px] border-r-[10px] border-y-transparent border-r-white" />
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
      <CommentForm slug={slug} />
    </section>
  );
}

export function CommentsSkeleton() {
  return <div aria-busy="true" aria-label="Memuat komentar" className="mt-12 h-40 animate-pulse rounded-[22px] bg-foto-muda motion-reduce:animate-none" />;
}
