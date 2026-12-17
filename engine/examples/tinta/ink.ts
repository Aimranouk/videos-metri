import { type V, hash } from '../../src';

export const C = { ink: '#16131c', navy: '#1f4568', navyL: '#3f7799', red: '#c5202b', redD: '#8c1420', gold: '#eeb02c', goldD: '#b9761a', green: '#2f7a51', cream: '#fbeed2', orange: '#ea7a22', steel: '#7796a2', skin: '#e3a97e', stencil: '#6a3fb4', tongue: '#e8616d' };
type Pt = [number, number];
export interface ShapeOpts { w?: number; seed: number; line?: string; shade?: [number, number]; dens?: number; shadeColor?: string; amp?: number; open?: boolean; alpha?: number }

/** Old-school tattoo drawing: bold boiling outline with blown-out ink, flat faded color, whip-shading made of dots. */
export class Ink {
  boil = 0;
  private readonly dots = new Map<string, Path2D>();
  constructor(readonly ctx: CanvasRenderingContext2D) {}

  at(x: number, y: number, rot: number, sx: number, sy: number, draw: () => void): void {
    const c = this.ctx; c.save(); c.translate(x, y); c.rotate(rot); c.scale(sx, sy); draw(); c.restore();
  }

  /** A smooth path through points; corners where a point is repeated. */
  path(pts: Pt[], seed: number, closed = true, amp = 1.1): Path2D {
    const n = pts.length, p = new Path2D();
    const q = pts.map(([x, y], i): Pt => [x + (hash(seed * 13.1 + i * 3.7 + this.boil * 91.3) - 0.5) * 2 * amp, y + (hash(seed * 7.7 + i * 5.3 + this.boil * 57.1) - 0.5) * 2 * amp]);
    const g = (i: number): Pt => (closed ? q[(i + n) % n] : q[Math.max(0, Math.min(n - 1, i))]);
    p.moveTo(...q[0]);
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), k = 1 / 6;
      p.bezierCurveTo(b[0] + (c[0] - a[0]) * k, b[1] + (c[1] - a[1]) * k, c[0] - (d[0] - b[0]) * k, c[1] - (d[1] - b[1]) * k, c[0], c[1]);
    }
    if (closed) p.closePath();
    return p;
  }

  shape(pts: Pt[], fill: string | null, o: ShapeOpts): Path2D {
    const p = this.path(pts, o.seed, !o.open, o.amp);
    this.paint(p, fill, o, pts);
    return p;
  }

  poly(pts: Pt[], fill: string | null, o: ShapeOpts): Path2D {
    const p = new Path2D(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); if (!o.open) p.closePath();
    this.paint(p, fill, o, pts); return p;
  }

  oval(x: number, y: number, rx: number, ry: number, fill: string | null, o: ShapeOpts, rot = 0): Path2D {
    const p = new Path2D(); p.ellipse(x, y, rx, ry, rot + (hash(o.seed + this.boil) - 0.5) * 0.04, 0, 7);
    this.paint(p, fill, o, [[x - rx, y - ry], [x + rx, y + ry]]); return p;
  }

  paint(p: Path2D, fill: string | null, o: ShapeOpts, box: Pt[]): void {
    const c = this.ctx, w = o.w ?? 9;
    if (fill) { c.globalAlpha *= 1; c.fillStyle = fill; c.fill(p); }
    if (o.shade) { c.save(); c.clip(p); c.fillStyle = o.shadeColor ?? C.ink; c.fill(this.stipple(box, o.shade, o.seed, o.dens ?? 1)); c.restore(); }
    if (w > 0) this.stroke(p, o.line ?? C.ink, w);
  }

  stroke(p: Path2D, color: string, w: number): void {
    const c = this.ctx; c.lineJoin = c.lineCap = 'round';
    c.save(); c.globalAlpha *= 0.16; c.strokeStyle = '#2b4a58'; c.lineWidth = w + 8; c.stroke(p); c.restore();
    c.strokeStyle = color; c.lineWidth = w; c.stroke(p);
    c.save(); c.translate(w * 0.16, w * 0.24); c.lineWidth = w * 0.75; c.stroke(p); c.restore();
  }

  line(pts: Pt[], color: string, w: number, seed = 1, amp = 0.8): void {
    const c = this.ctx; c.lineJoin = c.lineCap = 'round'; c.strokeStyle = color; c.lineWidth = w; c.stroke(this.path(pts, seed, false, amp));
  }

  /** Dots getting denser towards `dir` (local units), cached per seed. */
  private stipple(box: Pt[], dir: [number, number], seed: number, dens: number): Path2D {
    const key = `${seed}`, hit = this.dots.get(key); if (hit) return hit;
    const xs = box.map(b => b[0]), ys = box.map(b => b[1]), x0 = Math.min(...xs) - 12, x1 = Math.max(...xs) + 12, y0 = Math.min(...ys) - 12, y1 = Math.max(...ys) + 12;
    const p = new Path2D(), g = 7.5, L = Math.hypot(...dir) || 1, ux = dir[0] / L, uy = dir[1] / L;
    const half = (Math.abs(ux) * (x1 - x0) + Math.abs(uy) * (y1 - y0)) / 2, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    let i = 0;
    for (let y = y0; y < y1; y += g) for (let x = x0; x < x1; x += g) {
      i++; const d = ((x - cx) * ux + (y - cy) * uy) / half, a = Math.max(0, (d - 0.02) * 1.25 * dens);
      if (hash(seed * 3.3 + i) > a) continue;
      const r = 1.3 + a * 3.1 * hash(seed + i * 1.7), px = x + hash(i * 2.1 + seed) * g, py = y + hash(i * 4.3 + seed) * g;
      p.moveTo(px + r, py); p.arc(px, py, r, 0, 7);
    }
    this.dots.set(key, p); return p;
  }

  text(s: string, x: number, y: number, font: string, fill: string, o: { out?: string; w?: number; align?: CanvasTextAlign; rot?: number; track?: string } = {}): void {
    const c = this.ctx; c.save(); c.translate(x, y); c.rotate(o.rot ?? 0); c.font = font; c.textAlign = o.align ?? 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
    if (o.track) (c as unknown as { letterSpacing: string }).letterSpacing = o.track;
    if (o.out) { c.strokeStyle = o.out; c.lineWidth = o.w ?? 10; c.strokeText(s, 0, 0); }
    c.fillStyle = fill; c.fillText(s, 0, 0); c.restore();
  }

  /** A tattoo scroll centred at 0,0 with folded tails. `u` unrolls it. */
  scroll(w: number, h: number, seed: number, o: { fill?: string; u?: number; bend?: number; line?: string; w?: number } = {}): void {
    const u = o.u ?? 1, b = o.bend ?? 14, x = (w / 2) * u, f = o.fill ?? C.cream, L = { line: o.line, w: o.w ?? 8 };
    for (const s of [-1, 1]) this.poly([[s * (x - 34), h * 0.2], [s * (x + 52), h * 0.12], [s * (x + 28), h * 0.5], [s * (x + 60), h * 0.92], [s * (x - 34), h * 0.98]], f === C.cream ? '#e2c48f' : f, { seed: seed + 1 + s, shade: [-s, 0.2], ...L });
    for (const s of [-1, 1]) this.poly([[s * (x - 34), h * 0.5 - 2], [s * x, h * 0.5 - b], [s * (x - 34), h * 0.95]], o.line ? f : C.redD, { seed: seed + 5 + s, ...L, w: (o.w ?? 8) * 0.7 });
    const p = new Path2D(); p.moveTo(-x, -h / 2 - b); p.quadraticCurveTo(0, -h / 2 + b, x, -h / 2 - b); p.lineTo(x, h / 2 - b); p.quadraticCurveTo(0, h / 2 + b, -x, h / 2 - b); p.closePath();
    this.paint(p, f, { seed: seed + 9, ...L }, [[-x, -h / 2], [x, h / 2]]);
  }
}
export type { Pt, V };
