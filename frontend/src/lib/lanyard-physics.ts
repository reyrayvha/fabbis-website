// Fisika kartu bertali: berayun, ditarik, disentuh kursor, dibalik.
// Gerak terinspirasi komponen "Lanyard Team" karya El Mehdi Sekrare (lisensi MIT).
// Bekerja langsung pada DOM: elemen [data-lan] berisi .lan-g, .lan-strap, .lan-card, .lan-in, .lan-face, .lan-flip.

const RAIL = 18;
const G = 2600;
const SWING = 0.85;
const HK = 95;
const HD = 7;
const SK = 260;
const SD = 16;
const FK = 170;
const FD = 2 * Math.sqrt(170) * 0.72;
const DK = 110;
const DD = 2 * Math.sqrt(110) * 0.5;
const MAXA = 1.25;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

type Parts = {
  col: HTMLElement;
  g: HTMLElement;
  strap: HTMLElement;
  card: HTMLElement;
  inner: HTMLElement;
  front: HTMLElement;
  back: HTMLElement;
  flipFront: HTMLButtonElement;
  flipBack: HTMLButtonElement;
  L: number;
};

export type LanyardHandle = {
  /** Dorong semua kartu, misalnya dari kecepatan scroll. */
  nudge: (v: number) => void;
  detach: () => void;
};

export function attachLanyard(stage: HTMLElement): LanyardHandle {
  const q = <T extends Element>(root: Element, sel: string) => root.querySelector(sel) as T;
  const parts: Parts[] = Array.from(stage.querySelectorAll<HTMLElement>("[data-lan]")).map((col) => {
    const faces = col.querySelectorAll<HTMLElement>(".lan-face");
    const flips = col.querySelectorAll<HTMLButtonElement>(".lan-flip");
    const g = q<HTMLElement>(col, ".lan-g");
    return {
      col,
      g,
      strap: q<HTMLElement>(col, ".lan-strap"),
      card: q<HTMLElement>(col, ".lan-card"),
      inner: q<HTMLElement>(col, ".lan-in"),
      front: faces[0],
      back: faces[1],
      flipFront: flips[0],
      flipBack: flips[1],
      L: Number(g.dataset.len) || 120,
    };
  });
  const n = parts.length;
  const zeros = () => new Array<number>(n).fill(0);
  const S = {
    th: zeros(), om: zeros(), acc: zeros(), ph: zeros(), pv: zeros(),
    s: new Array<number>(n).fill(1), sv: zeros(), f: zeros(), fv: zeros(), ft: zeros(),
    dy: zeros(), dv: zeros(), delay: zeros(),
  };
  parts.forEach((p) => (p.back.inert = true));

  let drag = -1;
  let raf = 0;
  let last = 0;
  let t0 = 0;
  let visible = false;
  let entered = false;
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reduced = mq.matches;

  const paint = (i: number) => {
    const p = parts[i];
    p.g.style.transform = `translate3d(0,${S.dy[i].toFixed(2)}px,0) rotate(${(-S.th[i]).toFixed(4)}rad)`;
    p.strap.style.transform = `scaleY(${S.s[i].toFixed(4)})`;
    p.card.style.transform = `translate3d(-50%,${((S.s[i] - 1) * p.L).toFixed(2)}px,0) rotate(${(-S.ph[i]).toFixed(4)}rad)`;
    p.inner.style.transform = `perspective(900px) rotateY(${(S.f[i] * 180 + clamp(-S.om[i] * 7, -22, 22)).toFixed(2)}deg)`;
  };

  const step = (now: number) => {
    const dt = last ? Math.min(1 / 30, (now - last) / 1000) : 1 / 60;
    last = now;
    const h = dt / 2;
    const t = now / 1000;
    for (let sub = 0; sub < 2; sub++) {
      for (let i = 0; i < n; i++) {
        const L = Math.max(40, parts[i].L);
        if (i !== drag) {
          const wind = 0.55 * Math.sin(t * 0.9 + i * 1.31) + 0.35 * Math.sin(t * 0.37 + i * 2.07);
          const a = -(G / L) * Math.sin(S.th[i]) - SWING * S.om[i] + wind;
          S.acc[i] = a;
          S.om[i] += a * h;
          S.th[i] = clamp(S.th[i] + S.om[i] * h, -MAXA, MAXA);
          const sa = -SK * (S.s[i] - 1) - SD * S.sv[i];
          S.sv[i] += sa * h;
          S.s[i] += S.sv[i] * h;
        }
        const pa = -HK * S.ph[i] - HD * S.pv[i] - S.acc[i] * 0.5;
        S.pv[i] += pa * h;
        S.ph[i] = clamp(S.ph[i] + S.pv[i] * h, -0.7, 0.7);
        const fa = -FK * (S.f[i] - S.ft[i]) - FD * S.fv[i];
        S.fv[i] += fa * h;
        S.f[i] += S.fv[i] * h;
        if (now - t0 > S.delay[i]) {
          const da = -DK * S.dy[i] - DD * S.dv[i];
          S.dv[i] += da * h;
          S.dy[i] += S.dv[i] * h;
        }
      }
    }
    for (let j = 0; j < n; j++) paint(j);
    raf = visible && !reduced ? requestAnimationFrame(step) : 0;
  };

  const kick = () => {
    if (reduced || raf || !visible) return;
    last = 0;
    raf = requestAnimationFrame(step);
  };

  const setFlip = (i: number, v: boolean) => {
    S.ft[i] = v ? 1 : 0;
    parts[i].flipFront.setAttribute("aria-pressed", v ? "true" : "false");
    parts[i].front.inert = v;
    parts[i].back.inert = !v;
    if (reduced) {
      S.f[i] = S.ft[i];
      paint(i);
    } else {
      S.om[i] += (i % 2 ? -1 : 1) * 1.4;
      kick();
    }
  };

  const anchor = (i: number) => {
    const r = parts[i].col.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + RAIL };
  };

  const ptr = { id: -1, i: -1, x: 0, y: 0, grab: 1, moved: false, lastT: 0 };
  const offs: Array<() => void> = [];
  const on = <K extends keyof HTMLElementEventMap>(el: HTMLElement, type: K, fn: (e: HTMLElementEventMap[K]) => void) => {
    el.addEventListener(type, fn);
    offs.push(() => el.removeEventListener(type, fn));
  };

  parts.forEach((p, i) => {
    on(p.flipFront, "click", () => setFlip(i, true));
    on(p.flipBack, "click", () => setFlip(i, false));
    on(p.flipFront, "keydown", (e) => {
      if (e.key === "ArrowLeft") { S.om[i] -= 2.2; kick(); }
      if (e.key === "ArrowRight") { S.om[i] += 2.2; kick(); }
    });
    on(p.card, "pointerdown", (e) => {
      if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
      const a = anchor(i);
      Object.assign(ptr, { id: e.pointerId, i, x: e.clientX, y: e.clientY, moved: false, lastT: performance.now() });
      ptr.grab = Math.max(40, Math.hypot(e.clientX - a.x, e.clientY - a.y));
      p.card.setPointerCapture(e.pointerId);
    });
    on(p.card, "pointermove", (e) => {
      if (ptr.id !== e.pointerId || ptr.i !== i || reduced) return;
      if (!ptr.moved && Math.hypot(e.clientX - ptr.x, e.clientY - ptr.y) > 5) {
        ptr.moved = true;
        drag = i;
      }
      if (!ptr.moved) return;
      const a = anchor(i);
      const now = performance.now();
      const dt = Math.max(8, now - ptr.lastT) / 1000;
      const dx = e.clientX - a.x;
      const dy = Math.max(8, e.clientY - a.y);
      const th = clamp(Math.atan2(dx, dy), -MAXA, MAXA);
      const prev = S.th[i];
      S.th[i] = th;
      S.om[i] = S.om[i] * 0.4 + ((th - prev) / dt) * 0.6;
      S.s[i] = clamp(Math.hypot(dx, dy) / ptr.grab, 0.9, 1.22);
      S.sv[i] = 0;
      ptr.lastT = now;
      kick();
    });
    const up = (e: PointerEvent) => {
      if (ptr.id !== e.pointerId) return;
      ptr.id = -1;
      if (p.card.hasPointerCapture(e.pointerId)) p.card.releasePointerCapture(e.pointerId);
      if (drag === i) {
        drag = -1;
        S.om[i] = clamp(S.om[i], -9, 9);
        kick();
      } else if (!ptr.moved && e.type === "pointerup") {
        setFlip(i, S.ft[i] === 0);
      }
    };
    on(p.card, "pointerup", up);
    on(p.card, "pointercancel", up);
  });

  const brush = { x: 0, t: 0 };
  on(stage, "pointermove", (e) => {
    if (e.pointerType !== "mouse" || ptr.id >= 0 || reduced) return;
    const now = performance.now();
    const vx = brush.t ? (e.clientX - brush.x) / Math.max(8, now - brush.t) : 0;
    brush.x = e.clientX;
    brush.t = now;
    if (Math.abs(vx) < 0.05) return;
    parts.forEach((p, i) => {
      const r = p.card.getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
        S.om[i] = clamp(S.om[i] + vx * 0.9 * (150 / p.L), -6, 6);
        kick();
      }
    });
  });

  const onMq = () => {
    reduced = mq.matches;
    if (reduced) {
      for (let i = 0; i < n; i++) {
        S.th[i] = S.om[i] = S.ph[i] = S.pv[i] = S.dy[i] = S.dv[i] = 0;
        S.s[i] = 1;
        S.f[i] = S.ft[i];
        paint(i);
      }
    } else kick();
  };
  mq.addEventListener("change", onMq);

  const io = new IntersectionObserver(
    ([entry]) => {
      visible = !!entry?.isIntersecting;
      if (!visible) return;
      if (!entered) {
        entered = true;
        if (!reduced) {
          t0 = performance.now();
          const cardH = parts[0]?.card.offsetHeight || 272;
          for (let i = 0; i < n; i++) {
            S.dy[i] = -(RAIL + parts[i].L + cardH + 80);
            S.delay[i] = 90 * i + ((i * 37) % 60);
            S.om[i] = (i % 2 ? 1 : -1) * (0.6 + (i % 3) * 0.25);
            paint(i);
          }
        }
      }
      kick();
    },
    { threshold: 0.15 },
  );
  io.observe(stage);

  return {
    nudge(v: number) {
      if (reduced || drag >= 0) return;
      for (let i = 0; i < n; i++) S.om[i] = clamp(S.om[i] + v * (i % 2 ? 0.8 : 1), -6, 6);
      kick();
    },
    detach() {
      io.disconnect();
      mq.removeEventListener("change", onMq);
      cancelAnimationFrame(raf);
      offs.forEach((f) => f());
    },
  };
}
