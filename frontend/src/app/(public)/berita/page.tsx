import type { Metadata } from "next";
import { NewsFeature } from "@/components/news-card";
import { NewsList } from "@/components/news-list";
import { ScrollFx } from "@/components/scroll-fx";
import { news } from "@/lib/sample-data";

export const metadata: Metadata = { title: "Berita" };

export default function BeritaPage() {
  const [featured, ...rest] = news;
  return (
    <>
      <section aria-labelledby="judul-berita" className="overflow-hidden">
        <div className="wrap pt-20 pb-10">
          <h1 id="judul-berita" data-fx="slide" className="display text-[clamp(60px,13vw,196px)] leading-[0.82]">
            Berita
          </h1>
        </div>
      </section>
      <section aria-label="Daftar berita" className="rounded-t-[32px] bg-white">
        <div className="wrap pt-10 pb-28">
          <NewsFeature item={featured} />
          <div className="mt-12">
            <NewsList items={rest} />
          </div>
          <nav aria-label="Halaman berita" className="mt-12 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <button type="button" disabled className="inline-flex min-h-[52px] cursor-not-allowed items-center rounded-lg border-2 border-garis px-6 font-semibold text-[#8a7e80]">
              Sebelumnya
            </button>
            <span className="text-[15px] text-abu">Halaman 1 dari [N]</span>
            <button type="button" className="inline-flex min-h-[52px] items-center rounded-lg bg-merah px-6 font-semibold text-white transition hover:-translate-y-0.5 hover:bg-merah-tua">
              Berikutnya
            </button>
          </nav>
        </div>
      </section>
      <ScrollFx />
    </>
  );
}
