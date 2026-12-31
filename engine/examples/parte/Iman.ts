import { type Paper, Spring, type V, circlePoly, clamp, hash, lerp, noise1, overshoot, smoothstep } from '../../src';

/** Who the weather magnet is: each one is a sticker cut from the same kind of vinyl paper. */
export type Kind = 'gotita' | 'copo' | 'rayo' | 'nubarron' | 'sol';

const BORDER = '#fbf7ec';

interface Look { surprise: number; happy: number; blush: number; brow: number; cool: number; love: number }

/**
 * A magnetic weather sticker on the TV map. It slides on the board (a spring pulling it to its
 * target, tilting with the acceleration), hops off and clacks back on (lift + squash), and acts with
 * its face: eyes that look and blink, a mouth that talks, brows, blush.
 */
export class Iman {
  readonly pos: Spring;
  target: V;
  look: V | null = null;
  /** 0…1, set every step by the scene from the voice timings. */
  talk = 0;
  shout = 0;
  whisper = 0;
  /** Expression intents, eased. */
  readonly face: Look = { surprise: 0, happy: 0, blush: 0, brow: 0, cool: 0, love: 0 };
  readonly want: Look = { surprise: 0, happy: 0, blush: 0, brow: 0, cool: 0, love: 0 };
  /** Extra scale (pop-in), eased with overshoot by the scene. */
  pop = 1;
  /** A paper turn: 1 facing right, −1 left; the eyes slide toward the facing. */
  private readonly eye = new Spring({ x: 0, y: 0 }, 140, 16);
  private readonly squash = new Spring({ x: 0, y: 0 }, 300, 11);
  private readonly tilt = new Spring({ x: 0, y: 0 }, 110, 8);
  private hopFrom: V | null = null;
  private hopTo: V = { x: 0, y: 0 };
  private hopT = 0;
  private hopLen = 0.5;
  private apex = 80;
  lift = 0;
  private landed = false;
  private time = 0;
  private prevVel = 0;

  constructor(readonly kind: Kind, at: V, readonly size: number, readonly seed: number) {
    this.pos = new Spring({ ...at }, 46, 11);
    this.target = { ...at };
  }

  get x(): number { return this.pos.pos.x; }
  get y(): number { return this.pos.pos.y - this.lift; }
  get airborne(): boolean { return this.hopFrom !== null; }

  slide(to: V): void { this.target = { ...to }; }

  hop(to: V, apex = 90, length = 0.5): void {
    this.hopFrom = { ...this.pos.pos };
    this.hopTo = { ...to };
    this.hopT = 0; this.hopLen = length; this.apex = apex;
    this.target = { ...to };
    this.squash.vel.x -= 7;
  }

  consumeLanding(): boolean { const l = this.landed; this.landed = false; return l; }

  update(dt: number, t: number): void {
    this.time = t;
    if (this.hopFrom) {
      this.hopT += dt;
      const u = clamp(this.hopT / this.hopLen);
      this.pos.pos = { x: lerp(this.hopFrom.x, this.hopTo.x, u), y: lerp(this.hopFrom.y, this.hopTo.y, u) };
      this.pos.vel = { x: 0, y: 0 };
      this.lift = 4 * this.apex * u * (1 - u);
      if (u >= 1) { this.hopFrom = null; this.lift = 0; this.squash.vel.x += 9; this.landed = true; }
    } else {
      this.pos.step(this.target, dt);
    }
    const vx = this.pos.vel.x, acc = (vx - this.prevVel) / Math.max(dt, 1e-4);
    this.prevVel = vx;
    this.tilt.vel.x += -acc * 0.00004;
    this.tilt.step({ x: vx * 0.0006, y: 0 }, dt);
    this.squash.step({ x: 0, y: 0 }, dt);
    const dir = this.look ? clamp((this.look.x - this.x) / 160, -1, 1) : 0;
    const dirY = this.look ? clamp((this.look.y - this.y) / 220, -1, 1) : 0;
    this.eye.step({ x: dir, y: dirY }, dt);
    const k = 1 - Math.exp(-9 * dt);
    for (const key of Object.keys(this.want) as (keyof Look)[]) this.face[key] += (this.want[key] - this.face[key]) * k;
  }

  /** Where a bubble or a particle should come from: top of the sticker. */
  top(): V { return { x: this.x, y: this.y - this.size * (this.kind === 'nubarron' ? 0.62 : 0.95) }; }

  draw(paper: Paper, lens: number): void {
    const g = paper.context, t = this.time, s = this.size;
    const shake = this.shout * 7;
    const sq = this.squash.pos.x * 0.06 + Math.sin(t * 2.1 + this.seed) * 0.012;
    const talkBob = this.talk * Math.abs(Math.sin(t * 17 + this.seed)) * 0.035;
    const grow = this.pop * (1 + this.shout * 0.1 - this.whisper * 0.04 + talkBob);
    const ox = shake * noise1(t * 30, this.seed), oy = shake * noise1(t * 31, this.seed + 7);
    const rot = this.tilt.pos.x + this.whisper * 0.12 * Math.sign((this.look?.x ?? this.x) - this.x) + (this.kind === 'rayo' ? 0.05 * Math.sin(t * 5) : 0);

    // flat shadow on the board, further away while the magnet is off it
    g.save();
    g.translate(this.pos.pos.x + 10 + this.lift * 0.25, this.pos.pos.y + 14 + this.lift * 0.15);
    g.fillStyle = `rgba(6, 20, 60, ${0.28 - Math.min(0.16, this.lift * 0.0012)})`;
    g.beginPath();
    g.ellipse(0, s * 0.1, s * (this.kind === 'nubarron' ? 1.25 : 0.85) * grow, s * 0.55 * grow, 0, 0, Math.PI * 2);
    g.filter = 'blur(10px)';
    g.fill();
    g.restore();

    g.save();
    g.translate(this.x + ox, this.y + oy);
    g.rotate(rot);
    g.scale(grow * (1 + sq), grow * (1 - sq));
    paper.sheet({ shadow: 7 + this.lift * 0.12, rim: { color: 'rgba(255,255,255,0.85)', width: 3 * lens }, shade: { color: 'rgba(20,30,70,0.22)', width: 8 * lens }, anchor: { x: this.seed * 13, y: 0 } }, () => {
      this.body(paper, 12);
      paper.inside(() => {
        this.body(paper, 0);
        this.markings(paper);
        this.drawFace(paper, lens);
      });
    });
    g.restore();
  }

  /** The silhouette, grown by `b` for the white vinyl border. */
  private body(paper: Paper, b: number): void {
    const s = this.size / 100, sd = this.seed;
    const border = b > 0;
    const fill = (c: string) => (border ? BORDER : c);
    switch (this.kind) {
      case 'gotita': {
        const C: [number, number, number][] = [[-48, 8, 38], [-8, -22, 50], [40, 2, 40], [2, 20, 44]];
        C.forEach(([x, y, r], i) => paper.piece(circlePoly({ x: x * s, y: y * s }, (r + b) * s), fill(i === 1 ? '#e8f4ff' : '#cfe6ff'), { seed: sd + i, tear: 1.2 }));
        for (let i = 0; i < 3; i++) this.drop(paper, { x: (-34 + i * 32) * s, y: (78 + (i % 2) * 16) * s }, (12 + b * 0.8) * s, fill('#4aa3ff'), sd + 10 + i);
        break;
      }
      case 'nubarron': {
        const C: [number, number, number][] = [[-92, 18, 58], [-40, -30, 72], [32, -42, 78], [94, 4, 60], [0, 30, 70], [-60, 40, 50], [62, 42, 52]];
        C.forEach(([x, y, r], i) => paper.piece(circlePoly({ x: x * s, y: y * s }, (r + b) * s, 34), fill(i === 2 || i === 1 ? '#8d97a8' : '#727d90'), { seed: sd + i, tear: 1.4 }));
        break;
      }
      case 'copo': {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
          const dir = { x: Math.cos(a), y: Math.sin(a) }, n = { x: -dir.y, y: dir.x };
          const w = (13 + b) * s, L = (92 + b) * s;
          paper.piece([
            { x: n.x * w, y: n.y * w }, { x: dir.x * L + n.x * w * 0.8, y: dir.y * L + n.y * w * 0.8 },
            { x: dir.x * (L + 12 * s), y: dir.y * (L + 12 * s) },
            { x: dir.x * L - n.x * w * 0.8, y: dir.y * L - n.y * w * 0.8 }, { x: -n.x * w, y: -n.y * w },
          ], fill('#e4f1ff'), { seed: sd + i, tear: 1 });
          for (const side of [-1, 1]) {
            const base = { x: dir.x * 58 * s, y: dir.y * 58 * s }, ang = a + side * 0.75;
            const tip = { x: base.x + Math.cos(ang) * (30 + b) * s, y: base.y + Math.sin(ang) * (30 + b) * s };
            paper.tube([base, tip], (9 + b) * s, (6 + b) * s, fill('#e4f1ff'), { seed: sd + 20 + i * 2 + side, tear: 0.8 });
          }
        }
        paper.piece(circlePoly({ x: 0, y: 0 }, (52 + b) * s, 36), fill('#f4f9ff'), { seed: sd + 40, tear: 1 });
        break;
      }
      case 'rayo': {
        const P: V[] = [[-18, -98], [46, -98], [14, -26], [52, -26], [-30, 104], [-8, 8], [-46, 8]].map(([x, y]) => ({ x: x * s, y: y * s }));
        const c = { x: 0, y: 0 };
        const grown = P.map(p => { const d = { x: p.x - c.x, y: p.y - c.y }, l = Math.hypot(d.x, d.y) || 1; return { x: p.x + (d.x / l) * b * s * 1.2, y: p.y + (d.y / l) * b * s * 1.2 }; });
        paper.piece(grown, fill('#ffd23f'), { seed: sd, tear: 0.9 });
        if (border) paper.piece(circlePoly({ x: 0, y: -40 * s }, (40 + b) * s), BORDER, { seed: sd + 3, tear: 0.8 });
        else paper.piece(circlePoly({ x: 0, y: -40 * s }, 40 * s), '#ffd23f', { seed: sd + 3, tear: 0.8 });
        break;
      }
      case 'sol': {
        const rays: V[] = [];
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2 + this.time * 0.25, r = (i % 2 === 0 ? 112 : 78) + b;
          rays.push({ x: Math.cos(a) * r * s, y: Math.sin(a) * r * s });
        }
        paper.piece(rays, fill('#ff9a1f'), { seed: sd, tear: 0.8 });
        paper.piece(circlePoly({ x: 0, y: 0 }, (72 + b) * s, 40), fill('#ffb72e'), { seed: sd + 1, tear: 0.9 });
        break;
      }
    }
  }

  private drop(paper: Paper, at: V, r: number, fill: string, seed: number): void {
    const pts: V[] = [];
    for (let i = 0; i <= 20; i++) {
      const a = (i / 20) * Math.PI * 2, k = Math.sin(a / 2) ** 3;
      pts.push({ x: at.x + Math.sin(a) * r * (0.35 + 0.65 * k), y: at.y - Math.cos(a) * r * 1.5 + r * 0.4 });
    }
    paper.piece(pts, fill, { seed, tear: 0.6 });
  }

  /** Tones and material cues inside the silhouette. */
  private markings(paper: Paper): void {
    const s = this.size / 100, sd = this.seed;
    switch (this.kind) {
      case 'gotita':
        paper.piece(circlePoly({ x: -14 * s, y: -46 * s }, 14 * s, 20, 26 * s), 'rgba(255,255,255,0.7)', { seed: sd + 30, tear: 0.8 });
        paper.piece(circlePoly({ x: 0, y: 56 * s }, 14 * s, 24, 70 * s), 'rgba(120,160,220,0.35)', { seed: sd + 31, tear: 0.8 });
        break;
      case 'nubarron':
        paper.piece(circlePoly({ x: 0, y: 92 * s }, 36 * s, 30, 150 * s), 'rgba(40,48,66,0.45)', { seed: sd + 30, tear: 1 });
        paper.piece(circlePoly({ x: 10 * s, y: -84 * s }, 18 * s, 24, 60 * s), 'rgba(200,210,225,0.55)', { seed: sd + 31, tear: 1 });
        break;
      case 'copo':
        paper.piece(circlePoly({ x: 0, y: 0 }, 30 * s, 6), 'rgba(170,150,230,0.0)', { seed: sd + 30, tear: 0 });
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
          paper.piece(circlePoly({ x: Math.cos(a) * 92 * s, y: Math.sin(a) * 92 * s }, 9 * s, 12), '#b9a6ec', { seed: sd + 31 + i, tear: 0.5 });
        }
        break;
      case 'rayo':
        paper.piece([{ x: 22 * s, y: -98 * s }, { x: 52 * s, y: -98 * s }, { x: 22 * s, y: -26 * s }, { x: 56 * s, y: -26 * s }, { x: -30 * s, y: 108 * s }, { x: 10 * s, y: -12 * s }], '#f5a623', { seed: sd + 30, tear: 0.6 });
        break;
      case 'sol':
        paper.piece(circlePoly({ x: -18 * s, y: -22 * s }, 40 * s, 24), 'rgba(255,230,140,0.7)', { seed: sd + 30, tear: 0.8 });
        break;
    }
  }

  private drawFace(paper: Paper, lens: number): void {
    const g = paper.context, s = this.size / 100, f = this.face, t = this.time;
    const F: Record<Kind, { y: number; gap: number; r: number }> = {
      gotita: { y: 0, gap: 30, r: 15 }, nubarron: { y: -6, gap: 44, r: 19 }, copo: { y: -8, gap: 22, r: 12 },
      rayo: { y: -46, gap: 16, r: 11 }, sol: { y: -10, gap: 28, r: 14 },
    };
    const { y, gap, r } = F[this.kind];
    const ex = this.eye.pos.x * 7 * s, ey = this.eye.pos.y * 5 * s;
    const blinkT = (t * 0.37 + hash(this.seed) * 3) % 3.1;
    const lid = blinkT < 0.12 ? 0.1 : 1;
    const er = r * s * (1 + f.surprise * 0.35);
    g.save();
    g.lineCap = 'round';
    for (const side of [-1, 1]) {
      const cx = side * gap * s + ex * 0.4, cy = y * s + ey * 0.3;
      if (f.happy > 0.5 || f.love > 0.5) {
        if (f.love > 0.5) {
          heart(g, { x: cx, y: cy }, er * 1.1, '#ff3f7f');
        } else {
          g.strokeStyle = '#2b2140'; g.lineWidth = 4.5 * s;
          g.beginPath(); g.arc(cx, cy + er * 0.3, er * 0.8, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
        }
        continue;
      }
      g.fillStyle = '#ffffff';
      g.beginPath(); g.ellipse(cx, cy, er * 0.92, er * 1.15 * lid, 0, 0, Math.PI * 2); g.fill();
      if (lid > 0.5) {
        const ix = cx + ex, iy = cy + ey + er * 0.1, ir = er * 0.6;
        g.fillStyle = '#2b2140';
        g.beginPath(); g.arc(ix, iy, ir, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#5a4a8a';
        g.beginPath(); g.arc(ix, iy + ir * 0.35, ir * 0.55, 0, Math.PI); g.fill();
        g.fillStyle = '#ffffff';
        g.beginPath(); g.arc(ix - ir * 0.35, iy - ir * 0.4, ir * 0.32, 0, Math.PI * 2); g.fill();
      }
      g.strokeStyle = '#2b2140'; g.lineWidth = 3 * s;
      g.beginPath(); g.ellipse(cx, cy, er * 0.92, er * 1.15 * lid, 0, Math.PI * 1.12, Math.PI * 1.88); g.stroke();
      // brows: −1 knitted/angry … 1 raised
      const by = cy - er * 1.5 - f.brow * 6 * s - f.surprise * 6 * s;
      const tiltB = -side * f.brow * 0.25 + side * 0.18 * Math.min(0, f.brow);
      g.lineWidth = (this.kind === 'nubarron' ? 9 : 4.5) * s;
      g.strokeStyle = this.kind === 'nubarron' ? '#3a4252' : '#2b2140';
      g.beginPath();
      g.moveTo(cx - er * 0.9, by + Math.sin(tiltB) * er * 0.9 * -side);
      g.lineTo(cx + er * 0.9, by - Math.sin(tiltB) * er * 0.9 * -side);
      g.stroke();
    }
    // glasses: grandma snowflake wears round ones; the sun gets sunglasses on her holiday
    if (this.kind === 'copo') {
      g.strokeStyle = '#7a5bc4'; g.lineWidth = 3.2 * s;
      for (const side of [-1, 1]) { g.beginPath(); g.arc(side * gap * s, y * s, er * 1.35, 0, Math.PI * 2); g.stroke(); }
      g.beginPath(); g.moveTo(-gap * s + er * 1.35, y * s); g.lineTo(gap * s - er * 1.35, y * s); g.stroke();
    }
    if (this.kind === 'sol' && f.cool > 0.02) {
      g.save();
      g.globalAlpha = clamp(f.cool * 1.5);
      g.translate(0, -(1 - f.cool) * 60 * s);
      g.fillStyle = '#1d1430';
      for (const side of [-1, 1]) { g.beginPath(); g.roundRect(side * gap * s - 22 * s, y * s - 15 * s, 44 * s, 30 * s, 10 * s); g.fill(); }
      g.fillRect(-gap * s + 18 * s, y * s - 8 * s, (gap * 2 - 36) * s, 5 * s);
      g.fillStyle = 'rgba(255,255,255,0.5)';
      for (const side of [-1, 1]) { g.beginPath(); g.roundRect(side * gap * s - 14 * s, y * s - 10 * s, 10 * s, 7 * s, 3 * s); g.fill(); }
      g.restore();
    }
    // cheeks
    const blush = 0.25 + f.blush * 0.6;
    g.fillStyle = `rgba(255, 90, 140, ${blush})`;
    for (const side of [-1, 1]) { g.beginPath(); g.ellipse(side * (gap + r * 0.9) * s, (y + r * 1.5) * s, r * 0.75 * s, r * 0.45 * s, 0, 0, Math.PI * 2); g.fill(); }
    // mouth
    const my = (y + r * 2.1) * s, talk = this.talk * (0.45 + 0.55 * Math.abs(Math.sin(t * 15 + this.seed * 2)));
    const open = Math.max(talk, f.surprise * 0.7, this.shout * 0.8);
    const mw = (this.kind === 'nubarron' ? 26 : 16) * s;
    if (open > 0.08) {
      g.fillStyle = '#3a1630';
      g.beginPath(); g.ellipse(0, my, mw * (0.8 + this.shout * 0.3), mw * open * 0.9, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ff7a9a';
      g.beginPath(); g.ellipse(0, my + mw * open * 0.45, mw * 0.5, mw * open * 0.35, 0, 0, Math.PI * 2); g.fill();
    } else {
      g.strokeStyle = '#3a1630'; g.lineWidth = 3.5 * s;
      g.beginPath(); g.arc(0, my - mw * 0.6, mw * 0.8, Math.PI * (0.2 + f.brow * -0.05), Math.PI * 0.8); g.stroke();
    }
    if (this.kind === 'nubarron') {
      // moustache, on top of the mouth
      g.fillStyle = '#3e4552';
      for (const side of [-1, 1]) {
        g.beginPath();
        g.ellipse(side * 18 * s, my - 14 * s, 22 * s, 10 * s, side * 0.25, 0, Math.PI * 2);
        g.fill();
      }
    }
    void lens; void smoothstep; void overshoot;
    g.restore();
  }
}

/** A plain heart path, filled (love eyes, bubbles, falling snow-hearts). */
export function heart(g: CanvasRenderingContext2D, c: V, r: number, color: string): void {
  g.save();
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(c.x, c.y + r * 0.9);
  g.bezierCurveTo(c.x - r * 1.4, c.y - r * 0.1, c.x - r * 0.7, c.y - r * 1.2, c.x, c.y - r * 0.45);
  g.bezierCurveTo(c.x + r * 0.7, c.y - r * 1.2, c.x + r * 1.4, c.y - r * 0.1, c.x, c.y + r * 0.9);
  g.fill();
  g.restore();
}
