import {
  Camera, Particles, Stage, blink, clamp, envelope, fillGradient, frameSize, grain, hash, noise1, overshoot, ramp,
  screenSpace, vignette, wash, type Framing, type Stereo, type V,
} from '../../src';
import timings from './timings.json';
import { Baton, C, Triangle, Trombone, Tuba, Violin, type Actor } from './cast';
import { ell } from './face';
import { foleyAndScore } from './sound';

const W = 1080, H = 1920;
export const DURATION = timings.duration;

export interface Line { who: string; text: string; mode?: string; at: number; dur: number }
export const LINES: Line[] = timings.lines as Line[];

/** The triangle's three strikes. */
export const TINS = [31.55, 33.05, 34.55];
export const LIGHTS_OFF = 16.75, LIGHTS_ON = 34.55;
export const STAMP_AT = 21.4;

const TITLE = ['¡LA BATUTA TIENE UN LÍO', 'CON EL PRIMER VIOLÍN!'];
const TAGS: Record<string, string> = {
  tina: 'TINA · EL TRIÁNGULO', tuba: 'DOÑA TUBA', rufo: 'RUFO · TROMBÓN', valeria: 'VALERIA · 1.ER VIOLÍN', batuta: 'LA BATUTA', narrador: 'NARRADOR',
};

type Who = 'tina' | 'valeria' | 'tuba' | 'rufo' | 'batuta';

interface Shot { at: number; key: string; frame: (t: number) => Framing }

export class FosoScene extends Stage {
  private readonly cam = new Camera(W / 2, { width: W, height: H, stiffness: 30, damping: 11, handheld: 3, ease: 3.5 });
  private readonly tina = new Triangle({ x: 790, y: 980 });
  private readonly valeria = new Violin({ x: 300, y: 1060 });
  private readonly tuba = new Tuba({ x: 265, y: 1590 });
  private readonly rufo = new Trombone({ x: 815, y: 1600 });
  private readonly batuta = new Baton({ x: 700, y: 440 });
  private readonly confetti = new Particles({ seed: 77, gravity: 900, drag: 0.9 });
  private readonly shots: Shot[];
  private shotKey = '';
  private shotStart = 0;
  private punch = 0;
  private prevT = -1;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: DURATION, width: W, height: H, fps: 30, preroll: 0.6 });
    this.paper.light = { x: 0.55, y: 0.85 };
    const face = (a: { faceAt(t: number): V }, zoom: number, dy = 0): ((t: number) => Framing) => t => {
      const f = a.faceAt(t);
      return { x: f.x, y: f.y + 170 / zoom + dy, zoom, handheld: 3 };
    };
    const tinaFace = (t: number): V => ({ x: this.tina.at.x, y: this.tina.at.y + 20 + 0 * t });
    this.shots = [
      { at: -1, key: 'hook', frame: t => ({ x: tinaFace(t).x - 20, y: tinaFace(t).y + 90, zoom: 2.05, handheld: 6 }) },
      { at: 2.43, key: 'wide', frame: () => ({ x: 540, y: 1010, zoom: 1.0, handheld: 2 }) },
      { at: 5.85, key: 'tuba', frame: face(this.tuba, 1.95) },
      { at: 7.9, key: 'point', frame: () => ({ x: 500, y: 760, zoom: 1.22, handheld: 2 }) },
      { at: 9.7, key: 'rufo', frame: face(this.rufo, 1.95) },
      { at: 11.3, key: 'tip', frame: t => { const p = this.batuta.tip(t - 0.0); return { x: p.x + 40, y: p.y + 60, zoom: 2.5, handheld: 2 }; } },
      { at: 12.62, key: 'tina2', frame: t => ({ x: tinaFace(t).x - 20, y: tinaFace(t).y + 90, zoom: 2.15, handheld: 7 }) },
      { at: 14.04, key: 'vale', frame: face(this.valeria, 1.75, 40) },
      { at: 16.54, key: 'dark', frame: () => ({ x: 520, y: 900, zoom: 1.08, handheld: 2 }) },
      { at: 19.85, key: 'batface', frame: face(this.batuta, 2.3) },
      { at: 21.3, key: 'vale2', frame: face(this.valeria, 1.85, 30) },
      { at: 23.2, key: 'batface2', frame: face(this.batuta, 2.05) },
      { at: 25.66, key: 'tina3', frame: t => ({ x: tinaFace(t).x - 20, y: tinaFace(t).y + 90, zoom: 2.1, handheld: 3 }) },
      { at: 27.6, key: 'two', frame: () => ({ x: 720, y: 830, zoom: 1.45, handheld: 2 }) },
      { at: 31.45, key: 'tin', frame: t => ({ x: tinaFace(t).x - 10, y: tinaFace(t).y + 120, zoom: 1.75, handheld: 5 }) },
      { at: 34.5, key: 'all', frame: () => ({ x: 540, y: 1000, zoom: 1.0, handheld: 2 }) },
      { at: 36.65, key: 'end', frame: t => ({ x: 540, y: 980, zoom: 0.96 + 0 * t, handheld: 1.5 }) },
    ];
  }

  // ───────────────────────── timeline helpers
  private lineAt(t: number): Line | null {
    for (const l of LINES) if (t >= l.at && t < l.at + l.dur + 0.05) return l;
    return null;
  }
  private lastLine(t: number): Line | null {
    let best: Line | null = null;
    for (const l of LINES) if (l.at <= t) best = l;
    return best;
  }
  private shotAt(t: number): Shot {
    let s = this.shots[0];
    for (const x of this.shots) if (t >= x.at) s = x;
    return s;
  }
  private actor(w: string): (Actor & { faceAt(t: number): V }) | null {
    switch (w) {
      case 'tina': return this.tina;
      case 'valeria': return this.valeria;
      case 'tuba': return this.tuba;
      case 'rufo': return this.rufo;
      case 'batuta': return this.batuta;
      default: return null;
    }
  }
  private crossed(at: number, t: number): boolean { return this.prevT < at && t >= at; }

  protected start(): void {
    const s = this.shotAt(0);
    this.shotKey = s.key;
    this.cam.cut(s.frame(0));
  }

  protected update(t: number, dt: number): void {
    const all: Who[] = ['tina', 'valeria', 'tuba', 'rufo', 'batuta'];
    const line = this.settling ? null : this.lineAt(t);
    const last = this.settling ? null : this.lastLine(t);
    const speaker = line && line.who !== 'narrador' ? line.who : null;
    const focus = speaker ?? (last && last.who !== 'narrador' ? last.who : 'valeria');

    for (const w of all) {
      const a = this.actor(w)!;
      const e = a.expr;
      const seed = all.indexOf(w) * 13 + 3;
      const times: number[] = [];
      for (let k = 0; k < 18; k++) times.push(1.2 + k * 2.3 + hash(seed * 31 + k) * 1.4);
      e.open = blink(t, times, 0.08);
      e.mouth = 0; e.brow = 0; e.surprise = 0; e.smile = 0.35;
      // look at whoever speaks (or the triangle at the end)
      let target: string = speaker && speaker !== w ? speaker : focus !== w ? focus : 'batuta';
      if (t > TINS[0] - 0.1 && w !== 'tina') target = 'tina';
      if (w === 'tina' && t > TINS[0] - 0.1) target = 'batuta';
      const tp = this.actor(target)!.faceAt(t), me = a.faceAt(t);
      const dx = tp.x - me.x, dy = tp.y - me.y, d = Math.hypot(dx, dy) || 1;
      e.look = { x: dx / d, y: (dy / d) * 0.8 };
      if (speaker === w && line) {
        const k = line.mode === 'whisper' ? 0.45 : line.mode === 'shout' ? 1 : 0.75;
        e.mouth = k * (0.25 + 0.75 * Math.abs(noise1(t * 11 + seed, seed)));
        e.look = { x: e.look.x * 0.3, y: 0.15 };
      }
      a.shake = line && speaker === w && line.mode === 'shout' ? 1 - ramp(t, line.at + line.dur * 0.6, line.at + line.dur + 0.1) : 0;
    }

    // per-character acting
    const tn = this.tina.expr, vl = this.valeria.expr, bt = this.batuta.expr, tb = this.tuba.expr, rf = this.rufo.expr;
    if (t < 2.4 || (t > 12.6 && t < 14.0)) { tn.brow = 1; tn.surprise = 0.6; }
    if (t > 5.8 && t < 9.7) tb.brow = -0.6;
    if (t > 9.7 && t < 12.6) { rf.brow = 0.6 + 0.4 * Math.sin(t * 14); }
    if (t > 14 && t < 16.5) vl.brow = -1;
    if (t > 19.8 && t < 21.3) bt.brow = 0.5;
    if (t > 21.3 && t < 31.5) { vl.surprise = ramp(t, 21.3, 21.5) * (1 - ramp(t, 25.5, 26.5)) ; vl.brow = t > 23 ? -0.4 : 0.8; }
    if (t > 21.9 && t < 25.5) { bt.brow = -0.6; }
    if (t > 25.6) { tn.blush = ramp(t, 25.8, 27) * 0.6 + ramp(t, 28.5, 31) * 0.4; tn.brow = 0.4; }
    if (t > 27.6) { bt.blush = ramp(t, 28.2, 30) ; bt.smile = 0.9; }
    if (t > TINS[0] - 0.1) { tn.smile = 1; tn.surprise = 0.2; vl.surprise = 1; tb.surprise = 1; rf.surprise = 1; tb.mouth = 0.5; rf.mouth = 0.4; vl.mouth = 0.35; }
    for (const tin of TINS) if (t > tin - 0.05 && t < tin + 0.45) tn.mouth = Math.max(tn.mouth, 0.7);
    if (t > 36.6) { tn.mouth = 0; bt.mouth = 0; }

    // the baton: where it points and how much it trembles
    const vFace = this.valeria.faceAt(t);
    this.batuta.angleTarget = Math.atan2(vFace.y - 90 - this.batuta.at.y, vFace.x - this.batuta.at.x);
    this.batuta.placeTarget = { x: 700, y: 440 };
    this.batuta.tremble = t > 10.6 && t < 12.7 ? 1 : t > 21.9 && t < 25.6 ? 1.2 : t > 17.5 && t < 21.4 ? 0.3 : 0;
    if (t > 27.6) {
      this.batuta.placeTarget = { x: 605, y: 610 };
      this.batuta.angleTarget = 1.72 - ramp(t, 29.5, 30.8) * 0.12;
      this.batuta.tremble = t < 31.4 ? 0.35 : 0;
    }
    if (t > 34.6) this.batuta.angleTarget = Math.atan2(this.tina.at.y - 60 - this.batuta.at.y, this.tina.at.x - this.batuta.at.x);

    // violin saws while she speaks or plays
    this.valeria.bow = speaker === 'valeria' ? 1 : t > 16.8 && t < 21.3 ? 0.6 : 0.15;
    this.rufo.slide = speaker === 'rufo' ? 0.5 + 0.5 * Math.sin(t * 7) : 0.2 * Math.sin(t * 1.5) + 0.2;

    // triangle strikes
    let beat = 0, ring = 0;
    for (const tin of TINS) {
      beat = Math.max(beat, envelope(t, tin - 0.28, tin - 0.05, tin, tin + 0.25));
      if (t >= tin) ring = Math.max(ring, Math.exp(-(t - tin) * 2.2));
    }
    this.tina.beat = beat;
    this.tina.ring = ring;

    if (!this.settling) {
      for (const l of LINES) {
        if (this.crossed(l.at, t) && l.mode === 'shout') {
          const a = this.actor(l.who);
          a?.kick(-9, 3);
          this.cue('shout', { gain: 1 });
          if (a) this.confetti.emit({ x: a.faceAt(t).x, y: a.faceAt(t).y - 60 }, 26, { angle: -Math.PI / 2, spread: 2.4, speed: [500, 1100], life: [0.8, 1.4], size: [10, 22] });
        }
      }
      for (const s of this.shots) if (this.crossed(s.at, t) && s.at > 0) this.cue('cut', { gain: 0.5 });
      for (const tin of TINS) {
        if (this.crossed(tin, t)) {
          this.tina.kick(-6, 6);
          this.punch = 1;
          this.cue('tin', { gain: 1 });
          this.confetti.emit({ x: this.tina.at.x, y: this.tina.at.y }, 40, { angle: -Math.PI / 2, spread: 3.1, speed: [600, 1400], life: [0.9, 1.6], size: [10, 26] });
          for (const a of [this.valeria, this.tuba, this.rufo, this.batuta]) a.kick(-5, 0);
        }
      }
      if (this.crossed(LIGHTS_OFF, t)) this.cue('lightsOff');
      if (this.crossed(LIGHTS_ON, t)) this.cue('lightsOn');
      if (this.crossed(STAMP_AT, t)) { this.cue('stamp'); this.valeria.kick(-7, -2); }
      if (this.crossed(13.0, t)) { this.cue('pop'); this.confetti.emit({ x: 790, y: 950 }, 30, { angle: -Math.PI / 2, spread: 3, speed: [400, 900], life: [0.8, 1.3], size: [12, 26] }); }
      if (this.crossed(20.55, t)) this.cue('sour');
      if (this.crossed(LINES[13].at, t)) this.cue('end');
    }
    this.punch *= Math.exp(-dt * 5);
    for (const a of [this.tina, this.valeria, this.tuba, this.rufo, this.batuta]) a.step(dt);
    this.confetti.update(dt);
    this.prevT = t;
  }

  protected lateUpdate(t: number, dt: number): void {
    const s = this.shotAt(this.settling ? 0 : t);
    if (s.key !== this.shotKey) {
      this.shotKey = s.key;
      this.shotStart = t;
      this.cam.cut(s.frame(t));
    }
    const f = s.frame(t), since = t - this.shotStart;
    const push = 1 + Math.min(since, 4) * 0.018 + this.punch * 0.08;
    this.cam.frame({ ...f, zoom: f.zoom * push }, dt, t);
    const lens = this.cam.zoom ** -0.55;
    for (const a of [this.tina, this.valeria, this.tuba, this.rufo, this.batuta]) a.lens = lens;
  }

  probe(): Record<string, unknown> {
    const t = this.time;
    return {
      ...super.probe(), shot: this.shotKey, line: this.lineAt(t)?.who ?? '-', zoom: +this.cam.zoom.toFixed(2),
      baton: { x: Math.round(this.batuta.at.x), y: Math.round(this.batuta.at.y), a: +this.batuta.angle(t).toFixed(2) },
      tip: this.batuta.tip(t), dark: +this.dark(t).toFixed(2), cues: this.sound.cues.length,
    };
  }

  private dark(t: number): number { return envelope(t, LIGHTS_OFF, LIGHTS_OFF + 0.25, LIGHTS_ON, LIGHTS_ON + 0.2); }

  // ───────────────────────── drawing
  protected draw(t: number, frame: number): void {
    const { ctx, paper, cam } = this;
    paper.setFrame(frame, 3);
    fillGradient(ctx, [[0, '#f3e9d2'], [1, '#e6d6b4']]);

    // far poster layer: red sun, black diagonals, type
    cam.layer(paper, 0.35, () => {
      const L = (x: number, y: number): V => ({ x: W / 2 + (x - W / 2) * 0.35, y: H / 2 + (y - H / 2) * 0.35 });
      const sun = L(560, 560);
      paper.piece(ell(sun, 330, 330, 60), C.red, { seed: 11, tear: 2.2, shadow: 0 });
      paper.piece(ell(sun, 330, 330, 60).map(p => ({ x: p.x, y: Math.max(p.y, sun.y + 140) })), C.redDark, { seed: 12, tear: 1.2, shadow: 0 });
      // ray lines
      ctx.save();
      for (let k = 0; k < 9; k++) {
        const a = -2.6 + k * 0.17;
        paper.line([{ x: sun.x + Math.cos(a) * 360, y: sun.y + Math.sin(a) * 360 }, { x: sun.x + Math.cos(a) * 900, y: sun.y + Math.sin(a) * 900 }], 'rgba(23,22,27,0.55)', 5);
      }
      ctx.restore();
      const b0 = L(-500, 1250), b1 = L(1700, 620);
      const n = { x: -(b1.y - b0.y), y: b1.x - b0.x }, nl = Math.hypot(n.x, n.y), w = 52;
      const band = [{ x: b0.x + n.x / nl * w, y: b0.y + n.y / nl * w }, { x: b1.x + n.x / nl * w, y: b1.y + n.y / nl * w }, { x: b1.x - n.x / nl * w, y: b1.y - n.y / nl * w }, { x: b0.x - n.x / nl * w, y: b0.y - n.y / nl * w }];
      paper.piece(band, C.ink, { seed: 13, tear: 1.4, shadow: 6 });
      const ang = Math.atan2(b1.y - b0.y, b1.x - b0.x), mid = L(560, 940);
      ctx.save();
      ctx.translate(mid.x, mid.y); ctx.rotate(ang);
      ctx.font = '700 40px Poppins'; ctx.fillStyle = C.cream; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('CONCIERTO  DE  NAVIDAD  ·  CONCIERTO  DE  NAVIDAD', 0, 2);
      ctx.restore();
      // geometric accents
      paper.piece([L(-80, 260), L(120, 260), L(120, 300), L(-80, 300)], C.ink, { seed: 14, tear: 0.6, shadow: 4 });
      paper.piece([L(900, 1000), L(1000, 1000), L(1000, 1100), L(900, 1100)], C.red, { seed: 15, tear: 0.6, shadow: 4 });
      paper.piece(ell(L(980, 180), 50, 50, 24), C.ink, { seed: 16, tear: 0.8, shadow: 4 });
      for (let k = 0; k < 5; k++) paper.line([L(-200, 1500 + k * 22), L(1400, 1500 + k * 22 - 300)], 'rgba(23,22,27,0.25)', 3);
    });

    cam.layer(paper, 1, () => {
      // the pit: a dark wall with a red rim, the stage edge
      paper.piece([{ x: -1500, y: 1300 }, { x: 2600, y: 1300 }, { x: 2600, y: 3200 }, { x: -1500, y: 3200 }], C.coal, { seed: 21, tear: 1.5, shadow: 14 });
      paper.piece([{ x: -1500, y: 1288 }, { x: 2600, y: 1288 }, { x: 2600, y: 1312 }, { x: -1500, y: 1312 }], C.red, { seed: 22, tear: 0.8, shadow: 0 });
      ctx.save();
      for (let k = 0; k < 14; k++) paper.line([{ x: -600 + k * 160, y: 1320 }, { x: -700 + k * 160, y: 2400 }], 'rgba(255,255,255,0.04)', 18);
      ctx.restore();
      // the triangle's stand
      const hook = this.tina.hook;
      paper.sheet({ shadow: 8 }, () => {
        paper.tube([{ x: 950, y: hook.y - 10 }, { x: 950, y: 1330 }], 16, 16, C.ink, { seed: 31, tear: 0.4 });
        paper.tube([{ x: 950, y: hook.y - 10 }, { x: hook.x - 10, y: hook.y - 10 }], 14, 14, C.ink, { seed: 32, tear: 0.4 });
        paper.piece([{ x: 890, y: 1330 }, { x: 1010, y: 1330 }, { x: 1000, y: 1346 }, { x: 900, y: 1346 }], C.ink, { seed: 33, tear: 0.4 });
      });
      // floor shadow under Valeria
      paper.layer(0.35, () => paper.blob(ell({ x: this.valeria.at.x + 10, y: 1292 }, 150, 14, 18), '#000', { seed: 34, tear: 0.4, shadow: 0 }));
      this.valeria.draw(paper, t);
      this.tina.draw(paper, t);
      this.tuba.draw(paper, t);
      this.rufo.draw(paper, t);
      this.batuta.draw(paper, t);
      // geometric confetti (red, ink and yellow squares that flip)
      this.confetti.draw((p, u) => {
        const s = p.size * (1 - u * 0.3), flip = Math.cos(p.age * 9 + p.seed * 6);
        const col = p.seed < 0.45 ? C.red : p.seed < 0.8 ? C.ink : C.yellow;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.seed * 6 + p.age * 3);
        ctx.globalAlpha = 1 - ramp(u, 0.7, 1);
        ctx.fillStyle = col;
        if (p.seed > 0.9) { ctx.beginPath(); ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2); ctx.fill(); } else ctx.fillRect(-s / 2 * flip, -s / 2, s * flip, s * 0.8);
        ctx.restore();
      });
    });

    // foreground: music stands, low and dark
    if (cam.zoom < 1.3) cam.layer(paper, 1.18, () => {
      for (const [x, s] of [[110, 1], [990, -1]] as const) {
        paper.sheet({ shadow: 10 }, () => {
          paper.piece([{ x: x - 130 * s, y: 1760 }, { x: x + 110 * s, y: 1700 }, { x: x + 130 * s, y: 1840 }, { x: x - 110 * s, y: 1900 }], C.ink, { seed: 41 + (s > 0 ? 0 : 1), tear: 0.8 });
          paper.tube([{ x, y: 1850 }, { x, y: 2300 }], 14, 14, C.ink, { seed: 43, tear: 0.4 });
        });
      }
    });

    this.drawDarkness(t);
    vignette(ctx, [20, 12, 10], 0.32);
    this.drawOverlays(t);
    grain(ctx, frame, 0.07);
    // flash on each triangle strike
    for (const tin of TINS) { const f = envelope(t, tin - 0.01, tin + 0.02, tin + 0.05, tin + 0.22); if (f > 0) wash(ctx, '#fff6d8', 0.45 * f, 'screen'); }
  }

  private drawDarkness(t: number): void {
    const d = this.dark(t) * (this.shotKey.startsWith('batface') ? 0.45 : 1);
    if (d <= 0.001) return;
    const { ctx, cam } = this;
    const toTina = ramp(t, 25.5, 26.1), both = ramp(t, 27.5, 28.2);
    const vf = this.valeria.faceAt(t), tf = { x: this.tina.at.x, y: this.tina.at.y + 20 };
    let spot = { x: vf.x + (tf.x - vf.x) * toTina, y: vf.y + 60 + (tf.y - 20 - vf.y - 60) * toTina };
    spot = { x: spot.x + (680 - spot.x) * both, y: spot.y + (780 - spot.y) * both };
    const s = cam.toScreen(spot, 1), r = (300 + both * 160) * cam.zoom;
    screenSpace(ctx);
    const { width, height } = frameSize(ctx);
    ctx.save();
    const g = ctx.createRadialGradient(s.x, s.y, r * 0.78, s.x, s.y, r * 1.12);
    g.addColorStop(0, 'rgba(14,10,22,0)');
    g.addColorStop(1, `rgba(14,10,22,${0.8 * d})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    // the beam from above
    ctx.globalCompositeOperation = 'screen';
    const top = { x: s.x + (540 - s.x) * 0.6, y: -40 };
    const bg = ctx.createLinearGradient(0, 0, 0, s.y);
    bg.addColorStop(0, `rgba(255,236,190,${0.22 * d})`);
    bg.addColorStop(1, `rgba(255,236,190,${0.06 * d})`);
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.moveTo(top.x - 40, top.y); ctx.lineTo(top.x + 40, top.y); ctx.lineTo(s.x + r * 0.85, s.y); ctx.lineTo(s.x - r * 0.85, s.y); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // ───────────────────────── screen graphics: progress, title, subtitles, pops
  private drawOverlays(t: number): void {
    const { ctx, paper } = this;
    screenSpace(ctx);
    // progress bar
    ctx.fillStyle = C.ink; ctx.fillRect(0, 0, W, 16);
    ctx.fillStyle = C.red; ctx.fillRect(0, 0, W * clamp(t / DURATION), 16);
    ctx.fillStyle = C.yellow; ctx.fillRect(W * clamp(t / DURATION) - 10, 0, 10, 16);

    // title ribbon: a slanted ink band with a red block
    const slide = overshoot(clamp(t / 0.35), 1.2), x0 = -W * (1 - slide);
    const band = [{ x: x0 + 20, y: 60 }, { x: x0 + W - 20, y: 40 }, { x: x0 + W - 34, y: 236 }, { x: x0 + 34, y: 256 }];
    paper.piece(band, C.ink, { seed: 801, tear: 1.2, shadow: 14 });
    paper.piece([{ x: x0 + 40, y: 74 }, { x: x0 + 118, y: 70 }, { x: x0 + 122, y: 150 }, { x: x0 + 44, y: 154 }], C.red, { seed: 802, tear: 0.8, shadow: 0 });
    ctx.save();
    ctx.translate(x0 + 590, 150); ctx.rotate(-0.019);
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = C.cream;
    ctx.font = '700 62px Poppins';
    ctx.fillText(TITLE[0], 0, -10);
    ctx.fillStyle = C.yellow;
    ctx.fillText(TITLE[1], 0, 66);
    ctx.restore();

    this.drawPops(t);
    this.drawSubtitle(t);
    if (t > LINES[13].at - 0.2) this.drawEndCard(t);
  }

  private drawSubtitle(t: number): void {
    const { ctx, paper } = this;
    const line = this.lineAt(t);
    if (!line) return;
    const words = line.text.toUpperCase().split(/\s+/).filter(Boolean);
    // chunks of ≤3 words / ≤17 letters
    const chunks: number[][] = [];
    let cur: number[] = [], chars = 0;
    words.forEach((w, i) => {
      if (cur.length && (cur.length >= 3 || chars + w.length > 17)) { chunks.push(cur); cur = []; chars = 0; }
      cur.push(i); chars += w.length + 1;
    });
    if (cur.length) chunks.push(cur);
    const weight = words.map(w => w.replace(/[^\p{L}\p{N}]/gu, '').length + 2.5);
    const total = weight.reduce((a, b) => a + b, 0);
    const starts: number[] = [];
    let acc = 0;
    for (const w of weight) { starts.push(line.at + (acc / total) * line.dur); acc += w; }
    let active = 0;
    for (let i = 0; i < words.length; i++) if (t >= starts[i]) active = i;
    const ci = chunks.findIndex(c => c.includes(active));
    const chunk = chunks[ci];
    const chunkStart = starts[chunk[0]];
    const pop = overshoot(clamp((t - chunkStart) / 0.16), 2.2);

    let size = 92;
    ctx.font = `700 ${size}px Poppins`;
    const gapW = () => size * 0.28;
    let widths = chunk.map(i => ctx.measureText(words[i]).width);
    let total2 = widths.reduce((a, b) => a + b, 0) + gapW() * (chunk.length - 1);
    if (total2 > 940) { size = Math.floor(size * 940 / total2); ctx.font = `700 ${size}px Poppins`; widths = chunk.map(i => ctx.measureText(words[i]).width); total2 = widths.reduce((a, b) => a + b, 0) + gapW() * (chunk.length - 1); }
    const wideShot = ['wide', 'dark', 'all', 'end', 'point'].includes(this.shotKey);
    const cy = wideShot ? 1790 : 1530;
    const tilt = (ci % 2 ? 1 : -1) * 0.018;
    ctx.save();
    ctx.translate(W / 2, cy); ctx.rotate(tilt); ctx.scale(pop, pop);
    // paper strip
    const pw = total2 / 2 + 46, ph = size * 0.88;
    paper.piece([{ x: -pw, y: -ph }, { x: pw, y: -ph - 6 }, { x: pw + 6, y: ph }, { x: -pw - 4, y: ph + 4 }], C.paper, { seed: 900 + ci, tear: 1.6, shadow: 16 });
    let x = -total2 / 2;
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    chunk.forEach((i, k) => {
      const on = i === active;
      if (on) {
        ctx.fillStyle = line.who === 'batuta' && t > 27 ? C.red : C.red;
        ctx.save(); ctx.translate(x + widths[k] / 2, 4); ctx.rotate(-0.03);
        ctx.fillRect(-widths[k] / 2 - 12, -size * 0.74, widths[k] + 24, size * 1.24);
        ctx.restore();
      }
      ctx.fillStyle = on ? C.paper : C.ink;
      ctx.fillText(words[i], x, size * 0.06);
      x += widths[k] + gapW();
    });
    ctx.restore();

    // who speaks: a tab above the strip
    const tag = TAGS[line.who];
    if (tag && line.who !== 'narrador') {
      ctx.save();
      ctx.font = '700 34px Poppins';
      const tw = ctx.measureText(tag).width;
      ctx.translate(W / 2 - total2 / 2 - 20, cy - ph - 30); ctx.rotate(-0.03);
      ctx.fillStyle = C.ink; ctx.fillRect(-14, -26, tw + 28, 52);
      ctx.fillStyle = C.yellow; ctx.textBaseline = 'middle'; ctx.fillText(tag, 0, 2);
      ctx.restore();
    }
  }

  private drawPops(t: number): void {
    const { ctx, cam, paper } = this;
    // "¡TIN!" ×3
    TINS.forEach((tin, k) => {
      const u = t - tin;
      if (u < 0 || u > 1.3) return;
      const s = overshoot(clamp(u / 0.18), 2.4) * (1 + u * 0.08), a = 1 - ramp(u, 0.95, 1.3);
      const p = [{ x: 300, y: 560 }, { x: 760, y: 470 }, { x: 540, y: 1160 }][k];
      ctx.save(); ctx.globalAlpha = a;
      ctx.translate(p.x, p.y); ctx.rotate([-0.2, 0.16, -0.06][k]); ctx.scale(s, s);
      ctx.font = '700 170px Poppins'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = C.ink; ctx.fillText('¡TIN!', 10, 12);
      ctx.fillStyle = k === 1 ? C.yellow : C.red; ctx.fillText('¡TIN!', 0, 0);
      ctx.restore();
    });
    // stamp on Valeria: DESAFINA
    const su = t - STAMP_AT;
    if (su >= 0 && su < 1.9) {
      const v = cam.toScreen({ x: this.valeria.at.x + 20, y: this.valeria.at.y - 10 }, 1);
      const s = 1 + 1.6 * (1 - clamp(su / 0.12)) ** 2, a = 1 - ramp(su, 1.6, 1.9);
      ctx.save(); ctx.globalAlpha = a;
      ctx.translate(clamp(v.x, 330, 750), clamp(v.y, 700, 1250)); ctx.rotate(-0.22); ctx.scale(s, s);
      ctx.lineWidth = 12; ctx.strokeStyle = C.red; ctx.strokeRect(-270, -80, 540, 160);
      ctx.lineWidth = 4; ctx.strokeRect(-252, -64, 504, 128);
      ctx.font = '700 98px Poppins'; ctx.fillStyle = C.red; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('DESAFINA', 0, 6);
      ctx.restore();
    }
    // "¡ESO ES AMOR!" burst of red discs behind
    const au = t - 13.0;
    if (au >= 0 && au < 1.1) {
      const s = overshoot(clamp(au / 0.2), 2), a = 1 - ramp(au, 0.8, 1.1);
      ctx.save(); ctx.globalAlpha = a;
      ctx.translate(250, 440); ctx.rotate(-0.12); ctx.scale(s * 0.75, s * 0.75);
      paper.piece(ell({ x: 0, y: 0 }, 250, 250, 40), C.red, { seed: 950, tear: 2, shadow: 12 });
      ctx.font = '700 96px Poppins'; ctx.fillStyle = C.paper; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('¡AMOR!', 0, 6);
      ctx.restore();
    }
  }

  private drawEndCard(t: number): void {
    const { ctx, paper } = this;
    const u = t - (LINES[13].at - 0.2), s = overshoot(clamp(u / 0.3), 1.8);
    ctx.save();
    ctx.translate(540, 1330); ctx.rotate(-0.04); ctx.scale(s, s);
    paper.piece([{ x: -470, y: -150 }, { x: 470, y: -170 }, { x: 480, y: 150 }, { x: -480, y: 160 }], C.red, { seed: 970, tear: 1.6, shadow: 18 });
    ctx.font = '700 86px Poppins'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = C.paper; ctx.fillText('¿LO HABÍAS', 0, -52);
    ctx.fillStyle = C.yellow; ctx.fillText('VISTO VENIR?', 0, 58);
    ctx.restore();
  }

  soundtrack(sampleRate: number): Stereo | null {
    return foleyAndScore(this, sampleRate);
  }
}
