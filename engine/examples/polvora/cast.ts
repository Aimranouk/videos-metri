import { Paper, Strand, World, clamp, noise1, smooth, type V } from '../../src';
import { Toy, roundRect } from './Toy';

const RIM = 'rgba(190,225,255,0.85)';
const SHADE = 'rgba(8,4,30,0.42)';
const INK = '#1a0f2a';

const ell = (cx: number, cy: number, rx: number, ry: number, n = 20): V[] => Array.from({ length: n }, (_, j) => { const a = (j / n) * Math.PI * 2; return { x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry }; });

function fuse(world: World, toy: Toy, base: V, dir: V, n: number, seg: number, curl: number): Strand {
  const rest: V[] = [];
  let p = { ...base }, a = Math.atan2(dir.y, dir.x);
  for (let i = 0; i < n; i++) { rest.push({ ...p }); a += curl; p = { x: p.x + Math.cos(a) * seg, y: p.y + Math.sin(a) * seg }; }
  return new Strand(world, () => toy.frame(), rest, { hold: 260, drag: 0.06, bend: 0.6, gravity: 0.4, falloff: 0.5 });
}

function drawFuse(paper: Paper, s: Strand, lens: number, burnt: number, lit: number, t: number): void {
  const pts = s.pts.map(p => ({ x: p.x, y: p.y }));
  const keep = Math.max(2, Math.round(pts.length * (1 - burnt * 0.75)));
  const vis = pts.slice(0, keep);
  paper.line(vis, '#3b2414', 9 * lens);
  paper.line(vis, burnt > 0.5 ? '#2a2420' : '#c99a4a', 5 * lens);
  if (lit > 0) {
    const tip = vis[vis.length - 1], ctx = paper.context;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const r = (16 + 6 * Math.abs(noise1(t * 20, 5))) * lit;
    const g = ctx.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, r * 2.4);
    g.addColorStop(0, 'rgba(255,240,180,1)'); g.addColorStop(0.3, 'rgba(255,170,60,0.7)'); g.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(tip.x, tip.y, r * 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

/** The little red petardo who screams first. */
export class Chispi extends Toy {
  readonly fuse: Strand;
  fuseLit = 0; fuseBurnt = 0; popped = 0;
  constructor(world: World, x: number, floor: number) {
    super(x, floor, 11, [1.4, 4.6, 9.9, 13.1, 17.4, 21.2, 27.9, 30.6, 33.0]);
    this.fuse = fuse(world, this, { x: 0, y: -176 }, { x: 0.15, y: -1 }, 6, 13, 0.32);
  }
  draw(paper: Paper): void {
    if (!this.visible) return;
    const f = this.frame(), k = this.lens;
    drawFuse(paper, this.fuse, k, this.fuseBurnt, this.fuseLit, this.t);
    const body = roundRect(-58, -178, 58, 0, 22).map(f);
    paper.sheet({ shadow: 10, rim: { color: RIM, width: 3.5 * k }, shade: { color: SHADE, width: 12 * k }, anchor: f({ x: 0, y: 0 }) }, () => {
      this.arm(paper, f, { x: -50, y: -78 }, -1, 62, 17, '#d8262e', 13);
      this.arm(paper, f, { x: 50, y: -78 }, 1, 62, 17, '#d8262e', 15);
      paper.piece(body, '#ec2f3a', { seed: 12, tear: 1 });
      paper.blob(ell(0, -176, 52, 12).map(f), '#ffd34d', { seed: 14, tear: 0.6 });
      paper.inside(() => {
        paper.piece([{ x: -70, y: -40 }, { x: 70, y: -40 }, { x: 70, y: -14 }, { x: -70, y: -14 }].map(f), '#fff1d6', { seed: 16, tear: 0.8 });
        for (let j = 0; j < 4; j++) { const cx = -42 + j * 28; paper.piece(star(cx, -27, 8).map(f), '#2bd9f0', { seed: 17 + j, tear: 0.3 }); }
        paper.piece([{ x: -70, y: -178 }, { x: -36, y: -178 }, { x: -36, y: 0 }, { x: -70, y: 0 }].map(f), 'rgba(120,0,30,0.25)', { seed: 22, tear: 0.4 });
        paper.piece([{ x: 22, y: -170 }, { x: 34, y: -170 }, { x: 34, y: -50 }, { x: 22, y: -50 }].map(f), 'rgba(255,255,255,0.18)', { seed: 23, tear: 0.4 });
        this.face(paper, f, { x: 0, y: -112 }, { gap: 25, eye: 17, skin: '#ec2f3a', ink: INK, iris: '#2a7bd8', cheek: '#ff8fa0', mouthW: 32 });
        if (this.popped > 0) paper.layer(this.popped * 0.8, () => paper.piece(roundRect(-70, -190, 70, -60, 20).map(f), '#2a1a1a', { seed: 25, tear: 2.4 }));
      });
    });
  }
}

/** Doña Traca: a coiled string of firecrackers, glasses and pearls; whispers everything. */
export class Traca extends Toy {
  readonly fuse: Strand;
  fuseLit = 0;
  constructor(world: World, x: number, floor: number) {
    super(x, floor, 31, [2.9, 6.3, 11.8, 16.4, 20.1, 23.6]);
    this.fuse = fuse(world, this, { x: 30, y: -205 }, { x: 0.6, y: -0.8 }, 6, 12, -0.38);
  }
  draw(paper: Paper): void {
    if (!this.visible) return;
    const f = this.frame(), k = this.lens;
    drawFuse(paper, this.fuse, k, 0, this.fuseLit, this.t);
    const dome = smooth([{ x: -98, y: 0 }, { x: -102, y: -70 }, { x: -86, y: -150 }, { x: -40, y: -200 }, { x: 20, y: -212 }, { x: 74, y: -178 }, { x: 98, y: -96 }, { x: 100, y: 0 }], 6);
    paper.sheet({ shadow: 10, rim: { color: RIM, width: 3.5 * k }, shade: { color: SHADE, width: 13 * k }, anchor: f({ x: 0, y: 0 }) }, () => {
      this.arm(paper, f, { x: -86, y: -92 }, -1, 70, 18, '#a3248f', 33);
      this.arm(paper, f, { x: 86, y: -92 }, 1, 70, 18, '#a3248f', 35);
      paper.piece(dome.map(f), '#c42aa8', { seed: 32, tear: 1.2 });
      paper.inside(() => {
        // coil bands: the string of little crackers wound round her
        for (let j = 0; j < 6; j++) {
          const y = -18 - j * 33, w = 104 - Math.max(0, j - 2) * 12;
          const band: V[] = [];
          for (let q = 0; q <= 12; q++) { const u = q / 12; band.push({ x: -w + u * 2 * w, y: y + Math.sin(u * Math.PI) * 6 }); }
          paper.line(band.map(f), 'rgba(60,0,60,0.45)', 3.5 * k);
          for (let q = 0; q < 7; q++) { const cx = -w + (q + 0.5) * (2 * w / 7) + (j % 2) * 8; paper.piece(roundRect(cx - 7, y - 26, cx + 7, y - 4, 4, 2).map(f), j % 2 ? '#ff4d6d' : '#ff7a3a', { seed: 40 + j * 9 + q, tear: 0.4 }); }
        }
        paper.piece(roundRect(-60, -170, 60, -70, 40).map(f), '#d84bbd', { seed: 38, tear: 0.8 });
        // pearls
        for (let q = 0; q < 9; q++) { const u = q / 8, x = -56 + u * 112, y = -62 + Math.sin(u * Math.PI) * 18; paper.piece(ell(x, y, 7, 7, 10).map(f), '#fff6e0', { seed: 70 + q, tear: 0.2 }); }
        this.face(paper, f, { x: 0, y: -128 }, { gap: 27, eye: 15, skin: '#d84bbd', ink: INK, iris: '#2f8f4e', lips: '#7a0f4f', cheek: '#ff9ad5', mouthW: 30 });
        // round gold glasses
        const ctx = paper.context;
        ctx.save(); ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 4.5 * k;
        for (const s of [-1, 1]) { const pts = ell(s * 27, -128, 23, 21, 24).map(f); ctx.beginPath(); pts.forEach((p, n) => (n ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.stroke(); }
        const a = f({ x: -5, y: -132 }), b = f({ x: 5, y: -132 }); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.restore();
      });
    });
  }
}

/** Rubén, the rocket: tall, cyan, proud and jealous. */
export class Ruben extends Toy {
  readonly fuse: Strand;
  fuseLit = 0; flame = 0;
  constructor(world: World, x: number, floor: number) {
    super(x, floor, 51, [1.9, 5.5, 9.2, 12.6, 14.9, 19.8, 22.4]);
    this.fuse = fuse(world, this, { x: 56, y: -40 }, { x: 1, y: 0.1 }, 6, 11, 0.3);
  }
  draw(paper: Paper): void {
    if (!this.visible) return;
    const f = this.frame(), k = this.lens;
    if (this.flame > 0) this.drawFlame(paper, f);
    drawFuse(paper, this.fuse, k, 0, this.fuseLit, this.t);
    paper.sheet({ shadow: 10, rim: { color: RIM, width: 3.5 * k }, shade: { color: SHADE, width: 12 * k }, anchor: f({ x: 0, y: 0 }) }, () => {
      // stick
      paper.piece([{ x: -8, y: 120 }, { x: 8, y: 120 }, { x: 8, y: -10 }, { x: -8, y: -10 }].map(f), '#c98d4e', { seed: 52, tear: 0.4 });
      // fins
      paper.piece([{ x: -52, y: -110 }, { x: -96, y: -10 }, { x: -96, y: 20 }, { x: -50, y: -14 }].map(f), '#ff2e88', { seed: 53, tear: 0.6 });
      paper.piece([{ x: 52, y: -110 }, { x: 96, y: -10 }, { x: 96, y: 20 }, { x: 50, y: -14 }].map(f), '#ff2e88', { seed: 54, tear: 0.6 });
      this.arm(paper, f, { x: -50, y: -170 }, -1, 70, 17, '#13a9c9', 55);
      this.arm(paper, f, { x: 50, y: -170 }, 1, 70, 17, '#13a9c9', 57);
      paper.piece(roundRect(-54, -330, 54, -6, 14).map(f), '#19c9e8', { seed: 58, tear: 1 });
      paper.blob(smooth([{ x: -56, y: -322 }, { x: -40, y: -380 }, { x: 0, y: -440 }, { x: 40, y: -380 }, { x: 56, y: -322 }], 5).map(f), '#ff2e88', { seed: 59, tear: 0.8 });
      paper.inside(() => {
        paper.piece([{ x: -70, y: -100 }, { x: 70, y: -100 }, { x: 70, y: -64 }, { x: -70, y: -64 }].map(f), '#fff1d6', { seed: 60, tear: 0.6 });
        for (let j = 0; j < 3; j++) paper.piece(star(-30 + j * 30, -82, 9).map(f), '#ff2e88', { seed: 61 + j, tear: 0.3 });
        paper.piece([{ x: -70, y: -330 }, { x: -34, y: -330 }, { x: -34, y: 0 }, { x: -70, y: 0 }].map(f), 'rgba(0,40,90,0.25)', { seed: 65, tear: 0.4 });
        paper.piece([{ x: 22, y: -320 }, { x: 33, y: -320 }, { x: 33, y: -120 }, { x: 22, y: -120 }].map(f), 'rgba(255,255,255,0.2)', { seed: 66, tear: 0.4 });
        this.face(paper, f, { x: 0, y: -240 }, { gap: 24, eye: 15, skin: '#19c9e8', ink: INK, iris: '#7a3cc8', mouthW: 30 });
        // a proud little moustache
        const m: V[] = smooth([{ x: -34, y: -198 }, { x: -18, y: -210 }, { x: 0, y: -204 }, { x: 18, y: -210 }, { x: 34, y: -198 }, { x: 18, y: -200 }, { x: 0, y: -196 }, { x: -18, y: -200 }], 3);
        paper.piece(m.map(f), '#2a1a3a', { seed: 67, tear: 0.4 });
      });
    });
  }
  private drawFlame(paper: Paper, f: (p: V) => V): void {
    const ctx = paper.context, b = f({ x: 0, y: 30 });
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const L = 150 * this.flame * (0.85 + 0.15 * noise1(this.t * 25, 9));
    const g = ctx.createRadialGradient(b.x, b.y + L * 0.3, 0, b.x, b.y + L * 0.3, L);
    g.addColorStop(0, 'rgba(255,250,210,1)'); g.addColorStop(0.35, 'rgba(255,180,60,0.85)'); g.addColorStop(1, 'rgba(255,60,30,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(b.x, b.y + L * 0.45, L * 0.32, L * 0.75, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

/** Estela, the sparkler: a thin wire with a glittery silver coat. */
export class Estela extends Toy {
  burn = 0;      // 0…1 how much of the coat has burnt down
  lit = 0;
  constructor(x: number, floor: number) { super(x, floor, 71, [3.2, 7.7, 12.2, 16.9, 19.6, 21.8]); }
  get coatTop(): number { return -420 + this.burn * 110; }
  get tip(): V { return this.frame()({ x: 0, y: this.coatTop - 4 }); }
  draw(paper: Paper): void {
    if (!this.visible) return;
    const f = this.frame(), k = this.lens, top = this.coatTop;
    const silver = this.burnt > 0.5 ? '#8f8a9e' : '#c9cbe0';
    paper.sheet({ shadow: 9, rim: { color: RIM, width: 3.2 * k }, shade: { color: SHADE, width: 11 * k }, anchor: f({ x: 0, y: 0 }) }, () => {
      paper.piece([{ x: -6, y: 0 }, { x: 6, y: 0 }, { x: 5, y: top + 10 }, { x: -5, y: top + 10 }].map(f), '#8a8ea6', { seed: 72, tear: 0.3 });
      this.arm(paper, f, { x: -36, y: top + 150 }, -1, 66, 14, '#b3b6d0', 73);
      this.arm(paper, f, { x: 36, y: top + 150 }, 1, 66, 14, '#b3b6d0', 75);
      // bumpy glitter coat
      const coat: V[] = [];
      const bottom = -200;
      for (let j = 0; j <= 12; j++) { const u = j / 12, y = bottom + (top - bottom) * u; coat.push({ x: 40 + noise1(j * 1.7, 4) * 4 - (u > 0.9 ? (u - 0.9) * 120 : 0), y }); }
      for (let j = 12; j >= 0; j--) { const u = j / 12, y = bottom + (top - bottom) * u; coat.push({ x: -40 - noise1(j * 1.3, 8) * 4 + (u > 0.9 ? (u - 0.9) * 120 : 0), y }); }
      paper.piece(coat.map(f), silver, { seed: 76, tear: 1.4 });
      paper.inside(() => {
        // glitter specks
        const ctx = paper.context;
        for (let j = 0; j < 46; j++) {
          const u = ((j * 0.618) % 1), x = -34 + ((j * 0.371) % 1) * 68, y = bottom + (top - bottom) * u;
          const p = f({ x, y }), tw = 0.5 + 0.5 * Math.sin(this.t * 6 + j * 2.1);
          ctx.fillStyle = j % 3 === 0 ? `rgba(255,120,220,${0.5 + 0.4 * tw})` : `rgba(255,255,255,${0.35 + 0.5 * tw})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, (2 + (j % 3)) * k, 0, Math.PI * 2); ctx.fill();
        }
        paper.piece([{ x: -50, y: bottom }, { x: -18, y: bottom }, { x: -18, y: top }, { x: -50, y: top }].map(f), 'rgba(40,20,80,0.25)', { seed: 77, tear: 0.4 });
        this.face(paper, f, { x: 0, y: top + 92 }, { gap: 17, eye: 12, skin: silver, ink: INK, iris: '#d61f8a', lashes: true, lips: '#e0217a', cheek: '#ff7ac8', mouthW: 22 });
      });
      // a little paper tiara on the tip (only before she burns)
      if (this.burn < 0.05) paper.piece([{ x: -26, y: top + 4 }, { x: -20, y: top - 26 }, { x: -8, y: top - 6 }, { x: 0, y: top - 34 }, { x: 8, y: top - 6 }, { x: 20, y: top - 26 }, { x: 26, y: top + 4 }].map(f), '#ff2e88', { seed: 78, tear: 0.4 });
    });
    if (this.lit > 0) {
      const tip = this.tip, ctx = paper.context;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const r = (70 + 20 * noise1(this.t * 18, 2)) * this.lit;
      const g = ctx.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, r);
      g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(0.25, 'rgba(255,230,150,0.8)'); g.addColorStop(1, 'rgba(255,150,60,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(tip.x, tip.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
}

/** Fosfi, the match: a wooden stick with a red head that can only burn once. */
export class Fosfi extends Toy {
  flame = 0;     // 0…1
  curl = 0;      // burnt stick bending
  constructor(x: number, floor: number) { super(x, floor, 91, [2.4, 6.9, 10.8, 15.1, 18.6, 25.9, 30.2, 33.6]); }
  /** Head center in world. */
  get head(): V { return this.stickFrame()({ x: 0, y: -350 }); }
  private stickFrame(): (p: V) => V {
    const f = this.frame(), c = this.curl;
    return p => {
      const u = clamp(-p.y / 380), a = c * u * u * 1.2;
      const bx = c * -70 * u * u * u, q = { x: p.x * Math.cos(a) + bx, y: p.y + Math.abs(p.x) * 0 + c * 40 * u * u };
      return f(q);
    };
  }
  draw(paper: Paper): void {
    if (!this.visible) return;
    const f = this.stickFrame(), k = this.lens;
    const wood = '#e6b979', b = this.burnt;
    paper.sheet({ shadow: 9, rim: { color: RIM, width: 3.2 * k }, shade: { color: SHADE, width: 11 * k }, anchor: f({ x: 0, y: 0 }) }, () => {
      this.arm(paper, f, { x: -30, y: -170 }, -1, 64, 14, '#d9a463', 93);
      this.arm(paper, f, { x: 30, y: -170 }, 1, 64, 14, '#d9a463', 95);
      const stick: V[] = [];
      for (let j = 0; j <= 10; j++) stick.push({ x: 31, y: -j * 32 });
      for (let j = 10; j >= 0; j--) stick.push({ x: -31, y: -j * 32 });
      paper.piece(stick.map(f), wood, { seed: 96, tear: 0.6 });
      paper.blob(ell(0, -355, 46, 40, 14).map(f), b > 0.5 ? '#231a18' : '#e22a24', { seed: 97, tear: 0.8 });
      paper.inside(() => {
        // wood grain
        for (let j = 0; j < 4; j++) { const x = -18 + j * 12; paper.line([{ x, y: -10 }, { x: x + 3, y: -140 }, { x: x - 2, y: -300 }].map(f), 'rgba(140,80,30,0.35)', 2 * k); }
        paper.piece([{ x: -40, y: 0 }, { x: -14, y: 0 }, { x: -14, y: -320 }, { x: -40, y: -320 }].map(f), 'rgba(90,40,10,0.22)', { seed: 98, tear: 0.4 });
        paper.piece(ell(14, -368, 16, 10, 10).map(f), b > 0.5 ? 'rgba(90,80,80,0.4)' : 'rgba(255,190,170,0.5)', { seed: 99, tear: 0.3 });
        if (b > 0) paper.layer(b * 0.9, () => paper.piece([{ x: -40, y: -400 }, { x: 40, y: -400 }, { x: 40, y: -150 + noise1(3, 1) * 10 }, { x: 0, y: -120 }, { x: -40, y: -160 }].map(f), '#1d1512', { seed: 100, tear: 2.2 }));
        this.face(paper, f, { x: 0, y: -250 }, { gap: 15, eye: 11, skin: wood, ink: INK, iris: '#3b6fd6', cheek: '#ff9a7a', mouthW: 20 });
      });
    });
  }
}

function star(cx: number, cy: number, r: number): V[] {
  return Array.from({ length: 10 }, (_, j) => { const a = -Math.PI / 2 + (j / 10) * Math.PI * 2, rr = j % 2 ? r * 0.45 : r; return { x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr }; });
}
