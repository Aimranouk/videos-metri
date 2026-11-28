import {
  Camera, type Framing, Particles, type PropSet, Stage, type Stereo, type V, building, circlePoly, drawProps, envelope,
  fillGradient, grain, hash, layoutLetters, overshoot, ramp, scatter, smoothstep, textWidth, vignette, wash,
} from '../../src';
import { Cat, drawFish } from './Cat';
import { Pigeon, type PigeonLook } from './Pigeon';
import { drawBubble, drawFeather } from './bubble';
import { chismeSoundtrack } from './sound';

const W = 1080, H = 1920;
const SILL = 880;
const WIRE_A = { x: 330, y: 1010 }, WIRE_B = { x: 1004, y: 986 };
const BOWL = { x: 252, y: SILL - 30 };

/** Scene times of the story's beats. */
export const T = {
  spy: 2.6, reach: 3.3, dip: 3.85, grab: 4.0, gulp: 4.65,
  hop1: 6.0, wh1: 6.7, popA: 9.7, hop2: 11.3, wh2: 11.95, popB: 15.4,
  shout: 16.85, reveal: 19.45, catHop: 19.95, lick: 20.75, notice: 21.35, burp: 23.45, flee: 23.8, smug: 25.25, end: 30.3,
} as const;

const LOOKS: PigeonLook[] = [
  { body: '#8f98b8', back: '#6c7497', belly: '#b6bdd6', wing: '#7f88ab', bar: '#3e4364', neckA: '#4fae8e', neckB: '#9a5fb0', rim: '#ffe6cc', tail: '#565c7e' },
  { body: '#c79bb8', back: '#a07894', belly: '#e6c8d8', wing: '#b388a6', bar: '#6a3f5c', neckA: '#58b7a0', neckB: '#d06f9c', rim: '#ffe6d6', tail: '#7d566f' },
  { body: '#d9b98f', back: '#b8946a', belly: '#f0ddbd', wing: '#c9a477', bar: '#7a5634', neckA: '#6fb39a', neckB: '#b07ab0', rim: '#fff0d0', tail: '#8f6c48' },
];

type Shot = 'intro' | 'spy' | 'mid1' | 'mid2' | 'shout' | 'reveal' | 'burp' | 'smug';

interface Caption { lines: string[]; from: number; to: number; hot?: boolean; y?: number; size?: number }

const CAPTIONS: Caption[] = [
  { lines: ['Paco, la paloma más cotilla', 'del barrio, lo vio todo.'], from: 2.75, to: 5.9 },
  { lines: ['«Psst... Lola... el gato', 'se ha comido un pez»'], from: 6.8, to: 9.6 },
  { lines: ['«¿¡Qué me dices!?»'], from: 9.75, to: 11.2 },
  { lines: ['«Mari... dicen que el gato', 'se ha comido un TIBURÓN»'], from: 12.05, to: 15.3 },
  { lines: ['«¿¡Un tiburón!?»'], from: 15.45, to: 16.75 },
  { lines: ['«¡¡UN TIBURÓN', 'SE HA COMIDO', 'AL GATO!!»'], from: 17.0, to: 19.4, hot: true },
  { lines: ['Spoiler: el gato', 'está perfectamente.'], from: 20.35, to: 22.9 },
  { lines: ['Así nacen', 'los chismes.'], from: 25.75, to: 30.3, size: 78 },
  { lines: ['¿Tú también lo habrías contado?'], from: 27.6, to: 30.3, y: 1640, size: 40 },
];

export class ChismeScene extends Stage {
  private readonly cam = new Camera(W / 2, { width: W, height: H, stiffness: 7, damping: 5.5, handheld: 3, ease: 3 });
  private readonly birds: Pigeon[];
  private readonly cat: Cat;
  private readonly feathers = new Particles({ seed: 7, gravity: 90, drag: 2.2, flow: (_x, y) => ({ x: 30 + Math.sin(y * 0.01) * 25, y: 20 }) });
  private readonly sky: PropSet[];
  private shot: Shot = 'intro';
  private shotAt = 0;
  private prev = -1;
  private fishInBowl = true;
  private bone: { p: V; v: V; a: number; spin: number; landed: boolean } | null = null;
  private readonly history: string[] = [];

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: T.end, width: W, height: H, preroll: 0.6 });
    this.paper.light = { x: 0.55, y: 0.75 };
    this.birds = [
      new Pigeon(430, 0, LOOKS[0], 1000, -1, [1.4, 5.9, 10.4, 14.2, 20.1]),
      new Pigeon(610, 0, LOOKS[1], 2000, 1, [2.1, 8.1, 16.2, 20.6]),
      new Pigeon(790, 0, LOOKS[2], 3000, 1, [0.9, 6.2, 9.0, 13.4, 20.9]),
    ];
    for (const b of this.birds) b.y = this.wire(b.x);
    this.cat = new Cat({ x: 175, y: SILL }, 1.05, [1.8, 7.5, 12.6, 18.0, 22.2]);
    const layers: [number, number, string[], number][] = [[0.2, 1560, ['#a8719a', '#9d6a93'], 0.05], [0.42, 1700, ['#74507f', '#6c4a79'], 0.16], [0.66, 1840, ['#4b3662', '#533b6a'], 0.22]];
    this.sky = layers.map(([d, ground, colors, lit], i) => scatter({
      seed: 40 + i, from: this.cam.toLayer(-900, d), to: this.cam.toLayer(2200, d), spacing: [60 + i * 20, 120 + i * 30], ground: () => ground,
      makers: [{ make: building({ width: [90 + i * 30, 170 + i * 50], height: [160 + i * 120, 420 + i * 190], colors, window: '#ffd38a', lit, base: 900 }), weight: 1 }],
    }));
  }

  /** The wire's height at x, sagging under every perched pigeon. */
  wire(x: number): number {
    const { x: ax, y: ay } = WIRE_A, { x: bx, y: by } = WIRE_B;
    const cx = Math.min(bx, Math.max(ax, x)), u = (cx - ax) / (bx - ax);
    let y = ay + (by - ay) * u + 22 * 4 * u * (1 - u);
    for (const b of this.birds ?? []) {
      if (!b.perched) continue;
      const load = 12 + b.bounce.pos.x * 0.25, p = Math.min(bx - 1, Math.max(ax + 1, b.x));
      y += load * (cx < p ? (cx - ax) / (p - ax) : (bx - cx) / (bx - p));
    }
    return y;
  }

  private cross(at: number, t: number): boolean { return this.prev < at && t >= at; }

  private framing(s: Shot, t: number): Framing {
    const since = t - this.shotAt;
    switch (s) {
      case 'intro': return { x: 560, y: 1010 - since * 10, zoom: 1.0 + since * 0.025, handheld: 3 };
      case 'spy': return { x: 250, y: 780, zoom: 2.0 + since * 0.04, handheld: 4 };
      case 'mid1': return { x: 590, y: 890, zoom: t > T.popA ? 2.2 : 2.05, handheld: 4 };
      case 'mid2': return { x: 760, y: 890, zoom: t > T.popB ? 2.2 : 2.05, handheld: 4 };
      case 'shout': return { x: 640, y: 840, zoom: 1.22, handheld: 16 * (1 - ramp(since, 0.2, 2.2)) + 4, roll: 0.035 };
      case 'reveal': return { x: 480, y: 930, zoom: 1.3 + since * 0.015, handheld: 2.5 };
      case 'burp': return { x: 400, y: 880, zoom: 1.55, handheld: since < 1 ? 6 : 4 };
      case 'smug': return { x: 300, y: 850, zoom: 1.6 + 0.85 * ramp(since, 0, 2.6), handheld: 2 };
    }
  }

  private setShot(s: Shot, t: number, cut: boolean): void {
    if (this.shot === s) return;
    this.shot = s; this.shotAt = t;
    this.history.push(`${s}@${t.toFixed(2)}`);
    if (cut) this.cam.cut(this.framing(s, t));
  }

  protected start(): void { this.cam.cut(this.framing('intro', 0)); }

  protected update(t: number, dt: number): void {
    const [paco, lola, mari] = this.birds, cat = this.cat;
    for (const b of this.birds) b.rest();
    const settle = this.settling;
    if (!settle) {
      // shots
      if (t >= T.smug) this.setShot('smug', t, false);
      else if (t >= T.burp - 0.25) this.setShot('burp', t, true);
      else if (t >= T.reveal) this.setShot('reveal', t, true);
      else if (t >= T.shout) this.setShot('shout', t, true);
      else if (t >= T.hop2) this.setShot('mid2', t, false);
      else if (t >= T.hop1) this.setShot('mid1', t, true);
      else if (t >= T.spy) this.setShot('spy', t, true);
      // title letters
      for (let i = 0; i < 9; i++) if (i !== 2 && this.cross(0.35 + i * 0.07, t)) this.cue('letter', { gain: 0.6, pan: (i - 4) / 6, data: { i } });
      if (this.cross(1.2, t)) this.cue('coo', { gain: 0.5, pan: 0.3, data: { seed: 1 } });
    }

    // —— Paco: the witness ——
    paco.intent.face = t < T.hop1 ? -1 : t < T.notice + 0.35 ? 1 : -1;
    if (t >= T.spy && t < T.hop1) { paco.intent.lean = 0.45; paco.intent.look = 1; }
    if (t >= T.gulp && t < T.hop1) { paco.intent.shock = envelope(t, T.gulp, T.gulp + 0.05, T.gulp + 0.8, T.gulp + 1.0); paco.intent.beak = paco.intent.shock * 0.7; }
    if (this.cross(T.gulp + 0.05, t)) this.cue('gasp', { gain: 0.5, pan: 0.4, data: { seed: 2, pitch: 1 } });
    if (this.cross(T.hop1 + 0.2, t)) { paco.hop(528, this.wire(528) + 12, 56); this.cue('hop', { gain: 0.5, pan: -0.1 }); }
    if (t >= T.wh1 && t < T.popA - 0.1) { paco.intent.lean = 1; paco.intent.wing = 1; paco.intent.talk = true; paco.intent.look = 1; }
        if (t >= T.popA && t < T.shout) paco.intent.lean = 0.15 * envelope(t, T.popA, T.popA + 0.3, T.hop2, T.hop2 + 0.3);

    // —— Lola ——
    lola.intent.face = t < T.hop1 + 0.6 ? 1 : t < T.hop2 ? -1 : t < T.notice + 0.15 ? 1 : -1;
    if (t >= T.wh1 && t < T.popA) lola.intent.lean = 0.25;
    if (t >= T.popA && t < T.hop2) { lola.intent.shock = envelope(t, T.popA, T.popA + 0.06, T.hop2 - 0.4, T.hop2); lola.intent.beak = lola.intent.shock * 0.8; }
    if (this.cross(T.popA, t)) { this.cue('pop', { gain: 0.7, pan: 0.1 }); this.cue('gasp', { gain: 0.7, pan: 0.1, data: { seed: 3, pitch: 1.25 } }); }
    if (this.cross(T.hop2 + 0.15, t)) { lola.hop(712, this.wire(712) + 12, 50); this.cue('hop', { gain: 0.5, pan: 0.3 }); }
    if (t >= T.wh2 && t < T.popB - 0.1) { lola.intent.lean = 1; lola.intent.wing = 1; lola.intent.talk = true; lola.intent.look = 1; }
    
    // —— Mari ——
    mari.intent.face = t < T.hop2 + 0.5 ? 1 : -1;
    if (t >= T.wh2 && t < T.popB) mari.intent.lean = 0.25;
    if (t >= T.popB && t < T.shout) { mari.intent.shock = ramp(t, T.popB, T.popB + 0.06); mari.intent.beak = 0.7; }
    if (this.cross(T.popB, t)) { this.cue('pop', { gain: 0.75, pan: 0.4 }); this.cue('gasp', { gain: 0.8, pan: 0.4, data: { seed: 4, pitch: 1.5 } }); }
    if (this.cross(T.shout - 0.15, t)) { mari.hop(806, this.wire(806) + 12, 70); }
    if (t >= T.shout && t < T.reveal) {
      mari.intent.beak = 1; mari.intent.talk = t > T.shout + 0.25; mari.intent.lean = -0.4; mari.intent.shock = 1;
      paco.intent.shock = lola.intent.shock = 1; paco.intent.beak = lola.intent.beak = 0.8; paco.intent.lean = lola.intent.lean = -0.5;
    }
    if (this.cross(T.shout + 0.1, t)) {
      this.cue('pop', { gain: 1, pan: 0 }); this.cue('shout', { gain: 1, pan: 0.3 });
      for (const b of [paco, lola]) this.feathers.emit({ x: b.x, y: b.y - 60 }, 9, { angle: -Math.PI / 2, spread: 2.6, speed: [120, 380], life: [1.6, 2.8], size: [9, 14] });
    }
    if (this.cross(T.shout + 0.25, t)) this.cue('gasp', { gain: 0.8, pan: -0.2, data: { seed: 5, pitch: 1.1 } });
    // the gossip carries on while the cat walks out behind them
    if (t >= T.reveal && t < T.notice) { mari.intent.talk = true; mari.intent.lean = 0.3; paco.intent.lean = lola.intent.lean = 0.3; }
    for (const k of [0, 0.4, 0.9]) if (this.cross(T.reveal + 0.2 + k, t)) this.cue('pss', { gain: 0.35, pan: 0.4, data: { seed: 30 + k * 10 } });
    if (t >= T.notice && t < T.flee) {
      mari.intent.shock = ramp(t, T.notice, T.notice + 0.08);
      lola.intent.shock = ramp(t, T.notice + 0.25, T.notice + 0.33);
      paco.intent.shock = ramp(t, T.notice + 0.45, T.notice + 0.53);
      for (const b of this.birds) { b.intent.lean = -0.3; b.intent.look = 1; }
    }
    if (this.cross(T.notice + 0.5, t)) this.cue('gasp', { gain: 0.45, pan: 0, data: { seed: 6, pitch: 0.9 } });
    if (t >= T.burp && t < T.flee) for (const b of this.birds) b.intent.shock = 1;
    [paco, lola, mari].forEach((b, i) => {
      if (this.cross(T.flee + i * 0.12, t)) {
        b.flee([340, 260, 300][i]);
        this.cue('flap', { gain: 0.7, pan: (b.x - 540) / 600, data: { seed: 40 + i } });
        this.feathers.emit({ x: b.x, y: b.y - 50 }, 7, { angle: -Math.PI / 2, spread: 2.8, speed: [80, 260], life: [2, 3.4], size: [9, 14] });
      }
    });

    for (const b of this.birds) {
      b.lens = this.cam.zoom ** -0.55;
      b.update(dt, x => this.wire(x));
      if (b.consumeLanding()) this.cue('land', { gain: 0.6, pan: (b.x - 540) / 600 });
    }

    // —— the cat ——
    const ci = cat.intent;
    ci.face = 1; ci.reach = 0; ci.mouth = 0; ci.cam = 0; ci.tilt = 0;
    ci.lid = t < T.gulp ? 0.15 : 0.45;
    if (t >= T.reach && t < T.gulp + 0.1) {
      ci.reach = 1;
      ci.pawTo = t < T.grab ? cat.toLocal({ x: BOWL.x - 2, y: BOWL.y - 6 + 10 * ramp(t, T.reach, T.dip) }) : { x: 40, y: -106 };
      ci.lid = 0;
    }
    if (this.cross(T.dip, t)) this.cue('dip', { gain: 0.5, pan: -0.5 });
    if (this.cross(T.grab, t)) { this.fishInBowl = false; ci.holding = true; }
    if (this.cross(T.gulp, t)) { ci.holding = false; this.cue('gulp', { gain: 0.8, pan: -0.5 }); }
    if (t >= T.gulp && t < T.gulp + 0.35) ci.mouth = 0.5;
    if (this.cross(T.catHop, t)) { cat.hop({ x: 296, y: SILL }); this.cue('hop', { gain: 0.35, pan: -0.5 }); }
    if (cat.consumeLanding()) this.cue('catland', { gain: 0.6, pan: -0.5 });
    if (t >= T.lick && t < T.lick + 1.2) {
      ci.reach = 1; ci.pawTo = { x: 36, y: -96 + 6 * Math.sin((t - T.lick) * 15) }; ci.tilt = -0.12; ci.lid = 0.8;
    }
    for (const k of [0.25, 0.55, 0.85]) if (this.cross(T.lick + k, t)) this.cue('lick', { gain: 0.5, pan: -0.5, data: { seed: 50 + k * 10 } });
    if (t >= T.burp && t < T.burp + 0.55) { ci.mouth = 1; ci.lid = 0.3; }
    if (this.cross(T.burp, t)) this.cue('burp', { gain: 1, pan: -0.4 });
    if (this.cross(T.burp + 0.2, t)) { const m = cat.mouthPoint; this.bone = { p: { ...m }, v: { x: 210, y: -430 }, a: 0, spin: 11, landed: false }; }
    if (t >= T.smug) { ci.cam = 1; ci.lid = t > T.smug + 1.35 && t < T.smug + 1.75 ? 1 : 0.55; }
    if (this.cross(T.smug + 2.05, t)) this.cue('mrrp', { gain: 0.7, pan: -0.2 });
    cat.lens = this.cam.zoom ** -0.55;
    cat.update(dt);

    if (this.bone && !this.bone.landed) {
      const b = this.bone;
      b.v.y += 1500 * dt; b.p.x += b.v.x * dt; b.p.y += b.v.y * dt; b.a += b.spin * dt;
      const floor = b.p.x > WIRE_A.x ? this.wire(b.p.x) - 4 : SILL - 4;
      if (b.v.y > 0 && b.p.y >= floor) {
        if (Math.abs(b.v.y) > 260) { b.v.y *= -0.35; b.v.x *= 0.5; b.spin *= -0.4; b.p.y = floor; this.cue('bone', { gain: 0.7, pan: 0 }); }
        else { b.landed = true; b.p.y = floor; b.a = 0.2; }
      }
    }
    this.feathers.update(dt);
    if (!settle) this.prev = t;
  }

  protected lateUpdate(t: number, dt: number): void { this.cam.frame(this.framing(this.shot, t), dt, t); }

  probe(): Record<string, unknown> {
    return {
      ...super.probe(), shot: this.shot, zoom: +this.cam.zoom.toFixed(2),
      birds: this.birds.map(b => `${Math.round(b.x)},${Math.round(b.y)}`), cat: `${Math.round(this.cat.root.x)},${Math.round(this.cat.root.y)}`,
      shots: this.history,
    };
  }

  soundtrack(sampleRate: number): Stereo | null {
    return chismeSoundtrack(this.sound.cues, this.videoLength, sampleRate, v => this.videoTime(v));
  }

  protected draw(t: number, frame: number): void {
    const { ctx, paper, cam } = this;
    fillGradient(ctx, [[0, '#2b2a62'], [0.34, '#6f4a8e'], [0.58, '#d9757a'], [0.78, '#f4ad7c'], [1, '#f8d49c']]);
    paper.edgeColor = 'rgba(255,240,220,0.25)';
    cam.layer(paper, 0.03, () => {
      paper.layer(0.55, () => {
        const g = ctx.createRadialGradient(760, 1330, 40, 760, 1330, 520);
        g.addColorStop(0, 'rgba(255,226,170,0.9)'); g.addColorStop(1, 'rgba(255,190,140,0)');
        paper.context.fillStyle = g; paper.context.fillRect(200, 800, 1200, 1100);
      }, 'screen');
      paper.piece(circlePoly({ x: 760, y: 1330 }, 140, 40), '#ffe4ad', { seed: 5, tear: 2, shadow: 0, edge: false });
    });
    cam.layer(paper, 0.07, () => {
      for (const [i, x, y, w] of [[0, 140, 520, 340], [1, 760, 360, 420], [2, 520, 760, 300], [3, 980, 640, 260]] as const) {
        paper.blob([{ x: x - w / 2, y }, { x: x - w / 4, y: y - 26 }, { x: x + w / 6, y: y - 34 }, { x: x + w / 2, y: y - 6 }, { x: x + w / 3, y: y + 12 }, { x: x - w / 3, y: y + 12 }], ['#e7a2a4', '#c98aa8', '#f0b49a', '#d99aa6'][i], { seed: 60 + i, tear: 3, shadow: 0, edge: false });
      }
    });
    paper.edgeColor = 'rgba(255,240,220,0.12)';
    [0.2, 0.42, 0.66].forEach((d, i) => cam.layer(paper, d, v => drawProps(paper, this.sky[i], v.from, v.to, () => 0, t)));
    paper.edgeColor = 'rgba(255,246,230,0.6)';
    cam.layer(paper, 1, () => this.drawSet(t));
    vignette(ctx, [40, 15, 50], 0.38);
    this.drawTitle(t);
    for (const c of CAPTIONS) this.drawCaption(c, t);
    grain(ctx, frame, 0.07);
    wash(ctx, '#ffffff', 0.35 * envelope(t, T.shout + 0.05, T.shout + 0.08, T.shout + 0.12, T.shout + 0.25), 'screen');
    wash(ctx, '#140a1c', 1 - smoothstep(0, 0.5, t) + smoothstep(T.end - 0.7, T.end, t));
  }

  private drawSet(t: number): void {
    const { paper } = this;
    const [paco, lola, mari] = this.birds, cat = this.cat;
    // facade
    paper.sheet({ shadow: 14, rim: { color: '#ffc59a', width: 4 }, shade: { color: 'rgba(40,10,30,0.3)', width: 18 } }, () => {
      paper.piece([{ x: -700, y: 110 }, { x: 330, y: 110 }, { x: 330, y: 2700 }, { x: -700, y: 2700 }], '#c4644c', { seed: 100, tear: 2 });
      paper.piece([{ x: -700, y: 80 }, { x: 352, y: 80 }, { x: 352, y: 128 }, { x: -700, y: 128 }], '#a94f3d', { seed: 101, tear: 1.5 });
      paper.inside(() => {
        for (let row = 0; row < 60; row++) for (let col = 0; col < 9; col++) {
          const h = hash(row * 31 + col * 7);
          if (h > 0.18) continue;
          const x = -560 + col * 100 + (row % 2) * 50, y = 150 + row * 42;
          paper.piece([{ x, y }, { x: x + 64, y }, { x: x + 64, y: y + 22 }, { x, y: y + 22 }], h < 0.09 ? '#b35640' : '#d47558', { seed: 110 + row * 9 + col, tear: 0.8, shadow: 0, edge: false });
        }
      });
    });
    // upper window, shutters closed
    this.shuttered(250, 150);
    this.shuttered(1260, 170);
    // the lit window: interior first
    paper.sheet({ shadow: 0, edge: false }, () => {
      const g = paper.context.createLinearGradient(0, 590, 0, SILL);
      g.addColorStop(0, '#f7c27f'); g.addColorStop(1, '#e9965c');
      paper.piece([{ x: 66, y: 588 }, { x: 304, y: 588 }, { x: 304, y: SILL }, { x: 66, y: SILL }], g, { seed: 130, tear: 1 });
      paper.piece([{ x: 196, y: 630 }, { x: 266, y: 630 }, { x: 266, y: 700 }, { x: 196, y: 700 }], '#a8574a', { seed: 131, tear: 0.6 });
      paper.piece([{ x: 204, y: 638 }, { x: 258, y: 638 }, { x: 258, y: 692 }, { x: 204, y: 692 }], '#7fb3c4', { seed: 132, tear: 0.5 });
      paper.piece(circlePoly({ x: 231, y: 668 }, 12, 12), '#f5d27a', { seed: 133, tear: 0.4 });
    });
    paper.layer(0.5, () => {
      const g = paper.context.createRadialGradient(130, 640, 10, 130, 640, 260);
      g.addColorStop(0, 'rgba(255,236,180,0.9)'); g.addColorStop(1, 'rgba(255,200,120,0)');
      paper.context.fillStyle = g; paper.context.fillRect(66, 588, 238, SILL - 588);
    }, 'screen');
    // curtain
    paper.sheet({ shadow: 6, rim: { color: '#ffd1d6', width: 2 } }, () => {
      paper.blob([{ x: 66, y: 590 }, { x: 120, y: 590 }, { x: 104, y: 700 }, { x: 92, y: 860 }, { x: 66, y: 870 }], '#d9667a', { seed: 140, tear: 1.2 });
      paper.inside(() => paper.line([{ x: 84, y: 600 }, { x: 80, y: 860 }], 'rgba(120,30,50,0.4)', 3));
    });
    if (!cat.outside) cat.draw(paper, t);
    this.drawBowl(t);
    // frame and sill
    paper.sheet({ shadow: 10, rim: { color: '#fff7e6', width: 3 }, shade: { color: 'rgba(60,30,30,0.3)', width: 8 } }, () => {
      paper.piece([{ x: 52, y: 570 }, { x: 318, y: 570 }, { x: 318, y: 590 }, { x: 52, y: 590 }], '#efe1c7', { seed: 150, tear: 1 });
      paper.piece([{ x: 52, y: 570 }, { x: 68, y: 570 }, { x: 68, y: SILL }, { x: 52, y: SILL }], '#efe1c7', { seed: 151, tear: 0.8 });
      paper.piece([{ x: 302, y: 570 }, { x: 318, y: 570 }, { x: 318, y: SILL }, { x: 302, y: SILL }], '#efe1c7', { seed: 152, tear: 0.8 });
      paper.piece([{ x: 30, y: SILL }, { x: 346, y: SILL }, { x: 340, y: SILL + 26 }, { x: 36, y: SILL + 26 }], '#e8d6b8', { seed: 153, tear: 1 });
      paper.inside(() => paper.piece([{ x: 30, y: SILL + 16 }, { x: 346, y: SILL + 16 }, { x: 340, y: SILL + 26 }, { x: 36, y: SILL + 26 }], '#bfa98a', { seed: 154, tear: 0.6, shadow: 0 }));
    });
    // a pot of geraniums at the end of the sill
    paper.sheet({ shadow: 7, rim: { color: '#ffd9b0', width: 2 } }, () => {
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i - 2.5) * 0.35, l = 40 + hash(i + 3) * 14;
        paper.ribbon([{ x: 72, y: SILL - 34 }, { x: 72 + Math.cos(a) * l * 0.6, y: SILL - 34 + Math.sin(a) * l * 0.6 }, { x: 72 + Math.cos(a) * l, y: SILL - 34 + Math.sin(a) * l }], u => 7 * Math.sin(Math.PI * u) + 1, '#4f8a4a', { seed: 160 + i, tear: 0.5 });
      }
      paper.piece([{ x: 48, y: SILL - 38 }, { x: 96, y: SILL - 38 }, { x: 90, y: SILL }, { x: 54, y: SILL }], '#c9683f', { seed: 170, tear: 0.8 });
      for (let i = 0; i < 4; i++) paper.piece(circlePoly({ x: 56 + i * 12 + hash(i) * 6, y: SILL - 82 - hash(i + 9) * 18 }, 9, 10), i % 2 ? '#e8344f' : '#f05468', { seed: 175 + i, tear: 0.8 });
    });
    if (cat.outside) cat.draw(paper, t);
    // pole and wire
    paper.sheet({ shadow: 10, rim: { color: '#ffc89a', width: 3 }, shade: { color: 'rgba(20,5,20,0.35)', width: 9 } }, () => {
      paper.piece([{ x: 996, y: 900 }, { x: 1034, y: 900 }, { x: 1040, y: 2700 }, { x: 992, y: 2700 }], '#5d4236', { seed: 180, tear: 1.2 });
      paper.piece([{ x: 950, y: 968 }, { x: 1080, y: 962 }, { x: 1080, y: 980 }, { x: 950, y: 986 }], '#4e372d', { seed: 181, tear: 0.8 });
      paper.piece(circlePoly({ x: 1004, y: 960 }, 8, 10, 6), '#9ac7c2', { seed: 182, tear: 0.3 });
    });
    const pts: V[] = [];
    for (let x = WIRE_A.x; x <= WIRE_B.x; x += 8) pts.push({ x, y: this.wire(x) });
    paper.line(pts, '#2a1f30', 3.4 * this.cam.zoom ** -0.4);
    for (const b of [paco, lola, mari]) b.draw(paper, t);
    if (this.bone) this.drawBone(this.bone.p, this.bone.a);
    this.feathers.draw((p, u) => drawFeather(paper, p, p.size, p.seed * 6 + p.age * (p.seed > 0.5 ? 3 : -3), ['#e9e4f0', '#c9b6d2', '#d8c4aa'][Math.floor(p.seed * 3)], Math.floor(p.seed * 1e4), 1 - smoothstep(0.75, 1, u)));
    // bubbles
    drawBubble(paper, 'fish', { x: 665, y: 735 }, 100, lola.head, t, T.popA, T.hop2 - 0.15, 400);
    drawBubble(paper, 'shark', { x: 830, y: 735 }, 100, mari.head, t, T.popB, T.shout - 0.1, 500);
    drawBubble(paper, 'eaten', { x: 600, y: 545 }, 215, mari.head, t, T.shout + 0.1, T.reveal - 0.2, 600);
  }

  private shuttered(y: number, h: number): void {
    const { paper } = this;
    paper.sheet({ shadow: 8, rim: { color: '#d9ffe6', width: 2 }, shade: { color: 'rgba(10,20,20,0.3)', width: 6 } }, () => {
      paper.piece([{ x: 62, y }, { x: 184, y }, { x: 184, y: y + h }, { x: 62, y: y + h }], '#4f8a6b', { seed: 190 + y, tear: 1 });
      paper.piece([{ x: 186, y }, { x: 308, y }, { x: 308, y: y + h }, { x: 186, y: y + h }], '#4a8265', { seed: 191 + y, tear: 1 });
      paper.inside(() => { for (let k = y + 14; k < y + h - 6; k += 16) paper.line([{ x: 66, y: k }, { x: 304, y: k + 2 }], 'rgba(20,50,35,0.45)', 3); });
    });
    paper.piece([{ x: 44, y: y + h }, { x: 326, y: y + h }, { x: 320, y: y + h + 18 }, { x: 50, y: y + h + 18 }], '#e8d6b8', { seed: 192 + y, tear: 0.8, shadow: 6 });
  }

  private drawBowl(t: number): void {
    const { paper } = this, cat = this.cat;
    paper.layer(0.5, () => paper.piece(circlePoly(BOWL, 31, 28), '#bfe6f2', { seed: 200, tear: 0.6, shadow: 0 }));
    paper.layer(0.55, () => paper.piece([...circlePoly(BOWL, 29, 28).filter(p => p.y > BOWL.y - 12)], '#5fb7d4', { seed: 201, tear: 0.4, shadow: 0 }));
    if (this.fishInBowl) {
      const a = t * 1.6;
      drawFish(paper, { x: BOWL.x + Math.cos(a) * 12, y: BOWL.y + 6 + Math.sin(a * 2) * 3 }, 22, Math.sin(a) > 0 ? Math.PI : 0, '#3fa7c9', 210, 1);
    } else if (cat.intent.holding) {
      const p = cat.paw;
      drawFish(paper, { x: p.x + 2, y: p.y - 6 }, 22, -0.9 + Math.sin(t * 30) * 0.3, '#3fa7c9', 210, 3);
    }
    paper.line([{ x: BOWL.x - 16, y: BOWL.y - 18 }, { x: BOWL.x - 22, y: BOWL.y - 4 }], 'rgba(255,255,255,0.85)', 3);
    paper.piece([{ x: BOWL.x - 16, y: BOWL.y - 32 }, { x: BOWL.x + 16, y: BOWL.y - 32 }, { x: BOWL.x + 16, y: BOWL.y - 27 }, { x: BOWL.x - 16, y: BOWL.y - 27 }], '#d9f2fa', { seed: 202, tear: 0.3, shadow: 2 });
  }

  private drawBone(p: V, a: number): void {
    const { paper } = this, ca = Math.cos(a), sa = Math.sin(a);
    const T2 = (x: number, y: number): V => ({ x: p.x + x * ca - y * sa, y: p.y + x * sa + y * ca });
    paper.sheet({ shadow: 4, rim: { color: '#ffffff', width: 1.5 } }, () => {
      paper.tube([T2(-14, 0), T2(12, 0)], 2.4, 2, '#f4efe2', { seed: 220, tear: 0.2 });
      for (let i = 0; i < 3; i++) { const x = -8 + i * 7; paper.tube([T2(x, -7), T2(x + 2, 0), T2(x, 7)], 1.6, 1.4, '#f4efe2', { seed: 221 + i, tear: 0.1 }); }
      paper.piece([T2(12, -6), T2(24, 0), T2(12, 6)], '#f4efe2', { seed: 225, tear: 0.2 });
      paper.piece([T2(-14, 0), T2(-22, -6), T2(-20, 0), T2(-22, 6)], '#f4efe2', { seed: 226, tear: 0.2 });
    });
  }

  private drawTitle(t: number): void {
    const { ctx, paper } = this;
    const alpha = 1 - smoothstep(2.2, 2.6, t);
    if (alpha <= 0) return;
    const font = '800 150px Montserrat, sans-serif', text = 'EL CHISME';
    const letters = layoutLetters(ctx, text, font), x0 = (W - textWidth(ctx, text, font)) / 2;
    paper.sheet({ shadow: 14, rim: { color: '#ffffff', width: 3 }, alpha }, () => {
      letters.forEach((l, i) => {
        if (l.ch === ' ') return;
        const u = (t - 0.35 - i * 0.07) / 0.45;
        if (u <= 0) return;
        const y = 380 - (1 - overshoot(Math.min(1, u), 2)) * 420, ang = (1 - Math.min(1, u)) * (i % 2 ? 0.5 : -0.5) + Math.sin(i * 2.3) * 0.05;
        paper.text(l.ch, { x: x0 + l.x + l.width / 2, y }, { font, color: i < 2 ? '#fff4dc' : '#ffd34a', align: 'center', angle: ang });
      });
    });
    const sub = smoothstep(1.0, 1.4, t) * alpha;
    if (sub > 0) paper.text('una historia de palomas', { x: W / 2, y: 470 }, { font: '500 44px Montserrat, sans-serif', color: '#fff4dc', align: 'center', sheet: { shadow: 6, alpha: sub } });
  }

  private drawCaption(c: Caption, t: number): void {
    if (t < c.from || t > c.to + 0.25) return;
    const { ctx, paper } = this;
    const u = Math.min(1, (t - c.from) / 0.3), out = 1 - smoothstep(c.to, c.to + 0.25, t);
    const s = overshoot(u, 2) * out;
    if (s <= 0.01) return;
    const size = c.size ?? (c.hot ? 80 : 66), font = `800 ${size}px Montserrat, sans-serif`, lh = size * 1.22;
    const y0 = (c.y ?? 1400) - ((c.lines.length - 1) * lh) / 2;
    const shake = c.hot ? Math.sin(t * 60) * 4 * (1 - ramp(t, c.from, c.from + 1.2)) : 0;
    ctx.save();
    ctx.translate(W / 2 + shake, y0);
    ctx.scale(s, s);
    ctx.rotate(c.hot ? -0.03 : 0.012);
    c.lines.forEach((line, i) => {
      const w = textWidth(ctx, line, font) + size * 0.8, y = i * lh;
      paper.piece([{ x: -w / 2, y: y - size * 0.78 }, { x: w / 2, y: y - size * 0.82 }, { x: w / 2 + 4, y: y + size * 0.3 }, { x: -w / 2 - 3, y: y + size * 0.34 }], c.hot ? '#ffd34a' : '#fff6e6', { seed: 700 + i * 13 + Math.round(c.from * 10), tear: 2.2, shadow: 9 });
      paper.text(line, { x: 0, y: y + size * 0.05 }, { font, color: c.hot ? '#3a0f1c' : '#2a1e2e', align: 'center', sheet: { shadow: 0, edge: false } });
    });
    ctx.restore();
  }
}
