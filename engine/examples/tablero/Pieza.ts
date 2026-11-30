import { Leap, type Paper, Spring, type V, blink, clamp, circlePoly, noise1, smoothClosed } from '../../src';

export type Kind = 'peon' | 'torre' | 'caballo' | 'rey' | 'reina';

/** Wood for a side: base, lit top plane, shade, grain and rim. */
export interface Wood { base: string; light: string; dark: string; grain: string; rim: string; shade: string }

export const BOJ: Wood = {
  base: '#ecd3a2', light: '#f8e7c4', dark: '#c99a5e', grain: 'rgba(150, 96, 44, 0.22)',
  rim: 'rgba(255, 236, 190, 0.95)', shade: 'rgba(92, 46, 18, 0.34)',
};
export const EBANO: Wood = {
  base: '#3a2a24', light: '#5a443a', dark: '#1f1512', grain: 'rgba(0, 0, 0, 0.25)',
  rim: 'rgba(255, 190, 120, 0.55)', shade: 'rgba(0, 0, 0, 0.35)',
};

/** Turned profile: [height from the floor, half width]. */
type Profile = [number, number][];

const PROFILES: Record<Exclude<Kind, 'caballo'>, Profile> = {
  peon: [[0, 80], [12, 82], [26, 72], [34, 58], [44, 60], [52, 50], [110, 34], [128, 36], [140, 52], [150, 50], [160, 34]],
  torre: [[0, 94], [12, 96], [26, 86], [36, 70], [46, 72], [56, 62], [235, 60], [246, 74], [262, 80], [300, 80]],
  rey: [[0, 96], [12, 98], [26, 88], [36, 72], [46, 74], [58, 60], [196, 42], [210, 60], [222, 62], [234, 46]],
  reina: [[0, 94], [12, 96], [26, 86], [36, 70], [46, 72], [58, 56], [190, 38], [204, 56], [216, 58], [228, 42]],
};

/** Where the face sits (height) and the round "head" each kind has on top of the turned body. */
const HEAD: Record<Kind, { h: number; r: number; eye: number; spread: number }> = {
  peon: { h: 210, r: 66, eye: 1, spread: 25 },
  torre: { h: 190, r: 0, eye: 1.05, spread: 28 },
  rey: { h: 300, r: 74, eye: 1.05, spread: 27 },
  reina: { h: 292, r: 68, eye: 1, spread: 25 },
  caballo: { h: 0, r: 0, eye: 1.1, spread: 0 },
};

/** Height of the top of each piece (for grabbing and for the crown). */
export const TOP: Record<Kind, number> = { peon: 276, torre: 336, rey: 374, reina: 390, caballo: 352 };

export interface Intent {
  talk: number; lean: number; look: V; brow: number; happy: number; surprise: number; shake: number; sleep: number; sheepish: number;
}
const REST: Intent = { talk: 0, lean: 0, look: { x: 0, y: 0 }, brow: 0, happy: 0, surprise: 0, shake: 0, sleep: 0, sheepish: 0 };

/** A wooden chess piece that talks: one turned sheet with a face, hops on a planned arc, squashes and wobbles. */
export class Pieza {
  root: V;
  intent: Intent = { ...REST, look: { x: 0, y: 0 } };
  /** −1 faces left (the knight's profile). */
  facing = -1;
  /** Held by something else (the hand): the root is driven from outside, the body swings. */
  held = false;
  hidden = false;
  private leap: Leap | null = null;
  private flight = 0;
  private landed = false;
  private readonly squash = new Spring({ x: 0, y: 0 }, 260, 11);
  private readonly tilt = new Spring({ x: 0, y: 0 }, 120, 8);
  private readonly eyes = new Spring({ x: 0, y: 0 }, 90, 14);
  private readonly blinks: number[] = [];
  private t = 0;
  private lastRoot: V;

  constructor(readonly kind: Kind, at: V, readonly wood: Wood, readonly size = 1, readonly seed = 1) {
    this.root = { ...at };
    this.lastRoot = { ...at };
    for (let b = 1.3 + (seed % 7) * 0.31; b < 60; b += 2.6 + ((seed * 13 + b * 7) % 17) * 0.17) this.blinks.push(b);
  }

  rest(): void { Object.assign(this.intent, REST, { look: { x: 0, y: 0 } }); }

  get airborne(): boolean { return this.leap !== null; }

  hop(to: V, apex: number, gravity = 3000): void {
    this.leap = new Leap({ ...this.root }, to, apex, gravity);
    this.flight = 0;
    this.squash.vel.x -= 7;
  }

  /** A kick to the squash spring (a shout, a scare). */
  jolt(amount: number): void { this.squash.vel.x += amount; }
  push(angular: number): void { this.tilt.vel.x += angular; }

  consumeLanding(): boolean { const l = this.landed; this.landed = false; return l; }

  update(dt: number, t: number): void {
    this.t = t;
    const i = this.intent;
    this.eyes.step(i.look, dt);
    if (this.leap) {
      this.flight += dt;
      this.root = this.leap.at(this.flight);
      if (this.flight >= this.leap.duration) { this.root = { ...this.leap.to }; this.leap = null; this.squash.vel.x += 9; this.landed = true; }
    }
    const vx = (this.root.x - this.lastRoot.x) / dt;
    this.lastRoot = { ...this.root };
    // lean into the motion; held pieces swing like a pendulum under the pinch
    const target = this.held ? clamp(-vx * 0.0009, -0.5, 0.5) : i.lean + (this.leap ? clamp(vx * 0.0006, -0.3, 0.3) : 0);
    this.tilt.step({ x: target, y: 0 }, dt);
    const talkBob = i.talk * Math.max(0, noise1(t * 9, this.seed)) * 0.06;
    this.squash.step({ x: (this.leap ? -0.12 : 0) + talkBob - i.surprise * 0.08, y: 0 }, dt);
  }

  /** World point of local (x right, h up) on the piece, with squash and tilt. */
  at(x: number, h: number): V {
    const k = this.size, sq = clamp(this.squash.pos.x, -0.35, 0.4);
    const sx = (1 + sq * 0.55) * k, sy = (1 - sq) * k;
    const shake = this.intent.shake * 7 * k;
    const a = this.tilt.pos.x + noise1(this.t * 31, this.seed) * this.intent.shake * 0.05;
    const px = x * sx, py = -h * sy;
    // a held piece hangs from its top; a standing one pivots on its foot
    const pivot = this.held ? -TOP[this.kind] * sy : 0;
    const c = Math.cos(a), s = Math.sin(a), dy = py - pivot;
    return { x: this.root.x + px * c - dy * s + noise1(this.t * 40, this.seed + 3) * shake, y: this.root.y + pivot + px * s + dy * c };
  }

  /** The head point used by cameras and the hand. */
  get head(): V { return this.at(0, HEAD[this.kind].h || 200); }
  get top(): V { return this.at(0, TOP[this.kind]); }

  drawShadow(paper: Paper, floorY: number): void {
    if (this.hidden) return;
    const k = this.size, lift = clamp((floorY - this.root.y) / 400, 0, 1);
    const ctx = paper.context;
    ctx.save();
    ctx.fillStyle = `rgba(30, 12, 6, ${0.42 * (1 - lift * 0.8)})`;
    ctx.beginPath();
    ctx.ellipse(this.root.x + 14 * k, floorY + 6 * k, 108 * k * (1 - lift * 0.4), 22 * k * (1 - lift * 0.4), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  draw(paper: Paper, lens: number): void {
    if (this.hidden) return;
    const w = this.wood, k = this.size;
    paper.sheet({ shadow: 10 * k, rim: { color: w.rim, width: 3.2 * lens * k }, shade: { color: w.shade, width: 16 * lens * k }, anchor: this.root, texture: 0.5 }, () => {
      this.silhouette(paper);
      paper.inside(() => {
        this.woodwork(paper, lens);
        this.face(paper, lens);
        this.costume(paper, lens);
      });
    });
    this.extras(paper, lens);
  }

  private silhouette(paper: Paper): void {
    const w = this.wood;
    if (this.kind === 'caballo') {
      const base = PROFILES.torre.slice(0, 6);
      paper.piece(this.turned(base, 70), w.base, { seed: this.seed * 10, tear: 1.2 });
      paper.blob(HORSE.map(([x, h]) => this.at(x * this.facing * -1, h)), w.base, { seed: this.seed * 10 + 1, tear: 1.4 });
      return;
    }
    const prof = PROFILES[this.kind];
    paper.piece(this.turned(prof, prof[prof.length - 1][0] + 30), w.base, { seed: this.seed * 10, tear: 1.2 });
    const hd = HEAD[this.kind];
    if (hd.r) paper.piece(circlePoly(this.at(0, hd.h), hd.r * this.size * (1 + clamp(this.squash.pos.x, -0.35, 0.4) * 0.3), 40), w.base, { seed: this.seed * 10 + 2, tear: 1.2 });
    if (this.kind === 'torre') paper.piece(BATTLEMENT.map(([x, h]) => this.at(x, h)), w.base, { seed: this.seed * 10 + 3, tear: 1 });
    if (this.kind === 'reina') {
      for (let j = -2; j <= 2; j++) {
        const a = j * 0.42, r = 64;
        paper.piece(circlePoly(this.at(Math.sin(a) * r, hd.h + Math.cos(a) * r + 12), 13 * this.size, 14), w.base, { seed: this.seed * 10 + 5 + j, tear: 0.6 });
      }
    }
  }

  /** Polygon of a turned body from its profile, closed with a flat top at `top`. */
  private turned(prof: Profile, top: number): V[] {
    const right = prof.map(([h, r]) => this.at(r, h));
    const last = prof[prof.length - 1];
    right.push(this.at(last[1] * 0.9, top));
    const left = right.map((_, j) => right.length - 1 - j).map(j => {
      const [h, r] = j < prof.length ? prof[j] : [top, last[1] * 0.9];
      return this.at(-r, h);
    });
    return [...right, ...left];
  }

  private woodwork(paper: Paper, lens: number): void {
    const w = this.wood, k = this.size;
    // lit top plane of the turned rings and darker lower bands
    paper.piece([this.at(-200, -10), this.at(200, -10), this.at(200, 30), this.at(-200, 30)], w.dark, { seed: this.seed * 10 + 20, tear: 2 });
    paper.layer(0.55, () => paper.piece([this.at(-200, 36), this.at(200, 36), this.at(200, 52), this.at(-200, 52)], w.light, { seed: this.seed * 10 + 21, tear: 1.2 }));
    // grain: long thin curves that follow the turning
    for (let g = 0; g < 7; g++) {
      const x0 = (g - 3) * 22 + noise1(g, this.seed) * 8;
      const pts: V[] = [];
      for (let h = 60; h < TOP[this.kind] - 10; h += 30) pts.push(this.at(x0 + Math.sin(h * 0.03 + g) * 6, h));
      paper.line(pts, w.grain, 2.2 * lens * k);
    }
    // ring grooves
    const rings = this.kind === 'caballo' ? [36, 56] : this.kind === 'peon' ? [34, 140] : this.kind === 'torre' ? [36, 246] : [36, 210];
    for (const h of rings) paper.line([this.at(-120, h), this.at(0, h - 3), this.at(120, h)], 'rgba(80, 40, 15, 0.35)', 3 * lens * k);
  }

  private face(paper: Paper, lens: number): void {
    if (this.kind === 'caballo') { this.horseFace(paper, lens); return; }
    const i = this.intent, hd = HEAD[this.kind], k = this.size;
    const fy = hd.h + 8, sp = hd.spread;
    const look = { x: this.eyes.pos.x, y: this.eyes.pos.y };
    // cheeks
    paper.layer(0.35, () => {
      for (const sx of [-1, 1]) paper.piece(circlePoly(this.at(sx * (sp + 22), fy - 36), 15 * k, 16, 10 * k), '#e9826c', { seed: this.seed * 10 + 30 + sx, tear: 0.4 });
    });
    for (const sx of [-1, 1]) this.eye(paper, this.at(sx * sp, fy), sx, look, lens);
    // brows
    const browY = fy + 30 + i.surprise * 8 + i.brow * 6;
    for (const sx of [-1, 1]) {
      const inner = this.at(sx * (sp - 14), browY - (i.brow < 0 ? i.brow * 10 : 0) + (i.sheepish ? 8 : 0));
      const outer = this.at(sx * (sp + 14), browY + (i.brow < 0 ? 4 : 0) - (i.sheepish ? 2 : 0));
      paper.line([inner, outer], this.wood === EBANO ? '#120b09' : '#5b3518', 5.5 * lens * k);
    }
    this.mouth(paper, this.at(0, fy - 40), lens);
  }

  private eye(paper: Paper, c: V, side: number, look: V, lens: number): void {
    const i = this.intent, k = this.size * HEAD[this.kind].eye;
    const closed = Math.max(1 - blink(this.t, this.blinks, 0.1), i.sleep);
    const rx = 15 * k, ry = (19 + i.surprise * 6) * k;
    const ctx = paper.context;
    if (i.happy > 0.5 || closed > 0.85) {
      // closed: an arc (happy up, asleep down)
      const up = i.happy > 0.5 ? -1 : 1;
      paper.line([{ x: c.x - rx, y: c.y }, { x: c.x, y: c.y + up * 8 * k }, { x: c.x + rx, y: c.y }], '#2a160c', 4.5 * lens * k);
      return;
    }
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#fffaf0';
    ctx.fill();
    ctx.clip();
    const ix = c.x + look.x * 6 * k + (i.sheepish ? side * 0 - 6 * k : 0), iy = c.y + look.y * 5 * k + (i.sheepish ? 4 * k : 0);
    ctx.fillStyle = '#3b2412';
    ctx.beginPath(); ctx.arc(ix, iy + 2 * k, 10 * k, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a4a22';
    ctx.beginPath(); ctx.arc(ix, iy + 5 * k, 7 * k, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#0c0604';
    ctx.beginPath(); ctx.arc(ix, iy + 2 * k, 5 * k, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(ix + 3.5 * k, iy - 2.5 * k, 3 * k, 0, Math.PI * 2); ctx.fill();
    // lid: blink, sleepy or sheepish
    const lid = Math.max(closed, i.sheepish * 0.45, this.kind === 'torre' ? 0.18 : 0);
    if (lid > 0.02) {
      ctx.fillStyle = this.wood.dark;
      ctx.fillRect(c.x - rx - 2, c.y - ry - 2, rx * 2 + 4, (ry * 2 + 4) * lid);
    }
    ctx.restore();
    { const ly = c.y - ry + ry * 2 * lid; paper.line([{ x: c.x - rx * 1.05, y: ly + ry * 0.25 }, { x: c.x, y: ly - 1 }, { x: c.x + rx * 1.05, y: ly + ry * 0.25 }], '#2a160c', 3.2 * lens * this.size); }
    if (this.kind === 'reina') {
      for (let l = 0; l < 3; l++) {
        const a = -2.2 + side * 0.0 + l * 0.35 * side + (side < 0 ? -0.2 : 0);
        const p = { x: c.x + side * (rx * 0.6 + l * 3), y: c.y - ry * 0.75 + ry * 2 * lid };
        paper.line([p, { x: p.x + side * 9 * this.size + Math.cos(a) * 0, y: p.y - 9 * this.size }], '#2a160c', 2.6 * lens * this.size);
      }
    }
  }

  private mouth(paper: Paper, c: V, lens: number): void {
    const i = this.intent, k = this.size;
    const open = i.talk * (0.35 + 0.65 * Math.abs(noise1(this.t * 11, this.seed + 9))) + i.surprise * 0.6;
    const ctx = paper.context;
    const lips = this.kind === 'reina' ? '#b8323e' : '#5a2a14';
    if (open > 0.08) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + 4 * k, (13 + open * 6) * k, (3 + open * 15) * k, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#4a1414';
      ctx.fill();
      ctx.clip();
      ctx.fillStyle = '#d4545a';
      ctx.beginPath(); ctx.ellipse(c.x, c.y + (8 + open * 12) * k, 10 * k, 6 * k, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      if (this.kind === 'reina') paper.line([{ x: c.x - 15 * k, y: c.y + 2 * k }, { x: c.x, y: c.y - (2 + open * 12) * k }, { x: c.x + 15 * k, y: c.y + 2 * k }], lips, 4 * lens * k);
    } else {
      const smile = i.happy * 8 + (i.brow < 0 ? -5 : 2) - i.sheepish * 4;
      paper.line([{ x: c.x - 14 * k, y: c.y }, { x: c.x, y: c.y + smile * k }, { x: c.x + 14 * k, y: c.y }], lips, (this.kind === 'reina' ? 6 : 4) * lens * k);
    }
    if (this.kind === 'rey') {
      // moustache
      for (const sx of [-1, 1]) {
        const pts = [this.at(sx * 2, HEAD.rey.h - 20), this.at(sx * 22, HEAD.rey.h - 16), this.at(sx * 42, HEAD.rey.h - 26), this.at(sx * 50, HEAD.rey.h - 14)];
        paper.ribbon(pts, u => (1 - u) * 13 * k + 2, '#6b4426', { seed: this.seed * 10 + 40 + sx, tear: 0.5 });
      }
    }
  }

  private horseFace(paper: Paper, lens: number): void {
    const i = this.intent, k = this.size, f = -this.facing;
    // mane: walnut scallops down the back of the neck
    const mane: V[] = [];
    for (let j = 0; j <= 7; j++) mane.push(this.at(f * (64 - j * 1.5 + Math.sin(j * 1.7) * 2), 120 + j * 28));
    paper.ribbon(mane, u => (16 + Math.sin(u * 20) * 5) * k, '#8a5a30', { seed: this.seed * 10 + 50, tear: 2 });
    // nostril, mouth line
    paper.piece(circlePoly(this.at(f * -88, 222), 6 * k, 10, 4 * k), '#5a3418', { seed: this.seed * 10 + 51, tear: 0.3 });
    const open = i.talk * (0.3 + 0.7 * Math.abs(noise1(this.t * 10, this.seed)));
    paper.line([this.at(f * -100, 198 - open * 10), this.at(f * -76, 194), this.at(f * -60, 204)], '#4a1c10', 4 * lens * k);
    if (open > 0.1) paper.piece([this.at(f * -100, 198), this.at(f * -70, 194), this.at(f * -96, 188 - open * 14)], '#4a1414', { seed: this.seed * 10 + 52, tear: 0.4 });
    // eye
    const c = this.at(f * -26, 282);
    const ctx = paper.context, closed = 1 - blink(this.t, this.blinks, 0.1);
    if (closed > 0.85 || i.happy > 0.5) { paper.line([{ x: c.x - 14, y: c.y }, { x: c.x, y: c.y + 6 }, { x: c.x + 14, y: c.y }], '#2a160c', 4.5 * lens); return; }
    ctx.save();
    ctx.beginPath(); ctx.ellipse(c.x, c.y, 16 * k, (19 + i.surprise * 6) * k, 0, 0, Math.PI * 2); ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.clip();
    const ix = c.x + (this.eyes.pos.x * 5 - f * 3) * k, iy = c.y + this.eyes.pos.y * 4 * k;
    ctx.fillStyle = '#3b2412'; ctx.beginPath(); ctx.arc(ix, iy + 2, 10 * k, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0c0604'; ctx.beginPath(); ctx.arc(ix, iy + 2, 5 * k, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ix + 3.5, iy - 2.5, 3 * k, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    paper.line([this.at(f * -10, 312 + i.brow * 6 + i.surprise * 8), this.at(f * -40, 306 + i.surprise * 8)], '#5b3518', 5.5 * lens * k);
  }

  private costume(paper: Paper, lens: number): void {
    const k = this.size;
    if (this.kind === 'torre') {
      // round reading glasses
      for (const sx of [-1, 1]) {
        const c = this.at(sx * 28, HEAD.torre.h + 8);
        const ctx = paper.context;
        ctx.save(); ctx.strokeStyle = '#b8892c'; ctx.lineWidth = 4 * lens * k;
        ctx.beginPath(); ctx.ellipse(c.x, c.y, 22 * k, 24 * k, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 0.15; ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.restore();
      }
      paper.line([this.at(-8, HEAD.torre.h + 12), this.at(0, HEAD.torre.h + 16), this.at(8, HEAD.torre.h + 12)], '#b8892c', 4 * lens * k);
      // knitted shawl
      const sh: V[] = [this.at(-90, 150), this.at(-40, 128), this.at(0, 122), this.at(40, 128), this.at(90, 150), this.at(90, 112), this.at(0, 96), this.at(-90, 112)];
      paper.piece(smoothClosed(sh, 4), '#8e2a36', { seed: this.seed * 10 + 60, tear: 2.4 });
      for (let j = -3; j <= 3; j++) paper.line([this.at(j * 24, 104 + Math.abs(j) * 3), this.at(j * 24 + 6, 122 + Math.abs(j) * 4)], 'rgba(255,220,200,0.35)', 2.4 * lens * k);
    }
    if (this.kind === 'peon' && this.wood === BOJ) {
      // a red bow on the head
      const c = this.at(30, HEAD.peon.h + 56);
      for (const sx of [-1, 1]) paper.piece([c, this.at(30 + sx * 34, HEAD.peon.h + 74), this.at(30 + sx * 30, HEAD.peon.h + 40)], '#c8323f', { seed: this.seed * 10 + 70 + sx, tear: 0.8 });
      paper.piece(circlePoly(c, 9 * k, 12), '#a1222f', { seed: this.seed * 10 + 73, tear: 0.4 });
    }
    if (this.kind === 'reina') {
      // gold band on the coronet
      paper.piece([this.at(-70, HEAD.reina.h + 44), this.at(70, HEAD.reina.h + 44), this.at(66, HEAD.reina.h + 56), this.at(-66, HEAD.reina.h + 56)], '#d8a93c', { seed: this.seed * 10 + 80, tear: 0.6 });
    }
  }

  /** Things that hang or sit on the piece in their own sheets (the queen's medal). */
  private extras(paper: Paper, lens: number): void {
    if (this.kind !== 'reina') return;
    const k = this.size, a = this.tilt.pos.x * -1.6 + noise1(this.t * 2, 4) * 0.05;
    const top = this.at(0, 214), l = 70 * k;
    const tile = { x: top.x + Math.sin(a) * l, y: top.y + Math.cos(a) * l };
    paper.line([this.at(-34, 220), tile, this.at(34, 220)], '#d8a93c', 3.5 * lens * k);
    const c = Math.cos(a), s = Math.sin(a), hw = 20 * k, hh = 34 * k;
    const R = (x: number, y: number): V => ({ x: tile.x + x * c + y * s, y: tile.y - x * s + y * c });
    paper.sheet({ shadow: 5, rim: { color: 'rgba(255,255,240,0.9)', width: 2 * lens } }, () => {
      paper.piece([R(-hw, 0), R(hw, 0), R(hw, hh * 2), R(-hw, hh * 2)], '#f6f0e2', { seed: 901, tear: 0.6 });
      paper.inside(() => {
        paper.line([R(-hw + 4, hh), R(hw - 4, hh)], '#222', 2.5 * lens);
        const ctx = paper.context;
        ctx.fillStyle = '#1a1a1a';
        for (const [x, y] of [[-9, 10], [9, 10], [0, 17], [-9, 24], [9, 24], [-9, 44], [9, 44], [0, 51], [-9, 58], [9, 58]] as const) {
          const p = R(x * k, y * k);
          ctx.beginPath(); ctx.arc(p.x, p.y, 3.6 * k, 0, Math.PI * 2); ctx.fill();
        }
      });
    });
  }
}

/** The knight's head, in profile facing left (x negative is forward), heights from the floor. */
const HORSE: [number, number][] = [
  [62, 50], [74, 120], [70, 200], [56, 270], [44, 320], [34, 352], [22, 330], [4, 336], [-14, 322],
  [-44, 296], [-78, 252], [-106, 214], [-104, 192], [-78, 188], [-50, 196], [-30, 176], [-34, 130], [-56, 90], [-66, 50],
];

/** Rook crown with three merlons (local x, height). */
const BATTLEMENT: [number, number][] = [
  [-80, 296], [80, 296], [80, 336], [50, 336], [50, 318], [16, 318], [16, 336], [-16, 336], [-16, 318], [-50, 318], [-50, 336], [-80, 336],
];
