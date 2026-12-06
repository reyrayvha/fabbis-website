import Image from "next/image";
import { initials } from "@/lib/format";
import type { PublicMessage } from "@/lib/types";

/** Warna balon dan ekornya (kelas lengkap supaya terbaca Tailwind). */
const TONES = [
  ["bg-white", "border-t-white"],
  ["bg-blush", "border-t-blush"],
  ["bg-[#fff3c4]", "border-t-[#fff3c4]"],
];

/** Satu pesan sebagai balon kata komik; di bawah ekornya foto (atau inisial), nama, dan angkatan. */
export function MessageBalloon({ m, index = 0, className = "" }: { m: PublicMessage; index?: number; className?: string }) {
  const [tone, tail] = TONES[index % TONES.length];
  return (
    <figure className={`flex flex-col items-start pt-4 pl-3 ${className}`}>
      <blockquote className={`relative rounded-[22px] border-[3px] border-arang px-5 py-3 shadow-[4px_4px_0_var(--color-arang)] ${tone}`}>
        <span aria-hidden="true" className="display absolute -top-4 -left-3 grid size-9 place-items-center rounded-full border-[3px] border-arang bg-merah pt-2 text-[30px] leading-none text-white">
          “
        </span>
        <p className="text-[16px] leading-relaxed break-words">{m.message}</p>
        <span aria-hidden="true" className="absolute -bottom-[19px] left-7 h-0 w-0 border-x-[11px] border-t-[18px] border-x-transparent border-t-arang" />
        <span aria-hidden="true" className={`absolute -bottom-[12px] left-[31px] h-0 w-0 border-x-[8px] border-t-[13px] border-x-transparent ${tail}`} />
      </blockquote>
      <figcaption className="mt-5 flex items-center gap-3 pl-2">
        <span className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-full border-[3px] border-arang bg-emas font-bold text-arang">
          {m.photo_url ? <Image src={m.photo_url} alt="" fill sizes="44px" className="object-cover" /> : <span aria-hidden="true">{initials(m.full_name)}</span>}
        </span>
        <span className="leading-tight">
          <span className="block font-bold">{m.full_name}</span>
          {m.cohort_year && <span className="block text-[14px] text-abu">Angkatan {m.cohort_year}</span>}
        </span>
      </figcaption>
    </figure>
  );
}
