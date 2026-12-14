import {
  Beats, Camera, Edit, Leap, Particles, Stage, type Stereo, type V, clamp, grain, lerp, ramp, screenSpace, smoothstep, vignette, wash,
} from '../../src';
import { Crayon, type CrayonLook } from './Crayon';
import { Sharpener } from './Sharpener';
import { drawProgress, drawRibbon, drawSubs, type Line } from './overlay';
import { DESK_Y, brushPath, drawBoxBack, drawBoxFront, drawBrush, drawDesk, drawFolio, drawPinned, drawShavings, drawWall, drawWindow, pathAt } from './set';
import { soundtrack } from './sound';
import timings from './timings.json';

const W = 1080, H = 1920;
const LINES = timings.lines as Line[];
const at = (i: number) => LINES[i].at;
const SLOT_Y = 1235;

type Shot = 'blas0' | 'yema0' | 'wide0' | 'est' | 'saca' | 'carmin1' | 'yema2' | 'carmin2' | 'blas2' | 'dawn' | 'folio' | 'yema3' | 'blas3' | 'two' | 'end';
type BlasBeat = 'write' | 'freeze' | 'hop1' | 'hop2' | 'hop3' | 'slot';

const look = (seed: number, name: string, wax: [string, string, string], wrapper: string, iris: string, length: number, extra: Partial<CrayonLook> = {}): CrayonLook =>
  ({ seed, name, wax: wax[0], waxDark: wax[1], waxLight: wax[2], wrapper, label: '#fff6e2', iris, length, ...extra });

/**
 * "La cera blanca": three in the morning in Martina's crayon box. The white crayon sneaks out every
 * night and comes back shorter; the box gossips. In the morning a watercolour wash reveals what he
 * has been writing in white wax on a white sheet: a love letter to Yema, the yellow one who started it.
 */
export class CerasScene extends Stage {
  private readonly cam = new Camera(540, { width: W, height: H, stiffness: 7, damping: 5.5, handheld: 4, ease: 2.6 });
  private readonly verde = new Crayon(look(11, 'VERDE', ['#3fb950', '#23803a', '#8fe39a'], '#86d893', '#2a6a30', 460, { face: false }), { x: 230, y: SLOT_Y });
  private readonly yema = new Crayon(look(23, 'AMARILLO', ['#ffd23a', '#d39a00', '#fff08a'], '#ffe680', '#7a4a00', 480), { x: 370, y: SLOT_Y });
  private readonly azul = new Crayon(look(37, 'AZUL', ['#2f7de1', '#1b4fa0', '#7fb6ff'], '#8cb8f0', '#123a7a', 505), { x: 510, y: SLOT_Y });
  private readonly carmin = new Crayon(look(41, 'ROJO', ['#e63946', '#a91f2d', '#ff8a93'], '#f58a92', '#5a1018', 470), { x: 650, y: SLOT_Y });
  private readonly blas = new Crayon(look(59, 'BLANCO', ['#f4f4ee', '#b4bccb', '#ffffff'], '#d3def0', '#2a5a9a', 360, { worn: 1 }), { x: 1310, y: DESK_Y });
  private readonly saca = new Sharpener({ x: 1000, y: DESK_Y + 2 });
  private readonly crew: Crayon[];
  private readonly blasBeats: Beats<BlasBeat>;
  private readonly edit: Edit<Shot>;
  private leap: Leap | null = null;
  private leapAt = 0;
  private readonly hearts = new Particles({ seed: 5, gravity: -90, drag: 1.4 });
  private readonly steam = new Particles({ seed: 6, gravity: -260, drag: 2 });
  private readonly sparks = new Particles({ seed: 7, gravity: 40, drag: 2.5 });
  private lastShot = '';
  private prevT = -1;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: timings.duration, width: W, height: H, preroll: 0.6 });
    this.crew = [this.verde, this.yema, this.azul, this.carmin, this.blas];
    this.blas.free = true; this.blas.front = true;

    const hop = (to: V, apex: number) => () => {
      this.leap = new Leap({ ...this.blas.base }, to, apex, 4300);
      this.leapAt = this.time;
      this.blas.kick(-1.5);
      this.cue('jump', { gain: 0.5 });
    };
    const landed = () => this.leap !== null && this.time - this.leapAt >= this.leap.duration;
    const land = () => { this.blas.kick(2.2); this.cue('land', { gain: 0.8 }); };
    this.blasBeats = new Beats<BlasBeat>('write', {
      write: { after: 0.45, then: 'freeze' },
      freeze: { enter: () => { this.blas.kick(1.5); this.cue('gasp'); }, after: 0.55, then: 'hop1' },
      hop1: { enter: hop({ x: 1150, y: DESK_Y }, 150), exit: land, next: () => landed() && 'hop2' },
      hop2: { enter: hop({ x: 890, y: DESK_Y }, 260), exit: land, next: () => landed() && 'hop3' },
      hop3: { enter: hop({ x: 790, y: SLOT_Y - 30 }, 230), next: () => landed() && 'slot' },
      slot: {
        enter: () => {
          this.leap = null; this.blas.free = false; this.blas.front = false;
          this.blas.base = { x: 790, y: SLOT_Y }; this.blas.kick(2.5); this.cue('plop', { gain: 1 });
        },
      },
    });

    const face = (c: Crayon, dx = 0, dy = 0, zoom = 2.2, extra: Partial<{ roll: number; handheld: number }> = {}) => () => {
      const f = c.free ? c.face() : { x: c.base.x, y: SLOT_Y - 90 - c.look.length * 0.6 };
      return { x: f.x + dx, y: f.y + 150 / zoom + dy, zoom, ...extra };
    };
    const after = (time: number, s: Shot) => () => this.time >= time && s;
    this.edit = new Edit<Shot>('blas0', {
      blas0: { frame: () => ({ x: 1335, y: 1000, zoom: 1.9, handheld: 6 }), next: after(0.95, 'yema0') },
      yema0: { frame: face(this.yema, 40, 0, 2.1, { roll: 0.05, handheld: 12 }), next: after(1.95, 'wide0') },
      wide0: { frame: ({ since }) => ({ x: lerp(880, 760, ramp(since, 0, 1.6)), y: 990, zoom: 0.98 }), next: after(at(1) - 0.05, 'est') },
      est: { frame: ({ since }) => ({ x: 560, y: lerp(820, 880, ramp(since, 0, 2.3)), zoom: lerp(0.8, 0.98, ramp(since, 0, 2.3)), handheld: 3 }), next: after(at(2) - 0.05, 'saca') },
      saca: { frame: ({ since }) => ({ x: 1040, y: 1160, zoom: lerp(2.0, 2.25, ramp(since, 0, 3.3)), handheld: 4 }), next: after(at(3) - 0.05, 'carmin1') },
      carmin1: { frame: ({ since }) => ({ x: 715, y: 905, zoom: lerp(1.5, 1.7, ramp(since, 0, 3)), handheld: 4 }), next: after(at(4) - 0.05, 'yema2') },
      yema2: { frame: face(this.yema, 10, 0, 2.35, { roll: -0.07, handheld: 15 }), next: after(at(5) - 0.05, 'carmin2') },
      carmin2: { frame: ({ since }) => ({ x: 585, y: 890, zoom: lerp(1.85, 2.0, ramp(since, 0, 2.7)), handheld: 4 }), next: after(at(6) - 0.05, 'blas2') },
      blas2: { frame: face(this.blas, 0, 0, 2.45, { handheld: 13, roll: 0.04 }), next: after(19.5, 'dawn') },
      dawn: { frame: ({ since }) => ({ x: 560, y: lerp(720, 760, ramp(since, 0, 1)), zoom: 0.92, handheld: 2 }), next: after(20.55, 'folio') },
      folio: { frame: ({ since }) => ({ x: 1360, y: 1000, zoom: lerp(1.5, 1.62, ramp(since, 0, 3.2)), handheld: 3 }), next: after(at(8) - 0.05, 'yema3') },
      yema3: { frame: face(this.yema, 0, 0, 2.5, { handheld: 5 }), next: after(at(9) - 0.05, 'blas3') },
      blas3: { frame: ({ since }) => ({ x: 790, y: 880, zoom: lerp(2.2, 2.45, ramp(since, 0, 2.8)), handheld: 4 }), next: after(at(10) - 0.05, 'two') },
      two: { frame: ({ since }) => ({ x: 510, y: 905, zoom: lerp(1.5, 1.42, ramp(since, 0, 2)), handheld: 7 }), next: after(at(11) - 0.05, 'end') },
      end: { frame: ({ since }) => ({ x: lerp(640, 820, ramp(since, 0, 3.5)), y: lerp(900, 960, ramp(since, 0, 3.5)), zoom: lerp(1.08, 0.74, ramp(since, 0, 3.5)), handheld: 3 }) },
    });
  }

  protected start(): void {
    this.edit.apply(this.cam, 0, 0);
  }

  /** The line being spoken now (index), or -1. */
  private speaking(t: number): number {
    return LINES.findIndex(l => t >= l.at && t < l.at + l.dur);
  }

  private who(name: string): Crayon | null {
    return ({ yema: this.yema, carmin: this.carmin, blas: this.blas, azul: this.azul } as Record<string, Crayon>)[name] ?? null;
  }

  private headOf(name: string): V {
    if (name === 'saca') return { x: this.saca.at.x, y: this.saca.at.y - 100 };
    const c = this.who(name);
    return c ? c.face() : { x: 700, y: 700 };
  }

  protected update(t: number, dt: number): void {
    for (const c of this.crew) c.rest();
    this.saca.talk = 0; this.saca.brow = 0;
    if (this.settling) { this.prevT = t; for (const c of this.crew) c.update(dt, t); this.saca.update(dt, t); return; }
    this.edit.update(t, dt);
    this.blasBeats.update(t, dt);
    if (this.edit.current !== this.lastShot) { if (this.lastShot) this.cue('whoosh', { gain: 0.35 }); this.lastShot = this.edit.current; }

    const li = this.speaking(t), line = li >= 0 ? LINES[li] : null;
    const crossed = (x: number) => this.prevT < x && t >= x;
    LINES.forEach((l, k) => { if (crossed(l.at) && l.mode === 'shout') this.cue('shout', { gain: 0.6, data: { k } }); if (crossed(l.at) && l.who !== 'narrador') this.cue('pop', { gain: 0.35, data: { k } }); });

    // everyone looks at whoever talks (or at Blas while he runs home)
    const target = line && line.who !== 'narrador' ? this.headOf(line.who) : (t < at(1) ? this.blas.face() : { x: 700, y: 700 });
    for (const c of this.crew) {
      const f = c.face(), dx = target.x - f.x, dy = target.y - f.y, d = Math.hypot(dx, dy) || 1;
      c.intent.look = d < 40 ? { x: 0, y: 0.2 } : { x: dx / d, y: dy / d * 0.6 };
    }
    const sl = { x: (this.saca.at.x - 600) < 0 ? 1 : -1, y: -0.3 };
    this.saca.look = { x: (target.x - this.saca.at.x) / 300, y: -0.4 };
    if (!line) this.saca.look = sl;

    if (line) {
      const c = this.who(line.who);
      if (c) { c.intent.talk = 1; c.intent.rise = 95; if (line.mode === 'shout') c.intent.shout = 1; }
      if (line.who === 'saca') this.saca.talk = 1;
    }
    let scribble = 0;
    const y = this.yema.intent, cr = this.carmin.intent, b = this.blas.intent, az = this.azul.intent;

    // 0 · the hook: Yema catches Blas out of the box
    if (t < at(1)) {
      y.point = 1; y.lean = 0.12; y.brow = -1; y.surprise = 0.3;
      for (const c of [this.azul, this.carmin]) { c.intent.surprise = 1; c.intent.rise = 70; }
      if (this.blasBeats.current === 'write') {
        b.lean = 0.32 + Math.sin(t * 22) * 0.08; b.look = { x: 1, y: -0.4 }; b.smile = 0.9;
        scribble = 1;
      } else if (this.blasBeats.current !== 'slot') { b.surprise = 1; b.sweat = 1; b.lean = -0.1; }
    }
    if (this.blas.free && this.leap) {
      const u = this.time - this.leapAt, p = this.leap.at(u), v = this.leap.velocityAt(u);
      this.blas.base = p;
      b.lean = clamp(v.x / 3000, -0.35, 0.35);
      if (this.blasBeats.current === 'hop3' && this.leap.progress(u) > 0.55) this.blas.front = false;
    }
    // 1 · narrator: Blas back in his slot, whistling innocently
    if (t >= at(1) && t < at(2)) {
      b.smile = 0.9; b.look = { x: -0.6, y: -1 }; b.brow = 0.6; b.lean = Math.sin(t * 3) * 0.05;
      y.brow = -0.8; y.lean = 0.08; cr.brow = -0.6; az.brow = -0.4;
    }
    // 2 · Don Saca: three sharpenings this week
    if (t >= at(2) && t < at(3)) { this.saca.brow = -0.8; b.sweat = 0.7; b.smile = 0.3; }
    // 3 · Carmín whispers what she saw
    if (t >= at(3) && t < at(4)) { cr.lean = -0.18; cr.point = 0.5; cr.brow = 0.3; b.sweat = 1; b.look = { x: 0, y: 1 }; b.brow = 0.8; y.lean = 0.1; az.lean = 0.08; }
    // 4 · Yema loses it
    if (t >= at(4) && t < at(5)) { y.brow = -1; y.shake = 1; y.point = 1; y.lean = 0.12; }
    // 5 · Carmín: "I'm with Azul"
    if (t >= at(5) && t < at(6)) { cr.lean = -0.26; cr.smile = 1; cr.brow = 0.4; az.blush = 1; az.smile = 1; az.lean = 0.12; az.look = { x: 1, y: 0.2 }; }
    // 6 · Blas snaps
    if (t >= at(6) && t < 19.5) { b.brow = -1; b.blush = 0.6; b.rise = 115; b.shake = 0.8; }
    // dawn: they sleep, then the brush wakes them
    if (t >= 19.5 && t < 20.7) for (const c of this.crew) { c.intent.eyes = 0.05; c.intent.rise = 20; }
    if (t >= 20.7 && t < at(8)) for (const c of this.crew) { c.intent.look = { x: 1, y: -0.2 }; c.intent.surprise = 0.6; c.intent.rise = 60; }
    // 8 · "¿Pone… Yema?"
    if (t >= at(8) && t < at(9)) { y.surprise = 1; y.look = { x: 1, y: -0.3 }; y.blush = 0.4; }
    // 9 · Blas confesses
    if (t >= at(9)) { b.blush = 1; b.smile = 1; b.lean = -0.1; b.brow = 0.6; y.blush = 0.8; y.smile = 0.9; }
    if (t >= at(9) && t < at(10)) { b.look = { x: -1, y: 0.1 }; }
    // 10 · Yema turns orange
    if (t >= at(10) - 0.1) { y.tint = 1; y.blush = 1; y.brow = 0.7; y.eyes = 0.75; }
    if (t >= at(10) && t < at(11)) { cr.point = 1; cr.lean = -0.15; y.lean = 0.05; }
    // 11 · the end: the two lean toward each other
    if (t >= at(11)) { y.lean = 0.14; y.look = { x: 1, y: 0 }; b.lean = -0.14; b.look = { x: -1, y: 0 }; az.smile = 1; cr.smile = 1; cr.lean = -0.1; az.lean = 0.1; cr.blush = 0.5; az.blush = 0.5; }

    // particles
    const every = (rate: number) => Math.floor(t * rate) !== Math.floor(this.prevT * rate);
    if (t >= at(9) + 0.6 && every(5)) this.hearts.emit({ x: this.blas.face().x - 30, y: this.blas.face().y - 60 }, 1, { angle: -Math.PI / 2 - 0.5, spread: 0.8, speed: [60, 140], life: [1.6, 2.4], size: [18, 30] });
    if (t >= at(10) - 0.1 && every(7)) { const tp = this.yema.tip(); this.steam.emit(tp, 1, { angle: -Math.PI / 2, spread: 0.9, speed: [80, 160], life: [0.7, 1.1], size: [18, 34] }); }
    if (crossed(at(10) - 0.05)) this.cue('blush', { gain: 0.9 });
    const washU = this.wash(t);
    if (washU > 0 && washU < 1 && every(14)) this.sparks.emit(this.brushTip(t), 2, { angle: Math.PI / 2, spread: 2.4, speed: [40, 160], life: [0.4, 0.8], size: [6, 12] });
    this.level('brush', washU > 0 && washU < 1 ? 1 : 0);
    this.level('scribble', scribble);
    this.level('grind', line?.who === 'saca' ? 1 : 0);
    if (crossed(21.6) || crossed(22.35) || crossed(23.05)) this.cue('sparkle', { gain: 0.6 });
    if (crossed(20.5)) this.cue('dawn', { gain: 0.6 });

    for (const c of this.crew) c.update(dt, t);
    this.saca.update(dt, t);
    this.hearts.update(dt); this.steam.update(dt); this.sparks.update(dt);
    this.prevT = t;
  }

  private wash(t: number): number {
    return smoothstep(20.75, 23.25, t);
  }

  private brushTip(t: number): V {
    const path = brushPath();
    const p = pathAt(path, this.wash(t)).at;
    const inU = ramp(t, 20.3, 20.75), outU = ramp(t, 23.3, 23.85);
    const off = { x: 520, y: -900 };
    return { x: p.x + off.x * (1 - inU + outU), y: p.y + off.y * (1 - inU + outU) + Math.sin(t * 18) * 6 };
  }

  protected lateUpdate(t: number, dt: number): void {
    if (this.settling) return;
    this.edit.apply(this.cam, t, dt);
  }

  probe() {
    return {
      ...super.probe(), shot: this.edit.current, blas: this.blasBeats.current,
      blasAt: { x: Math.round(this.blas.base.x), y: Math.round(this.blas.base.y) }, zoom: +this.cam.zoom.toFixed(2),
      shots: this.edit.history.map(h => `${h.beat}@${h.at.toFixed(2)}`).join(' '),
    };
  }

  protected draw(t: number, frame: number): void {
    const { ctx, paper, cam } = this;
    const day = ramp(t, 19.65, 20.6), sunrise = ramp(t, 19.5, 20.8);
    paper.light = day > 0.5 ? { x: -0.6, y: 0.75 } : { x: 0.55, y: 0.8 };
    paper.shadowColor = day > 0.5 ? 'rgba(80, 40, 20, 0.35)' : 'rgba(5, 5, 30, 0.5)';
    ctx.fillStyle = '#1a1d40'; ctx.fillRect(0, 0, W, H);
    cam.layer(paper, 0.9, v => {
      drawWall(paper, v, day);
      drawWindow(paper, t, day, sunrise);
      drawPinned(paper, day);
    });
    cam.layer(paper, 1, v => {
      const lens = Math.pow(cam.zoom, -0.55);
      drawDesk(paper, v, day);
      drawFolio(paper, t, day, this.wash(t), 1);
      drawBoxBack(paper);
      for (const c of this.crew) if (!c.front) c.draw(paper, { lens });
      drawBoxFront(paper);
      drawShavings(paper, t, t >= at(2) + 0.8 && t < at(3) ? 1 : 0);
      this.saca.draw(paper);
      for (const c of this.crew) if (c.front) c.draw(paper, { lens });
      if (t > 20.2 && t < 24) drawBrush(paper, this.brushTip(t), ramp(t, 20.5, 20.9));
      this.drawParticles();
    });
    // night: a blue multiply with the moonlight left in
    if (day < 1) {
      wash(ctx, '#5866b8', 0.42 * (1 - day), 'multiply');
      ctx.save(); screenSpace(ctx);
      const m = cam.toScreen({ x: 600, y: 400 }, 0.9);
      const gl = ctx.createRadialGradient(m.x, m.y, 50, m.x, m.y, 1300);
      gl.addColorStop(0, `rgba(170, 190, 255, ${0.28 * (1 - day)})`); gl.addColorStop(1, 'rgba(170,190,255,0)');
      ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    if (day > 0) {
      ctx.save(); screenSpace(ctx);
      const gl = ctx.createLinearGradient(W, 0, 0, H);
      gl.addColorStop(0, `rgba(255, 210, 140, ${0.25 * day})`); gl.addColorStop(1, 'rgba(255,210,140,0)');
      ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    // dawn flash
    const flash = Math.max(0, 1 - Math.abs(t - 20.1) / 0.5);
    if (flash > 0) wash(ctx, '#fff4d8', flash * 0.35);
    vignette(ctx, [20, 10, 40], 0.45, 0.5);
    grain(ctx, frame, 0.05);
    drawProgress(ctx, t / timings.duration);
    drawRibbon(ctx, t, '¿A QUIÉN ESCRIBE LA CERA BLANCA?');
    drawSubs(ctx, LINES, t, 1420);
  }

  private drawParticles(): void {
    const g = this.paper.context;
    this.hearts.draw((p, u) => {
      const s = p.size * (1 - u * 0.3), a = 1 - smoothstep(0.6, 1, u);
      g.save(); g.translate(p.x + Math.sin(p.age * 4 + p.seed * 9) * 12, p.y); g.globalAlpha = a;
      g.fillStyle = p.seed > 0.5 ? '#ff4d6d' : '#ff8fab';
      g.beginPath(); g.moveTo(0, s * 0.6); g.bezierCurveTo(-s, -s * 0.1, -s * 0.5, -s * 0.9, 0, -s * 0.35); g.bezierCurveTo(s * 0.5, -s * 0.9, s, -s * 0.1, 0, s * 0.6); g.fill();
      g.restore();
    });
    this.steam.draw((p, u) => {
      g.save(); g.globalAlpha = 0.6 * (1 - u); g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(p.x, p.y, p.size * (0.6 + u), 0, Math.PI * 2); g.fill(); g.restore();
    });
    this.sparks.draw((p, u) => {
      g.save(); g.globalAlpha = 1 - u; g.fillStyle = p.seed > 0.5 ? '#9fd0ff' : '#ffffff';
      g.translate(p.x, p.y); g.rotate(p.age * 6);
      const s = p.size * (1 - u * 0.5);
      g.beginPath(); for (let k = 0; k < 8; k++) { const r = k % 2 ? s * 0.35 : s; const a = (k / 8) * Math.PI * 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill();
      g.restore();
    });
  }

  soundtrack(sampleRate: number): Stereo {
    return soundtrack(this, sampleRate, LINES);
  }
}
