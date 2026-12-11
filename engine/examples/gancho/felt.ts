import type { V } from '../../src';

/**
 * Felt-toy details drawn straight on the current context: running stitches, sewn-on button eyes,
 * cross-stitches. Call them inside `paper.inside` so they stay within the toy's silhouette.
 */

/** A running stitch along a polyline (dashes of thread with a faint shadow under each one). */
export function stitch(ctx: CanvasRenderingContext2D, pts: V[], color: string, width: number, dash = 11, closed = false): void {
  if (pts.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([dash, dash * 0.8]);
  const path = new Path2D();
  pts.forEach((p, i) => (i ? path.lineTo(p.x, p.y) : path.moveTo(p.x, p.y)));
  if (closed) path.closePath();
  ctx.strokeStyle = 'rgba(20, 8, 30, 0.35)';
  ctx.lineWidth = width * 1.5;
  ctx.translate(0, width * 0.5);
  ctx.stroke(path);
  ctx.translate(0, -width * 0.5);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(path);
  ctx.restore();
}

/** Points on an ellipse, for stitched outlines. */
export function ellipsePts(c: V, rx: number, ry: number, n = 28, a0 = 0, a1 = Math.PI * 2): V[] {
  const out: V[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push({ x: c.x + Math.cos(a) * rx, y: c.y + Math.sin(a) * ry });
  }
  return out;
}

export interface EyeOpts {
  /** Button color and its darker rim. */
  color: string;
  rim: string;
  /** Felt the lid is cut from (the face color). */
  lid: string;
  /** 0 open … 1 closed. */
  shut: number;
  /** Where the button glints toward (−1…1). */
  look: V;
  /** Thread through the holes. */
  thread: string;
  /** Eyes go wide: a white felt ring behind the button. */
  wide?: number;
  lashes?: boolean;
}

/** A sewn-on button eye: rim, four holes with a thread cross, a glint, and a felt lid that drops over it. */
export function buttonEye(ctx: CanvasRenderingContext2D, c: V, r: number, o: EyeOpts): void {
  ctx.save();
  const wide = o.wide ?? 0;
  if (wide > 0.01) {
    ctx.fillStyle = '#fff8ef';
    ctx.beginPath(); ctx.ellipse(c.x, c.y, r * (1.25 + wide * 0.35), r * (1.25 + wide * 0.5), 0, 0, Math.PI * 2); ctx.fill();
  }
  const g = ctx.createRadialGradient(c.x - r * 0.35, c.y - r * 0.4, r * 0.1, c.x, c.y, r);
  g.addColorStop(0, o.color);
  g.addColorStop(1, o.rim);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = r * 0.12;
  ctx.beginPath(); ctx.arc(c.x, c.y, r * 0.78, 0, Math.PI * 2); ctx.stroke();
  // holes and thread, shifted a little toward the look
  const hx = c.x + o.look.x * r * 0.12, hy = c.y + o.look.y * r * 0.12, h = r * 0.27, hr = r * 0.11;
  ctx.strokeStyle = o.thread;
  ctx.lineWidth = r * 0.12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hx - h, hy - h); ctx.lineTo(hx + h, hy + h);
  ctx.moveTo(hx + h, hy - h); ctx.lineTo(hx - h, hy + h);
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    ctx.beginPath(); ctx.arc(hx + dx * h, hy + dy * h, hr, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.ellipse(c.x - r * 0.42, c.y - r * 0.45, r * 0.22, r * 0.14, -0.6, 0, Math.PI * 2); ctx.fill();
  // felt lid
  if (o.shut > 0.02) {
    const top = c.y - r * 1.35, edge = c.y - r * 1.35 + r * 2.7 * Math.min(1, o.shut);
    ctx.save();
    ctx.beginPath(); ctx.arc(c.x, c.y, r * 1.08, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = o.lid;
    ctx.beginPath();
    ctx.moveTo(c.x - r * 1.4, top);
    ctx.lineTo(c.x + r * 1.4, top);
    ctx.lineTo(c.x + r * 1.4, edge - r * 0.25);
    ctx.quadraticCurveTo(c.x, edge + r * 0.25, c.x - r * 1.4, edge - r * 0.25);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,10,30,0.55)';
    ctx.lineWidth = r * 0.12;
    ctx.beginPath();
    ctx.moveTo(c.x - r * 1.1, edge - r * 0.2);
    ctx.quadraticCurveTo(c.x, edge + r * 0.25, c.x + r * 1.1, edge - r * 0.2);
    ctx.stroke();
    ctx.restore();
  }
  if (o.lashes) {
    const ly = c.y - r * 1.0 + r * 2.1 * Math.min(1, o.shut);
    ctx.strokeStyle = '#2a1408';
    ctx.lineWidth = r * 0.13;
    for (let i = 0; i < 3; i++) {
      const a = -2.3 + i * 0.35;
      ctx.beginPath();
      ctx.moveTo(c.x + Math.cos(a) * r * 1.02, ly + (Math.sin(a) + 1) * r * 0.3);
      ctx.lineTo(c.x + Math.cos(a) * r * 1.5, ly + (Math.sin(a) + 1) * r * 0.3 - r * 0.35);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** A felt mouth: a stitched smile when closed, a dark felt hole with a tongue when open. */
export function feltMouth(ctx: CanvasRenderingContext2D, c: V, w: number, open: number, o: { line: string; inside: string; tongue: string; smile?: number }): void {
  ctx.save();
  const smile = o.smile ?? 0.4;
  if (open < 0.08) {
    stitch(ctx, [{ x: c.x - w / 2, y: c.y - w * 0.1 * smile }, { x: c.x, y: c.y + w * 0.22 * smile }, { x: c.x + w / 2, y: c.y - w * 0.1 * smile }], o.line, w * 0.07, w * 0.12);
  } else {
    const h = w * 0.62 * open;
    ctx.fillStyle = o.inside;
    ctx.beginPath();
    ctx.moveTo(c.x - w / 2, c.y - h * 0.15);
    ctx.quadraticCurveTo(c.x, c.y - h * 0.35, c.x + w / 2, c.y - h * 0.15);
    ctx.quadraticCurveTo(c.x + w * 0.3, c.y + h, c.x, c.y + h);
    ctx.quadraticCurveTo(c.x - w * 0.3, c.y + h, c.x - w / 2, c.y - h * 0.15);
    ctx.fill();
    ctx.fillStyle = o.tongue;
    ctx.beginPath(); ctx.ellipse(c.x, c.y + h * 0.72, w * 0.22, h * 0.28, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/** Big X cross-stitches (thick thread) along a line: something sewn down. */
export function crossStitches(ctx: CanvasRenderingContext2D, from: V, to: V, n: number, size: number, color: string): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, x = from.x + (to.x - from.x) * u, y = from.y + (to.y - from.y) * u;
    for (const [w, col] of [[size * 0.32, 'rgba(20,0,10,0.4)'], [size * 0.2, color]] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      const off = col === color ? 0 : size * 0.08;
      ctx.beginPath();
      ctx.moveTo(x - size / 2, y - size / 2 + off); ctx.lineTo(x + size / 2, y + size / 2 + off);
      ctx.moveTo(x + size / 2, y - size / 2 + off); ctx.lineTo(x - size / 2, y + size / 2 + off);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** A puffy felt heart path centered at c. */
export function heartPath(c: V, s: number): Path2D {
  const p = new Path2D();
  p.moveTo(c.x, c.y + s * 0.9);
  p.bezierCurveTo(c.x - s * 1.4, c.y + s * 0.05, c.x - s * 0.9, c.y - s * 1.1, c.x, c.y - s * 0.35);
  p.bezierCurveTo(c.x + s * 0.9, c.y - s * 1.1, c.x + s * 1.4, c.y + s * 0.05, c.x, c.y + s * 0.9);
  return p;
}

/** Heart as polygon points (for paper pieces). */
export function heartPts(c: V, s: number, n = 24): V[] {
  const out: V[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = 16 * Math.sin(a) ** 3;
    const y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
    out.push({ x: c.x + (x / 16) * s, y: c.y + (y / 16) * s });
  }
  return out;
}
