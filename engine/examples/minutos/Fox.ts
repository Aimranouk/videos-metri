import { type Paper, Spring, type V, blink, circlePoly, ik, rot } from '../../src';

export interface FoxLook {
  fur: string; dark: string; cream: string; rim: string; eye: string; tip: string;
  /** Clothes on the body and arms. */
  top: string; topDark: string;
  headset?: string; glasses?: boolean; bun?: boolean;
}

export interface FoxIntent {
  face: number;
  hold: number;    // 0 paws resting … 1 holding the controller up
  mash: number;    // 0 … 1 button mashing
  mouth: number; talk: boolean;
  lid: number;     // 0 open … 1 shut (fake sleep)
  cam: number;     // 0 profile … 1 looks at the viewer
  tilt: number;
  shock: number;   // eyes wide, ears up
  sweat: number;
  look: number;    // pupils −1 … 1 (toward face direction)
}

/** A sitting paper fox in clothes, holding a game controller. */
export class Fox {
  root: V;
  intent: FoxIntent = { face: -1, hold: 1, mash: 0, mouth: 0, talk: false, lid: 0, cam: 0, tilt: 0, shock: 0, sweat: 0, look: 0.5 };
  readonly facing: Spring;
  readonly hold = new Spring({ x: 1, y: 0 }, 110, 13);
  readonly mouth = new Spring({ x: 0, y: 0 }, 300, 20);
  readonly lid = new Spring({ x: 0, y: 0 }, 90, 13);
  readonly cam = new Spring({ x: 0, y: 0 }, 70, 12);
  readonly tilt = new Spring({ x: 0, y: 0 }, 80, 10);
  readonly shock = new Spring({ x: 0, y: 0 }, 260, 13);
  readonly sweat = new Spring({ x: 0, y: 0 }, 40, 10);
  readonly squash = new Spring({ x: 0, y: 0 }, 220, 10);
  lens = 1;
  private age = 0;

  constructor(root: V, readonly s: number, readonly L: FoxLook, readonly blinks: number[], readonly seed: number) {
    this.root = { ...root };
    this.facing = new Spring({ x: -1, y: 0 }, 150, 20);
  }

  update(dt: number): void {
    this.age += dt;
    const i = this.intent;
    this.facing.step({ x: i.face, y: 0 }, dt);
    this.hold.step({ x: i.hold, y: 0 }, dt);
    const chatter = i.talk ? 0.3 + 0.4 * Math.max(0, Math.sin(this.age * 30)) : 0;
    this.mouth.step({ x: Math.max(i.mouth, chatter), y: 0 }, dt);
    this.lid.step({ x: i.lid, y: 0 }, dt);
    this.cam.step({ x: i.cam, y: 0 }, dt);
    this.tilt.step({ x: i.tilt, y: 0 }, dt);
    this.shock.step({ x: i.shock, y: 0 }, dt);
    this.sweat.step({ x: i.sweat, y: 0 }, dt);
    this.squash.step({ x: 0, y: 0 }, dt);
  }

  M = (l: V): V => {
    const fx = this.facing.pos.x, sq = this.squash.pos.x;
    return { x: this.root.x + l.x * fx * this.s * (1 + sq * 0.3), y: this.root.y + l.y * this.s * (1 - sq * 0.4) };
  };

  get headWorld(): V { return this.M(this.headC()); }

  private headC(): V {
    const tl = this.tilt.pos.x, sh = this.shock.pos.x;
    return { x: 18 + tl * 30, y: -122 + Math.abs(tl) * 10 - sh * 6 + Math.sin(this.age * 1.8 + this.seed) * 1.2 };
  }

  /** Where the controller sits, local. */
  private pad(): V {
    const h = this.hold.pos.x, m = this.intent.mash * Math.sin(this.age * 42) * 2.5;
    return { x: 30 + h * 16, y: -38 - h * 22 + m };
  }

  draw(paper: Paper, t: number): void {
    const M = this.M, L = this.L, k = this.lens, H = this.headC(), anchor = this.root, seed = this.seed;
    const wag = Math.sin(this.age * 1.3 + seed) * 0.5;
    const pad = this.pad();
    const sh = { x: 16, y: -74 }, farSh = { x: 4, y: -70 };
    const elbow = ik(sh, { x: pad.x + 4, y: pad.y + 6 }, 40, 40, 1, 1.2);
    const farElbow = ik(farSh, { x: pad.x - 6, y: pad.y + 4 }, 40, 40, 1, 1.2);
    // far arm
    paper.sheet({ shadow: 5, rim: { color: L.rim, width: 1.5 * k }, anchor }, () => {
      paper.tube([farSh, farElbow, { x: pad.x - 6, y: pad.y + 4 }].map(M), 15 * this.s, 12 * this.s, L.topDark, { seed: seed + 1, tear: 0.8 });
    });
    paper.sheet({ shadow: 12, rim: { color: L.rim, width: 3.5 * k }, shade: { color: 'rgba(20,10,40,0.4)', width: 10 * k }, anchor }, () => {
      // bushy tail
      paper.ribbon([{ x: -36, y: -8 }, { x: -70, y: -14 }, { x: -96, y: -40 + wag * 8 }, { x: -96 + wag * 8, y: -80 }].map(M), u => (14 + Math.sin(Math.PI * u) * 18) * this.s, L.fur, { seed: seed + 2, tear: 1.4 });
      // body in clothes
      paper.blob([{ x: -46, y: -2 }, { x: -52, y: -40 }, { x: -32, y: -82 }, { x: 0, y: -100 }, { x: 28, y: -86 }, { x: 36, y: -46 }, { x: 36, y: -2 }].map(M), L.top, { seed: seed + 3, tear: 1.4 });
      // head
      const hd = [{ x: H.x - 30, y: H.y + 4 }, { x: H.x - 26, y: H.y - 22 }, { x: H.x, y: H.y - 28 }, { x: H.x + 24, y: H.y - 18 }, { x: H.x + 34 + 18 * (1 - this.cam.pos.x), y: H.y + 10 }, { x: H.x + 16, y: H.y + 24 }, { x: H.x - 18, y: H.y + 24 }];
      paper.blob(hd.map(M), L.fur, { seed: seed + 4, tear: 1 });
      const ear = (base: V, dir: number, n: number) => {
        const up = 52 + this.shock.pos.x * 10;
        paper.piece([{ x: base.x - 12, y: base.y }, { x: base.x + dir * 6, y: base.y - up }, { x: base.x + 13, y: base.y + 2 }].map(M), L.fur, { seed: seed + 5 + n, tear: 0.6 });
      };
      ear({ x: H.x - 14, y: H.y - 18 }, -1, 0);
      ear({ x: H.x + 14, y: H.y - 22 }, 1, 1);
      if (L.bun) paper.piece(circlePoly({ x: H.x - 8, y: H.y - 34 }, 13, 14).map(M), L.dark, { seed: seed + 8, tear: 0.6 });
      // near arm
      paper.tube([sh, elbow, { x: pad.x + 4, y: pad.y + 6 }].map(M), 16 * this.s, 12 * this.s, L.top, { seed: seed + 9, tear: 0.8 });
      paper.inside(() => {
        // ear tips and insides
        for (const [n, b, d] of [[0, { x: H.x - 14, y: H.y - 18 }, -1], [1, { x: H.x + 14, y: H.y - 22 }, 1]] as const) {
          const up = 52 + this.shock.pos.x * 10;
          paper.piece([{ x: b.x - 8, y: b.y - up * 0.55 }, { x: b.x + d * 6, y: b.y - up - 2 }, { x: b.x + 9, y: b.y - up * 0.55 }].map(M), L.tip, { seed: seed + 20 + n, tear: 0.3, shadow: 0 });
        }
        paper.ribbon([{ x: -96 + wag * 8, y: -64 }, { x: -96 + wag * 8, y: -84 }].map(M), u => 16 * this.s * (1 - u * 0.4), '#fff4e6', { seed: seed + 22, tear: 1, shadow: 0 });
        // hoodie seam + pocket
        paper.line([{ x: 2, y: -98 }, { x: 18, y: -60 }].map(M), L.topDark, 3 * this.s);
        paper.blob([{ x: -30, y: -30 }, { x: 10, y: -34 }, { x: 14, y: -14 }, { x: -28, y: -12 }].map(M), L.topDark, { seed: seed + 23, tear: 0.6, shadow: 0 });
        this.drawFace(paper, H, t);
      });
    });
    this.drawPad(paper, pad);
    // headset band over everything on the head
    if (L.headset) {
      paper.sheet({ shadow: 5, rim: { color: '#ffffff', width: 1.5 * k }, anchor }, () => {
        const band = [{ x: H.x - 24, y: H.y }, { x: H.x - 18, y: H.y - 32 }, { x: H.x + 6, y: H.y - 38 }, { x: H.x + 20, y: H.y - 24 }];
        paper.ribbon(band.map(M), () => 6 * this.s, L.headset!, { seed: seed + 30, tear: 0.3 });
        paper.piece(circlePoly({ x: H.x - 20, y: H.y + 2 }, 14, 16, 12).map(M), L.headset!, { seed: seed + 31, tear: 0.4 });
        paper.tube([{ x: H.x - 14, y: H.y + 10 }, { x: H.x + 4, y: H.y + 22 }, { x: H.x + 18, y: H.y + 20 }].map(M), 3 * this.s, 2.5 * this.s, '#2b2b36', { seed: seed + 32, tear: 0.2 });
        paper.piece(circlePoly({ x: H.x + 20, y: H.y + 20 }, 4.5, 10).map(M), '#2b2b36', { seed: seed + 33, tear: 0.2 });
      });
    }
    // sweat drop
    const sw = this.sweat.pos.x;
    if (sw > 0.05) {
      const d = { x: H.x - 26, y: H.y - 20 + ((this.age * 40) % 30) };
      paper.layer(Math.min(1, sw), () => paper.piece([{ x: d.x, y: d.y - 12 }, { x: d.x + 6, y: d.y }, { x: d.x, y: d.y + 5 }, { x: d.x - 6, y: d.y }].map(M), '#8fd3ff', { seed: seed + 40, tear: 0.2, shadow: 4 }));
    }
  }

  private drawPad(paper: Paper, pad: V): void {
    const M = this.M, s = this.s, seed = this.seed;
    const a = -0.15 + this.intent.mash * Math.sin(this.age * 37) * 0.05;
    const P = (x: number, y: number): V => { const r = rot({ x, y }, a); return M({ x: pad.x + r.x, y: pad.y + r.y }); };
    paper.sheet({ shadow: 6, rim: { color: '#c9d3ff', width: 1.5 * this.lens } }, () => {
      paper.blob([P(-26, -8), P(-14, -12), P(14, -12), P(26, -8), P(30, 8), P(18, 12), P(8, 4), P(-8, 4), P(-18, 12), P(-30, 8)], '#2f3140', { seed: seed + 50, tear: 0.4 });
      paper.inside(() => {
        paper.piece([P(-20, -3), P(-12, -3), P(-12, -1), P(-20, -1)], '#8a90a8', { seed: seed + 51, tear: 0, shadow: 0 });
        paper.piece([P(-17, -6), P(-15, -6), P(-15, 2), P(-17, 2)], '#8a90a8', { seed: seed + 52, tear: 0, shadow: 0 });
        for (const [n, x, y, c] of [[0, 15, -6, '#ff5a6e'], [1, 20, -2, '#4fd17a'], [2, 10, -2, '#4fa8ff']] as const) paper.piece(circlePoly(P(x, y), 2.6 * s, 8), c, { seed: seed + 53 + n, tear: 0, shadow: 0 });
      });
    });
    // paws on the grips
    for (const [n, x] of [[0, -20], [1, 20]] as const) paper.piece(circlePoly(P(x, 6), 9 * s, 12, 8 * s), this.L.fur, { seed: seed + 60 + n, tear: 0.4, shadow: 4 });
  }

  private drawFace(paper: Paper, H: V, t: number): void {
    const M = this.M, L = this.L, cam = this.cam.pos.x, sh = this.shock.pos.x, seed = this.seed;
    const lid = Math.max(this.lid.pos.x, 1 - blink(t, this.blinks, 0.12));
    const fx = 14 * (1 - cam);
    // white cheeks and snout
    paper.blob([{ x: H.x - 14 + fx * 0.4, y: H.y + 4 }, { x: H.x + 10 + fx, y: H.y + 2 }, { x: H.x + 34 + fx * 1.3, y: H.y + 10 }, { x: H.x + 18 + fx, y: H.y + 24 }, { x: H.x - 12, y: H.y + 24 }].map(M), L.cream, { seed: seed + 70, tear: 0.7, shadow: 0 });
    const nose = { x: H.x + 33 * (1 - cam) + 10 * cam + fx * 0.3, y: H.y + 8 + 2 * cam };
    paper.piece(circlePoly(nose, 5, 10, 4).map(M), '#2a1a1a', { seed: seed + 71, tear: 0.2, shadow: 0 });
    const eyes: [number, number][] = cam > 0.5 ? [[0, H.x - 6], [1, H.x + 20]] : [[0, H.x - 2 + fx * 0.5], [1, H.x + 18 + fx * 0.7]];
    for (const [n, ex] of eyes) {
      const c = { x: ex, y: H.y - 4 }, r = 7 * (1 + sh * 0.4);
      paper.piece(circlePoly(c, r + 1.5, 16).map(M), '#ffffff', { seed: seed + 72 + n, tear: 0.2, shadow: 0 });
      paper.piece(circlePoly(c, r, 16).map(M), L.eye, { seed: seed + 74 + n, tear: 0.2, shadow: 0 });
      const px = c.x + this.intent.look * 2 * (1 - cam);
      paper.piece(circlePoly({ x: px, y: c.y }, 3.6 * (1 - sh * 0.3), 12).map(M), '#120c08', { seed: seed + 76 + n, tear: 0.1, shadow: 0 });
      paper.piece(circlePoly({ x: px - 1.6, y: c.y - 2 }, 1.4, 8).map(M), '#ffffff', { seed: seed + 78 + n, tear: 0, shadow: 0 });
      if (lid > 0.02) {
        const top = c.y - r - 2, bot = top + (2 * r + 3) * lid;
        paper.piece([{ x: c.x - r - 3, y: top - 2 }, { x: c.x + r + 3, y: top - 2 }, { x: c.x + r + 3, y: bot }, { x: c.x - r - 3, y: bot }].map(M), L.fur, { seed: seed + 80 + n, tear: 0.3, shadow: 0 });
        paper.line([{ x: c.x - r - 1, y: bot }, { x: c.x + r + 1, y: bot - 1 }].map(M), '#4a1f0a', 2 * this.s);
      }
      if (L.glasses) {
        const ring = circlePoly(c, r + 5, 18);
        paper.line([...ring, ring[0]].map(M), '#222233', 2.4 * this.s);
      }
    }
    if (L.glasses) paper.line([{ x: eyes[0][1] + 11, y: H.y - 5 }, { x: eyes[1][1] - 11, y: H.y - 5 }].map(M), '#222233', 2.2 * this.s);
    const m = this.mouth.pos.x, mc = { x: nose.x - 8 - 4 * cam, y: nose.y + 10 };
    if (m > 0.06) {
      paper.blob([{ x: mc.x - 7, y: mc.y - 2 }, { x: mc.x + 7, y: mc.y - 2 }, { x: mc.x + 4, y: mc.y + 12 * m }, { x: mc.x - 4, y: mc.y + 12 * m }].map(M), '#5a1a24', { seed: seed + 86, tear: 0.2, shadow: 0 });
    } else {
      paper.line([{ x: mc.x - 7, y: mc.y }, { x: mc.x, y: mc.y + 3 }, { x: mc.x + 7, y: mc.y - 1 - this.intent.tilt * 0 }].map(M), '#4a1f0a', 2 * this.s);
    }
  }
}
