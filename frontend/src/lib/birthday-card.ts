// Kartu ucapan ulang tahun 1080×1920 (ukuran story Instagram), digambar di browser dengan canvas.
// Gaya komik situs: latar merah bersinar, titik halftone, bingkai arang tebal, bayangan keras.

import { MONTHS } from "@/lib/birthday";
import { initials } from "@/lib/format";

export const W = 1080;
export const H = 1920;
const MERAH = "#d10700";
const MERAH_TUA = "#a30500";
const ARANG = "#151112";
const EMAS = "#f2b705";

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Nama huruf yang dipakai kelas `display` (Barlow Condensed dari next/font). */
function displayFont(): string {
  const probe = document.createElement("span");
  probe.className = "display";
  document.body.appendChild(probe);
  const family = getComputedStyle(probe).fontFamily;
  probe.remove();
  return family || "'Arial Narrow', sans-serif";
}

function rays(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.09)";
  const n = 22;
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const b = a + Math.PI / n;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * 2400, cy + Math.sin(a) * 2400);
    ctx.lineTo(cx + Math.cos(b) * 2400, cy + Math.sin(b) * 2400);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Titik halftone yang membesar ke arah pojok. */
function halftone(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  w: number,
  h: number,
  fromRight: boolean,
  fromBottom: boolean,
) {
  ctx.save();
  ctx.fillStyle = EMAS;
  const step = 34;
  for (let y = y0; y < y0 + h; y += step) {
    for (let x = x0; x < x0 + w; x += step) {
      const fx = fromRight ? (x - x0) / w : 1 - (x - x0) / w;
      const fy = fromBottom ? (y - y0) / h : 1 - (y - y0) / h;
      const r = Math.max(0, fx * fy * 14 - 1);
      if (r <= 0.5) continue;
      ctx.beginPath();
      ctx.arc(x + ((y / step) % 2 ? step / 2 : 0), y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Kotak komik: isi, bingkai arang, bayangan keras ke kanan bawah. */
function comicBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  shadow = 18,
  radius = 22,
) {
  ctx.fillStyle = ARANG;
  ctx.beginPath();
  ctx.roundRect(x + shadow, y + shadow, w, h, radius);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.strokeStyle = ARANG;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.stroke();
}

/** Teks satu baris yang mengecil sampai muat di `maxWidth`. */
function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  font: (size: number) => string,
  start: number,
  maxWidth: number,
): number {
  let size = start;
  ctx.font = font(size);
  while (ctx.measureText(text).width > maxWidth && size > 40) {
    size -= 4;
    ctx.font = font(size);
  }
  return size;
}

export type CardPerson = {
  full_name: string;
  photo_url: string | null;
  birth_day: number;
  birth_month: number;
};

export function dateText(day: number, month: number) {
  return `${day} ${MONTHS[month - 1]}`;
}

function newCanvas() {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Browser tidak bisa menggambar kartu.");
  return { canvas, ctx };
}

function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Gagal membuat gambar."))),
      "image/png",
    ),
  );
}

/** Gambar menutupi kotak (dipotong lebih banyak dari bawah: wajah biasanya di sepertiga atas). */
function cover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  topBias = true,
) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(
    img,
    x + (w - dw) / 2,
    topBias ? y + Math.min(0, (h - dh) * 0.25) : y + (h - dh) / 2,
    dw,
    dh,
  );
}

// Posisi tetap foto, nama, dan tanggal (sama untuk Bawaan FABBIS dan template Canva).
const PHOTO = { cx: W / 2, cy: 1080, w: 640, h: 760, tilt: 0.035 };
const NAME = { cx: W / 2, top: 1500, maxW: W - 120, tilt: -0.025 };
const DATE_BASELINE = 1780;

/** Latar Bawaan FABBIS: merah bersinar, halftone, logo, judul miring, dan kaki. */
async function builtInBackground(
  ctx: CanvasRenderingContext2D,
  family: string,
) {
  const display = (size: number) => `700 ${size}px ${family}`;
  const bg = ctx.createRadialGradient(W / 2, 820, 80, W / 2, 820, 1300);
  bg.addColorStop(0, MERAH);
  bg.addColorStop(1, MERAH_TUA);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  rays(ctx, W / 2, 820);
  halftone(ctx, 0, 0, 420, 420, false, false);
  halftone(ctx, W - 420, H - 520, 420, 520, true, true);

  const logo = await loadImage("/logo-fabbis.png");
  if (logo) {
    const s = 190;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.35)";
    ctx.shadowBlur = 20;
    ctx.drawImage(logo, W / 2 - s / 2, 90, s, s);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(W / 2, 400);
  ctx.rotate(-0.05);
  ["SELAMAT", "ULANG TAHUN!"].forEach((t, i) => {
    ctx.font = display(i === 0 ? 96 : 132);
    const bw = ctx.measureText(t).width + 70;
    const bh = i === 0 ? 110 : 150;
    const by = i === 0 ? -70 : 50;
    const bx = i === 0 ? -60 : 30;
    comicBox(ctx, -bw / 2 + bx, by, bw, bh, i === 0 ? "#fff" : EMAS, 14, 16);
    ctx.fillStyle = ARANG;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(t, bx, by + bh / 2 + 4);
  });
  ctx.restore();

  ctx.fillStyle = "#fff";
  ctx.font = `600 40px ${family}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(
    "FAMILY OF BASKETBALL · UIN SUNAN GUNUNG DJATI BANDUNG",
    W / 2,
    1862,
  );
}

/** Foto berbingkai, nama di kotak arang, dan tanggal emas: terbaca di atas latar apa pun. */
function foreground(
  ctx: CanvasRenderingContext2D,
  person: CardPerson,
  photo: HTMLImageElement | null,
  family: string,
) {
  const display = (size: number) => `700 ${size}px ${family}`;

  ctx.save();
  ctx.translate(PHOTO.cx, PHOTO.cy);
  ctx.rotate(PHOTO.tilt);
  const { w: fw, h: fh } = PHOTO;
  comicBox(ctx, -fw / 2, -fh / 2, fw, fh, "#fff", 24, 26);
  const inset = 26;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(
    -fw / 2 + inset,
    -fh / 2 + inset,
    fw - inset * 2,
    fh - inset * 2,
    12,
  );
  ctx.clip();
  if (photo) {
    cover(
      ctx,
      photo,
      -fw / 2 + inset,
      -fh / 2 + inset,
      fw - inset * 2,
      fh - inset * 2,
    );
  } else {
    ctx.fillStyle = EMAS;
    ctx.fillRect(-fw / 2, -fh / 2, fw, fh);
    ctx.fillStyle = ARANG;
    ctx.font = display(260);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(initials(person.full_name), 0, 10);
  }
  ctx.restore();
  ctx.restore();

  const name = person.full_name.toUpperCase();
  const size = fitText(ctx, name, display, 112, W - 220);
  const nw = Math.min(NAME.maxW, ctx.measureText(name).width + 90);
  const nh = size + 60;
  ctx.save();
  ctx.translate(NAME.cx, NAME.top);
  ctx.rotate(NAME.tilt);
  comicBox(ctx, -nw / 2, 0, nw, nh, ARANG, 0, 18);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(-nw / 2 + 12, 12, nw - 24, nh - 24, 12);
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.font = display(size);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(name, 0, nh / 2 + 4);
  ctx.restore();

  // Tanggal emas bergaris arang supaya tetap terbaca di latar terang.
  const date = dateText(person.birth_day, person.birth_month).toUpperCase();
  ctx.font = display(84);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.lineJoin = "round";
  ctx.lineWidth = 14;
  ctx.strokeStyle = ARANG;
  ctx.strokeText(date, W / 2, DATE_BASELINE);
  ctx.fillStyle = EMAS;
  ctx.fillText(date, W / 2, DATE_BASELINE);
}

/** Huruf kartu, setelah semua huruf halaman siap. */
async function cardFont(): Promise<string> {
  await document.fonts.ready;
  return displayFont();
}

/**
 * Kartu PNG 1080×1920 untuk satu orang. `backgroundUrl` = gambar template dari Canva;
 * `null` = latar Bawaan FABBIS.
 */
export async function drawBirthdayCard(
  person: CardPerson,
  backgroundUrl: string | null = null,
): Promise<Blob> {
  const family = await cardFont();
  const { canvas, ctx } = newCanvas();
  const [background, photo] = await Promise.all([
    backgroundUrl ? loadImage(backgroundUrl) : Promise.resolve(null),
    person.photo_url ? loadImage(person.photo_url) : Promise.resolve(null),
  ]);
  if (backgroundUrl && !background)
    throw new Error("Gambar template gagal dimuat. Coba lagi.");
  if (background) cover(ctx, background, 0, 0, W, H, false);
  else await builtInBackground(ctx, family);
  foreground(ctx, person, photo, family);
  return toPng(canvas);
}

/** Desain Bawaan FABBIS tanpa foto, nama, dan tanggal: contoh untuk diubah di Canva. */
export async function drawBlankBackground(): Promise<Blob> {
  const family = await cardFont();
  const { canvas, ctx } = newCanvas();
  await builtInBackground(ctx, family);
  return toPng(canvas);
}

/** Mengunduh gambar di browser. */
export function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Nama file kartu: `ulang-tahun-nama-depan.png`. */
export function cardFileName(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `ulang-tahun-${slug || "anggota"}.png`;
}
