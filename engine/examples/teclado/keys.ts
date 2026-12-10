import { type Paper, type V, Spring, noise1 } from '../../src';

/** Key unit (world px), keyboard origin and the gap between caps. */
export const U = 140;
export const KX = 0;
export const KY = 1000;
const G = 7;

export interface Key {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  row: number;
  i: number;
}

const ROWS: [string, number][][] = [
  [['ESC', 1], ['1', 1], ['2', 1], ['3', 1], ['4', 1], ['5', 1], ['6', 1], ['7', 1], ['8', 1], ['9', 1], ['0', 1], ["'", 1], ['¡', 1], ['SUPR', 2]],
  [['TAB', 1.5], ['Q', 1], ['W', 1], ['E', 1], ['R', 1], ['T', 1], ['Y', 1], ['U', 1], ['I', 1], ['O', 1], ['P', 1], ['`', 1], ['+', 1], ['INTRO', 1.5]],
  [['MAYÚS', 1.75], ['A', 1], ['S', 1], ['D', 1], ['F', 1], ['G', 1], ['H', 1], ['J', 1], ['K', 1], ['L', 1], ['Ñ', 1], ['´', 1], ['Ç', 1], ['INTRO2', 1.25]],
  [['⇧', 1.25], ['<', 1], ['Z', 1], ['X', 1], ['C', 1], ['V', 1], ['B', 1], ['N', 1], ['M', 1], [',', 1], ['.', 1], ['-', 1], ['⇧R', 2.75]],
  [['CTRL', 1.5], ['FN', 1.25], ['ALT', 1.25], ['SPACE', 6.25], ['ALT GR', 1.5], ['FNR', 1.25], ['☰', 1.25], ['CTRLR', 1.5]],
];

const LEGEND: Record<string, string> = { '⇧R': '⇧', FNR: 'FN', CTRLR: 'CTRL', SPACE: '', INTRO: 'INTRO ↵', MAYÚS: 'BLOQ' };

export const KEYS: Key[] = [];
export const KEY: Record<string, Key> = {};
{
  let i = 0;
  ROWS.forEach((row, r) => {
    let x = KX;
    for (const [id, w] of row) {
      const k: Key = { id, label: LEGEND[id] ?? id, x, y: KY + r * U, w: w * U, h: U, row: r, i: i++ };
      KEYS.push(k);
      KEY[id] = k;
      x += w * U;
    }
  });
}

export const BOARD = { x0: KX - 46, x1: KX + 15 * U + 46, y0: KY - 46, y1: KY + 5 * U + 50 };
export const MODS = new Set(['ESC', 'TAB', 'MAYÚS', '⇧', '⇧R', 'CTRL', 'FN', 'ALT', 'ALT GR', 'FNR', '☰', 'CTRLR', 'SUPR', 'INTRO', 'SPACE']);

/** Footprint (outer) and top-face polygons of a cap, relative to its bottom center. */
export interface CapShape { outer: V[]; top: V[]; bottom: V; topBox: { x: number; y: number; w: number; h: number } }

function rectPoly(x0: number, y0: number, x1: number, y1: number): V[] {
  return [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
}

/** Rounds every corner of a polygon with a quadratic arc. */
export function roundPoly(pts: V[], r: number, n = 4): V[] {
  const out: V[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length];
    const la = Math.hypot(a.x - p.x, a.y - p.y), lb = Math.hypot(b.x - p.x, b.y - p.y);
    const ra = Math.min(r, la / 2), rb = Math.min(r, lb / 2);
    const s = { x: p.x + ((a.x - p.x) / la) * ra, y: p.y + ((a.y - p.y) / la) * ra };
    const e = { x: p.x + ((b.x - p.x) / lb) * rb, y: p.y + ((b.y - p.y) / lb) * rb };
    for (let j = 0; j <= n; j++) {
      const u = j / n, v = 1 - u;
      out.push({ x: v * v * s.x + 2 * u * v * p.x + u * u * e.x, y: v * v * s.y + 2 * u * v * p.y + u * u * e.y });
    }
  }
  return out;
}

const SIDE = 13, TOPI = 7, BOT = 27;

export function capShape(k: Key): CapShape {
  if (k.id === 'INTRO') {
    const x0 = KX + 13.5 * U, x1 = KX + 13.75 * U, x2 = KX + 15 * U, y1 = KY + U, y2 = KY + 2 * U, y3 = KY + 3 * U;
    const bx = (x1 + x2) / 2, by = y3 - G;
    const o = [{ x: x0 + G, y: y1 + G }, { x: x2 - G, y: y1 + G }, { x: x2 - G, y: y3 - G }, { x: x1 + G, y: y3 - G }, { x: x1 + G, y: y2 - G }, { x: x0 + G, y: y2 - G }];
    const tp = [
      { x: x0 + G + SIDE, y: y1 + G + TOPI }, { x: x2 - G - SIDE, y: y1 + G + TOPI }, { x: x2 - G - SIDE, y: y3 - G - BOT },
      { x: x1 + G + SIDE, y: y3 - G - BOT }, { x: x1 + G + SIDE, y: y2 - G - BOT * 0.6 }, { x: x0 + G + SIDE, y: y2 - G - BOT * 0.6 },
    ];
    const rel = (p: V) => ({ x: p.x - bx, y: p.y - by });
    return {
      outer: roundPoly(o.map(rel), 16), top: roundPoly(tp.map(rel), 13), bottom: { x: bx, y: by },
      topBox: { x: x0 + G + SIDE - bx, y: y1 + G + TOPI - by, w: x2 - x0 - 2 * G - 2 * SIDE, h: y3 - y1 - 2 * G - TOPI - BOT },
    };
  }
  const w = k.w - 2 * G, h = k.h - 2 * G;
  const bx = k.x + k.w / 2, by = k.y + k.h - G;
  const outer = roundPoly(rectPoly(-w / 2, -h, w / 2, 0), 16);
  const top = roundPoly(rectPoly(-w / 2 + SIDE, -h + TOPI, w / 2 - SIDE, -BOT), 13);
  return { outer, top, bottom: { x: bx, y: by }, topBox: { x: -w / 2 + SIDE, y: -h + TOPI, w: w - 2 * SIDE, h: h - TOPI - BOT } };
}

/** Pose of a cap: lifted out of its socket, pressed in, squashed, tilted. */
export interface CapPose { lift: number; press: number; squash: number; tilt: number; dx: number }
export const REST_POSE: CapPose = { lift: 0, press: 0, squash: 0, tilt: 0, dx: 0 };

export function mapper(sh: CapShape, p: CapPose): (q: V) => V {
  const c = Math.cos(p.tilt), s = Math.sin(p.tilt), sx = 1 + p.squash * 0.35, sy = 1 - p.squash;
  const ox = sh.bottom.x + p.dx, oy = sh.bottom.y - p.lift + p.press * 13;
  return q => {
    const x = q.x * sx, y = q.y * sy;
    return { x: ox + x * c - y * s, y: oy + x * s + y * c };
  };
}

export interface Tint { top: string; topHi: string; skirt: string; legend: string }
export const CREAM: Tint = { top: '#efe5cf', topHi: '#fff8e6', skirt: '#c6b796', legend: '#4a3f58' };
export const MOD: Tint = { top: '#b9b2cc', topHi: '#d7d1e6', skirt: '#8e86a6', legend: '#2c2540' };

/** The switch under a lifted cap: a cross stem rising out of the socket. */
export function drawStem(paper: Paper, k: Key, sh: CapShape, lift: number): void {
  if (lift < 6) return;
  const g = paper.context, x = sh.bottom.x, y = sh.bottom.y - 50;
  g.save();
  g.fillStyle = '#d9d3e6';
  const top = y - lift;
  g.fillRect(x - 9, top, 18, lift);
  g.fillStyle = 'rgba(40,30,60,0.35)';
  g.fillRect(x + 3, top, 6, lift);
  g.restore();
  void k;
}

/** One plain cap: skirt and top as two pieces, legend in the corner. */
export function drawPlainCap(paper: Paper, k: Key, tint: Tint, pose: CapPose, glow: number): void {
  const sh = capShape(k), M = mapper(sh, pose);
  paper.piece(sh.outer.map(M), tint.skirt, { seed: 100 + k.i * 3, tear: 0.7, shadow: 4, texture: 0.25 });
  const g = paper.context, tb = sh.topBox;
  const a = M({ x: 0, y: tb.y }), b = M({ x: 0, y: tb.y + tb.h });
  const grad = g.createLinearGradient(a.x, a.y, b.x, b.y);
  grad.addColorStop(0, tint.topHi);
  grad.addColorStop(1, tint.top);
  paper.piece(sh.top.map(M), grad, { seed: 101 + k.i * 3, tear: 0.5, shadow: 0, edge: false, texture: 0.2 });
  if (glow > 0) {
    g.save();
    g.globalAlpha = Math.min(1, glow) * 0.55;
    g.globalCompositeOperation = 'screen';
    g.fillStyle = '#b6ff3b';
    g.beginPath();
    sh.top.map(M).forEach((p, j) => (j ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    g.fill();
    g.restore();
  }
  if (k.label) {
    const p = M({ x: tb.x + 12, y: tb.y + 6 });
    g.save();
    g.fillStyle = tint.legend;
    g.textBaseline = 'top';
    const small = k.label.length > 2;
    g.font = `${small ? 24 : 40}px Unifont`;
    g.fillText(k.label, p.x, p.y);
    g.restore();
  }
}

/** Expression of a character key. */
export interface Face {
  look: V;
  open: number;
  blink: number;
  brow: number;
  smile: number;
  shout: boolean;
  happy: number;
  sleep?: boolean;
}

export const CALM: Face = { look: { x: 0, y: 0 }, open: 0, blink: 0, brow: 0, smile: 0.3, shout: false, happy: 0 };

/** Eyes and mouth drawn on a face center, `s` ≈ the top face size. */
export function drawFace(g: CanvasRenderingContext2D, c: V, s: number, f: Face, o: { iris: string; lashes?: boolean; lens: number; eyeGap?: number; mouthY?: number }): void {
  const lw = Math.max(1.6, 3.2 * o.lens);
  const ex = s * (o.eyeGap ?? 0.2), ey = c.y - s * 0.08;
  for (const side of [-1, 1]) {
    const x = c.x + side * ex;
    if (f.sleep || f.happy > 0.5) {
      g.strokeStyle = '#1d1430';
      g.lineWidth = lw * 1.3;
      g.lineCap = 'round';
      g.beginPath();
      if (f.sleep) g.arc(x, ey, s * 0.075, 0.15 * Math.PI, 0.85 * Math.PI);
      else g.arc(x, ey + s * 0.03, s * 0.08, 1.15 * Math.PI, 1.85 * Math.PI);
      g.stroke();
      continue;
    }
    const rx = s * 0.105, ry = s * 0.13 * (1 - 0.92 * f.blink) * (f.shout ? 1.15 : 1);
    g.fillStyle = '#fffdf6';
    g.beginPath();
    g.ellipse(x, ey, rx, Math.max(0.6, ry), 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#1d1430';
    g.lineWidth = lw;
    g.stroke();
    if (f.blink < 0.6) {
      const ix = x + f.look.x * rx * 0.45, iy = ey + f.look.y * ry * 0.35 + ry * 0.12;
      const ir = rx * (f.shout ? 0.5 : 0.62);
      g.save();
      g.beginPath();
      g.ellipse(x, ey, rx, Math.max(0.6, ry), 0, 0, Math.PI * 2);
      g.clip();
      g.fillStyle = '#1d1430';
      g.beginPath(); g.arc(ix, iy, ir, 0, Math.PI * 2); g.fill();
      g.fillStyle = o.iris;
      g.beginPath(); g.arc(ix, iy + ir * 0.12, ir * 0.78, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#0c0816';
      g.beginPath(); g.arc(ix, iy, ir * 0.42, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(ix - ir * 0.32, iy - ir * 0.35, ir * 0.24, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(ix + ir * 0.3, iy + ir * 0.3, ir * 0.1, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    // upper lid and brow
    g.strokeStyle = '#1d1430';
    g.lineWidth = lw * 1.5;
    g.lineCap = 'round';
    g.beginPath();
    g.ellipse(x, ey, rx, Math.max(0.6, ry), 0, Math.PI * 1.12, Math.PI * 1.88);
    g.stroke();
    if (o.lashes) {
      g.lineWidth = lw;
      for (const a of [1.2, 1.35, 1.5]) {
        const ang = Math.PI * (side < 0 ? a : 3 - a);
        const px = x + Math.cos(ang) * rx, py = ey + Math.sin(ang) * ry;
        g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(ang) * s * 0.05, py + Math.sin(ang) * s * 0.05); g.stroke();
      }
    }
    const by = ey - ry - s * 0.07 - f.brow * s * 0.04;
    g.lineWidth = lw * 1.6;
    const inner = Math.max(0, -f.brow) * s * 0.07, outer = Math.max(0, f.brow) * s * 0.03;
    g.beginPath();
    g.moveTo(x - side * rx * 0.95, by + inner - outer * 0.6);
    g.lineTo(x + side * rx * 0.95, by + outer * 0.5);
    g.stroke();
  }
  // mouth
  const my = c.y + s * (o.mouthY ?? 0.2);
  if (f.open > 0.08) {
    const mw = s * (f.shout ? 0.24 : 0.17), mh = s * (0.05 + 0.2 * f.open) * (f.shout ? 1.3 : 1);
    g.fillStyle = '#3a0f22';
    g.beginPath();
    g.ellipse(c.x, my, mw, mh, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ff6f8f';
    g.beginPath();
    g.ellipse(c.x, my + mh * 0.5, mw * 0.6, mh * 0.42, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#1d1430';
    g.lineWidth = lw;
    g.beginPath();
    g.ellipse(c.x, my, mw, mh, 0, 0, Math.PI * 2);
    g.stroke();
  } else {
    g.strokeStyle = '#1d1430';
    g.lineWidth = lw * 1.4;
    g.lineCap = 'round';
    g.beginPath();
    const w = s * 0.13;
    g.moveTo(c.x - w, my - f.smile * s * 0.03);
    g.quadraticCurveTo(c.x, my + f.smile * s * 0.09, c.x + w, my - f.smile * s * 0.03);
    g.stroke();
  }
}

/** A cap that is a character: springs for hops and squash. */
export class CharKey {
  readonly lift = new Spring({ x: 0, y: 0 }, 210, 11);
  readonly squash = new Spring({ x: 0, y: 0 }, 260, 12);
  readonly tilt = new Spring({ x: 0, y: 0 }, 120, 9);
  liftTarget = 0;
  tiltTarget = 0;
  press = 0;
  face: Face = { ...CALM };
  hidden = false;
  constructor(readonly key: Key, readonly tint: Tint, readonly seed: number) {}

  hop(v: number): void {
    this.lift.vel.x += v;
    this.squash.vel.x -= v * 0.012;
  }

  update(dt: number): void {
    const wasUp = this.lift.pos.x > 2;
    this.lift.step({ x: this.liftTarget, y: 0 }, dt);
    if (this.lift.pos.x < 0) {
      if (wasUp) this.squash.vel.x += Math.min(6, -this.lift.vel.x * 0.006);
      this.lift.pos.x = 0;
      this.lift.vel.x = Math.max(0, this.lift.vel.x);
    }
    this.squash.step({ x: 0, y: 0 }, dt);
    this.tilt.step({ x: this.tiltTarget, y: 0 }, dt);
  }

  pose(t: number, shake: number): CapPose {
    return {
      lift: this.lift.pos.x, press: this.press, squash: Math.max(-0.35, Math.min(0.4, this.squash.pos.x)),
      tilt: this.tilt.pos.x + noise1(t * 23, this.seed) * 0.05 * shake, dx: noise1(t * 31, this.seed + 7) * 5 * shake,
    };
  }
}
