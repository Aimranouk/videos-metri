import {
  Camera, Fire, type Framing, Particles, Stage, type Stereo, type V, circlePoly, clamp, darkness, drawRidge,
  easeInOut, fillGradient, grain, hash, lerp, noise1, ramp, screenSpace, vignette,
} from '../../src';
import { type Line, chunks, drawBubble, drawProgress, drawRibbon, drawSubtitles } from './hud';
import { Plant, drawFlower } from './plants';
import { score } from './sound';
import T from './timings.json';

const W = 1080, H = 1920, SILL = 1180;
const L = T.lines as Line[];
const start = (i: number) => L[i].at, end = (i: number) => L[i].at + L[i].dur;

/** Story marks, all derived from the voice timings. */
export const MARKS = {
  open: start(7) - 0.05,
  matchIn: start(8) + 0.7,
  ignite: start(9) + 0.3,
  tag: start(10) + L[10].dur * 0.42,
  drop: end(11) - 0.1,
};

const TITLE = 'LA NUEVA DE LA VENTANA';

interface Drop { x: number; y: number; vx: number; vy: number; bounced: boolean; seed: number }
interface Loose { x: number; y: number; vx: number; vy: number; a: number; va: number; bounces: number }

const fr = (x: number, zoom: number, o: Partial<Framing> = {}): Framing => ({ x, y: SILL - 330 / zoom, zoom, handheld: 3, ...o });

/** Shot list: start time and framing (by seconds since the cut). */
const SHOTS: { at: number; frame: (s: number) => Framing; ease?: boolean }[] = [
  { at: 0, frame: s => fr(880, 2.05 + s * 0.07, { handheld: 2 }) },
  { at: start(1) - 0.08, frame: s => fr(540, 1.72 + s * 0.03) },
  { at: start(2) - 0.05, frame: () => fr(418, 2.35, { roll: -0.035, handheld: 10 }) },
  { at: start(3) - 0.08, frame: s => fr(255, 2.0 + s * 0.03) },
  { at: start(4) - 0.05, frame: () => fr(560, 1.22, { roll: 0.045, handheld: 15 }) },
  { at: start(5) - 0.05, frame: s => fr(420, 2.15 + s * 0.04, { handheld: 4 }) },
  { at: start(6) - 0.1, frame: s => { const e = easeInOut(clamp(s / 2.6)); return fr(lerp(640, 892, e), lerp(1.18, 2.0, e), { handheld: 2 }); } },
  { at: start(7) - 0.05, frame: s => fr(900, 2.4 + s * 0.03, { handheld: 2 }) },
  { at: start(8) - 0.05, frame: s => fr(860, 1.62 + s * 0.02) },
  { at: start(9) - 0.05, frame: () => fr(790, 1.45, { roll: 0.04, handheld: 12 }) },
  { at: start(10) - 0.08, frame: s => fr(345, 1.92 + s * 0.03) },
  { at: start(11) - 0.05, frame: s => fr(410, 2.55 + s * 0.05, { handheld: 3 }) },
  { at: start(12) - 0.1, frame: s => fr(540, 1.0 + s * 0.01, { handheld: 2 }) },
];

/** "La nueva de la ventana": four potted plants gossip about the new one, who turns out to be a candle. */
export class RepisaScene extends Stage {
  private readonly cam = new Camera(540, { width: W, height: H, stiffness: 9, damping: 6, handheld: 3, ease: 2.6 });
  private readonly aloe = new Plant('aloe', 175, SILL, 100);
  private readonly rita = new Plant('rita', 415, SILL, 200);
  private readonly pincho = new Plant('pincho', 655, SILL, 300);
  private readonly vera = new Plant('vera', 905, SILL, 400);
  private readonly cast: Record<string, Plant>;
  private readonly subs = chunks(L);
  private readonly drops: Drop[] = [];
  private readonly spines = new Particles({ seed: 5, gravity: 1700, drag: 0.6, floor: () => SILL - 4 });
  private fire: Fire | null = null;
  private flower: Loose | null = null;
  private tagA = 0;
  private tagV = 0;
  private dropCredit = 0;
  private prevT = -1;
  private shot = -1;
  private lastDrip = -1;
  private tile: CanvasPattern | null = null;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: T.duration, width: W, height: H, preroll: 0.5 });
    this.paper.light = { x: 0.45, y: 0.9 };
    this.cast = { aloe: this.aloe, rita: this.rita, pincho: this.pincho, vera: this.vera };
  }

  private crossed(e: number, t: number): boolean { return this.prevT < e && t >= e; }

  private lineAt(t: number): number {
    for (let i = L.length - 1; i >= 0; i--) if (t >= L[i].at && t <= L[i].at + L[i].dur + 0.05) return i;
    return -1;
  }

  protected start(): void { this.cam.cut(SHOTS[0].frame(0)); this.shot = 0; }

  protected update(t: number, dt: number): void {
    const plants = Object.values(this.cast);
    for (const p of plants) p.rest();
    if (this.settling) { for (const p of plants) p.update(dt, 0); return; }
    const li = this.lineAt(t), line = li >= 0 ? L[li] : null;
    const { aloe, rita, pincho, vera } = this;
    const toward = (p: Plant, x: number, y = 0.15): V => ({ x: clamp((x - p.x) / 230, -1, 1), y });

    // who everyone looks at
    let focus: Plant | null = null;
    if (line && line.who !== 'narrador') focus = this.cast[line.who];
    if (li === 0 || li === 6) focus = vera;
    for (const p of plants) {
      p.intent.look = focus && focus !== p ? toward(p, focus.x) : { x: 0, y: 0.12 };
      if (li === 12) p.intent.look = { x: 0, y: 0.15 };
    }
    // the new one sleeps until she speaks
    vera.intent.open = t < MARKS.open ? 0 : 1;
    vera.intent.look = t < MARKS.open ? { x: 0, y: 0 } : toward(vera, 400, 0.1);

    if (line && line.who !== 'narrador') {
      const p = this.cast[line.who], loud = line.mode === 'shout' ? 1 : line.mode === 'whisper' ? 0.45 : 0.75;
      p.intent.mouth = loud * (0.35 + 0.65 * Math.abs(noise1(t * 13, p.seed)));
    }
    // performance, line by line
    if (li === 1) { pincho.intent.lean = -34; pincho.intent.look = toward(pincho, rita.x); pincho.intent.brow = 0.6; rita.intent.lean = 20; rita.intent.pupil = 1.2; }
    if (li === 2) { rita.intent.shake = 7; rita.intent.brow = -1; rita.intent.pupil = 0.7; rita.intent.look = toward(rita, pincho.x); }
    if (li === 3) { aloe.intent.brow = 0.8; aloe.intent.lean = 10; aloe.intent.look = toward(aloe, rita.x); rita.intent.lean = -12; }
    if (li === 4) { pincho.intent.shake = 10; pincho.intent.arms = 1; pincho.intent.brow = -1; pincho.intent.pupil = 0.6; aloe.intent.arms = 1; for (const p of [aloe, rita]) p.intent.pupil = 0.7; }
    if (li === 5) { rita.intent.brow = 0.9; rita.intent.look = { x: 0, y: -0.2 }; rita.intent.shake = 2; }
    if (li === 6) { for (const p of [aloe, rita, pincho]) { p.intent.lean = 16; p.intent.brow = -0.5; } }
    if (li >= 7 && li <= 8) { for (const p of [aloe, rita, pincho]) { p.intent.pupil = 0.75; p.intent.brow = -0.8; } }
    if (li === 9) { pincho.intent.shake = 9; pincho.intent.arms = 1; pincho.intent.brow = -1; pincho.intent.look = toward(pincho, vera.x); for (const p of [aloe, rita, pincho]) p.intent.pupil = 0.55; }
    if (li >= 10 && li <= 11) {
      aloe.intent.look = toward(aloe, rita.x); aloe.intent.lean = 14; aloe.intent.brow = 0.4;
      rita.intent.look = t > MARKS.tag ? { x: 0, y: -0.9 } : toward(rita, aloe.x);
      if (t > MARKS.tag) rita.intent.brow = -0.7;
    }
    if (t > MARKS.drop) { rita.intent.pupil = 0.5; rita.intent.brow = -1; rita.intent.open = 1.1; rita.intent.mouth = t < MARKS.drop + 1.4 ? 0.6 : 0; rita.intent.shake = t < MARKS.drop + 0.8 ? 4 : 0; }
    if (t > MARKS.ignite && li !== 9) { vera.intent.brow = -0.3; }

    // one-shot moments
    if (this.crossed(start(2), t)) { rita.kick(4); this.cue('boing', { pan: -0.2 }); }
    if (this.crossed(start(4), t)) {
      pincho.kick(4.5); aloe.kick(2.5); rita.kick(3);
      const c = pincho.at(0, -220);
      this.spines.emit(c, 26, { angle: -Math.PI / 2, spread: 2.6, speed: [300, 700], life: [1.2, 2.2], size: [10, 16] });
      this.cue('boom');
    }
    if (this.crossed(MARKS.open, t)) { for (const p of [aloe, rita, pincho]) p.kick(2); this.cue('gasp'); }
    if (this.crossed(MARKS.ignite, t)) {
      const top = vera.top;
      this.fire = new Fire({ x: top.x, y: top.y - 22 }, { seed: 77, width: 22, height: 64, sparks: 3 });
      for (const p of [aloe, rita, pincho]) p.kick(3.5);
      this.cue('ignite', { pan: 0.6 });
    }
    if (this.crossed(MARKS.matchIn, t)) this.cue('strike', { pan: 0.5 });
    if (this.crossed(MARKS.tag, t)) { this.tagV = 9; this.cue('tag', { pan: -0.2 }); }
    if (this.crossed(MARKS.drop, t)) {
      const f = this.flowerAt();
      this.flower = { x: f.x, y: f.y, vx: -70, vy: -520, a: 0, va: 7, bounces: 0 };
      rita.kick(-2.5);
      this.cue('pop', { pan: -0.2 });
    }

    // the watering at the start: drops bounce off the wax
    if (t > 0.25 && t < 3.0) {
      this.dropCredit += dt * 13;
      while (this.dropCredit >= 1) {
        this.dropCredit -= 1;
        const s = this.drops.length + Math.floor(t * 100);
        this.drops.push({ x: vera.x - 18 + hash(s) * 36, y: 540, vx: 0, vy: 950, bounced: false, seed: s });
      }
    }
    for (const d of this.drops) {
      d.vy += 2000 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
      const dx = d.x - vera.x, topY = vera.base - 178 * vera.squash + (dx / 60) ** 2 * 40;
      if (!d.bounced && Math.abs(dx) < 62 && d.y >= topY) {
        d.bounced = true; d.y = topY; d.vy = -Math.abs(d.vy) * 0.3; d.vx = (dx >= 0 ? 1 : -1) * (140 + hash(d.seed + 1) * 140);
        if (t - this.lastDrip > 0.07) { this.cue('drip', { pitch: 0.8 + hash(d.seed) * 0.5, pan: 0.6 }); this.lastDrip = t; }
      }
    }
    for (let i = this.drops.length - 1; i >= 0; i--) if (this.drops[i].y > SILL + 40) this.drops.splice(i, 1);

    this.spines.update(dt);
    this.fire?.update(dt, t, 1, noise1(t * 0.7, 3) * 0.25);
    if (this.fire) this.level('fire', this.fire.heat);

    // the price tag swings on the flower
    this.tagV += (-60 * this.tagA - 3.2 * this.tagV) * dt; this.tagA += this.tagV * dt;
    if (this.flower) {
      const f = this.flower, floor = SILL - 6;
      f.vy += 2200 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a += f.va * dt;
      if (f.y >= floor && f.vy > 0) {
        f.y = floor;
        if (f.bounces < 4 && f.vy > 140) { f.vy = -f.vy * 0.42; f.vx *= 0.6; f.va *= 0.5; f.bounces++; this.cue('toc', { gain: Math.min(1, f.vy / -500 + 0.3), pan: -0.3 }); this.tagV += 6; }
        else { f.vy = 0; f.vx *= 0.85; f.va *= 0.8; }
      }
    }

    for (const p of plants) p.update(dt, t);
    this.prevT = t;
  }

  private flowerAt(): V {
    const top = this.rita.top;
    return { x: top.x, y: top.y - 14 };
  }

  protected lateUpdate(t: number, dt: number): void {
    if (this.settling) return;
    let k = 0;
    for (let i = 0; i < SHOTS.length; i++) if (t >= SHOTS[i].at) k = i;
    const since = t - SHOTS[k].at;
    if (k !== this.shot) {
      this.shot = k;
      this.cam.cut(SHOTS[k].frame(0));
      if (k > 0) this.cue('cut', { gain: k === 4 || k === 9 ? 1 : 0.6 });
    }
    this.cam.frame(SHOTS[k].frame(since), dt, t);
  }

  probe(): Record<string, unknown> {
    return {
      ...super.probe(), shot: this.shot, zoom: +this.cam.zoom.toFixed(2), line: this.lineAt(this.time),
      fire: this.fire ? +this.fire.heat.toFixed(2) : null, flower: this.flower ? [Math.round(this.flower.x), Math.round(this.flower.y)] : null,
      drops: this.drops.length, vera: [Math.round(this.vera.top.x), Math.round(this.vera.top.y)],
    };
  }

  soundtrack(sampleRate: number): Stereo | null {
    return score(this.sound, this.videoLength, sampleRate, L, MARKS);
  }

  // ---------- drawing ----------

  private tilePattern(ctx: CanvasRenderingContext2D): CanvasPattern {
    if (this.tile) return this.tile;
    const s = 192, c = document.createElement('canvas');
    c.width = s; c.height = s;
    const g = c.getContext('2d')!;
    g.fillStyle = '#f1e9d8'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#1f4fa8';
    // corner quarter-circles make a ring where four tiles meet
    for (const [x, y] of [[0, 0], [s, 0], [0, s], [s, s]]) { g.beginPath(); g.arc(x, y, 46, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#f1e9d8';
    for (const [x, y] of [[0, 0], [s, 0], [0, s], [s, s]]) { g.beginPath(); g.arc(x, y, 30, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#e0a83a';
    for (const [x, y] of [[0, 0], [s, 0], [0, s], [s, s]]) { g.beginPath(); g.arc(x, y, 14, 0, Math.PI * 2); g.fill(); }
    // central four-petal flower
    g.fillStyle = '#1f4fa8';
    for (let k = 0; k < 4; k++) {
      g.save(); g.translate(s / 2, s / 2); g.rotate((k * Math.PI) / 2 + Math.PI / 4);
      g.beginPath(); g.ellipse(0, -34, 17, 34, 0, 0, Math.PI * 2); g.fill(); g.restore();
    }
    g.fillStyle = '#3f74cf';
    for (let k = 0; k < 4; k++) {
      g.save(); g.translate(s / 2, s / 2); g.rotate((k * Math.PI) / 2);
      g.beginPath(); g.ellipse(0, -44, 8, 20, 0, 0, Math.PI * 2); g.fill(); g.restore();
    }
    g.fillStyle = '#e0a83a'; g.beginPath(); g.arc(s / 2, s / 2, 14, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(80,60,40,0.35)'; g.lineWidth = 4; g.strokeRect(0, 0, s, s);
    const pat = ctx.createPattern(c, 'repeat')!;
    pat.setTransform(new DOMMatrix().scale(0.5));
    return (this.tile = pat);
  }

  private tiles(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, shade: number): void {
    ctx.save();
    ctx.fillStyle = this.tilePattern(ctx);
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    if (shade > 0) { ctx.fillStyle = `rgba(20,16,40,${shade})`; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); }
    ctx.restore();
  }

  private night(t: number): number { return ramp(t, 15.5, 22.5); }

  private sky(t: number): void {
    const n = this.night(t), mix = (a: string, b: string) => lerpColor(a, b, n);
    fillGradient(this.ctx, [[0, mix('#3d2f73', '#0d1233')], [0.45, mix('#a2558f', '#2a2560')], [0.62, mix('#f09a6c', '#4a3a78')], [1, mix('#ffd29a', '#6a4f86')]]);
  }

  protected draw(t: number): void {
    const { ctx, paper, cam } = this;
    const n = this.night(t);
    this.sky(t);
    // moon and stars, far away
    cam.layer(paper, 0.06, () => {
      const c = ctx;
      for (let k = 0; k < 70; k++) {
        const x = -300 + hash(k * 7.1) * 1700, y = -200 + hash(k * 3.3) * 1000;
        const a = (0.25 + 0.75 * n) * (0.5 + 0.5 * Math.sin(t * 2 + k)) * (0.3 + hash(k) * 0.7);
        c.fillStyle = `rgba(255,248,225,${a.toFixed(3)})`;
        c.beginPath(); c.arc(x, y, 1.5 + hash(k * 9) * 2.5, 0, Math.PI * 2); c.fill();
      }
      c.fillStyle = `rgba(255,240,200,${0.18 + 0.12 * n})`;
      c.beginPath(); c.arc(800, 420, 150, 0, Math.PI * 2); c.fill();
      paper.piece(circlePoly({ x: 800, y: 420 }, 82, 30), '#fbf0cf', { seed: 11, tear: 1.2, shadow: 0, rim: { color: '#ffffff', width: 4 } });
      c.fillStyle = 'rgba(200,180,140,0.45)';
      for (const [x, y, r] of [[780, 400, 14], [826, 446, 10], [812, 384, 6]]) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
    });
    paper.edgeColor = 'rgba(255,240,220,0.25)';
    cam.layer(paper, 0.2, v => {
      drawRidge(paper, { seed: 3, base: 830, amp: 90, freq: 0.004, color: lerpColor('#9a6fa8', '#3e3a74', n), tear: 2, shadow: 6 }, v.from, v.to, 2400);
    });
    cam.layer(paper, 0.36, v => {
      drawRidge(paper, { seed: 8, base: 930, amp: 60, freq: 0.006, color: lerpColor('#6e4f8f', '#2a2a5a', n), tear: 2, shadow: 8 }, v.from, v.to, 2400);
      // a white hillside village with windows lighting up
      for (let k = 0; k < 9; k++) {
        const x = 120 + k * 105 + hash(k) * 40, y = 930 + Math.sin(k * 1.7) * 20;
        paper.piece([{ x, y }, { x: x + 54, y }, { x: x + 54, y: y - 34 }, { x: x + 27, y: y - 52 }, { x, y: y - 34 }], lerpColor('#f3e6dc', '#8d88b8', n * 0.8), { seed: 30 + k, tear: 0.8, shadow: 3 });
        if (hash(k + 50) < 0.3 + n * 0.6) { ctx.fillStyle = `rgba(255,210,110,${0.4 + 0.6 * n})`; ctx.fillRect(x + 20, y - 26, 13, 13); }
      }
    });
    paper.edgeColor = 'rgba(255,250,240,0.6)';
    // the wall with the window
    cam.layer(paper, 0.92, () => this.drawWall(t));
    // the sill and everyone on it
    cam.layer(paper, 1, v => {
      this.drawSill();
      this.drawCast(t);
      if (this.fire) { this.fire.glow(paper, 300); this.fire.draw(paper); }
      this.drawMatch(t);
      this.drawFx();
      const lit = ramp(t, MARKS.ignite, MARKS.ignite + 0.9);
      if (lit > 0 && this.fire) {
        const at = { x: this.vera.top.x, y: this.vera.top.y - 40 };
        darkness(paper, v, { rgb: '12,10,40', alpha: 0.45 * lit, lights: [{ at, radius: 1100, strength: 0.92, core: 0.12 }] });
        paper.layer(0.35 * lit * (0.9 + 0.1 * Math.sin(t * 23)), () => {
          const g = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, 520);
          g.addColorStop(0, 'rgba(255,190,90,0.8)'); g.addColorStop(1, 'rgba(255,150,60,0)');
          paper.context.fillStyle = g; paper.context.fillRect(at.x - 520, at.y - 520, 1040, 1040);
        }, 'screen');
      }
      this.drawBubbles(t);
    });
    // a red flash on the big shout
    const flash = Math.max(0, 1 - Math.abs(t - start(4) - 0.06) / 0.18) * 0.25 + Math.max(0, 1 - Math.abs(t - MARKS.ignite) / 0.25) * 0.35;
    screenSpace(ctx);
    if (flash > 0) { ctx.fillStyle = t > 20 ? `rgba(255,200,120,${flash})` : `rgba(255,60,60,${flash})`; ctx.fillRect(0, 0, W, H); }
    vignette(ctx, [20, 10, 30], 0.42, 0.55);
    grain(ctx, Math.floor(t * 30), 0.035);
    drawProgress(ctx, t / T.duration, W);
    drawRibbon(paper, ctx, TITLE, t, W);
    drawSubtitles(ctx, this.subs, t, W, 1540);
  }

  private drawWall(t: number): void {
    const { paper, ctx } = this;
    const x0 = 70, x1 = 1010, y0 = 140, y1 = 1150;
    this.tiles(ctx, -900, -800, x0, 1250, 0.08);
    this.tiles(ctx, x1, -800, 2000, 1250, 0.08);
    this.tiles(ctx, x0, -800, x1, y0, 0.08);
    // window frame: painted wood with a cross
    const frame = '#f4efe6', fo = { seed: 0, tear: 1.2, shadow: 12, rim: { color: 'rgba(255,255,255,0.8)', width: 3 }, shade: { color: 'rgba(40,30,60,0.22)', width: 10 } };
    paper.piece([{ x: x0 - 30, y: y0 - 30 }, { x: x1 + 30, y: y0 - 30 }, { x: x1 + 30, y: y0 + 8 }, { x: x0 - 30, y: y0 + 8 }], frame, { ...fo, seed: 51 });
    paper.piece([{ x: x0 - 30, y: y0 }, { x: x0 + 8, y: y0 }, { x: x0 + 8, y: y1 }, { x: x0 - 30, y: y1 }], frame, { ...fo, seed: 52 });
    paper.piece([{ x: x1 - 8, y: y0 }, { x: x1 + 30, y: y0 }, { x: x1 + 30, y: y1 }, { x: x1 - 8, y: y1 }], frame, { ...fo, seed: 53 });
    paper.piece([{ x: 528, y: y0 }, { x: 552, y: y0 }, { x: 552, y: y1 }, { x: 528, y: y1 }], frame, { ...fo, seed: 54, shadow: 8 });
    paper.piece([{ x: x0, y: 548 }, { x: x1, y: 548 }, { x: x1, y: 570 }, { x: x0, y: 570 }], frame, { ...fo, seed: 55, shadow: 8 });
    // curtain rod and tied-back curtains
    paper.piece([{ x: -40, y: 92 }, { x: 1120, y: 92 }, { x: 1120, y: 106 }, { x: -40, y: 106 }], '#8a5a34', { seed: 56, tear: 0.6, shadow: 8 });
    for (const side of [-1, 1]) {
      const cx = side < 0 ? 60 : 1020, sway = Math.sin(t * 0.9 + side) * 7;
      const pts: V[] = [
        { x: cx - 90 * -side * 0, y: 100 }, { x: cx + side * -110, y: 100 }, { x: cx + side * -60, y: 640 }, { x: cx + side * -70 + sway, y: 1150 },
        { x: cx + side * 70 + sway, y: 1150 }, { x: cx + side * 40, y: 650 }, { x: cx + side * 80, y: 100 },
      ];
      paper.sheet({ shadow: 16, rim: { color: 'rgba(255,230,180,0.6)', width: 4 }, shade: { color: 'rgba(90,40,10,0.3)', width: 26 }, texture: 0.6 }, () => {
        paper.blob(pts, '#e2a33b', { seed: 60 + side, tear: 1.5 });
        paper.inside(() => {
          const c = paper.context;
          c.strokeStyle = 'rgba(140,80,20,0.4)'; c.lineWidth = 5;
          for (let k = -2; k <= 2; k++) {
            c.beginPath(); c.moveTo(cx + k * 26 - side * 15, 110); c.quadraticCurveTo(cx + k * 8 - side * 10, 640, cx + k * 22 + sway - side * 0, 1140); c.stroke();
          }
          c.fillStyle = 'rgba(255,245,220,0.55)';
          for (let k = 0; k < 18; k++) { const y = 150 + k * 55, x = cx + (hash(k + side * 9) - 0.5) * 90 * (Math.abs(y - 640) / 500 + 0.4); c.beginPath(); c.arc(x, y, 6, 0, Math.PI * 2); c.fill(); }
        });
      });
      // tie-back
      paper.piece([{ x: cx - side * 70, y: 625 }, { x: cx + side * 60, y: 630 }, { x: cx + side * 60, y: 660 }, { x: cx - side * 70, y: 655 }], '#b5452f', { seed: 66 + side, tear: 0.8, shadow: 6 });
    }
  }

  private drawSill(): void {
    const { paper, ctx } = this;
    this.tiles(ctx, -900, SILL + 60, 2000, 3200, 0.42);
    paper.piece([{ x: -900, y: SILL - 16 }, { x: 2000, y: SILL - 16 }, { x: 2000, y: SILL + 6 }, { x: -900, y: SILL + 6 }], '#f6f1e8', { seed: 71, tear: 0.8, shadow: 0 });
    paper.piece([{ x: -900, y: SILL + 4 }, { x: 2000, y: SILL + 4 }, { x: 2000, y: SILL + 70 }, { x: -900, y: SILL + 70 }], '#ded3c2', { seed: 72, tear: 1, shadow: 22, shade: { color: 'rgba(60,40,60,0.2)', width: 18 } });
    ctx.strokeStyle = 'rgba(150,130,120,0.35)'; ctx.lineWidth = 2.5;
    for (let k = 0; k < 14; k++) {
      const x = -500 + k * 170 + hash(k) * 60;
      ctx.beginPath(); ctx.moveTo(x, SILL + 10); ctx.bezierCurveTo(x + 40, SILL + 30, x + 10, SILL + 50, x + 70, SILL + 66); ctx.stroke();
    }
  }

  private drawCast(t: number): void {
    const { paper } = this;
    const melt = ramp(t, MARKS.ignite + 0.5, MARKS.ignite + 9);
    for (const p of [this.aloe, this.rita, this.pincho, this.vera]) {
      p.drawSoil(paper);
      p.drawBody(paper, { melt });
      if (p.kind === 'rita') this.drawRitaTop(t);
      if (p.kind === 'vera') {
        // the wick
        const a = p.at(0, -178), b = p.at(2, -200);
        paper.line([a, { x: (a.x + b.x) / 2 + 3, y: (a.y + b.y) / 2 }, b], this.fire ? '#2a1a12' : '#3a2a20', 5);
      }
      p.drawFace(paper, t, { glasses: p.kind === 'aloe', lashes: p.kind === 'rita' || p.kind === 'vera', closedStyle: p.kind === 'vera' });
      p.drawPot(paper);
    }
  }

  private drawRitaTop(t: number): void {
    const { paper, ctx } = this;
    const at = this.flowerAt();
    if (!this.flower) {
      drawFlower(paper, at, t * 0.0 + noise1(t * 0.8, 9) * 0.05, 1, 500);
      this.drawTag(at, t);
    } else {
      // the plastic peg where the flower was
      ctx.fillStyle = '#b9b2a6'; ctx.strokeStyle = '#1e1a1c'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(at.x - 6, at.y - 18, 12, 30, 4); ctx.fill(); ctx.stroke();
    }
  }

  private drawTag(at: V, t: number): void {
    if (t < MARKS.tag) return;
    const { ctx } = this;
    const len = 150 * clamp((t - MARKS.tag) / 0.2), a = this.tagA * 0.25 + 1.15;
    const end = { x: at.x + Math.sin(a) * len, y: at.y + Math.cos(a) * len };
    ctx.strokeStyle = '#f4f0e6'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(at.x, at.y); ctx.lineTo(end.x, end.y); ctx.stroke();
    if (len < 10) return;
    ctx.save();
    ctx.translate(end.x, end.y); ctx.rotate(-(a - 1.15) * 0.6);
    ctx.fillStyle = 'rgba(30,10,20,0.3)'; ctx.fillRect(-44, 6, 96, 54);
    ctx.fillStyle = '#fffdf6'; ctx.strokeStyle = '#1e1a1c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(12, 0); ctx.lineTo(48, 14); ctx.lineTo(48, 56); ctx.lineTo(-48, 56); ctx.lineTo(-48, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c4162e'; ctx.font = '30px "Archivo Black"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('0,99 €', 0, 37);
    ctx.restore();
  }

  private drawMatch(t: number): void {
    const { ctx, paper } = this, M = MARKS;
    if (t < M.matchIn || t > M.ignite + 1.6) return;
    const wick = this.vera.at(2, -204);
    const down = easeInOut(clamp((t - M.matchIn) / (M.ignite - M.matchIn - 0.1))), up = easeInOut(clamp((t - M.ignite - 0.35) / 1.1));
    const y = lerp(lerp(wick.y - 700, wick.y - 10, down), wick.y - 800, up), x = wick.x + 40 + 30 * (1 - down);
    const ang = -0.5;
    const tip = { x, y }, tail = { x: x + Math.sin(-ang) * 260, y: y - Math.cos(ang) * 260 };
    paper.line([tip, tail], '#e7c48b', 14);
    paper.piece(circlePoly({ x: tip.x - 2, y: tip.y + 4 }, 13, 12, 10), '#b3261e', { seed: 81, tear: 0.6, shadow: 6 });
    // its flame
    const fl = 1 + 0.15 * Math.sin(t * 31) + 0.1 * noise1(t * 9, 4);
    const g = ctx.createRadialGradient(tip.x, tip.y + 6, 0, tip.x, tip.y + 6, 120);
    g.addColorStop(0, 'rgba(255,200,100,0.5)'); g.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = g; ctx.fillRect(tip.x - 120, tip.y - 114, 240, 240);
    ctx.fillStyle = '#ffb340';
    ctx.beginPath(); ctx.ellipse(tip.x - 4, tip.y + 10 - 26 * fl, 13, 30 * fl, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff1b8';
    ctx.beginPath(); ctx.ellipse(tip.x - 3, tip.y + 10 - 16 * fl, 6, 15 * fl, -0.2, 0, Math.PI * 2); ctx.fill();
  }

  private drawFx(): void {
    const { ctx, paper } = this;
    for (const d of this.drops) {
      ctx.fillStyle = 'rgba(190,225,255,0.95)'; ctx.strokeStyle = 'rgba(40,90,160,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(d.x, d.y, 7, d.bounced ? 8 : 13, Math.atan2(d.vx, d.vy) * -1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    this.spines.draw((p, u) => {
      const a = p.seed * 6.28 + (p.landed ? 0 : u * 20);
      ctx.strokeStyle = `rgba(250,240,200,${1 - u * 0.5})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(p.x - Math.cos(a) * p.size / 2, p.y - Math.sin(a) * p.size / 2); ctx.lineTo(p.x + Math.cos(a) * p.size / 2, p.y + Math.sin(a) * p.size / 2); ctx.stroke();
    });
    if (this.flower) {
      const f = this.flower;
      drawFlower(paper, { x: f.x, y: f.y }, f.a, 1, 500);
      // the tag lies next to it
      ctx.save(); ctx.translate(f.x + 50, SILL - 8); ctx.rotate(0.1);
      ctx.fillStyle = '#fffdf6'; ctx.strokeStyle = '#1e1a1c'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(-44, -26, 88, 30, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c4162e'; ctx.font = '24px "Archivo Black"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('0,99 €', 0, -10);
      ctx.restore();
    }
  }

  private drawBubbles(t: number): void {
    const { ctx, cam } = this, z = cam.zoom;
    const { rita, aloe, pincho } = this;
    drawBubble(ctx, '¡PLÁSTICO!', { x: rita.x + 30, y: rita.top.y - 150 }, t, start(2) + 0.05, L[2].dur + 0.3, '#ffe14a', 1, z);
    drawBubble(ctx, '¿ESPÍA?', { x: aloe.x + 90, y: aloe.top.y - 30 }, t, start(3) + 1.6, 1.4, '#ffffff', -1, z);
    drawBubble(ctx, '¡¡FALSAS!!', { x: pincho.x - 110, y: pincho.top.y - 90 }, t, start(4) + 0.05, L[4].dur + 0.2, '#ff6a4a', 1, z);
    drawBubble(ctx, '¡VELA!', { x: this.vera.x + 70, y: this.vera.top.y - 130 }, t, start(8) + 0.25, 1.2, '#fff1b8', -1, z);
    drawBubble(ctx, '¡¿YO?!', { x: rita.x - 100, y: rita.top.y - 110 }, t, MARKS.drop + 0.1, 1.5, '#ff9fc8', 1, z);
  }
}

function lerpColor(a: string, b: string, u: number): string {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(lerp((pa >> s) & 255, (pb >> s) & 255, clamp(u)));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

