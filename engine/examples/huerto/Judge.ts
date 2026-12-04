import { type Paper, Spring, Strand, type V, type World, blink, noise1 } from '../../src';
import { C, type Perf, RIM, SHADE, contour, drawEye, drawMouth, ellipse, restPerf } from './look';

/** Don Anselmo, the judge: a rabbit in a toga and a curly white wig, with a radish for a gavel. */
export class Judge {
  perf: Perf = restPerf();
  /** 0…1 leaning over the bench. */
  lean = 0;
  /** 0…1 hugging a carrot. */
  carrot = 0;
  /** True while the gavel should be raised (the scene drops it to bang). */
  raised = false;
  /** Set when the gavel hits the bench this step (read and clear). */
  hit = false;
  private readonly bob = new Spring({ x: 0, y: 0 }, 160, 9);
  private readonly leanS = new Spring({ x: 0, y: 0 }, 50, 9);
  private readonly gavel = new Spring({ x: -3.2, y: 0 }, 60, 7);
  private readonly hug = new Spring({ x: 0, y: 0 }, 40, 8);
  private readonly ears: Strand[];
  private t = 0;
  private down = true;

  constructor(world: World, readonly cx: number, readonly benchTop: number) {
    this.ears = [-1, 1].map(side => new Strand(world, () => this.headFrame(), [
      { x: side * 44, y: -76 }, { x: side * 54, y: -130 }, { x: side * 62, y: -185 }, { x: side * 70, y: -238 }, { x: side * 76, y: -286 },
    ], { hold: 150, drag: 0.05, bend: 0.7, gravity: 0.4, falloff: 0.55 }));
  }

  head(): V { return { x: this.cx + noise1(this.t * 0.6, 9) * 4, y: 650 + this.leanS.pos.x * 40 + this.bob.pos.y }; }
  headScale(): number { return 1 + this.leanS.pos.x * 0.06; }
  teeth(): V { const h = this.head(); return { x: h.x, y: h.y + 78 * this.headScale() }; }

  headFrame(): (p: V) => V {
    const h = this.head(), s = this.headScale(), a = noise1(this.t * 0.5, 12) * 0.03 + this.bob.pos.x * 0.01;
    return p => ({ x: h.x + (p.x * Math.cos(a) - p.y * Math.sin(a)) * s, y: h.y + (p.x * Math.sin(a) + p.y * Math.cos(a)) * s });
  }

  /** Jolt the head (a bang, a cough). */
  jolt(dy: number, dx = 0): void { this.bob.vel.y += dy; this.bob.vel.x += dx; }

  update(dt: number, t: number): void {
    this.t = t;
    const p = this.perf;
    this.leanS.step({ x: this.lean, y: 0 }, dt);
    this.hug.step({ x: this.carrot, y: 0 }, dt);
    this.bob.step({ x: 0, y: p.mouth * 3 * Math.sin(t * 19) }, dt);
    // the forearm swings from straight up over the top to the left, down onto the bench
    const up = -1.7, downA = -3.2;
    const prev = this.gavel.pos.x;
    this.gavel.step({ x: this.raised ? up : downA - 0.3, y: 0 }, dt);
    if (this.gavel.pos.x < downA) {
      if (!this.down && prev >= downA) { this.hit = true; this.jolt(260, 20); }
      this.gavel.pos.x = downA; this.gavel.vel.x = Math.max(0, -this.gavel.vel.x * 0.25);
      this.down = true;
    } else if (this.gavel.pos.x > downA + 0.4) this.down = false;
  }

  consumeHit(): boolean { const h = this.hit; this.hit = false; return h; }

  /** Ears, toga, head, wig: everything behind the bench. */
  drawBack(paper: Paper, lens: number): void {
    const f = this.headFrame(), h = this.head(), s = this.headScale(), p = this.perf, g = () => paper.context;
    // ears
    for (const e of this.ears) {
      const pts = e.pts.map(q => ({ x: q.x, y: q.y }));
      paper.sheet({ shadow: 8, rim: { color: RIM, width: 3 * lens }, shade: { color: SHADE, width: 9 * lens }, anchor: h }, () => {
        paper.ribbon(pts, u => 44 * (1 - u * u * 0.6) * s, C.rabbit, { seed: 400 + Math.round(pts[0].x), tear: 1.2 });
        paper.inside(() => paper.ribbon(pts.slice(1), u => 22 * (1 - u * u * 0.7) * s, C.pink, { seed: 402, tear: 1 }));
      });
      contour(paper, pts, 404, lens, { closed: false, alpha: 0.5 });
    }
    // toga
    const S = { x: this.cx, y: 815 + this.leanS.pos.x * 25 + this.bob.pos.y * 0.4 };
    const toga = [
      { x: S.x - 160, y: S.y + 30 }, { x: S.x - 130, y: S.y - 25 }, { x: S.x - 55, y: S.y - 48 }, { x: S.x + 55, y: S.y - 48 },
      { x: S.x + 130, y: S.y - 25 }, { x: S.x + 160, y: S.y + 30 }, { x: S.x + 185, y: S.y + 260 }, { x: S.x - 185, y: S.y + 260 },
    ];
    paper.sheet({ shadow: 10, rim: { color: 'rgba(200,210,255,0.45)', width: 3 * lens }, shade: { color: SHADE, width: 14 * lens }, anchor: S }, () => {
      paper.blob(toga, C.toga, { seed: 410, tear: 1.4 });
      paper.inside(() => {
        const c = g();
        c.strokeStyle = 'rgba(120,120,150,0.35)'; c.lineWidth = 3 * lens;
        for (const dx of [-80, -30, 30, 80]) { c.beginPath(); c.moveTo(S.x + dx * 0.6, S.y - 10); c.quadraticCurveTo(S.x + dx, S.y + 120, S.x + dx * 1.2, S.y + 260); c.stroke(); }
      });
    });
    // jabot
    paper.sheet({ shadow: 5, rim: { color: RIM, width: 2 * lens }, anchor: S }, () => {
      for (let i = 0; i < 3; i++) paper.blob(ellipse({ x: S.x, y: S.y - 20 + i * 24 }, 42 - i * 8, 15, 14), C.lace, { seed: 420 + i, tear: 2.4 });
    });
    // wig back rolls
    paper.sheet({ shadow: 7, rim: { color: RIM, width: 2.5 * lens }, shade: { color: 'rgba(80,70,90,0.25)', width: 8 * lens }, anchor: h }, () => {
      for (const side of [-1, 1]) for (let i = 0; i < 3; i++) paper.blob(ellipse(f({ x: side * 112, y: -10 + i * 38 }), 28 * s, 22 * s, 12), '#f3efe4', { seed: 430 + i + side * 5, tear: 1.6 });
    });
    // head
    const headPts = [
      { x: 0, y: -96 }, { x: 62, y: -86 }, { x: 104, y: -40 }, { x: 112, y: 20 }, { x: 96, y: 70 }, { x: 52, y: 100 },
      { x: 0, y: 108 }, { x: -52, y: 100 }, { x: -96, y: 70 }, { x: -112, y: 20 }, { x: -104, y: -40 }, { x: -62, y: -86 },
    ].map(f);
    paper.sheet({ shadow: 10, rim: { color: RIM, width: 3.5 * lens }, shade: { color: SHADE, width: 14 * lens }, anchor: h }, () => {
      paper.blob(headPts, C.rabbit, { seed: 440, tear: 1.4 });
      paper.inside(() => {
        const c = g();
        c.fillStyle = C.rabbitLight;
        for (const side of [-1, 1]) { const q = f({ x: side * 30, y: 52 }); c.beginPath(); c.ellipse(q.x, q.y, 40 * s, 32 * s, 0, 0, Math.PI * 2); c.fill(); }
        const ch = f({ x: 0, y: 92 }); c.beginPath(); c.ellipse(ch.x, ch.y, 34 * s, 20 * s, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(90,70,60,0.18)';
        for (const side of [-1, 1]) { const q = f({ x: side * 82, y: 40 }); c.beginPath(); c.ellipse(q.x, q.y, 26, 40, side * 0.3, 0, Math.PI * 2); c.fill(); }
        if (p.blush > 0.02) {
          c.fillStyle = `rgba(255,100,110,${0.5 * p.blush})`;
          for (const side of [-1, 1]) { const q = f({ x: side * 66, y: 50 }); c.beginPath(); c.ellipse(q.x, q.y, 22, 12, 0, 0, Math.PI * 2); c.fill(); }
        }
      });
    });
    contour(paper, headPts, 441, lens);
    // mouth, teeth (with the evidence stuck to them), nose
    const c = paper.context, open = p.mouth;
    const mouthC = f({ x: 0, y: 74 });
    drawMouth(c, mouthC, 54 * s, Math.max(open, 0.32), { lens, tongue: true });
    const tw = 21 * s, th = 30 * s, t0 = f({ x: 0, y: 68 });
    for (const side of [-1, 1]) {
      c.fillStyle = '#fffdf6';
      c.fillRect(t0.x + (side < 0 ? -tw - 1 : 1), t0.y, tw, th);
      c.strokeStyle = 'rgba(40,30,40,0.7)'; c.lineWidth = 2.2 * lens;
      c.strokeRect(t0.x + (side < 0 ? -tw - 1 : 1), t0.y, tw, th);
    }
    // a shred of lettuce on the left tooth
    c.fillStyle = C.lettuce;
    c.beginPath(); c.moveTo(t0.x - 18 * s, t0.y + 14 * s); c.quadraticCurveTo(t0.x - 8 * s, t0.y + 4 * s, t0.x - 3 * s, t0.y + 18 * s); c.quadraticCurveTo(t0.x - 10 * s, t0.y + 30 * s, t0.x - 18 * s, t0.y + 14 * s); c.fill();
    c.strokeStyle = C.lettuceDark; c.lineWidth = 1.6 * lens; c.stroke();
    // cheek puffs over the mouth corners and nose
    paper.sheet({ shadow: 4, rim: { color: RIM, width: 2 * lens }, anchor: h }, () => {
      for (const side of [-1, 1]) paper.blob(ellipse(f({ x: side * 27, y: 50 }), 30 * s, 22 * s, 14), C.rabbitLight, { seed: 450 + side, tear: 0.8 });
      paper.blob([f({ x: -15, y: 30 }), f({ x: 15, y: 30 }), f({ x: 0, y: 46 })], C.pink, { seed: 453, tear: 0.6 });
    });
    c.save(); c.strokeStyle = 'rgba(60,40,40,0.6)'; c.lineWidth = 1.6 * lens;
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
      const a = f({ x: side * 40, y: 46 + i * 7 }), b = f({ x: side * 108, y: 34 + i * 12 });
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
    }
    c.restore();
    // eyes, brows, monocle
    const bl = blink(this.t, [2.2, 6.4, 9.6, 13.2, 17.4, 21.6, 26.4, 29.9]);
    const look = p.look ? (() => { const d = { x: p.look.x - h.x, y: p.look.y - h.y }, n = Math.hypot(d.x, d.y) || 1; return { x: d.x / n, y: d.y / n }; })() : { x: 0, y: 0.3 };
    for (const side of [-1, 1]) {
      const e = f({ x: side * 46, y: -22 });
      drawEye(c, e, 22 * s, { look, lid: Math.max(bl, 0.25 - p.shout * 0.3 + p.whisper * 0.3), iris: '#4a3a2c', shock: p.shock, lens });
      const raise = p.shout * 12 + p.shock * 10;
      paper.blob(ellipse(f({ x: side * 48, y: -54 - raise }), 26 * s, 9 * s, 12, side * (p.shout > 0.4 ? 0.25 : -0.12)), '#f6f2e8', { seed: 460 + side, tear: 2.5, shadow: 3 });
    }
    const mono = f({ x: 46, y: -22 });
    c.save(); c.strokeStyle = C.gold; c.lineWidth = 5 * lens;
    c.beginPath(); c.arc(mono.x, mono.y, 30 * s, 0, Math.PI * 2); c.stroke();
    c.fillStyle = 'rgba(220,240,255,0.18)'; c.fill();
    c.lineWidth = 2 * lens; c.setLineDash([5 * lens, 4 * lens]);
    c.beginPath(); c.moveTo(mono.x + 28 * s, mono.y + 10); c.quadraticCurveTo(mono.x + 90, mono.y + 120, S.x + 70, S.y + 30); c.stroke();
    c.restore();
    // wig top curls
    paper.sheet({ shadow: 7, rim: { color: RIM, width: 2.5 * lens }, shade: { color: 'rgba(80,70,90,0.25)', width: 8 * lens }, anchor: h }, () => {
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (1.12 + (i / 6) * 0.76);
        paper.blob(ellipse(f({ x: Math.cos(a) * 92, y: Math.sin(a) * 82 - 4 }), 27 * s, 22 * s, 12), '#f3efe4', { seed: 470 + i, tear: 1.6 });
      }
      paper.inside(() => {
        const cc = g(); cc.strokeStyle = 'rgba(120,110,120,0.5)'; cc.lineWidth = 2.2 * lens;
        for (let i = 0; i < 7; i++) {
          const a = Math.PI * (1.12 + (i / 6) * 0.76), q = f({ x: Math.cos(a) * 92, y: Math.sin(a) * 82 - 4 });
          cc.beginPath(); cc.arc(q.x, q.y, 10 * s, 0.3, 5); cc.stroke();
        }
      });
    });
  }

  /** Paws, gavel and the carrot: in front of the bench. */
  drawFront(paper: Paper, lens: number): void {
    const elbow = { x: this.cx + 160, y: 862 + this.leanS.pos.x * 20 }, a = this.gavel.pos.x;
    const dir = { x: Math.cos(a), y: Math.sin(a) }, paw = { x: elbow.x + dir.x * 84, y: elbow.y + dir.y * 84 };
    const hug = Math.max(0, this.hug.pos.x);
    // carrot, hugged across the chest
    if (hug > 0.02) {
      const base = { x: this.cx - 40, y: 960 - hug * 140 }, tip = { x: this.cx + 90, y: 1010 - hug * 120 };
      paper.sheet({ shadow: 8, rim: { color: RIM, width: 3 * lens }, anchor: base }, () => {
        paper.tube([base, tip], 34, 6, '#f08a2c', { seed: 480, tear: 1.2 });
        for (let i = 0; i < 3; i++) paper.ribbon([base, { x: base.x - 40 + i * 14, y: base.y - 60 - i * 6 }], u => 9 * (1 - u * 0.6), '#5aa64a', { seed: 481 + i, tear: 1 });
        paper.inside(() => {
          const c = paper.context; c.strokeStyle = 'rgba(140,60,10,0.5)'; c.lineWidth = 2.5 * lens;
          for (let i = 1; i < 5; i++) { const u = i / 5, q = { x: base.x + (tip.x - base.x) * u, y: base.y + (tip.y - base.y) * u }; c.beginPath(); c.moveTo(q.x - 6, q.y - 10 + u * 4); c.lineTo(q.x + 4, q.y + 10 - u * 4); c.stroke(); }
        });
      });
    }
    paper.sheet({ shadow: 8, rim: { color: RIM, width: 3 * lens }, shade: { color: SHADE, width: 8 * lens }, anchor: elbow }, () => {
      // gavel arm
      paper.tube([{ x: this.cx + 130, y: 800 }, elbow], 40, 34, C.toga, { seed: 490, tear: 1 });
      paper.tube([elbow, paw], 32, 26, C.toga, { seed: 491, tear: 1 });
      // other arm, on the bench or hugging
      const lp = { x: this.cx - 110 + hug * 80, y: this.benchTop - 6 - hug * 70 };
      paper.tube([{ x: this.cx - 130, y: 800 }, { x: this.cx - 175 + hug * 40, y: 870 - hug * 20 }, lp], 40, 28, C.toga, { seed: 492, tear: 1 });
      paper.blob(ellipse(lp, 26, 20, 12), C.rabbitLight, { seed: 493, tear: 0.8 });
    });
    // radish gavel: tail in the paw, bulb at the far end
    const bulb = { x: paw.x + dir.x * 62, y: paw.y + dir.y * 62 };
    paper.line([paw, bulb], '#e8d9c4', 7 * lens);
    paper.sheet({ shadow: 7, rim: { color: RIM, width: 3 * lens }, anchor: bulb }, () => {
      for (let i = 0; i < 3; i++) {
        const la = a + Math.PI + (i - 1) * 0.5;
        paper.ribbon([bulb, { x: bulb.x + Math.cos(la) * -70, y: bulb.y + Math.sin(la) * -70 }], u => 14 * Math.sin(Math.PI * (0.15 + u * 0.85)), '#4f9a3c', { seed: 500 + i, tear: 1.2 });
      }
      paper.blob(ellipse(bulb, 32, 28, 16, a), '#d83552', { seed: 504, tear: 1 });
      paper.inside(() => {
        const c = paper.context; c.fillStyle = '#fbe9ee';
        c.beginPath(); c.ellipse(bulb.x - dir.x * 18, bulb.y - dir.y * 18, 14, 16, a, 0, Math.PI * 2); c.fill();
      });
    });
    paper.sheet({ shadow: 5, rim: { color: RIM, width: 2 * lens }, anchor: paw }, () => {
      paper.blob(ellipse(paw, 25, 21, 12), C.rabbitLight, { seed: 506, tear: 0.8 });
    });
  }
}
