import { Leap, type Paper, Spring, type V, blink, circlePoly, rot } from '../../src';

export interface PigeonLook {
  body: string; back: string; belly: string; wing: string; bar: string;
  neckA: string; neckB: string; rim: string; tail: string;
}

/** Targets the director sets every step; the pigeon eases toward them with springs. */
export interface PigeonIntent {
  face: number;     // 1 right, −1 left
  lean: number;     // −0.6 back … 1 forward (whisper)
  wing: number;     // 0 folded … 1 raised to cover the beak
  shock: number;    // 0 calm … 1 eyes wide, head feathers up
  beak: number;     // 0 closed … 1 open
  talk: boolean;    // beak chatters
  look: number;     // pupil −1 back … 1 forward
}

const REST: PigeonIntent = { face: 1, lean: 0, wing: 0, shock: 0, beak: 0, talk: false, look: 0.3 };

/** A fat paper pigeon perched on a wire: one sheet, springy lean, wing and squash. */
export class Pigeon {
  x: number; y: number;
  intent: PigeonIntent = { ...REST };
  readonly facing: Spring;
  readonly lean = new Spring({ x: 0, y: 0 }, 150, 15);
  readonly wing = new Spring({ x: 0, y: 0 }, 110, 12);
  readonly shock = new Spring({ x: 0, y: 0 }, 260, 14);
  readonly beak = new Spring({ x: 0, y: 0 }, 400, 22);
  /** x: squash (+ flat, − tall). */
  readonly squash = new Spring({ x: 0, y: 0 }, 260, 11);
  /** x: extra load on the wire after landing (px). */
  readonly bounce = new Spring({ x: 0, y: 0 }, 120, 5);
  perched = true;
  flying = false;
  lens = 1;
  private leap: Leap | null = null;
  private flight = 0;
  private flap = 0;
  private vel: V = { x: 0, y: 0 };
  private landed = false;
  private age = 0;

  constructor(x: number, y: number, readonly look: PigeonLook, readonly seed: number, face: number, readonly blinks: number[], readonly s = 1) {
    this.x = x; this.y = y;
    this.facing = new Spring({ x: face, y: 0 }, 170, 20);
    this.intent.face = face;
  }

  rest(): void { const face = this.intent.face; Object.assign(this.intent, REST, { face }); }

  hop(toX: number, toY: number, apex = 46): void {
    this.leap = new Leap({ x: this.x, y: this.y }, { x: toX, y: toY }, apex, 2600);
    this.flight = 0; this.perched = false; this.squash.vel.x -= 5;
  }

  flee(vx: number): void {
    this.flying = true; this.perched = false; this.leap = null;
    this.vel = { x: vx, y: -520 }; this.squash.vel.x -= 6;
  }

  consumeLanding(): boolean { const l = this.landed; this.landed = false; return l; }

  get inAir(): boolean { return !this.perched; }

  update(dt: number, wire: (x: number) => number): void {
    this.age += dt;
    const i = this.intent;
    this.facing.step({ x: i.face, y: 0 }, dt);
    this.lean.step({ x: i.lean, y: 0 }, dt);
    this.wing.step({ x: this.flying ? 0 : i.wing, y: 0 }, dt);
    this.shock.step({ x: i.shock, y: 0 }, dt);
    const chatter = i.talk ? 0.35 + 0.35 * Math.max(0, Math.sin(this.age * 38)) : 0;
    this.beak.step({ x: Math.max(i.beak, chatter), y: 0 }, dt);
    this.squash.step({ x: 0, y: 0 }, dt);
    this.bounce.step({ x: 0, y: 0 }, dt);
    if (this.flying) {
      this.flap += dt * 26;
      this.vel.y += -380 * dt;
      this.x += this.vel.x * dt; this.y += this.vel.y * dt;
    } else if (this.leap) {
      this.flight += dt; this.flap += dt * 30;
      const p = this.leap.at(this.flight);
      this.x = p.x; this.y = p.y;
      if (this.flight >= this.leap.duration) {
        this.leap = null; this.perched = true; this.landed = true;
        this.squash.vel.x += 7; this.bounce.vel.x += 90;
      }
    }
    if (this.perched) this.y = wire(this.x);
  }

  /** Where the head is, in world space. */
  get head(): V { return this.M(this.headLocal()); }

  private headLocal(): V {
    const l = this.lean.pos.x, bob = Math.sin(this.age * 2.2 + this.seed) * 1.5;
    return { x: 27 + l * 16, y: -90 + l * 12 + bob - this.shock.pos.x * 6 };
  }

  private M = (l: V): V => {
    const fx = this.facing.pos.x, sq = this.squash.pos.x;
    return { x: this.x + l.x * fx * this.s * (1 + sq * 0.35), y: this.y + l.y * this.s * (1 - sq * 0.5) };
  };

  draw(paper: Paper, t: number): void {
    const L = this.look, M = this.M, k = this.lens, H = this.headLocal(), seed = this.seed;
    const air = this.inAir;
    const anchor = { x: this.x, y: this.y };
    const fl = air ? Math.sin(this.flap) : 0;
    // Far wing (only seen in the air) behind the body.
    if (air) {
      paper.sheet({ shadow: 4, rim: { color: L.rim, width: 1.5 * k }, anchor }, () => {
        paper.blob(this.wingPts(1.9 + fl * 0.9, { x: 0, y: -66 }).map(M), L.back, { seed: seed + 70, tear: 1.2 });
      });
    }
    paper.sheet({ shadow: 8, rim: { color: L.rim, width: 3 * k }, shade: { color: 'rgba(30,10,40,0.35)', width: 8 * k }, anchor }, () => {
      // legs and toes curled on the wire
      if (!air) {
        for (const lx of [-6, 8]) {
          paper.tube([{ x: lx, y: -24 }, { x: lx - 1, y: -6 }, { x: lx, y: 1 }].map(M), 4.2 * this.s, 3.4 * this.s, '#d9707a', { seed: seed + 40 + lx, tear: 0.5 });
          paper.tube([{ x: lx - 6, y: 2 }, { x: lx + 2, y: -1 }, { x: lx + 9, y: 3 }].map(M), 3 * this.s, 2.2 * this.s, '#c75d69', { seed: seed + 50 + lx, tear: 0.4 });
        }
      } else {
        paper.tube([{ x: -4, y: -26 }, { x: -14, y: -16 }].map(M), 4 * this.s, 3 * this.s, '#d9707a', { seed: seed + 41, tear: 0.4 });
      }
      // tail
      paper.ribbon([{ x: -34, y: -42 }, { x: -58, y: -38 }, { x: -82, y: -30 + fl * 6 }].map(M), u => (13 - u * 2) * this.s, L.tail, { seed: seed + 3, tear: 1 });
      // body
      paper.blob([{ x: 36, y: -60 }, { x: 32, y: -36 }, { x: 14, y: -21 }, { x: -14, y: -20 }, { x: -40, y: -33 }, { x: -48, y: -52 }, { x: -26, y: -71 }, { x: 6, y: -78 }].map(M), L.body, { seed: seed + 1, tear: 1.4 });
      // neck and head
      paper.blob([{ x: 2, y: -74 }, { x: H.x - 12, y: H.y - 8 }, { x: H.x + 13, y: H.y + 2 }, { x: 36, y: -54 }].map(M), L.body, { seed: seed + 4, tear: 1 });
      paper.piece(circlePoly(H, 17, 22).map(M), L.body, { seed: seed + 5, tear: 0.8 });
      // shocked head feathers
      const sh = this.shock.pos.x;
      if (sh > 0.08) {
        for (let n = 0; n < 3; n++) {
          const bx = H.x - 8 + n * 7, by = H.y - 14;
          paper.piece([{ x: bx - 3, y: by + 2 }, { x: bx + (n - 1) * 3, y: by - 14 * sh }, { x: bx + 3, y: by + 2 }].map(M), L.body, { seed: seed + 60 + n, tear: 0.3 });
        }
      }
      // beak: upper and lower halves
      const open = this.beak.pos.x * 0.5;
      const bx = H.x + 14, by = H.y + 1;
      const tip = rot({ x: 17, y: 0 }, -open * 0.6), low = rot({ x: 14, y: 0 }, open * 0.9);
      paper.piece([{ x: bx - 2, y: by - 5 }, { x: bx + tip.x, y: by + tip.y }, { x: bx, y: by + 1 }].map(M), '#4f4446', { seed: seed + 8, tear: 0.3 });
      paper.piece([{ x: bx - 1, y: by + 1 }, { x: bx + low.x, y: by + 2 + low.y }, { x: bx - 1, y: by + 5 }].map(M), '#3d3436', { seed: seed + 9, tear: 0.3 });
      paper.inside(() => {
        paper.blob([{ x: -40, y: -36 }, { x: 0, y: -22 }, { x: 32, y: -40 }, { x: 10, y: -32 }].map(M), L.belly, { seed: seed + 10, tear: 1, shadow: 0 });
        // iridescent neck band
        paper.blob([{ x: 4, y: -72 }, { x: H.x - 10, y: H.y + 10 }, { x: H.x + 8, y: H.y + 16 }, { x: 34, y: -58 }, { x: 18, y: -64 }].map(M), L.neckA, { seed: seed + 11, tear: 0.8, shadow: 0 });
        paper.blob([{ x: 10, y: -70 }, { x: H.x - 4, y: H.y + 14 }, { x: 32, y: -58 }].map(M), L.neckB, { seed: seed + 12, tear: 0.6, shadow: 0 });
        paper.blob([{ x: -46, y: -52 }, { x: -24, y: -70 }, { x: -4, y: -72 }, { x: -30, y: -60 }].map(M), L.back, { seed: seed + 13, tear: 0.8, shadow: 0 });
        // cere
        paper.piece(circlePoly({ x: H.x + 14, y: H.y - 5 }, 3.4, 10).map(M), '#efe6e4', { seed: seed + 14, tear: 0.2, shadow: 0 });
        this.drawEye(paper, H, t);
      });
    });
    // near wing: its own sheet, drawn over the body so it can cover the beak
    const a = air ? 1.9 + fl * 1.1 : this.wing.pos.x * 2.45;
    paper.sheet({ shadow: 6, rim: { color: L.rim, width: 2.5 * k }, shade: { color: 'rgba(30,10,40,0.3)', width: 6 * k }, anchor }, () => {
      const pivot = { x: 2, y: -64 };
      paper.blob(this.wingPts(a, pivot).map(M), L.wing, { seed: seed + 20, tear: 1.1 });
      paper.inside(() => {
        for (const [u, w] of [[0.45, 5], [0.65, 5]] as const) {
          const p0 = rot({ x: -60 * u + 6, y: 4 + 22 * u }, a), p1 = rot({ x: -60 * u - 4, y: 22 * u + 14 }, a);
          paper.line([{ x: pivot.x + p0.x, y: pivot.y + p0.y }, { x: pivot.x + p1.x, y: pivot.y + p1.y }].map(M), L.bar, w * this.s);
        }
        const tip = [{ x: -40, y: 20 }, { x: -62, y: 22 }, { x: -48, y: 30 }].map(p => { const r = rot(p, a); return { x: pivot.x + r.x, y: pivot.y + r.y }; });
        paper.blob(tip.map(M), L.back, { seed: seed + 21, tear: 0.6, shadow: 0 });
      });
    });
  }

  private wingPts(a: number, pivot: V): V[] {
    return [{ x: 8, y: -4 }, { x: 6, y: 16 }, { x: -28, y: 28 }, { x: -62, y: 24 }, { x: -38, y: 4 }]
      .map(p => { const r = rot(p, a); return { x: pivot.x + r.x, y: pivot.y + r.y }; });
  }

  private drawEye(paper: Paper, H: V, t: number): void {
    const M = this.M, sh = this.shock.pos.x, seed = this.seed;
    const c = { x: H.x + 5, y: H.y - 4 }, r = 5.6 * (1 + sh * 0.7);
    const closed = 1 - blink(t, this.blinks, 0.09);
    paper.piece(circlePoly(c, r + 1.2, 16).map(M), '#fff3e0', { seed: seed + 30, tear: 0.2, shadow: 0 });
    paper.piece(circlePoly(c, r, 16).map(M), '#e8742c', { seed: seed + 31, tear: 0.2, shadow: 0 });
    const pr = 2.6 * (1 - sh * 0.35), px = c.x + this.intent.look * 1.4;
    paper.piece(circlePoly({ x: px, y: c.y }, pr, 12).map(M), '#1a1214', { seed: seed + 32, tear: 0.1, shadow: 0 });
    paper.piece(circlePoly({ x: px - 1.2, y: c.y - 1.4 }, 1.1, 8).map(M), '#ffffff', { seed: seed + 33, tear: 0, shadow: 0 });
    if (closed > 0) {
      paper.piece([{ x: c.x - r - 2, y: c.y - r - 2 }, { x: c.x + r + 2, y: c.y - r - 2 }, { x: c.x + r + 2, y: c.y - r + 2 * r * closed + 1 }, { x: c.x - r - 2, y: c.y - r + 2 * r * closed + 1 }].map(M), this.look.body, { seed: seed + 34, tear: 0.2, shadow: 0 });
    }
  }
}
