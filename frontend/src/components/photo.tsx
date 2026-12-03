import Image from "next/image";

type PhotoProps = {
  src: string | null;
  alt: string;
  /** Teks tempat kosong selama foto asli belum ada. */
  label: string;
  tone?: "gelap" | "terang";
  className?: string;
  sizes?: string;
};

/** Foto asli bila ada; bila belum, kotak berlabel (tanpa foto stok). */
export function Photo({ src, alt, label, tone = "gelap", className = "", sizes = "(max-width: 768px) 100vw, 50vw" }: PhotoProps) {
  if (src) {
    return (
      <div className={`relative overflow-hidden ${className}`}>
        <Image src={src} alt={alt} fill sizes={sizes} className="object-cover" />
      </div>
    );
  }
  // Tanpa teks alternatif berarti hiasan: disembunyikan dari pembaca layar.
  return (
    <div
      {...(alt ? { role: "img", "aria-label": alt } : { "aria-hidden": true })}
      className={`relative overflow-hidden ${tone === "gelap" ? "bg-foto text-[#e9dcda]" : "bg-foto-muda text-[#5c1410]"} ${className}`}
    >
      {label && <span className="absolute right-3 top-3 text-xs opacity-90">{label}</span>}
    </div>
  );
}
