import { Leap, type Paper, Spring, type V, blink, circlePoly, ik, lerpV } from '../../src';

export interface CatIntent {
  face: number;
  /** Paw target in the cat's local space, and how far toward it (0 rest … 1 there). */
  reach: number; pawTo: V;
  mouth: number;   // 0 closed … 1 wide (burp)
  lid: number;     // 0 open … 1 smug half-closed
  cam: number;     // 0 looks where it faces … 1 looks at the viewer
  tilt: number;    // head tilt (rad)
  holding: boolean;
}

const C = { fur: '#e8893a', dark: '#c4632a', stripe: '#b9561f', cream: '#fbe2bf', rim: '#ffe2a6', nose: '#e07a86', eye: '#9ccc3c' };

/** A ginger cat that sits: one paper sheet, an IK paw, a lazy tail. */
export class Cat {
  root: V;
  intent: CatIntent = { face: 1, reach: 0, pawTo: { x: 30, y: 0 }, mouth: 0, lid: 0, cam: 0, tilt: 0, holding: false };
  readonly facing: Spring;
  readonly reach = new Spring({ x: 0, y: 0 }, 90, 13);
  readonly mouth = new Spring({ x: 0, y: 0 }, 160, 16);
  readonly lid = new Spring({ x: 0, y: 0 }, 60, 12);
  readonly cam = new Spring({ x: 0, y: 0 }, 50, 11);
  readonly tilt = new Spring({ x: 0, y: 0 }, 70, 10);
  readonly squash = new Spring({ x: 0, y: 0 }, 200, 10);
  lens = 1;
  outside = false;
  private leap: Leap | null = null;
  private flight = 0;
  private landed = false;
  private age = 0;

  constructor(root: V, readonly s: number, readonly blinks: number[]) {
    this.root = { ...root };
    this.facing = new Spring({ x: 1, y: 0 }, 150, 20);
  }

  hop(to: V): void { this.leap = new Leap({ ...this.root }, to, 40, 2600); this.flight = 0; this.squash.vel.x -= 4; }
  consumeLanding(): boolean { const l = this.landed; this.landed = false; return l; }
  get airborne(): number { return this.leap ? this.leap.progress(this.flight) : -1; }

  update(dt: number): void {
    this.age += dt;
    const i = this.intent;
    this.facing.step({ x: i.face, y: 0 }, dt);
    this.reach.step({ x: i.reach, y: 0 }, dt);
    this.mouth.step({ x: i.mouth, y: 0 }, dt);
    this.lid.step({ x: i.lid, y: 0 }, dt);
    this.cam.step({ x: i.cam, y: 0 }, dt);
    this.tilt.step({ x: i.tilt, y: 0 }, dt);
    this.squash.step({ x: 0, y: 0 }, dt);
    if (this.leap) {
      this.flight += dt;
      this.root = this.leap.at(this.flight);
      if (this.flight > this.leap.duration * 0.5) this.outside = true;
      if (this.flight >= this.leap.duration) { this.root = { ...this.leap.to }; this.leap = null; this.squash.vel.x += 6; this.landed = true; }
    }
  }

  M = (l: V): V => {
    const fx = this.facing.pos.x, sq = this.squash.pos.x;
    return { x: this.root.x + l.x * fx * this.s * (1 + sq * 0.3), y: this.root.y + l.y * this.s * (1 - sq * 0.4) };
  };

  toLocal(w: V): V { return { x: (w.x - this.root.x) / (this.s * this.facing.pos.x), y: (w.y - this.root.y) / this.s }; }

  private headC(): V {
    const m = this.mouth.pos.x;
    return { x: 16 - m * 4, y: -120 - m * 6 };
  }

  /** The paw tip, world space. */
  get paw(): V { return this.M(this.pawLocal()); }
  get mouthPoint(): V { const h = this.headC(); return this.M({ x: h.x + 20 * (1 - this.cam.pos.x) + 2, y: h.y + 16 }); }

  private pawLocal(): V { return lerpV({ x: 26, y: -2 }, this.intent.pawTo, this.reach.pos.x); }

  draw(paper: Paper, t: number): void {
    const M = this.M, k = this.lens, H = this.headC(), anchor = this.root;
    const wag = Math.sin(this.age * 1.7) * 0.5 + Math.sin(this.age * 0.6) * 0.5;
    const shoulder = { x: 14, y: -70 }, paw = this.pawLocal();
    const elbow = ik(shoulder, paw, 38, 38, 1);
    // far front leg
    paper.sheet({ shadow: 4, rim: { color: C.rim, width: 1.5 * k }, anchor }, () => {
      paper.tube([{ x: 2, y: -60 }, { x: 4, y: -30 }, { x: 6, y: -2 }].map(M), 13 * this.s, 10 * this.s, C.dark, { seed: 301, tear: 0.8 });
    });
    paper.sheet({ shadow: 10, rim: { color: C.rim, width: 3.5 * k }, shade: { color: 'rgba(60,15,20,0.38)', width: 10 * k }, anchor }, () => {
      // tail curling along the floor and up
      paper.ribbon([{ x: -38, y: -10 }, { x: -64, y: -6 }, { x: -82, y: -22 + wag * 6 }, { x: -80 + wag * 10, y: -52 }, { x: -70 + wag * 16, y: -70 }].map(M), u => (13 - u * 5) * this.s, C.fur, { seed: 302, tear: 1 });
      // haunch and body
      paper.blob([{ x: -44, y: -2 }, { x: -50, y: -40 }, { x: -30, y: -78 }, { x: 0, y: -96 }, { x: 26, y: -84 }, { x: 32, y: -46 }, { x: 34, y: -2 }].map(M), C.fur, { seed: 303, tear: 1.4 });
      paper.blob([{ x: -40, y: 0 }, { x: -46, y: -30 }, { x: -20, y: -44 }, { x: 4, y: -24 }, { x: 0, y: 0 }].map(M), C.fur, { seed: 304, tear: 1 });
      // head: skull, cheeks, ears
      paper.blob([{ x: H.x - 30, y: H.y + 4 }, { x: H.x - 26, y: H.y - 22 }, { x: H.x, y: H.y - 30 }, { x: H.x + 26, y: H.y - 22 }, { x: H.x + 34, y: H.y + 6 }, { x: H.x + 18, y: H.y + 26 }, { x: H.x - 16, y: H.y + 26 }].map(M), C.fur, { seed: 305, tear: 1 });
      paper.piece([{ x: H.x - 26, y: H.y - 14 }, { x: H.x - 22, y: H.y - 50 }, { x: H.x - 4, y: H.y - 26 }].map(M), C.fur, { seed: 306, tear: 0.6 });
      paper.piece([{ x: H.x + 8, y: H.y - 28 }, { x: H.x + 26, y: H.y - 50 }, { x: H.x + 30, y: H.y - 12 }].map(M), C.fur, { seed: 307, tear: 0.6 });
      // near front leg (IK paw)
      paper.tube([shoulder, elbow, paw].map(M), 15 * this.s, 11 * this.s, C.fur, { seed: 308, tear: 0.8 });
      paper.piece(circlePoly(paw, 9, 12, 11).map(M), C.fur, { seed: 309, tear: 0.4 });
      paper.inside(() => {
        // stripes
        for (const [n, x0, y0, x1, y1] of [[0, -36, -70, -20, -58], [1, -46, -48, -28, -40], [2, -48, -26, -30, -22], [3, 22, -80, 12, -70]] as const) {
          paper.ribbon([{ x: x0, y: y0 }, { x: (x0 + x1) / 2, y: (y0 + y1) / 2 - 3 }, { x: x1, y: y1 }].map(M), u => 6 * Math.sin(Math.PI * u) * this.s + 0.5, C.stripe, { seed: 320 + n, tear: 0.6, shadow: 0 });
        }
        for (const n of [0, 1, 2]) {
          const x = H.x - 8 + n * 8;
          paper.ribbon([{ x, y: H.y - 28 }, { x: x + 1, y: H.y - 20 }, { x, y: H.y - 13 }].map(M), u => 3.5 * Math.sin(Math.PI * u) * this.s + 0.4, C.stripe, { seed: 330 + n, tear: 0.3, shadow: 0 });
        }
        // inner ears
        paper.piece([{ x: H.x - 22, y: H.y - 18 }, { x: H.x - 20, y: H.y - 42 }, { x: H.x - 9, y: H.y - 25 }].map(M), '#f2a7a0', { seed: 335, tear: 0.3, shadow: 0 });
        paper.piece([{ x: H.x + 12, y: H.y - 26 }, { x: H.x + 24, y: H.y - 42 }, { x: H.x + 26, y: H.y - 16 }].map(M), '#f2a7a0', { seed: 336, tear: 0.3, shadow: 0 });
        // chest and muzzle
        paper.blob([{ x: 6, y: -90 }, { x: 30, y: -76 }, { x: 28, y: -44 }, { x: 14, y: -54 }].map(M), C.cream, { seed: 337, tear: 1, shadow: 0 });
        this.drawFace(paper, H, t);
      });
    });
  }

  private drawFace(paper: Paper, H: V, t: number): void {
    const M = this.M, cam = this.cam.pos.x, lid = Math.max(this.lid.pos.x, 1 - blink(t, this.blinks, 0.12));
    const fx = 12 * (1 - cam); // features slide to the front in profile, centered when looking at us
    const mouthOpen = this.mouth.pos.x;
    paper.blob([{ x: H.x - 6 + fx, y: H.y + 6 }, { x: H.x + 8 + fx, y: H.y + 2 }, { x: H.x + 24 + fx, y: H.y + 8 }, { x: H.x + 20 + fx, y: H.y + 22 }, { x: H.x - 2 + fx, y: H.y + 22 }].map(M), C.cream, { seed: 340, tear: 0.6, shadow: 0 });
    for (const [n, ex] of [[0, H.x - 6 + fx * 0.6], [1, H.x + 18 + fx]] as const) {
      const c = { x: ex, y: H.y - 4 };
      paper.piece(circlePoly(c, 7.5, 16, 6.5).map(M), '#fff6d8', { seed: 350 + n, tear: 0.2, shadow: 0 });
      paper.piece(circlePoly(c, 6.5, 16, 5.6).map(M), C.eye, { seed: 352 + n, tear: 0.2, shadow: 0 });
      const px = c.x + (1 - cam) * 1.6;
      paper.piece(circlePoly({ x: px, y: c.y }, 5, 10, 1.6).map(M), '#141008', { seed: 354 + n, tear: 0.1, shadow: 0 });
      paper.piece(circlePoly({ x: px - 1.6, y: c.y - 2.4 }, 1.3, 8).map(M), '#ffffff', { seed: 356 + n, tear: 0, shadow: 0 });
      if (lid > 0.02) {
        const top = c.y - 8, bottom = c.y - 8 + 15 * lid;
        paper.piece([{ x: c.x - 9, y: top - 2 }, { x: c.x + 9, y: top - 2 }, { x: c.x + 9, y: bottom }, { x: c.x - 9, y: bottom + 1.5 }].map(M), C.fur, { seed: 358 + n, tear: 0.3, shadow: 0 });
        paper.line([{ x: c.x - 8, y: bottom + 0.5 }, { x: c.x + 8, y: bottom - 0.5 }].map(M), '#6a2d12', 1.6 * this.s);
      }
    }
    const nose = { x: H.x + 10 + fx, y: H.y + 8 };
    paper.piece([{ x: nose.x - 4, y: nose.y - 2 }, { x: nose.x + 4, y: nose.y - 2 }, { x: nose.x, y: nose.y + 3 }].map(M), C.nose, { seed: 360, tear: 0.2, shadow: 0 });
    if (mouthOpen > 0.05) {
      paper.blob([{ x: nose.x - 8, y: nose.y + 7 }, { x: nose.x + 8, y: nose.y + 7 }, { x: nose.x + 5, y: nose.y + 7 + 16 * mouthOpen }, { x: nose.x - 5, y: nose.y + 7 + 16 * mouthOpen }].map(M), '#6b1f2a', { seed: 361, tear: 0.3, shadow: 0 });
      paper.blob([{ x: nose.x - 4, y: nose.y + 5 + 14 * mouthOpen }, { x: nose.x + 4, y: nose.y + 5 + 14 * mouthOpen }, { x: nose.x, y: nose.y + 8 + 16 * mouthOpen }].map(M), '#e5707e', { seed: 362, tear: 0.2, shadow: 0 });
    } else {
      paper.line([{ x: nose.x, y: nose.y + 3 }, { x: nose.x, y: nose.y + 7 }, { x: nose.x - 5, y: nose.y + 10 }].map(M), '#6a2d12', 1.6 * this.s);
      paper.line([{ x: nose.x, y: nose.y + 7 }, { x: nose.x + 5, y: nose.y + 10 }].map(M), '#6a2d12', 1.6 * this.s);
    }
    for (const dy of [0, 5]) {
      paper.line([{ x: nose.x + 6, y: nose.y + 4 + dy }, { x: nose.x + 30, y: nose.y + dy * 1.6 }].map(M), 'rgba(255,250,235,0.85)', 1.2 * this.s);
      paper.line([{ x: nose.x - 6, y: nose.y + 4 + dy }, { x: nose.x - 30, y: nose.y + dy * 1.6 }].map(M), 'rgba(255,250,235,0.85)', 1.2 * this.s);
    }
  }
}

/** A little fish, drawn as one piece (used in the bowl, the paw and the speech bubbles). */
export function drawFish(paper: Paper, c: V, len: number, angle: number, color: string, seed: number, shadow = 3): void {
  const ca = Math.cos(angle), sa = Math.sin(angle);
  const T = (p: V): V => ({ x: c.x + (p.x * ca - p.y * sa) * len, y: c.y + (p.x * sa + p.y * ca) * len });
  paper.sheet({ shadow, rim: { color: '#ffffff', width: Math.max(1, len * 0.03) } }, () => {
    paper.blob([{ x: 0.5, y: 0 }, { x: 0.2, y: -0.22 }, { x: -0.25, y: -0.16 }, { x: -0.35, y: 0 }, { x: -0.25, y: 0.16 }, { x: 0.2, y: 0.22 }].map(T), color, { seed, tear: 0.4 });
    paper.piece([{ x: -0.3, y: 0 }, { x: -0.6, y: -0.24 }, { x: -0.54, y: 0 }, { x: -0.6, y: 0.24 }].map(T), color, { seed: seed + 1, tear: 0.3 });
    paper.inside(() => {
      paper.piece(circlePoly(T({ x: 0.28, y: -0.05 }), len * 0.06, 10), '#1a1214', { seed: seed + 2, tear: 0, shadow: 0 });
      paper.piece(circlePoly(T({ x: 0.26, y: -0.07 }), len * 0.022, 8), '#ffffff', { seed: seed + 3, tear: 0, shadow: 0 });
    });
  });
}
