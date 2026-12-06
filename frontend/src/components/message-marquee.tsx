import type { PublicMessage } from "@/lib/types";
import { MessageBalloon } from "./message-balloon";

/** Isi satu baris paling sedikit sekian balon, supaya baris yang berjalan tidak bolong di layar lebar. */
const TILTS = ["-rotate-2", "rotate-1", "-rotate-1", "rotate-2"];

const MIN_PER_ROW = 8;

function fill(list: PublicMessage[]) {
  const out = [...list];
  while (out.length > 0 && out.length < MIN_PER_ROW) out.push(...list);
  return out.slice(0, Math.max(MIN_PER_ROW, list.length));
}

function Row({ items, reverse, offset }: { items: PublicMessage[]; reverse?: boolean; offset: number }) {
  const looped = fill(items);
  return (
    <div className="pesan-baris">
      {/* Dua salinan berdampingan; animasi menggeser setengah lebar lalu mengulang tanpa sambungan. */}
      <div className={`pesan-jalan ${reverse ? "pesan-balik" : ""}`} style={{ "--durasi": `${looped.length * 7}s` } as React.CSSProperties}>
        {[0, 1].map((copy) => (
          <ul key={copy} aria-hidden={copy === 1 || undefined} className="flex shrink-0 items-start gap-8 pr-8">
            {looped.map((m, i) => (
              <li key={`${m.id}-${i}`} data-ulang={i >= items.length || undefined} className={`w-[min(320px,78vw)] shrink-0 transition-transform duration-300 hover:rotate-0 hover:-translate-y-1 ${TILTS[(i + offset) % TILTS.length]}`}>
                <MessageBalloon m={m} index={i + offset} />
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}

/**
 * Pesan dan kesan yang berjalan: dua baris berlawanan arah (satu baris bila pesan sedikit),
 * berhenti saat disentuh mouse. Gerak dikurangi: baris diam yang bisa digeser.
 */
export function MessageMarquee({ messages }: { messages: PublicMessage[] }) {
  const two = messages.length >= 6;
  const top = two ? messages.filter((_, i) => i % 2 === 0) : messages;
  const bottom = two ? messages.filter((_, i) => i % 2 === 1) : [];
  return (
    <div className="space-y-10">
      <Row items={top} offset={0} />
      {bottom.length > 0 && <Row items={bottom} reverse offset={1} />}
    </div>
  );
}
