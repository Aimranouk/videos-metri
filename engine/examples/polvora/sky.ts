import { hash } from '../../src';

export interface Burst { t0: number; x: number; y: number; r: number; n: number; col: [string, string]; kind: 'peony' | 'heart' | 'willow' | 'ring' | 'crackle'; depth: number; trail?: boolean }

const G: [string, string] = ['255,214,90', '255,250,220'];
const PINK: [string, string] = ['255,60,150', '120,240,255'];
const CYAN: [string, string] = ['40,230,255', '200,255,255'];
const RED: [string, string] = ['255,80,60', '255,170,60'];
const LIME: [string, string] = ['190,255,70', '255,255,160'];
const MAG: [string, string] = ['230,70,210', '255,200,250'];

export const BURSTS: Burst[] = [
  // early neighbours, far away
  { t0: 3.2, x: 880, y: 520, r: 110, n: 46, col: CYAN, kind: 'peony', depth: 0.5, trail: true },
  { t0: 4.3, x: 260, y: 470, r: 90, n: 40, col: MAG, kind: 'peony', depth: 0.5, trail: true },
  // the show (action plane, sky shot)
  { t0: 26.6, x: 572, y: -900, r: 330, n: 90, col: PINK, kind: 'heart', depth: 1 },
  { t0: 26.95, x: 230, y: -480, r: 260, n: 70, col: G, kind: 'peony', depth: 1, trail: true },
  { t0: 27.25, x: 860, y: -380, r: 230, n: 64, col: CYAN, kind: 'ring', depth: 1, trail: true },
  { t0: 27.5, x: 330, y: -1120, r: 280, n: 80, col: RED, kind: 'crackle', depth: 1, trail: true },
  { t0: 27.85, x: 820, y: -1080, r: 260, n: 70, col: LIME, kind: 'peony', depth: 1, trail: true },
  { t0: 28.25, x: 540, y: -560, r: 380, n: 110, col: G, kind: 'willow', depth: 1, trail: true },
  { t0: 28.7, x: 200, y: -250, r: 200, n: 60, col: MAG, kind: 'peony', depth: 1, trail: true },
  { t0: 28.95, x: 900, y: -720, r: 220, n: 60, col: CYAN, kind: 'peony', depth: 1, trail: true },
  // aftermath, distant
  { t0: 29.9, x: 260, y: 560, r: 150, n: 54, col: G, kind: 'peony', depth: 0.15, trail: true },
  { t0: 31.0, x: 820, y: 520, r: 140, n: 50, col: PINK, kind: 'ring', depth: 0.15, trail: true },
  { t0: 32.3, x: 400, y: 500, r: 160, n: 54, col: LIME, kind: 'peony', depth: 0.15, trail: true },
  { t0: 33.5, x: 900, y: 580, r: 130, n: 48, col: CYAN, kind: 'peony', depth: 0.15, trail: true },
  { t0: 35.0, x: 300, y: 520, r: 170, n: 60, col: G, kind: 'willow', depth: 0.15, trail: true },
  { t0: 36.3, x: 820, y: 500, r: 150, n: 54, col: MAG, kind: 'peony', depth: 0.15, trail: true },
  { t0: 37.5, x: 520, y: 470, r: 180, n: 64, col: RED, kind: 'crackle', depth: 0.15, trail: true },
];

const heart = (u: number) => {
  const a = u * Math.PI * 2, s = Math.sin(a);
  return { x: (16 * s * s * s) / 17, y: -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17 };
};

function life(b: Burst) { return b.kind === 'willow' ? 2.6 : b.kind === 'heart' ? 2.4 : 1.7; }

/** Stateless fireworks: every spark's position is a function of time since the burst. */
export function drawBursts(c: CanvasRenderingContext2D, t: number, list: Burst[]): void {
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.lineCap = 'round';
  const k = 0.42 + 0.58 * Math.min(1, list[0]?.depth ?? 1);
  for (const b of list) {
    const L = life(b);
    if (t < b.t0 - 0.55 || t > b.t0 + L) continue;
    if (t < b.t0) {
      if (!b.trail) continue;
      const u = 1 - (b.t0 - t) / 0.55, e = 1 - (1 - u) * (1 - u);
      const y = b.y + 700 * (1 - e) * (b.depth < 1 ? 0.6 : 1);
      for (let j = 0; j < 6; j++) { c.fillStyle = `rgba(255,220,160,${0.9 - j * 0.14})`; c.beginPath(); c.arc(b.x + Math.sin(j + t * 9) * 1.5, y + j * 12, (5 - j * 0.6) * k, 0, Math.PI * 2); c.fill(); }
      continue;
    }
    const a = t - b.t0;
    if (a < 0.25) {
      const r = b.r * 1.1 * (0.5 + a * 2);
      const g = c.createRadialGradient(b.x, b.y, 0, b.x, b.y, r);
      g.addColorStop(0, `rgba(${b.col[1]},${0.7 * (1 - a / 0.25)})`); g.addColorStop(1, `rgba(${b.col[0]},0)`);
      c.fillStyle = g; c.fillRect(b.x - r, b.y - r, r * 2, r * 2);
    }
    const grav = b.kind === 'willow' ? 150 : 55;
    for (let i = 0; i < b.n; i++) {
      const h1 = hash(i * 1.913 + b.t0 * 7), h2 = hash(i * 3.71 + b.t0);
      let dx: number, dy: number;
      if (b.kind === 'heart') { const p = heart(i / b.n); dx = p.x; dy = p.y; }
      else if (b.kind === 'ring') { const q = (i / b.n) * Math.PI * 2; dx = Math.cos(q); dy = Math.sin(q) * 0.55; }
      else { const q = (i / b.n) * Math.PI * 2 + h1 * 0.3; const rr = 0.75 + 0.25 * h2; dx = Math.cos(q) * rr; dy = Math.sin(q) * rr; }
      const pos = (age: number) => { const s = 1 - Math.exp(-3.4 * age); return { x: b.x + dx * b.r * s, y: b.y + dy * b.r * s + grav * age * age * 0.5 }; };
      const fade = Math.pow(Math.max(0, 1 - a / L), 1.2);
      const tw = a > L * 0.55 ? 0.4 + 0.6 * Math.abs(Math.sin(a * 30 + i)) : 1;
      const col = i % 3 === 0 ? b.col[1] : b.col[0];
      const p0 = pos(a), p1 = pos(Math.max(0, a - (b.kind === 'willow' ? 0.35 : 0.14)));
      c.strokeStyle = `rgba(${col},${0.85 * fade * tw})`;
      c.lineWidth = (b.kind === 'heart' ? 6 : 4.5) * k * (0.6 + 0.4 * fade);
      c.beginPath(); c.moveTo(p1.x, p1.y); c.lineTo(p0.x, p0.y); c.stroke();
      c.fillStyle = `rgba(255,255,240,${fade * tw})`;
      c.beginPath(); c.arc(p0.x, p0.y, 3.4 * k, 0, Math.PI * 2); c.fill();
      if (b.kind === 'crackle' && a > 0.6 && hash(i + Math.floor(a * 14)) > 0.7) {
        c.fillStyle = `rgba(255,255,255,${fade})`; c.beginPath(); c.arc(p0.x + 6, p0.y - 4, 5 * k, 0, Math.PI * 2); c.fill();
      }
    }
  }
  c.restore();
}
