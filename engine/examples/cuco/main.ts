import {
  Camera, type Framing, Particles, Spring, Stage, type Stereo, type V,
  blink, circlePoly, clamp, easeInOut, envelope, fillGradient, grain, hash, lerp, noise1, overshoot, ramp, vignette, wash,
} from '../../src';
import { BURST, DURATION, HORNS_OFF, HORNS_ON, LINES, NOON, SPIN, at, end, modeOf, speakingLine, speaks } from './story';
import { drawUI } from './ui';
import { cucoSoundtrack } from './sound';

const W = 1080, H = 1920;
/** Dial center and radii (world px; world = screen at zoom 1). */
export const C: V = { x: 540, y: 930 };
const DIAL_R = 330, NUM_R = 272;
const MIN_FACE = 196, HOUR_FACE = 118;
const DOOR: V = { x: 540, y: 395 };
const PEND: V = { x: 540, y: 1300 };
const TAU = Math.PI * 2;

export const P = {
  wall: '#132b27', wall2: '#1a3a33', damask: '#21463d',
  walnut: '#4b2b17', walnutDk: '#2c180c', walnutHi: '#70452a',
  lime: '#d7a86c', limeDk: '#a7743f', limeHi: '#f2d29a',
  red: '#c8102e', redDk: '#86091d', green: '#2f6b3f', greenDk: '#1c4628',
  cream: '#f6ead0', creamDk: '#e4cfa0', gold: '#d9a63e', goldDk: '#94681c', goldHi: '#ffe08a',
  ink: '#2a160c', pink: '#f2879f', blush: 'rgba(240,90,110,0.45)', moon: '#c9dcff', white: '#fffaf0',
};

const tip = (ang: number, r: number): V => ({ x: C.x + Math.sin(ang) * r, y: C.y - Math.cos(ang) * r });
const heart = (c: V, s: number, n = 40): V[] => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * TAU;
  return { x: c.x + 16 * Math.sin(a) ** 3 * s, y: c.y - (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * s - 2 * s };
});
const rect = (x0: number, y0: number, x1: number, y1: number): V[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];

/** Blink times for a character: every 2.4–4.4 s, seeded. */
const blinks = (seed: number): number[] => {
  const out: number[] = [];
  for (let t = 0.8 + hash(seed) * 1.5; t < DURATION + 1; t += 2.4 + hash(seed + t * 13) * 2) out.push(t);
  return out;
};
const BLINK = { hora: blinks(3), minutero: blinks(7), cuqui: blinks(11), seis: blinks(17), doce: blinks(23) };

type Who = 'hora' | 'minutero' | 'cuqui' | 'seis' | 'doce';

export class CucoScene extends Stage {
  readonly cam = new Camera(540, { width: W, height: H, stiffness: 8, damping: 6, handheld: 3, ease: 3.2 });
  private readonly minS = new Spring({ x: -Math.PI / 6, y: 0 }, 330, 15);
  private readonly hourS = new Spring({ x: -TAU / 144, y: 0 }, 220, 11);
  private readonly stretch = new Spring({ x: 0, y: 0 }, 150, 9);
  private readonly ext = new Spring({ x: 0, y: 0 }, 180, 12);
  private readonly doors = new Spring({ x: 0, y: 0 }, 240, 15);
  private readonly jolt = new Spring({ x: 0, y: 0 }, 40, 1.5);
  private readonly sq = { hora: new Spring({ x: 0, y: 0 }, 260, 9), minutero: new Spring({ x: 0, y: 0 }, 260, 9), cuqui: new Spring({ x: 0, y: 0 }, 260, 9), seis: new Spring({ x: 0, y: 0 }, 260, 9), doce: new Spring({ x: 0, y: 0 }, 260, 9) };
  private readonly hearts = new Particles({ seed: 3, gravity: -110, drag: 1.4 });
  private readonly puffs = new Particles({ seed: 5, gravity: -180, drag: 2.2 });
  private readonly chips = new Particles({ seed: 9, gravity: 1300, drag: 0.8 });
  private readonly stars = new Particles({ seed: 13, gravity: 0, drag: 3 });
  /** Face positions this step (world). */
  readonly pos: Record<Who, V> = { hora: { x: 0, y: 0 }, minutero: { x: 0, y: 0 }, cuqui: { ...DOOR }, seis: { x: 540, y: C.y + NUM_R - 30 }, doce: { x: 540, y: C.y - 300 } };
  minAng = -Math.PI / 6;
  hourAng = 0;
  private prevT = -1;
  private shotId = -1;
  lens = 1;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: DURATION, width: W, height: H, preroll: 0.5 });
    this.paper.light = { x: 0.55, y: 0.83 };
    this.paper.shadowColor = 'rgba(8, 4, 2, 0.5)';
    this.paper.edgeColor = 'rgba(255, 240, 210, 0.22)';
  }

  // ───────────────────────── timing of the story ─────────────────────────

  /** Minutes past 11 shown by the clock: 55 → 60, one tick per second, the last one on NOON. */
  private minutes(t: number): number {
    const K = Math.floor(NOON - 0.3), first = NOON - K;
    const c = t < first ? 0 : Math.min(K + 1, Math.floor(t - first) + 1);
    return 55 + 5 * (c / (K + 1));
  }

  private extTarget(t: number): number {
    if (t < 0.12) return 0;
    if (t < end(0) + 0.05) return 0.34;
    if (t < at(4) - 0.1) return 0.15;
    if (t < at(6) - 0.2) return 0;
    if (t < NOON - 0.4) return 0.11;
    if (t < BURST) return 0;
    if (t < BURST + 0.7) return 1.02;
    if (t < at(14) + 0.5) return 0.9;
    return 0;
  }

  private doorTarget(t: number): number {
    const e = this.extTarget(t);
    if (e > 0.3) return 1;
    if (e > 0.13) return 0.72;
    if (e > 0.05) return 0.46;
    if (t > at(14) + 0.5 && t < at(14) + 1.1) return 0.6; // she slips in, then they slam
    return 0;
  }

  /** How angry Hora is (0…1). */
  horaAngry(t: number): number {
    return Math.max(envelope(t, at(2) - 0.1, at(2) + 0.1, end(2) + 0.4, end(2) + 0.9), envelope(t, at(6) - 0.15, at(6) + 0.1, end(6) + 0.2, end(6) + 0.8),
      0.8 * envelope(t, BURST + 0.6, BURST + 0.9, end(13) + 0.6, end(13) + 1.4));
  }
  horaLove(t: number): number { return envelope(t, HORNS_OFF - 0.3, HORNS_OFF + 0.4, BURST, BURST + 0.15); }
  minLove(t: number): number { return envelope(t, at(9), at(9) + 0.5, BURST, BURST + 0.15); }
  cuquiSly(t: number): number { return Math.max(envelope(t, at(6) - 0.1, at(6) + 0.3, NOON - 0.5, NOON - 0.2), envelope(t, at(13) - 0.1, at(13) + 0.2, DURATION, DURATION + 1)); }

  // ───────────────────────── simulation ─────────────────────────

  protected start(): void {
    const f = this.framing(0);
    this.cam.cut(f.f);
    this.shotId = f.id;
  }

  private crossed(x: number, t: number): boolean { return this.prevT < x && t >= x; }

  protected update(t: number, dt: number): void {
    const settle = this.settling;
    const m = this.minutes(t);
    let mT = (m / 60) * TAU - TAU, hT = ((11 + m / 60) / 12) * TAU - TAU;
    if (t >= BURST) { mT += 0.34; hT -= 0.36; }
    this.minS.step({ x: mT, y: 0 }, dt);
    this.hourS.step({ x: hT, y: 0 }, dt);
    const spin = TAU * easeInOut(clamp((t - SPIN + 0.35) / 0.8));
    this.minAng = this.minS.pos.x + spin;
    this.hourAng = this.hourS.pos.x;
    this.stretch.step({ x: t > at(10) - 0.2 && t < BURST ? 1 : 0, y: 0 }, dt);
    this.ext.step({ x: this.extTarget(t), y: 0 }, dt);
    this.doors.step({ x: this.doorTarget(t), y: 0 }, dt);
    this.jolt.step({ x: 0, y: 0 }, dt);
    for (const k of Object.keys(this.sq) as Who[]) this.sq[k].step({ x: 0, y: 0 }, dt);

    this.pos.minutero = tip(this.minAng, MIN_FACE);
    this.pos.hora = tip(this.hourAng, HOUR_FACE + this.stretch.pos.x * 26);
    this.pos.cuqui = this.cuquiAt();

    this.hearts.update(dt); this.puffs.update(dt); this.chips.update(dt); this.stars.update(dt);
    if (settle) { this.prevT = t; return; }

    // ticks of the escapement: one per second, the last one lands on NOON
    for (let k = 0; k < 60; k++) {
      const tk = NOON - Math.floor(NOON - 0.3) + k;
      if (this.crossed(tk, t)) this.cue('tick', { gain: tk > NOON - 0.01 && tk < NOON + 0.01 ? 2 : 1, data: { k, noon: Math.abs(tk - NOON) < 0.01 ? 1 : 0, tock: k % 2 } });
    }
    // squash on each line start, by speaker
    LINES.forEach((l, i) => {
      if (this.crossed(l.at, t) && l.who in this.sq) {
        this.sq[l.who as Who].vel.x += l.mode === 'shout' ? 9 : 5;
        this.cue('line', { data: { i } });
      }
    });
    if (this.crossed(0.12, t)) this.cue('doorOpen', { gain: 1.2 });
    if (this.crossed(at(6) - 0.2, t)) this.cue('doorOpen', { gain: 0.5 });
    if (this.crossed(at(4) - 0.1, t)) this.cue('doorShut', { gain: 0.6 });
    if (this.crossed(NOON - 0.4, t)) this.cue('doorShut', { gain: 0.6 });
    if (this.crossed(at(14) + 1.1, t)) this.cue('doorShut', { gain: 1.2 });
    if (this.crossed(HORNS_ON, t)) { this.cue('horns'); this.sq.hora.vel.x += 8; }
    if (this.crossed(HORNS_OFF, t)) { this.cue('hornsFall'); this.sq.hora.vel.x -= 6; }
    if (this.crossed(SPIN - 0.35, t)) this.cue('spin');
    if (this.crossed(SPIN + 0.5, t)) for (let i = 0; i < 6; i++) this.stars.emit(this.pos.minutero, 1, { angle: (i / 6) * TAU, spread: 0.2, speed: [40, 60], life: [1.1, 1.3], size: [9, 12] });
    if (this.crossed(at(10) + 0.25, t)) this.cue('kiss');
    if (this.crossed(BURST, t)) {
      this.cue('burst', { gain: 1.5 });
      this.minS.vel.x += 9; this.hourS.vel.x -= 9; this.jolt.vel.x += 1.6;
      this.sq.cuqui.vel.x += 12; this.sq.hora.vel.x += 8; this.sq.minutero.vel.x += 8;
      this.chips.emit({ x: 540, y: 690 }, 26, { angle: -Math.PI / 2, spread: 4.5, speed: [300, 900], life: [0.9, 1.6], size: [7, 14] });
      for (let i = 0; i < 6; i++) this.stars.emit(this.pos.minutero, 1, { angle: (i / 6) * TAU, spread: 0.2, speed: [50, 70], life: [1.6, 1.9], size: [9, 12] });
    }
    // steam when Hora fumes, hearts at the kiss and when she softens
    const ang = this.horaAngry(t);
    if (ang > 0.6 && Math.floor(t * 9) !== Math.floor(this.prevT * 9)) {
      const h = this.pos.hora;
      this.puffs.emit({ x: h.x - 20, y: h.y - 50 }, 1, { angle: -1.75, spread: 0.4, speed: [90, 150], life: [0.6, 0.9], size: [6, 11] });
      this.puffs.emit({ x: h.x + 40, y: h.y - 50 }, 1, { angle: -1.1, spread: 0.4, speed: [90, 150], life: [0.6, 0.9], size: [6, 11] });
    }
    if (t > at(10) && t < BURST && Math.floor(t * 4) !== Math.floor(this.prevT * 4)) {
      const k = { x: (this.pos.hora.x + this.pos.minutero.x) / 2, y: (this.pos.hora.y + this.pos.minutero.y) / 2 };
      this.hearts.emit({ x: k.x + 70, y: k.y - 40 }, 1, { angle: -1.0, spread: 1.0, speed: [110, 180], life: [1.0, 1.4], size: [10, 16] });
      this.hearts.emit({ x: k.x - 70, y: k.y - 40 }, 1, { angle: -2.1, spread: 1.0, speed: [110, 180], life: [1.0, 1.4], size: [10, 16] });
    }
    if (t > HORNS_OFF + 0.2 && t < HORNS_OFF + 1.4 && Math.floor(t * 5) !== Math.floor(this.prevT * 5)) {
      this.hearts.emit({ x: this.pos.hora.x, y: this.pos.hora.y - 50 }, 1, { angle: -Math.PI / 2, spread: 1.4, speed: [70, 120], life: [1.0, 1.4], size: [10, 16] });
    }
    if (t > at(13) + 0.3 && t < end(13) && Math.floor(t * 6) !== Math.floor(this.prevT * 6)) {
      this.hearts.emit({ x: this.pos.cuqui.x + 50, y: this.pos.cuqui.y - 50 }, 1, { angle: -1.2, spread: 1, speed: [60, 110], life: [1.0, 1.3], size: [10, 15] });
    }
    for (const s of [3.5, 7.9, 11.8, 15.9, 22.4, NOON, at(10) + 0.3, BURST + 0.02, at(13) + 0.5]) if (this.crossed(s, t)) this.cue('pop');
    this.level('panic', Math.max(ang, envelope(t, BURST, BURST + 0.1, BURST + 1, BURST + 1.6)));
    this.prevT = t;
  }

  private cuquiAt(): V {
    const e = this.ext.pos.x;
    return { x: 540 + Math.sin(this.time * 2.1) * 6 * clamp(e / 0.3), y: DOOR.y + 8 + e * 285 };
  }

  // ───────────────────────── camera ─────────────────────────

  private place(p: V, zoom: number, screenY = 790, handheld = 3, roll = 0): Framing {
    return { x: p.x, y: p.y + (H / 2 - screenY) / zoom, zoom, handheld, roll };
  }

  /** The shot list: which framing at scene time t (cuts on line starts). */
  private framing(t: number): { id: number; f: Framing } {
    const p = this.pos, two = (a: V, b: V): V => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    const push = (a: number, z0: number, z1: number, d = 3) => lerp(z0, z1, easeInOut(clamp((t - a) / d)));
    const s: [number, () => Framing][] = [
      [0, () => this.place({ x: 540, y: 430 }, 2.3, 760, 5)],
      [at(0) + 1.45, () => this.place(two(p.hora, p.minutero), push(at(0) + 1.45, 1.9, 2.1), 760, 6)],
      [at(1), () => this.place({ x: 540, y: 880 }, push(at(1), 0.86, 0.95, 2.7), 930, 2)],
      [at(2) - 0.05, () => this.place(p.hora, 2.7, 780, 11, 0.04)],
      [at(3) - 0.05, () => this.place({ x: 540, y: 690 }, push(at(3), 1.12, 1.22), 820, 3)],
      [at(4) - 0.05, () => this.place({ x: 540, y: 1190 }, push(at(4), 2.4, 2.6), 790, 3)],
      [at(5) - 0.05, () => this.place({ x: 540, y: 650 }, push(at(5), 2.3, 2.5), 760, 3)],
      [at(6) - 0.05, () => this.place(two(p.hora, p.minutero), 1.6, 760, 12, -0.03)],
      [at(7) - 0.05, () => this.place(p.minutero, 2.4, 780, 5)],
      [SPIN - 0.45, () => this.place(C, 1.4, 880, 4)],
      [at(8) - 0.05, () => this.place({ x: 540, y: 840 }, push(at(8), 1.1, 1.42, 4.2), 820, 2)],
      [at(9) - 0.05, () => this.place({ x: 540, y: 770 }, push(at(9), 1.9, 2.15, 1.6), 790, 2)],
      [at(10) - 0.05, () => this.place(two(p.hora, p.minutero), push(at(10), 2.2, 2.45, 1.4), 800, 2)],
      [BURST, () => this.place({ x: 540, y: 600 }, 1.25, 760, 16, 0.05)],
      [at(12) - 0.05, () => this.place({ x: 530, y: 720 }, 1.75, 760, 4)],
      [at(13) - 0.05, () => this.place({ x: p.cuqui.x + 20, y: p.cuqui.y }, 2.6, 760, 3)],
      [at(14) - 0.05, () => this.place({ x: 540, y: 880 }, push(at(14), 1.35, 0.86, 3), 930, 2)],
    ];
    let id = 0;
    for (let i = 0; i < s.length; i++) if (t >= s[i][0]) id = i;
    return { id, f: s[id][1]() };
  }

  protected lateUpdate(t: number, dt: number): void {
    const { id, f } = this.framing(t);
    if (id !== this.shotId) { this.cam.cut(f); this.shotId = id; } else this.cam.frame(f, dt, t);
  }

  probe(): Record<string, unknown> {
    return {
      ...super.probe(), shot: this.shotId, min: +(this.minutes(this.time)).toFixed(2), minAng: +this.minAng.toFixed(3), hourAng: +this.hourAng.toFixed(3),
      ext: +this.ext.pos.x.toFixed(2), doors: +this.doors.pos.x.toFixed(2), zoom: +this.cam.zoom.toFixed(2),
      hora: [Math.round(this.pos.hora.x), Math.round(this.pos.hora.y)], minutero: [Math.round(this.pos.minutero.x), Math.round(this.pos.minutero.y)],
      cuqui: [Math.round(this.pos.cuqui.x), Math.round(this.pos.cuqui.y)], line: speakingLine(this.time),
    };
  }

  soundtrack(sampleRate: number): Stereo { return cucoSoundtrack(this, sampleRate); }

  // ───────────────────────── drawing ─────────────────────────

  protected draw(t: number, frame: number): void {
    const { ctx, paper, cam } = this;
    this.lens = cam.zoom ** -0.55;
    fillGradient(ctx, [[0, '#0c1c1a'], [1, '#08110f']]);
    cam.layer(paper, 0.93, v => this.drawWall(v));
    cam.layer(paper, 1, () => {
      this.drawPendulum(t);
      this.drawHouse();
      this.drawDoorway(t);
      this.drawDial(t);
      this.drawSeis(t);
      const doceFirst = t > NOON - 1.2;
      if (doceFirst) this.drawDoce(t);
      this.drawTrail(t);
      this.drawHand(this.hourAng, 150 + this.stretch.pos.x * 26, 26, 11);
      this.drawHand(this.minAng, 232, 18, 21);
      this.drawHub();
      this.drawHora(t);
      this.drawMinutero(t);
      if (!doceFirst) this.drawDoce(t);
      if (this.ext.pos.x > 0.2) this.drawCuqui(t, false);
      this.drawParticles();
    });
    // warm lamp from below right, cool moon from above left
    ctx.save();
    const g = ctx.createRadialGradient(W * 0.95, H * 0.92, 50, W * 0.95, H * 0.92, H * 0.75);
    g.addColorStop(0, 'rgba(255,170,80,0.22)'); g.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    vignette(ctx, [4, 8, 6], 0.62, 0.42);
    const flash = Math.max(envelope(t, BURST - 0.01, BURST, BURST + 0.05, BURST + 0.25), 0.6 * envelope(t, HORNS_ON - 0.01, HORNS_ON, HORNS_ON + 0.03, HORNS_ON + 0.2), 0.5 * envelope(t, NOON - 0.01, NOON, NOON + 0.03, NOON + 0.3));
    if (flash > 0) wash(ctx, '#fff3d8', flash * 0.55, 'screen');
    drawUI(this, ctx, t);
    grain(ctx, frame, 0.07);
    const fade = 1 - ramp(t, 0, 0.18) + ramp(t, DURATION - 0.5, DURATION);
    if (fade > 0) wash(ctx, '#000', clamp(fade));
  }

  // set ───────────────────────────────────────────

  private drawWall(v: { from: number; to: number; top: number; bottom: number }): void {
    const { paper } = this, ctx = paper.context;
    ctx.fillStyle = P.wall;
    ctx.fillRect(v.from, v.top, v.to - v.from, v.bottom - v.top);
    // damask: a repeated fleur in a lighter green, on a grid fixed to the wall
    const path = new Path2D(), cw = 170, ch = 210;
    for (let gx = Math.floor(v.from / cw) - 1; gx <= Math.ceil(v.to / cw); gx++) {
      for (let gy = Math.floor(v.top / ch) - 1; gy <= Math.ceil(v.bottom / ch); gy++) {
        const x = gx * cw + (gy % 2 ? cw / 2 : 0), y = gy * ch;
        path.moveTo(x, y - 46);
        path.bezierCurveTo(x + 26, y - 20, x + 34, y + 6, x, y + 40);
        path.bezierCurveTo(x - 34, y + 6, x - 26, y - 20, x, y - 46);
        path.moveTo(x + 8, y + 44); path.arc(x, y + 44, 8, 0, TAU);
        path.moveTo(x - 30, y - 6); path.bezierCurveTo(x - 60, y - 30, x - 70, y + 10, x - 44, y + 22); path.bezierCurveTo(x - 50, y + 4, x - 44, y - 4, x - 30, y - 6);
        path.moveTo(x + 30, y - 6); path.bezierCurveTo(x + 60, y - 30, x + 70, y + 10, x + 44, y + 22); path.bezierCurveTo(x + 50, y + 4, x + 44, y - 4, x + 30, y - 6);
      }
    }
    ctx.fillStyle = P.damask; ctx.fill(path);
    // wainscot rail far below
    ctx.fillStyle = '#2a1a10'; ctx.fillRect(v.from, 1980, v.to - v.from, 30);
    ctx.fillStyle = '#1f130b'; ctx.fillRect(v.from, 2010, v.to - v.from, 600);
    // moonlight through a window: a slanted pane pattern on the wall
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const pane = (x: number, y: number) => { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 150, y + 40); ctx.lineTo(x + 150, y + 230); ctx.lineTo(x, y + 190); ctx.closePath(); ctx.fill(); };
    ctx.fillStyle = 'rgba(150,185,255,0.10)';
    for (const [x, y] of [[-150, 300], [10, 342], [-150, 520], [10, 562]]) pane(x, y);
    ctx.restore();
    // the clock's soft shadow on the wall
    ctx.save();
    ctx.filter = `blur(${26}px)`;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.moveTo(540 + 50, 170 + 60); ctx.lineTo(1010 + 50, 560 + 60); ctx.lineTo(930 + 50, 560 + 60); ctx.lineTo(930 + 50, 1360 + 60);
    ctx.lineTo(150 + 50, 1360 + 60); ctx.lineTo(150 + 50, 560 + 60); ctx.lineTo(70 + 50, 560 + 60); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  private drawPendulum(t: number): void {
    const { paper } = this, k = this.lens;
    const th = 0.16 * Math.sin(Math.PI * (t - NOON)) + this.jolt.pos.x * 0.25;
    const bob = { x: PEND.x + Math.sin(th) * 330, y: PEND.y + Math.cos(th) * 330 };
    // chains and pine-cone weights
    for (const [x, len, seed] of [[430, 360, 1], [650, 450, 2]] as const) {
      const sway = Math.sin(t * 1.3 + seed) * 2 + this.jolt.pos.x * 6;
      paper.sheet({ shadow: 5, rim: { color: P.goldHi, width: 1.5 * k } }, () => {
        for (let y = 1350; y < 1350 + len; y += 16) {
          const xx = x + sway * (y - 1350) / len;
          paper.piece(circlePoly({ x: xx, y }, (y / 16) % 2 < 1 ? 4.5 : 6, 10, (y / 16) % 2 < 1 ? 6 : 3), P.goldDk, { seed: y + seed * 1000, tear: 0.4 });
        }
      });
      const top = { x: x + sway, y: 1350 + len };
      paper.sheet({ shadow: 10, rim: { color: P.limeHi, width: 3 * k }, shade: { color: 'rgba(20,8,0,0.45)', width: 10 * k } }, () => {
        paper.piece(rect(top.x - 6, top.y - 4, top.x + 6, top.y + 14), P.goldDk, { seed: 30 + seed, tear: 0.5 });
        paper.blob([{ x: top.x, y: top.y + 6 }, { x: top.x + 26, y: top.y + 30 }, { x: top.x + 30, y: top.y + 90 }, { x: top.x + 14, y: top.y + 150 }, { x: top.x, y: top.y + 162 }, { x: top.x - 14, y: top.y + 150 }, { x: top.x - 30, y: top.y + 90 }, { x: top.x - 26, y: top.y + 30 }], '#6b3f1f', { seed: 40 + seed, tear: 1 });
        paper.inside(() => {
          const c = paper.context;
          c.strokeStyle = 'rgba(30,12,2,0.75)'; c.lineWidth = 3;
          for (let r = 0; r < 9; r++) for (let q = -2; q <= 2; q++) {
            const yy = top.y + 22 + r * 15, xx = top.x + q * 13 + (r % 2 ? 6.5 : 0);
            c.beginPath(); c.arc(xx, yy, 8, 0.15, Math.PI - 0.15); c.stroke();
          }
          c.fillStyle = 'rgba(255,220,160,0.18)';
          c.fillRect(top.x - 30, top.y, 18, 170);
        });
      });
    }
    // rod and carved leaf bob with a painted flower
    paper.sheet({ shadow: 9, rim: { color: P.limeHi, width: 3 * k }, shade: { color: 'rgba(30,10,0,0.4)', width: 9 * k } }, () => {
      paper.tube([PEND, bob], 9, 7, P.limeDk, { seed: 50, tear: 0.6 });
      const a = th, R = (x: number, y: number): V => ({ x: bob.x + x * Math.cos(a) + y * Math.sin(a), y: bob.y - x * Math.sin(a) + y * Math.cos(a) });
      paper.blob([R(0, -70), R(44, -46), R(64, 4), R(40, 52), R(0, 74), R(-40, 52), R(-64, 4), R(-44, -46)], P.lime, { seed: 51, tear: 1.2 });
      paper.inside(() => {
        const c = paper.context;
        for (let i = 0; i < 6; i++) {
          const pa = (i / 6) * TAU + a, pc = { x: bob.x + Math.cos(pa) * 22, y: bob.y + Math.sin(pa) * 22 };
          paper.blob(circlePoly(pc, 14, 10), i % 2 ? P.red : '#e23a4f', { seed: 60 + i, tear: 0.5 });
        }
        paper.piece(circlePoly(bob, 12, 12), P.goldHi, { seed: 59, tear: 0.4 });
        c.strokeStyle = 'rgba(70,35,10,0.5)'; c.lineWidth = 3;
        c.beginPath(); c.ellipse(bob.x, bob.y, 56, 62, -a, 0, TAU); c.stroke();
        for (const s of [-1, 1]) { const l = R(s * 40, -34); paper.blob(circlePoly(l, 12, 8, 6), P.green, { seed: 70 + s, tear: 0.4 }); }
      });
    });
  }

  private drawHouse(): void {
    const { paper } = this, k = this.lens;
    // body board with a carved lime-wood border and scalloped plinth
    paper.sheet({ shadow: 18, rim: { color: '#f8d9a8', width: 4 * k }, shade: { color: 'rgba(10,4,0,0.55)', width: 16 * k } }, () => {
      paper.piece(rect(150, 470, 930, 1340), P.walnut, { seed: 100, tear: 1.2 });
      const sc: V[] = [{ x: 130, y: 1330 }, { x: 950, y: 1330 }];
      for (let i = 0; i <= 12; i++) {
        const x = 950 - i * (820 / 12);
        sc.push({ x, y: 1372 + (i % 2 ? 26 : 0) });
      }
      paper.blob(sc.slice(1).concat([sc[0]]), P.walnutDk, { seed: 101, tear: 1 });
      paper.inside(() => {
        const c = paper.context;
        c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2;
        for (let i = 0; i < 26; i++) {
          const x = 160 + i * 30 + noise1(i, 3) * 8;
          c.beginPath(); c.moveTo(x, 470); c.bezierCurveTo(x + 10, 800, x - 10, 1000, x + 4, 1340); c.stroke();
        }
        c.strokeStyle = P.lime; c.lineWidth = 10;
        c.strokeRect(178, 500, 724, 812);
        c.strokeStyle = 'rgba(80,40,10,0.6)'; c.lineWidth = 3;
        c.strokeRect(190, 512, 700, 788);
      });
    });
    // carved leaves at the lower corners
    for (const [x, y, s, seed] of [[205, 1270, 1, 1], [875, 1270, -1, 2], [205, 560, 1, 3], [875, 560, -1, 4]] as const) this.leafCluster({ x, y }, s, 200 + seed * 10);
    // roof: two slabs of walnut shingles, a lime-wood gable with the cuckoo door
    paper.sheet({ shadow: 14, rim: { color: P.limeHi, width: 3 * k }, shade: { color: 'rgba(10,4,0,0.5)', width: 12 * k } }, () => {
      paper.piece([{ x: 205, y: 540 }, { x: 540, y: 232 }, { x: 875, y: 540 }], P.lime, { seed: 120, tear: 1 });
      paper.inside(() => {
        const c = paper.context;
        // folk painting around the door: tendrils, leaves, red flowers
        for (const s of [-1, 1]) {
          c.strokeStyle = P.green; c.lineWidth = 5; c.lineCap = 'round';
          c.beginPath(); c.moveTo(540 + s * 80, 480); c.bezierCurveTo(540 + s * 150, 470, 540 + s * 170, 420, 540 + s * 130, 380); c.stroke();
          c.beginPath(); c.moveTo(540 + s * 110, 474); c.bezierCurveTo(540 + s * 190, 490, 540 + s * 240, 470, 540 + s * 250, 440); c.stroke();
          for (const [dx, dy, r] of [[130, 378, 15], [250, 438, 13], [205, 470, 11]]) {
            for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; paper.blob(circlePoly({ x: 540 + s * dx + Math.cos(a) * r * 0.7, y: dy + Math.sin(a) * r * 0.7 }, r * 0.55, 8), P.red, { seed: 130 + i + dx, tear: 0.3 }); }
            paper.piece(circlePoly({ x: 540 + s * dx, y: dy }, r * 0.35, 8), P.goldHi, { seed: 140 + dx, tear: 0.3 });
          }
          for (const [dx, dy, a] of [[160, 440, 0.6], [190, 488, -0.4], [100, 500, 0.9]]) {
            c.save(); c.translate(540 + s * dx, dy); c.rotate(a * s); c.fillStyle = P.green;
            c.beginPath(); c.ellipse(0, 0, 16, 6, 0, 0, TAU); c.fill(); c.restore();
          }
        }
      });
    });
    paper.sheet({ shadow: 16, rim: { color: '#a5764c', width: 3 * k }, shade: { color: 'rgba(0,0,0,0.55)', width: 12 * k } }, () => {
      const slab = (s: number) => [{ x: 540, y: 150 }, { x: 540 + s * 470, y: 548 }, { x: 540 + s * 452, y: 590 }, { x: 540, y: 222 }];
      paper.piece(slab(-1), P.walnutDk, { seed: 150, tear: 1.4 });
      paper.piece(slab(1), P.walnutDk, { seed: 151, tear: 1.4 });
      paper.inside(() => {
        const c = paper.context;
        c.strokeStyle = '#5a3720'; c.lineWidth = 3;
        for (let r = 0; r < 18; r++) {
          for (const s of [-1, 1]) {
            const u = r / 18, x0 = 540 + s * 470 * u, y0 = 150 + 398 * u;
            for (let j = 0; j < 3; j++) {
              const cx = x0 + s * 14 + s * j * 9, cy = y0 + 18 + j * 20;
              c.beginPath(); c.arc(cx, cy, 9, 0, Math.PI); c.stroke();
            }
          }
        }
      });
    });
    // carved crest at the ridge: leaves and two acorns
    const ridge = { x: 540, y: 160 };
    paper.sheet({ shadow: 10, rim: { color: P.limeHi, width: 3 * k }, shade: { color: 'rgba(40,15,0,0.45)', width: 8 * k } }, () => {
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI / 2 + (i - 3) * 0.42, L = i === 3 ? 92 : 74 - Math.abs(i - 3) * 6;
        const tipP = { x: ridge.x + Math.cos(a) * L, y: ridge.y + Math.sin(a) * L };
        const n = { x: -Math.sin(a), y: Math.cos(a) };
        paper.blob([ridge, { x: lerp(ridge.x, tipP.x, 0.5) + n.x * 18, y: lerp(ridge.y, tipP.y, 0.5) + n.y * 18 }, tipP, { x: lerp(ridge.x, tipP.x, 0.5) - n.x * 18, y: lerp(ridge.y, tipP.y, 0.5) - n.y * 18 }], i % 2 ? P.lime : '#c89458', { seed: 170 + i, tear: 1 });
      }
      for (const s of [-1, 1]) {
        paper.blob(circlePoly({ x: ridge.x + s * 58, y: ridge.y + 6 }, 15, 12, 12), '#9a6430', { seed: 180 + s, tear: 0.6 });
        paper.blob(circlePoly({ x: ridge.x + s * 58, y: ridge.y - 6 }, 10, 10, 15), P.walnutHi, { seed: 182 + s, tear: 0.6 });
      }
      paper.inside(() => {
        const c = paper.context;
        c.strokeStyle = 'rgba(90,45,10,0.6)'; c.lineWidth = 2.5;
        for (let i = 0; i < 7; i++) {
          const a = -Math.PI / 2 + (i - 3) * 0.42, L = i === 3 ? 80 : 60;
          c.beginPath(); c.moveTo(ridge.x, ridge.y); c.lineTo(ridge.x + Math.cos(a) * L, ridge.y + Math.sin(a) * L); c.stroke();
        }
      });
    });
  }

  private leafCluster(p: V, s: number, seed: number): void {
    const { paper } = this, k = this.lens;
    paper.sheet({ shadow: 8, rim: { color: P.limeHi, width: 2.5 * k }, shade: { color: 'rgba(40,15,0,0.45)', width: 7 * k } }, () => {
      for (let i = 0; i < 4; i++) {
        const a = (s > 0 ? -0.2 : Math.PI + 0.2) + (i - 1.5) * 0.7 * s, L = 58;
        const tp = { x: p.x + Math.cos(a) * L, y: p.y + Math.sin(a) * L }, n = { x: -Math.sin(a), y: Math.cos(a) };
        paper.blob([p, { x: lerp(p.x, tp.x, 0.5) + n.x * 16, y: lerp(p.y, tp.y, 0.5) + n.y * 16 }, tp, { x: lerp(p.x, tp.x, 0.5) - n.x * 16, y: lerp(p.y, tp.y, 0.5) - n.y * 16 }], i % 2 ? P.lime : '#c48f55', { seed: seed + i, tear: 0.9 });
      }
      paper.blob(circlePoly(p, 13, 10), P.limeDk, { seed: seed + 9, tear: 0.5 });
    });
  }

  private drawDoorway(t: number): void {
    const { paper } = this, k = this.lens, o = clamp(this.doors.pos.x, 0, 1.15);
    const x0 = DOOR.x - 58, x1 = DOOR.x + 58, y0 = DOOR.y - 72, y1 = DOOR.y + 70;
    const arch = (inset: number): V[] => {
      const pts: V[] = [{ x: x0 + inset, y: y1 - inset }, { x: x0 + inset, y: y0 + 40 }];
      for (let i = 0; i <= 10; i++) { const a = Math.PI + (i / 10) * Math.PI; pts.push({ x: DOOR.x + Math.cos(a) * (58 - inset), y: y0 + 40 + Math.sin(a) * (40 - inset * 0.5) }); }
      pts.push({ x: x1 - inset, y: y1 - inset });
      return pts;
    };
    paper.sheet({ shadow: 8, rim: { color: P.limeHi, width: 3 * k } }, () => paper.piece(arch(-12), P.walnut, { seed: 200, tear: 0.8 }));
    paper.piece(arch(0), '#120804', { seed: 201, tear: 0.5, shadow: 0, edge: false });
    // Cuqui inside the dark doorway when barely out
    if (this.ext.pos.x <= 0.2 && this.ext.pos.x > 0.02) paper.clip(arch(0), () => this.drawCuqui(t, true));
    // two leaves on hinges at the sides
    for (const s of [-1, 1]) {
      const hinge = s < 0 ? x0 : x1, th = o * Math.PI * 0.62, w = 58 * Math.cos(th);
      const inner = hinge - s * w, grow = 1 + Math.sin(th) * 0.12;
      const poly: V[] = [{ x: hinge, y: y0 + 8 }, { x: inner, y: y0 + 8 - (grow - 1) * 40 }, { x: inner, y: y1 + (grow - 1) * 40 }, { x: hinge, y: y1 }];
      if (Math.abs(w) < 1.5) continue;
      paper.sheet({ shadow: 6, rim: { color: P.limeHi, width: 2 * k }, shade: { color: 'rgba(0,0,0,0.35)', width: 5 * k } }, () => {
        paper.piece(poly, w > 0 ? P.walnutHi : P.walnutDk, { seed: 210 + s, tear: 0.5 });
        paper.inside(() => {
          const c = paper.context, mx = (hinge + inner) / 2;
          c.fillStyle = P.red; c.beginPath(); c.ellipse(mx, DOOR.y, Math.abs(w) * 0.22, 14, 0, 0, TAU); c.fill();
          c.fillStyle = P.goldHi; c.beginPath(); c.ellipse(inner + s * 7, DOOR.y + 10, 3, 4, 0, 0, TAU); c.fill();
        });
      });
    }
  }

  private drawDial(t: number): void {
    const { paper } = this, k = this.lens;
    paper.sheet({ shadow: 14, rim: { color: P.limeHi, width: 4 * k }, shade: { color: 'rgba(40,15,0,0.5)', width: 14 * k } }, () => {
      const ring: V[] = [];
      for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU, r = DIAL_R + 34 + (i % 2 ? 0 : 8); ring.push({ x: C.x + Math.cos(a) * r, y: C.y + Math.sin(a) * r }); }
      paper.blob(ring, P.lime, { seed: 300, tear: 0.8 });
      paper.inside(() => {
        const c = paper.context;
        c.strokeStyle = 'rgba(90,45,10,0.55)'; c.lineWidth = 3;
        for (let i = 0; i < 36; i++) {
          const a = (i / 36) * TAU;
          c.beginPath(); c.moveTo(C.x + Math.cos(a) * (DIAL_R + 6), C.y + Math.sin(a) * (DIAL_R + 6)); c.lineTo(C.x + Math.cos(a + 0.05) * (DIAL_R + 36), C.y + Math.sin(a + 0.05) * (DIAL_R + 36)); c.stroke();
        }
      });
    });
    paper.sheet({ shadow: 6, texture: 0.22, rim: { color: '#fffdf4', width: 3 * k }, shade: { color: 'rgba(120,80,30,0.3)', width: 18 * k } }, () => {
      paper.piece(circlePoly(C, DIAL_R, 72), P.cream, { seed: 310, tear: 0.6 });
      paper.inside(() => {
        const c = paper.context;
        // minute dots and a painted floral ring between the numerals
        for (let i = 0; i < 60; i++) {
          const a = (i / 60) * TAU, r = DIAL_R - 18;
          c.fillStyle = i % 5 ? 'rgba(60,30,10,0.55)' : P.red;
          c.beginPath(); c.arc(C.x + Math.sin(a) * r, C.y - Math.cos(a) * r, i % 5 ? 3 : 6, 0, TAU); c.fill();
        }
        c.strokeStyle = 'rgba(47,107,63,0.8)'; c.lineWidth = 3;
        c.beginPath(); c.arc(C.x, C.y, DIAL_R - 36, 0, TAU); c.stroke();
        for (let i = 0; i < 12; i++) {
          const a = ((i + 0.5) / 12) * TAU, p = { x: C.x + Math.sin(a) * (DIAL_R - 36), y: C.y - Math.cos(a) * (DIAL_R - 36) };
          for (let j = 0; j < 5; j++) { const b = (j / 5) * TAU + i; c.fillStyle = i % 2 ? P.red : '#2f5fa8'; c.beginPath(); c.arc(p.x + Math.cos(b) * 7, p.y + Math.sin(b) * 7, 6, 0, TAU); c.fill(); }
          c.fillStyle = P.goldHi; c.beginPath(); c.arc(p.x, p.y, 4, 0, TAU); c.fill();
          for (const s of [-1, 1]) {
            c.save(); c.translate(p.x, p.y); c.rotate(a + s * 1.2); c.fillStyle = P.green;
            c.beginPath(); c.ellipse(0, -16, 5, 10, 0, 0, TAU); c.fill(); c.restore();
          }
        }
        // inner painted rosette
        const g = c.createRadialGradient(C.x, C.y, 10, C.x, C.y, DIAL_R);
        g.addColorStop(0, 'rgba(255,255,255,0.25)'); g.addColorStop(1, 'rgba(160,110,40,0.18)');
        c.fillStyle = g; c.fillRect(C.x - DIAL_R, C.y - DIAL_R, DIAL_R * 2, DIAL_R * 2);
      });
    });
    // numerals 1–11 (12 and 6 are characters); they light up one by one while Cuqui counts them
    paper.sheet({ shadow: 3, rim: { color: '#ffffff', width: 1.5 * k }, texture: 0.15 }, () => {
      for (let n = 1; n <= 11; n++) {
        if (n === 6) continue;
        const a = (n / 12) * TAU, p = { x: C.x + Math.sin(a) * NUM_R, y: C.y - Math.cos(a) * NUM_R + 22 };
        const lit = envelope(t, at(3) + 0.25 + n * 0.17, at(3) + 0.35 + n * 0.17, end(3) + 0.3, end(3) + 0.7);
        paper.text(String(n), p, { font: `700 ${66 + lit * 10}px Gelasio`, color: lit > 0.5 ? P.red : P.ink, align: 'center' });
      }
    });
    const glow = envelope(t, at(3) + 0.3, at(3) + 0.6, end(3) + 0.3, end(3) + 0.7);
    if (glow > 0) {
      paper.layer(glow * 0.8, () => {
        const c = paper.context;
        for (let n = 1; n <= 12; n++) {
          const on = clamp((t - (at(3) + 0.25 + n * 0.17)) / 0.15);
          if (on <= 0) continue;
          const a = (n / 12) * TAU, p = { x: C.x + Math.sin(a) * NUM_R, y: C.y - Math.cos(a) * NUM_R };
          const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, 70);
          g.addColorStop(0, 'rgba(255,210,90,0.9)'); g.addColorStop(1, 'rgba(255,210,90,0)');
          c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, 70 * on, 0, TAU); c.fill();
        }
      }, 'screen');
    }
  }

  /** The chase: a dashed path round the dial, the minute hand running after the hour hand. */
  private drawTrail(t: number): void {
    const u = envelope(t, at(8) + 0.8, at(8) + 1.4, end(8) + 0.3, end(8) + 0.9);
    if (u <= 0) return;
    const { paper } = this;
    paper.layer(u, () => {
      const c = paper.context, r = 236;
      c.save();
      c.strokeStyle = P.red; c.lineWidth = 9; c.lineCap = 'round';
      c.setLineDash([2, 26]); c.lineDashOffset = -t * 90;
      c.beginPath(); c.arc(C.x, C.y, r, -Math.PI / 2 + this.hourAng + 0.25, -Math.PI / 2 + this.hourAng + TAU - 0.35); c.stroke();
      c.restore();
      for (let i = 0; i < 4; i++) {
        const a = this.hourAng + 0.9 + i * 1.4 + t * 0.6, p = tip(a, r);
        paper.piece(heart(p, 1.1), P.red, { seed: 400 + i, tear: 0.4, shadow: 3 });
      }
    });
  }

  private drawHand(ang: number, len: number, w: number, seed: number): void {
    const { paper } = this, k = this.lens;
    const R = (x: number, y: number): V => ({ x: C.x + x * Math.cos(ang) - y * Math.sin(ang), y: C.y + x * Math.sin(ang) + y * Math.cos(ang) });
    // local: +y down along the hand is "back"; tip is at -len
    paper.sheet({ shadow: 9, rim: { color: P.goldHi, width: 2.5 * k }, shade: { color: 'rgba(40,20,0,0.5)', width: 6 * k } }, () => {
      paper.piece([R(-w * 0.3, 40), R(-w * 0.5, -len * 0.25), R(-w * 0.95, -len * 0.42), R(-w * 0.45, -len * 0.55), R(-w * 0.3, -len + 10), R(w * 0.3, -len + 10), R(w * 0.45, -len * 0.55), R(w * 0.95, -len * 0.42), R(w * 0.5, -len * 0.25), R(w * 0.3, 40)], P.walnutDk, { seed, tear: 0.6 });
      paper.blob([R(0, 34), R(16, 52), R(0, 74), R(-16, 52)], P.walnutDk, { seed: seed + 1, tear: 0.5 });
      paper.inside(() => {
        const c = paper.context, a = R(0, -len * 0.42);
        c.fillStyle = P.gold; c.beginPath(); c.ellipse(a.x, a.y, w * 0.42, w * 0.42, 0, 0, TAU); c.fill();
        c.strokeStyle = P.gold; c.lineWidth = 2.2;
        const b0 = R(0, -len * 0.15), b1 = R(0, -len + 20);
        c.beginPath(); c.moveTo(b0.x, b0.y); c.lineTo(b1.x, b1.y); c.stroke();
      });
    });
  }

  private drawHub(): void {
    const { paper } = this, k = this.lens;
    paper.sheet({ shadow: 6, rim: { color: P.goldHi, width: 2 * k } }, () => {
      paper.piece(circlePoly(C, 22, 16), P.gold, { seed: 500, tear: 0.4 });
      paper.inside(() => paper.piece(circlePoly({ x: C.x - 4, y: C.y - 4 }, 8, 10), P.goldHi, { seed: 501, tear: 0.3 }));
    });
  }

  // cast ───────────────────────────────────────────

  /** Where a character is looking: whoever is talking, or its own default. */
  private lookOf(who: Who, t: number, fallback: V): V {
    const i = speakingLine(t);
    const p = this.pos[who];
    let target = fallback;
    if (i >= 0) {
      const sp = LINES[i].who as Who;
      if (sp !== who && sp in this.pos) target = this.pos[sp];
    }
    const d = { x: target.x - p.x, y: target.y - p.y }, l = Math.hypot(d.x, d.y) || 1;
    return { x: d.x / l, y: d.y / l };
  }

  /** A painted eye: white, two-tone iris, pupil, catchlight, upper lid. `lid` 0 open … 1 shut. */
  private eye(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, look: V, lid: number, o: { iris?: string; lash?: boolean; skin?: string; angry?: number; side?: number; heart?: boolean; spiral?: number } = {}): void {
    c.save();
    c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU);
    c.fillStyle = P.white; c.fill();
    c.clip();
    const ir = Math.min(rx, ry) * 0.66, ix = x + look.x * rx * 0.32, iy = y + look.y * ry * 0.3 + ry * 0.06;
    if (o.heart) {
      c.fillStyle = P.red; c.beginPath();
      heart({ x: ix, y: iy }, ir / 15).forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.fill();
    } else if (o.spiral) {
      c.strokeStyle = P.ink; c.lineWidth = ir * 0.22; c.beginPath();
      for (let i = 0; i < 40; i++) { const a = i * 0.45 + (o.spiral ?? 0) * 8, r = (i / 40) * ir * 1.1; i ? c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : c.moveTo(x, y); }
      c.stroke();
    } else {
      c.fillStyle = o.iris ?? '#3b6fb6'; c.beginPath(); c.arc(ix, iy, ir, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.arc(ix, iy + ir * 0.35, ir * 0.7, 0, Math.PI); c.fill();
      c.fillStyle = '#120a06'; c.beginPath(); c.arc(ix, iy, ir * 0.5, 0, TAU); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(ix - ir * 0.3, iy - ir * 0.35, ir * 0.24, 0, TAU); c.fill();
    }
    // lid (blink, sly, angry tilt)
    const L = clamp(lid);
    if (L > 0.02 || o.angry) {
      c.fillStyle = o.skin ?? P.gold;
      c.beginPath();
      const ang = (o.angry ?? 0) * 0.5 * (o.side ?? 1);
      c.moveTo(x - rx - 2, y - ry - 2 - ang * rx); c.lineTo(x + rx + 2, y - ry - 2 + ang * rx);
      c.lineTo(x + rx + 2, y - ry + L * ry * 2.1 + ang * rx); c.lineTo(x - rx - 2, y - ry + L * ry * 2.1 - ang * rx);
      c.closePath(); c.fill();
    }
    c.restore();
    c.strokeStyle = P.ink; c.lineWidth = Math.max(1.6, rx * 0.16);
    c.beginPath(); c.ellipse(x, y, rx, ry, 0, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
    if (o.lash) {
      c.lineWidth = Math.max(1.4, rx * 0.12); c.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const a = Math.PI * (1.15 + i * 0.13) + (o.side ?? 1) * 0.0, sx = x + Math.cos(a) * rx * (o.side ?? 1) * -1, sy = y + Math.sin(a) * ry;
        const dir = (o.side ?? 1);
        c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + dir * rx * 0.3 * (i - 1) + dir * rx * 0.2, sy - ry * 0.45); c.stroke();
      }
    }
  }

  private mouthOpen(who: string, t: number): number {
    if (!speaks(who, t)) return 0;
    return clamp(0.25 + 0.75 * Math.abs(Math.sin(t * 16.5 + hash(who.length) * 5)) * (0.6 + 0.4 * noise1(t * 6, who.length)));
  }

  private drawHora(t: number): void {
    const { paper } = this, k = this.lens;
    const ang = this.horaAngry(t), love = this.horaLove(t);
    const shake = ang * 4 * Math.sin(t * 70);
    const sq = this.sq.hora.pos.x * 0.03;
    const c0 = { x: this.pos.hora.x + shake, y: this.pos.hora.y };
    const tilt = this.stretch.pos.x * -0.25;
    paper.sheet({ shadow: 12, rim: { color: '#fff2e0', width: 3 * k }, shade: { color: 'rgba(90,10,20,0.35)', width: 9 * k }, anchor: c0 }, () => {
      const ctx = paper.context;
      ctx.save(); ctx.translate(c0.x, c0.y); ctx.rotate(tilt); ctx.scale(1 + sq, 1 - sq); ctx.translate(-c0.x, -c0.y);
      // antlers: carved deer horns from the top of the heart
      const hornU = clamp((t - HORNS_ON) / 0.35), fall = t - HORNS_OFF;
      if (t > HORNS_ON && fall < 0) this.antlers(c0, overshoot(hornU) * 1, 0, 0);
      paper.piece(heart(c0, 3.3), P.red, { seed: 600, tear: 0.7 });
      paper.piece(heart({ x: c0.x, y: c0.y + 2 }, 2.75), ang > 0 ? lerpColor('#fbe3da', '#ff9a8a', ang) : '#fbe3da', { seed: 601, tear: 0.5 });
      // crown of flowers: edelweiss and red blossoms on the lobes
      for (const [dx, dy, col, r] of [[-30, -44, P.white, 11], [-12, -50, P.red, 10], [12, -50, P.white, 9], [30, -44, P.red, 11], [44, -32, P.white, 8], [-44, -32, P.red, 8]] as const) {
        for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; paper.blob(circlePoly({ x: c0.x + dx + Math.cos(a) * r * 0.55, y: c0.y + dy + Math.sin(a) * r * 0.55 }, r * 0.55, 7), col, { seed: 610 + i + dx, tear: 0.3 }); }
      }
      paper.inside(() => {
        const c = paper.context, look = this.lookOf('hora', t, this.pos.minutero);
        for (const [dx, dy, col] of [[-30, -44, P.white], [-12, -50, P.red], [12, -50, P.white], [30, -44, P.red], [44, -32, P.white], [-44, -32, P.red]] as const) {
          c.fillStyle = col === P.white ? P.goldHi : '#ffd35a'; c.beginPath(); c.arc(c0.x + dx, c0.y + dy, 3.5, 0, TAU); c.fill();
        }
        const open = blink(t, BLINK.hora, 0.08);
        const lid = (1 - open) + ang * 0.15 + love * 0.25;
        for (const s of [-1, 1]) this.eye(c, c0.x + s * 15, c0.y - 6, 10.5, 13, look, lid, { iris: '#2f8a5a', lash: true, skin: '#fbe3da', angry: ang, side: s, heart: love > 0.6 && t > at(9) });
        // brows
        c.strokeStyle = P.ink; c.lineWidth = 3; c.lineCap = 'round';
        for (const s of [-1, 1]) { c.beginPath(); c.moveTo(c0.x + s * 7, c0.y - 24 + ang * 6); c.lineTo(c0.x + s * 24, c0.y - 27 - ang * 4 + love * 2); c.stroke(); }
        c.fillStyle = P.blush;
        for (const s of [-1, 1]) { c.beginPath(); c.ellipse(c0.x + s * 25, c0.y + 10, 8 + love * 3, 5 + love * 2, 0, 0, TAU); c.fill(); }
        // mouth: talking oval, angry, or a pucker for the kiss
        const mo = this.mouthOpen('hora', t), kiss = this.stretch.pos.x;
        c.fillStyle = P.redDk;
        if (kiss > 0.3) { c.fillStyle = P.red; c.beginPath(); c.ellipse(c0.x, c0.y + 16, 5, 6, 0, 0, TAU); c.fill(); }
        else if (mo > 0) { c.beginPath(); c.ellipse(c0.x, c0.y + 17, 7 + mo * 2, 2 + mo * 7, 0, 0, TAU); c.fill(); c.fillStyle = P.pink; c.beginPath(); c.ellipse(c0.x, c0.y + 19 + mo * 3, 4, 2 + mo * 2, 0, 0, TAU); c.fill(); }
        else { c.strokeStyle = P.red; c.lineWidth = 3; c.beginPath(); c.arc(c0.x, c0.y + (ang > 0.3 ? 24 : 12), 8, ang > 0.3 ? Math.PI * 1.15 : 0.2, ang > 0.3 ? Math.PI * 1.85 : Math.PI - 0.2); c.stroke(); }
      });
      ctx.restore();
    });
    // the antlers fall off at the twist
    if (t >= HORNS_OFF && t < HORNS_OFF + 1.6) {
      const f = t - HORNS_OFF;
      paper.layer(1 - ramp(f, 1.1, 1.6), () => this.antlers({ x: c0.x + f * 60, y: c0.y + 0.5 * 1500 * f * f - 120 * f }, 1, f * 3.2, 1));
    }
  }

  private antlers(c0: V, s: number, rot: number, own: number): void {
    const { paper } = this, k = this.lens;
    const draw = () => {
      for (const side of [-1, 1]) {
        const R = (x: number, y: number): V => {
          const X = x * side * s, Y = y * s;
          return { x: c0.x + X * Math.cos(rot) - Y * Math.sin(rot), y: c0.y + X * Math.sin(rot) + Y * Math.cos(rot) };
        };
        paper.tube([R(16, -36), R(30, -64), R(40, -96), R(34, -126)], 9, 4, '#b07a45', { seed: 650 + side, tear: 0.6 });
        paper.tube([R(31, -66), R(52, -78), R(62, -92)], 6, 3, '#b07a45', { seed: 652 + side, tear: 0.5 });
        paper.tube([R(39, -96), R(58, -112)], 5, 2.5, '#b07a45', { seed: 654 + side, tear: 0.5 });
        paper.tube([R(28, -60), R(12, -86)], 5, 2.5, '#b07a45', { seed: 656 + side, tear: 0.5 });
      }
    };
    if (own) paper.sheet({ shadow: 8, rim: { color: P.limeHi, width: 2 * k } }, draw); else draw();
  }

  private drawMinutero(t: number): void {
    const { paper } = this, k = this.lens;
    const sq = this.sq.minutero.pos.x * 0.03, dizzy = envelope(t, SPIN + 0.4, SPIN + 0.5, SPIN + 1.4, SPIN + 1.7), dazed = envelope(t, BURST, BURST + 0.05, at(12) + 1.2, at(12) + 1.8);
    const love = this.minLove(t);
    const c0 = this.pos.minutero, R = 34;
    const tilt = this.stretch.pos.x * 0.22 + Math.sin(t * 9) * 0.08 * dizzy;
    paper.sheet({ shadow: 12, rim: { color: P.goldHi, width: 3 * k }, shade: { color: 'rgba(60,30,0,0.45)', width: 9 * k }, anchor: c0 }, () => {
      const ctx = paper.context;
      ctx.save(); ctx.translate(c0.x, c0.y); ctx.rotate(tilt); ctx.scale(1 - sq, 1 + sq); ctx.translate(-c0.x, -c0.y);
      paper.piece(circlePoly(c0, R + 6, 28), P.goldDk, { seed: 700, tear: 0.5 });
      paper.piece(circlePoly(c0, R, 28), '#f1c98f', { seed: 701, tear: 0.4 });
      // Tyrolean hat: green felt, red cord, a feather
      paper.piece([{ x: c0.x - 44, y: c0.y - 26 }, { x: c0.x + 46, y: c0.y - 30 }, { x: c0.x + 40, y: c0.y - 38 }, { x: c0.x - 40, y: c0.y - 34 }], P.greenDk, { seed: 702, tear: 0.5 });
      paper.blob([{ x: c0.x - 28, y: c0.y - 34 }, { x: c0.x - 22, y: c0.y - 62 }, { x: c0.x, y: c0.y - 70 }, { x: c0.x + 24, y: c0.y - 62 }, { x: c0.x + 30, y: c0.y - 36 }], P.green, { seed: 703, tear: 0.6 });
      paper.ribbon([{ x: c0.x + 18, y: c0.y - 46 }, { x: c0.x + 34, y: c0.y - 72 }, { x: c0.x + 40, y: c0.y - 96 + Math.sin(t * 5) * 3 }], u => 7 * Math.sin(Math.PI * u) + 1, '#e8e2d0', { seed: 704, tear: 0.4 });
      // big curly moustache
      const mo = this.mouthOpen('minutero', t), lift = mo * 4;
      for (const s of [-1, 1]) {
        paper.ribbon([{ x: c0.x, y: c0.y + 12 - lift }, { x: c0.x + s * 18, y: c0.y + 10 - lift }, { x: c0.x + s * 34, y: c0.y + 16 - lift }, { x: c0.x + s * 44, y: c0.y + 6 - lift }, { x: c0.x + s * 40, y: c0.y - 2 - lift }], u => 9 * Math.sin(Math.PI * (0.15 + u * 0.8)) + 1.5, '#1c120c', { seed: 705 + s, tear: 0.4 });
      }
      paper.inside(() => {
        const c = paper.context, look = this.lookOf('minutero', t, this.pos.hora);
        c.fillStyle = 'rgba(255,240,200,0.35)'; c.beginPath(); c.arc(c0.x - 8, c0.y - 10, R * 0.7, 0, TAU); c.fill();
        c.fillStyle = P.red; c.fillRect(c0.x - 30, c0.y - 40, 60, 5);
        const open = blink(t, BLINK.minutero, 0.08);
        for (const s of [-1, 1]) this.eye(c, c0.x + s * 13, c0.y - 9, 9, 11, look, 1 - open + love * 0.2, { iris: '#6b3a1e', skin: '#f1c98f', heart: love > 0.6, spiral: dizzy > 0.3 || dazed > 0.3 ? t : 0 });
        c.strokeStyle = '#1c120c'; c.lineWidth = 4.5; c.lineCap = 'round';
        const worry = envelope(t, at(2), at(2) + 0.3, at(7), at(7) + 0.3);
        for (const s of [-1, 1]) { c.beginPath(); c.moveTo(c0.x + s * 5, c0.y - 24 - worry * 3); c.lineTo(c0.x + s * 22, c0.y - 24 + worry * 5); c.stroke(); }
        c.fillStyle = '#d97a5a'; c.beginPath(); c.ellipse(c0.x, c0.y + 3, 6, 7, 0, 0, TAU); c.fill();
        if (mo > 0) { c.fillStyle = '#3a0c0c'; c.beginPath(); c.ellipse(c0.x, c0.y + 20, 8, 2 + mo * 6, 0, 0, TAU); c.fill(); }
        if (this.stretch.pos.x > 0.3) { c.fillStyle = P.red; c.beginPath(); c.ellipse(c0.x, c0.y + 20, 4, 4, 0, 0, TAU); c.fill(); }
        c.fillStyle = P.blush;
        for (const s of [-1, 1]) { c.beginPath(); c.ellipse(c0.x + s * 24, c0.y + 6, 6 + love * 3, 4 + love * 2, 0, 0, TAU); c.fill(); }
      });
      ctx.restore();
    });
    // a nervous sweat drop while he is accused
    const sweat = envelope(t, at(3), at(3) + 0.3, at(7) + 0.2, at(7) + 0.5);
    if (sweat > 0) {
      paper.layer(sweat, () => {
        const y = c0.y - 30 + ((t * 30) % 22);
        paper.piece([{ x: c0.x + 40, y: y - 12 }, { x: c0.x + 47, y }, { x: c0.x + 40, y: y + 7 }, { x: c0.x + 33, y }], '#9fd8ff', { seed: 720, tear: 0.2, shadow: 2 });
      });
    }
  }

  private drawSeis(t: number): void {
    const { paper } = this, k = this.lens;
    const c0 = { x: 540, y: C.y + NUM_R - 30 }, sq = this.sq.seis.pos.x * 0.03;
    const wink = envelope(t, at(4) + LINES[4].dur * 0.72, at(4) + LINES[4].dur * 0.76, at(4) + LINES[4].dur * 0.95, at(4) + LINES[4].dur + 0.05);
    paper.sheet({ shadow: 7, rim: { color: '#ffd0d0', width: 2.5 * k }, shade: { color: 'rgba(60,0,10,0.4)', width: 7 * k }, anchor: c0 }, () => {
      const ctx = paper.context;
      ctx.save(); ctx.translate(c0.x, c0.y + 30); ctx.scale(1 + sq, 1 - sq); ctx.translate(-c0.x, -c0.y - 30);
      paper.ribbon([{ x: c0.x - 34, y: c0.y + 4 }, { x: c0.x - 34, y: c0.y - 34 }, { x: c0.x - 18, y: c0.y - 66 }, { x: c0.x + 12, y: c0.y - 80 }, { x: c0.x + 34, y: c0.y - 74 }], u => 16 - u * 6, P.red, { seed: 800, tear: 0.5 });
      paper.piece(circlePoly(c0, 38, 30), P.red, { seed: 801, tear: 0.5 });
      // a little bow and a beauty mark
      paper.blob([{ x: c0.x + 30, y: c0.y - 80 }, { x: c0.x + 50, y: c0.y - 92 }, { x: c0.x + 50, y: c0.y - 66 }], '#2f5fa8', { seed: 802, tear: 0.3 });
      paper.blob([{ x: c0.x + 30, y: c0.y - 80 }, { x: c0.x + 12, y: c0.y - 94 }, { x: c0.x + 14, y: c0.y - 68 }], '#2f5fa8', { seed: 803, tear: 0.3 });
      paper.inside(() => {
        const c = paper.context, look = this.lookOf('seis', t, this.pos.hora);
        c.fillStyle = 'rgba(255,200,200,0.2)'; c.beginPath(); c.arc(c0.x - 8, c0.y - 10, 26, 0, TAU); c.fill();
        const open = blink(t, BLINK.seis, 0.08);
        this.eye(c, c0.x - 13, c0.y - 6, 9, 11, look, 1 - open, { iris: '#7a3fa0', lash: true, skin: P.red, side: -1 });
        this.eye(c, c0.x + 13, c0.y - 6, 9, 11, look, Math.max(1 - open, wink), { iris: '#7a3fa0', lash: true, skin: P.red, side: 1 });
        c.fillStyle = 'rgba(255,150,170,0.6)';
        for (const s of [-1, 1]) { c.beginPath(); c.ellipse(c0.x + s * 22, c0.y + 9, 6, 4, 0, 0, TAU); c.fill(); }
        c.fillStyle = '#2a0a0a'; c.beginPath(); c.arc(c0.x + 20, c0.y + 18, 1.8, 0, TAU); c.fill();
        const mo = this.mouthOpen('seis', t);
        c.fillStyle = '#4a0610'; c.beginPath(); c.ellipse(c0.x, c0.y + 17, 6, 1.5 + mo * 6, 0, 0, TAU); c.fill();
        if (mo === 0) { c.strokeStyle = '#ffd3dc'; c.lineWidth = 2.5; c.beginPath(); c.arc(c0.x, c0.y + 12, 7, 0.3, Math.PI - 0.3); c.stroke(); }
      });
      ctx.restore();
    });
  }

  private drawDoce(t: number): void {
    const { paper } = this, k = this.lens;
    const c0 = { x: 540, y: C.y - 300 }, sq = this.sq.doce.pos.x * 0.03;
    const lean = envelope(t, at(8), at(8) + 0.3, end(8), end(8) + 0.3);
    paper.sheet({ shadow: 7, rim: { color: '#ffffff', width: 2.5 * k }, shade: { color: 'rgba(40,10,0,0.4)', width: 7 * k }, anchor: c0 }, () => {
      const ctx = paper.context;
      ctx.save(); ctx.translate(c0.x, c0.y + 40); ctx.rotate(lean * 0.12); ctx.scale(1 + sq, 1 - sq); ctx.translate(-c0.x, -c0.y - 40);
      paper.text('12', { x: c0.x, y: c0.y + 38 }, { font: '700 104px Gelasio', color: P.ink, align: 'center' });
      const mo = this.mouthOpen('doce', t);
      // bushy white eyebrows and a handlebar moustache
      for (const s of [-1, 1]) {
        paper.blob([{ x: c0.x + s * 8, y: c0.y - 40 }, { x: c0.x + s * 26, y: c0.y - 52 - mo * 3 }, { x: c0.x + s * 46, y: c0.y - 44 }, { x: c0.x + s * 30, y: c0.y - 36 }], '#f3efe6', { seed: 900 + s, tear: 1.2 });
        paper.ribbon([{ x: c0.x, y: c0.y + 24 + mo * 3 }, { x: c0.x + s * 22, y: c0.y + 28 + mo * 3 }, { x: c0.x + s * 44, y: c0.y + 22 + mo * 2 }, { x: c0.x + s * 56, y: c0.y + 8 }, { x: c0.x + s * 50, y: c0.y + 2 }], u => 11 * Math.sin(Math.PI * (0.12 + u * 0.82)) + 1.5, '#f3efe6', { seed: 902 + s, tear: 0.6 });
      }
      paper.inside(() => {
        const c = paper.context, look = this.lookOf('doce', t, this.pos.hora);
        const open = blink(t, BLINK.doce, 0.09);
        for (const s of [-1, 1]) this.eye(c, c0.x + s * 22, c0.y - 14, 12, 12, look, (1 - open) + 0.25, { iris: '#5a7a9a', skin: P.ink });
        c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(c0.x - 60, c0.y + 30, 120, 12);
      });
      ctx.restore();
    });
    // monocle on the right eye with a gold chain
    paper.sheet({ shadow: 3, rim: { color: P.goldHi, width: 1.5 * k } }, () => {
      const m = { x: c0.x + 22, y: c0.y - 14 };
      const ring = circlePoly(m, 16, 24).concat(circlePoly(m, 12.5, 24).reverse());
      paper.piece(ring, P.gold, { seed: 910, tear: 0.2 });
      paper.tube([{ x: m.x + 14, y: m.y + 8 }, { x: m.x + 30, y: m.y + 40 }, { x: m.x + 26, y: m.y + 70 }], 2.4, 2.4, P.goldDk, { seed: 911, tear: 0.2 });
    });
  }

  /** Cuqui, the cuckoo: a carved, painted bird on a folding arm. */
  private drawCuqui(t: number, inDoor: boolean): void {
    const { paper } = this, k = this.lens, e = this.ext.pos.x;
    const c0 = this.pos.cuqui, s = (0.78 + 0.3 * clamp(e / 0.3)) * (1 + this.sq.cuqui.pos.x * 0.03);
    const shout = modeOf('cuqui', t) === 'shout' || (t > BURST && t < BURST + 0.9) ? 1 : 0;
    const sly = this.cuquiSly(t);
    // the folding lattice arm behind her
    if (!inDoor && e > 0.22) {
      const from = { x: DOOR.x, y: DOOR.y + 30 }, to = { x: c0.x, y: c0.y + 10 }, n = 7, wdt = 26;
      paper.sheet({ shadow: 6, rim: { color: P.limeHi, width: 2 * k } }, () => {
        for (let i = 0; i < n; i++) {
          const a = lerp(from.y, to.y, i / n), b = lerp(from.y, to.y, (i + 1) / n), x = lerp(from.x, to.x, i / n), x2 = lerp(from.x, to.x, (i + 1) / n);
          paper.tube([{ x: x - wdt, y: a }, { x: x2 + wdt, y: b }], 5, 5, P.limeDk, { seed: 950 + i, tear: 0.3 });
          paper.tube([{ x: x + wdt, y: a }, { x: x2 - wdt, y: b }], 5, 5, P.lime, { seed: 960 + i, tear: 0.3 });
        }
      });
    }
    const flap = shout ? Math.sin(t * 42) * 0.7 : Math.sin(t * 3) * 0.08;
    const S = (x: number, y: number): V => ({ x: c0.x + x * s, y: c0.y + y * s });
    paper.sheet({ shadow: inDoor ? 0 : 14, rim: { color: '#ffe2b8', width: 3 * k }, shade: { color: 'rgba(40,15,0,0.45)', width: 10 * k }, anchor: c0 }, () => {
      // tail, wings, body, head
      paper.blob([S(-12, 30), S(0, 76), S(12, 30)], P.walnut, { seed: 1000, tear: 0.6 });
      for (const side of [-1, 1]) {
        const a = side * (0.35 + flap), W0 = S(side * 34, -4);
        const Wp = (x: number, y: number): V => ({ x: W0.x + (x * Math.cos(a) - y * Math.sin(a)) * s * side, y: W0.y + (x * Math.sin(a) * side + y * Math.cos(a)) * s });
        paper.blob([Wp(0, -16), Wp(34, -6), Wp(50, 20), Wp(30, 30), Wp(0, 18)], '#7a4a26', { seed: 1001 + side, tear: 0.6 });
      }
      paper.blob([S(0, -30), S(36, -10), S(40, 22), S(22, 44), S(0, 48), S(-22, 44), S(-40, 22), S(-36, -10)], '#8d5a32', { seed: 1004, tear: 0.7 });
      paper.blob(circlePoly(S(0, -46), 33 * s, 24), '#9a6538', { seed: 1005, tear: 0.6 });
      // a red ribbon bow with a feather tuft
      paper.blob([S(0, -76), S(-24, -92), S(-26, -66)], P.red, { seed: 1006, tear: 0.3 });
      paper.blob([S(0, -76), S(24, -92), S(26, -66)], P.red, { seed: 1007, tear: 0.3 });
      paper.ribbon([S(0, -78), S(4, -98), S(12, -112)], u => 6 * Math.sin(Math.PI * u) * s + 1, '#5a3720', { seed: 1008, tear: 0.3 });
      // beak: two halves that open with her voice
      const mo = Math.max(this.mouthOpen('cuqui', t), shout * 0.6 * Math.abs(Math.sin(t * 9)));
      paper.piece([S(-11, -40), S(11, -40), S(0, -22)], '#f2a62a', { seed: 1009, tear: 0.3 });
      paper.piece([S(-9, -36 + mo * 4), S(9, -36 + mo * 4), S(0, -20 + mo * 14)], '#d9851a', { seed: 1010, tear: 0.3 });
      paper.inside(() => {
        const c = paper.context;
        // painted chest: a cream bib with a red folk heart
        c.fillStyle = '#f3dfb6'; c.beginPath(); c.ellipse(c0.x, c0.y + 14 * s, 24 * s, 28 * s, 0, 0, TAU); c.fill();
        c.fillStyle = P.red; c.beginPath(); heart({ x: c0.x, y: c0.y + 14 * s }, 0.95 * s).forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.fill();
        c.strokeStyle = P.green; c.lineWidth = 3 * s;
        for (const side of [-1, 1]) { c.beginPath(); c.moveTo(c0.x + side * 6 * s, c0.y + 34 * s); c.quadraticCurveTo(c0.x + side * 22 * s, c0.y + 40 * s, c0.x + side * 20 * s, c0.y + 24 * s); c.stroke(); }
        c.strokeStyle = 'rgba(40,15,0,0.35)'; c.lineWidth = 2;
        for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(c0.x, c0.y - 46 * s, (12 + i * 5) * s, 0.2, 0.9); c.stroke(); }
        const look = this.lookOf('cuqui', t, t > at(13) - 0.2 ? this.pos.minutero : this.pos.hora);
        const open = blink(t, BLINK.cuqui, 0.07);
        for (const side of [-1, 1]) this.eye(c, c0.x + side * 14 * s, c0.y - 54 * s, 9 * s, 11 * s, look, (1 - open) + sly * 0.5, { iris: '#1f1a12', lash: true, skin: '#9a6538', side, angry: sly * 0.6, heart: t > at(13) + 0.25 && t < end(13) + 0.6 });
        c.fillStyle = 'rgba(255,120,120,0.5)';
        for (const side of [-1, 1]) { c.beginPath(); c.ellipse(c0.x + side * 24 * s, c0.y - 36 * s, 6 * s, 4 * s, 0, 0, TAU); c.fill(); }
      });
    });
  }

  private drawParticles(): void {
    const { paper } = this;
    const c = paper.context;
    this.puffs.draw((p, u) => {
      c.fillStyle = `rgba(245,240,235,${0.75 * (1 - u)})`;
      c.beginPath(); c.arc(p.x, p.y, p.size * (0.6 + u * 1.2), 0, TAU); c.fill();
    });
    this.hearts.draw((p, u) => {
      c.save(); c.globalAlpha = 1 - u * u;
      c.fillStyle = p.seed > 0.5 ? P.red : '#ff5c8a';
      c.beginPath(); heart({ x: p.x + Math.sin(p.age * 5 + p.seed * 9) * 8, y: p.y }, p.size / 16).forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.fill();
      c.restore();
    });
    this.chips.draw((p, u) => {
      c.save(); c.globalAlpha = 1 - u; c.translate(p.x, p.y); c.rotate(p.age * 9 * (p.seed - 0.5));
      c.fillStyle = p.seed > 0.5 ? '#8d5a32' : P.lime; c.beginPath(); c.ellipse(0, 0, p.size, p.size * 0.4, 0, 0, TAU); c.fill(); c.restore();
    });
    this.stars.draw((p, u) => {
      const a = p.age * 4, q = { x: this.pos.minutero.x + Math.cos(a + p.seed * TAU) * 52, y: this.pos.minutero.y - 30 + Math.sin(a + p.seed * TAU) * 18 };
      c.save(); c.globalAlpha = 1 - u * u; c.fillStyle = P.goldHi; c.beginPath();
      for (let i = 0; i < 10; i++) { const r = i % 2 ? p.size * 0.45 : p.size, b = (i / 10) * TAU - Math.PI / 2; c.lineTo(q.x + Math.cos(b) * r, q.y + Math.sin(b) * r); }
      c.closePath(); c.fill(); c.restore();
    });
  }
}

/** Mix two hex colors. */
export function lerpColor(a: string, b: string, u: number): string {
  const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(lerp(v, pb[i], clamp(u)))).join(',')})`;
}

