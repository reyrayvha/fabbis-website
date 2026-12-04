import Link from "next/link";
import { Photo } from "@/components/photo";
import { formatDate } from "@/lib/format";
import { LEVEL_LABEL, type Achievement } from "@/lib/types";

/** Kartu komik satu prestasi. `full` menampilkan keterangan (halaman /prestasi). */
export function AchievementCard({ item, full = false }: { item: Achievement; full?: boolean }) {
  return (
    <article className="komik blok flex h-full flex-col overflow-hidden">
      {item.photo_url && (
        <Photo src={item.photo_url} alt={`Foto ${item.title} ${item.competition}`} label="" className="aspect-[4/3] border-b-4 border-arang" sizes="(max-width: 768px) 100vw, 33vw" />
      )}
      <div className="flex flex-1 flex-col gap-2 px-5 pt-4 pb-5">
        <p className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-emas px-2.5 py-0.5 text-[13px] font-bold tracking-wide text-arang uppercase">{LEVEL_LABEL[item.level]}</span>
          <time dateTime={item.achieved_on} className="text-[14px] text-abu">
            {formatDate(item.achieved_on)}
          </time>
        </p>
        <h3 className="display text-[clamp(32px,4vw,44px)] leading-[0.9] text-merah">{item.title}</h3>
        <p className="text-[18px] font-semibold leading-snug">{item.competition}</p>
        {item.members.length > 0 && <p className="text-[15px] text-abu">Bersama {item.members.join(", ")}</p>}
        {full && item.description && <p className="mt-1 whitespace-pre-line">{item.description}</p>}
        {(item.news || item.album) && (
          <p className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-2 text-[15px] font-semibold">
            {item.news && (
              <Link href={`/berita/${item.news.slug}`} className="text-merah underline decoration-2 underline-offset-4">
                Baca berita
              </Link>
            )}
            {item.album && (
              <Link href={`/galeri/${item.album.slug}`} className="text-merah underline decoration-2 underline-offset-4">
                Lihat foto
              </Link>
            )}
          </p>
        )}
      </div>
    </article>
  );
}
