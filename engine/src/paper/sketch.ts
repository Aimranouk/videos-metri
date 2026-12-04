import { type V, smooth, smoothClosed } from '../core/math';
import { hash, noise1 } from '../core/random';
import { resample } from './geometry';

/** A hand-drawn contour: charcoal, pencil or chalk lines that wobble and boil like a live sketch. */
export interface SketchSpec {
  /** Stable id: the same seed draws the same wobble. */
  seed: number;
  /** Which of the boiling drawings to use (e.g. `paper.boil`), so the line redraws every few frames. */
  boil?: number;
  /** Wobble amplitude (px, in the current transform). */
  jitter?: number;
  /** How many overlapping strokes (2–3 reads as sketched). */
  passes?: number;
  /** Closed contour (a silhouette) or open stroke (a crease, a hatch). */
  closed?: boolean;
  /** Fraction of each stroke left out at its start and end, so passes don't meet exactly. */
  gap?: number;
  /** Distance between resampled points (px). */
  step?: number;
}

/**
 * The points of one pass of a sketched line: the path resampled, offset along its normal by smooth
 * noise, with a little overshoot at the ends. Pure and deterministic, so it can be tested and reused.
 */
export function sketchPoints(pts: readonly V[], spec: SketchSpec, pass: number): V[] {
  const closed = spec.closed ?? true, jitter = spec.jitter ?? 2.5;
  const base = closed ? resample(smoothClosed(pts as V[], 4), spec.step ?? 10) : resampleOpen(smooth(pts as V[], 4), spec.step ?? 10);
  if (base.length < 2) return base.slice();
  const seed = spec.seed * 7.31 + pass * 13.7 + (spec.boil ?? 0) * 3.97;
  const n = base.length, gap = spec.gap ?? 0.04;
  const startCut = Math.floor(n * gap * hash(seed + 1)), endCut = Math.floor(n * gap * hash(seed + 2));
  const out: V[] = [];
  const shift = closed ? Math.floor(hash(seed + 3) * n) : 0;
  const count = closed ? n + 2 - startCut - endCut : n - startCut - endCut;
  for (let k = 0; k < count; k++) {
    const i = (k + startCut + shift) % n;
    const a = base[(i - 1 + n) % n], b = base[(i + 1) % n], p = base[i];
    let tx = b.x - a.x, ty = b.y - a.y;
    const l = Math.hypot(tx, ty) || 1;
    tx /= l; ty /= l;
    const off = noise1(k * 0.22 + seed, 77) * jitter + (hash(seed + k) - 0.5) * jitter * 0.35;
    out.push({ x: p.x - ty * off, y: p.y + tx * off });
  }
  return out;
}

/** Stroke a sketched contour (several wobbling passes) with round, slightly tapered charcoal. */
export function sketch(ctx: CanvasRenderingContext2D, pts: readonly V[], spec: SketchSpec, style: { color: string; width: number; alpha?: number }): void {
  const passes = spec.passes ?? 2;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = style.color;
  for (let k = 0; k < passes; k++) {
    const line = sketchPoints(pts, spec, k);
    if (line.length < 2) continue;
    ctx.globalAlpha = (style.alpha ?? 1) * (k === 0 ? 1 : 0.55);
    ctx.lineWidth = style.width * (k === 0 ? 1 : 0.6);
    ctx.beginPath();
    line.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Pastel or chalk hatching over a region: short parallel strokes at an angle, placed on a hashed grid
 * (stable while the camera moves) and boiling with `boil`.
 */
export function hatch(ctx: CanvasRenderingContext2D, area: { x: number; y: number; w: number; h: number }, o: {
  seed: number; boil?: number; angle: number; spacing: number; length: number; width: number; colors: readonly string[]; alpha: number; density?: number;
}): void {
  const c = Math.cos(o.angle), s = Math.sin(o.angle), density = o.density ?? 0.6;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = o.width;
  const x0 = Math.floor(area.x / o.spacing), x1 = Math.ceil((area.x + area.w) / o.spacing);
  const y0 = Math.floor(area.y / o.spacing), y1 = Math.ceil((area.y + area.h) / o.spacing);
  const b = (o.boil ?? 0) * 0.37;
  for (let gx = x0; gx <= x1; gx++) {
    for (let gy = y0; gy <= y1; gy++) {
      const h = hash(gx * 92.7 + gy * 13.1 + o.seed);
      if (h > density) continue;
      const jx = (hash(h * 31 + b) - 0.5) * o.spacing, jy = (hash(h * 57 + b) - 0.5) * o.spacing;
      const x = gx * o.spacing + jx, y = gy * o.spacing + jy, L = o.length * (0.6 + hash(h * 7) * 0.8);
      ctx.globalAlpha = o.alpha * (0.5 + hash(h * 11) * 0.5);
      ctx.strokeStyle = o.colors[Math.floor(hash(h * 3) * o.colors.length)];
      ctx.beginPath();
      ctx.moveTo(x - c * L / 2, y - s * L / 2);
      ctx.lineTo(x + c * L / 2, y + s * L / 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function resampleOpen(pts: V[], spacing: number): V[] {
  const out: V[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / spacing));
    for (let k = 0; k < n; k++) out.push({ x: a.x + (b.x - a.x) * (k / n), y: a.y + (b.y - a.y) * (k / n) });
  }
  if (pts.length) out.push({ ...pts[pts.length - 1] });
  return out;
}
