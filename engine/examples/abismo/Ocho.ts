import { type Paper, type V, Spring, Strand, type World, noise1 } from '../../src';
import { type F, P, circ, eye, frameOf } from './kit';

/** Don Ocho, the old octopus next door: droopy lids, round glasses, a white moustache and curling arms. */
export class Ocho {
  readonly at: Spring;
  T: F;
  s = 1.45;
  facing = 1;
  mouth = 0;
  open = 1;
  aww = 0;
  look: V = { x: 0.5, y: 0.1 };
  private readonly arms: Strand[] = [];

  constructor(world: World, readonly home: V) {
    this.at = new Spring({ ...home }, 20, 8);
    this.T = frameOf(home, this.s);
    const specs = [[-70, -1], [-40, -0.5], [-10, 0.3], [20, 0.6], [50, 1], [76, 1.3]];
    specs.forEach(([x, dir], i) => {
      const rest: V[] = [];
      for (let k = 0; k < 9; k++) {
        const u = k / 8;
        const a = Math.PI / 2 - dir * u * 1.2;
        const r = 18 + u * 22;
        rest.push({ x: x + dir * u * 70 + Math.cos(a + u * 2.4 * Math.sign(dir || 1)) * r * u, y: 60 + u * 46 + Math.sin(a) * 10 * u });
      }
      this.arms.push(new Strand(world, () => this.T, rest, { hold: 70 + i * 6, drag: 0.07, bend: 0.4, gravity: 0.2, falloff: 0.5 }));
    });
  }

  update(dt: number, t: number): void {
    this.at.step({ x: this.home.x, y: this.home.y + Math.sin(t * 1.4) * 5 - this.aww * 12 }, dt);
    this.T = frameOf(this.at.pos, this.s, noise1(t * 0.5, 41) * 0.05 + this.mouth * 0.03 * Math.sin(t * 9), this.facing, 1 + Math.sin(t * 1.4) * 0.02);
  }

  draw(paper: Paper, lens: number): void {
    const f = this.T, s = this.s;
    paper.sheet({ shadow: 10, rim: { color: '#f2d9ff', width: 3.5 * lens }, shade: { color: 'rgba(30,0,40,0.4)', width: 12 * lens }, anchor: this.at.pos }, () => {
      this.arms.forEach((a, i) => paper.ribbon(a.pts.map(p => ({ x: p.x, y: p.y })), u => (15 - u * 12) * s, i % 2 ? '#8547c4' : '#9655d6', { seed: 500 + i, tear: 0.8 }));
      paper.blob(P(f, [[-84, 60], [-96, 0], [-80, -70], [-30, -112], [30, -112], [80, -70], [96, 0], [84, 60], [40, 74], [0, 70], [-40, 74]]), '#9a58d8', { seed: 510, tear: 1.3 });
      paper.inside(() => {
        // spots and wrinkles
        for (const [x, y, r] of [[-50, -70, 12], [-20, -92, 8], [40, -84, 10], [62, -40, 7], [-66, -20, 7]]) paper.blob(circ(f, x, y, r, r * 0.8), '#b47ce6', { seed: 520 + x, tear: 0.4 });
        for (let i = 0; i < 3; i++) paper.line(P(f, [[-30, -40 - i * 12], [0, -44 - i * 12], [30, -40 - i * 12]]), 'rgba(60,10,90,0.5)', 3 * s * lens);
        // suckers peeking on arms
        eye(paper, f, s, { x: -32, y: 2 }, 19, { iris: '#e0a020', open: this.open, look: this.look, droop: this.aww > 0.5 ? 0 : 0.45, lid: '#5a2a86', happy: this.aww > 0.5 });
        eye(paper, f, s, { x: 32, y: 2 }, 19, { iris: '#e0a020', open: this.open, look: this.look, droop: this.aww > 0.5 ? 0 : 0.45, lid: '#5a2a86', happy: this.aww > 0.5 });
        // glasses
        const c = paper.context;
        c.save();
        c.strokeStyle = '#e8d9a0';
        c.lineWidth = 4 * s * lens;
        for (const x of [-32, 32]) {
          const p = f({ x, y: 2 });
          c.beginPath(); c.arc(p.x, p.y, 27 * s, 0, Math.PI * 2); c.stroke();
        }
        c.beginPath(); const a = f({ x: -6, y: -2 }), b = f({ x: 6, y: -2 }); c.moveTo(a.x, a.y); c.quadraticCurveTo((a.x + b.x) / 2, a.y - 6 * s, b.x, b.y); c.stroke();
        c.restore();
        // eyebrows
        paper.blob(P(f, [[-58, -30], [-40, -40], [-10, -34], [-34, -28]]), '#f4f0ea', { seed: 530, tear: 1 });
        paper.blob(P(f, [[58, -30], [40, -40], [10, -34], [34, -28]]), '#f4f0ea', { seed: 531, tear: 1 });
        // mouth + moustache
        const m = this.mouth;
        paper.blob(P(f, [[-14, 40], [14, 40], [10, 44 + m * 16], [-10, 44 + m * 16]]), '#3a0c3a', { seed: 532, tear: 0.3 });
        paper.blob(P(f, [[-50, 44], [-30, 28], [0, 34], [30, 28], [50, 44], [24, 40], [0, 44], [-24, 40]]), '#f7f3ee', { seed: 533, tear: 1.4 });
      });
    });
  }
}
