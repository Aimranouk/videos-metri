import { Paper, Spring, blink, circlePoly, clamp, hash, noise1, type V } from '../../src';

/** What a sock is cut from: size, colours and the knit pattern on it. */
export interface SockSpec {
  seed: number;
  /** Leg length (cuff to heel), px. */
  h: number;
  /** Tube width, px. */
  w: number;
  base: string;
  dark: string;
  cuff: string;
  heel: string;
  pattern: 'dots' | 'argyle' | 'nylon' | 'stripes';
  ink: string;
  ink2?: string;
  /** Eye radius, px. */
  eye: number;
  glasses?: boolean;
  blinks: number[];
}

/** Face and body intents, reset every step and set by the scene. */
export interface SockIntent {
  talk: number;
  brow: number;
  wide: number;
  happy: number;
  sad: number;
  wink: number;
  look: V | null;
}

const REST: SockIntent = { talk: 0, brow: 0, wide: 0, happy: 0, sad: 0, wink: 0, look: null };

/**
 * A sock with a face: one knitted tube bent at the heel. It floats on springs toward a target,
 * tilts with its speed, squashes on kicks and talks with its whole cuff.
 */
export class Sock {
  readonly pos: Spring;
  readonly tilt = new Spring({ x: 0, y: 0 }, 60, 7);
  readonly squash = new Spring({ x: 0, y: 0 }, 260, 9);
  readonly flip = new Spring({ x: 1, y: 0 }, 90, 14);
  readonly gaze = new Spring({ x: 0, y: 0 }, 140, 16);
  target: V;
  lean = 0;
  facing: 1 | -1 = 1;
  /** 0…1: how much the pink dye has run (dots smear, tint). */
  dye = 0;
  /** 0…1: a pink tint over the whole sock. */
  tint = 0;
  intent: SockIntent = { ...REST };
  visible = true;
  bob = 1;
  private t = 0;

  constructor(readonly name: string, readonly spec: SockSpec, at: V) {
    this.pos = new Spring({ ...at }, 22, 7);
    this.target = { ...at };
  }

  rest(): void { this.intent = { ...REST }; }

  kick(amount: number): void { this.squash.vel.x += amount; }

  place(at: V): void { this.pos.pos = { ...at }; this.pos.vel = { x: 0, y: 0 }; this.target = { ...at }; }

  update(dt: number, t: number): void {
    this.t = t;
    const s = this.spec.seed;
    const drift = { x: noise1(t * 0.35, s) * 14 * this.bob, y: noise1(t * 0.5, s + 7) * 12 * this.bob + Math.sin(t * 2.1 + s) * 6 * this.bob };
    this.pos.step({ x: this.target.x + drift.x, y: this.target.y + drift.y }, dt);
    const lean = this.lean + clamp(this.pos.vel.x / 900, -0.5, 0.5) + noise1(t * 0.6, s + 3) * 0.06 * this.bob
      + (this.intent.talk > 0 ? Math.sin(t * 9) * 0.04 : 0);
    this.tilt.step({ x: lean, y: 0 }, dt);
    this.squash.step({ x: this.intent.talk > 0 ? Math.max(0, Math.sin(t * 17)) * 0.05 : 0, y: 0 }, dt);
    this.flip.step({ x: this.facing, y: 0 }, dt);
    const l = this.intent.look;
    const head = this.head();
    const g = l ? { x: clamp((l.x - head.x) / 220, -1, 1), y: clamp((l.y - head.y) / 260, -1, 1) } : { x: 0.35 * this.facing, y: 0 };
    this.gaze.step(g, dt);
  }

  /** Local → world for the current pose. */
  private frame(): (p: V) => V {
    const { x, y } = this.pos.pos, a = this.tilt.pos.x, sq = this.squash.pos.x;
    const fx = this.flip.pos.x, sx = (1 + sq * 0.6) * (Math.abs(fx) < 0.08 ? 0.08 * Math.sign(fx || 1) : fx), sy = 1 - sq * 0.6;
    const c = Math.cos(a), sn = Math.sin(a);
    return p => {
      const px = p.x * sx, py = p.y * sy;
      return { x: x + px * c - py * sn, y: y + px * sn + py * c };
    };
  }

  /** World point of the face center (for cameras and looks). */
  head(): V {
    return this.frame()({ x: this.spec.w * 0.05, y: -this.spec.h * 0.7 });
  }

  /** World point of the heel (for contacts). */
  heel(): V { return this.frame()({ x: 0, y: 0 }); }

  private spine(): V[] {
    const { h } = this.spec;
    return [{ x: 0, y: -h }, { x: 0, y: -h * 0.55 }, { x: h * 0.02, y: -h * 0.16 }, { x: h * 0.16, y: h * 0.02 }, { x: h * 0.46, y: h * 0.04 }];
  }

  draw(paper: Paper, lens: number): void {
    if (!this.visible) return;
    const S = this.spec, f = this.frame(), w = S.w, h = S.h;
    const spine = this.spine().map(f);
    const width = (u: number) => w * (u < 0.1 ? 1.04 : 1 - u * 0.06);
    const L = (x: number, y: number) => f({ x, y });
    paper.sheet({ shadow: 10, rim: { color: 'rgba(255,255,255,0.75)', width: 4 * lens }, shade: { color: 'rgba(20,10,40,0.28)', width: 12 * lens }, anchor: this.pos.pos }, () => {
      paper.ribbon(spine, width, S.base, { seed: S.seed, tear: 1.4 });
      paper.inside(() => {
        this.pattern(paper, f);
        // heel and toe patches, cuff band with ribs
        paper.blob(circlePoly({ x: -w * 0.12, y: h * 0.02 }, w * 0.52, 14).map(f), S.heel, { seed: S.seed + 2, tear: 1 });
        paper.blob(circlePoly({ x: h * 0.46 + w * 0.32, y: h * 0.04 }, w * 0.62, 14).map(f), S.heel, { seed: S.seed + 3, tear: 1 });
        const top = -h - w * 0.6, band = h * 0.17;
        paper.piece([L(-w, top), L(w, top), L(w, -h + band), L(-w, -h + band)], S.cuff, { seed: S.seed + 4, tear: 1.2 });
        for (let i = -3; i <= 3; i++) paper.line([L(i * w * 0.14, -h - w * 0.4), L(i * w * 0.14, -h + band - 4)], 'rgba(0,0,0,0.13)', 3 * lens);
        if (S.pattern === 'stripes') {
          paper.piece([L(-w, -h + band + 10), L(w, -h + band + 10), L(w, -h + band + 26), L(-w, -h + band + 26)], S.ink, { seed: S.seed + 5, tear: 1 });
          paper.piece([L(-w, -h + band + 36), L(w, -h + band + 36), L(w, -h + band + 52), L(-w, -h + band + 52)], S.ink2 ?? S.ink, { seed: S.seed + 6, tear: 1 });
        }
        if (this.tint > 0) paper.layer(this.tint * 0.55, () => paper.ribbon(spine, width, '#ff6fa8', { seed: S.seed, tear: 1.4 }));
        // a soft lower plane: the foot is darker
        paper.layer(0.35, () => paper.blob(circlePoly({ x: h * 0.25, y: h * 0.06 }, w * 0.5, 12, h * 0.38).map(f), S.dark, { seed: S.seed + 8, tear: 2 }));
        this.face(paper, f, lens);
      });
    });
  }

  private pattern(paper: Paper, f: (p: V) => V): void {
    const S = this.spec, w = S.w, h = S.h;
    if (S.pattern === 'dots') {
      for (let iy = 0; iy < 9; iy++) for (let ix = -2; ix <= 6; ix++) {
        const x = ix * w * 0.42 + (iy % 2) * w * 0.21, y = -h * 0.92 + iy * h * 0.13;
        const r = w * 0.1 * (0.85 + hash(ix * 31 + iy * 7 + S.seed) * 0.3);
        const c = f({ x, y });
        if (this.dye > 0.02) {
          const run = this.dye * h * 0.32 * (0.6 + hash(ix * 13 + iy) * 0.8);
          paper.layer(0.55 * Math.min(1, this.dye * 1.6), () => paper.tube([c, { x: c.x + 2, y: c.y + run * 0.5 }, { x: c.x - 1, y: c.y + run }], r * 1.7, r * 0.7, '#ff4f86', { seed: S.seed + ix * 9 + iy, tear: 1 }));
        }
        paper.blob(circlePoly(c, r, 10), S.ink, { seed: S.seed + 100 + ix * 17 + iy, tear: 0.8 });
      }
    } else if (S.pattern === 'argyle') {
      for (let iy = 0; iy < 5; iy++) for (let ix = -1; ix <= 3; ix++) {
        const cx = ix * w * 0.62 + (iy % 2) * w * 0.31 - w * 0.15, cy = -h * 0.8 + iy * h * 0.2, rx = w * 0.3, ry = h * 0.1;
        const col = (ix + iy) % 2 ? S.ink : (S.ink2 ?? S.ink);
        paper.piece([{ x: cx, y: cy - ry }, { x: cx + rx, y: cy }, { x: cx, y: cy + ry }, { x: cx - rx, y: cy }].map(f), col, { seed: S.seed + 200 + ix * 7 + iy, tear: 0.8 });
      }
      for (let k = -4; k <= 6; k++) {
        paper.line([f({ x: k * w * 0.31 - w, y: -h }), f({ x: k * w * 0.31 + w * 0.8, y: 0 })], 'rgba(255,255,255,0.55)', 2.2);
        paper.line([f({ x: k * w * 0.31 + w * 0.8, y: -h }), f({ x: k * w * 0.31 - w, y: 0 })], 'rgba(255,255,255,0.55)', 2.2);
      }
    } else if (S.pattern === 'nylon') {
      paper.layer(0.5, () => paper.ribbon([f({ x: -w * 0.18, y: -h * 0.82 }), f({ x: -w * 0.2, y: -h * 0.3 }), f({ x: -w * 0.05, y: -h * 0.02 })], () => w * 0.14, 'rgba(255,255,255,0.8)', { seed: S.seed + 9, tear: 1 }));
      for (let i = 0; i < 7; i++) {
        const x = -w + i * w * 0.33;
        paper.blob(circlePoly(f({ x, y: -h - w * 0.02 + h * 0.17 }), w * 0.13, 8), S.ink, { seed: S.seed + 40 + i, tear: 0.6 });
      }
    }
  }

  private face(paper: Paper, f: (p: V) => V, lens: number): void {
    const S = this.spec, I = this.intent, w = S.w, h = S.h, t = this.t;
    const ex = w * 0.05, ey = -h * 0.72, sep = Math.max(S.eye * 1.18, w * 0.22);
    const open = blink(t, S.blinks);
    const g = this.gaze.pos;
    const rx = S.eye * (1 + I.wide * 0.25), ry = S.eye * (1.18 + I.wide * 0.45);
    for (const side of [-1, 1] as const) {
      const c = { x: ex + side * sep, y: ey };
      const wink = side === -1 ? I.wink : 0;
      const lid = clamp(Math.max(1 - open, I.sad * 0.4, wink, I.happy), 0, 1);
      const eyeCol = '#fffdf8';
      paper.blob(circlePoly(c, ry, 18, rx).map(f), eyeCol, { seed: S.seed + 300 + side, tear: 0.5 });
      if (lid < 0.92) {
        const ic = { x: c.x + g.x * rx * 0.38, y: c.y + g.y * ry * 0.3 + ry * 0.08 };
        const ir = Math.min(rx, ry) * 0.62;
        paper.blob(circlePoly(ic, ir, 14).map(f), '#2b1d3a', { seed: S.seed + 310 + side, tear: 0.4 });
        paper.blob(circlePoly({ x: ic.x, y: ic.y + ir * 0.25 }, ir * 0.62, 12).map(f), '#5a3f7a', { seed: S.seed + 320 + side, tear: 0.4 });
        paper.blob(circlePoly(ic, ir * 0.42, 10).map(f), '#0d0814', { seed: S.seed + 330 + side, tear: 0.3 });
        paper.blob(circlePoly({ x: ic.x - ir * 0.32, y: ic.y - ir * 0.34 }, ir * 0.24, 8).map(f), '#ffffff', { seed: S.seed + 340 + side, tear: 0.2 });
      }
      // upper lid comes down over the eye (sock-colored)
      if (lid > 0.02 && !(I.happy > 0.5)) {
        const top = c.y - ry * 1.2, bottom = c.y - ry + lid * ry * 2.1;
        paper.piece([{ x: c.x - rx * 1.3, y: top }, { x: c.x + rx * 1.3, y: top }, { x: c.x + rx * 1.3, y: bottom }, { x: c.x - rx * 1.3, y: bottom }].map(f), S.base, { seed: S.seed + 350 + side, tear: 0.4 });
        paper.line([{ x: c.x - rx * 1.05, y: bottom }, { x: c.x + rx * 1.05, y: bottom }].map(f), '#2b1d3a', 3.2 * lens);
      } else if (I.happy > 0.5) {
        paper.piece(circlePoly(c, ry * 1.25, 14, rx * 1.25).map(f), S.base, { seed: S.seed + 360 + side, tear: 0.3 });
        paper.line([-1, -0.5, 0, 0.5, 1].map(k => f({ x: c.x + k * rx * 0.9, y: c.y + ry * 0.2 - (1 - k * k) * ry * 0.7 })), '#2b1d3a', 5 * lens);
      }
      // brow
      const by = c.y - ry * (1.35 + I.wide * 0.35) - Math.max(0, I.brow) * 8;
      // knitted (angry, brow < 0) or worried (sad) brows tilt the inner end
      const slope = (I.brow < 0 ? -I.brow * 14 : 0) - I.sad * 12;
      const innerX = c.x - side * rx * 0.85, outerX = c.x + side * rx * 0.85;
      paper.line([f({ x: innerX, y: by + slope }), f({ x: c.x, y: by - 3 }), f({ x: outerX, y: by + 2 })], '#2b1d3a', 5.5 * lens);
      if (S.glasses) {
        const gpts = circlePoly(c, ry * 1.25, 20, rx * 1.35).map(f);
        paper.line([...gpts, gpts[0]], '#c8962c', 5 * lens);
      }
    }
    if (S.glasses) paper.line([f({ x: ex - sep + rx * 1.3, y: ey }), f({ x: ex + sep - rx * 1.3, y: ey })], '#c8962c', 4 * lens);
    // cheeks
    for (const side of [-1, 1]) paper.layer(0.35, () => paper.blob(circlePoly({ x: ex + side * sep * 1.35, y: ey + S.eye * 1.7 }, S.eye * 0.5, 10).map(f), '#ff7f9c', { seed: S.seed + 380 + side, tear: 0.5 }));
    // mouth
    const my = ey + S.eye * 2.25, mx = ex;
    const talk = I.talk > 0 ? 0.35 + 0.65 * Math.abs(Math.sin(t * 19 + Math.sin(t * 7) * 2)) * I.talk : 0;
    const shock = I.wide * 0.6;
    const open2 = Math.max(talk, shock);
    if (open2 > 0.05) {
      const mw = S.eye * (1.0 + I.happy * 0.3), mh = S.eye * (0.25 + open2 * 0.9);
      paper.blob(circlePoly({ x: mx, y: my + mh * 0.3 }, mh, 14, mw).map(f), '#5b1424', { seed: S.seed + 390, tear: 0.4 });
      paper.blob(circlePoly({ x: mx, y: my + mh * 0.95 }, mh * 0.42, 10, mw * 0.55).map(f), '#ff6f86', { seed: S.seed + 391, tear: 0.3 });
    } else {
      const curve = (I.happy * 1 - I.sad * 1 + 0.25) * S.eye * 0.5;
      paper.line([-1, -0.5, 0, 0.5, 1].map(k => f({ x: mx + k * S.eye * 0.8, y: my + (1 - k * k) * curve })), '#2b1d3a', 4.5 * lens);
    }
  }
}
