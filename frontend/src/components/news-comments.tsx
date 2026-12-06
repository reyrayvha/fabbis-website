import { CommentForm } from "@/components/comment-form";
import { formatDate, timeAgo } from "@/lib/format";
import { serverGet } from "@/lib/server-api";
import type { PublicComment } from "@/lib/types";

/**
 * Komentar sebagai balon kata komik, bergantian kiri dan kanan; nama dan waktu di bawah ekor balon.
 * Hanya yang tampil (tidak disembunyikan admin), terlama dulu. Isi ditampilkan sebagai teks biasa.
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
      <h2 id="judul-komentar" className="display text-[36px]">
        Komentar{comments && comments.length > 0 ? ` (${comments.length})` : ""}
      </h2>
      {comments === null && <p className="mt-3 text-abu">Komentar sedang tidak bisa dimuat.</p>}
      {comments && comments.length > 0 && (
        <ol className="mt-6 space-y-7">
          {comments.map((c, i) => {
            const right = i % 2 === 1;
            return (
              <li key={c.id} className={`flex flex-col ${right ? "items-end" : "items-start"}`}>
                <div className={`relative max-w-[88%] rounded-[22px] border-[3px] border-arang px-5 py-3 shadow-[4px_4px_0_var(--color-arang)] ${right ? "bg-blush" : "bg-white"}`}>
                  <p className="text-[17px] leading-relaxed whitespace-pre-line break-words">{c.body}</p>
                  {/* Ekor balon: segitiga arang lalu segitiga isi di atasnya. */}
                  <span aria-hidden="true" className={`absolute -bottom-[19px] h-0 w-0 border-x-[11px] border-t-[18px] border-x-transparent border-t-arang ${right ? "right-8" : "left-8"}`} />
                  <span aria-hidden="true" className={`absolute -bottom-[12px] h-0 w-0 border-x-[8px] border-t-[13px] border-x-transparent ${right ? "right-[35px] border-t-blush" : "left-[35px] border-t-white"}`} />
                </div>
                <p className={`mt-4 flex items-baseline gap-2 text-[15px] ${right ? "pr-4" : "pl-4"}`}>
                  <span className="font-bold">{c.author_name}</span>
                  <time dateTime={c.created_at} title={formatDate(c.created_at)} className="text-abu">
                    {timeAgo(c.created_at)}
                  </time>
                </p>
              </li>
            );
          })}
        </ol>
      )}
      <CommentForm slug={slug} />
    </section>
  );
}

export function CommentsSkeleton() {
  return <div aria-busy="true" aria-label="Memuat komentar" className="mt-12 h-40 animate-pulse rounded-[22px] bg-foto-muda motion-reduce:animate-none" />;
}
