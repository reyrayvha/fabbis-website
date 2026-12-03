// Garis lapangan basket penuh (94 x 50 kaki, skala 10). Area kunci dicat merah FABBIS samar.
type CourtLinesProps = { className?: string; paint?: boolean };

function Half() {
  return (
    <g>
      {/* area kunci dan lingkaran lemparan bebas */}
      <rect x="0" y="170" width="190" height="160" className="cat" />
      <rect x="0" y="170" width="190" height="160" />
      <circle cx="190" cy="250" r="60" />
      {/* garis tiga angka: dua garis sudut dan busur */}
      <path d="M0 30 H140 A237.5 237.5 0 0 1 140 470 H0" />
      {/* papan dan ring */}
      <line x1="40" y1="220" x2="40" y2="280" />
      <circle cx="52.5" cy="250" r="7.5" />
      {/* busur bebas tabrakan */}
      <path d="M52.5 210 A40 40 0 0 1 52.5 290" />
    </g>
  );
}

export function CourtLines({ className = "", paint = true }: CourtLinesProps) {
  return (
    <svg viewBox="-10 -10 960 520" aria-hidden="true" className={className} preserveAspectRatio="xMidYMid slice">
      <style>{`.garis-lap{fill:none;stroke:#fff;stroke-width:4;stroke-linejoin:round}.garis-lap .cat{fill:${paint ? "rgb(209 7 0 / 0.16)" : "none"};stroke:none}`}</style>
      <g className="garis-lap">
        <rect x="0" y="0" width="940" height="500" />
        <line x1="470" y1="0" x2="470" y2="500" />
        <circle cx="470" cy="250" r="60" />
        <circle cx="470" cy="250" r="20" />
        <Half />
        <g transform="translate(940 0) scale(-1 1)">
          <Half />
        </g>
      </g>
    </svg>
  );
}
