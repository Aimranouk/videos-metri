import { Paper, Spring, blink, clamp, noise1, type V } from '../../src';

/** Expression and gesture intents, reset every step and set by the scene. */
export interface ToyIntent {
  talk: number;        // 0…1 how much the mouth flaps
  look: number;        // −1 left … 1 right
  brow: number;        // −1 angry … 1 raised
  shock: number;       // 0…1 eyes wide
  happy: number;       // 0…1 eyes closed into arcs
  squint: number;      // 0…1 eyes half shut (whisper, sly)
  lean: number;        // rad, + leans right
  bounce: number;      // px amplitude of a nervous hop
  shake: number;       // px amplitude of a tremble
  armL: number;        // rad, arm angle from hanging down (+ raises outward)
  armR: number;
  blush: number;
}

export const REST: ToyIntent = { talk: 0, look: 0, brow: 0, shock: 0, happy: 0, squint: 0, lean: 0, bounce: 0, shake: 0, armL: 0.25, armR: 0.25, blush: 0 };

export interface Palette { body: string; dark: string; light: string; rim: string; arm: string }

/**
 * A little fireworks character: one paper sheet standing on a floor, with a face that acts
 * (eyes, lids, brows, mouth) and two stubby arms on springs. Subclasses draw their own body.
 */
export abstract class Toy {
  intent: ToyIntent = { ...REST };
  lens = 1;
  visible = true;
  burnt = 0;          // 0…1 soot over everything
  protected readonly leanS = new Spring({ x: 0, y: 0 }, 60, 11);
  protected readonly squash = new Spring({ x: 0, y: 0 }, 260, 12);
  protected readonly armLS = new Spring({ x: 0.25, y: 0 }, 90, 9);
  protected readonly armRS = new Spring({ x: 0.25, y: 0 }, 90, 9);
  protected readonly lookS = new Spring({ x: 0, y: 0 }, 80, 14);
  protected readonly mouthS = new Spring({ x: 0, y: 0 }, 400, 22);
  protected readonly faceS = new Spring({ x: 0, y: 0 }, 90, 13); // x shock, y happy
  protected t = 0;
  lift = 0;            // extra upward offset (flight)

  constructor(public x: number, public floor: number, readonly seed: number, readonly blinks: number[]) {}

  kick(amount: number): void { this.squash.vel.x += amount; }

  update(dt: number, t: number): void {
    this.t = t;
    const i = this.intent;
    this.leanS.step({ x: i.lean, y: 0 }, dt);
    this.squash.step({ x: 0, y: 0 }, dt);
    this.armLS.step({ x: i.armL, y: 0 }, dt);
    this.armRS.step({ x: i.armR, y: 0 }, dt);
    this.lookS.step({ x: i.look, y: 0 }, dt);
    const flap = i.talk > 0 ? i.talk * (0.35 + 0.65 * Math.abs(noise1(t * 9, this.seed))) : 0;
    this.mouthS.step({ x: flap, y: 0 }, dt);
    this.faceS.step({ x: i.shock, y: i.happy }, dt);
  }

  /** The root on the floor, with hop and tremble. */
  get root(): V {
    const i = this.intent, t = this.t;
    const hop = i.bounce > 0 ? Math.abs(Math.sin(t * 15)) * i.bounce : 0;
    return { x: this.x + noise1(t * 30, this.seed + 3) * i.shake, y: this.floor - hop - this.lift + noise1(t * 31, this.seed + 7) * i.shake * 0.4 };
  }

  /** Local (x right, y up negative from the floor point) → world. */
  frame(): (p: V) => V {
    const r = this.root, a = this.leanS.pos.x, s = clamp(this.squash.pos.x, -0.4, 0.4);
    const c = Math.cos(a), sn = Math.sin(a), sx = 1 + s * 0.6, sy = 1 - s;
    return p => {
      const lx = p.x * sx, ly = p.y * sy;
      return { x: r.x + lx * c - ly * sn, y: r.y + lx * sn + ly * c };
    };
  }

  abstract draw(paper: Paper): void;

  /** Eyes, brows and mouth at local `at`. `scale` sizes the whole face. */
  protected face(paper: Paper, f: (p: V) => V, at: V, o: { gap: number; eye: number; skin: string; ink: string; iris: string; lashes?: boolean; lips?: string; cheek?: string; mouthW?: number }): void {
    const i = this.intent, k = this.lens;
    const shock = this.faceS.pos.x, happy = clamp(this.faceS.pos.y), squint = i.squint;
    const open = clamp(blink(this.t, this.blinks, 0.08)) * (1 - happy) * (1 - squint * 0.45);
    const look = this.lookS.pos.x;
    const ctx = paper.context;
    const P = (x: number, y: number) => f({ x: at.x + x, y: at.y + y });
    const poly = (pts: V[], fill: string) => { ctx.fillStyle = fill; ctx.beginPath(); pts.forEach((p, n) => (n ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.fill(); };
    const ell = (cx: number, cy: number, rx: number, ry: number, n = 22) => Array.from({ length: n }, (_, j) => { const a = (j / n) * Math.PI * 2; return P(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry); });
    const stroke = (pts: V[], color: string, w: number) => { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach((p, n) => (n ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke(); };
    const er = o.eye * (1 + shock * 0.28);
    for (const side of [-1, 1]) {
      const ex = side * o.gap;
      if (o.cheek) { ctx.globalAlpha = 0.35 + i.blush * 0.5; poly(ell(ex * 1.25, o.eye * 1.25, o.eye * 0.55, o.eye * 0.3), o.cheek); ctx.globalAlpha = 1; }
      if (open > 0.06) {
        const ry = er * 1.15 * open;
        poly(ell(ex, 0, er, ry), '#fffaf0');
        const ix = ex + look * er * 0.38, ir = er * 0.62;
        const clipPts = ell(ex, 0, er, ry);
        ctx.save();
        ctx.beginPath(); clipPts.forEach((p, n) => (n ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.clip();
        poly(ell(ix, er * 0.08, ir, ir), o.iris);
        poly(ell(ix, er * 0.32, ir * 0.8, ir * 0.5), 'rgba(255,255,255,0.22)');
        poly(ell(ix, er * 0.08, ir * 0.48, ir * 0.48), '#120a18');
        poly(ell(ix + ir * 0.3, -ir * 0.3, ir * 0.24, ir * 0.24, 12), '#ffffff');
        poly(ell(ix - ir * 0.3, ir * 0.35, ir * 0.1, ir * 0.1, 8), 'rgba(255,255,255,0.8)');
        ctx.restore();
        // upper lid line
        const lidPts = Array.from({ length: 9 }, (_, j) => { const a = Math.PI + (j / 8) * Math.PI; return P(ex + Math.cos(a) * er * 1.04, Math.sin(a) * ry * 1.02); });
        stroke(lidPts, o.ink, 3.4 * k);
        if (o.lashes) for (const u of [0.15, 0.32, 0.5]) { const a = Math.PI + (side > 0 ? 1 - u : u) * Math.PI; const b = P(ex + Math.cos(a) * er, Math.sin(a) * ry); const tip = P(ex + Math.cos(a) * er * 1.45 + side * er * 0.25 * (u < 0.3 ? 1 : 0), Math.sin(a) * ry * 1.4 - er * 0.12); stroke([b, tip], o.ink, 2.6 * k); }
      } else {
        // closed: happy arc up, blink line flat
        const arc = Array.from({ length: 9 }, (_, j) => { const a = (j / 8) * Math.PI; return P(ex - Math.cos(a) * er, (happy > 0.5 ? -Math.sin(a) * er * 0.55 : Math.sin(a) * er * 0.18)); });
        stroke(arc, o.ink, 4 * k);
      }
      // brow
      const b = i.brow, by = -er * 1.55 - Math.max(0, b) * er * 0.35 - shock * er * 0.3;
      const inner = P(ex - side * er * 0.7, by + (b < 0 ? -b * er * 0.55 : -b * er * 0.15));
      const outer = P(ex + side * er * 0.9, by - (b < 0 ? -b * er * 0.15 : b * er * 0.2));
      stroke([inner, outer], o.ink, 5.2 * k);
    }
    // mouth
    const m = this.mouthS.pos.x, mw = (o.mouthW ?? o.gap * 0.9) * (1 + shock * 0.15);
    const my = o.eye * 2.0;
    if (m > 0.08 || shock > 0.5) {
      const h = Math.max(m, shock * 0.6) * o.eye * 1.6;
      const pts = Array.from({ length: 16 }, (_, j) => { const a = (j / 16) * Math.PI * 2; return P(Math.cos(a) * mw * 0.55, my + h * 0.3 + Math.sin(a) * h * 0.65); });
      poly(pts, '#3a0a1a');
      poly(Array.from({ length: 10 }, (_, j) => { const a = (j / 10) * Math.PI * 2; return P(Math.cos(a) * mw * 0.3, my + h * 0.72 + Math.sin(a) * h * 0.18); }), '#e0607a');
      if (o.lips) stroke(pts.concat([pts[0]]), o.lips, 3 * k);
    } else {
      const smile = happy * 0.8 + 0.25 - Math.max(0, -i.brow) * 0.5;
      const pts = Array.from({ length: 7 }, (_, j) => { const u = j / 6 - 0.5; return P(u * mw, my + (0.25 - u * u) * smile * o.eye * 1.2); });
      stroke(pts, o.lips ?? o.ink, 4 * k);
    }
  }

  /** A stubby arm from a local shoulder, swinging by angle (0 hanging, + outward). */
  protected arm(paper: Paper, f: (p: V) => V, shoulder: V, side: number, len: number, w: number, fill: string, seed: number): void {
    const a = (side < 0 ? this.armLS.pos.x : this.armRS.pos.x) + Math.sin(this.t * 2 + seed) * 0.03;
    const dir = { x: side * Math.sin(a), y: Math.cos(a) };
    const elbow = { x: shoulder.x + dir.x * len * 0.55, y: shoulder.y + dir.y * len * 0.55 };
    const bend = side * 0.35;
    const d2 = { x: side * Math.sin(a + bend), y: Math.cos(a + bend) };
    const hand = { x: elbow.x + d2.x * len * 0.5, y: elbow.y + d2.y * len * 0.5 };
    paper.tube([f(shoulder), f(elbow), f(hand)], w, w * 0.8, fill, { seed, tear: 0.6 });
    paper.blob(Array.from({ length: 8 }, (_, j) => { const q = (j / 8) * Math.PI * 2; return f({ x: hand.x + Math.cos(q) * w * 0.75, y: hand.y + Math.sin(q) * w * 0.7 }); }), fill, { seed: seed + 1, tear: 0.5 });
  }

  /** Soot overlay inside the current sheet. */
  protected soot(paper: Paper, poly: V[]): void {
    if (this.burnt <= 0.01) return;
    paper.inside(() => paper.layer(this.burnt * 0.85, () => paper.piece(poly, '#17110f', { seed: this.seed + 900, tear: 2 })));
  }
}

export const roundRect = (x0: number, y0: number, x1: number, y1: number, r: number, n = 5): V[] => {
  const pts: V[] = [];
  const corner = (cx: number, cy: number, a0: number) => { for (let j = 0; j <= n; j++) { const a = a0 + (j / n) * Math.PI / 2; pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }); } };
  corner(x1 - r, y1 - r, 0); corner(x0 + r, y1 - r, Math.PI / 2); corner(x0 + r, y0 + r, Math.PI); corner(x1 - r, y0 + r, Math.PI * 1.5);
  return pts;
};
