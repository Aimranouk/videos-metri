import { type Paper, type V, clamp, hash } from '../../src';

/** Palette of a 1950s airline poster: few inks, flat gouache. */
export const C = {
  ink: '#1d1b2a', black: '#2a2735', rib: '#413c52', sheen: '#6a6384', cream: '#fff1d6', paper: '#f6dfb0',
  coral: '#f0603a', red: '#d92b34', deep: '#9c1b2e', mustard: '#f2b134', teal: '#0f6b70', night: '#0b3f4a', aqua: '#58b7ab',
  brown: '#8a4a26', tan: '#c98548', skin: '#eda877', skinDark: '#c97c52', pink: '#f58f8f', cheese: '#ffd25a', rind: '#d98a2b',
};

/** Rounded rectangle as a polygon. */
export function rr(x: number, y: number, w: number, h: number, r: number, n = 5): V[] {
  const out: V[] = [], k = Math.min(r, w / 2, h / 2);
  const cs: [number, number, number][] = [[x + w - k, y + k, -Math.PI / 2], [x + w - k, y + h - k, 0], [x + k, y + h - k, Math.PI / 2], [x + k, y + k, Math.PI]];
  for (const [cx, cy, a] of cs) for (let i = 0; i <= n; i++) out.push({ x: cx + Math.cos(a + (i / n) * Math.PI / 2) * k, y: cy + Math.sin(a + (i / n) * Math.PI / 2) * k });
  return out;
}
export function oval(x: number, y: number, rx: number, ry = rx, n = 26): V[] {
  return Array.from({ length: n }, (_, i) => ({ x: x + Math.cos((i / n) * Math.PI * 2) * rx, y: y + Math.sin((i / n) * Math.PI * 2) * ry }));
}

/** Thin drawing helper: flat gouache shapes with stable seeds. */
export class Kit {
  private n = 1;
  constructor(readonly p: Paper) {}
  get c(): CanvasRenderingContext2D { return this.p.context; }
  seed(n: number): void { this.n = n; }
  /** Flat shape. */
  s(poly: V[], fill: string | CanvasGradient, tear = 0.8): void {
    this.p.piece(poly, fill, { seed: this.n++, tear, shadow: 0, edge: false, texture: 0 });
  }
  blob(pts: V[], fill: string, tear = 0.8): void { this.p.blob(pts, fill, { seed: this.n++, tear, shadow: 0, edge: false, texture: 0 }); }
  tube(pts: V[], a: number, b: number, fill: string): void { this.p.tube(pts, a, b, fill, { seed: this.n++, tear: 0.5, shadow: 0, edge: false, texture: 0 }); }
  line(pts: V[], color: string, w: number): void { this.p.line(pts, color, w); }
  sheet(draw: () => void, o: { shadow?: number; rim?: string; rimW?: number; shade?: number; texture?: number } = {}): void {
    this.p.sheet({ shadow: o.shadow ?? 10, texture: o.texture ?? 0.34, edge: false, rim: o.rim ? { color: o.rim, width: o.rimW ?? 6 } : undefined, shade: o.shade ? { color: 'rgba(10,5,30,0.3)', width: o.shade } : undefined }, draw);
  }
  /** Draw in a local frame. */
  at(x: number, y: number, rot: number, sx: number, sy: number, draw: () => void): void {
    const c = this.c;
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(sx, sy);
    try { draw(); } finally { c.restore(); }
  }
  text(str: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'center', rot = 0): void {
    const c = this.c;
    c.save(); c.translate(x, y); c.rotate(rot); c.font = font; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = color; c.fillText(str, 0, 0); c.restore();
  }
  /** Dry-brush streaks: the bristle marks of a gouache poster. */
  brush(x: number, y: number, w: number, h: number, color: string, count: number, seed: number, alpha = 0.16): void {
    const c = this.c;
    c.save(); c.globalAlpha = alpha; c.strokeStyle = color; c.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const a = hash(seed + i * 3.1), b = hash(seed + i * 7.7), l = hash(seed + i * 5.3);
      c.lineWidth = 1 + hash(seed + i) * 4;
      const x0 = x + a * w, y0 = y + b * h, len = (0.1 + l * 0.3) * w;
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(Math.min(x + w, x0 + len), y0 + (l - 0.5) * 5); c.stroke();
    }
    c.restore();
  }
}

/** Ease-out with one elastic overshoot: how stickers and tags arrive. */
export const pop = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : 1 - Math.exp(-6 * u) * Math.cos(u * 11));
/** Decaying wobble after an impact. */
export const ring = (t: number, f = 22, d = 6): number => (t < 0 ? 0 : Math.exp(-d * t) * Math.sin(f * t));
export const eo = (u: number): number => 1 - (1 - clamp(u)) ** 3;

export interface FaceOpts {
  t: number; look?: V; lid?: number; brow?: number; open?: number; mood?: 'shout' | 'sad' | 'smug' | 'happy' | 'calm';
  iris?: string; lidColor: string; browColor: string; gap?: number; r?: number; lash?: boolean; seed?: number; glasses?: string; lip?: string;
}
/** A poster face around (0,0): two big eyes, brows, a cut-out mouth. */
export function face(k: Kit, o: FaceOpts): void {
  const c = k.c, r = o.r ?? 46, gap = o.gap ?? 56, look = o.look ?? { x: 0, y: 0 }, mood = o.mood ?? 'calm';
  const seed = o.seed ?? 1, beat = (o.t + hash(seed) * 3) % 3.1, blink = beat < 0.14 && mood !== 'shout' ? Math.sin((beat / 0.14) * Math.PI) : 0;
  const lid = Math.max(o.lid ?? 0.18, blink), wide = mood === 'shout' ? 1.14 : 1;
  for (const s of [-1, 1]) {
    const x = s * gap, ry = r * 1.16 * wide;
    c.save();
    c.beginPath(); c.ellipse(x, 0, r, ry, 0, 0, 7); c.fillStyle = C.cream; c.fill(); c.clip();
    const ix = x + look.x * r * 0.4, iy = look.y * r * 0.42 + 3, ir = r * (mood === 'shout' ? 0.44 : 0.56);
    c.fillStyle = o.iris ?? '#8a4a26'; c.beginPath(); c.arc(ix, iy, ir, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,200,120,0.4)'; c.beginPath(); c.arc(ix, iy + ir * 0.2, ir * 0.78, 0.2, Math.PI - 0.2); c.fill();
    c.fillStyle = '#17131f'; c.beginPath(); c.arc(ix, iy, ir * 0.58, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(ix - ir * 0.3, iy - ir * 0.36, ir * 0.27, 0, 7); c.arc(ix + ir * 0.34, iy + ir * 0.3, ir * 0.12, 0, 7); c.fill();
    c.fillStyle = o.lidColor; // lid slopes outwards when sad, inwards when angry
    const tilt = mood === 'sad' ? s * 0.34 : mood === 'smug' ? -s * 0.1 : 0;
    c.translate(x, -ry + lid * ry * 2); c.rotate(tilt); c.fillRect(-r * 2, -r * 4, r * 4, r * 4);
    c.strokeStyle = C.ink; c.lineWidth = 6; c.beginPath(); c.moveTo(-r * 2, 0); c.lineTo(r * 2, 0); c.stroke();
    c.restore();
    if (o.lash) for (let i = 0; i < 3; i++) {
      const a = -0.95 + i * 0.36, ex = x + s * Math.cos(a) * r, ey = Math.sin(a) * ry;
      k.line([{ x: ex, y: ey }, { x: ex + s * 17, y: ey - 14 + i * 5 }], C.ink, 8);
    }
    if (o.glasses) { c.strokeStyle = o.glasses; c.lineWidth = 9; c.beginPath(); c.ellipse(x, 2, r + 8, ry + 5, 0, 0, 7); c.stroke(); }
    const b = o.brow ?? 0, by = -ry - 20 - (mood === 'shout' ? 10 : 0) - (o.glasses ? 8 : 0), bt = mood === 'sad' ? s * 0.4 : -b * s;
    k.at(x, by, bt, 1, 1, () => k.tube([{ x: -r * 0.8, y: 5 }, { x: 0, y: -5 }, { x: r * 0.8, y: 5 }], 8, 7, o.browColor));
  }
  if (o.glasses) k.line([{ x: -gap + r + 6, y: 0 }, { x: 0, y: -8 }, { x: gap - r - 6, y: 0 }], o.glasses, 9);
  // mouth
  const op = clamp(o.open ?? 0), my = r + 52;
  if (op < 0.1 && mood !== 'shout') {
    const bend = mood === 'sad' ? -18 : mood === 'happy' || mood === 'smug' ? 18 : 5;
    k.line([{ x: -34, y: my - bend * 0.5 }, { x: mood === 'smug' ? 12 : 0, y: my + bend * 0.5 }, { x: 34, y: my - bend * (mood === 'smug' ? 1 : 0.5) }], o.lip ?? C.cream, 9);
    return;
  }
  const big = mood === 'shout' ? 1.35 : 0.82, w = (34 + op * 18) * big, h = (10 + op * 46) * big, up = mood === 'sad' || (mood === 'shout' && (o.brow ?? 0) <= 0);
  const path = (g: number): void => {
    c.beginPath();
    if (up) { c.moveTo(-w - g, my + h * 0.8 + g); c.bezierCurveTo(-w - g, my - h * 0.75 - g, w + g, my - h * 0.75 - g, w + g, my + h * 0.8 + g); c.quadraticCurveTo(0, my + h * 1.25 + g, -w - g, my + h * 0.8 + g); }
    else { c.moveTo(-w - g, my - 8 - g); c.quadraticCurveTo(0, my + 2 - g, w + g, my - 8 - g); c.bezierCurveTo(w + g, my + h * 1.5 + g, -w - g, my + h * 1.5 + g, -w - g, my - 8 - g); }
    c.closePath();
  };
  path(6); c.fillStyle = o.lip ?? C.cream; c.fill();
  c.save(); path(0); c.fillStyle = '#5a0f22'; c.fill(); c.clip();
  c.fillStyle = '#f2606a'; c.beginPath(); c.ellipse(0, my + h * 1.12, w * 0.7, h * 0.5, 0, 0, 7); c.fill();
  c.fillStyle = '#fffaf0'; c.fillRect(-w * 0.62, my - h * (up ? 0.6 : 0.2) - 12, w * 1.24, up ? h * 0.34 + 10 : 12 + h * 0.3);
  c.restore();
}

/** Glove-ended strap arm from shoulder `a` to hand `b`. */
export function arm(k: Kit, a: V, b: V, bend: number, color: string, hand: 'open' | 'fist' | 'point' = 'open', glove = C.cream): void {
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
  const m = { x: mx - (dy / l) * bend, y: my + (dx / l) * bend }, ang = Math.atan2(b.y - m.y, b.x - m.x);
  k.sheet(() => {
    k.tube([a, m, b], 13, 10, color);
    k.at(b.x, b.y, ang, 1, 1, () => {
      k.s(rr(-16, -15, 14, 30, 6), glove);
      k.s(oval(14, 0, 22, 20), glove);
      if (hand === 'open') for (const [i, f] of [-0.75, -0.25, 0.25].entries()) k.tube([{ x: 18, y: f * 14 }, { x: 50 - Math.abs(i - 1) * 5, y: f * 46 }], 9, 7, glove);
      if (hand === 'point') k.tube([{ x: 18, y: -6 }, { x: 62, y: -8 }], 9, 7, glove);
      if (hand !== 'fist') k.tube([{ x: 4, y: 12 }, { x: 16, y: 36 }], 9, 7, glove);
    });
  }, { shadow: 7, texture: 0.2 });
}
