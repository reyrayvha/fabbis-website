"use client";

import { useRef } from "react";
import { gsap, MOTION_OK, useGSAP } from "@/lib/gsap";

type Pt = { x: number; y: number };
type Layout = {
  key: "lebar" | "sempit";
  w: number;
  h: number;
  /** Jalur dribel dari titik mulai sampai titik tembak. */
  d: string;
  start: Pt;
  /** Posisi pin Level 1 dan Level 2 (di atas jalur). */
  levels: Pt[];
  /** Tengah ring final (pandangan depan). */
  hoop: Pt;
  /** Lintasan tembakan dari ujung jalur sampai tepat di atas ring. */
  shot: Pt[];
  /** Seberapa jauh bola jatuh di bawah ring sampai lantai. */
  drop: number;
  court: React.ReactNode;
  cones: Pt[];
  marks: (Pt & { t: "x" | "o" })[];
  className: string;
};

const GARIS = { fill: "none", stroke: "#fff", strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const CAT = "rgb(209 7 0 / 0.22)";

/** Ring tampak atas (lingkaran kecil + papan) untuk ring lapangan yang bukan tujuan. */
function RingAtas({ x, y, vertical }: { x: number; y: number; vertical?: boolean }) {
  return (
    <g>
      {vertical ? <path d={`M${x - 22} ${y - 14} H${x + 22}`} stroke="#fff" strokeWidth="5" /> : <path d={`M${x - 14} ${y - 22} V${y + 22}`} stroke="#fff" strokeWidth="5" />}
      <circle cx={vertical ? x : x + 12} cy={vertical ? y + 12 : y} r="9" fill="none" stroke="#E2671F" strokeWidth="4" />
    </g>
  );
}

/** Dua bentuk lapangan: mendatar untuk layar lebar, tegak untuk ponsel. Koordinat dalam satuan viewBox. */
const LAYOUTS: Layout[] = [
  {
    key: "lebar",
    w: 1000,
    h: 420,
    // Jalur berakhir di (640,250): di luar garis tiga angka kanan (jarak ke ring ±285, jari-jari busur 230).
    d: "M70 340 C 150 340, 140 150, 230 150 S 400 300, 480 300 S 600 230, 640 250",
    start: { x: 70, y: 340 },
    levels: [{ x: 230, y: 150 }, { x: 480, y: 300 }],
    hoop: { x: 915, y: 215 },
    // Tembakan tiga angka: melambung tinggi lalu turun ke ring.
    shot: [{ x: 700, y: 140 }, { x: 780, y: 55 }, { x: 860, y: 62 }, { x: 900, y: 125 }, { x: 913, y: 172 }, { x: 915, y: 196 }],
    drop: 82,
    court: (
      <>
        {/* Luar garis batas sedikit lebih gelap */}
        <path d="M0 0H1000V420H0Z M30 20V400H970V20Z" fillRule="evenodd" fill="#151112" opacity="0.1" />
        {/* Area kunci berwarna */}
        <rect x="30" y="150" width="180" height="120" fill={CAT} />
        <rect x="790" y="150" width="180" height="120" fill={CAT} />
        <circle cx="500" cy="210" r="60" fill={CAT} />
        <g {...GARIS}>
          <rect x="30" y="20" width="940" height="380" />
          <path d="M500 20 V400" />
          <circle cx="500" cy="210" r="60" />
          <circle cx="500" cy="210" r="18" />
          {/* Sisi kiri: ring di x 75. Lingkaran lemparan bebas sampai x 270, garis tiga angka sampai x 305. */}
          <rect x="30" y="150" width="180" height="120" />
          <path d="M210 150 A60 60 0 0 1 210 270" />
          <path d="M210 150 A60 60 0 0 0 210 270" strokeDasharray="10 10" />
          <path d="M30 40 H230 A230 230 0 0 1 230 380 H30" />
          {/* Sisi kanan: cerminan, ring di x 925; garis tiga angka sampai x 695. */}
          <rect x="790" y="150" width="180" height="120" />
          <path d="M790 150 A60 60 0 0 0 790 270" />
          <path d="M790 150 A60 60 0 0 1 790 270" strokeDasharray="10 10" />
          <path d="M970 40 H770 A230 230 0 0 0 770 380 H970" />
        </g>
        <RingAtas x={58} y={210} />
      </>
    ),
    cones: [{ x: 380, y: 120 }, { x: 640, y: 350 }, { x: 160, y: 270 }],
    marks: [
      { x: 120, y: 80, t: "x" },
      { x: 600, y: 120, t: "x" },
      { x: 360, y: 360, t: "o" },
      { x: 560, y: 360, t: "o" },
    ],
    className: "hidden md:block",
  },
  {
    key: "sempit",
    w: 360,
    h: 980,
    // Jalur berakhir di (290,680): di luar garis tiga angka bawah (jarak ke ring ±278, jari-jari busur 190).
    d: "M80 70 C 80 170, 270 150, 270 290 S 90 450, 90 540 S 300 610, 290 680",
    start: { x: 80, y: 70 },
    levels: [{ x: 270, y: 290 }, { x: 90, y: 540 }],
    hoop: { x: 180, y: 890 },
    // Tembakan tiga angka: melambung lalu turun ke ring.
    shot: [{ x: 262, y: 640 }, { x: 228, y: 650 }, { x: 200, y: 720 }, { x: 186, y: 820 }, { x: 180, y: 874 }],
    drop: 60,
    court: (
      <>
        <path d="M0 0H360V980H0Z M15 15V965H345V15Z" fillRule="evenodd" fill="#151112" opacity="0.1" />
        <rect x="120" y="15" width="120" height="120" fill={CAT} />
        <rect x="120" y="845" width="120" height="120" fill={CAT} />
        <circle cx="180" cy="490" r="50" fill={CAT} />
        <g {...GARIS}>
          <rect x="15" y="15" width="330" height="950" />
          <path d="M15 490 H345" />
          <circle cx="180" cy="490" r="50" />
          <circle cx="180" cy="490" r="16" />
          {/* Sisi atas: ring di y 45. Lingkaran lemparan bebas sampai y 185, garis tiga angka sampai y 235. */}
          <rect x="120" y="15" width="120" height="120" />
          <path d="M130 135 A50 50 0 0 0 230 135" />
          <path d="M130 135 A50 50 0 0 1 230 135" strokeDasharray="9 9" />
          <path d="M30 15 V161 A190 190 0 0 0 330 161 V15" />
          {/* Sisi bawah: cerminan, ring di y 935; garis tiga angka sampai y 745. */}
          <rect x="120" y="845" width="120" height="120" />
          <path d="M130 845 A50 50 0 0 1 230 845" />
          <path d="M130 845 A50 50 0 0 0 230 845" strokeDasharray="9 9" />
          <path d="M30 965 V819 A190 190 0 0 1 330 819 V965" />
        </g>
        <RingAtas x={180} y={30} vertical />
      </>
    ),
    cones: [{ x: 160, y: 200 }, { x: 80, y: 680 }],
    marks: [
      { x: 300, y: 210, t: "x" },
      { x: 60, y: 760, t: "x" },
      { x: 290, y: 430, t: "o" },
    ],
    className: "md:hidden",
  },
];

const pct = (v: number, total: number) => `${(v / total) * 100}%`;
const CONFETTI = ["#D10700", "#F2B705", "#151112", "#fff", "#D10700", "#F2B705", "#fff", "#151112", "#D10700", "#F2B705", "#fff", "#D10700"];

/**
 * Peta pendaftaran di atas lapangan basket kartun: jalur dari "Kamu di sini" lewat Level 1 dan 2 ke ring.
 * Saat scroll: jalur tergambar, bola dribel di sepanjang jalur, level muncul saat dilewati.
 * Begitu sampai ujung, tembakan berjalan sendiri sampai bola masuk ring (tidak berhenti di tengah),
 * lalu "SWISH!" dan konfeti. Scroll ke atas memutar balik. Tanpa JS atau gerak dikurangi: peta tampil utuh.
 */
export function JoinMap({ steps }: { steps: string[] }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      LAYOUTS.forEach((L) => {
        const query = L.key === "lebar" ? `${MOTION_OK} and (min-width: 768px)` : `${MOTION_OK} and (max-width: 767.98px)`;
        mm.add(query, () => {
          const board = root.current?.querySelector<HTMLElement>(`[data-peta="${L.key}"]`);
          const q = <T extends Element>(s: string) => board?.querySelector<T>(s) ?? null;
          const path = q<SVGPathElement>(".jalur");
          const reveal = q<SVGPathElement>(".jalur-mask");
          const ball = q<SVGGElement>(".bola-peta");
          const shotG = q<SVGGElement>(".bola-tembak");
          const hop = q<SVGGElement>(".bola-pantul");
          const spin = q<SVGGElement>(".bola-putar-peta");
          const shadow = q<SVGEllipseElement>(".bola-bayang");
          const net = q<SVGGElement>(".jaring");
          const swish = q<HTMLElement>(".swish");
          if (!board || !path || !reveal || !ball || !shotG || !hop || !spin || !shadow || !net || !swish) return;

          const len = path.getTotalLength();
          const end = path.getPointAtLength(len);
          // Cari di panjang jalur berapa tiap level berada, supaya level muncul tepat saat bola lewat.
          const at = L.levels.map((p) => {
            let best = 0;
            let bestD = Infinity;
            for (let l = 0; l <= len; l += len / 400) {
              const pt = path.getPointAtLength(l);
              const dd = (pt.x - p.x) ** 2 + (pt.y - p.y) ** 2;
              if (dd < bestD) [best, bestD] = [l, dd];
            }
            return best / len;
          });

          const pins = gsap.utils.toArray<HTMLElement>(".pin", board);
          const levelPins = pins.slice(0, -1);
          const finalPin = pins[pins.length - 1];
          const props = gsap.utils.toArray<SVGGElement>(".hiasan", board);
          const confetti = gsap.utils.toArray<SVGRectElement>(".konfeti", board);
          gsap.set(reveal, { strokeDasharray: len, strokeDashoffset: len });
          gsap.set(pins, { scale: 0, autoAlpha: 0, rotation: -12, transformOrigin: "50% 100%" });
          gsap.set(props, { scale: 0, transformOrigin: "50% 50%" });
          gsap.set(swish, { scale: 0, autoAlpha: 0, rotation: -30 });
          gsap.set(confetti, { autoAlpha: 0 });

          // 1) Tembakan: timeline terpisah yang tidak ikut scroll, jadi selalu tuntas sampai bola di lantai.
          //    Bergerak relatif terhadap ujung jalur (grup .bola-tembak), jadi tidak berebut dengan jalur.
          const rel = L.shot.map((p) => ({ x: p.x - end.x, y: p.y - end.y }));
          const last = rel[rel.length - 1];
          const shot = gsap.timeline({ paused: true });
          shot
            .to(shadow, { autoAlpha: 0, duration: 0.2 }, 0)
            .to(shotG, { duration: 1, ease: "power1.inOut", motionPath: { path: rel, curviness: 1.2 } }, 0)
            .to(spin, { rotation: "-=540", svgOrigin: "0 0", duration: 1, ease: "power1.out" }, 0)
            // Masuk ring: turun lurus lewat jaring sampai lantai, lalu memantul kecil.
            .to(shotG, { x: last.x, y: L.hoop.y + L.drop - end.y, duration: 0.42, ease: "power2.in" })
            .to(net, { scaleY: 1.28, scaleX: 0.9, duration: 0.12, ease: "power2.out", yoyo: true, repeat: 1, transformOrigin: "50% 0%" }, "<0.1")
            .to(shotG, { y: "-=18", duration: 0.16, ease: "power2.out", yoyo: true, repeat: 1 })
            .to(swish, { scale: 1, autoAlpha: 1, rotation: -8, duration: 0.45, ease: "back.out(3)" }, "<-0.25")
            // Label "Final" baru muncul setelah bola masuk, supaya tidak menutupi lambungan bola.
            .to(finalPin, { scale: 1, autoAlpha: 1, rotation: 0, duration: 0.4, ease: "back.out(2.5)" }, "<0.1");
          const SPLASH = 1.1; // detik ke-1,1: bola sedang lewat jaring
          confetti.forEach((c, i) => {
            // Menyembur ke samping dan ke bawah ring, menjauhi label "Final" di atasnya.
            const angle = -0.1 * Math.PI + (i / (confetti.length - 1)) * 1.2 * Math.PI;
            const dist = 55 + (i % 3) * 24;
            shot.fromTo(
              c,
              { x: 0, y: 0, rotation: 0, autoAlpha: 1 },
              { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, rotation: 220 + i * 40, svgOrigin: "0 0", duration: 0.6, ease: "power2.out" },
              SPLASH,
            );
          });

          let fired = false; // sudah ditembak atau belum

          // 2) Perjalanan: ikut scroll.
          const BOUNCES = L.key === "lebar" ? 9 : 11;
          const tl = gsap.timeline({
            defaults: { ease: "none" },
            scrollTrigger: { trigger: board, start: "top 80%", end: L.key === "lebar" ? "bottom 92%" : "bottom 80%", scrub: 0.6 },
            onUpdate() {
              // Sampai ujung jalur: tembak sampai tuntas. Kembali ke atas: tarik balik tembakannya dengan cepat.
              const p = this.progress();
              const want = fired ? p > 0.97 : p >= 0.995;
              if (want === fired) return;
              fired = want;
              if (want) shot.timeScale(1).play();
              else shot.timeScale(5).reverse();
            },
          });
          tl.to(reveal, { strokeDashoffset: 0, duration: 1 }, 0);
          tl.to(ball, { duration: 1, motionPath: { path, align: path, alignOrigin: [0.5, 0.5] } }, 0);
          tl.to(spin, { rotation: 900, svgOrigin: "0 0", duration: 1 }, 0);
          // Dribel: bola naik-turun dan bayangannya mengecil saat bola di atas. Jumlah pantulan genap, jadi berakhir di lantai.
          tl.to(hop, { y: -22, duration: 1 / (BOUNCES * 2), ease: "power1.out", repeat: BOUNCES * 2 - 1, yoyo: true }, 0);
          tl.to(shadow, { scale: 0.55, opacity: 0.12, svgOrigin: "0 22", duration: 1 / (BOUNCES * 2), ease: "power1.out", repeat: BOUNCES * 2 - 1, yoyo: true }, 0);
          props.forEach((p, i) => tl.to(p, { scale: 1, duration: 0.05, ease: "back.out(3)" }, (i / props.length) * 0.9));
          levelPins.forEach((pin, i) => {
            tl.to(pin, { scale: 1, autoAlpha: 1, rotation: 0, duration: 0.07, ease: "back.out(2.5)" }, Math.max(0, at[i] - 0.03));
          });

          return () => shot.kill();
        });
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className="rounded-[22px] border-[6px] border-arang bg-arang shadow-[10px_10px_0_var(--color-arang)]">
      {LAYOUTS.map((L) => {
        const H = L.hoop;
        const pins = [...L.levels, { x: H.x, y: H.y - 74 }];
        return (
          <div
            key={L.key}
            data-peta={L.key}
            className={`kayu relative overflow-hidden rounded-[14px] text-arang ${L.className}`}
            style={{ aspectRatio: `${L.w} / ${L.h}` }}
          >
            <svg aria-hidden="true" viewBox={`0 0 ${L.w} ${L.h}`} className="absolute inset-0 h-full w-full">
              <defs>
                <mask id={`mask-${L.key}`} maskUnits="userSpaceOnUse">
                  <path className="jalur-mask" d={L.d} fill="none" stroke="#fff" strokeWidth="24" strokeLinecap="round" />
                </mask>
              </defs>

              {L.court}

              {/* Tanda taktik X dan O seperti di papan pelatih */}
              {L.marks.map((m, i) => (
                <g key={`m${i}`} className="hiasan" transform={`translate(${m.x} ${m.y})`}>
                  {m.t === "x" ? (
                    <path d="M-12 -12 L12 12 M12 -12 L-12 12" stroke="#151112" strokeWidth="5" strokeLinecap="round" opacity="0.55" />
                  ) : (
                    <circle r="13" fill="none" stroke="#151112" strokeWidth="5" opacity="0.45" />
                  )}
                </g>
              ))}

              {/* Cone latihan */}
              {L.cones.map((c, i) => (
                <g key={`c${i}`} className="hiasan" transform={`translate(${c.x} ${c.y})`}>
                  <ellipse cy="16" rx="20" ry="6" fill="#151112" opacity="0.18" />
                  <path d="M-16 14 H16 L5 -22 H-5 Z" fill="#E2671F" stroke="#151112" strokeWidth="2.5" strokeLinejoin="round" />
                  <path d="M-10 0 H10" stroke="#fff" strokeWidth="5" />
                  <rect x="-20" y="12" width="40" height="6" rx="2" fill="#E2671F" stroke="#151112" strokeWidth="2.5" />
                </g>
              ))}

              <path className="jalur" d={L.d} fill="none" stroke="#151112" strokeOpacity="0.14" strokeWidth="6" strokeLinecap="round" />
              <path d={L.d} fill="none" stroke="#151112" strokeWidth="5" strokeLinecap="round" strokeDasharray="2 16" mask={`url(#mask-${L.key})`} />

              {/* Ring final, bagian belakang: tiang, papan, dan setengah ring belakang (di belakang bola) */}
              <g transform={`translate(${H.x} ${H.y})`}>
                <ellipse cy={L.drop + 18} rx="30" ry="7" fill="#151112" opacity="0.2" />
                <rect x="-42" y="-68" width="84" height="58" rx="5" fill="#fff" stroke="#151112" strokeWidth="3" />
                <rect x="-16" y="-40" width="32" height="24" fill="none" stroke="#D10700" strokeWidth="3.5" />
                <path d="M-26 0 A26 7 0 0 1 26 0" fill="none" stroke="#A30500" strokeWidth="4" />
              </g>

              {/* Bola: posisi di jalur (.bola-peta) > tembakan (.bola-tembak) > dribel (.bola-pantul) > putaran */}
              <g className="bola-peta" transform={`translate(${L.start.x} ${L.start.y})`}>
                <ellipse className="bola-bayang" cy="22" rx="16" ry="5" fill="#151112" opacity="0.25" />
                <g className="bola-tembak">
                  <g className="bola-pantul">
                    <g className="bola-putar-peta">
                      <circle r="17" fill="#E2671F" stroke="#151112" strokeWidth="2.4" />
                      <path d="M0 -17 V17 M-17 0 H17 M-11 -12 C-4 -5 -4 5 -11 12 M11 -12 C4 -5 4 5 11 12" fill="none" stroke="#151112" strokeWidth="1.8" />
                    </g>
                  </g>
                </g>
              </g>

              {/* Ring final, bagian depan: jaring dan setengah ring depan (menutupi bola saat masuk) */}
              <g transform={`translate(${H.x} ${H.y})`}>
                <g className="jaring">
                  <path d="M-25 2 L-15 36 M-13 5 L-7 36 M0 6 V36 M13 5 L7 36 M25 2 L15 36 M-21 16 H21 M-17 28 H17 M-15 36 H15" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
                  <path d="M-25 2 L-15 36 M-13 5 L-7 36 M0 6 V36 M13 5 L7 36 M25 2 L15 36 M-21 16 H21 M-17 28 H17 M-15 36 H15" fill="none" stroke="#151112" strokeWidth="1" strokeLinecap="round" opacity="0.6" />
                </g>
                <path d="M-26 0 A26 7 0 0 0 26 0" fill="none" stroke="#D10700" strokeWidth="4.5" strokeLinecap="round" />
                <g>
                  {CONFETTI.map((color, i) => (
                    <rect key={i} className="konfeti" x="-4" y="-7" width="8" height="14" rx="2" fill={color} stroke="#151112" strokeWidth="1.2" opacity="0" />
                  ))}
                </g>
              </g>
            </svg>

            {/* Titik mulai */}
            <span
              className="absolute -translate-x-1/2 translate-y-[30px] -rotate-3 rounded-md border-[3px] border-arang bg-white px-2.5 py-0.5 text-[13px] font-bold whitespace-nowrap shadow-[3px_3px_0_var(--color-arang)]"
              style={{ left: pct(L.start.x, L.w), top: pct(L.start.y, L.h) }}
            >
              Kamu di sini
            </span>

            {/* Level 1, Level 2, dan label Final di atas papan ring */}
            {pins.map((p, i) => {
              const last = i === pins.length - 1;
              return (
                <div key={i} className="pin absolute -translate-x-1/2 -translate-y-full" style={{ left: pct(p.x, L.w), top: pct(p.y, L.h) }}>
                  <div className="flex flex-col items-center transition-transform duration-300 hover:-translate-y-1 hover:-rotate-3">
                    <span
                      className={`w-max max-w-[150px] rounded-lg border-[3px] border-arang px-3 py-1.5 text-center leading-tight shadow-[4px_4px_0_var(--color-arang)] md:max-w-[200px] ${last ? "bg-merah text-white" : "mb-2 bg-white"}`}
                    >
                      <span className={`display block text-[13px] ${last ? "text-emas" : "text-merah"}`}>{last ? "Final" : `Level ${i + 1}`}</span>
                      <span className="block text-[14px] font-semibold md:text-[15px]">{steps[i]}</span>
                    </span>
                    {!last && <LevelBadge n={i + 1} />}
                  </div>
                </div>
              );
            })}

            {/* Tulisan saat bola masuk ring */}
            <span
              aria-hidden="true"
              className="swish ledakan display absolute grid size-[92px] -translate-x-1/2 -translate-y-1/2 place-items-center bg-emas text-[21px] text-arang md:size-[112px] md:text-[25px]"
              style={{ left: pct(H.x - (L.key === "lebar" ? 120 : 110), L.w), top: pct(H.y - (L.key === "lebar" ? 40 : 45), L.h) }}
            >
              Swish!
            </span>
          </div>
        );
      })}
      <ol className="sr-only">
        {steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
    </div>
  );
}

/** Lencana level: ledakan komik dengan ikon langkah. */
function LevelBadge({ n }: { n: number }) {
  return (
    <span className="relative grid size-[58px] place-items-center">
      <span className="ledakan absolute inset-0 bg-arang" />
      <span className="ledakan absolute inset-[4px] bg-emas" />
      <svg aria-hidden="true" width="26" height="26" viewBox="0 0 26 26" className="relative" fill="none" stroke="#151112" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        {n === 1 ? (
          // Formulir
          <>
            <rect x="5" y="3" width="16" height="20" rx="2" fill="#fff" />
            <path d="M9 9h8M9 13h8M9 17h5" />
          </>
        ) : (
          // Panggung Tour and Exhibition
          <>
            <path d="M3 21h20M5 21V11h16v10" fill="#fff" />
            <path d="M3 11 13 4l10 7" />
            <circle cx="13" cy="15.5" r="2.2" fill="#D10700" stroke="none" />
          </>
        )}
      </svg>
    </span>
  );
}
