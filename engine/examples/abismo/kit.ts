import { type Paper, type V, circlePoly } from '../../src';

/** Local → world mapping of a character: origin, scale, rotation and facing (1 right, −1 left). */
export type F = (p: V) => V;

export function frameOf(at: V, s: number, ang = 0, flip = 1, sy = 1): F {
  const c = Math.cos(ang), sn = Math.sin(ang);
  return p => {
    const x = p.x * s * flip, y = p.y * s * sy;
    return { x: at.x + x * c - y * sn, y: at.y + x * sn + y * c };
  };
}

/** Map local control points. */
export const P = (f: F, pts: readonly (readonly [number, number])[]): V[] => pts.map(([x, y]) => f({ x, y }));

/** A circle in local units. */
export const circ = (f: F, cx: number, cy: number, r: number, ry = r, n = 22): V[] =>
  circlePoly({ x: 0, y: 0 }, 1, n).map(p => f({ x: cx + p.x * r, y: cy + p.y * ry }));

export interface EyeOpts {
  iris: string;
  /** 0 closed … 1 open. */
  open: number;
  /** −1…1 look offset. */
  look: V;
  lashes?: boolean;
  lid?: string;
  /** Lowered upper lid (sleepy, 0…1). */
  droop?: number;
  happy?: boolean;
}

/**
 * A cartoon eye drawn straight on the context (use it inside `paper.inside`): white, two-tone iris,
 * pupil, catchlight, upper lid and lashes. `c` and `r` are in local units of `f`; `s` is the scale.
 */
export function eye(paper: Paper, f: F, s: number, c: V, r: number, o: EyeOpts): void {
  const ctx = paper.context, w = f(c), R = r * s;
  const open = Math.max(0.06, o.open);
  ctx.save();
  ctx.translate(w.x, w.y);
  if (o.happy) {
    ctx.strokeStyle = o.lid ?? '#1a0d24';
    ctx.lineWidth = R * 0.28;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, R * 0.35, R * 0.75, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.restore();
    return;
  }
  ctx.beginPath();
  ctx.ellipse(0, 0, R, R * open, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#fbf7ff';
  ctx.fill();
  ctx.save();
  ctx.clip();
  const ix = o.look.x * R * 0.38 * (Math.sign(f({ x: 1, y: 0 }).x - f({ x: 0, y: 0 }).x) || 1), iy = o.look.y * R * 0.3;
  ctx.beginPath();
  ctx.arc(ix, iy, R * 0.62, 0, Math.PI * 2);
  ctx.fillStyle = o.iris;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ix, iy + R * 0.18, R * 0.42, 0, Math.PI);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ix, iy, R * 0.32, 0, Math.PI * 2);
  ctx.fillStyle = '#0b0610';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ix - R * 0.2, iy - R * 0.22, R * 0.15, 0, Math.PI * 2);
  ctx.arc(ix + R * 0.14, iy + R * 0.12, R * 0.07, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  const droop = o.droop ?? 0;
  if (droop > 0) {
    ctx.fillStyle = o.lid ?? '#2a1838';
    ctx.fillRect(-R * 1.2, -R * 1.2, R * 2.4, R * (0.2 + droop * 1.2));
  }
  ctx.restore();
  ctx.strokeStyle = o.lid ?? '#1a0d24';
  ctx.lineWidth = Math.max(2, R * 0.14);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(0, 0, R * 1.02, R * open * 1.02, 0, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  if (o.lashes) {
    const sx = Math.sign(f({ x: 1, y: 0 }).x - f({ x: 0, y: 0 }).x) || 1;
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 - sx * (0.55 + i * 0.32);
      const x0 = Math.cos(a) * R, y0 = Math.sin(a) * R * open;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + Math.cos(a) * R * 0.45, y0 + Math.sin(a) * R * 0.45 - R * 0.1);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** A soft additive glow (bioluminescence) at a world point. */
export function glow(ctx: CanvasRenderingContext2D, at: V, r: number, rgb: string, a: number): void {
  if (a <= 0.003) return;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const g = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(0.35, `rgba(${rgb},${a * 0.45})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(at.x - r, at.y - r, r * 2, r * 2);
  ctx.restore();
}

/** Heart outline in local units, centered at (cx, cy), size r. */
export function heartPts(cx: number, cy: number, r: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const x = 16 * Math.sin(a) ** 3, y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
    out.push([cx + (x / 17) * r, cy + (y / 17) * r]);
  }
  return out;
}

/** Talking mouth amount from the voice envelope at time t, only while `who` speaks. */
export interface Line { who: string; text: string; mode?: string; at: number; dur: number }
