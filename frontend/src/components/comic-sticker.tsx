import { Basketball } from "./basketball";

/**
 * Stiker komik hiasan di sudut bagian Beranda. Hanya hiasan: tersembunyi dari pembaca layar dan tidak bisa diklik.
 * Pasang di dalam section ber-`relative isolate` dengan `data-mouse`, supaya stiker berada di belakang isi
 * dan ikut bergeser mengikuti mouse (diatur ScrollFx lewat `data-depth`, dalam px; minus = berlawanan arah).
 */
type Jenis = "pow" | "bintang" | "petir" | "titik" | "bola";

type Props = {
  jenis: Jenis;
  /** Tulisan untuk stiker "pow", misalnya "WOW!". */
  kata?: string;
  /** Posisi dan kemiringan, misalnya "right-[5%] top-6 rotate-6". */
  className: string;
  depth: number;
  /** Untuk latar gelap: titik halftone dan garis gerak bola putih. Untuk stiker "pow": isi putih (dipakai di latar emas). */
  terang?: boolean;
};

export function ComicSticker({ jenis, kata, className, depth, terang = false }: Props) {
  return (
    <div aria-hidden="true" data-fx="pop" data-depth={depth} className={`stiker pointer-events-none absolute -z-10 hidden md:block ${className}`}>
      <div className="stiker-goyang">
        {jenis === "pow" && (
          <div className="relative grid h-[92px] w-[136px] place-items-center">
            <div className="ledakan absolute inset-0 bg-arang" />
            <div className={`ledakan absolute inset-[6px] ${terang ? "bg-white" : "bg-emas"}`} />
            <span className="display relative -rotate-6 text-[30px] leading-none text-merah [paint-order:stroke_fill] [-webkit-text-stroke:5px_var(--color-arang)]">{kata}</span>
          </div>
        )}
        {jenis === "bintang" && (
          <svg viewBox="0 0 100 100" className="block size-[84px]">
            <path d="M50 4 L62 36 L96 38 L69 59 L79 93 L50 73 L21 93 L31 59 L4 38 L38 36 Z" fill="var(--color-emas)" stroke="var(--color-arang)" strokeWidth="5" strokeLinejoin="round" />
            <path d="M44 30 L50 16" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
          </svg>
        )}
        {jenis === "petir" && (
          <svg viewBox="0 0 70 110" className="block h-[100px] w-[64px]">
            <path d="M42 4 L8 62 L32 62 L22 106 L62 40 L38 40 L50 4 Z" fill="var(--color-merah)" stroke="var(--color-arang)" strokeWidth="5" strokeLinejoin="round" />
          </svg>
        )}
        {jenis === "bola" && (
          <div className="relative h-[78px] w-[104px]">
            {/* Garis gerak di belakang bola, seperti bola yang baru dilempar. */}
            <svg viewBox="0 0 60 80" className="absolute top-1 left-0 h-[66px] w-[50px]">
              <g stroke={terang ? "#fff" : "var(--color-arang)"} strokeWidth="5" strokeLinecap="round">
                <path d="M6 22 H34" />
                <path d="M2 40 H28" />
                <path d="M10 58 H32" />
              </g>
            </svg>
            <Basketball className="absolute top-0 right-0 size-[78px]" />
          </div>
        )}
        {jenis === "titik" && (
          <div
            className={`halftone relative size-[128px] rounded-full [--ht-mask:radial-gradient(closest-side,#000_60%,transparent)] ${
              terang ? "[--ht:rgb(255_255_255/0.35)]" : "[--ht:rgb(209_7_0/0.45)]"
            }`}
          />
        )}
      </div>
    </div>
  );
}
