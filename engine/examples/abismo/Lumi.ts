import { type Paper, type V, Spring, Strand, type World, noise1 } from '../../src';
import { type F, P, circ, eye, frameOf, glow, heartPts } from './kit';

/**
 * Lumi, the deep-sea angler: a round plum body, a huge underbite with needle teeth, lashes, and a
 * lantern on a stalk that glows pink (and turns into a heart). Tito, the tiny male, is fused to her belly.
 */
export class Lumi {
  readonly at: Spring;
  T: F;
  s = 1.25;
  facing = -1;
  target: V;
  mouth = 0;
  open = 1;
  shout = 0;
  blush = 0;
  heart = 0;
  /** 0 = hidden deep in the cave, 1 = out. */
  out = 0;
  look: V = { x: 0.6, y: 0 };
  tito = { mouth: 0, wave: 0, open: 1, look: { x: 0, y: -0.6 } as V };
  private readonly lure: Strand;
  private readonly squash = new Spring({ x: 0, y: 0 }, 150, 8);
  private finPhase = 0;
  private t = 0;

  constructor(world: World, home: V) {
    this.at = new Spring({ ...home }, 26, 7.5);
    this.target = { ...home };
    this.T = frameOf(home, this.s, 0, this.facing);
    const rest: V[] = [];
    for (let i = 0; i < 9; i++) {
      const u = i / 8, a = -Math.PI / 2 + u * 2.3;
      rest.push({ x: 40 + Math.cos(a) * 110 * Math.sqrt(u) + u * 40, y: -150 + Math.sin(a) * 90 * u - u * 30 });
    }
    rest[0] = { x: 40, y: -150 };
    this.lure = new Strand(world, () => this.T, rest, { hold: 160, drag: 0.05, bend: 0.6, gravity: 0.25, falloff: 0.45 });
  }

  kick(a: number): void { this.squash.vel.x += a; }

  update(dt: number, t: number): void {
    this.t = t;
    this.finPhase += dt * (4 + this.shout * 8);
    this.at.step({ x: this.target.x + noise1(t * 0.3, 61) * 8, y: this.target.y + Math.sin(t * 1.3) * 9 }, dt);
    this.squash.step({ x: 0, y: 0 }, dt);
    const sq = this.squash.pos.x * 0.03 + this.shout * 0.06;
    const sc = this.s * (0.72 + this.out * 0.28);
    this.T = frameOf(this.at.pos, sc, noise1(t * 0.45, 62) * 0.05 + (this.at.vel.x / 1200) * 0.2, this.facing * (1 + sq * 0.5), 1 - sq);
  }

  /** World position of the lantern bulb. */
  bulb(): V { const p = this.lure.pts; return { x: p[p.length - 1].x, y: p[p.length - 1].y }; }
  titoAt(): V { return this.T({ x: -6, y: 150 }); }
  face(): V { return this.T({ x: 60, y: -40 }); }

  drawGlow(ctx: CanvasRenderingContext2D, a = 1): void {
    const b = this.bulb(), pulse = 0.85 + Math.sin(this.t * 3.1) * 0.08 + this.shout * 0.3;
    glow(ctx, b, 330 * pulse, '255,80,170', 0.55 * a);
    glow(ctx, b, 90 * pulse, '255,200,235', 0.8 * a);
  }

  draw(paper: Paper, lens: number): void {
    const f = this.T, s = this.s, m = this.mouth, sh = this.shout, ph = this.finPhase;
    const jaw = Math.min(1, m * 1.1 + sh * 0.5);
    // far pectoral + tail
    paper.sheet({ shadow: 4, rim: { color: '#ff9bd0', width: 2 * lens }, texture: 0.2 }, () => {
      paper.blob(P(f, [[-150, 0], [-230, -60 + Math.sin(ph) * 14], [-250, 10], [-228, 70 - Math.sin(ph) * 14], [-150, 40]]), '#2a1838', { seed: 600, tear: 1.2 });
    });
    // lure stalk
    const lp = this.lure.pts.map(p => ({ x: p.x, y: p.y }));
    paper.sheet({ shadow: 5, rim: { color: '#ffc0e0', width: 2 * lens } }, () => {
      paper.ribbon(lp, u => (8 - u * 5) * s, '#3d2450', { seed: 601, tear: 0.3 });
    });
    // body
    paper.sheet({ shadow: 16, rim: { color: '#ff9ad6', width: 5 * lens }, shade: { color: 'rgba(5,0,15,0.45)', width: 18 * lens }, anchor: this.at.pos }, () => {
      paper.blob(P(f, [[-160, 10], [-140, -90], [-70, -160], [30, -168], [110, -120], [150, -50], [168, 10 + jaw * 20], [176, 60 + jaw * 40], [130, 120 + jaw * 20], [40, 158], [-60, 150], [-130, 90]]), '#3e2458', { seed: 610, tear: 1.5 });
      // dorsal spikes
      paper.blob(P(f, [[-90, -132], [-80, -186], [-56, -150], [-40, -200], [-20, -160], [-2, -190], [10, -162]]), '#4b2c6a', { seed: 611, tear: 0.8 });
      paper.inside(() => {
        // belly
        paper.blob(P(f, [[-120, 70], [-40, 40], [60, 50], [140, 90], [120, 150], [0, 170], [-110, 140]]), '#6c4a86', { seed: 612, tear: 1.2 });
        // speckles
        for (let i = 0; i < 12; i++) {
          const x = -120 + ((i * 53) % 220), y = -120 + ((i * 37) % 150);
          paper.blob(circ(f, x, y, 4 + (i % 3) * 2), 'rgba(160,120,230,0.55)', { seed: 620 + i, tear: 0.3 });
        }
        // mouth: dark cavity with tongue
        const top = 22 - jaw * 6, bot = 56 + jaw * 70;
        paper.blob(P(f, [[60, top], [120, top - 14], [178, 4], [184, bot * 0.6], [150, bot], [90, bot - 10], [56, (top + bot) / 2]]), '#12061c', { seed: 630, tear: 0.6 });
        if (jaw > 0.15) paper.blob(P(f, [[90, bot - 16], [140, bot - 28], [160, bot - 6], [110, bot]]), '#ff6f9a', { seed: 631, tear: 0.4 });
        // needle teeth (upper and lower)
        for (let i = 0; i < 6; i++) {
          const x = 72 + i * 19;
          const yT = top - 12 + i * 2.6;
          paper.piece(P(f, [[x - 5, yT], [x + 5, yT], [x + 1, yT + 16 + (i % 2) * 6]]), '#fff6fb', { seed: 640 + i, tear: 0 });
          const yB = bot - 6 - i * 3;
          paper.piece(P(f, [[x - 5, yB], [x + 5, yB], [x - 1, yB - 18 - (i % 2) * 8]]), '#fff6fb', { seed: 650 + i, tear: 0 });
        }
        // blush
        paper.blob(circ(f, 74, -6, 22, 13), `rgba(255,90,170,${0.35 + this.blush * 0.5})`, { seed: 660, tear: 0.5 });
        eye(paper, f, s, { x: 64, y: -64 }, 23 + sh * 6, { iris: '#ff4fa8', open: this.open * (1 + sh * 0.25), look: this.look, lashes: true, lid: '#12061c' });
        // brow
        paper.line(P(f, [[40, -98 - sh * 14], [70, -104 - sh * 18], [92, -96 - sh * 10]]), '#12061c', 5 * s * lens);
      });
    });
    // near pectoral fin (fans) — waves around Tito at the end
    paper.sheet({ shadow: 8, rim: { color: '#ffb3dc', width: 3 * lens } }, () => {
      const w = Math.sin(ph) * 12;
      paper.blob(P(f, [[-40, 40], [-110, 10 + w], [-128, 60], [-104, 104 - w], [-40, 80]]), '#5a3878', { seed: 670, tear: 1 });
      paper.inside(() => {
        for (let i = 0; i < 4; i++) paper.line(P(f, [[-44, 60], [-112 + i * 4, 22 + i * 26 + w * (1 - i / 3)]]), 'rgba(255,170,220,0.45)', 2.5 * s * lens);
      });
    });
    this.drawTito(paper, lens);
    // lantern bulb
    const b = this.bulb(), r = 22 * s * (1 + sh * 0.2);
    const lantern = this.heart > 0.5
      ? heartPts(0, 0, 30).map(([x, y]) => ({ x: b.x + x * s * (0.8 + this.heart * 0.4), y: b.y + y * s * (0.8 + this.heart * 0.4) }))
      : circ(p => ({ x: b.x + p.x, y: b.y + p.y }), 0, 0, r);
    paper.sheet({ shadow: 0, rim: { color: '#ffffff', width: 3 * lens }, edge: false }, () => {
      paper.blob(lantern, '#ff8fcf', { seed: 680, tear: 0.4 });
      paper.inside(() => paper.blob(circ(p => ({ x: b.x + p.x, y: b.y + p.y }), -r * 0.25, -r * 0.3, r * 0.45), '#fff0fa', { seed: 681, tear: 0.2 }));
    });
  }

  private drawTito(paper: Paper, lens: number): void {
    const base = this.T({ x: -6, y: 150 }), k = this.s * 0.9, o = this.tito;
    const f = frameOf(base, k, 0.25, -1);
    paper.sheet({ shadow: 6, rim: { color: '#fff1d6', width: 2.5 * lens }, shade: { color: 'rgba(60,30,10,0.3)', width: 6 * lens } }, () => {
      paper.blob(P(f, [[-40, -6], [-30, -30], [0, -36], [34, -24], [44, 0], [30, 26], [0, 32], [-30, 24]]), '#d3a97c', { seed: 700, tear: 0.7 });
      // tail
      paper.blob(P(f, [[-36, -4], [-64, -24], [-60, 22]]), '#c08f60', { seed: 701, tear: 0.5 });
      // waving fin
      const w = Math.sin(this.t * 14) * 18 * o.wave;
      paper.blob(P(f, [[0, 6], [-8 + w * 0.3, 40 + w], [14 + w * 0.3, 44 + w], [16, 10]]), '#e8c294', { seed: 702, tear: 0.4 });
      paper.inside(() => {
        eye(paper, f, k, { x: 18, y: -14 }, 9, { iris: '#3a2a1a', open: o.open, look: o.look });
        // moustache and mouth
        paper.blob(P(f, [[22, 4], [32, -2], [44, 4], [34, 6]]), '#4a2e1c', { seed: 703, tear: 0.4 });
        paper.blob(P(f, [[30, 8], [40, 8], [38, 10 + o.mouth * 7], [32, 10 + o.mouth * 7]]), '#3a0a14', { seed: 704, tear: 0.2 });
        paper.blob(circ(f, 8, 6, 6, 4), 'rgba(255,110,140,0.5)', { seed: 705, tear: 0.2 });
      });
    });
  }
}
