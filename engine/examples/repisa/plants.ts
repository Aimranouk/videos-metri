import { type Paper, Spring, type V, circlePoly, clamp, hash, noise1, smoothClosed } from '../../src';

/** The four pots on the windowsill. */
export type Kind = 'aloe' | 'rita' | 'pincho' | 'vera';

/** What the scene asks a plant to do this step (reset every step). */
export interface PlantIntent {
  /** Horizontal shift of the top (px): leaning in to whisper or listen. */
  lean: number;
  /** Where the eyes look, −1…1 in x and y. */
  look: V;
  /** 0…1: arms (or leaves) raised. */
  arms: number;
  /** Mouth opening 0…1. */
  mouth: number;
  /** Brows: +1 frown, −1 raised in worry or surprise. */
  brow: number;
  /** Eyelids 0 closed … 1 open. */
  open: number;
  /** Pupil size (shock makes it small). */
  pupil: number;
  /** Trembling amplitude (px). */
  shake: number;
}

export const REST: PlantIntent = { lean: 0, look: { x: 0, y: 0 }, arms: 0, mouth: 0, brow: 0, open: 1, pupil: 1, shake: 0 };

interface Look {
  body: string; dark: string; light: string; pot: string; potDark: string; potRim: string;
  w: number; h: number; potTop: number; potBottom: number;
}

const LOOKS: Record<Kind, Look> = {
  aloe: { body: '#8db99c', dark: '#5f8d72', light: '#c4e0c6', pot: '#2458b3', potDark: '#173d82', potRim: '#f3ecdd', w: 150, h: 220, potTop: 190, potBottom: 150 },
  rita: { body: '#79b35a', dark: '#4f8a3c', light: '#b8dc8a', pot: '#f2c14e', potDark: '#c99a2c', potRim: '#f7d97c', w: 200, h: 175, potTop: 210, potBottom: 165 },
  pincho: { body: '#3f8f55', dark: '#2a6a3d', light: '#7fc28a', pot: '#c8643c', potDark: '#97462a', potRim: '#d9805a', w: 145, h: 400, potTop: 175, potBottom: 135 },
  vera: { body: '#cdebd8', dark: '#9fcab2', light: '#f4fff8', pot: '#f5f2ec', potDark: '#cfc8bd', potRim: '#ffffff', w: 120, h: 178, potTop: 150, potBottom: 118 },
};

const INK = '#1e1a1c';

/** A potted plant with a face: springs for lean, squash, look and arms, drawn as cut paper. */
export class Plant {
  readonly intent: PlantIntent = { ...REST, look: { x: 0, y: 0 } };
  readonly look: Look;
  private readonly leanS = new Spring({ x: 0, y: 0 }, 38, 8.5);
  private readonly squashS = new Spring({ x: 1, y: 0 }, 150, 9);
  private readonly lookS = new Spring({ x: 0, y: 0 }, 60, 11);
  private readonly armS = new Spring({ x: 0, y: 0 }, 70, 8);
  private readonly openS = new Spring({ x: 1, y: 0 }, 260, 26);
  private readonly pupilS = new Spring({ x: 1, y: 0 }, 120, 14);
  private readonly browS = new Spring({ x: 0, y: 0 }, 90, 12);
  private shakeNow = 0;
  private mouthNow = 0;
  private t = 0;
  /** Height of the pot (px); the plant grows from its top. */
  readonly potH = 112;

  constructor(readonly kind: Kind, readonly x: number, readonly floor: number, readonly seed: number) {
    this.look = LOOKS[kind];
  }

  /** Top of the pot, where the plant comes out. */
  get base(): number { return this.floor - this.potH + 10; }

  rest(): void {
    Object.assign(this.intent, REST);
    this.intent.look = { x: 0, y: 0 };
  }

  /** Startle: a squash/stretch kick (positive stretches up). */
  kick(v: number): void { this.squashS.vel.x += v; }

  update(dt: number, t: number): void {
    this.t = t;
    const i = this.intent;
    this.leanS.step({ x: i.lean, y: 0 }, dt);
    this.squashS.step({ x: 1, y: 0 }, dt);
    this.lookS.step(i.look, dt);
    this.armS.step({ x: i.arms, y: 0 }, dt);
    this.openS.step({ x: i.open, y: 0 }, dt);
    this.pupilS.step({ x: i.pupil, y: 0 }, dt);
    this.browS.step({ x: i.brow, y: 0 }, dt);
    this.shakeNow += (i.shake - this.shakeNow) * (1 - Math.exp(-12 * dt));
    this.mouthNow += (i.mouth - this.mouthNow) * (1 - Math.exp(-30 * dt));
  }

  get squash(): number { return clamp(this.squashS.pos.x, 0.7, 1.35); }

  /** Body-local point (x right, y up negative from the base) to world, with lean, squash and shake. */
  at(lx: number, ly: number): V {
    const h = this.look.h, u = clamp(-ly / h, 0, 1.3), s = this.squash;
    const breathe = 1 + Math.sin(this.t * 2.1 + this.seed) * 0.012;
    const shake = Math.sin(this.t * 57 + this.seed) * this.shakeNow * u;
    return {
      x: this.x + lx / Math.sqrt(s) + this.leanS.pos.x * u * u + shake,
      y: this.base + ly * s * breathe,
    };
  }

  /** Where the face is (world), for cameras and bubbles. */
  get face(): V {
    const f = FACE[this.kind];
    return this.at(f.x, f.y);
  }

  /** The very top of the plant (world). */
  get top(): V { return this.at(0, -this.look.h); }

  drawPot(p: Paper): void {
    const L = this.look, x = this.x, y0 = this.floor, h = this.potH;
    const tw = L.potTop / 2, bw = L.potBottom / 2, rim = 26;
    const body = [{ x: x - tw + 6, y: y0 - h + rim }, { x: x + tw - 6, y: y0 - h + rim }, { x: x + bw, y: y0 }, { x: x - bw, y: y0 }];
    const lip = [{ x: x - tw - 6, y: y0 - h }, { x: x + tw + 6, y: y0 - h }, { x: x + tw + 2, y: y0 - h + rim }, { x: x - tw - 2, y: y0 - h + rim }];
    p.sheet({ shadow: 16, rim: { color: 'rgba(255,246,226,0.55)', width: 4 }, shade: { color: 'rgba(30,20,30,0.25)', width: 26 }, texture: 0.5, anchor: { x, y: y0 } }, () => {
      p.piece(body, L.pot, { seed: this.seed + 1, tear: 1.6 });
      p.piece(lip, L.potRim, { seed: this.seed + 2, tear: 1.4 });
      p.inside(() => {
        const c = p.context;
        if (this.kind === 'aloe') {
          // azulejo band: white tiles with a blue star
          for (let k = -1; k <= 1; k++) {
            const cx = x + k * 52, cy = y0 - h / 2 + 8;
            c.fillStyle = '#f4efe2';
            c.fillRect(cx - 22, cy - 22, 44, 44);
            c.fillStyle = L.potDark;
            star(c, cx, cy, 16, 6, 8);
          }
        } else if (this.kind === 'rita') {
          c.fillStyle = 'rgba(255,255,255,0.85)';
          for (let k = 0; k < 9; k++) {
            const px = x - 80 + (k % 5) * 40 + (k > 4 ? 20 : 0), py = y0 - 66 + (k > 4 ? 34 : 0);
            c.beginPath(); c.arc(px, py, 7, 0, Math.PI * 2); c.fill();
          }
        } else if (this.kind === 'pincho') {
          c.fillStyle = L.potDark;
          c.fillRect(x - 100, y0 - 52, 200, 9);
        } else {
          // the gift bow of the new one
          c.fillStyle = '#d9a93a';
          c.fillRect(x - 80, y0 - 58, 160, 13);
        }
      });
    });
    if (this.kind === 'vera') {
      const c = { x: x + 4, y: y0 - 51 };
      p.sheet({ shadow: 6, rim: { color: 'rgba(255,240,200,0.8)', width: 3 }, texture: 0.3 }, () => {
        p.blob([{ x: c.x, y: c.y }, { x: c.x - 34, y: c.y - 20 }, { x: c.x - 38, y: c.y + 10 }], '#e7b947', { seed: this.seed + 7, tear: 0.8 });
        p.blob([{ x: c.x, y: c.y }, { x: c.x + 34, y: c.y - 20 }, { x: c.x + 38, y: c.y + 10 }], '#e7b947', { seed: this.seed + 8, tear: 0.8 });
        p.piece(circlePoly(c, 9, 12), '#c9952c', { seed: this.seed + 9, tear: 0.5 });
      });
    }
  }

  drawSoil(p: Paper): void {
    const L = this.look, y = this.floor - this.potH + 6;
    p.piece(circlePoly({ x: this.x, y }, L.potTop / 2 - 4, 22, L.potTop / 2 - 4).map(q => ({ x: q.x, y: y + (q.y - y) * 0.22 })), '#4a3324', { seed: this.seed + 3, tear: 1, shadow: 0 });
  }

  /** The body: one sheet (plus a back sheet for the aloe's rear leaves). */
  drawBody(p: Paper, extra: { melt?: number } = {}): void {
    const L = this.look;
    const sheet = { shadow: 18, rim: { color: 'rgba(255,244,214,0.7)', width: 5 }, shade: { color: 'rgba(16,40,28,0.3)', width: 24 }, texture: 0.55, anchor: { x: this.x, y: this.base } };
    if (this.kind === 'pincho') {
      p.sheet(sheet, () => {
        const pts = [[-70, 8], [-74, -120], [-72, -260], [-62, -350], [-34, -392], [0, -402], [34, -392], [62, -350], [72, -260], [74, -120], [70, 8]].map(([a, b]) => this.at(a, b));
        p.blob(pts, L.body, { seed: this.seed + 10, tear: 1.6 });
        const a = this.armS.pos.x, w = Math.sin(this.t * 16) * 10 * a;
        p.tube([this.at(-60, -150), this.at(-118, -168), this.at(-126 - 10 * a, -220 - 50 * a + w), this.at(-122 - 14 * a, -262 - 60 * a + w)], 42, 32, L.body, { seed: this.seed + 11, tear: 1.2 });
        p.tube([this.at(60, -215), this.at(114, -230), this.at(122 + 10 * a, -280 - 50 * a - w), this.at(118 + 14 * a, -318 - 56 * a - w)], 40, 30, L.body, { seed: this.seed + 12, tear: 1.2 });
        p.inside(() => {
          const c = p.context;
          c.strokeStyle = L.dark; c.lineWidth = 5; c.lineCap = 'round';
          for (const rx of [-40, 0, 40]) {
            c.beginPath();
            for (let k = 0; k <= 12; k++) {
              const q = this.at(rx * (1 - (k / 12) ** 6 * 0.6), -10 - k * 31);
              if (k) c.lineTo(q.x, q.y); else c.moveTo(q.x, q.y);
            }
            c.stroke();
          }
        });
      });
      // spines: cream ticks on the silhouette and the ribs
      const c = p.context;
      c.strokeStyle = '#f6edc8'; c.lineWidth = 2.4; c.lineCap = 'round';
      for (let k = 0; k < 34; k++) {
        const side = k % 2 ? 1 : -1, yy = -30 - (k >> 1) * 22, wx = yy < -350 ? 40 : 72;
        const q = this.at(side * wx, yy), o = this.at(side * (wx + 16), yy - 6);
        c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(o.x, o.y); c.stroke();
      }
      for (let k = 0; k < 16; k++) {
        const rx = [-40, 0, 40][k % 3], q = this.at(rx, -40 - k * 22);
        c.beginPath(); c.moveTo(q.x - 6, q.y - 5); c.lineTo(q.x + 6, q.y + 5); c.moveTo(q.x + 6, q.y - 5); c.lineTo(q.x - 6, q.y + 5); c.stroke();
      }
    } else if (this.kind === 'rita') {
      p.sheet(sheet, () => {
        const pts: V[] = [];
        for (let k = 0; k <= 16; k++) {
          const a = Math.PI + (k / 16) * Math.PI, r = 1 + 0.04 * Math.sin(k * 2.7);
          pts.push(this.at(Math.cos(a) * 100 * r, -82 + Math.sin(a) * 92 * r));
        }
        pts.push(this.at(98, 8), this.at(-98, 8));
        p.blob(pts, L.body, { seed: this.seed + 10, tear: 1.6 });
        p.inside(() => {
          const c = p.context;
          c.strokeStyle = L.dark; c.lineWidth = 5;
          for (const f of [-0.62, -0.25, 0.25, 0.62]) {
            c.beginPath();
            for (let k = 0; k <= 10; k++) {
              const yy = -170 + k * 18, ww = Math.sqrt(Math.max(0, 1 - ((yy + 82) / 95) ** 2)) * 100;
              const q = this.at(f * ww, yy);
              if (k) c.lineTo(q.x, q.y); else c.moveTo(q.x, q.y);
            }
            c.stroke();
          }
        });
      });
      const c = p.context;
      c.fillStyle = '#fff6d6';
      for (let k = 0; k < 18; k++) {
        const a = Math.PI + 0.15 + (k / 17) * (Math.PI - 0.3), q = this.at(Math.cos(a) * 104, -82 + Math.sin(a) * 96);
        c.beginPath(); c.arc(q.x, q.y, 3.2, 0, Math.PI * 2); c.fill();
      }
    } else if (this.kind === 'aloe') {
      const leaves = (back: boolean) => {
        for (let k = 0; k < 9; k++) {
          if ((k % 2 === 0) !== back) continue;
          const a0 = -Math.PI + 0.35 + (k / 8) * (Math.PI - 0.7);
          const len = 150 + 70 * Math.sin((k / 8) * Math.PI) + hash(this.seed + k) * 25;
          const sway = noise1(this.t * 0.9 + k, this.seed) * 0.06 + this.armS.pos.x * (k < 4 ? -0.35 : k > 4 ? 0.35 : 0);
          const pts: V[] = [];
          for (let s = 0; s <= 8; s++) {
            const u = s / 8, a = a0 + sway * u + (a0 + Math.PI / 2) * 0.35 * u;
            pts.push(this.at(Math.cos(a) * len * u + (k - 4) * 6, -36 + Math.sin(a) * len * u));
          }
          p.ribbon(pts, u => 30 * (1 - u) ** 0.7 + 1.5, back ? L.dark : L.body, { seed: this.seed + 20 + k, tear: 1 });
        }
      };
      p.sheet({ ...sheet, rim: { color: 'rgba(255,244,214,0.45)', width: 4 } }, () => leaves(true));
      p.sheet(sheet, () => {
        leaves(false);
        p.blob(circlePoly(this.at(0, -62), 66, 18, 74), L.body, { seed: this.seed + 40, tear: 1.2 });
        p.inside(() => {
          const c = p.context;
          c.fillStyle = 'rgba(255,255,255,0.55)';
          for (let k = 0; k < 26; k++) {
            const q = this.at((hash(this.seed + k * 3) - 0.5) * 300, -40 - hash(this.seed + k * 7) * 160);
            c.fillRect(q.x, q.y, 6, 3);
          }
        });
      });
    } else {
      const melt = extra.melt ?? 0;
      p.sheet({ ...sheet, rim: { color: 'rgba(255,255,255,0.9)', width: 6 }, shade: { color: 'rgba(40,90,70,0.22)', width: 22 }, texture: 0.25 }, () => {
        const pts = [[-58, 8], [-60, -70], [-56, -130], [-40, -168], [0, -180], [40, -168], [56, -130], [60, -70], [58, 8]].map(([a, b]) => this.at(a, b));
        p.blob(pts, L.body, { seed: this.seed + 10, tear: 0.6 });
        p.tube([this.at(-52, -70), this.at(-82, -80), this.at(-86, -118)], 26, 20, L.body, { seed: this.seed + 11, tear: 0.5 });
        p.tube([this.at(52, -95), this.at(80, -104), this.at(84, -138)], 24, 18, L.body, { seed: this.seed + 12, tear: 0.5 });
        p.inside(() => {
          const c = p.context;
          // wax gloss
          c.fillStyle = 'rgba(255,255,255,0.55)';
          const g = [this.at(-38, -40), this.at(-40, -140), this.at(-28, -150), this.at(-26, -40)];
          c.beginPath(); g.forEach((q, k) => (k ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.fill();
          // melted drips from the top once it burns
          if (melt > 0) {
            c.fillStyle = '#e3f6ea';
            for (let k = 0; k < 4; k++) {
              const dx = -32 + k * 21, l = melt * (18 + hash(k + 3) * 40);
              const q = this.at(dx, -176 + Math.abs(dx) * 0.2);
              c.beginPath(); c.roundRect(q.x - 6, q.y - 4, 12, l, 6); c.fill();
            }
          }
        });
      });
    }
  }

  /** Face: eyes with iris, pupil, catchlight and lids; brows; a talking mouth. */
  drawFace(p: Paper, t: number, o: { glasses?: boolean; lashes?: boolean; closedStyle?: boolean } = {}): void {
    const c = p.context, f = FACE[this.kind];
    const blinkLid = blinkAt(t, this.seed);
    const open = clamp(this.openS.pos.x) * blinkLid;
    const lk = this.lookS.pos, pupil = clamp(this.pupilS.pos.x, 0.45, 1.3);
    const r = f.eye;
    for (const side of [-1, 1]) {
      const e = this.at(f.x + side * f.gap, f.y);
      if (open < 0.08 && o.closedStyle) {
        // sleeping: a soft arc with lashes
        c.strokeStyle = INK; c.lineWidth = 4; c.lineCap = 'round';
        c.beginPath(); c.arc(e.x, e.y - 4, r * 0.8, 0.25 * Math.PI, 0.75 * Math.PI); c.stroke();
        for (let k = 0; k < 3; k++) {
          const a = (0.35 + k * 0.15) * Math.PI;
          c.beginPath(); c.moveTo(e.x + Math.cos(a) * r * 0.8, e.y - 4 + Math.sin(a) * r * 0.8); c.lineTo(e.x + Math.cos(a) * r * 1.1, e.y - 4 + Math.sin(a) * r * 1.1); c.stroke();
        }
        continue;
      }
      c.save();
      c.beginPath(); c.ellipse(e.x, e.y, r * 0.86, r, 0, 0, Math.PI * 2);
      c.fillStyle = '#fbf7ee'; c.fill();
      c.clip();
      const ix = e.x + lk.x * r * 0.38, iy = e.y + lk.y * r * 0.3 + r * 0.08, ir = r * 0.6 * (0.8 + 0.2 * pupil);
      c.fillStyle = f.iris[0]; c.beginPath(); c.arc(ix, iy, ir, 0, Math.PI * 2); c.fill();
      c.fillStyle = f.iris[1]; c.beginPath(); c.arc(ix, iy + ir * 0.2, ir * 0.78, 0, Math.PI); c.fill();
      c.fillStyle = INK; c.beginPath(); c.arc(ix, iy, ir * 0.55 * pupil, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(ix - ir * 0.32, iy - ir * 0.36, ir * 0.24, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(ix + ir * 0.3, iy + ir * 0.25, ir * 0.1, 0, Math.PI * 2); c.fill();
      // upper lid comes down from the top
      const lidY = e.y - r + (1 - open) * 2 * r;
      c.fillStyle = this.look.body;
      c.fillRect(e.x - r * 1.2, e.y - r * 1.3, r * 2.4, lidY - (e.y - r * 1.3));
      c.restore();
      c.strokeStyle = INK; c.lineWidth = 3.5;
      c.beginPath(); c.ellipse(e.x, e.y, r * 0.86, r, 0, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(e.x - r * 0.9, Math.max(lidY, e.y - r)); c.quadraticCurveTo(e.x, Math.max(lidY, e.y - r) - 6, e.x + r * 0.9, Math.max(lidY, e.y - r)); c.stroke();
      if (o.lashes) {
        c.lineWidth = 4; c.lineCap = 'round';
        for (let k = 0; k < 3; k++) {
          const lx = e.x + side * (r * 0.4 + k * r * 0.22), ly = Math.max(lidY, e.y - r) + k * 4;
          c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx + side * 12, ly - 12 + k * 3); c.stroke();
        }
      }
      // brow
      const b = this.browS.pos.x, by = e.y - r - 14 - Math.max(0, -b) * 12;
      c.lineWidth = f.browW; c.lineCap = 'round'; c.strokeStyle = f.brow;
      c.beginPath();
      c.moveTo(e.x - side * r * 0.9, by + b * 6 * -1);
      c.lineTo(e.x + side * r * 0.9, by + b * 10 * 1 - Math.max(0, -b) * 6);
      c.stroke();
      if (o.glasses) {
        c.strokeStyle = '#c99b2e'; c.lineWidth = 5;
        c.beginPath(); c.arc(e.x, e.y, r * 1.28, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 4;
        c.beginPath(); c.arc(e.x, e.y, r * 1.05, -2.4, -1.7); c.stroke();
      }
    }
    if (o.glasses) {
      const a = this.at(f.x - f.gap + r * 1.28, f.y), b = this.at(f.x + f.gap - r * 1.28, f.y);
      c.strokeStyle = '#c99b2e'; c.lineWidth = 5;
      c.beginPath(); c.moveTo(a.x, a.y - 4); c.quadraticCurveTo((a.x + b.x) / 2, a.y - 14, b.x, b.y - 4); c.stroke();
    }
    // cheeks
    c.fillStyle = 'rgba(255,120,130,0.32)';
    for (const side of [-1, 1]) {
      const q = this.at(f.x + side * (f.gap + r * 0.9), f.y + r * 1.25);
      c.beginPath(); c.ellipse(q.x, q.y, r * 0.55, r * 0.32, 0, 0, Math.PI * 2); c.fill();
    }
    // mouth
    const m = this.mouthNow, mc = this.at(f.x, f.y + f.mouthY);
    if (m > 0.06) {
      const mw = f.mouthW * (0.75 + 0.35 * m), mh = 6 + m * f.mouthH;
      c.fillStyle = '#5a1726';
      c.beginPath(); c.ellipse(mc.x, mc.y + mh * 0.3, mw / 2, mh / 2 + 2, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#e5687a';
      c.beginPath(); c.ellipse(mc.x, mc.y + mh * 0.55, mw * 0.3, mh * 0.22, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = INK; c.lineWidth = 3.5;
      c.beginPath(); c.ellipse(mc.x, mc.y + mh * 0.3, mw / 2, mh / 2 + 2, 0, 0, Math.PI * 2); c.stroke();
    } else {
      c.strokeStyle = INK; c.lineWidth = 4; c.lineCap = 'round';
      const sm = f.smile * (this.browS.pos.x > 0.5 ? -0.6 : 1);
      c.beginPath(); c.moveTo(mc.x - f.mouthW * 0.4, mc.y); c.quadraticCurveTo(mc.x, mc.y + sm, mc.x + f.mouthW * 0.4, mc.y); c.stroke();
    }
  }
}

interface FaceSpec { x: number; y: number; gap: number; eye: number; iris: [string, string]; brow: string; browW: number; mouthY: number; mouthW: number; mouthH: number; smile: number }

const FACE: Record<Kind, FaceSpec> = {
  pincho: { x: 0, y: -305, gap: 28, eye: 21, iris: ['#3b2a1e', '#7a5636'], brow: '#1d3b25', browW: 8, mouthY: 52, mouthW: 46, mouthH: 34, smile: 10 },
  rita: { x: 0, y: -100, gap: 34, eye: 24, iris: ['#2c4f8a', '#5f8fd0'], brow: '#2f5a27', browW: 6, mouthY: 50, mouthW: 44, mouthH: 30, smile: 12 },
  aloe: { x: 0, y: -72, gap: 26, eye: 17, iris: ['#4a3b25', '#8a6e3e'], brow: '#e9e4d8', browW: 7, mouthY: 40, mouthW: 34, mouthH: 22, smile: 8 },
  vera: { x: 0, y: -92, gap: 24, eye: 18, iris: ['#6b3e7a', '#a36bb8'], brow: '#7aa58e', browW: 5, mouthY: 40, mouthW: 30, mouthH: 22, smile: 8 },
};

/** Blinks at hashed times: lid factor 0…1. */
function blinkAt(t: number, seed: number): number {
  const period = 3.1 + hash(seed) * 1.7, ph = (t + hash(seed + 1) * period) % period;
  return ph < 0.13 ? Math.abs(ph - 0.065) / 0.065 : 1;
}

function star(c: CanvasRenderingContext2D, x: number, y: number, R: number, r: number, n: number): void {
  c.beginPath();
  for (let k = 0; k < n * 2; k++) {
    const a = (k / (n * 2)) * Math.PI * 2 - Math.PI / 2, rr = k % 2 ? r : R;
    if (k) c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath(); c.fill();
}

/** Rita's plastic flower: six glossy petals, drawn at a point with an angle. */
export function drawFlower(p: Paper, at: V, angle: number, scale: number, seed: number): void {
  const pts = (k: number): V[] => {
    const a = angle + (k / 6) * Math.PI * 2;
    return smoothClosed([
      { x: at.x, y: at.y },
      { x: at.x + Math.cos(a - 0.35) * 34 * scale, y: at.y + Math.sin(a - 0.35) * 34 * scale },
      { x: at.x + Math.cos(a) * 46 * scale, y: at.y + Math.sin(a) * 46 * scale },
      { x: at.x + Math.cos(a + 0.35) * 34 * scale, y: at.y + Math.sin(a + 0.35) * 34 * scale },
    ], 4);
  };
  p.sheet({ shadow: 10, rim: { color: 'rgba(255,255,255,0.85)', width: 4 }, shade: { color: 'rgba(120,0,60,0.25)', width: 12 }, texture: 0.2 }, () => {
    for (let k = 0; k < 6; k++) p.piece(pts(k), k % 2 ? '#ff4f9a' : '#ff6fae', { seed: seed + k, tear: 0.4 });
    p.piece(circlePoly(at, 15 * scale, 14), '#ffd23f', { seed: seed + 9, tear: 0.4 });
    p.inside(() => {
      const c = p.context;
      c.fillStyle = 'rgba(255,255,255,0.6)';
      for (let k = 0; k < 6; k++) {
        const a = angle + (k / 6) * Math.PI * 2 - 0.1;
        c.beginPath(); c.ellipse(at.x + Math.cos(a) * 26 * scale, at.y + Math.sin(a) * 26 * scale, 7 * scale, 3 * scale, a, 0, Math.PI * 2); c.fill();
      }
    });
  });
}
