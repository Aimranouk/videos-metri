import { Leap, Paper, Spring, clamp, noise1, type V } from '../../src';

export type Kind = 'emperor' | 'gentoo' | 'chinstrap' | 'rockhopper' | 'little' | 'adelie';
export type Mood = 'neutral' | 'shock' | 'angry' | 'sly' | 'blush' | 'sweat' | 'happy' | 'smug';

export interface Look {
  kind: Kind;
  back: string;
  backDark: string;
  belly: string;
  bellyShade: string;
  beak: string;
  feet: string;
}

export const LOOKS: Record<Kind, Look> = {
  emperor: { kind: 'emperor', back: '#27304a', backDark: '#151a2b', belly: '#fbf7ef', bellyShade: '#dfe3ee', beak: '#2a2430', feet: '#3a3340' },
  gentoo: { kind: 'gentoo', back: '#2b3550', backDark: '#171d30', belly: '#fffaf3', bellyShade: '#e2e5f0', beak: '#ff7a2f', feet: '#ff8f4a' },
  chinstrap: { kind: 'chinstrap', back: '#33344e', backDark: '#1b1b2e', belly: '#fffaf3', bellyShade: '#e3e3ef', beak: '#2b2633', feet: '#f2a3b4' },
  rockhopper: { kind: 'rockhopper', back: '#2c2f45', backDark: '#16182a', belly: '#fff8f0', bellyShade: '#e5e2ec', beak: '#e0432f', feet: '#f28a9a' },
  little: { kind: 'little', back: '#5f7fa8', backDark: '#3f5a80', belly: '#fbf6f1', bellyShade: '#e3e2ea', beak: '#2e2b36', feet: '#f0b7c0' },
  adelie: { kind: 'adelie', back: '#24283b', backDark: '#121523', belly: '#fffaf2', bellyShade: '#e2e3ee', beak: '#3a2a2c', feet: '#f0a2ae' },
};

/** A paper penguin seen from the front: an egg-shaped body that squashes, flaps, hops and talks. */
export class Penguin {
  root: V;
  look: Look;
  readonly name: string;
  intent = { look: null as V | null, talk: 0, mood: 'neutral' as Mood, flap: 0, flapBoth: false, tilt: 0, turn: 0, shake: 0, crouch: 0 };
  private readonly squash = new Spring({ x: 0, y: 0 }, 260, 12);
  private readonly tiltS = new Spring({ x: 0, y: 0 }, 90, 11);
  private readonly turnS = new Spring({ x: 0, y: 0 }, 70, 12);
  private readonly flapS = new Spring({ x: 0, y: 0 }, 160, 10);
  private readonly eyes = new Spring({ x: 0, y: 0 }, 110, 15);
  private readonly crestS = new Spring({ x: 0, y: 0 }, 60, 4);
  private leap: Leap | null = null;
  private flight = 0;
  private moodAmt = new Spring({ x: 0, y: 0 }, 40, 12);
  private lastMood: Mood = 'neutral';
  private t = 0;
  mouth = 0;
  blinkPhase: number;

  constructor(name: string, kind: Kind, root: V, readonly H: number, readonly seed: number, readonly extras: Record<string, boolean> = {}) {
    this.name = name;
    this.look = LOOKS[kind];
    this.root = { ...root };
    this.blinkPhase = (seed * 0.73) % 3;
  }

  get airborne(): boolean { return !!this.leap; }

  hop(to: V, apex: number): void {
    this.leap = new Leap({ ...this.root }, to, apex, 2600);
    this.flight = 0;
    this.squash.vel.x -= 7;
  }

  bump(amount: number): void { this.squash.vel.x += amount; }

  update(dt: number, t: number): void {
    this.t = t;
    const i = this.intent;
    if (this.leap) {
      this.flight += dt;
      const before = this.root.y;
      this.root = this.leap.at(this.flight);
      this.crestS.vel.y += (this.root.y - before) * 0.4;
      if (this.flight >= this.leap.duration) { this.root = { ...this.leap.to }; this.leap = null; this.squash.vel.x += 8; this.crestS.vel.y += 30; }
    }
    if (i.mood !== this.lastMood) { this.moodAmt.pos.x = 0; this.lastMood = i.mood; if (i.mood === 'shock') { this.squash.vel.x -= 5; this.crestS.vel.y -= 40; } }
    this.moodAmt.step({ x: 1, y: 0 }, dt);
    this.squash.step({ x: i.crouch * 0.12, y: 0 }, dt);
    const talkWobble = i.talk * noise1(t * 3, this.seed) * 0.05;
    this.tiltS.step({ x: i.tilt + talkWobble + i.shake * Math.sin(t * 60) * 0.03, y: 0 }, dt);
    this.turnS.step({ x: i.turn, y: 0 }, dt);
    this.flapS.step({ x: i.flap, y: 0 }, dt);
    this.crestS.step({ x: 0, y: 0 }, dt);
    let ex = 0, ey = 0;
    if (i.look) {
      const head = this.headPos();
      const dx = i.look.x - head.x, dy = i.look.y - head.y, d = Math.hypot(dx, dy) || 1;
      ex = dx / d; ey = dy / d * 0.7;
    }
    this.eyes.step({ x: ex, y: ey }, dt);
    // mouth: talking opens and closes the beak along a jittered rhythm
    const open = i.talk > 0 ? clamp(0.5 + 0.5 * Math.sin(t * 21 + noise1(t * 5, this.seed) * 3)) * (0.55 + 0.45 * Math.abs(noise1(t * 7, this.seed + 9))) : 0;
    this.mouth += (open * i.talk - this.mouth) * Math.min(1, dt * 30);
  }

  headPos(): V { return this.toWorld({ x: 0, y: -0.74 * this.H }); }

  /** Where the flipper on side `s` ends (the held pebble sits here). */
  flipperTip(s: number): V {
    const H = this.H, fl = this.flapS.pos.x;
    const raise = (this.intent.flapBoth || s === 1 ? fl : fl * 0.25) + 0.05 * Math.sin(this.t * 2 + s);
    const a = Math.PI / 2 - s * (0.28 + raise * 1.9);
    return this.toWorld({ x: s * 0.27 * H + Math.cos(a) * 0.36 * H, y: -0.58 * H + Math.sin(a) * 0.36 * H });
  }

  /** Local (feet origin, up = −y) to world, with squash, tilt and the hop stretch. */
  toWorld(p: V): V {
    const s = this.squash.pos.x;
    const stretch = this.leap ? -0.08 : 0;
    const sx = 1 + s - stretch * 0.5, sy = 1 - s + stretch;
    const a = this.tiltS.pos.x;
    const x = p.x * sx, y = p.y * sy;
    return { x: this.root.x + x * Math.cos(a) - y * Math.sin(a), y: this.root.y + x * Math.sin(a) + y * Math.cos(a) };
  }

  private egg(cy: number, rx: number, ry: number, fat: number, n = 26, dx = 0): V[] {
    const out: V[] = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const yn = -Math.cos(a);
      const f = 1 + fat * yn;
      out.push(this.toWorld({ x: dx + Math.sin(a) * rx * f, y: cy + yn * ry }));
    }
    return out;
  }

  private ell(c: V, rx: number, ry: number, n = 16, rot = 0): V[] {
    const out: V[] = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
      out.push(this.toWorld({ x: c.x + x * Math.cos(rot) - y * Math.sin(rot), y: c.y + x * Math.sin(rot) + y * Math.cos(rot) }));
    }
    return out;
  }

  draw(paper: Paper, lens = 1): void {
    const H = this.H, L = this.look, sd = this.seed * 100;
    const turn = this.turnS.pos.x;
    const fx = turn * 0.07 * H; // face shift
    const mood = this.intent.mood, m = this.moodAmt.pos.x;
    const lw = Math.max(1.2, H * 0.012) * lens;

    // veil behind the head
    if (this.extras.veil) {
      const sway = noise1(this.t * 0.9, this.seed) * 0.05 * H + this.tiltS.pos.x * H * 0.4;
      const pts = [
        this.toWorld({ x: -0.16 * H + fx, y: -0.96 * H }), this.toWorld({ x: 0.16 * H + fx, y: -0.96 * H }),
        this.toWorld({ x: 0.36 * H + sway, y: -0.45 * H }), this.toWorld({ x: 0.44 * H + sway * 1.4, y: -0.05 * H }),
        this.toWorld({ x: -0.44 * H + sway * 1.4, y: -0.05 * H }), this.toWorld({ x: -0.36 * H + sway, y: -0.45 * H }),
      ];
      paper.layer(0.72, () => paper.blob(pts, '#fffefb', { seed: sd + 90, tear: 1.2, shadow: 6, texture: 0.3 }));
    }

    paper.sheet({ shadow: H * 0.05, rim: { color: 'rgba(255,236,246,0.85)', width: H * 0.018 * lens }, shade: { color: 'rgba(30,20,60,0.22)', width: H * 0.05 }, texture: 0.5, anchor: this.root }, () => {
      // feet
      for (const s of [-1, 1]) paper.blob(this.ell({ x: s * 0.11 * H, y: -0.01 * H }, 0.085 * H, 0.03 * H, 12), L.feet, { seed: sd + 3 + s });
      // crests (rockhopper)
      if (L.kind === 'rockhopper') {
        const c = this.crestS.pos.y * 0.004 * H;
        for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
          const base = this.toWorld({ x: s * (0.08 + k * 0.025) * H + fx, y: (-0.83 - k * 0.01) * H });
          const tip = this.toWorld({ x: s * (0.2 + k * 0.05) * H + fx, y: (-0.98 - k * 0.035) * H + c * (1 + k * 0.3) });
          paper.tube([base, { x: (base.x + tip.x) / 2, y: (base.y + tip.y) / 2 - 0.03 * H }, tip], H * 0.03, H * 0.006, '#ffd23a', { seed: sd + 40 + k * 2 + s });
        }
        for (let k = 0; k < 3; k++) {
          const base = this.toWorld({ x: (k - 1) * 0.06 * H + fx, y: -0.96 * H });
          const tip = this.toWorld({ x: (k - 1) * 0.14 * H + fx, y: -1.12 * H + c * 1.4 });
          paper.tube([base, tip], H * 0.035, H * 0.008, '#1c1d2e', { seed: sd + 60 + k });
        }
      }
      // body
      paper.blob(this.egg(-0.5 * H, 0.31 * H, 0.5 * H, 0.17), L.back, { seed: sd + 1, tear: 1.2 });
      // flippers
      const fl = this.flapS.pos.x;
      for (const s of [-1, 1]) {
        const raise = (this.intent.flapBoth || s === 1 ? fl : fl * 0.25) + 0.05 * Math.sin(this.t * 2 + s);
        const sh = { x: s * 0.27 * H, y: -0.58 * H };
        const a = Math.PI / 2 - s * (0.28 + raise * 1.9);
        const tip = { x: sh.x + Math.cos(a) * 0.36 * H, y: sh.y + Math.sin(a) * 0.36 * H };
        const mid = { x: (sh.x + tip.x) / 2 + s * 0.04 * H, y: (sh.y + tip.y) / 2 };
        paper.tube([this.toWorld(sh), this.toWorld(mid), this.toWorld(tip)], H * 0.11, H * 0.03, L.back, { seed: sd + 10 + s });
      }
      paper.inside(() => {
        // belly
        const bellyTop = L.kind === 'emperor' ? -0.66 : L.kind === 'chinstrap' || L.kind === 'adelie' || L.kind === 'rockhopper' ? -0.7 : -0.66;
        const by = (bellyTop + -0.02) / 2;
        paper.blob(this.egg(by * H, 0.24 * H, ((-0.02 - bellyTop) / 2) * H, 0.15, 24, fx * 0.5), L.belly, { seed: sd + 2 });
        paper.layer(0.5, () => paper.blob(this.ell({ x: fx * 0.5 + 0.12 * H, y: -0.3 * H }, 0.1 * H, 0.24 * H, 14), L.bellyShade, { seed: sd + 5 }));
        if (L.kind === 'chinstrap' || L.kind === 'adelie' || L.kind === 'rockhopper') {
          // white face for the chinstrap and its strap; the adelie keeps a dark head
          if (L.kind === 'chinstrap') {
            paper.blob(this.ell({ x: fx, y: -0.74 * H }, 0.21 * H, 0.15 * H, 18), L.belly, { seed: sd + 6 });
            paper.line([-1, -0.5, 0, 0.5, 1].map(u => this.toWorld({ x: fx + u * 0.2 * H, y: -0.63 * H + (1 - u * u) * 0.04 * H })), '#1c1c2c', lw * 1.6);
          }
        }
        if (L.kind === 'gentoo') {
          for (const s of [-1, 1]) paper.blob(this.ell({ x: fx + s * 0.1 * H, y: -0.86 * H }, 0.075 * H, 0.03 * H, 12, s * 0.3), '#fffaf3', { seed: sd + 7 + s });
          paper.blob(this.ell({ x: fx, y: -0.9 * H }, 0.08 * H, 0.025 * H, 10), '#fffaf3', { seed: sd + 9 });
        }
        if (L.kind === 'emperor') {
          for (const s of [-1, 1]) paper.blob(this.ell({ x: fx + s * 0.22 * H, y: -0.7 * H }, 0.06 * H, 0.1 * H, 14, s * 0.4), '#f6b52c', { seed: sd + 12 + s });
          paper.layer(0.65, () => paper.blob(this.ell({ x: fx * 0.6, y: -0.6 * H }, 0.19 * H, 0.07 * H, 16), '#ffd98a', { seed: sd + 15 }));
        }
        if (L.kind === 'little') paper.blob(this.ell({ x: fx, y: -0.62 * H }, 0.2 * H, 0.06 * H, 14), '#e8eef5', { seed: sd + 16 });
        // cheeks
        const blush = (mood === 'blush' ? 0.85 * m : 0) + (mood === 'angry' ? 0.6 * m : 0) + 0.18;
        for (const s of [-1, 1]) paper.layer(blush, () => paper.blob(this.ell({ x: fx + s * 0.17 * H, y: -0.66 * H }, 0.05 * H, 0.03 * H, 12), mood === 'angry' ? '#ff4a5a' : '#ff8fb1', { seed: sd + 20 + s }));
        this.drawFace(paper, fx, lw);
        // bow tie / pearls
        if (this.extras.bowtie) {
          const c = { x: fx * 0.6, y: -0.57 * H };
          for (const s of [-1, 1]) paper.blob([this.toWorld(c), this.toWorld({ x: c.x + s * 0.11 * H, y: c.y - 0.05 * H }), this.toWorld({ x: c.x + s * 0.11 * H, y: c.y + 0.05 * H })], '#d8243f', { seed: sd + 30 + s });
          paper.blob(this.ell(c, 0.025 * H, 0.025 * H, 10), '#a3162d', { seed: sd + 33 });
        }
        if (this.extras.pearls) for (let k = 0; k < 9; k++) {
          const u = (k / 8) * 2 - 1;
          const p = { x: fx * 0.6 + u * 0.17 * H, y: -0.6 * H + (1 - u * u) * 0.05 * H };
          paper.blob(this.ell(p, 0.022 * H, 0.022 * H, 8), '#fff4e6', { seed: sd + 70 + k, shadow: 2 });
        }
      });
    });
    // tears of sweat, hearts and hats ride on top
    const head = this.headPos();
    if (mood === 'sweat') for (let k = 0; k < 3; k++) {
      const ph = (this.t * 1.3 + k / 3) % 1;
      const p = this.toWorld({ x: (k === 1 ? -1 : 1) * (0.22 + k * 0.03) * H, y: (-0.92 + ph * 0.25) * H });
      paper.layer(1 - ph, () => paper.blob([{ x: p.x, y: p.y - 0.045 * H }, { x: p.x + 0.022 * H, y: p.y }, { x: p.x, y: p.y + 0.02 * H }, { x: p.x - 0.022 * H, y: p.y }], '#8fdcff', { seed: sd + 80 + k, shadow: 2 }));
    }
    if (this.extras.hat) {
      const brim = this.ell({ x: fx * 0.8, y: -0.96 * H }, 0.17 * H, 0.035 * H, 16, -0.15);
      paper.sheet({ shadow: 5, rim: { color: 'rgba(255,240,250,.8)', width: 2 } }, () => {
        paper.blob(brim, '#f59ab8', { seed: sd + 50 });
        paper.blob(this.ell({ x: fx * 0.8 + 0.01 * H, y: -1.02 * H }, 0.1 * H, 0.07 * H, 16, -0.15), '#f59ab8', { seed: sd + 51 });
        paper.inside(() => paper.blob(this.ell({ x: fx * 0.8, y: -0.99 * H }, 0.11 * H, 0.018 * H, 12, -0.15), '#b93a6a', { seed: sd + 52 }));
      });
      paper.blob(this.ell({ x: fx * 0.8 + 0.09 * H, y: -1.03 * H }, 0.04 * H, 0.04 * H, 10), '#ffe6f0', { seed: sd + 53, shadow: 3 });
    }
    if (this.extras.bowler) {
      paper.sheet({ shadow: 5, rim: { color: 'rgba(255,240,250,.6)', width: 2 } }, () => {
        paper.blob(this.ell({ x: fx * 0.8, y: -0.97 * H }, 0.17 * H, 0.03 * H, 16, 0.08), '#2c2430', { seed: sd + 54 });
        paper.blob(this.egg(-1.04 * H, 0.11 * H, 0.08 * H, -0.1, 16, fx * 0.8), '#2c2430', { seed: sd + 55 });
        paper.inside(() => paper.blob(this.ell({ x: fx * 0.8, y: -0.99 * H }, 0.12 * H, 0.014 * H, 12, 0.08), '#7a2a3a', { seed: sd + 56 }));
      });
    }
    if (this.extras.crown) {
      for (let k = 0; k < 5; k++) {
        const u = (k / 4) * 2 - 1;
        const p = this.toWorld({ x: fx + u * 0.15 * H, y: -0.97 * H + u * u * 0.03 * H });
        paper.blob(this.ell({ x: 0, y: 0 }, 0.035 * H, 0.035 * H, 10).map(q => ({ x: q.x - this.root.x + p.x, y: q.y - this.root.y + p.y })), k % 2 ? '#ffd0df' : '#ff86ad', { seed: sd + 60 + k, shadow: 3 });
      }
    }
    void head;
  }

  private drawFace(paper: Paper, fx: number, lw: number): void {
    const H = this.H, L = this.look, sd = this.seed * 100;
    const mood = this.intent.mood, m = this.moodAmt.pos.x;
    const ey = -0.76 * H, ex = 0.1 * H;
    const shock = mood === 'shock' ? m : 0;
    const er = 0.058 * H * (1 + shock * 0.25);
    const lookX = this.eyes.pos.x * er * 0.45, lookY = this.eyes.pos.y * er * 0.35;
    // blink
    const bt = (this.t + this.blinkPhase) % 3.4;
    const blinkAmt = bt < 0.14 ? Math.sin((bt / 0.14) * Math.PI) : 0;
    let lid = blinkAmt;
    if (mood === 'sly' || mood === 'smug') lid = Math.max(lid, 0.45 * m);
    if (mood === 'angry') lid = Math.max(lid, 0.3 * m);
    const happyArc = mood === 'blush' || mood === 'happy';
    for (const s of [-1, 1]) {
      const c = { x: fx + s * ex, y: ey };
      if (happyArc && m > 0.5) {
        paper.line([-1, -0.5, 0, 0.5, 1].map(u => this.toWorld({ x: c.x + u * er, y: c.y + (u * u - 0.6) * er * 0.7 })), '#1a1424', lw * 2.2);
        continue;
      }
      // the adelie's white eye ring
      if (L.kind === 'adelie') paper.blob(this.ell(c, er * 1.45, er * 1.45, 16), '#ffffff', { seed: sd + 120 + s });
      paper.blob(this.ell(c, er, er * 1.12, 18), '#ffffff', { seed: sd + 100 + s });
      const iris = L.kind === 'rockhopper' ? '#d92a3a' : L.kind === 'emperor' ? '#5a3a24' : L.kind === 'little' ? '#c9a23a' : '#3a2a20';
      const pr = er * (0.62 - shock * 0.25);
      paper.blob(this.ell({ x: c.x + lookX, y: c.y + lookY + er * 0.08 }, pr, pr * 1.05, 14), iris, { seed: sd + 102 + s });
      paper.blob(this.ell({ x: c.x + lookX, y: c.y + lookY + er * 0.08 }, pr * 0.58, pr * 0.6, 12), '#120d16', { seed: sd + 104 + s });
      paper.blob(this.ell({ x: c.x + lookX - pr * 0.35, y: c.y + lookY - pr * 0.3 }, pr * 0.28, pr * 0.28, 8), '#ffffff', { seed: sd + 106 + s });
      if (lid > 0.02) {
        const top = c.y - er * 1.2, bottom = c.y - er * 1.2 + lid * er * 2.4;
        const slant = mood === 'angry' ? s * -0.35 : mood === 'sly' || mood === 'smug' ? s * 0.12 : 0;
        paper.blob([
          this.toWorld({ x: c.x - er * 1.2, y: top }), this.toWorld({ x: c.x + er * 1.2, y: top }),
          this.toWorld({ x: c.x + er * 1.2, y: bottom - slant * er * 1.2 }), this.toWorld({ x: c.x - er * 1.2, y: bottom + slant * er * 1.2 }),
        ], L.kind === 'chinstrap' ? '#f3efe9' : L.back, { seed: sd + 108 + s });
      }
      // brows
      const browY = c.y - er * 1.5 - shock * er * 0.5;
      const tiltB = mood === 'angry' ? s * -0.45 : mood === 'sweat' ? s * 0.35 : mood === 'sly' || mood === 'smug' ? s * 0.15 : shock ? s * 0.2 : 0;
      const browCol = L.kind === 'chinstrap' ? '#2a2638' : this.extras.whiteBrows ? '#f4f1ea' : '#0e0c18';
      const bw = this.extras.whiteBrows ? 2.2 : 1.5;
      paper.line([this.toWorld({ x: c.x - er * 0.9, y: browY - tiltB * er * -0.8 }), this.toWorld({ x: c.x + er * 0.9, y: browY + tiltB * er * -0.8 })], browCol, lw * bw * (this.extras.whiteBrows ? 2.2 : 1.6));
    }
    // glasses
    if (this.extras.glasses) for (const s of [-1, 1]) {
      const c = { x: fx + s * ex, y: ey };
      const ring = this.ell(c, er * 1.5, er * 1.4, 20);
      paper.line([...ring, ring[0]], '#c9a13a', lw * 1.4);
    }
    // beak: front view, upper half and a lower half that drops to talk
    const open = this.mouth * 0.07 * H + (mood === 'shock' ? m * 0.04 * H : 0);
    const by = -0.655 * H, bw = 0.06 * H;
    paper.blob([this.toWorld({ x: fx - bw, y: by }), this.toWorld({ x: fx + bw, y: by }), this.toWorld({ x: fx, y: by + 0.035 * H + open * 0.7 })], '#7a1f3a', { seed: sd + 110 });
    paper.blob([this.toWorld({ x: fx - bw * 0.8, y: by + open * 0.6 }), this.toWorld({ x: fx + bw * 0.8, y: by + open * 0.6 }), this.toWorld({ x: fx, y: by + 0.06 * H + open })], L.beak, { seed: sd + 111 });
    paper.blob([this.toWorld({ x: fx - bw, y: by - 0.012 * H }), this.toWorld({ x: fx + bw, y: by - 0.012 * H }), this.toWorld({ x: fx, y: by + 0.055 * H })], L.beak, { seed: sd + 112 });
    paper.layer(0.4, () => paper.blob([this.toWorld({ x: fx - bw * 0.5, y: by - 0.006 * H }), this.toWorld({ x: fx + bw * 0.2, y: by - 0.006 * H }), this.toWorld({ x: fx - bw * 0.1, y: by + 0.03 * H })], '#ffffff', { seed: sd + 113 }));
  }
}
