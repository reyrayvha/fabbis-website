import { Photo } from "./photo";

type HeroCardProps = {
  name: string;
  /** Jabatan atau posisi lengkap, ditulis di bawah nama. */
  role: string;
  /** Teks pendek di ledakan bintang, misalnya "PG" atau "Ketua". */
  badge?: string;
  /** Baris kecil tambahan, misalnya jurusan. */
  sub?: string;
  photo: string | null;
  /** Nomor punggung atlet (0–99). Kosong: tidak ditampilkan. */
  number?: number | null;
  /** Nomor urut kartu untuk variasi warna. */
  index?: number;
  period?: string;
  size?: "besar" | "sedang" | "kecil";
  className?: string;
  sizes?: string;
};

const NAME_SIZE = { besar: "text-[clamp(30px,3.4vw,44px)]", sedang: "text-[28px]", kecil: "text-[22px]" };
const BADGE_SIZE = { besar: "size-[86px]", sedang: "size-[72px]", kecil: "size-[58px]" };
const BADGE_TEXT = { besar: "text-[24px]", sedang: "text-[20px]", kecil: "text-[16px]" };
/** Teks panjang seperti "Sekretaris" diperkecil supaya muat di ledakan. */
const BADGE_TEXT_LONG = { besar: "text-[15px]", sedang: "text-[12.5px]", kecil: "text-[10px]" };

/**
 * Kartu foto bergaya komik pahlawan: panel bergaris tebal, titik halftone merah di foto,
 * ledakan bintang untuk posisi/jabatan, dan nama di label miring.
 */
export function HeroCard({ name, role, badge, sub, photo, number, index = 0, period = "[periode]", size = "sedang", className = "", sizes }: HeroCardProps) {
  const merah = index % 2 === 0;
  return (
    <article className={`komik blok relative flex h-full flex-col overflow-hidden ${className}`}>
      <div className={`flex items-center justify-between px-3 py-1.5 text-[12px] font-bold tracking-wide ${merah ? "bg-arang text-white" : "bg-emas text-arang"}`}>
        <span className="display text-[15px]">FABBIS</span>
        <span>{period}</span>
      </div>

      <div className="komik-foto">
        <Photo src={photo} alt={`Foto ${name}`} label={badge ? "" : "Foto menyusul"} tone={index % 3 === 2 ? "terang" : "gelap"} className="aspect-[4/5]" sizes={sizes} />
        {badge && (
          <span
            aria-hidden="true"
            className={`ledakan display absolute top-2 right-2 grid place-items-center leading-none ${BADGE_SIZE[size]} ${badge.length > 6 ? BADGE_TEXT_LONG[size] : BADGE_TEXT[size]} ${merah ? "bg-emas text-arang" : "bg-merah text-white"}`}
          >
            {badge}
          </span>
        )}
      </div>

      <div className="relative flex flex-1 flex-col gap-1 px-3 pt-3 pb-3.5">
        <h3 className={`display -mt-9 self-start -skew-x-6 border-[3px] border-arang px-2.5 py-1 leading-[0.95] ${NAME_SIZE[size]} ${merah ? "bg-merah text-white" : "bg-white text-arang"}`}>
          <span className="block skew-x-6">{name}</span>
        </h3>
        <div className="mt-1 flex items-baseline justify-between gap-2">
          <p className="text-[14px] font-bold text-merah">{role}</p>
          {number != null && (
            <p className="display shrink-0 text-[26px] leading-none">
              <span aria-hidden="true">#{number}</span>
              <span className="sr-only">Nomor punggung {number}</span>
            </p>
          )}
        </div>
        {sub && <p className="text-[13px] text-abu">{sub}</p>}
      </div>
    </article>
  );
}
