import {
  Camera, Leap, Mixer, Particles, Spring, Stage, type Stereo, type V, clamp, darkness, fillGradient, grade, grain, hz,
  instrument, keys, layer, note, ramp, vignette, voice, wash,
} from '../../src';
import timings from '../../../estrellas/2026-11-30/timings.json';
import { type Line, chunkLines, drawHud } from './hud';
import { BOJ, EBANO, type Kind, Pieza } from './Pieza';
import { drawChapa, drawCrown, drawHand, drawPanel } from './props';
import { FEET, drawBoard, drawCone, drawDust, drawLamp, drawWall } from './set';

const W = 1080, H = 1920;
const L = timings.lines as Line[];
const DURATION = timings.duration;
const TITLE = ['LA REINA QUE DESAPARECÍA', 'CADA NOCHE'];

/** Column centers on the front row. */
const X = { torre: 164, pili: 352, rey: 540, reina: 728, caballo: 916 };

interface Shot { from: number; x: number; y: number; zoom: number; to?: number; push?: [number, number, number]; handheld?: number }

/** One framing per line (or story moment), cut on the voice. */
const SHOTS: Shot[] = [
  { from: 0, x: 352, y: 1170, zoom: 1.65, to: 1.85, handheld: 9 },
  { from: L[1].at - 0.05, x: 540, y: 1010, zoom: 1.2, to: 1.28, handheld: 3 },
  { from: L[2].at - 0.05, x: 262, y: 1125, zoom: 1.55, to: 1.62, handheld: 3 },
  { from: L[3].at - 0.05, x: 820, y: 1070, zoom: 1.35, to: 1.4, handheld: 4 },
  { from: L[4].at - 0.05, x: 430, y: 1145, zoom: 1.5, to: 1.55, handheld: 3 },
  { from: L[5].at - 0.05, x: 540, y: 1095, zoom: 1.65, to: 1.85, handheld: 12 },
  { from: L[6].at - 0.05, x: 760, y: 950, zoom: 1.06, to: 1.02, handheld: 3 },
  { from: L[7].at - 0.05, x: 634, y: 1070, zoom: 1.45, to: 1.5, handheld: 3 },
  { from: L[8].at - 0.05, x: 210, y: 1195, zoom: 1.75, to: 1.8, handheld: 5 },
  { from: L[9].at - 0.05, x: 728, y: 1100, zoom: 1.6, to: 1.7, handheld: 3 },
  { from: L[10].at - 0.05, x: 560, y: 1095, zoom: 1.65, to: 1.72, handheld: 4 },
  { from: L[11].at - 0.05, x: 728, y: 1110, zoom: 1.8, to: 1.95, handheld: 3 },
  { from: L[12].at - 0.05, x: 540, y: 1010, zoom: 1.3, to: 1.3, handheld: 2 },
  { from: L[13].at - 0.05, x: 540, y: 1070, zoom: 1.25, to: 1.4, handheld: 2 },
];

export class TableroScene extends Stage {
  private readonly cam = new Camera(540, { width: W, height: H, stiffness: 9, damping: 6, handheld: 3, ease: 3 });
  private readonly cast: Record<'pili' | 'torre' | 'caballo' | 'rey' | 'reina', Pieza>;
  private readonly sleepers: Pieza[];
  private readonly chunks = chunkLines(L);
  private readonly swing = new Spring({ x: 0, y: 0 }, 5, 0.35);
  private readonly sparks = new Particles({ seed: 9, gravity: 900, drag: 1.2 });
  private shot = 0;
  private flash = -10;
  // the ending: hand, crown and cap
  private hand: V = { x: 540, y: -900 };
  private pinch = 0;
  private handHas: 'none' | 'rey' | 'chapa' = 'none';
  private chapa: V | null = null;
  private chapaAt = Infinity;
  private crown: { at: V; angle: number; on: 'rey' | 'air' | 'chapa' } = { at: { x: 0, y: 0 }, angle: 0, on: 'rey' };
  private crownLeap: Leap | null = null;
  private crownT = 0;
  private crownPop = new Spring({ x: 0, y: 0 }, 160, 9);
  private fired = new Set<string>();

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: DURATION, width: W, height: H, preroll: 0.6 });
    this.paper.light = { x: 0.18, y: 1 };
    const mk = (k: Kind, x: number, seed: number, wood = BOJ, size = 1): Pieza => new Pieza(k, { x, y: FEET }, wood, size, seed);
    this.cast = {
      torre: mk('torre', X.torre, 2),
      pili: mk('peon', X.pili, 3),
      rey: mk('rey', X.rey, 4),
      reina: mk('reina', 1320, 5),
      caballo: mk('caballo', X.caballo, 6),
    };
    this.cast.reina.hidden = true;
    this.sleepers = [69, 383, 854].map((x, i) => new Pieza('peon', { x, y: 1192 }, EBANO, 0.6, 20 + i));
  }

  protected start(): void {
    const s = SHOTS[0];
    this.cam.cut({ x: s.x, y: s.y, zoom: s.zoom, handheld: s.handheld });
  }

  /** True once, the first step at or after `at`. */
  private once(key: string, at: number, t: number): boolean {
    if (t >= at && !this.fired.has(key)) { this.fired.add(key); return true; }
    return false;
  }

  private talking(t: number): string | null {
    for (const l of L) if (t >= l.at && t <= l.at + l.dur) return l.who;
    return null;
  }

  protected update(t: number, dt: number): void {
    const c = this.cast;
    for (const p of [...Object.values(c), ...this.sleepers]) p.rest();
    for (const s of this.sleepers) s.intent.sleep = 1;
    if (this.settling) { for (const p of [...Object.values(c), ...this.sleepers]) p.update(dt, t); return; }

    const speaking = this.talking(t);
    if (speaking && speaking in c) c[speaking as keyof typeof c].intent.talk = 1;
    const at = (name: keyof typeof c): V => c[name].head;
    // everyone looks at whoever talks
    const focus = speaking && speaking in c ? at(speaking as keyof typeof c) : { x: 540, y: 1100 };
    for (const [name, p] of Object.entries(c)) {
      if (name === speaking) { p.intent.look = { x: 0, y: 0.2 }; continue; }
      const d = focus.x - p.root.x;
      p.intent.look = { x: clamp(d / 200, -1, 1), y: 0 };
    }

    // 0 · Pili shouts the hook
    if (t < L[1].at) { c.pili.intent.shake = 0.7; c.pili.intent.surprise = 0.6; c.rey.intent.surprise = 0.4; c.torre.intent.surprise = 0.3; }
    if (this.once('pili-hop1', 0.25, t)) { c.pili.hop({ x: X.pili, y: FEET }, 70); this.cue('hop', { gain: 0.6 }); this.cue('shout'); }
    if (this.once('pili-hop2', 1.5, t)) { c.pili.hop({ x: X.pili, y: FEET }, 50); this.cue('hop', { gain: 0.5 }); }
    // 2 · the rook whispers to Pili
    if (t > L[2].at - 0.3 && t < L[3].at) { c.torre.intent.lean = 0.13; c.pili.intent.lean = -0.1; c.pili.intent.surprise = 0.3; }
    // 3 · the knight's L move
    if (this.once('cab-1', L[3].at + 0.9, t)) { c.caballo.hop({ x: X.reina, y: FEET }, 170); this.cue('hop'); }
    if (this.once('cab-2', L[3].at + 1.75, t)) { c.caballo.hop({ x: X.caballo, y: FEET }, 60); this.cue('hop', { gain: 0.6 }); }
    // 4 · Pili tells the domino rumour
    if (t > L[4].at && t < L[5].at) { c.pili.intent.lean = 0.12; c.torre.intent.surprise = 0.5; c.rey.intent.brow = -0.6; }
    if (this.once('panel', L[4].at + 0.25, t)) this.cue('panel');
    if (this.once('wink', L[4].at + 0.25 + 0.95, t)) this.cue('wink');
    // 5 · the king explodes
    if (t > L[5].at && t < L[6].at - 0.4) {
      c.rey.intent.shake = 1; c.rey.intent.brow = -1; c.rey.intent.surprise = 0.3;
      for (const k of ['pili', 'torre', 'caballo'] as const) c[k].intent.surprise = 0.8;
      for (const s of this.sleepers) { s.intent.sleep = 0; s.intent.surprise = 1; }
    }
    if (this.once('rey-hop', L[5].at + 0.05, t)) {
      c.rey.hop({ x: X.rey, y: FEET }, 90); this.flash = t; this.swing.vel.x += 0.9; this.crownPop.vel.x -= 900;
      c.pili.push(-1.6); c.torre.push(-1.2); c.caballo.push(1.6);
      this.cue('shout', { gain: 1.2 }); this.cue('hop');
    }
    // 6 · the queen comes back over the bar and the knight
    if (this.once('reina-in', L[6].at + 0.2, t)) { c.reina.hidden = false; c.reina.root = { x: 1320, y: FEET }; c.reina.hop({ x: 1110, y: FEET }, 140); this.cue('hop'); }
    if (this.once('reina-over', L[6].at + 1.05, t)) { c.reina.hop({ x: X.reina, y: FEET }, 330, 2600); this.cue('hop', { gain: 1.1 }); }
    if (t > L[6].at + 1.1 && t < L[6].at + 1.6) { c.caballo.intent.surprise = 1; c.caballo.intent.lean = -0.25; }
    if (t > L[6].at && t < L[7].at) { for (const k of ['pili', 'torre', 'rey'] as const) c[k].intent.surprise = 0.7; c.reina.intent.happy = 1; }
    // 7–11 · the confession
    if (t > L[7].at && t < L[12].at) {
      c.rey.intent.brow = t < L[11].at ? -0.8 : 0;
      c.reina.intent.happy = t < L[10].at ? 1 : 0;
      c.rey.intent.lean = t > L[10].at && t < L[11].at ? 0.1 : 0;
    }
    if (t > L[8].at && t < L[9].at) c.torre.intent.surprise = 0.6;
    if (t > L[11].at) c.reina.intent.sheepish = t < L[12].at + 4 ? 1 : 0;
    if (t > L[11].at + 1.1 && t < L[12].at + 0.4) { c.rey.intent.surprise = 1; c.rey.intent.shake = 0.4; c.pili.intent.surprise = 1; c.torre.intent.surprise = 1; c.caballo.intent.surprise = 1; }
    // 12 · the hand takes the king; a bottle cap takes his place; the crown falls on it
    this.ending(t, dt);
    if (t > L[12].at + 2.6) {
      for (const k of ['pili', 'torre', 'caballo', 'reina'] as const) { c[k].intent.look = { x: clamp((540 - c[k].root.x) / 200, -1, 1), y: 0.6 }; c[k].intent.surprise = k === 'reina' ? 0 : 0.5; }
    }

    // landings make a sound and a puff
    for (const [name, p] of Object.entries(c)) {
      p.update(dt, t);
      if (p.consumeLanding()) {
        this.cue('land', { gain: name === 'reina' ? 1.1 : 0.8, pan: (p.root.x - 540) / 600 });
        this.sparks.emit({ x: p.root.x, y: FEET }, name === 'reina' ? 18 : 8, { angle: -Math.PI / 2, spread: 2.6, speed: [120, 320], life: [0.3, 0.7], size: [3, 7] });
        if (name === 'reina') { this.cue('sparkle'); c.caballo.jolt(6); }
      }
    }
    for (const s of this.sleepers) s.update(dt, t);
    this.sparks.update(dt);
    this.crownPop.step({ x: 0, y: 0 }, dt);
    this.swing.step({ x: 0, y: 0 }, dt);
  }

  private ending(t: number, dt: number): void {
    const rey = this.cast.rey, t0 = L[12].at;
    const top = rey.top;
    const lifted = { x: 540, y: -700 };
    if (t < t0) return;
    if (this.once('whoosh-1', t0 + 0.05, t)) this.cue('whoosh');
    if (t < t0 + 0.75) {
      const u = ramp(t, t0 + 0.05, t0 + 0.75);
      this.hand = { x: 540 + (1 - u) * 60, y: -600 + (top.y - -600) * u };
    } else if (t < t0 + 0.95) {
      this.pinch = ramp(t, t0 + 0.75, t0 + 0.9);
      if (this.once('grab', t0 + 0.85, t)) { this.cue('grab'); this.handHas = 'rey'; rey.held = true; }
    } else if (t < t0 + 1.8) {
      const u = keys(t, [[t0 + 0.95, 0], [t0 + 1.8, 1]]);
      this.hand = { x: 540 + Math.sin(u * 3) * 40, y: top.y + (lifted.y - top.y) * u };
    } else if (t < t0 + 2.45) {
      if (this.once('swap', t0 + 1.8, t)) { this.handHas = 'chapa'; rey.hidden = true; this.cue('whoosh', { gain: 0.8 }); }
      const u = keys(t, [[t0 + 1.8, 0], [t0 + 2.45, 1]]);
      this.hand = { x: 540, y: lifted.y + (FEET - 52 - lifted.y) * u };
    } else if (t < t0 + 2.6) {
      this.pinch = 1 - ramp(t, t0 + 2.45, t0 + 2.6);
      if (this.once('drop', t0 + 2.5, t)) { this.handHas = 'none'; this.chapa = { x: 540, y: FEET }; this.chapaAt = t; this.cue('chapa'); }
    } else {
      const u = ramp(t, t0 + 2.6, t0 + 3.2);
      this.hand = { x: 540 + u * 80, y: FEET - 52 - (FEET - 52 + 1200) * u };
    }
    if (this.handHas === 'rey') rey.root = { x: this.hand.x, y: this.hand.y + 374 - 6 };
    // the crown slips off the king high above and lands on the cap
    if (this.once('crown-fall', t0 + 2.75, t)) {
      this.crown.on = 'air';
      this.crownLeap = new Leap({ x: 520, y: 80 }, { x: 540, y: FEET - 50 }, 1, 2800);
      this.crownT = 0;
    }
    if (this.crownLeap) {
      this.crownT += dt;
      this.crown.at = this.crownLeap.at(this.crownT);
      this.crown.angle = 0.9 * (1 - this.crownLeap.progress(this.crownT)) * Math.sin(this.crownT * 9);
      if (this.crownT >= this.crownLeap.duration) { this.crownLeap = null; this.crown.on = 'chapa'; this.cue('crown'); this.cue('wah'); this.sparks.emit({ x: 540, y: FEET - 60 }, 16, { angle: -Math.PI / 2, spread: 2.4, speed: [150, 380], life: [0.4, 0.9], size: [3, 7] }); }
    }
  }

  protected lateUpdate(t: number, dt: number): void {
    while (this.shot + 1 < SHOTS.length && t >= SHOTS[this.shot + 1].from) {
      this.shot++;
      const s = SHOTS[this.shot];
      this.cam.cut({ x: s.x, y: s.y, zoom: s.zoom, handheld: s.handheld });
    }
    const s = SHOTS[this.shot], next = SHOTS[this.shot + 1]?.from ?? DURATION;
    const u = ramp(t, s.from, next);
    this.cam.frame({ x: s.x, y: s.y, zoom: s.zoom + ((s.to ?? s.zoom) - s.zoom) * u, handheld: s.handheld }, dt, t);
  }

  probe(): Record<string, unknown> {
    const c = this.cast;
    return {
      ...super.probe(), shot: this.shot,
      pieces: Object.fromEntries(Object.entries(c).map(([k, p]) => [k, [Math.round(p.root.x), Math.round(p.root.y), p.hidden ? 'h' : '']])),
      hand: [Math.round(this.hand.x), Math.round(this.hand.y), this.handHas], crown: this.crown.on, chapa: !!this.chapa,
    };
  }

  protected draw(t: number): void {
    const { ctx, paper, cam } = this;
    const lens = cam.zoom ** -0.55;
    fillGradient(ctx, [[0, '#0b1a14'], [1, '#1a120c']]);
    const swing = this.swing.pos.x;
    // far wall, under a night veil with the lamp's pool cut out
    cam.layer(paper, 0.55, v => {
      paper.edgeColor = 'rgba(255, 230, 200, 0.12)';
      drawWall(paper, v, t, t * 0.6);
      darkness(paper, v, {
        rgb: '8, 10, 12', alpha: 0.62,
        lights: [
          { at: { x: 540 + Math.sin(swing) * 300, y: 980 }, radius: 760, strength: 0.9, core: 0.2, aspect: 0.75 },
          { at: { x: 120, y: 300 }, radius: 200, strength: 0.35 },
        ],
      });
    });
    paper.edgeColor = 'rgba(255, 246, 232, 0.28)';
    // the lamp just above the action plane
    let bulb: V = { x: 540, y: 300 };
    cam.layer(paper, 0.92, () => { bulb = drawLamp(paper, { x: 540, y: 420 }, swing, 1); });
    // board, cast, props
    cam.layer(paper, 1, v => {
      const glow = keys(t, [[L[1].at + 0.6, 0], [L[1].at + 1.2, 1], [L[2].at - 0.2, 1], [L[2].at + 0.3, 0]]);
      drawBoard(paper, v, X.reina, glow);
      for (const s of this.sleepers) { s.drawShadow(paper, 1192); s.draw(paper, lens * 1.2); }
      this.zzz(t);
      const order = [this.cast.torre, this.cast.pili, this.cast.caballo, this.cast.rey, this.cast.reina];
      for (const p of order) p.drawShadow(paper, FEET);
      if (this.chapa) {
        const age = t - this.chapaAt;
        const tilt = Math.exp(-age * 1.6) * 0.35 * Math.sin(age * (14 + age * 14));
        drawChapa(paper, this.chapa, tilt, age * 9 * Math.exp(-age * 0.8), lens);
      }
      for (const p of order) p.draw(paper, lens);
      // the king's crown, on his head, falling, or on the cap
      const rey = this.cast.rey;
      if (this.crown.on === 'rey' && !rey.hidden) {
        const top = rey.at(0, 368), a = Math.atan2(rey.at(0, 400).x - rey.at(0, 300).x, -(rey.at(0, 400).y - rey.at(0, 300).y));
        drawCrown(paper, { x: top.x, y: top.y + Math.min(0, this.crownPop.pos.x * 0.06) }, a, lens);
      } else if (this.crown.on !== 'rey') {
        drawCrown(paper, this.crown.on === 'chapa' ? { x: 540, y: FEET - 50 } : this.crown.at, this.crown.on === 'chapa' ? -0.12 : this.crown.angle, lens);
      }
      if (this.hand.y > -1400 && t >= L[12].at) {
        if (this.handHas === 'chapa') drawChapa(paper, { x: this.hand.x, y: this.hand.y + 46 }, 0, 0, lens);
        drawHand(paper, this.hand, this.pinch, lens);
      }
      // sawdust puffs where pieces land
      paper.layer(0.8, () => {
        const c2 = paper.context;
        this.sparks.draw((p, u) => { c2.fillStyle = `rgba(255, 226, 170, ${1 - u})`; c2.beginPath(); c2.arc(p.x, p.y, p.size * (1 - u * 0.5), 0, Math.PI * 2); c2.fill(); });
      });
      drawCone(paper, bulb, swing, 0.55);
      drawDust(paper, bulb, t);
    });
    vignette(ctx, [6, 4, 2], 0.55, 0.42);
    const f = t - this.flash;
    if (f >= 0 && f < 0.35) wash(ctx, '#fff2d0', (f < 0.08 ? 0.55 : 0.55 * (1 - (f - 0.08) / 0.27)), 'screen');
    grade(ctx, 'contrast(1.06) saturate(1.08)');
    grain(ctx, Math.round(t * 30), 0.07);
    // the gossip panel and the HUD
    const pu = keys(t, [[L[4].at + 0.2, 0], [L[4].at + 0.5, 1], [L[5].at - 0.15, 1], [L[5].at + 0.05, 0]]);
    drawPanel(paper, { x: 790, y: 700 }, pu, t - L[4].at - 0.25);
    drawHud(paper, t, L, this.chunks, DURATION, TITLE);
    if (t < 0.25) wash(ctx, '#000', 1 - t / 0.25);
    if (t > DURATION - 0.5) wash(ctx, '#000', (t - (DURATION - 0.5)) / 0.5);
  }

  private zzz(t: number): void {
    const ctx = this.paper.context, awake = t > L[5].at && t < L[6].at - 0.4;
    if (awake) return;
    ctx.save();
    ctx.font = '34px "Anton", sans-serif';
    for (const [i, s] of this.sleepers.entries()) {
      for (let k = 0; k < 2; k++) {
        const u = ((t * 0.45 + i * 0.37 + k * 0.5) % 1);
        ctx.fillStyle = `rgba(240, 230, 200, ${0.75 * Math.sin(u * Math.PI)})`;
        ctx.fillText('z', s.root.x + 30 + u * 40, s.root.y - 170 - u * 70);
      }
    }
    ctx.restore();
  }

  soundtrack(sr: number): Stereo {
    const mix = new Mixer(this.videoLength + 0.5, sr)
      .bus('music', { gain: 0.42, reverb: 0.18 })
      .bus('sfx', { gain: 0.9, reverb: 0.12 })
      .bus('amb', { gain: 0.22, reverb: 0.05 });
    const V = (t: number): number => this.videoTime(t);
    // room tone: a fridge hum and a slow clock tick
    mix.add('amb', 0, voice.tone({ freq: 55, length: this.videoLength, wave: 'sine', attack: 0.5, release: 0.5, gain: 0.25 }, sr));
    mix.add('amb', 0, voice.noise({ duration: this.videoLength, seed: 3, filter: 'lowpass', freq: 300, level: 0.25 }, sr));
    for (let s = 0.5; s < this.videoLength; s += 1) mix.add('amb', s, voice.noise({ duration: 0.05, seed: 40 + s, filter: 'bandpass', freq: 3200, q: 4, decay: 0.012 }, sr), { gain: 0.5, pan: -0.5 });
    for (const c of this.sound.cues) {
      const at = V(c.at), g = c.gain, pan = c.pan;
      if (c.name === 'hop') mix.add('sfx', at, voice.noise({ duration: 0.25, seed: c.seed, filter: 'bandpass', freq: f => 400 + f * 6000, q: 1.2, attack: 0.05, decay: 0.1 }, sr), { gain: 0.25 * g, pan });
      if (c.name === 'land') mix.add('sfx', at, layer(sr,
        { buffer: instrument.mallet(note('D3'), sr, { decay: 0.12 }), gain: 0.8 },
        { buffer: voice.thump({ duration: 0.25, seed: c.seed, from: 180, to: 70, sweep: 0.06, decay: 0.08, click: 0.6 }, sr), gain: 0.7 },
      ), { gain: 0.8 * g, pan });
      if (c.name === 'shout') mix.add('sfx', at, layer(sr,
        { buffer: voice.thump({ duration: 0.5, seed: c.seed, from: 120, to: 40, sweep: 0.2, decay: 0.25, click: 1 }, sr), gain: 0.9 },
        { buffer: voice.noise({ duration: 0.6, seed: c.seed + 1, filter: 'highpass', freq: 2000, decay: 0.2 }, sr), gain: 0.3 },
      ), { gain: 0.7 * g });
      if (c.name === 'panel') {
        mix.add('sfx', at, voice.noise({ duration: 0.3, seed: c.seed, filter: 'bandpass', freq: 1500, crackle: 0.9, decay: 0.08 }, sr), { gain: 0.6, pan: 0.4 });
        for (let k = 0; k < 4; k++) mix.add('sfx', at + 0.15 + k * 0.09, voice.noise({ duration: 0.06, seed: c.seed + k, filter: 'bandpass', freq: 3800 - k * 300, q: 6, decay: 0.015 }, sr), { gain: 0.9, pan: 0.4 });
      }
      if (c.name === 'wink' || c.name === 'sparkle') for (let k = 0; k < 3; k++) mix.add('sfx', at + k * 0.06, instrument.chime(note('E6') + k * 5, sr, { decay: 0.3 }), { gain: 0.22, pan: 0.3 });
      if (c.name === 'whoosh') mix.add('sfx', at, voice.noise({ duration: 0.7, seed: c.seed, filter: 'bandpass', freq: f => 250 + f * 3000, q: 1, attack: 0.3, decay: 0.2 }, sr), { gain: 0.5 * g });
      if (c.name === 'grab') mix.add('sfx', at, voice.thump({ duration: 0.2, seed: c.seed, from: 300, to: 120, sweep: 0.04, decay: 0.05, click: 1 }, sr), { gain: 0.6 });
      if (c.name === 'chapa') {
        mix.add('sfx', at, layer(sr,
          { buffer: voice.bell({ freq: 2200, duration: 0.4, ratio: 2.7, index: 2, decay: 0.08 }, sr), gain: 0.5 },
          { buffer: voice.noise({ duration: 0.1, seed: c.seed, filter: 'highpass', freq: 3000, decay: 0.02 }, sr), gain: 0.6 },
        ), { gain: 0.7 });
        // the wobble: rattling faster and faster as it settles
        let tt = 0.05;
        for (let k = 0; k < 22; k++) { tt += 0.09 * Math.exp(-k * 0.11); mix.add('sfx', at + tt, voice.noise({ duration: 0.04, seed: c.seed + k, filter: 'bandpass', freq: 4200, q: 3, decay: 0.012 }, sr), { gain: 0.5 * Math.exp(-k * 0.08) }); }
      }
      if (c.name === 'crown') mix.add('sfx', at, layer(sr,
        { buffer: voice.bell({ freq: 1760, duration: 0.8, ratio: 3.1, index: 1.5, decay: 0.25 }, sr), gain: 0.5 },
        { buffer: voice.bell({ freq: 2640, duration: 0.6, ratio: 2.2, index: 1, decay: 0.2 }, sr), gain: 0.3 },
      ), { gain: 0.8 });
      if (c.name === 'wah') {
        // a sad trombone, built from a filtered saw: four falling notes
        const notes = ['G3', 'F#3', 'F3', 'E3'];
        notes.forEach((n, k) => {
          const len = k === 3 ? 1.1 : 0.32;
          mix.add('music', at + 0.15 + k * 0.38, voice.tone({ freq: hz(note(n)), length: len, attack: 0.04, release: 0.2, wave: 'saw', voices: 2, detune: 8, cutoff: tt => 500 + 900 * Math.abs(Math.sin(tt * 7)), vibrato: k === 3 ? { rate: 6, depth: 30 } : undefined }, sr), { gain: 1.1 });
        });
      }
    }
    this.score(mix, sr);
    return mix.render({ reverb: { room: 0.5, damp: 0.5, width: 0.8 }, ceiling: -1, fadeIn: 0.2, fadeOut: 0.6 });
  }

  /** A sneaky pizzicato walk for the gossip, a held breath when the queen returns, silence at the confession. */
  private score(mix: Mixer, sr: number): void {
    const V = (t: number): number => this.videoTime(t);
    const beat = 60 / 104;
    const walkA = ['A2', 'C3', 'E3', 'G#2', 'A2', 'E3', 'D3', 'C3'];
    const walkB = ['C3', 'E3', 'G3', 'A2', 'F2', 'A2', 'G2', 'B2'];
    const section = (from: number, to: number, line: string[], stab: string[], gain: number): void => {
      for (let i = 0, t = V(from); t < V(to) - 0.05; i++, t += beat) {
        mix.add('music', t, instrument.bass(note(line[i % line.length]), sr, { decay: 0.5 }), { gain: 0.9 * gain });
        if (i % 2 === 1) for (const n of stab) mix.add('music', t + beat * 0.5, instrument.mallet(note(n), sr, { decay: 0.14 }), { gain: 0.22 * gain, pan: 0.3 });
        if (i % 4 === 3) mix.add('music', t + beat * 0.75, instrument.mallet(note('E5'), sr, { decay: 0.1 }), { gain: 0.15 * gain, pan: -0.3 });
      }
    };
    section(0.15, L[6].at, walkA, ['A4', 'C5'], 1);
    // held breath: a pad and a tremolo while she flies back
    mix.add('music', V(L[6].at), instrument.pad(note('A2'), 2.5, sr, { cutoff: 700 }), { gain: 0.35 });
    mix.add('music', V(L[6].at), instrument.pad(note('E3'), 2.5, sr, { cutoff: 700, seed: 2 }), { gain: 0.3 });
    for (let k = 0; k < 18; k++) mix.add('music', V(L[6].at) + k * 0.13, instrument.musicBox(note(k % 2 ? 'B5' : 'C6'), sr, { decay: 0.15 }), { gain: 0.08 + k * 0.006 });
    section(L[7].at, L[11].at, walkB, ['E4', 'G4'], 0.75);
    // confession: only a low drone
    mix.add('music', V(L[11].at), instrument.pad(note('A1'), V(L[12].at) - V(L[11].at) + 0.5, sr, { cutoff: 400 }), { gain: 0.4 });
    // the hand: three slow, comic plucks going down
    ['E3', 'D#3', 'D3'].forEach((n, k) => mix.add('music', V(L[12].at) + 0.1 + k * 0.5, instrument.bass(note(n), sr, { decay: 0.6 }), { gain: 0.9 }));
    // final cadence on the question
    section(L[13].at + 0.2, DURATION - 0.6, walkA, ['A4', 'C5'], 0.6);
    for (const n of ['A3', 'C4', 'E4', 'A4']) mix.add('music', V(DURATION - 0.9), instrument.mallet(note(n), sr, { decay: 0.5 }), { gain: 0.35 });
  }
}
