import { type Paper, type V, Spring, clamp, hash } from '../../src';

/** Moods drive brows, lids and mouth. */
export type Mood = 'calm' | 'shock' | 'angry' | 'smug' | 'love' | 'shy' | 'sniff';

export interface FaceOpts {
  /** Face center and width, in the character's local frame (y down). */
  cx: number; cy: number; w: number;
  mood: Mood;
  /** Mouth opening 0…1. */
  talk: number;
  /** Where the eyes look, −1…1. */
  look: V;
  /** 1 = eyes open, 0 = closed. */
  open: number;
  iris: string;
  cheek: string;
  /** Body color, used for the lids. */
  skin: string;
  lashes?: boolean;
  /** Extra blush 0…1. */
  blush?: number;
  lip?: string;
  noMouth?: boolean;
}

const heartPath = (ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void => {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s * 1.1, y - s * 0.35, x - s * 0.5, y - s * 1.05, x, y - s * 0.45);
  ctx.bezierCurveTo(x + s * 0.5, y - s * 1.05, x + s * 1.1, y - s * 0.35, x, y + s * 0.35);
  ctx.closePath();
};
export { heartPath };

/** A cartoon face drawn with plain paths in the current transform (inside a sheet's `inside`). */
export function drawFace(ctx: CanvasRenderingContext2D, f: FaceOpts): void {
  const { cx, cy, w } = f, r = w * 0.15, gap = w * 0.2;
  const tall = f.mood === 'shock' ? 1.3 : f.mood === 'sniff' ? 0.75 : 1;
  // cheeks
  const blush = clamp((f.blush ?? 0) + (f.mood === 'love' || f.mood === 'shy' ? 0.6 : 0.15));
  for (const s of [-1, 1]) {
    const g = ctx.createRadialGradient(cx + s * gap * 1.45, cy + r * 1.2, 0, cx + s * gap * 1.45, cy + r * 1.2, r * 1.2);
    g.addColorStop(0, f.cheek); g.addColorStop(1, 'rgba(255,120,140,0)');
    ctx.globalAlpha = blush;
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(cx + s * gap * 1.45, cy + r * 1.2, r * 1.3, r * 0.85, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  for (const s of [-1, 1]) {
    const ex = cx + s * gap, ey = cy, rx = r * 0.82, ry = r * tall;
    // sclera
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath(); ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(30,20,40,0.55)'; ctx.lineWidth = r * 0.09;
    ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2); ctx.clip();
    const ix = ex + f.look.x * rx * 0.42, iy = ey + f.look.y * ry * 0.38 + r * 0.08, ir = r * (f.mood === 'shock' ? 0.42 : 0.56);
    if (f.mood === 'love') {
      ctx.fillStyle = '#ff3f6c'; heartPath(ctx, ix, iy + ir * 0.2, ir * 1.15); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(ix - ir * 0.4, iy - ir * 0.35, ir * 0.2, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#1b1530'; ctx.beginPath(); ctx.arc(ix, iy, ir, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = f.iris; ctx.beginPath(); ctx.arc(ix, iy, ir * 0.78, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.arc(ix, iy + ir * 0.25, ir * 0.62, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#0c0a14'; ctx.beginPath(); ctx.arc(ix, iy, ir * 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ix - ir * 0.32, iy - ir * 0.34, ir * 0.22, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ix + ir * 0.3, iy + ir * 0.28, ir * 0.09, 0, Math.PI * 2); ctx.fill();
    }
    // lids: blink, smug and angry half-lids
    const lid = 1 - f.open + (f.mood === 'smug' ? 0.42 : f.mood === 'angry' ? 0.22 : f.mood === 'sniff' ? 0.35 : 0);
    if (lid > 0.01) {
      ctx.fillStyle = f.skin;
      const y = ey - ry + ry * 2 * clamp(lid);
      ctx.beginPath();
      ctx.moveTo(ex - rx * 1.2, ey - ry * 1.3);
      ctx.lineTo(ex + rx * 1.2, ey - ry * 1.3);
      ctx.lineTo(ex + rx * 1.2, y + (f.mood === 'angry' ? -s * ry * 0.25 : 0));
      ctx.lineTo(ex - rx * 1.2, y + (f.mood === 'angry' ? s * ry * 0.25 : 0));
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(30,20,40,0.7)'; ctx.lineWidth = r * 0.12;
      ctx.beginPath(); ctx.moveTo(ex - rx, y + (f.mood === 'angry' ? s * ry * 0.2 : 0)); ctx.lineTo(ex + rx, y + (f.mood === 'angry' ? -s * ry * 0.2 : 0)); ctx.stroke();
    }
    ctx.restore();
    // upper lid line and lashes
    ctx.strokeStyle = '#231a33'; ctx.lineWidth = r * 0.16; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.ellipse(ex, ey, rx, ry, 0, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
    if (f.lashes) {
      ctx.lineWidth = r * 0.1;
      for (let k = 0; k < 3; k++) {
        const a = Math.PI * (1.25 + k * 0.17) + (s > 0 ? 0.12 : -0.12);
        const px = ex + Math.cos(a) * rx, py = ey + Math.sin(a) * ry;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a) * r * 0.35, py + Math.sin(a) * r * 0.35); ctx.stroke();
      }
    }
    // brows
    const by = ey - ry - r * 0.42 - (f.mood === 'shock' ? r * 0.35 : 0);
    const tilt = f.mood === 'angry' ? 0.38 : f.mood === 'shy' || f.mood === 'love' ? -0.25 : f.mood === 'smug' ? 0.1 * s : 0;
    ctx.lineWidth = r * 0.26;
    ctx.beginPath();
    ctx.moveTo(ex - rx * 0.85, by - s * tilt * r * 0.5);
    ctx.quadraticCurveTo(ex, by - r * 0.25, ex + rx * 0.85, by + s * tilt * r * 0.5);
    ctx.stroke();
  }
  if (f.noMouth) return;
  // mouth
  const my = cy + r * 1.75, mw = w * 0.2, open = clamp(f.talk);
  ctx.lineCap = 'round';
  if (open > 0.05) {
    const h = r * (0.25 + open * 1.05);
    ctx.fillStyle = '#3a0f1e';
    ctx.beginPath(); ctx.ellipse(cx, my + h * 0.3, mw * (0.7 + open * 0.3), h, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = '#e8566e'; ctx.beginPath(); ctx.ellipse(cx, my + h * 1.1, mw * 0.55, h * 0.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(cx - mw * 0.5, my + h * 0.3 - h, mw, h * 0.28);
    ctx.restore();
    if (f.lip) { ctx.strokeStyle = f.lip; ctx.lineWidth = r * 0.22; ctx.beginPath(); ctx.ellipse(cx, my + h * 0.3, mw * (0.7 + open * 0.3), h, 0, 0, Math.PI * 2); ctx.stroke(); }
  } else {
    const curve = f.mood === 'angry' ? -0.5 : f.mood === 'sniff' ? -0.2 : f.mood === 'smug' ? 0.35 : f.mood === 'shock' ? 0 : 0.6;
    ctx.strokeStyle = f.lip ?? '#3a0f1e'; ctx.lineWidth = r * (f.lip ? 0.3 : 0.18);
    ctx.beginPath(); ctx.moveTo(cx - mw * 0.6, my); ctx.quadraticCurveTo(cx, my + curve * r * 0.9, cx + mw * 0.6 + (f.mood === 'smug' ? r * 0.2 : 0), my - (f.mood === 'smug' ? r * 0.2 : 0)); ctx.stroke();
  }
}

/** Local → world for a standing card: base point, lean, squash. */
export interface Frame2 { a: number; b: number; c: number; d: number; e: number; f: number }
export const apply = (m: Frame2, p: V): V => ({ x: m.a * p.x + m.c * p.y + m.e, y: m.b * p.x + m.d * p.y + m.f });

export const roundRect = (x0: number, y0: number, x1: number, y1: number, r: number, n = 5): V[] => {
  const pts: V[] = [];
  const corner = (cx: number, cy: number, a0: number) => { for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * Math.PI / 2; pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }); } };
  corner(x1 - r, y1 - r, 0); corner(x0 + r, y1 - r, Math.PI / 2); corner(x0 + r, y0 + r, Math.PI); corner(x1 - r, y0 + r, Math.PI * 1.5);
  return pts;
};

export interface CardLook {
  w: number; h: number; body: string; rim: string; iris: string; cheek: string; seed: number;
  /** Face center height from the base, as a fraction of h. */
  faceY: number; lashes?: boolean; lip?: string;
}

/**
 * A letter, postcard or envelope standing on its edge: one paper sheet that squashes, leans and hops
 * on springs, with stubby arms and a face. Decorations are drawn in its local frame (y down, origin at
 * the middle of the bottom edge).
 */
export class Card {
  readonly squash = new Spring({ x: 0, y: 0 }, 300, 13);
  readonly tilt = new Spring({ x: 0, y: 0 }, 120, 11);
  readonly lift = new Spring({ x: 0, y: 0 }, 220, 15);
  readonly eyes = new Spring({ x: 0, y: 0 }, 140, 16);
  readonly arm = new Spring({ x: 0, y: 0 }, 110, 9);
  intent = { lean: 0, look: { x: 0, y: 0 }, mood: 'calm' as Mood, talk: 0, arms: 0, hop: 0, blush: 0 };
  open = 1;

  constructor(public x: number, public base: number, readonly look: CardLook) {}

  kick(amount: number): void { this.squash.vel.x += amount; }

  update(dt: number): void {
    this.squash.step({ x: 0, y: 0 }, dt);
    this.tilt.step({ x: this.intent.lean, y: 0 }, dt);
    this.lift.step({ x: this.intent.hop, y: 0 }, dt);
    this.eyes.step(this.intent.look, dt);
    this.arm.step({ x: this.intent.arms, y: 0 }, dt);
  }

  get frame(): Frame2 {
    const q = clamp(this.squash.pos.x, -0.35, 0.35), sx = 1 + q * 0.6, sy = 1 - q;
    const a = this.tilt.pos.x, c = Math.cos(a), s = Math.sin(a);
    return { a: c * sx, b: s * sx, c: -s * sy, d: c * sy, e: this.x, f: this.base - Math.max(0, this.lift.pos.x) };
  }

  /** World point of a local point. */
  at(p: V): V { return apply(this.frame, p); }

  draw(paper: Paper, lens: number, deco: (ctx: CanvasRenderingContext2D) => void, back?: (ctx: CanvasRenderingContext2D) => void): void {
    const L = this.look, m = this.frame, { w, h } = L;
    const armUp = this.arm.pos.x;
    paper.sheet({ shadow: 12, rim: { color: L.rim, width: 5 * lens }, shade: { color: 'rgba(25,12,45,0.32)', width: 16 * lens }, anchor: { x: this.x, y: this.base } }, () => {
      for (const s of [-1, 1]) {
        const sh = { x: s * w * 0.45, y: -h * 0.42 };
        const up = s < 0 ? armUp : armUp * 0.6;
        const ar = Math.PI / 2 - 0.55 + (-Math.PI + 1.1) * up;
        const ang = s > 0 ? ar : Math.PI - ar, bend = s > 0 ? -0.45 : 0.45, L1 = w * 0.17;
        const elbow = { x: sh.x + Math.cos(ang) * L1, y: sh.y + Math.sin(ang) * L1 };
        const hand = { x: elbow.x + Math.cos(ang + bend) * L1, y: elbow.y + Math.sin(ang + bend) * L1 };
        paper.tube([sh, elbow, hand].map(p => apply(m, p)), w * 0.06, w * 0.05, L.body, { seed: L.seed + 10 + s, tear: 0.6 });
        const hc = apply(m, hand);
        paper.blob(Array.from({ length: 8 }, (_, i) => ({ x: hc.x + Math.cos(i * Math.PI / 4) * w * 0.055, y: hc.y + Math.sin(i * Math.PI / 4) * w * 0.05 })), L.body, { seed: L.seed + 20 + s, tear: 0.5 });
      }
      paper.piece(roundRect(-w / 2, -h, w / 2, 0, w * 0.05).map(p => apply(m, p)), L.body, { seed: L.seed, tear: 1.4 });
      back?.(paper.context);
      paper.inside(() => {
        const ctx = paper.context;
        ctx.save();
        ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
        deco(ctx);
        drawFace(ctx, { cx: 0, cy: -h * L.faceY, w, mood: this.intent.mood, talk: this.intent.talk, look: this.eyes.pos, open: this.open, iris: L.iris, cheek: L.cheek, skin: L.body, lashes: L.lashes, blush: this.intent.blush, lip: L.lip });
        ctx.restore();
      });
    });
  }
}

/** Wavy postmark lines, the identity mark of the film. */
export function postmarkLines(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, n: number, gap: number, amp: number, color: string, width: number, phase = 0): void {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
  for (let k = 0; k < n; k++) {
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const u = i / 40, px = x + u * len, py = y + k * gap + Math.sin(u * Math.PI * 4 + phase) * amp;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.stroke();
  }
}

/** A circular postmark with a word around it. */
export function postmark(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, top: string, mid: string, color: string): void {
  ctx.save();
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = r * 0.07;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.68, 0, Math.PI * 2); ctx.stroke();
  ctx.font = `${Math.round(r * 0.24)}px "Archivo Black"`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const chars = [...top], span = Math.min(Math.PI * 1.2, chars.length * 0.22);
  chars.forEach((ch, i) => {
    const a = -Math.PI / 2 - span / 2 + (i + 0.5) * (span / chars.length);
    ctx.save(); ctx.translate(x + Math.cos(a) * r * 0.84, y + Math.sin(a) * r * 0.84); ctx.rotate(a + Math.PI / 2); ctx.fillText(ch, 0, 0); ctx.restore();
  });
  ctx.font = `${Math.round(r * 0.3)}px "Archivo Black"`;
  ctx.fillText(mid, x, y + r * 0.04);
  ctx.restore();
}

/** Stamp with perforated edge (scallops cut out of the border), drawn with plain paths. */
export function stampShape(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, paperColor: string, hole: string, inner: (ctx: CanvasRenderingContext2D) => void): void {
  ctx.fillStyle = paperColor; ctx.fillRect(x, y, w, h);
  const r = Math.min(w, h) * 0.05, step = r * 2.6;
  ctx.fillStyle = hole;
  for (let px = x + step / 2; px < x + w; px += step) { ctx.beginPath(); ctx.arc(px, y, r, 0, Math.PI * 2); ctx.arc(px, y + h, r, 0, Math.PI * 2); ctx.fill(); }
  for (let py = y + step / 2; py < y + h; py += step) { ctx.beginPath(); ctx.arc(x, py, r, 0, Math.PI * 2); ctx.arc(x + w, py, r, 0, Math.PI * 2); ctx.fill(); }
  ctx.save(); ctx.beginPath(); ctx.rect(x + w * 0.1, y + h * 0.1, w * 0.8, h * 0.8); ctx.clip(); inner(ctx); ctx.restore();
}

/** Deterministic little scatter helper. */
export const jitter = (i: number, seed: number, amp: number): number => (hash(i * 13.7 + seed) - 0.5) * 2 * amp;
