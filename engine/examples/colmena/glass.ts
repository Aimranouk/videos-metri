import { type V, hash, smoothClosed } from '../../src';

/** Lead came between the panes. */
export const LEAD = '#1b130b';

/** Mix two #rrggbb colors (u = 0 → a, 1 → b). */
export function mix(a: string, b: string, u: number): string {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const c = (s: number) => Math.round(((pa >> s) & 255) * (1 - u) + ((pb >> s) & 255) * u);
  return `rgb(${c(16)},${c(8)},${c(0)})`;
}

export const lighten = (c: string, u: number) => mix(c, '#fffbe8', u);
export const darken = (c: string, u: number) => mix(c, '#140a04', u);

export function pathOf(pts: V[], closed = true): Path2D {
  const p = new Path2D();
  pts.forEach((q, i) => (i ? p.lineTo(q.x, q.y) : p.moveTo(q.x, q.y)));
  if (closed) p.closePath();
  return p;
}

/** A lead outline with a faint glint along it, like soldered came. */
export function lead(ctx: CanvasRenderingContext2D, pts: V[], w: number, closed = true, smoothIt = true): void {
  const path = pathOf(smoothIt && closed ? smoothClosed(pts, 5) : pts, closed);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = LEAD;
  ctx.lineWidth = w;
  ctx.stroke(path);
  ctx.strokeStyle = 'rgba(255,236,190,0.18)';
  ctx.lineWidth = Math.max(1, w * 0.16);
  ctx.translate(-w * 0.12, -w * 0.14);
  ctx.stroke(path);
  ctx.restore();
}

/** Glass lit from behind: bright core shifted toward the light, deep color at the rim. */
export function glass(ctx: CanvasRenderingContext2D, c: V, r: number, base: string, glow = 0.45): CanvasGradient {
  const g = ctx.createRadialGradient(c.x + r * 0.25, c.y - r * 0.3, r * 0.05, c.x, c.y, r * 1.15);
  g.addColorStop(0, lighten(base, glow));
  g.addColorStop(0.45, base);
  g.addColorStop(1, darken(base, 0.38));
  return g;
}

export function ellipse(c: V, rx: number, ry: number, n = 28, rot = 0): V[] {
  const cs = Math.cos(rot), sn = Math.sin(rot);
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2, x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    return { x: c.x + x * cs - y * sn, y: c.y + x * sn + y * cs };
  });
}

export function hexPts(c: V, r: number): V[] {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    return { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r };
  });
}

/** Seedy-glass mottling: a few soft lighter and darker spots in a pane. */
export function mottle(ctx: CanvasRenderingContext2D, c: V, r: number, seed: number, n = 5): void {
  for (let i = 0; i < n; i++) {
    const a = hash(seed * 31 + i) * Math.PI * 2, d = hash(seed * 17 + i * 7) * r * 0.7;
    const s = r * (0.12 + hash(seed * 13 + i) * 0.22);
    const p = { x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d };
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, s);
    const light = i % 2 === 0;
    g.addColorStop(0, light ? 'rgba(255,250,225,0.32)' : 'rgba(40,16,4,0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(p.x - s, p.y - s, s * 2, s * 2);
  }
}
