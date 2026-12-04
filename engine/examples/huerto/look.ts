import { type V, type Paper, sketch } from '../../src';

/** Palette: pastel chalk on blue-grey toned paper, charcoal lines, red-chalk notes. */
export const C = {
  charcoal: '#25232a',
  chalk: '#f4ead2',
  redChalk: '#d8432f',
  highlighter: '#ffe14d',
  paperBlue: '#7d8ea3',
  ladyRed: '#dc3b2c',
  ladyRedDark: '#9d2219',
  black: '#2a2830',
  lace: '#fbf7ee',
  snailSkin: '#bfb48c',
  snailSkinDark: '#8f845f',
  shell: '#cf8c3f',
  shellDark: '#8c5425',
  shellLight: '#f2d39a',
  slug: '#ef8a5c',
  slugDark: '#c25e36',
  slugLight: '#fbb68f',
  rabbit: '#a99a8c',
  rabbitDark: '#7d6f63',
  rabbitLight: '#ece1d3',
  pink: '#f3a0a6',
  toga: '#2e2c38',
  lettuce: '#8fd36a',
  lettuceDark: '#4f9a3c',
  lettuceLight: '#d4f2a6',
  crate: '#d9a35e',
  crateDark: '#a8723a',
  soil: '#6c4a34',
  soilDark: '#4a3124',
  pea: '#9bd66b',
  cabbage: '#7d4f97',
  gold: '#e3b545',
};

export const RIM = 'rgba(255, 244, 214, 0.75)';
export const SHADE = 'rgba(30, 22, 40, 0.32)';

/** What a character is doing right now, set by the scene each step. */
export interface Perf {
  /** Mouth opening 0…1 (talking). */
  mouth: number;
  /** 0…1: shouting (bigger moves, raised brows). */
  shout: number;
  /** 0…1: whispering (hunched, eyes sideways). */
  whisper: number;
  /** World point to look at. */
  look: V | null;
  /** 0…1 cheeks. */
  blush: number;
  /** 0…1 nervous sweat. */
  sweat: number;
  /** 0…1 shock (wide eyes, small pupils). */
  shock: number;
}

export const restPerf = (): Perf => ({ mouth: 0, shout: 0, whisper: 0, look: null, blush: 0, sweat: 0, shock: 0 });

/** A cartoon eye: white, iris toward `look`, catchlight, upper lid (blink/half closed), optional lashes. */
export function drawEye(ctx: CanvasRenderingContext2D, c: V, r: number, o: {
  look: V; lid: number; iris: string; shock?: number; lashes?: number; dir?: number; lens?: number; white?: string;
}): void {
  const k = o.lens ?? 1, shock = o.shock ?? 0;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, r, r * (1.08 + shock * 0.12), 0, 0, Math.PI * 2);
  ctx.fillStyle = o.white ?? '#fffaf0';
  ctx.fill();
  ctx.clip();
  const dx = Math.max(-1, Math.min(1, o.look.x)), dy = Math.max(-1, Math.min(1, o.look.y));
  const ir = r * (0.58 - shock * 0.2), ix = c.x + dx * r * 0.38, iy = c.y + dy * r * 0.32 + r * 0.06;
  ctx.fillStyle = o.iris;
  ctx.beginPath(); ctx.arc(ix, iy, ir, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath(); ctx.arc(ix, iy + ir * 0.35, ir * 0.6, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#141218';
  ctx.beginPath(); ctx.arc(ix, iy, ir * 0.55, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(ix - ir * 0.3, iy - ir * 0.35, Math.max(1.2, ir * 0.28), 0, Math.PI * 2); ctx.fill();
  // upper lid
  const lid = Math.max(0, Math.min(1, o.lid));
  if (lid > 0.01) {
    ctx.fillStyle = 'rgba(40, 32, 40, 0.92)';
    ctx.fillRect(c.x - r * 1.2, c.y - r * 1.3, r * 2.4, r * 2.6 * lid * 0.5 + r * 0.05);
  }
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = '#1d1a22';
  ctx.lineWidth = Math.max(1.5, r * 0.14) * k;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, r, r * (1.08 + shock * 0.12), 0, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  const lashes = o.lashes ?? 0, dir = o.dir ?? 1;
  for (let i = 0; i < lashes; i++) {
    const a = Math.PI * (1.25 + (i / Math.max(1, lashes - 1)) * 0.5) + (dir > 0 ? 0.15 : -0.15);
    const p = { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r * 1.08 };
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + Math.cos(a) * r * 0.5, p.y + Math.sin(a) * r * 0.5); ctx.stroke();
  }
  ctx.restore();
}

/** Charcoal contour around a silhouette (the court-sketch line). */
export function contour(paper: Paper, pts: V[], seed: number, lens = 1, o: { closed?: boolean; width?: number; alpha?: number; jitter?: number } = {}): void {
  sketch(paper.context, pts, { seed, boil: paper.boil, jitter: (o.jitter ?? 2.2) * lens, passes: 2, closed: o.closed ?? true, step: 9 * lens }, {
    color: C.charcoal, width: (o.width ?? 3.2) * lens, alpha: o.alpha ?? 0.85,
  });
}

/** Points of an ellipse. */
export const ellipse = (c: V, rx: number, ry: number, n = 24, rot = 0): V[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2, x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    return { x: c.x + x * Math.cos(rot) - y * Math.sin(rot), y: c.y + x * Math.sin(rot) + y * Math.cos(rot) };
  });

/** Map local points (facing right, origin at the root) to world. */
export const toWorld = (root: V, facing: number, s = 1, tilt = 0) => (p: V): V => {
  const x = p.x * s * facing, y = p.y * s, c = Math.cos(tilt * facing), si = Math.sin(tilt * facing);
  return { x: root.x + x * c - y * si, y: root.y + x * si + y * c };
};

/** Mouth: a dark open shape when talking, a line when closed. */
export function drawMouth(ctx: CanvasRenderingContext2D, c: V, w: number, open: number, o: { smile?: number; lens?: number; lip?: string; tongue?: boolean } = {}): void {
  const k = o.lens ?? 1, smile = o.smile ?? 0;
  ctx.save();
  if (open > 0.06) {
    const h = w * 0.75 * open;
    ctx.beginPath();
    ctx.moveTo(c.x - w / 2, c.y - smile * 4);
    ctx.quadraticCurveTo(c.x, c.y - h * 0.35, c.x + w / 2, c.y - smile * 4);
    ctx.quadraticCurveTo(c.x, c.y + h * 1.2, c.x - w / 2, c.y - smile * 4);
    ctx.fillStyle = '#3a1520';
    ctx.fill();
    if (o.tongue !== false) {
      ctx.save(); ctx.clip();
      ctx.fillStyle = '#e0647a';
      ctx.beginPath(); ctx.ellipse(c.x, c.y + h * 0.75, w * 0.3, h * 0.35, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (o.lip) { ctx.strokeStyle = o.lip; ctx.lineWidth = 3.5 * k; ctx.stroke(); }
  } else {
    ctx.beginPath();
    ctx.moveTo(c.x - w / 2, c.y - smile * 6);
    ctx.quadraticCurveTo(c.x, c.y + smile * 10 + 2, c.x + w / 2, c.y - smile * 6);
    ctx.strokeStyle = o.lip ?? '#2a1a22';
    ctx.lineWidth = (o.lip ? 5 : 3.2) * k;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  ctx.restore();
}
