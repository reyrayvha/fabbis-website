import Link from "next/link";
import type { Unit } from "@/lib/types";

/**
 * Ubin komik tiap bidang (halaman Tentang dan "Bidang lainnya" di halaman bidang).
 * `fx`: efek muncul saat scroll. Matikan bila ubin dimuat belakangan (Suspense) sementara ScrollFx sudah jalan,
 * karena gaya dari GSAP pada isi yang belum di-hydrate memicu galat hydration.
 */
export function UnitTiles({ units, label, fx = true }: { units: Pick<Unit, "code" | "short_name" | "name">[]; label: string; fx?: boolean }) {
  return (
    <nav aria-label={label}>
      <ul data-fx={fx ? "stagger" : undefined} className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {units.map((u, i) => {
          const full = u.name.trim().toLowerCase() !== u.short_name.trim().toLowerCase();
          return (
            <li key={u.code}>
              <Link
                href={`/pengurus/${u.code}`}
                className={`komik group relative flex h-full min-h-[128px] flex-col justify-between gap-3 overflow-hidden p-4 shadow-[6px_6px_0_var(--color-arang)] transition-[translate,rotate,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[9px_9px_0_var(--color-arang)] ${i % 2 ? "hover:rotate-1" : "hover:-rotate-1"}`}
              >
                <span>
                  <span className="display block text-[clamp(26px,3vw,34px)] leading-none transition-colors group-hover:text-merah">{u.short_name}</span>
                  {full && <span className="mt-1.5 line-clamp-2 block text-[14px] leading-snug text-abu">{u.name}</span>}
                </span>
                <span aria-hidden="true" className="grid size-10 place-items-center self-end rounded-full border-[3px] border-arang bg-merah text-white transition-colors group-hover:bg-emas group-hover:text-arang">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
