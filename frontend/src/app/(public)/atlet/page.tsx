import type { Metadata } from "next";
import { AthleteGrid } from "@/components/athlete-grid";
import { ScrollFx } from "@/components/scroll-fx";
import { athletes } from "@/lib/sample-data";

export const metadata: Metadata = { title: "Atlet" };

export default function AtletPage() {
  return (
    <>
      <section aria-labelledby="judul-atlet" className="overflow-hidden bg-arang/92 text-white">
        <div className="wrap pt-20 pb-28">
          <h1 id="judul-atlet" data-fx="slide" className="display text-[clamp(60px,13vw,196px)] leading-[0.82]">
            Atlet <span className="text-merah">[periode]</span>
          </h1>
          <div className="mt-10">
            <AthleteGrid athletes={athletes} />
          </div>
        </div>
      </section>
      <ScrollFx />
    </>
  );
}
