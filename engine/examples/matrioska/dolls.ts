import { type Paper, type V, Spring, circlePoly, clamp, smooth } from '../../src';

/** Local → world mapping. */
export type Frame = (p: V) => V;

export interface DollLook {
  body: string; bodyDark: string; kerchief: string; kerchiefDark: string; dots: string;
  apron: string; petal: string; petalDark: string; leaf: string; skin: string; iris: string; hair: string;
}

export interface Face {
  /** 0 closed … 1 wide open. */
  mouth: number;
  blink: number;
  /** −1 angry … 0 neutral … 1 worried. */
  brow: number;
  /** Eyes bigger (shock). */
  shock: number;
  /** Happy closed arcs. */
  happy: number;
  /** Iris offset (−1…1). */
  look: V;
}

const SIDE: V[] = [{ x: 0.25, y: 0 }, { x: 0.32, y: -0.1 }, { x: 0.355, y: -0.27 }, { x: 0.335, y: -0.43 }, { x: 0.29, y: -0.55 }];
const TOP: V[] = [{ x: 0.29, y: -0.55 }, { x: 0.245, y: -0.625 }, { x: 0.215, y: -0.7 }, { x: 0.222, y: -0.8 }, { x: 0.19, y: -0.91 }, { x: 0.11, y: -0.978 }, { x: 0, y: -1 }];
const mirror = (ps: V[]) => ps.map(p => ({ x: -p.x, y: p.y }));
const SIDE_S = smooth(SIDE, 6), TOP_S = smooth(TOP, 6);
/** Bottom half outline, local units of the doll's height. */
export const BOTTOM_POLY: V[] = [...mirror(SIDE_S).reverse(), { x: -0.2, y: 0.008 }, { x: 0.2, y: 0.008 }, ...SIDE_S];
/** Top half outline, around its own pivot at the cut (0, −0.55). */
export const TOP_POLY: V[] = [...TOP_S, ...mirror(TOP_S).reverse().slice(1)];
export const CUT = -0.55;

/**
 * A nesting doll: two lacquered halves on a springy base. Hops, squashes, tilts, and opens
 * (the top half lifts off around the cut).
 */
export class Doll {
  readonly hop = new Spring({ x: 0, y: 0 }, 260, 14);
  readonly squash = new Spring({ x: 0, y: 0 }, 300, 11);
  readonly tilt = new Spring({ x: 0, y: 0 }, 120, 9);
  /** Top-half offset (units of h) and angle. */
  open = { x: 0, y: 0, a: 0 };
  face: Face = { mouth: 0, blink: 0, brow: 0, shock: 0, happy: 0, look: { x: 0, y: 0 } };
  /** Belly bump from a knock inside (0…1). */
  knock = 0;
  lens = 1;

  constructor(public x: number, public floor: number, readonly h: number, readonly look: DollLook, readonly seed: number) {}

  /** A jump with a squash, e.g. on a shout. */
  jump(power = 1): void { this.hop.vel.y -= 900 * power; this.squash.vel.x -= 4 * power; }

  update(dt: number, tiltTarget: number): void {
    this.hop.step({ x: 0, y: 0 }, dt);
    if (this.hop.pos.y > 0) { if (this.hop.vel.y > 200) this.squash.vel.x += this.hop.vel.y * 0.006; this.hop.pos.y = 0; this.hop.vel.y = Math.min(0, this.hop.vel.y); }
    this.squash.step({ x: 0, y: 0 }, dt);
    this.tilt.step({ x: tiltTarget, y: 0 }, dt);
  }

  /** Base frame: origin on the floor under the doll, units of h, with hop/squash/tilt. */
  frame(): Frame {
    const s = clamp(this.squash.pos.x, -0.25, 0.25), sx = 1 + s * 0.6, sy = 1 - s;
    const a = this.tilt.pos.x, c = Math.cos(a), sn = Math.sin(a), h = this.h;
    const ox = this.x, oy = this.floor + Math.min(0, this.hop.pos.y);
    return p => {
      const lx = p.x * h * sx, ly = p.y * h * sy;
      return { x: ox + lx * c - ly * sn, y: oy + lx * sn + ly * c };
    };
  }

  /** Frame of the top half (local units, same as the closed doll). */
  topFrame(): Frame {
    const base = this.frame(), { x, y, a } = this.open, c = Math.cos(a), s = Math.sin(a);
    return p => {
      const dx = p.x, dy = p.y - CUT;
      return base({ x: x + dx * c - dy * s, y: CUT + y + dx * s + dy * c });
    };
  }

  get isOpen(): boolean { return Math.abs(this.open.y) > 0.01 || Math.abs(this.open.x) > 0.01; }

  /** World point of the opening's rim center. */
  rim(): V { return this.frame()({ x: 0, y: CUT }); }

  draw(paper: Paper, inner?: (rimFrame: Frame) => void): void {
    const f = this.frame(), L = this.look, k = this.lens;
    const rimStyle = { color: 'rgba(255,226,160,0.85)', width: 4 * k };
    const shade = { color: 'rgba(20,4,8,0.45)', width: 14 * k };
    const bulge = this.knock;
    const bottom = BOTTOM_POLY.map(p => f({ x: p.x * (1 + bulge * 0.06 * Math.max(0, 1 - Math.abs(p.y + 0.27) * 3)), y: p.y }));
    const open = this.isOpen;

    if (!open) {
      paper.sheet({ shadow: 14, rim: rimStyle, shade, anchor: { x: this.x, y: this.floor } }, () => {
        paper.piece(bottom, L.body, { seed: this.seed, tear: 1.2 });
        paper.piece(TOP_POLY.map(this.topFrame()), L.kerchief, { seed: this.seed + 1, tear: 1.2 });
        paper.inside(() => { this.paintBottom(paper, f); this.paintTop(paper, this.topFrame()); this.seam(paper, f); });
      });
      return;
    }
    // Open: bottom with its hollow, whatever lives inside, then the lifted top.
    paper.sheet({ shadow: 14, rim: rimStyle, shade, anchor: { x: this.x, y: this.floor } }, () => {
      paper.piece(bottom, L.body, { seed: this.seed, tear: 1.2 });
      paper.inside(() => { this.paintBottom(paper, f); });
    });
    const ctx = paper.context;
    const rimPoly = circlePoly({ x: 0, y: CUT }, 0.05, 40, 0.29).map(f);
    ctx.save();
    ctx.beginPath(); rimPoly.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath();
    const c0 = f({ x: 0, y: CUT - 0.05 }), c1 = f({ x: 0, y: CUT + 0.05 });
    const g = ctx.createLinearGradient(c0.x, c0.y, c1.x, c1.y);
    g.addColorStop(0, '#2a1408'); g.addColorStop(1, '#6b3b1a');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = '#e2b27a'; ctx.lineWidth = 5 * k; ctx.stroke();
    ctx.restore();
    if (inner) {
      // Clip to above the front lip of the rim so the guest sits inside the hollow.
      const lip: V[] = [];
      for (let i = 0; i <= 24; i++) { const a = Math.PI * (i / 24); lip.push(f({ x: 0.29 * Math.cos(a), y: CUT + 0.05 * Math.sin(a) })); }
      const region = [f({ x: 0.29, y: CUT }), f({ x: 0.6, y: CUT }), f({ x: 0.6, y: -3 }), f({ x: -0.6, y: -3 }), f({ x: -0.6, y: CUT }), ...lip.reverse()];
      paper.clip(region, () => inner(f));
      ctx.save();
      ctx.beginPath(); lip.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.strokeStyle = '#f0c98f'; ctx.lineWidth = 6 * k; ctx.lineCap = 'round'; ctx.stroke();
      ctx.restore();
    }
    const tf = this.topFrame();
    paper.sheet({ shadow: 22, rim: rimStyle, shade, anchor: { x: this.x, y: this.floor - this.h } }, () => {
      paper.piece(TOP_POLY.map(tf), L.kerchief, { seed: this.seed + 1, tear: 1.2 });
      paper.inside(() => this.paintTop(paper, tf));
    });
  }

  private seam(paper: Paper, f: Frame): void {
    const ctx = paper.context, a = f({ x: -0.3, y: CUT }), b = f({ x: 0.3, y: CUT });
    ctx.save(); ctx.strokeStyle = 'rgba(30,8,4,0.55)'; ctx.lineWidth = 3 * this.lens;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.restore();
  }

  private paintBottom(paper: Paper, f: Frame): void {
    const L = this.look, s = this.seed;
    // lower band and gold rule
    paper.piece([{ x: -0.5, y: 0.02 }, { x: 0.5, y: 0.02 }, { x: 0.5, y: -0.07 }, { x: -0.5, y: -0.07 }].map(f), L.bodyDark, { seed: s + 5, tear: 0.6 });
    dots(paper, f, -0.085, 0.34, '#f3c759', 13, 0.011);
    dots(paper, f, CUT + 0.03, 0.3, '#f3c759', 11, 0.009);
    // apron
    paper.blob(circlePoly({ x: 0, y: -0.285 }, 0.205, 18, 0.235).map(f), '#e9b844', { seed: s + 6, tear: 0.8 });
    paper.blob(circlePoly({ x: 0, y: -0.285 }, 0.185, 18, 0.215).map(f), L.apron, { seed: s + 7, tear: 0.8 });
    flower(paper, f, { x: 0, y: -0.3 }, 0.09, L, s + 10);
    leaf(paper, f, { x: -0.1, y: -0.2 }, -2.4, 0.07, L.leaf, s + 20);
    leaf(paper, f, { x: 0.1, y: -0.2 }, -0.7, 0.07, L.leaf, s + 21);
    flower(paper, f, { x: -0.13, y: -0.39 }, 0.04, L, s + 30);
    flower(paper, f, { x: 0.13, y: -0.39 }, 0.04, L, s + 40);
    for (let i = 0; i < 5; i++) {
      const u = (i + 0.5) / 5 - 0.5;
      paper.blob(circlePoly({ x: u * 0.36, y: -0.15 + Math.abs(u) * 0.1 }, 0.012, 8).map(f), '#fff1d0', { seed: s + 50 + i, tear: 0.2 });
    }
  }

  private paintTop(paper: Paper, f: Frame): void {
    const L = this.look, s = this.seed, F = this.face, ctx = paper.context, k = this.lens;
    // kerchief dots
    const pat: V[] = [{ x: -0.17, y: -0.62 }, { x: 0.17, y: -0.62 }, { x: -0.19, y: -0.74 }, { x: 0.19, y: -0.74 }, { x: -0.15, y: -0.88 }, { x: 0.15, y: -0.88 }, { x: -0.07, y: -0.96 }, { x: 0.07, y: -0.96 }, { x: 0, y: -0.985 }];
    pat.forEach((p, i) => paper.blob(circlePoly(p, 0.017, 8).map(f), L.dots, { seed: s + 100 + i, tear: 0.3 }));
    // shawl edge with fringe of gold
    paper.piece([{ x: -0.5, y: CUT + 0.01 }, { x: 0.5, y: CUT + 0.01 }, { x: 0.5, y: -0.6 }, { x: -0.5, y: -0.6 }].map(f), L.kerchiefDark, { seed: s + 110, tear: 0.6 });
    // face
    paper.blob(circlePoly({ x: 0, y: -0.795 }, 0.138, 26, 0.14).map(f), L.skin, { seed: s + 120, tear: 0.5 });
    // hair parted in the middle
    paper.blob([{ x: -0.14, y: -0.8 }, { x: -0.11, y: -0.9 }, { x: 0, y: -0.925 }, { x: 0.11, y: -0.9 }, { x: 0.14, y: -0.8 }, { x: 0.09, y: -0.87 }, { x: 0, y: -0.885 }, { x: -0.09, y: -0.87 }].map(f), L.hair, { seed: s + 121, tear: 0.4 });
    // kerchief knot under the chin
    paper.blob([{ x: 0, y: -0.655 }, { x: -0.07, y: -0.635 }, { x: -0.05, y: -0.6 }].map(f), L.kerchiefDark, { seed: s + 122, tear: 0.4 });
    paper.blob([{ x: 0, y: -0.655 }, { x: 0.07, y: -0.635 }, { x: 0.05, y: -0.6 }].map(f), L.kerchiefDark, { seed: s + 123, tear: 0.4 });
    // cheeks
    paper.layer(0.55, () => {
      for (const sx of [-1, 1]) paper.blob(circlePoly({ x: sx * 0.085, y: -0.745 }, 0.03, 14).map(f), '#ef5a6a', { seed: s + 124 + sx, tear: 0.2, edge: false, texture: 0 });
    });
    // eyes
    const ey = -0.805, eyeR = 0.03 * (1 + F.shock * 0.35);
    for (const sx of [-1, 1]) {
      const c = { x: sx * 0.055, y: ey };
      if (F.happy > 0.5) { arc(ctx, f, c, eyeR, '#2b1610', 4.5 * k, true); continue; }
      const open = clamp(1 - F.blink, 0.08, 1);
      ellipse(ctx, f, c, eyeR * 1.15, eyeR * open, '#fffaf0');
      const ic = { x: c.x + F.look.x * eyeR * 0.35, y: c.y + F.look.y * eyeR * 0.25 * open };
      ellipse(ctx, f, ic, eyeR * 0.78, eyeR * 0.78 * open, L.iris);
      ellipse(ctx, f, { x: ic.x, y: ic.y + eyeR * 0.2 * open }, eyeR * 0.55, eyeR * 0.45 * open, 'rgba(255,255,255,0.18)');
      ellipse(ctx, f, ic, eyeR * 0.38, eyeR * 0.38 * open, '#140806');
      if (open > 0.4) ellipse(ctx, f, { x: ic.x - eyeR * 0.28, y: ic.y - eyeR * 0.3 }, eyeR * 0.2, eyeR * 0.2, '#fff');
      // upper lid with lashes
      const lid: V[] = [];
      for (let i = 0; i <= 10; i++) { const a = Math.PI + Math.PI * (i / 10); lid.push(f({ x: c.x + Math.cos(a) * eyeR * 1.2, y: c.y + Math.sin(a) * eyeR * open * 1.05 })); }
      stroke(ctx, lid, '#2b1610', 4 * k);
      for (let j = 0; j < 3; j++) {
        const a = Math.PI * (1.15 + j * 0.12) * (sx < 0 ? 1 : 1), base = { x: c.x + sx * eyeR * (0.7 + j * 0.2), y: c.y - eyeR * open * (0.8 - j * 0.25) };
        void a;
        stroke(ctx, [f(base), f({ x: base.x + sx * 0.014, y: base.y - 0.012 })], '#2b1610', 2.6 * k);
      }
      // brow
      const bIn = { x: sx * 0.025, y: ey - 0.06 - F.brow * 0.014 + Math.max(0, -F.brow) * 0.03 }, bOut = { x: sx * 0.085, y: ey - 0.056 };
      stroke(ctx, [f(bIn), f({ x: (bIn.x + bOut.x) / 2, y: Math.min(bIn.y, bOut.y) - 0.008 }), f(bOut)], L.hair, 4.5 * k);
    }
    // nose
    stroke(ctx, [f({ x: -0.008, y: -0.765 }), f({ x: 0, y: -0.758 }), f({ x: 0.008, y: -0.765 })], 'rgba(150,60,40,0.7)', 2.5 * k);
    // mouth
    const m = clamp(F.mouth);
    if (m < 0.08) {
      paper.blob([{ x: -0.028, y: -0.725 }, { x: 0, y: -0.733 }, { x: 0.028, y: -0.725 }, { x: 0, y: -0.712 }].map(f), '#d4243a', { seed: s + 130, tear: 0.2 });
    } else {
      paper.blob(circlePoly({ x: 0, y: -0.72 + m * 0.01 }, 0.008 + m * 0.03, 16, 0.024 + m * 0.012).map(f), '#5a0c16', { seed: s + 131, tear: 0.2 });
      paper.blob(circlePoly({ x: 0, y: -0.708 + m * 0.03 }, 0.006 + m * 0.01, 12, 0.014 + m * 0.006).map(f), '#e4606c', { seed: s + 132, tear: 0.2 });
      stroke(ctx, [f({ x: -0.03 - m * 0.006, y: -0.725 }), f({ x: 0, y: -0.735 - m * 0.012 }), f({ x: 0.03 + m * 0.006, y: -0.725 })], '#d4243a', 3.5 * k);
    }
  }
}

function dots(paper: Paper, f: Frame, y: number, half: number, color: string, n: number, r: number): void {
  for (let i = 0; i < n; i++) {
    const x = -half + (2 * half * i) / (n - 1);
    paper.blob(circlePoly({ x, y }, r, 8).map(f), color, { seed: 900 + i + Math.round(y * 100), tear: 0.2 });
  }
}

function flower(paper: Paper, f: Frame, c: V, r: number, L: DollLook, seed: number): void {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const p = { x: c.x + Math.cos(a) * r * 0.55, y: c.y + Math.sin(a) * r * 0.55 };
    paper.blob(circlePoly(p, r * 0.48, 12).map(f), i % 2 ? L.petal : L.petalDark, { seed: seed + i, tear: 0.4 });
  }
  paper.blob(circlePoly(c, r * 0.38, 12).map(f), '#f6cd4c', { seed: seed + 7, tear: 0.3 });
  paper.blob(circlePoly({ x: c.x - r * 0.08, y: c.y - r * 0.08 }, r * 0.14, 8).map(f), '#fff3c4', { seed: seed + 8, tear: 0.2 });
}

function leaf(paper: Paper, f: Frame, at: V, angle: number, len: number, color: string, seed: number): void {
  const d = { x: Math.cos(angle), y: Math.sin(angle) }, n = { x: -d.y, y: d.x };
  const pts = [at, { x: at.x + d.x * len * 0.5 + n.x * len * 0.28, y: at.y + d.y * len * 0.5 + n.y * len * 0.28 }, { x: at.x + d.x * len, y: at.y + d.y * len }, { x: at.x + d.x * len * 0.5 - n.x * len * 0.28, y: at.y + d.y * len * 0.5 - n.y * len * 0.28 }];
  paper.blob(pts.map(f), color, { seed, tear: 0.3 });
}

export function ellipse(ctx: CanvasRenderingContext2D, f: Frame, c: V, rx: number, ry: number, color: string): void {
  ctx.beginPath();
  for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI * 2, p = f({ x: c.x + Math.cos(a) * rx, y: c.y + Math.sin(a) * ry }); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }
  ctx.fillStyle = color; ctx.fill();
}

export function stroke(ctx: CanvasRenderingContext2D, pts: V[], color: string, width: number): void {
  ctx.save(); ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore();
}

export function arc(ctx: CanvasRenderingContext2D, f: Frame, c: V, r: number, color: string, width: number, up: boolean): void {
  const pts: V[] = [];
  for (let i = 0; i <= 10; i++) { const a = Math.PI + Math.PI * (i / 10); pts.push(f({ x: c.x + Math.cos(a) * r * 1.1, y: c.y + (up ? Math.sin(a) : -Math.sin(a)) * r * 0.7 + (up ? r * 0.3 : 0) })); }
  stroke(ctx, pts, color, width);
}
