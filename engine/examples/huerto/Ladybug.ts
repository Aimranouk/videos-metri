import { type Paper, Spring, Strand, type V, type World, blink, noise1 } from '../../src';
import { C, type Perf, RIM, SHADE, contour, drawEye, drawMouth, ellipse, restPerf, toWorld } from './look';

/** Remedios, the prosecutor: an upright ladybug in a lace jabot, all pointing and outrage. */
export class Ladybug {
  perf: Perf = restPerf();
  /** Where her pointing arm aims (world), or null to rest. */
  point: V | null = null;
  facing = 1;
  private readonly squash = new Spring({ x: 0, y: 0 }, 260, 12);
  private readonly flare = new Spring({ x: 0, y: 0 }, 120, 7);
  private readonly arm = new Spring({ x: 0.9, y: 0 }, 70, 9);
  private readonly head = new Spring({ x: 0, y: 0 }, 140, 11);
  private readonly antennae: Strand[];
  private t = 0;
  private wasShout = 0;

  constructor(world: World, public root: V) {
    this.antennae = [-1, 1].map(side => new Strand(world, () => this.headFrame(), [
      { x: side * 18, y: -48 }, { x: side * 26, y: -70 }, { x: side * 36, y: -90 }, { x: side * 48, y: -106 },
    ], { hold: 260, drag: 0.04, bend: 0.5, gravity: 0.2, falloff: 0.5 }));
  }

  /** Head-center frame (front-facing body, turned slightly toward `facing`). */
  headFrame(): (p: V) => V {
    const h = this.headCenter(), tilt = this.head.pos.x;
    return p => ({ x: h.x + p.x * Math.cos(tilt) - p.y * Math.sin(tilt), y: h.y + p.x * Math.sin(tilt) + p.y * Math.cos(tilt) });
  }

  headCenter(): V {
    const sq = this.squash.pos.x;
    return { x: this.root.x + this.head.pos.x * 40, y: this.root.y - 262 * (1 - sq * 0.12) + this.perf.whisper * 10 };
  }

  update(dt: number, t: number): void {
    this.t = t;
    const p = this.perf;
    if (p.shout > 0.5 && this.wasShout <= 0.5) { this.squash.vel.x -= 3.2; this.flare.vel.x += 6; }
    this.wasShout = p.shout;
    this.squash.step({ x: p.mouth * 0.05 * Math.sin(t * 22), y: 0 }, dt);
    this.flare.step({ x: p.shout * 0.55, y: 0 }, dt);
    const lookDx = p.look ? Math.sign(p.look.x - this.root.x) * 0.06 : 0;
    this.head.step({ x: lookDx + noise1(t * 0.7, 5) * 0.04 + p.shout * 0.05 * Math.sin(t * 17), y: 0 }, dt);
    this.arm.step({ x: this.point ? this.aimAngle(this.point) : 1.25, y: 0 }, dt);
  }

  private aimAngle(target: V): number {
    const sh = this.shoulder(1);
    return Math.atan2(target.y - sh.y, target.x - sh.x);
  }

  private shoulder(side: number): V {
    const sq = this.squash.pos.x;
    return { x: this.root.x + side * 72, y: this.root.y - 200 * (1 - sq * 0.1) };
  }

  private eyeLook(): V {
    const l = this.perf.look, h = this.headCenter();
    if (!l) return { x: this.facing * 0.5, y: 0 };
    const d = { x: l.x - h.x, y: l.y - h.y }, n = Math.hypot(d.x, d.y) || 1;
    return { x: d.x / n, y: d.y / n };
  }

  draw(paper: Paper, lens: number): void {
    const r = this.root, sq = this.squash.pos.x, ctx = () => paper.context;
    const W = toWorld({ x: r.x, y: r.y }, 1, 1);
    const bodyC = { x: r.x, y: r.y - 150 * (1 - sq * 0.1) };
    const fl = Math.max(0, this.flare.pos.x);
    // hind wings, peeking out when the shell flares
    if (fl > 0.03) {
      paper.layer(0.55, () => {
        for (const side of [-1, 1]) {
          const base = { x: bodyC.x + side * 20, y: bodyC.y - 70 };
          const wing = ellipse({ x: base.x + side * 70 * fl, y: base.y + 70 }, 52 * (0.4 + fl), 110, 18, side * (0.5 + fl * 0.6));
          paper.blob(wing, '#e9f2f7', { seed: 40 + side, tear: 1, shadow: 0 });
        }
      });
    }
    // legs (far behind the shell)
    paper.sheet({ shadow: 5, rim: { color: RIM, width: 2 * lens }, anchor: r }, () => {
      for (const side of [-1, 1]) {
        paper.tube([W({ x: side * 28, y: -70 }), W({ x: side * 34, y: -10 })], 15, 12, C.black, { seed: 50 + side, tear: 0.8 });
        paper.blob(ellipse(W({ x: side * 40, y: -6 }), 26, 11), C.black, { seed: 52 + side, tear: 0.8 });
      }
    });
    // body: shell + head as one sheet
    const shellPts = ellipse(bodyC, 86, 104, 26);
    const headC = this.headCenter();
    const headPts = ellipse(headC, 64, 54, 22);
    paper.sheet({ shadow: 10, rim: { color: RIM, width: 3.5 * lens }, shade: { color: SHADE, width: 12 * lens }, anchor: r }, () => {
      paper.blob(headPts, C.black, { seed: 60, tear: 1.2 });
      if (fl < 0.03) {
        paper.blob(shellPts, C.ladyRed, { seed: 61, tear: 1.4 });
      } else {
        for (const side of [-1, 1]) {
          const half = shellPts.filter(p => (p.x - bodyC.x) * side >= -2).map(p => {
            const piv = { x: bodyC.x, y: bodyC.y - 100 }, a = side * fl * 0.55, dx = p.x - piv.x, dy = p.y - piv.y;
            return { x: piv.x + dx * Math.cos(a) - dy * Math.sin(a), y: piv.y + dx * Math.sin(a) + dy * Math.cos(a) };
          });
          paper.blob(half, C.ladyRed, { seed: 62 + side, tear: 1.4 });
        }
      }
      paper.inside(() => {
        const g = ctx();
        // spots and the split line
        const spots: [number, number, number][] = [[-48, -40, 17], [42, -50, 15], [-30, 20, 19], [40, 25, 16], [-8, 70, 13], [55, 75, 10], [-60, 60, 11]];
        g.fillStyle = C.black;
        for (const [x, y, s] of spots) {
          const side = Math.sign(x), a = side * fl * 0.55, piv = { x: bodyC.x, y: bodyC.y - 100 };
          const px = bodyC.x + x - piv.x, py = bodyC.y + y - piv.y;
          g.beginPath(); g.arc(piv.x + px * Math.cos(a) - py * Math.sin(a), piv.y + px * Math.sin(a) + py * Math.cos(a), s, 0, Math.PI * 2); g.fill();
        }
        g.strokeStyle = C.ladyRedDark; g.lineWidth = 4 * lens;
        if (fl < 0.03) { g.beginPath(); g.moveTo(bodyC.x, bodyC.y - 96); g.lineTo(bodyC.x, bodyC.y + 100); g.stroke(); }
        // shell sheen
        g.fillStyle = 'rgba(255,255,255,0.28)';
        g.beginPath(); g.ellipse(bodyC.x - 40, bodyC.y - 55, 16, 34, -0.4, 0, Math.PI * 2); g.fill();
        // white face patches
        g.fillStyle = C.lace;
        for (const side of [-1, 1]) { g.beginPath(); g.ellipse(headC.x + side * 44, headC.y + 18, 16, 20, side * 0.3, 0, Math.PI * 2); g.fill(); }
        // cheeks
        if (this.perf.blush > 0.02 || this.perf.shout > 0.3) {
          g.fillStyle = `rgba(255, 110, 120, ${0.5 * Math.max(this.perf.blush, this.perf.shout * 0.6)})`;
          for (const side of [-1, 1]) { g.beginPath(); g.ellipse(headC.x + side * 40, headC.y + 24, 13, 8, 0, 0, Math.PI * 2); g.fill(); }
        }
      });
    });
    contour(paper, headPts, 63, lens);
    if (fl < 0.03) contour(paper, shellPts, 64, lens);
    // lace jabot
    paper.sheet({ shadow: 4, rim: { color: RIM, width: 2 * lens }, anchor: r }, () => {
      for (let i = 0; i < 3; i++) {
        const y = headC.y + 48 + i * 20, w = 34 - i * 6;
        paper.blob(ellipse({ x: headC.x, y }, w, 13, 14), C.lace, { seed: 70 + i, tear: 2.2 });
      }
    });
    // face
    const g = paper.context, lk = this.eyeLook(), bl = blink(this.t, [1.3, 4.1, 7.2, 10.8, 14.6, 18.1, 22.9, 26.2, 29.4]);
    const fx = headC.x + this.facing * 6;
    for (const side of [-1, 1]) {
      drawEye(g, { x: fx + side * 22, y: headC.y - 10 }, 17, { look: lk, lid: Math.max(bl, this.perf.whisper * 0.45), iris: '#5a7a3a', shock: this.perf.shock, lashes: 3, dir: side, lens });
    }
    // brows
    g.save(); g.strokeStyle = C.lace; g.lineWidth = 4.5 * lens; g.lineCap = 'round';
    const raise = this.perf.shout * 10 + this.perf.shock * 8;
    for (const side of [-1, 1]) {
      g.beginPath();
      g.moveTo(fx + side * 10, headC.y - 34 - raise + (this.perf.shout > 0.4 ? 6 : 0));
      g.lineTo(fx + side * 34, headC.y - 38 - raise * 0.4);
      g.stroke();
    }
    g.restore();
    drawMouth(g, { x: fx, y: headC.y + 26 }, 24, this.perf.mouth, { lens, lip: '#e04a5c' });
    // antennae
    for (const a of this.antennae) {
      const pts = a.pts.map(p => ({ x: p.x, y: p.y }));
      paper.line(pts, C.black, 5 * lens);
      const tip = pts[pts.length - 1];
      paper.piece(ellipse(tip, 9, 9, 10), C.black, { seed: 80, tear: 0.5, shadow: 3 });
    }
    // arms: the near (pointing) one in front, with lace cuffs
    paper.sheet({ shadow: 6, rim: { color: RIM, width: 2 * lens }, anchor: r }, () => {
      for (const side of [-1, 1]) {
        const sh = this.shoulder(side);
        const a = side === 1 ? this.arm.pos.x : Math.PI - 1.25 + Math.sin(this.t * 1.6) * 0.05;
        const L = side === 1 && this.point ? 104 : 88;
        const hand = { x: sh.x + Math.cos(a) * L, y: sh.y + Math.sin(a) * L };
        paper.tube([sh, hand], 15, 12, C.black, { seed: 90 + side, tear: 0.8 });
        const cuff = { x: sh.x + Math.cos(a) * (L - 14), y: sh.y + Math.sin(a) * (L - 14) };
        paper.blob(ellipse(cuff, 15, 11, 12, a), C.lace, { seed: 92 + side, tear: 2 });
        paper.blob(ellipse(hand, 12, 12, 10), C.black, { seed: 94 + side, tear: 0.6 });
        if (side === 1 && this.point) {
          const f = { x: hand.x + Math.cos(a) * 18, y: hand.y + Math.sin(a) * 18 };
          paper.tube([hand, f], 8, 6, C.black, { seed: 96, tear: 0.5 });
        }
      }
    });
  }
}
