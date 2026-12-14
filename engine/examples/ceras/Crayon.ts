import { type Paper, type V, Spring, clamp, hash, hatch, noise1 } from '../../src';
import { mix } from './color';

/** How one jumbo wax crayon looks. */
export interface CrayonLook {
  seed: number;
  /** Wax colour, its shadow and its highlight. */
  wax: string; waxDark: string; waxLight: string;
  /** Paper wrapper colour (a lighter tint of the wax) and the cream label that carries the face. */
  wrapper: string; label: string;
  /** Name printed on the label (tiny, like a real wrapper). */
  name: string;
  /** Length of the wax body below the tip (px). */
  length: number;
  /** 0 = new pointy tip, 1 = worn down to a round stub. */
  worn?: number;
  iris: string;
  /** Has a face at all (background crayons sleep). */
  face?: boolean;
}

/** What the crayon wants to do this step; reset every step, then set by the story. */
export interface CrayonIntent {
  rise: number; lean: number; talk: number; shout: number;
  look: V; blush: number; brow: number; eyes: number; smile: number; surprise: number;
  point: number; tint: number; shake: number; sweat: number;
}

export const REST: CrayonIntent = {
  rise: 30, lean: 0, talk: 0, shout: 0, look: { x: 0, y: 0 }, blush: 0, brow: 0, eyes: 1, smile: 0.5, surprise: 0,
  point: 0, tint: 0, shake: 0, sweat: 0,
};

const W = 120;

/**
 * A jumbo wax crayon with a face on its wrapper. It lives in a slot of the box (a pivot at its
 * bottom) or hops free on the desk. Its life comes from springs: lift, lean, squash and two little
 * arms, all driven by intents.
 */
export class Crayon {
  intent: CrayonIntent = { ...REST, look: { x: 0, y: 0 } };
  /** Bottom centre in the world (the slot's floor, or the desk under a free crayon). */
  base: V;
  free = false;
  /** Drawn in front of the box's front panel. */
  front = false;
  private readonly lift = new Spring({ x: 30, y: 0 }, 220, 17);
  private readonly ang = new Spring({ x: 0, y: 0 }, 150, 12);
  private readonly sq = new Spring({ x: 1, y: 0 }, 420, 14);
  private readonly armA = new Spring({ x: 0.3, y: 0 }, 90, 9);
  private readonly armB = new Spring({ x: -0.3, y: 0 }, 90, 9);
  private readonly lookS = new Spring({ x: 0, y: 0 }, 60, 12);
  private readonly tintS = new Spring({ x: 0, y: 0 }, 18, 8);
  private readonly blushS = new Spring({ x: 0, y: 0 }, 30, 10);
  private blinkAt = 1.3;
  private time = 0;

  constructor(readonly look: CrayonLook, base: V) {
    this.base = { ...base };
    this.blinkAt = 0.8 + hash(look.seed) * 2.5;
  }

  rest(): void {
    this.intent = { ...REST, look: { x: 0, y: 0 } };
  }

  /** A squash kick (landing, a start). Positive squashes, negative stretches. */
  kick(amount: number): void {
    this.sq.vel.x -= amount;
  }

  update(dt: number, t: number): void {
    const i = this.intent;
    this.time = t;
    this.lift.step({ x: this.free ? 0 : i.rise + i.shout * 30, y: 0 }, dt);
    const shake = (i.shake + i.shout * 0.6) * noise1(t * 26, this.look.seed) * 0.07;
    this.ang.step({ x: i.lean + shake + i.talk * noise1(t * 3, this.look.seed + 4) * 0.05, y: 0 }, dt);
    this.sq.step({ x: 1 + i.talk * Math.abs(noise1(t * 11, this.look.seed + 9)) * 0.03, y: 0 }, dt);
    const wave = i.talk * Math.sin(t * 9 + this.look.seed) * 0.35 + i.shout * Math.sin(t * 17) * 0.4;
    this.armA.step({ x: 0.35 + wave - i.point * 1.35 + i.surprise * -1.2, y: 0 }, dt);
    this.armB.step({ x: -0.35 - wave * 0.8 + i.surprise * 1.2 + i.shout * 0.6, y: 0 }, dt);
    this.lookS.step(i.look, dt);
    this.tintS.step({ x: i.tint, y: 0 }, dt);
    this.blushS.step({ x: i.blush, y: 0 }, dt);
    if (t > this.blinkAt + 0.16) this.blinkAt = t + 1.8 + hash(this.look.seed + Math.floor(t)) * 2.6;
  }

  get angle(): number { return this.ang.pos.x; }
  get lifted(): number { return this.lift.pos.x; }

  /** World position of a local point (x right, y up negative from the bottom centre). */
  toWorld(p: V): V {
    const s = this.sq.pos.x, a = this.ang.pos.x, x = p.x / Math.sqrt(s), y = p.y * s;
    const c = Math.cos(a), sn = Math.sin(a);
    return { x: this.base.x + x * c - y * sn, y: this.base.y - this.lifted + x * sn + y * c };
  }

  /** The tip, in the world. */
  tip(): V {
    const L = this.look.length, th = this.tipHeight();
    return this.toWorld({ x: 0, y: -L - th });
  }

  /** The face (between the eyes), in the world. */
  face(): V {
    return this.toWorld({ x: 0, y: -this.look.length * 0.6 });
  }

  private tipHeight(): number {
    return W * (0.62 - 0.4 * (this.look.worn ?? 0));
  }

  draw(paper: Paper, o: { lens: number }): void {
    const g = paper.context, lk = this.look, i = this.intent, L = lk.length, th = this.tipHeight();
    const s = this.sq.pos.x, worn = lk.worn ?? 0;
    const tint = clamp(this.tintS.pos.x);
    const wax = mix(lk.wax, '#ff7a12', tint), waxDark = mix(lk.waxDark, '#c94c00', tint), waxLight = mix(lk.waxLight, '#ffb45a', tint);
    const wrapper = mix(lk.wrapper, '#ff9a3c', tint);
    const lw = Math.max(0.6, o.lens);
    g.save();
    g.translate(this.base.x, this.base.y - this.lifted);
    g.rotate(this.ang.pos.x);
    g.scale(1 / Math.sqrt(s), s);
    const anchor = { x: this.base.x, y: this.base.y };
    paper.sheet({ shadow: 12, rim: { color: 'rgba(255, 250, 235, 0.55)', width: 5 * lw }, shade: { color: 'rgba(20, 10, 40, 0.25)', width: 18 * lw }, texture: 0.22, anchor }, () => {
      // arms behind the body (far one first)
      this.arm(paper, -1, this.armB.pos.x, waxDark, wax);
      const h = W / 2;
      const body: V[] = [
        { x: -h, y: 0 }, { x: -h, y: -L },
      ];
      if (worn > 0.5) {
        for (let k = 0; k <= 8; k++) { const a = Math.PI + (k / 8) * Math.PI; body.push({ x: Math.cos(a) * h * 0.98, y: -L + Math.sin(a) * th * 1.1 }); }
      } else {
        body.push({ x: -h * 0.3, y: -L - th * 0.92 }, { x: -h * 0.12, y: -L - th }, { x: h * 0.12, y: -L - th }, { x: h * 0.3, y: -L - th * 0.92 });
      }
      body.push({ x: h, y: -L }, { x: h, y: 0 });
      paper.piece(body, wax, { seed: lk.seed, tear: 1.3 });
      // wrapper (a hair wider than the wax)
      const w0 = -L * 0.1, w1 = -L * 0.86;
      const wrap: V[] = [];
      for (let k = 0; k <= 10; k++) wrap.push({ x: -h - 3 + k * ((W + 6) / 10), y: w1 + (k % 2 ? -5 : 0) });
      for (let k = 10; k >= 0; k--) wrap.push({ x: -h - 3 + k * ((W + 6) / 10), y: w0 + (k % 2 ? 5 : 0) });
      paper.piece(wrap, wrapper, { seed: lk.seed + 1, tear: 1 });
      this.arm(paper, 1, this.armA.pos.x, waxDark, wax);
      paper.inside(() => { const g = paper.context;
        // wax: crayon hatching on the body, a darker side and a shine
        hatch(g, { x: -h, y: -L - th, w: W, h: L + th }, { seed: lk.seed, angle: 1.1, spacing: 9, length: 22, width: 2.2, colors: [waxDark, waxLight], alpha: 0.38, density: 0.75 });
        g.fillStyle = 'rgba(255,255,255,0.22)';
        g.fillRect(-h * 0.55, -L - th * 0.6, h * 0.22, L * 0.2 + th * 0.5);
        if (worn < 0.5) {
          // the tip's cut facets
          g.strokeStyle = waxDark; g.globalAlpha = 0.5; g.lineWidth = 2.4;
          g.beginPath(); g.moveTo(-h, -L); g.lineTo(-h * 0.12, -L - th); g.moveTo(h * 0.1, -L - th * 0.1); g.lineTo(h * 0.12, -L - th); g.stroke();
          g.globalAlpha = 1;
        }
        // label oval
        const lc = -L * 0.5;
        g.fillStyle = lk.label;
        g.beginPath(); g.ellipse(0, lc, h * 0.84, L * 0.3, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = waxDark; g.lineWidth = 3; g.globalAlpha = 0.6;
        g.beginPath(); g.ellipse(0, lc, h * 0.84, L * 0.3, 0, 0, Math.PI * 2); g.stroke();
        g.globalAlpha = 1;
        // stripes on the wrapper ends
        g.fillStyle = waxDark; g.globalAlpha = 0.5;
        g.fillRect(-h - 4, w1 + 14, W + 8, 7); g.fillRect(-h - 4, w0 - 20, W + 8, 7);
        g.globalAlpha = 1;
        g.font = '900 15px "Archivo Black", sans-serif'; g.textAlign = 'center'; g.fillStyle = waxDark;
        g.fillText(lk.name, 0, lc + L * 0.25);
        if (lk.face !== false) this.drawFace(g, i, lc, waxDark, lw);
        else this.sleepFace(g, lc, waxDark);
      });
    });
    g.restore();
  }

  private arm(paper: Paper, side: 1 | -1, a: number, fill: string, hand: string): void {
    const L = this.look.length, h = W / 2;
    const sh = { x: side * (h - 6), y: -L * 0.42 };
    const up = { x: sh.x + side * Math.cos(a) * 44, y: sh.y + Math.sin(a) * 44 + 10 };
    const fa = a * 1.4 - side * 0.2;
    const hd = { x: up.x + side * Math.cos(fa) * 40, y: up.y + Math.sin(fa) * 40 };
    paper.tube([sh, up, hd], 15, 11, fill, { seed: this.look.seed + 20 + side, tear: 0.8 });
    paper.blob([{ x: hd.x - 11, y: hd.y }, { x: hd.x, y: hd.y - 12 }, { x: hd.x + 11, y: hd.y }, { x: hd.x, y: hd.y + 11 }], hand, { seed: this.look.seed + 30 + side, tear: 0.6 });
  }

  private sleepFace(g: CanvasRenderingContext2D, lc: number, ink: string): void {
    g.strokeStyle = ink; g.lineWidth = 4; g.lineCap = 'round';
    for (const sx of [-1, 1]) { g.beginPath(); g.arc(sx * 24, lc - 18, 12, 0.2, Math.PI - 0.2); g.stroke(); }
    g.beginPath(); g.arc(0, lc + 26, 6, 0, Math.PI * 2); g.stroke();
  }

  private drawFace(g: CanvasRenderingContext2D, i: CrayonIntent, lc: number, ink: string, lw: number): void {
    const t = this.time, lk = this.look;
    const blinking = t > this.blinkAt && t < this.blinkAt + 0.14;
    const open = blinking ? 0.08 : clamp(i.eyes) * (1 + i.surprise * 0.25);
    const lx = clamp(this.lookS.pos.x, -1, 1), ly = clamp(this.lookS.pos.y, -1, 1);
    const ey = lc - 22;
    g.lineCap = 'round';
    for (const sx of [-1, 1]) {
      const ex = sx * 25;
      const rx = 19 + i.surprise * 3, ry = 25 * Math.max(0.06, open) + i.surprise * 3;
      g.fillStyle = '#fffdf6';
      g.beginPath(); g.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2); g.fill();
      if (open > 0.2) {
        g.save();
        g.beginPath(); g.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2); g.clip();
        const ix = ex + lx * 7, iy = ey + ly * 7 + 2;
        const ir = 12 - i.surprise * 3;
        g.fillStyle = lk.iris; g.beginPath(); g.arc(ix, iy, ir, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.arc(ix, iy + 3, ir * 0.7, 0, Math.PI); g.fill();
        g.fillStyle = '#140d10'; g.beginPath(); g.arc(ix, iy, ir * 0.5, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(ix - 4, iy - 5, 3.6, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(ix + 4, iy + 3, 1.6, 0, Math.PI * 2); g.fill();
        g.restore();
      }
      g.strokeStyle = '#1d1216'; g.lineWidth = 3.2 * Math.min(1.2, lw * 1.4);
      g.beginPath(); g.ellipse(ex, ey, rx, ry, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
      // brows: +1 worried (inner end up), −1 angry (inner end down)
      const by = ey - 34 - i.surprise * 8, inner = i.brow * 7;
      g.lineWidth = 5; g.strokeStyle = ink;
      g.beginPath(); g.moveTo(ex - sx * 13, by - inner); g.lineTo(ex + sx * 13, by + inner * 0.4); g.stroke();
    }
    // blush
    const blush = clamp(this.blushS.pos.x);
    if (blush > 0.02) {
      g.fillStyle = `rgba(255, 80, 110, ${0.55 * blush})`;
      for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(sx * 36, lc + 12, 13, 8, 0, 0, Math.PI * 2); g.fill(); }
      g.strokeStyle = `rgba(220, 40, 80, ${0.6 * blush})`; g.lineWidth = 2;
      for (const sx of [-1, 1]) for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(sx * 36 + k * 6 - 3, lc + 16); g.lineTo(sx * 36 + k * 6 + 2, lc + 8); g.stroke(); }
    }
    // mouth
    const my = lc + 30;
    const talk = i.talk * (0.35 + 0.65 * Math.abs(noise1(t * 13, lk.seed)));
    const mo = Math.max(talk, i.surprise * 0.8, i.shout * 0.9);
    g.strokeStyle = '#1d1216'; g.lineWidth = 3.6;
    if (mo > 0.08) {
      const mw = 15 + i.shout * 8 - i.surprise * 4, mh = 4 + mo * 15;
      g.fillStyle = '#4a1420';
      g.beginPath(); g.ellipse(0, my + mh * 0.3, mw, mh, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#e8606e';
      g.beginPath(); g.ellipse(0, my + mh * 0.85, mw * 0.55, mh * 0.35, 0, 0, Math.PI * 2); g.fill();
    } else {
      const sm = (i.smile - 0.5) * 16;
      g.beginPath(); g.moveTo(-13, my); g.quadraticCurveTo(0, my + sm, 13, my); g.stroke();
    }
    // a sweat drop
    if (i.sweat > 0.05) {
      const d = (t * 0.9) % 1;
      g.fillStyle = `rgba(150, 215, 255, ${0.9 * i.sweat * (1 - d)})`;
      const sx = 46, sy = ey - 30 + d * 50;
      g.beginPath(); g.moveTo(sx, sy - 12); g.quadraticCurveTo(sx + 9, sy + 2, sx, sy + 6); g.quadraticCurveTo(sx - 9, sy + 2, sx, sy - 12); g.fill();
    }
  }
}
