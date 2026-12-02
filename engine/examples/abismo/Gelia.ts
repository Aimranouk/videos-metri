import { type Paper, type V, Spring, Strand, type World, noise1 } from '../../src';
import { type F, P, circ, eye, frameOf, glow } from './kit';

/** Gelia, the jellyfish who reads the news: a bell with a bob, pearl earrings and glowing tentacles. */
export class Gelia {
  readonly at: Spring;
  T: F;
  s = 1.7;
  /** Mouth opening 0…1, shout 0…1, blink 0…1 (1 = open), look. */
  mouth = 0;
  shout = 0;
  open = 1;
  look: V = { x: 0, y: 0.2 };
  private pulse = 0;
  private readonly squash = new Spring({ x: 0, y: 0 }, 160, 9);
  private readonly tentacles: Strand[] = [];

  constructor(world: World, readonly home: V) {
    this.at = new Spring({ ...home }, 30, 9);
    this.T = frameOf(home, this.s);
    const xs = [-88, -58, -28, 0, 28, 58, 88];
    xs.forEach((x, i) => {
      const rest: V[] = [];
      for (let k = 0; k < 9; k++) rest.push({ x: x * (1 + k * 0.04) + Math.sin(k * 0.9 + i) * 6, y: 62 + k * 24 });
      this.tentacles.push(new Strand(world, () => this.T, rest, { hold: 26, drag: 0.08, bend: 0.25, gravity: 0.15, falloff: 0.7 }));
    });
  }

  kick(amount: number): void { this.squash.vel.x += amount; }

  update(dt: number, t: number): void {
    this.pulse += dt * (1.6 + this.shout * 3);
    const target = { x: this.home.x + noise1(t * 0.4, 3) * 10, y: this.home.y + Math.sin(this.pulse) * 8 - this.shout * 14 };
    this.at.step(target, dt);
    this.squash.step({ x: 0, y: 0 }, dt);
    const breathe = Math.sin(this.pulse) * 0.035 + this.squash.pos.x * 0.02;
    this.T = frameOf(this.at.pos, this.s, noise1(t * 0.5, 9) * 0.04, 1, 1 - breathe);
  }

  draw(paper: Paper, lens: number): void {
    const f = this.T, s = this.s, ctx = paper.context;
    // glow behind
    glow(ctx, f({ x: 0, y: 10 }), 260 * s, '190,140,255', 0.32 + this.shout * 0.2);
    // tentacles: one translucent sheet
    paper.layer(0.85, () => {
      paper.sheet({ shadow: 0, rim: { color: '#f4e6ff', width: 2 * lens }, edge: false, texture: 0.15 }, () => {
        this.tentacles.forEach((st, i) => paper.ribbon(st.pts.map(p => ({ x: p.x, y: p.y })), u => (6 - u * 4.5) * s * (i % 2 ? 0.8 : 1), i % 2 ? '#e3b8ff' : '#c9a0ff', { seed: 300 + i, tear: 0.6 }));
      });
    });
    // bell
    const bell: [number, number][] = [[-112, 58], [-122, 10], [-108, -48], [-66, -96], [0, -114], [66, -96], [108, -48], [122, 10], [112, 58], [76, 70], [40, 62], [0, 72], [-40, 62], [-76, 70]];
    paper.sheet({ shadow: 14, rim: { color: '#fff0ff', width: 4 * lens }, shade: { color: 'rgba(40,10,80,0.35)', width: 14 * lens }, anchor: this.at.pos, alpha: 0.97 }, () => {
      const g = ctx.createRadialGradient(f({ x: -30, y: -60 }).x, f({ x: -30, y: -60 }).y, 10, f({ x: 0, y: 0 }).x, f({ x: 0, y: 0 }).y, 140 * s);
      g.addColorStop(0, '#f3e6ff');
      g.addColorStop(0.55, '#c39cff');
      g.addColorStop(1, '#8a5fe0');
      paper.blob(P(f, bell), g as unknown as string, { seed: 11, tear: 1.2 });
      // earrings
      for (const sx of [-1, 1]) {
        paper.line([f({ x: sx * 104, y: 40 }), f({ x: sx * 108, y: 66 })], '#f6e7c8', 2 * lens);
        paper.blob(circ(f, sx * 108, 74, 9), '#fff7ec', { seed: 12 + sx, tear: 0.3 });
      }
      paper.inside(() => {
        // bob haircut: darker violet cap with a side fringe
        paper.blob(P(f, [[-130, 0], [-128, -60], [-80, -112], [0, -128], [80, -112], [128, -60], [130, 4], [100, -10], [70, -40], [30, -52], [-20, -36], [-70, -22], [-104, 8]]), '#5b2fa8', { seed: 13, tear: 1 });
        paper.blob(P(f, [[-70, -96], [-20, -112], [20, -100], [-40, -80]]), '#8d5cf0', { seed: 14, tear: 0.6 });
        // inner glow organs, cheeks
        paper.blob(circ(f, -66, 34, 15, 10), 'rgba(255,120,190,0.55)', { seed: 15, tear: 0.4 });
        paper.blob(circ(f, 66, 34, 15, 10), 'rgba(255,120,190,0.55)', { seed: 16, tear: 0.4 });
        eye(paper, f, s, { x: -40, y: 8 }, 20 + this.shout * 4, { iris: '#2bb7c9', open: this.open * (1 + this.shout * 0.2), look: this.look, lashes: true, lid: '#2a0f4a' });
        eye(paper, f, s, { x: 40, y: 8 }, 20 + this.shout * 4, { iris: '#2bb7c9', open: this.open * (1 + this.shout * 0.2), look: this.look, lashes: true, lid: '#2a0f4a' });
        // brows
        const b = this.shout * 8;
        paper.line([f({ x: -58, y: -24 - b }), f({ x: -24, y: -28 - b * 1.5 })], '#2a0f4a', 5 * s * lens);
        paper.line([f({ x: 58, y: -24 - b }), f({ x: 24, y: -28 - b * 1.5 })], '#2a0f4a', 5 * s * lens);
        // mouth
        const m = Math.min(1, this.mouth * 1.3 + this.shout * 0.3);
        const mw = 18 + m * 6, mh = 3 + m * 20;
        paper.blob(P(f, [[-mw, 42], [0, 40 - 2], [mw, 42], [mw * 0.6, 42 + mh * 0.8], [0, 42 + mh], [-mw * 0.6, 42 + mh * 0.8]]), '#4a0a2a', { seed: 17, tear: 0.2 });
        if (m > 0.25) paper.blob(P(f, [[-mw * 0.5, 42 + mh * 0.75], [0, 42 + mh * 0.55], [mw * 0.5, 42 + mh * 0.75], [0, 42 + mh * 0.95]]), '#ff6f9a', { seed: 18, tear: 0.2 });
        paper.line(P(f, [[-mw - 3, 41], [-mw * 0.4, 36], [0, 39], [mw * 0.4, 36], [mw + 3, 41]]), '#ff3f7f', 5 * s * lens);
      });
    });
  }
}
