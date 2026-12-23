import type { V } from '../../src';

/** Woodblock palette: Prussian blue, vermilion, sumi ink, washi cream, sand ochre. */
export const C = {
  ink: '#1d1b33',
  prussian: '#1f3b73',
  prussianDeep: '#132650',
  sea: '#2f5f9e',
  seaLight: '#6f9fcc',
  foam: '#f4efe2',
  verm: '#d9412b',
  vermDeep: '#a82c1d',
  cream: '#f3e7cc',
  washi: '#f8f0dc',
  sand: '#e2b978',
  sandDeep: '#c89a5c',
  sandLight: '#f0d29c',
  peach: '#f2b48c',
  rose: '#ee8a8f',
  pink: '#ef8fae',
  teal: '#2f9c8f',
  tealDeep: '#1f6f69',
  gold: '#e7b23e',
  wood: '#a8774a',
};

export function path(ctx: CanvasRenderingContext2D, pts: readonly V[], closed = true): void {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  if (closed) ctx.closePath();
}

/** Black keyline of the woodblock (drawn inside a sheet with `paper.inside`, so half of it shows). */
export function keyline(ctx: CanvasRenderingContext2D, pts: readonly V[], w: number, closed = true, color = C.ink): void {
  ctx.save();
  path(ctx, pts, closed);
  ctx.lineWidth = w;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.restore();
}

export function ellipse(cx: number, cy: number, rx: number, ry: number, n = 28, a0 = 0, a1 = Math.PI * 2): V[] {
  const out: V[] = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / (a1 - a0 >= Math.PI * 2 - 1e-6 ? n : n - 1);
    out.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
  }
  return out;
}

export interface Face {
  /** Where the eyes look, −1…1 (x) and −1…1 (y). */
  look: V;
  /** 0 open … 1 closed. */
  blink: number;
  /** 0 … 1: eyes wide, brows up. */
  surprise: number;
  /** 0 … 1: mouth open (talking). */
  mouth: number;
  /** −1 frown … 1 smile. */
  smile: number;
  /** 0 … 1: half-lidded, sly. */
  sly: number;
  /** 0 … 1: pink cheeks. */
  blush: number;
}

export const FACE: Face = { look: { x: 0, y: 0 }, blink: 0, surprise: 0, mouth: 0, smile: 0.3, sly: 0, blush: 0 };

/** A big woodblock-print eye: white almond, sumi keyline, two-tone iris, catchlight, heavy lid. */
export function eye(ctx: CanvasRenderingContext2D, c: V, r: number, f: Face, side: 1 | -1, iris = C.prussianDeep): void {
  const open = Math.max(0.08, 1 - f.blink) * (1 + f.surprise * 0.35) * (1 - f.sly * 0.45);
  const rx = r * (1 + f.surprise * 0.12), ry = r * 1.08 * open;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, rx, Math.max(1, ry), 0, 0, Math.PI * 2);
  ctx.fillStyle = '#fffaf0';
  ctx.fill();
  ctx.clip();
  const ix = c.x + f.look.x * r * 0.38, iy = c.y + f.look.y * r * 0.3 + f.sly * r * 0.25;
  const ir = r * (0.62 - f.surprise * 0.14);
  ctx.beginPath(); ctx.arc(ix, iy, ir, 0, Math.PI * 2); ctx.fillStyle = iris; ctx.fill();
  ctx.beginPath(); ctx.arc(ix, iy + ir * 0.25, ir * 0.72, 0, Math.PI); ctx.fillStyle = 'rgba(120,170,220,0.55)'; ctx.fill();
  ctx.beginPath(); ctx.arc(ix, iy, ir * 0.45, 0, Math.PI * 2); ctx.fillStyle = '#0b0a18'; ctx.fill();
  ctx.beginPath(); ctx.arc(ix - ir * 0.32, iy - ir * 0.36, ir * 0.26, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.beginPath(); ctx.arc(ix + ir * 0.3, iy + ir * 0.3, ir * 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // outline and upper lid
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = r * 0.14;
  ctx.beginPath(); ctx.ellipse(c.x, c.y, rx, Math.max(1, ry), 0, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = r * 0.3;
  const lidY = c.y - ry;
  ctx.beginPath();
  ctx.moveTo(c.x - rx * 1.05, c.y - ry * 0.35);
  ctx.quadraticCurveTo(c.x, lidY - r * 0.12, c.x + rx * 1.05, c.y - ry * 0.35);
  ctx.stroke();
  // lash flick on the outer corner
  ctx.lineWidth = r * 0.16;
  ctx.beginPath(); ctx.moveTo(c.x + side * rx, c.y - ry * 0.4); ctx.lineTo(c.x + side * rx * 1.35, c.y - ry * 0.75 - r * 0.1); ctx.stroke();
  // brow
  const by = c.y - r * (1.55 + f.surprise * 0.55);
  ctx.lineWidth = r * 0.22;
  ctx.beginPath();
  ctx.moveTo(c.x - side * r * 0.8, by + r * 0.15 - f.sly * r * 0.2);
  ctx.quadraticCurveTo(c.x, by - r * 0.25, c.x + side * r * 0.85, by + r * 0.05 + f.sly * r * 0.2);
  ctx.stroke();
  ctx.restore();
}

export function mouth(ctx: CanvasRenderingContext2D, c: V, w: number, f: Face): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const open = f.mouth;
  if (open > 0.06) {
    const h = w * (0.15 + open * 0.55) * (1 + f.surprise * 0.3);
    ctx.beginPath();
    ctx.moveTo(c.x - w / 2, c.y);
    ctx.quadraticCurveTo(c.x, c.y - h * 0.25 + f.smile * w * 0.05, c.x + w / 2, c.y);
    ctx.quadraticCurveTo(c.x, c.y + h * 1.5, c.x - w / 2, c.y);
    ctx.fillStyle = '#5a1420';
    ctx.fill();
    ctx.save(); ctx.clip();
    ctx.beginPath(); ctx.ellipse(c.x, c.y + h * 1.05, w * 0.28, h * 0.45, 0, 0, Math.PI * 2); ctx.fillStyle = '#e0606a'; ctx.fill();
    ctx.restore();
    ctx.strokeStyle = C.ink; ctx.lineWidth = w * 0.07; ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(c.x - w / 2, c.y - f.smile * w * 0.12);
    ctx.quadraticCurveTo(c.x, c.y + f.smile * w * 0.28, c.x + w / 2, c.y - f.smile * w * 0.12);
    ctx.strokeStyle = C.ink; ctx.lineWidth = w * 0.08; ctx.stroke();
  }
  ctx.restore();
}

export function cheeks(ctx: CanvasRenderingContext2D, a: V, b: V, r: number, amount: number): void {
  if (amount <= 0.01) return;
  ctx.save();
  for (const p of [a, b]) {
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    g.addColorStop(0, `rgba(235, 70, 80, ${0.65 * amount})`);
    g.addColorStop(1, 'rgba(235, 70, 80, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  }
  ctx.restore();
}

/** A tiny heart outline (for the blush and the ending). */
export function heart(c: V, s: number): V[] {
  const out: V[] = [];
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    const x = 16 * Math.sin(a) ** 3, y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
    out.push({ x: c.x + (x * s) / 16, y: c.y + (y * s) / 16 });
  }
  return out;
}
