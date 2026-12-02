import { type Paper, type V, Spring, Strand, type World, noise1 } from '../../src';
import { type F, P, circ, eye, frameOf } from './kit';

/** Quique, the shrimp correspondent: an arched coral body, eyes on stalks, long antennae and a microphone. */
export class Quique {
  readonly at: Spring;
  T: F;
  s = 1.55;
  facing = 1;
  target: V;
  mouth = 0;
  open = 1;
  startle = 0;
  look: V = { x: 0.6, y: 0 };
  /** Microphone held out toward a point (world) or null. */
  micTo: V | null = null;
  private readonly flipS = new Spring({ x: 1, y: 0 }, 90, 14);
  private readonly mic = new Spring({ x: 0, y: 0 }, 70, 11);
  private readonly antennae: Strand[] = [];
  private phase = 0;
  private speed = 0;

  constructor(world: World, home: V) {
    this.at = new Spring({ ...home }, 14, 6.5);
    this.target = { ...home };
    this.T = frameOf(home, this.s);
    for (const k of [0, 1]) {
      const rest: V[] = [];
      for (let i = 0; i < 10; i++) {
        const u = i / 9;
        rest.push({ x: 78 + u * (90 + k * 30) - u * u * (160 + k * 40), y: -30 - u * (120 - k * 30) + u * u * 40 });
      }
      this.antennae.push(new Strand(world, () => this.T, rest, { hold: 110, drag: 0.06, bend: 0.5, gravity: 0.1, falloff: 0.55 }));
    }
  }

  update(dt: number, t: number): void {
    const prev = { ...this.at.pos };
    this.at.step({ x: this.target.x, y: this.target.y + Math.sin(t * 2.3) * 7 - this.startle * 40 }, dt);
    this.speed = Math.hypot(this.at.pos.x - prev.x, this.at.pos.y - prev.y) / dt;
    this.phase += dt * (5 + this.speed * 0.05);
    this.flipS.step({ x: this.facing, y: 0 }, dt);
    this.mic.step({ x: this.micTo ? 1 : 0, y: 0 }, dt);
    const fl = Math.abs(this.flipS.pos.x) < 0.08 ? 0.08 * Math.sign(this.flipS.pos.x || 1) : this.flipS.pos.x;
    const tilt = (this.at.vel.x / 900) * this.facing * 0.35 + noise1(t * 0.6, 21) * 0.05 - this.startle * 0.3 * this.facing;
    this.T = frameOf(this.at.pos, this.s, tilt, fl);
  }

  draw(paper: Paper, lens: number): void {
    const f = this.T, s = this.s, ph = this.phase;
    const rim = { color: '#ffe0d0', width: 3.5 * lens };
    // far antenna and far legs
    paper.sheet({ shadow: 4, rim: { color: '#ffb7a0', width: 2 * lens }, edge: false, texture: 0.2 }, () => {
      paper.ribbon(this.antennae[1].pts.map(p => ({ x: p.x, y: p.y })), u => (3.2 - u * 2.4) * s, '#c9452e', { seed: 401, tear: 0.3 });
      for (let i = 0; i < 4; i++) {
        const x = 40 - i * 26, sw = Math.sin(ph * 2 + i * 0.9) * 10;
        paper.tube(P(f, [[x, 18], [x + 6 + sw, 46], [x - 4 + sw, 66]]), 5 * s, 3 * s, '#b83a26', { seed: 410 + i, tear: 0.3 });
      }
    });
    // body
    paper.sheet({ shadow: 12, rim, shade: { color: 'rgba(90,10,20,0.35)', width: 11 * lens }, anchor: this.at.pos }, () => {
      const body = P(f, [[96, -14], [62, -36], [20, -42], [-22, -36], [-60, -18], [-86, 10], [-96, 40], [-84, 46], [-62, 26], [-30, 18], [8, 22], [50, 22], [82, 10]]);
      paper.blob(body, '#ff6a48', { seed: 420, tear: 1.2 });
      // tail fan
      paper.blob(P(f, [[-90, 36], [-128, 46], [-140, 72], [-112, 70], [-100, 84], [-84, 60]]), '#ff7d5c', { seed: 421, tear: 1 });
      // rostrum
      paper.blob(P(f, [[70, -34], [128, -46], [86, -22]]), '#ff8a66', { seed: 422, tear: 0.5 });
      // eye stalks
      paper.tube(P(f, [[64, -34], [70, -56]]), 9 * s, 8 * s, '#ff7a58', { seed: 423, tear: 0.4 });
      paper.blob(circ(f, 72, -64, 21), '#ff7a58', { seed: 424, tear: 0.5 });
      // near legs
      for (let i = 0; i < 4; i++) {
        const x = 46 - i * 26, sw = Math.sin(ph * 2 + i * 0.9 + 1.4) * 12;
        paper.tube(P(f, [[x, 18], [x + 8 + sw, 48], [x - 2 + sw, 70]]), 6 * s, 3.5 * s, '#ff6a48', { seed: 430 + i, tear: 0.3 });
      }
      paper.inside(() => {
        // segment bands
        for (let i = 0; i < 5; i++) {
          const x = 30 - i * 24;
          paper.ribbon(P(f, [[x + 4, -44], [x - 4, -10], [x - 10, 26]]), () => 5 * s, '#d9432a', { seed: 440 + i, tear: 0.4 });
          paper.ribbon(P(f, [[x - 4, -44], [x - 10, -14]]), () => 3 * s, '#ffb196', { seed: 450 + i, tear: 0.3 });
        }
        paper.blob(P(f, [[90, -12], [60, -32], [24, -36], [40, -20], [80, -6]]), '#ff9a78', { seed: 460, tear: 0.4 });
        eye(paper, f, s, { x: 74, y: -66 }, 17, { iris: '#1c0b0b', open: this.open * (1 + this.startle * 0.3), look: this.look });
        // mouth
        const m = this.mouth;
        paper.blob(P(f, [[86, 4], [100, 2], [98, 6 + m * 12], [88, 8 + m * 8]]), '#5a0d10', { seed: 461, tear: 0.2 });
      });
    });
    // near antenna
    paper.sheet({ shadow: 5, rim: { color: '#ffe0d0', width: 2 * lens }, texture: 0.2 }, () => {
      paper.ribbon(this.antennae[0].pts.map(p => ({ x: p.x, y: p.y })), u => (3.8 - u * 2.8) * s, '#ff7656', { seed: 402, tear: 0.3 });
    });
    // arm + microphone
    const m = this.mic.pos.x;
    const hand = f({ x: 96 + m * 40, y: 8 - m * 10 });
    const micTop = f({ x: 120 + m * 70, y: -30 - m * 30 });
    paper.sheet({ shadow: 8, rim: { color: '#ffe8f0', width: 2.5 * lens } }, () => {
      paper.tube([f({ x: 50, y: 14 }), f({ x: 78 + m * 20, y: 26 }), hand], 7 * s, 5 * s, '#ff6a48', { seed: 470, tear: 0.3 });
      paper.tube([hand, micTop], 8 * s, 6 * s, '#2a2633', { seed: 471, tear: 0.2 });
      const mid = { x: (hand.x * 0.55 + micTop.x * 0.45), y: (hand.y * 0.55 + micTop.y * 0.45) };
      const d = { x: micTop.x - hand.x, y: micTop.y - hand.y }, L = Math.hypot(d.x, d.y) || 1;
      const nx = -d.y / L, ny = d.x / L, ux = d.x / L, uy = d.y / L, w = 17 * s, h = 14 * s;
      paper.piece([
        { x: mid.x - nx * w - ux * h, y: mid.y - ny * w - uy * h }, { x: mid.x + nx * w - ux * h, y: mid.y + ny * w - uy * h },
        { x: mid.x + nx * w + ux * h, y: mid.y + ny * w + uy * h }, { x: mid.x - nx * w + ux * h, y: mid.y - ny * w + uy * h },
      ], '#ff3d8b', { seed: 472, tear: 0.3 });
      const head = { x: micTop.x + ux * 10 * s, y: micTop.y + uy * 10 * s };
      paper.blob(circ(x => ({ x: head.x + x.x * s, y: head.y + x.y * s }), 0, 0, 15), '#3b3946', { seed: 473, tear: 0.3 });
      paper.inside(() => {
        const c = paper.context;
        c.strokeStyle = 'rgba(200,200,220,0.5)';
        c.lineWidth = 1.5 * s;
        for (let i = -2; i <= 2; i++) {
          c.beginPath(); c.moveTo(head.x + i * 5 * s, head.y - 15 * s); c.lineTo(head.x + i * 5 * s, head.y + 15 * s); c.stroke();
          c.beginPath(); c.moveTo(head.x - 15 * s, head.y + i * 5 * s); c.lineTo(head.x + 15 * s, head.y + i * 5 * s); c.stroke();
        }
        c.fillStyle = '#ffffff';
        c.font = `900 ${Math.round(13 * s)}px Montserrat, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.save();
        c.translate(mid.x, mid.y);
        c.rotate(Math.atan2(uy, ux) + Math.PI / 2);
        c.fillText('A24', 0, 0);
        c.restore();
      });
    });
  }

  /** World point of the microphone head. */
  micHead(): V { return this.T({ x: 130 + this.mic.pos.x * 70, y: -40 - this.mic.pos.x * 30 }); }
}
