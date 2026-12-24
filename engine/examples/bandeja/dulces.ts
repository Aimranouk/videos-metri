import { type Paper, type V, circlePoly, hash, ik, noise1, smoothClosed } from '../../src';

/** A scalar spring: lag and overshoot for every pose value. */
class S {
  v = 0;
  constructor(public x: number, private readonly k = 160, private readonly c = 14) {}
  step(target: number, dt: number): number {
    this.v += (this.k * (target - this.x) - this.c * this.v) * dt;
    this.x += this.v * dt;
    return this.x;
  }
  kick(dv: number): void { this.v += dv; }
}

export type Arms = 'rest' | 'up' | 'cover' | 'point' | 'hips';
export type Face = 'normal' | 'shock' | 'smug' | 'angry' | 'worried' | 'happy';

export interface Intent {
  /** 0…1 how open the mouth is right now (talking). */
  talk: number;
  shout: boolean;
  arms: Arms;
  face: Face;
  /** World point the eyes look at. */
  look: V | null;
  /** Lean (rad, + = right). */
  lean: number;
  /** Extra stretch (+) or squash (−). */
  stretch: number;
  /** Where a pointing hand aims (world). */
  aim: V | null;
}

export const REST: Intent = { talk: 0, shout: false, arms: 'rest', face: 'normal', look: null, lean: 0, stretch: 0, aim: null };

export interface Palette { base: string; light: string; dark: string; limb: string; cheek: string; iris: string }

/**
 * A Christmas sweet with a face: one piece of paper for the body, stubby arms with a two-bone reach,
 * springs on lean, squash and hands, and a face that blinks, looks, talks and gasps.
 */
export abstract class Dulce {
  readonly intent: Intent = { ...REST };
  readonly lean = new S(0, 120, 11);
  readonly squash = new S(0, 260, 12);
  readonly hop = new S(0, 200, 13);
  private readonly hands: [S, S, S, S];
  protected t = 0;
  protected blinkAt: number[];
  /** Scale for line weights in close-ups. */
  lens = 1;
  shake = 0;
  lift = 0;
  visible = true;

  constructor(public x: number, public y: number, readonly w: number, readonly h: number, readonly pal: Palette, readonly seed: number) {
    const r = this.restHand(1), l = this.restHand(-1);
    this.hands = [new S(l.x, 170, 15), new S(l.y, 170, 15), new S(r.x, 170, 15), new S(r.y, 170, 15)];
    this.blinkAt = Array.from({ length: 40 }, (_, i) => i * 2.3 + hash(seed * 31 + i) * 1.6 + 0.6);
  }

  /** Face center in local coords (origin at the base, up is −y). */
  abstract faceAt(): V;
  abstract faceSize(): number;
  /** Shoulder in local coords for side ±1. */
  protected shoulder(side: number): V { return { x: side * this.w * 0.46, y: -this.h * 0.42 }; }
  protected armLen(): number { return this.h * 0.26; }
  protected abstract drawBody(paper: Paper): void;
  /** Markings drawn inside the body sheet (texture of the sweet). */
  protected abstract drawMarks(paper: Paper): void;
  /** Accessories on top of the face (glasses, moustache…). */
  protected drawExtras(_g: CanvasRenderingContext2D): void {}
  hasArms(): boolean { return true; }

  private restHand(side: number): V { return { x: side * this.w * 0.62, y: -this.h * 0.14 }; }

  /** Head (face) position in world. */
  head(): V { const f = this.faceAt(); return { x: this.x + f.x, y: this.y + f.y - this.hop.x - this.lift }; }

  step(dt: number, t: number): void {
    this.t = t;
    const it = this.intent;
    this.lean.step(it.lean + (it.shout ? Math.sin(t * 31) * 0.035 : 0), dt);
    this.squash.step(it.stretch + (it.shout ? 0.06 : 0) + it.talk * 0.025, dt);
    this.hop.step(0, dt);
    for (const side of [-1, 1]) {
      const target = this.handTarget(side);
      const i = side < 0 ? 0 : 2;
      this.hands[i].step(target.x, dt);
      this.hands[i + 1].step(target.y, dt);
    }
  }

  private handTarget(side: number): V {
    const it = this.intent, w = this.w, h = this.h;
    const wob = noise1(this.t * 1.3, this.seed + side) * 4;
    switch (it.arms) {
      case 'up': return { x: side * w * 0.78, y: -h * 0.98 + Math.sin(this.t * 18 + side) * 6 };
      case 'cover': return side > 0 ? { x: this.faceAt().x + w * 0.16, y: this.faceAt().y + this.faceSize() * 0.32 } : this.restHand(side);
      case 'hips': return { x: side * w * 0.5, y: -h * 0.2 };
      case 'point': {
        if (!it.aim) return this.restHand(side);
        const dir = Math.sign(it.aim.x - this.x) || 1;
        if (side !== dir) return this.restHand(side);
        const sh = this.shoulder(side), L = this.armLen() * 1.85;
        const a = Math.atan2(it.aim.y - (this.y + sh.y), it.aim.x - (this.x + sh.x));
        return { x: sh.x + Math.cos(a) * L, y: sh.y + Math.sin(a) * L };
      }
      default: return { x: this.restHand(side).x, y: this.restHand(side).y + wob + Math.sin(this.t * 2 + side) * 3 };
    }
  }

  /** Talking bob and blink. */
  protected blink(): number {
    for (const b of this.blinkAt) { const d = this.t - b; if (d >= 0 && d < 0.14) return Math.sin((d / 0.14) * Math.PI); }
    return 0;
  }

  draw(paper: Paper): void {
    if (!this.visible) return;
    const g = paper.context, sq = this.squash.x;
    const sx = 1 / Math.sqrt(1 + sq), sy = 1 + sq;
    const jitter = this.shake > 0 ? { x: noise1(this.t * 40, this.seed) * this.shake, y: noise1(this.t * 40, this.seed + 9) * this.shake } : { x: 0, y: 0 };
    g.save();
    g.translate(this.x + jitter.x, this.y - this.hop.x - this.lift + jitter.y);
    g.rotate(this.lean.x);
    g.scale(sx, sy);
    const L = this.lens;
    const rim = { color: 'rgba(255, 214, 150, 0.85)', width: 7 * L };
    const shade = { color: 'rgba(40, 14, 4, 0.42)', width: 26 * L };
    if (this.hasArms()) {
      paper.sheet({ shadow: 10, rim, shade: { color: shade.color, width: 8 * L }, texture: 0.25 }, () => {
        for (const side of [-1, 1]) this.drawArm(paper, side);
      });
    }
    paper.sheet({ shadow: 18, rim, shade, texture: 0.3 }, () => {
      this.drawBody(paper);
      paper.inside(() => { this.drawMarks(paper); this.drawFace(paper.context); this.drawExtras(paper.context); });
    });
    if (this.hasArms() && (this.intent.arms === 'cover' || this.intent.arms === 'up' || this.intent.arms === 'point')) {
      paper.sheet({ shadow: 8, rim, shade: { color: shade.color, width: 8 * L }, texture: 0.25 }, () => this.drawArm(paper, 1, true));
    }
    g.restore();
  }

  private drawArm(paper: Paper, side: number, handOnly = false): void {
    const i = side < 0 ? 0 : 2;
    const hand = { x: this.hands[i].x, y: this.hands[i + 1].x };
    const sh = this.shoulder(side), l = this.armLen();
    const el = ik(sh, hand, l, l, side > 0 ? 1 : -1);
    const r = this.w * 0.075;
    if (!handOnly) paper.tube([sh, el, hand], r * 1.15, r * 0.9, this.pal.limb, { seed: this.seed * 7 + i, tear: 1.2 });
    else paper.tube([el, hand], r * 1.0, r * 0.9, this.pal.limb, { seed: this.seed * 7 + i + 1, tear: 1.2 });
    paper.piece(circlePoly(hand, r * 1.35, 14), this.pal.limb, { seed: this.seed * 9 + i, tear: 1.2 });
  }

  protected drawFace(g: CanvasRenderingContext2D): void {
    const f = this.faceAt(), s = this.faceSize(), it = this.intent;
    const shock = it.face === 'shock' || it.shout;
    const look = it.look ? { x: Math.max(-1, Math.min(1, (it.look.x - (this.x + f.x)) / 260)), y: Math.max(-1, Math.min(1, (it.look.y - (this.y + f.y)) / 260)) } : { x: 0, y: 0.1 };
    const bl = this.blink();
    // cheeks
    g.fillStyle = this.pal.cheek;
    for (const side of [-1, 1]) { g.beginPath(); g.ellipse(f.x + side * s * 0.36, f.y + s * 0.2, s * 0.12, s * 0.075, 0, 0, Math.PI * 2); g.fill(); }
    // eyes
    const er = s * (shock ? 0.165 : 0.145), ey = f.y - s * 0.06;
    for (const side of [-1, 1]) {
      const ex = f.x + side * s * 0.22;
      const open = Math.max(0.06, 1 - bl) * (it.face === 'smug' ? 0.55 : it.face === 'happy' ? 0.3 : 1);
      g.save();
      g.beginPath(); g.ellipse(ex, ey, er * 0.88, er * 1.12 * open, 0, 0, Math.PI * 2);
      g.fillStyle = '#fffaf0'; g.fill();
      g.clip();
      const ir = er * (shock ? 0.5 : 0.66), ix = ex + look.x * er * 0.32, iy = ey + look.y * er * 0.3 + (it.face === 'smug' ? er * 0.25 : 0);
      g.fillStyle = '#2a1408'; g.beginPath(); g.arc(ix, iy, ir, 0, Math.PI * 2); g.fill();
      g.fillStyle = this.pal.iris; g.beginPath(); g.arc(ix, iy + ir * 0.18, ir * 0.78, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#100604'; g.beginPath(); g.arc(ix, iy, ir * 0.45, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(ix - ir * 0.35, iy - ir * 0.38, ir * 0.24, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(ix + ir * 0.3, iy + ir * 0.3, ir * 0.1, 0, Math.PI * 2); g.fill();
      g.restore();
      // lid line
      g.strokeStyle = '#3a1a0a'; g.lineWidth = s * 0.03; g.lineCap = 'round';
      g.beginPath(); g.ellipse(ex, ey, er * 0.92, er * 1.16 * open, 0, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
      // brow
      const bt = it.face === 'angry' || (it.shout && it.face !== 'shock') ? 0.35 : it.face === 'worried' ? -0.3 : shock ? -0.15 : 0;
      const by = ey - er * (shock ? 1.7 : 1.45);
      g.lineWidth = s * 0.05;
      g.beginPath();
      g.moveTo(ex - side * er * 0.9, by - bt * side * 0 - (side > 0 ? -bt : bt) * er * 0.4 * side);
      g.quadraticCurveTo(ex, by - er * 0.35, ex + side * er * 0.9, by + bt * er * 0.5);
      g.stroke();
    }
    // mouth
    const my = f.y + s * 0.3, mw = s * 0.22;
    const open = it.shout ? 0.55 + it.talk * 0.35 : it.talk * 0.5;
    g.lineCap = 'round';
    if (shock && it.talk < 0.05) {
      g.fillStyle = '#4a1010'; g.beginPath(); g.ellipse(f.x, my, mw * 0.45, mw * 0.6, 0, 0, Math.PI * 2); g.fill();
    } else if (open > 0.04) {
      g.fillStyle = '#4a1010';
      g.beginPath(); g.ellipse(f.x, my, mw * (it.shout ? 1.15 : 0.9), mw * open * 1.4 + 2, 0, 0, Math.PI * 2); g.fill();
      g.save(); g.clip();
      g.fillStyle = '#e0607a'; g.beginPath(); g.ellipse(f.x, my + mw * open * 1.2, mw * 0.6, mw * 0.45, 0, 0, Math.PI * 2); g.fill();
      if (it.shout) { g.fillStyle = '#fff6ea'; g.fillRect(f.x - mw * 0.8, my - mw * open * 1.4 - 2, mw * 1.6, mw * 0.22); }
      g.restore();
    } else {
      g.strokeStyle = '#3a1208'; g.lineWidth = s * 0.04;
      const curve = it.face === 'smug' ? 0.25 : it.face === 'happy' ? 0.5 : it.face === 'worried' || it.face === 'angry' ? -0.25 : 0.2;
      g.beginPath(); g.moveTo(f.x - mw * 0.7, my); g.quadraticCurveTo(f.x + (it.face === 'smug' ? mw * 0.3 : 0), my + mw * curve * 1.6, f.x + mw * 0.7, my - (it.face === 'smug' ? mw * 0.2 : 0)); g.stroke();
    }
  }
}

// ——— the cast ———

/** Peli, the sugared almond: small, pink, glossy, a tulle bow. */
export class Peladilla extends Dulce {
  constructor(x: number, y: number) {
    super(x, y, 150, 178, { base: '#f4a9bc', light: '#ffd3de', dark: '#c76a86', limb: '#ef9bb1', cheek: 'rgba(230, 60, 100, 0.35)', iris: '#6a3a1c' }, 11);
  }
  faceAt(): V { return { x: 0, y: -this.h * 0.5 }; }
  faceSize(): number { return this.w * 0.95; }
  protected armLen(): number { return this.h * 0.24; }
  private outline(): V[] {
    const w = this.w, h = this.h;
    return smoothClosed([{ x: 0, y: -h }, { x: w * 0.38, y: -h * 0.86 }, { x: w * 0.52, y: -h * 0.5 }, { x: w * 0.42, y: -h * 0.12 }, { x: 0, y: 0 }, { x: -w * 0.42, y: -h * 0.12 }, { x: -w * 0.52, y: -h * 0.5 }, { x: -w * 0.38, y: -h * 0.86 }], 6);
  }
  protected drawBody(paper: Paper): void {
    const g = paper.context, grad = g.createRadialGradient(-this.w * 0.2, -this.h * 0.7, 4, 0, -this.h * 0.45, this.h * 0.7);
    grad.addColorStop(0, this.pal.light); grad.addColorStop(0.55, this.pal.base); grad.addColorStop(1, this.pal.dark);
    paper.piece(this.outline(), grad, { seed: 101, tear: 1.4 });
    // tulle bow on top
    const top = { x: 6, y: -this.h - 4 };
    paper.piece([top, { x: top.x - 44, y: top.y - 26 }, { x: top.x - 40, y: top.y + 14 }], '#fbf4ff', { seed: 102, tear: 2.5 });
    paper.piece([top, { x: top.x + 44, y: top.y - 26 }, { x: top.x + 40, y: top.y + 14 }], '#fbf4ff', { seed: 103, tear: 2.5 });
    paper.piece(circlePoly(top, 11, 10), '#f0e2ff', { seed: 104 });
  }
  protected drawMarks(paper: Paper): void {
    const g = paper.context;
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.beginPath(); g.ellipse(-this.w * 0.26, -this.h * 0.72, 10, 26, 0.4, 0, Math.PI * 2); g.fill();
    // sugar grain
    for (let i = 0; i < 60; i++) {
      const a = hash(i * 3.1) * Math.PI * 2, r = Math.sqrt(hash(i * 7.7)) * 0.48;
      g.fillStyle = hash(i) > 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(160,60,90,0.18)';
      g.fillRect(Math.cos(a) * r * this.w, -this.h * 0.5 + Math.sin(a) * r * this.h, 3, 3);
    }
  }
}

/** Don Duro, the hard nougat tablet: honey slab studded with almonds, wafer edges, round glasses, moustache. */
export class Duro extends Dulce {
  constructor(x: number, y: number) {
    super(x, y, 214, 300, { base: '#e8cf98', light: '#f6e6bf', dark: '#b8955a', limb: '#e3c88c', cheek: 'rgba(210, 110, 60, 0.28)', iris: '#3d5a7a' }, 23);
  }
  faceAt(): V { return { x: 0, y: -this.h * 0.62 }; }
  faceSize(): number { return this.w * 0.78; }
  private slab(): V[] {
    const w = this.w / 2, h = this.h, r = 18;
    return [{ x: -w + r, y: -h }, { x: w - r, y: -h }, { x: w, y: -h + r }, { x: w, y: -r * 0.3 }, { x: w - r * 0.4, y: 0 }, { x: -w + r * 0.4, y: 0 }, { x: -w, y: -r * 0.3 }, { x: -w, y: -h + r }];
  }
  protected drawBody(paper: Paper): void {
    const g = paper.context, grad = g.createLinearGradient(-this.w / 2, -this.h, this.w / 2, 0);
    grad.addColorStop(0, this.pal.light); grad.addColorStop(0.5, this.pal.base); grad.addColorStop(1, this.pal.dark);
    paper.piece(this.slab(), grad, { seed: 201, tear: 1.6 });
  }
  protected drawMarks(paper: Paper): void {
    const g = paper.context, w = this.w, h = this.h;
    // wafer paper (oblea) at top and bottom
    g.fillStyle = 'rgba(255, 252, 240, 0.9)';
    g.fillRect(-w / 2 - 4, -h - 4, w + 8, 16);
    g.fillRect(-w / 2 - 4, -14, w + 8, 18);
    // almonds
    for (let i = 0; i < 16; i++) {
      const ax = (hash(i * 5.3 + 2) - 0.5) * w * 0.86, ay = -h * (0.08 + hash(i * 9.1) * 0.84);
      const f = this.faceAt();
      if (Math.abs(ax - f.x) < w * 0.42 && Math.abs(ay - f.y) < h * 0.27) continue;
      const rot = hash(i * 1.7) * Math.PI;
      g.fillStyle = '#9a5a2a'; g.beginPath(); g.ellipse(ax, ay, 17, 10, rot, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255, 220, 170, 0.6)'; g.beginPath(); g.ellipse(ax - 3, ay - 3, 9, 4, rot, 0, Math.PI * 2); g.fill();
    }
  }
  protected drawExtras(g: CanvasRenderingContext2D): void {
    const f = this.faceAt(), s = this.faceSize();
    // moustache
    g.fillStyle = '#f7f3ea';
    for (const side of [-1, 1]) {
      g.beginPath();
      g.moveTo(f.x, f.y + s * 0.18);
      g.quadraticCurveTo(f.x + side * s * 0.25, f.y + s * 0.08, f.x + side * s * 0.4, f.y + s * 0.26);
      g.quadraticCurveTo(f.x + side * s * 0.22, f.y + s * 0.3, f.x, f.y + s * 0.24);
      g.fill();
    }
    // round wire glasses
    g.strokeStyle = '#c99a2e'; g.lineWidth = s * 0.035;
    for (const side of [-1, 1]) { g.beginPath(); g.arc(f.x + side * s * 0.22, f.y - s * 0.06, s * 0.19, 0, Math.PI * 2); g.stroke(); }
    g.beginPath(); g.moveTo(f.x - s * 0.04, f.y - s * 0.08); g.lineTo(f.x + s * 0.04, f.y - s * 0.08); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.22)';
    for (const side of [-1, 1]) { g.beginPath(); g.ellipse(f.x + side * s * 0.22 - s * 0.06, f.y - s * 0.14, s * 0.05, s * 0.09, 0.6, 0, Math.PI * 2); g.fill(); }
  }
}

/** Doña Yema, the toasted egg-yolk nougat: orange slab, burnt-sugar crust like a perm, pearls, red lips. */
export class Yema extends Dulce {
  constructor(x: number, y: number) {
    super(x, y, 196, 262, { base: '#f2a33a', light: '#ffc867', dark: '#c46d1c', limb: '#eea040', cheek: 'rgba(220, 60, 40, 0.3)', iris: '#2f6a3a' }, 37);
  }
  faceAt(): V { return { x: 0, y: -this.h * 0.52 }; }
  faceSize(): number { return this.w * 0.82; }
  private slab(): V[] {
    const w = this.w / 2, h = this.h, pts: V[] = [];
    // scalloped burnt top
    for (let i = 0; i <= 8; i++) { const u = i / 8; pts.push({ x: -w + u * w * 2, y: -h - Math.sin(u * Math.PI * 8) ** 2 * 14 - Math.sin(u * Math.PI) * 18 }); }
    pts.push({ x: w, y: -8 }, { x: w - 8, y: 0 }, { x: -w + 8, y: 0 }, { x: -w, y: -8 });
    return pts;
  }
  protected drawBody(paper: Paper): void {
    const g = paper.context, grad = g.createLinearGradient(0, -this.h, 0, 0);
    grad.addColorStop(0, this.pal.light); grad.addColorStop(0.6, this.pal.base); grad.addColorStop(1, this.pal.dark);
    paper.piece(this.slab(), grad, { seed: 301, tear: 1.8 });
  }
  protected drawMarks(paper: Paper): void {
    const g = paper.context, w = this.w, h = this.h;
    // the burnt crust: a dark band with blisters
    const grad = g.createLinearGradient(0, -h - 30, 0, -h * 0.74);
    grad.addColorStop(0, '#4a1c06'); grad.addColorStop(0.7, '#8a3d10'); grad.addColorStop(1, 'rgba(160, 80, 20, 0)');
    g.fillStyle = grad; g.fillRect(-w / 2 - 10, -h - 40, w + 20, h * 0.3);
    for (let i = 0; i < 12; i++) {
      g.fillStyle = 'rgba(255, 190, 90, 0.35)';
      g.beginPath(); g.arc(-w * 0.45 + hash(i * 4.4) * w * 0.9, -h * (0.82 + hash(i * 2.2) * 0.12), 4 + hash(i) * 5, 0, Math.PI * 2); g.fill();
    }
    // pearls
    for (let i = 0; i < 9; i++) {
      const u = (i - 4) / 4, px = u * w * 0.36, py = -h * 0.2 + u * u * 16;
      g.fillStyle = '#fbf6ee'; g.beginPath(); g.arc(px, py, 9, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(120, 100, 90, 0.4)'; g.beginPath(); g.arc(px + 2, py + 3, 5, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(px - 3, py - 3, 3, 0, Math.PI * 2); g.fill();
    }
  }
  protected drawExtras(g: CanvasRenderingContext2D): void {
    const f = this.faceAt(), s = this.faceSize(), it = this.intent;
    if (it.talk < 0.05 && !it.shout && it.face !== 'shock') {
      g.fillStyle = '#c4162c';
      g.beginPath(); g.ellipse(f.x, f.y + s * 0.3, s * 0.13, s * 0.05, 0, 0, Math.PI * 2); g.fill();
    }
    // lashes
    g.strokeStyle = '#2a1006'; g.lineWidth = s * 0.025;
    for (const side of [-1, 1]) for (let k = 0; k < 3; k++) {
      const ex = f.x + side * s * 0.22 + side * s * 0.11, ey = f.y - s * 0.17 + k * s * 0.04;
      g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex + side * s * 0.07, ey - s * 0.03); g.stroke();
    }
  }
}

/** The polvorón: wrapped in yellowed tissue with twisted ends; unwrapped, a chipped plaster stone. */
export class Polvoron extends Dulce {
  /** 0 = wrapped, 1 = revealed (plaster). */
  reveal = 0;
  /** Twisted ends wiggle. */
  readonly twist = new S(0, 90, 6);
  constructor(x: number, y: number) {
    super(x, y, 240, 150, { base: '#efe9da', light: '#fbf8ef', dark: '#c9bfa6', limb: '#efe9da', cheek: 'rgba(200, 120, 100, 0.25)', iris: '#4a3020' }, 47);
  }
  hasArms(): boolean { return false; }
  faceAt(): V { return { x: 0, y: -this.h * 0.52 }; }
  faceSize(): number { return this.h * 0.95; }
  step(dt: number, t: number): void {
    super.step(dt, t);
    this.twist.step(this.intent.talk * Math.sin(t * 14) * 0.25 + (this.intent.shout ? Math.sin(t * 30) * 0.2 : 0), dt);
  }
  private dome(): V[] {
    const w = this.w / 2, h = this.h;
    return smoothClosed([{ x: -w, y: -h * 0.12 }, { x: -w * 0.96, y: -h * 0.6 }, { x: -w * 0.6, y: -h * 0.97 }, { x: 0, y: -h * 1.04 }, { x: w * 0.6, y: -h * 0.97 }, { x: w * 0.96, y: -h * 0.6 }, { x: w, y: -h * 0.12 }, { x: w * 0.7, y: 0 }, { x: -w * 0.7, y: 0 }], 5);
  }
  protected drawBody(paper: Paper): void {
    const g = paper.context;
    if (this.reveal < 0.5) {
      const w = this.w / 2, h = this.h;
      for (const side of [-1, 1]) {
        const a = this.twist.x * side, base = { x: side * w * 0.92, y: -h * 0.5 };
        const tip = (dy: number): V => ({ x: base.x + side * Math.cos(a + dy) * 120, y: base.y + Math.sin(a * side + dy) * 120 * 0.9 });
        paper.piece([{ x: base.x - side * 20, y: base.y - 22 }, tip(-0.55), tip(-0.2), tip(0.15), tip(0.5), { x: base.x - side * 20, y: base.y + 22 }], '#ece4d0', { seed: 401 + side, tear: 5 });
      }
      const grad = g.createLinearGradient(0, -h, 0, 0);
      grad.addColorStop(0, this.pal.light); grad.addColorStop(1, this.pal.dark);
      paper.piece(this.dome(), grad, { seed: 403, tear: 2.6 });
    } else {
      const grad = g.createRadialGradient(-30, -this.h * 0.8, 6, 0, -this.h * 0.5, this.w * 0.6);
      grad.addColorStop(0, '#eeeae1'); grad.addColorStop(0.6, '#cfcac0'); grad.addColorStop(1, '#a39f96');
      const d = this.dome();
      // a chip bitten out of the right shoulder
      paper.piece(d.filter(p => !(p.x > this.w * 0.3 && p.y < -this.h * 0.7)), grad, { seed: 404, tear: 1.2 });
    }
  }
  protected drawMarks(paper: Paper): void {
    const g = paper.context, w = this.w, h = this.h;
    if (this.reveal < 0.5) {
      // wrapper folds, yellow age stains and a faded blue print
      g.strokeStyle = 'rgba(150, 130, 90, 0.35)'; g.lineWidth = 3;
      for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-w * 0.45 + i * w * 0.22, -h * 0.98); g.lineTo(-w * 0.4 + i * w * 0.2, -h * 0.05); g.stroke(); }
      g.fillStyle = 'rgba(200, 160, 70, 0.22)';
      g.beginPath(); g.ellipse(w * 0.25, -h * 0.25, 36, 22, 0.3, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(-w * 0.3, -h * 0.8, 24, 14, -0.3, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(60, 90, 170, 0.35)';
      for (let i = 0; i < 6; i++) { const sx = -w * 0.42 + (i % 3) * w * 0.42 + (i > 2 ? w * 0.2 : 0), sy = -h * (i > 2 ? 0.2 : 0.86); star(g, sx, sy, 9); }
      // dust
      for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(120, 100, 70, 0.25)'; g.fillRect((hash(i * 2.9) - 0.5) * w, -hash(i * 8.3) * h, 2, 2); }
    } else {
      // grey 'stone' paint, a river stain at the foot, cracks
      g.fillStyle = 'rgba(110, 108, 100, 0.45)';
      for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse((hash(i * 3.3) - 0.5) * w * 0.8, -h * (0.3 + hash(i * 6.1) * 0.6), 18 + hash(i) * 20, 10 + hash(i + 3) * 10, hash(i * 2) * 3, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = 'rgba(70, 120, 190, 0.45)'; g.fillRect(-w / 2, -h * 0.14, w, h * 0.16);
      g.fillStyle = 'rgba(90, 140, 70, 0.5)'; g.beginPath(); g.ellipse(-w * 0.32, -h * 0.25, 14, 7, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(60, 55, 50, 0.6)'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(w * 0.3, -h * 0.72); g.lineTo(w * 0.2, -h * 0.55); g.lineTo(w * 0.26, -h * 0.42); g.lineTo(w * 0.15, -h * 0.25); g.stroke();
      // red ink stamp
      g.save(); g.translate(-w * 0.28, -h * 0.5); g.rotate(-0.25);
      g.strokeStyle = 'rgba(180, 30, 30, 0.7)'; g.lineWidth = 3; g.strokeRect(-34, -14, 68, 26);
      g.fillStyle = 'rgba(180, 30, 30, 0.7)'; g.font = '700 15px Cardo, serif'; g.textAlign = 'center'; g.fillText('BELÉN', 0, 5);
      g.restore();
    }
  }
}

function star(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}
