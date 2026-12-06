// Garis lapangan basket penuh (94 x 50 kaki, skala 10). Area kunci dicat merah FABBIS samar.
/**
 * `vertical`: lapangan tegak (ring di atas dan bawah), untuk layar ponsel.
 * `glow`: cahaya yang berjalan menyusuri tiap garis (diatur CSS `.garis-nyala`, mati bila gerak dikurangi).
 */
type CourtLinesProps = { className?: string; paint?: boolean; vertical?: boolean; glow?: boolean };

/** `pl`: panjang garis dinormalkan ke 100 (pathLength), supaya cahaya punya panjang yang sama di tiap garis. */
type Geo = { pl?: number };

function Half({ pl }: Geo) {
  return (
    <g>
      {/* area kunci dan lingkaran lemparan bebas */}
      {!pl && <rect x="0" y="170" width="190" height="160" className="cat" />}
      <rect x="0" y="170" width="190" height="160" pathLength={pl} />
      <circle cx="190" cy="250" r="60" pathLength={pl} />
      {/* garis tiga angka: dua garis sudut dan busur */}
      <path d="M0 30 H140 A237.5 237.5 0 0 1 140 470 H0" pathLength={pl} />
      {/* papan dan ring */}
      <line x1="40" y1="220" x2="40" y2="280" pathLength={pl} />
      <circle cx="52.5" cy="250" r="7.5" pathLength={pl} />
      {/* busur bebas tabrakan */}
      <path d="M52.5 210 A40 40 0 0 1 52.5 290" pathLength={pl} />
    </g>
  );
}

function Court({ pl }: Geo) {
  return (
    <>
      <rect x="0" y="0" width="940" height="500" pathLength={pl} />
      <line x1="470" y1="0" x2="470" y2="500" pathLength={pl} />
      <circle cx="470" cy="250" r="60" pathLength={pl} />
      <circle cx="470" cy="250" r="20" pathLength={pl} />
      <Half pl={pl} />
      <g transform="translate(940 0) scale(-1 1)">
        <Half pl={pl} />
      </g>
    </>
  );
}

export function CourtLines({ className = "", paint = true, vertical = false, glow = false }: CourtLinesProps) {
  const turn = vertical ? "translate(500 0) rotate(90)" : undefined;
  return (
    <svg viewBox={vertical ? "-10 -10 520 960" : "-10 -10 960 520"} aria-hidden="true" className={className} preserveAspectRatio="xMidYMid slice">
      <style>{`.garis-lap{fill:none;stroke:#fff;stroke-width:4;stroke-linejoin:round}.garis-lap .cat{fill:${paint ? "rgb(209 7 0 / 0.16)" : "none"};stroke:none}`}</style>
      <g className="garis-lap" transform={turn}>
        <Court />
      </g>
      {glow && (
        <g className="garis-nyala" transform={turn}>
          <Court pl={100} />
        </g>
      )}
    </svg>
  );
}
