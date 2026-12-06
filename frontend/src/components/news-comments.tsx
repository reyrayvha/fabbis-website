import { CommentForm } from "@/components/comment-form";
import { formatDate } from "@/lib/format";
import { serverGet } from "@/lib/server-api";
import type { PublicComment } from "@/lib/types";

/** Komentar yang tampil (tidak disembunyikan admin), lalu formulir komentar. Isi ditampilkan sebagai teks biasa. */
export async function NewsComments({ slug }: { slug: string }) {
  let comments: PublicComment[] | null;
  try {
    comments = (await serverGet<{ data: PublicComment[] }>(`/news/${encodeURIComponent(slug)}/comments`))?.data ?? [];
  } catch {
    comments = null;
  }

  return (
    <section aria-labelledby="judul-komentar" className="mt-12 border-t-2 border-garis pt-8">
      <h2 id="judul-komentar" className="display text-[36px]">
        Komentar{comments && comments.length > 0 ? ` (${comments.length})` : ""}
      </h2>
      {comments === null && <p className="mt-3 text-abu">Komentar sedang tidak bisa dimuat.</p>}
      {comments?.length === 0 && <p className="mt-3 text-abu">Belum ada komentar. Jadilah yang pertama.</p>}
      {comments && comments.length > 0 && (
        <ol className="mt-5 space-y-4">
          {comments.map((c) => (
            <li key={c.id} className="rounded-[14px] bg-blush px-5 py-4">
              <p className="flex flex-wrap items-baseline gap-x-3">
                <span className="font-semibold">{c.author_name}</span>
                <time dateTime={c.created_at} className="text-[14px] text-abu">
                  {formatDate(c.created_at)}
                </time>
              </p>
              <p className="mt-1.5 whitespace-pre-line break-words">{c.body}</p>
            </li>
          ))}
        </ol>
      )}
      <CommentForm slug={slug} />
    </section>
  );
}

export function CommentsSkeleton() {
  return <div aria-busy="true" aria-label="Memuat komentar" className="mt-12 h-40 animate-pulse rounded-[14px] bg-foto-muda motion-reduce:animate-none" />;
}
