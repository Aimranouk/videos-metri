import {
  Camera, Leap, Stage, type Stereo, type V, clamp, easeInOut, grade, grain, hash, lerp, noise1, overshoot, ramp,
  screenSpace, vignette, wash,
} from '../../src';
import timings from './timings.json';
import { FACE, type Face, POSE, type Pose, drawBruno, drawEgg, drawHand, drawMostaza, drawNati, drawPepino, drawTray, drawTupper, drawVeg, rrect } from './cast';
import { type Line, ransom, stamp, subtitles, tag } from './hud';
import { nevera } from './sound';

const W = 1080, H = 1920;
export const LINES = timings.lines as Line[];
const at = (i: number) => LINES[i].at, end = (i: number) => LINES[i].at + LINES[i].dur;

/** The story's clock, all derived from the voice timings. */
export const T = {
  duration: timings.duration,
  night0: at(2) + 1.5, night1: at(3) - 0.02,
  doorOpen: end(6) + 0.08,
  hand1: at(7) + 0.15,
  pick0: at(7) + 0.75, pickGap: 0.27,
  hand2: at(9) + 0.1,
  grab: at(9) + 0.95,
  lid: at(10) + 0.05,
  doorClose: end(10) + 0.12,
};
const HAND1_OUT = T.pick0 + 4 * T.pickGap + 0.25;

// Set (world coordinates; the wide shot frames 1080×1920 around y = 900).
const SHELF1 = 650, SHELF2 = 1030, FLOOR = 1400, GAP_X = 850;
const MOSTAZA = { x: 235, y: SHELF1 }, NATI = { x: 525, y: SHELF1 }, BRUNO = { x: 830, y: SHELF1 };
const CUP = (i: number): V => ({ x: 340 + i * 90, y: SHELF2 - 12 });
const TUPPER = { x: 165, y: SHELF2 }, POSIT = { x: 520, y: 335 };
const PEPINO = { x: 548, y: FLOOR - 42 }, PEPINO_ANG = -0.05, PEPINO_K = 0.9;
const HIDE = { x: 775, y: FLOOR }, LAND = { x: 930, y: FLOOR };
const LETTUCE = { x: 250, y: FLOOR }, CARROT = { x: 120, y: FLOOR };

const FACES: Record<string, V> = {
  mostaza: { x: 235, y: 520 }, nati: { x: 525, y: 550 }, bruno: { x: 830, y: 414 }, duena: { x: 980, y: 1750 },
};

type Shot = 'nati' | 'wide' | 'mostaza' | 'night' | 'nati2' | 'pepino' | 'bruno' | 'nati3' | 'tono' | 'posit' | 'open' | 'drawer' | 'drawer2' | 'mostaza2' | 'end';
const SHOTS: [number, Shot][] = [
  [0, 'nati'], [at(1) - 0.02, 'wide'], [at(2) - 0.02, 'mostaza'], [T.night0, 'night'], [at(3) - 0.02, 'nati2'],
  [at(3) + 1.25, 'pepino'], [at(4) - 0.02, 'bruno'], [at(5) - 0.02, 'nati3'], [at(6) - 0.02, 'tono'],
  [at(6) + 1.15, 'posit'], [T.doorOpen, 'open'], [at(8) - 0.02, 'drawer'], [at(9) - 0.02, 'drawer2'],
  [at(10) - 0.02, 'mostaza2'], [T.doorClose, 'end'],
];
const shotAt = (t: number): [Shot, number] => {
  let s: [number, Shot] = SHOTS[0];
  for (const x of SHOTS) if (t >= x[0]) s = x;
  return [s[1], s[0]];
};

const NAMES: Record<string, [string, string]> = {
  nati: ['NATI · YOGUR', '#ff9cc2'], mostaza: ['DOÑA MOSTAZA', '#ffd23f'], bruno: ['BRUNO · LECHE', '#9ccbff'],
  tono: ['TOÑO · HUEVO Nº6', '#f4dfbe'], duena: ['LA DUEÑA', '#ff9a6b'], narrador: ['LA VOZ', '#d9d0ff'],
};

const lineAt = (t: number): Line | null => LINES.find(l => t >= l.at - 0.05 && t < l.at + l.dur + 0.18) ?? null;
const speaking = (who: string, t: number): Line | null => LINES.find(l => l.who === who && t >= l.at && t < l.at + l.dur) ?? null;

/** Mouth flaps while a character's line plays. */
function mouth(who: string, t: number): number {
  const l = speaking(who, t);
  if (!l) return 0;
  const k = l.mode === 'shout' ? 1.15 : l.mode === 'whisper' ? 0.55 : 0.9;
  return clamp((0.2 + 0.8 * Math.abs(Math.sin(t * 15.5 + hash(l.at) * 6))) * (0.65 + 0.35 * noise1(t * 6, 3)) * k);
}

/** A kick of squash at the start of each line (stateless spring look-alike). */
function bounce(who: string, t: number): number {
  let s = 1;
  for (const l of LINES) if (l.who === who && t >= l.at) {
    const u = t - l.at, a = l.mode === 'shout' ? 0.16 : 0.07;
    s += -a * Math.exp(-u * 7) * Math.cos(u * 22);
  }
  const l = speaking(who, t);
  if (l) s += 0.025 * Math.sin(t * 15.5);
  return s;
}

const look = (from: V, to: V): V => { const dx = to.x - from.x, dy = to.y - from.y, d = Math.hypot(dx, dy) || 1; return { x: dx / d, y: (dy / d) * 0.6 }; };

export class NeveraScene extends Stage {
  private readonly cam = new Camera(540, { width: W, height: H, handheld: 3 });
  private readonly leap = new Leap(CUP(5), LAND, 60, 2600);
  private shot: Shot = 'nati';

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: T.duration, width: W, height: H, preroll: 0.2 });
    this.paper.light = { x: 0.35, y: 0.9 };
    this.paper.shadowColor = 'rgba(30, 50, 90, 0.32)';
  }

  protected start(): void { this.frameCam(0, this.dt); }
  protected update(): void {}
  protected lateUpdate(t: number, dt: number): void { this.frameCam(t, dt); }

  private frameCam(t: number, dt: number): void {
    const [shot, from] = shotAt(t), since = t - from;
    this.shot = shot;
    const f = this.framing(shot, since);
    this.cam.cut(f);
    this.cam.update(f.x, dt, t, f.y);
  }

  /** Each shot's framing as a function of time: stateless, so cuts and pushes land exactly. */
  private framing(shot: Shot, since: number): { x: number; y: number; zoom: number; handheld?: number } {
    const on = (p: V, zoom: number, sy = 820, hh = 3) => ({ x: p.x, y: p.y + (H / 2 - sy) / zoom, zoom, handheld: hh });
    const crash = (z0: number, z1: number) => z0 + (z1 - z0) * (1 - Math.exp(-since * 9));
    switch (shot) {
      case 'nati': return on(FACES.nati, crash(1.7, 2.35), 830, 6);
      case 'wide': return on({ x: 540, y: 900 }, 1 + since * 0.012, 960, 2);
      case 'mostaza': return on(FACES.mostaza, 2.15 + since * 0.05, 820, 2);
      case 'night': return on({ x: 600, y: 1150 }, 1.45, 900, 4);
      case 'nati2': return on({ x: FACES.nati.x + 40, y: FACES.nati.y }, 2.5 + since * 0.08, 820, 2);
      case 'pepino': return on({ x: PEPINO.x + 90, y: PEPINO.y - 20 }, 2.9 + since * 0.1, 860, 2);
      case 'bruno': return on(FACES.bruno, 2.0 + since * 0.035, 800, 1.5);
      case 'nati3': return on(FACES.nati, crash(1.9, 2.6), 760, 9);
      case 'tono': return on({ x: CUP(5).x - 10, y: CUP(5).y - 60 }, crash(2.6, 3.3), 820, 5);
      case 'posit': {
        const u = easeInOut(clamp(since / 0.28)), a = { x: CUP(5).x - 10, y: CUP(5).y - 60 };
        return on({ x: lerp(a.x, POSIT.x, u), y: lerp(a.y, POSIT.y, u) }, lerp(3.3, 2.7, u) + since * 0.08, 800, 3);
      }
      case 'open': return on({ x: 600, y: 1130 }, 1.18 - since * 0.01, 900, 4);
      case 'drawer': return on({ x: HIDE.x - 50, y: HIDE.y - 60 }, 2.5 + since * 0.06, 860, 2);
      case 'drawer2': return on({ x: 620, y: 1230 }, 1.45, 900, 3);
      case 'mostaza2': return on(FACES.mostaza, crash(1.8, 2.3), 860, 10);
      case 'end': return on({ x: 690, y: 1330 }, 1.9 + since * 0.03, 980, 2);
    }
  }

  // ---------------------------------------------------------------- story state

  private nightAt(t: number): boolean { return (t >= T.night0 && t < T.night1) || t >= T.doorClose + 0.35; }
  private flashback(t: number): boolean { return t >= T.night0 && t < T.night1; }

  /** Toño along his escape: cup → leap through the gap → roll to the pepino. */
  private tono(t: number): { b: V; roll: number; squash: number; out: boolean } {
    const fb = this.flashback(t);
    const t0 = fb ? T.night0 + 0.25 : T.doorOpen + 0.1, rollDur = fb ? 0.8 : 0.55;
    if (!fb && t >= T.night1 && t < T.doorOpen + 0.1) return { b: CUP(5), roll: 0, squash: 1, out: false };
    if (t < t0) return { b: CUP(5), roll: 0, squash: 1, out: false };
    const u = t - t0, D = this.leap.duration, A = 4 * Math.PI - (LAND.x - HIDE.x) / 40;
    if (u < D) return { b: this.leap.at(u), roll: -A * (u / D), squash: 1 + 0.12 * Math.sin((u / D) * Math.PI), out: true };
    const v = u - D, p = 1 - (1 - clamp(v / rollDur)) ** 2;
    const x = lerp(LAND.x, HIDE.x, p);
    return { b: { x, y: FLOOR }, roll: -A - (LAND.x - x) / 40, squash: 1 - 0.22 * Math.exp(-v * 10) * Math.cos(v * 26), out: true };
  }

  /** Where the five other eggs are; picked ones fly into the hand. */
  private egg(i: number, t: number): { b: V; gone: boolean; s: number } {
    const k = 4 - i, tp = T.pick0 + k * T.pickGap;
    if (this.flashback(t) || t < tp) return { b: CUP(i), gone: false, s: 1 };
    if (t >= T.doorClose) return { b: CUP(i), gone: true, s: 0 };
    const u = clamp((t - tp) / 0.2), h = this.handPos(tp + 0.2);
    if (u >= 1) return { b: h.p, gone: true, s: 0 };
    const p = { x: lerp(CUP(i).x, h.p.x, u), y: lerp(CUP(i).y, h.p.y + 40, u) - Math.sin(u * Math.PI) * 60 };
    return { b: p, gone: false, s: 1 - u * 0.3 };
  }

  /** The owner's hand: palm position, finger angle, grip. */
  private handPos(t: number): { p: V; ang: number; grip: number; on: boolean } {
    const off = { x: 1250, y: 1950 }, ang = -2.25;
    if (t >= T.hand1 && t < HAND1_OUT + 0.5) {
      const target = (k: number) => ({ x: CUP(4 - k).x + 70, y: CUP(4 - k).y - 120 });
      let p: V;
      if (t < T.pick0) p = { x: lerp(off.x, target(0).x, easeInOut(clamp((t - T.hand1) / (T.pick0 - T.hand1)))), y: lerp(off.y, target(0).y, easeInOut(clamp((t - T.hand1) / (T.pick0 - T.hand1)))) };
      else if (t < HAND1_OUT) {
        const kf = clamp((t - T.pick0) / T.pickGap, 0, 4), k0 = Math.floor(kf), k1 = Math.min(4, k0 + 1), u = easeInOut(kf - k0);
        p = { x: lerp(target(k0).x, target(k1).x, u), y: lerp(target(k0).y, target(k1).y, u) - Math.sin(u * Math.PI) * 25 };
      } else {
        const u = easeInOut(clamp((t - HAND1_OUT) / 0.5));
        p = { x: lerp(target(4).x, off.x, u), y: lerp(target(4).y, off.y, u) };
      }
      const kf = (t - T.pick0) / T.pickGap, grip = t > T.pick0 - 0.1 && t < HAND1_OUT ? 0.15 + 0.55 * Math.max(0, Math.cos((kf - Math.round(kf)) * Math.PI)) ** 6 : 0.1;
      return { p, ang: ang + Math.sin(t * 5) * 0.04, grip, on: true };
    }
    if (t >= T.hand2 && t < T.grab + 1.2) {
      const grab = { x: PEPINO.x + 70, y: PEPINO.y - 10 };
      let p: V;
      if (t < T.grab) { const u = easeInOut(clamp((t - T.hand2) / (T.grab - T.hand2))); p = { x: lerp(off.x, grab.x, u), y: lerp(off.y, grab.y, u) }; }
      else { const u = easeInOut(clamp((t - T.grab - 0.25) / 0.9)); p = { x: lerp(grab.x, 1300, u), y: lerp(grab.y, 500, u) + Math.sin(u * Math.PI) * -100 }; }
      const grip = t < T.grab - 0.1 ? 0.1 : clamp((t - T.grab + 0.1) / 0.15);
      return { p, ang: ang + (t > T.grab ? -0.3 * clamp((t - T.grab) / 0.6) : 0), grip, on: true };
    }
    return { p: off, ang, grip: 0, on: false };
  }

  private pepino(t: number): { c: V; ang: number; gone: boolean } {
    if (this.flashback(t) || t < T.grab + 0.05) return { c: PEPINO, ang: PEPINO_ANG, gone: false };
    if (t >= T.doorClose) return { c: PEPINO, ang: 0, gone: true };
    const h = this.handPos(t);
    if (!h.on) return { c: PEPINO, ang: 0, gone: true };
    return { c: { x: h.p.x - 60, y: h.p.y + 10 }, ang: PEPINO_ANG - 0.9 * clamp((t - T.grab) / 0.5), gone: false };
  }

  probe() {
    const t = this.time, tn = this.tono(t);
    return { ...super.probe(), shot: this.shot, tono: { x: Math.round(tn.b.x), y: Math.round(tn.b.y) }, hand: this.handPos(t).p, pepino: this.pepino(t).c, eggsLeft: [0, 1, 2, 3, 4].filter(i => !this.egg(i, t).gone).length, T };
  }

  soundtrack(sr: number): Stereo { return nevera({ ...T, leap: this.leap.duration }, LINES, this.videoLength, sr); }

  // ---------------------------------------------------------------- drawing

  protected draw(t: number, frame: number): void {
    const { ctx, paper, cam } = this;
    const night = this.nightAt(t), door = ramp(t, T.doorOpen, T.doorOpen + 0.2) * (1 - ramp(t, T.doorClose, T.doorClose + 0.25));
    paper.edgeColor = night ? 'rgba(255,255,255,0.12)' : 'rgba(255, 252, 245, 0.35)';
    ctx.fillStyle = '#f2eee6'; ctx.fillRect(0, 0, W, H);

    cam.layer(paper, 0.92, () => this.drawShell(t, door));
    cam.layer(paper, 1, () => this.drawContents(t));
    if (this.handPos(t).on && !this.flashback(t)) cam.layer(paper, 1, () => {
      for (let i = 0; i < 5; i++) { const e = this.egg(i, t); if (!e.gone && e.b.x !== CUP(i).x) drawEgg(paper, e.b, { ...FACE, shock: 1, mouth: 0.6 }, { ...POSE, squash: e.s }, { seed: 310 + i, color: i % 2 ? '#e8c29a' : '#f4efe7', size: 0.94 * e.s }); }
      const h = this.handPos(t); drawHand(paper, h.p, h.ang, h.grip); this.drawHeldPepino(t);
    });

    screenSpace(ctx);
    // light: cold reality-cam inside the closed fridge, warm kitchen light when the door opens
    if (!night) {
      wash(ctx, '#7fc8ff', 0.08 * (1 - door), 'soft-light');
      if (door > 0) {
        const g = ctx.createLinearGradient(0, H, 0, 0);
        g.addColorStop(0, `rgba(255,214,150,${0.5 * door})`); g.addColorStop(0.6, `rgba(255,214,150,${0.12 * door})`); g.addColorStop(1, 'rgba(255,214,150,0)');
        ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
      }
      const flash = Math.max(0, 1 - (t - T.doorOpen) / 0.18) * (t >= T.doorOpen ? 1 : 0);
      if (flash > 0) wash(ctx, '#fff4dc', flash * 0.8, 'screen');
      vignette(ctx, [20, 30, 60], 0.35, 0.5);
    } else {
      this.nightCam(t, frame);
    }
    if (this.shot === 'mostaza' || this.shot === 'bruno') this.confesionario(t);
    if (this.shot === 'nati3') this.collage(t);
    this.hud(t, night);
    grain(ctx, frame, 0.07);
    const fade = Math.min(ramp(t, 0, 0.15), 1 - ramp(t, T.duration - 0.35, T.duration));
    if (fade < 1) wash(ctx, '#0d0b18', 1 - fade);
  }

  /** The fridge itself: enamel frame, back wall with ribs, lamp, side walls, shelves and drawer. */
  private drawShell(t: number, door: number): void {
    const { paper } = this, g = paper.context;
    g.fillStyle = '#f2eee6'; g.fillRect(-800, -800, 2700, 3600);
    const enamel = g.createLinearGradient(0, 1460, 0, 2300); enamel.addColorStop(0, '#e9e4da'); enamel.addColorStop(1, '#cfc8bb');
    g.fillStyle = enamel; g.fillRect(-800, 1460, 2700, 1200);
    // gasket
    g.strokeStyle = '#c9c4ba'; g.lineWidth = 22; g.beginPath(); rrect(28, 178, 1024, 1294, 46).forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.stroke();
    // back wall
    const wall = g.createLinearGradient(0, 190, 0, 1460);
    wall.addColorStop(0, door > 0 ? '#f4fbf8' : '#dff3f2'); wall.addColorStop(0.55, '#cbe9ec'); wall.addColorStop(1, '#a9d6de');
    paper.piece(rrect(40, 190, 1000, 1270, 40), wall, { seed: 10, tear: 0.6, shadow: 0, texture: 0.22 });
    g.save(); g.beginPath(); rrect(40, 190, 1000, 1270, 40).forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.clip();
    for (let x = 130; x < 960; x += 46) { g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(x, 260, 7, 1140); g.fillStyle = 'rgba(60,120,140,0.07)'; g.fillRect(x + 7, 260, 4, 1140); }
    // frost on the walls
    g.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 26; i++) { const x = i % 2 ? 60 + hash(i) * 60 : 960 + hash(i) * 60, y = 280 + hash(i * 3.3) * 1100; g.beginPath(); g.ellipse(x, y, 14 + hash(i * 1.7) * 26, 8 + hash(i * 2.1) * 14, 0, 0, Math.PI * 2); g.fill(); }
    // side walls and ceiling in perspective
    g.fillStyle = '#b4dbe2'; g.beginPath(); g.moveTo(40, 190); g.lineTo(115, 262); g.lineTo(115, 1390); g.lineTo(40, 1460); g.fill();
    g.beginPath(); g.moveTo(1040, 190); g.lineTo(965, 262); g.lineTo(965, 1390); g.lineTo(1040, 1460); g.fill();
    g.fillStyle = '#d8f0f1'; g.beginPath(); g.moveTo(40, 190); g.lineTo(1040, 190); g.lineTo(965, 262); g.lineTo(115, 262); g.fill();
    // shelf rails on the side walls
    g.fillStyle = 'rgba(255,255,255,0.7)';
    for (const y of [SHELF1, SHELF2]) { g.fillRect(40, y - 6, 75, 10); g.fillRect(965, y - 6, 75, 10); }
    g.restore();
    // lamp: brighter with the door open
    const lamp = { x: 540, y: 236 };
    paper.piece(rrect(lamp.x - 90, lamp.y - 22, 180, 40, 16), door > 0 ? '#fffbe9' : '#e8f4f6', { seed: 12, tear: 0.5, shadow: 3 });
    paper.layer(0.55 + 0.45 * door, () => {
      const r = paper.context.createRadialGradient(lamp.x, lamp.y + 20, 10, lamp.x, lamp.y + 60, 520);
      r.addColorStop(0, door > 0 ? 'rgba(255,246,214,0.9)' : 'rgba(220,245,255,0.6)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      paper.context.fillStyle = r; paper.context.fillRect(lamp.x - 600, lamp.y - 100, 1200, 900);
    }, 'screen');
    // the post-it on the back wall: the clue, visible from the first wide shot
    this.drawPosit(t);
    void noise1;
  }

  private drawPosit(t: number): void {
    const { paper } = this, g = paper.context, p = POSIT;
    paper.sheet({ shadow: 7, rim: { color: 'rgba(255,255,240,0.7)', width: 2 }, anchor: p }, () => {
      paper.piece([{ x: p.x - 88, y: p.y - 86 }, { x: p.x + 86, y: p.y - 92 }, { x: p.x + 92, y: p.y + 70 }, { x: p.x + 64, y: p.y + 92 }, { x: p.x - 84, y: p.y + 88 }], '#ffe873', { seed: 20, tear: 0.7 });
      paper.inside(() => {
        const g = paper.context;
        g.save(); g.translate(p.x, p.y); g.rotate(-0.04);
        g.fillStyle = 'rgba(200,150,30,0.25)'; g.beginPath(); g.moveTo(64, 92); g.lineTo(92, 70); g.lineTo(70, 74); g.fill();
        g.fillStyle = '#2a2a6a'; g.textAlign = 'center';
        g.font = 'italic 600 26px Lora'; g.fillText('Lunes:', -20, -46);
        g.fillStyle = '#c4202f'; g.font = '700 38px Lora'; g.fillText('TORTILLA', 0, 4);
        g.fillStyle = '#2a2a6a'; g.font = 'italic 700 30px Lora'; g.fillText('6 huevos', 0, 52);
        g.restore();
      });
    });
    // marker circle around "6 huevos" when Toño points at it
    const u = clamp((t - (at(6) + 1.3)) / 0.45);
    if (u > 0 && t < T.doorOpen + 0.6) {
      g.save(); g.translate(p.x, p.y + 42); g.rotate(-0.06); g.strokeStyle = '#e8173a'; g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); for (let i = 0; i <= 40 * u; i++) { const a = -2.6 + (i / 40) * Math.PI * 2.15; const x = Math.cos(a) * (88 + i * 0.25), y = Math.sin(a) * 30; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); g.restore();
    }
  }

  private glassShelf(y: number, x1: number): void {
    const g = this.paper.context;
    g.fillStyle = 'rgba(205,240,250,0.42)'; g.beginPath(); g.moveTo(115, y - 16); g.lineTo(Math.min(965, x1), y - 16); g.lineTo(x1, y + 6); g.lineTo(40, y + 6); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.88)'; g.fillRect(40, y + 6, x1 - 40, 9);
    g.fillStyle = 'rgba(120,180,195,0.6)'; g.fillRect(40, y + 15, x1 - 40, 4);
    g.fillStyle = 'rgba(40,80,110,0.10)'; g.fillRect(40, y + 19, x1 - 40, 26);
    if (x1 < 1000) { g.fillStyle = '#e9f3f3'; g.fillRect(x1 - 6, y - 16, 14, 36); }
  }

  /** Everything on the shelves and in the drawer, in depth order. */
  private drawContents(t: number): void {
    const { paper } = this;
    const fb = this.flashback(t), door = t >= T.doorOpen && t < T.doorClose;
    const sp = lineAt(t), spk = sp ? sp.who : '';
    const tn = this.tono(t);
    const tonoFace = (tn.out ? { x: tn.b.x, y: tn.b.y - 60 } : { x: CUP(5).x, y: CUP(5).y - 60 });
    const target = (who: string, me: V): V => {
      if (who === 'tono') return look(me, tonoFace);
      if (who === 'narrador' || who === '') return { x: 0, y: 0.15 };
      return look(me, FACES[who] ?? { x: 540, y: 1800 });
    };
    const asleep = fb || t >= T.doorClose + 0.35;
    const blinks = (s: number) => { const p = 2.6 + hash(s) * 1.6, ph = (t + hash(s * 7) * p) % p; return ph < 0.12 ? 0.1 : 1; };

    // ---- top shelf
    const mostazaShout = speaking('mostaza', t)?.mode === 'shout';
    const mF: Face = { ...FACE, look: spk === 'mostaza' ? { x: 0.2, y: 0.2 } : target(spk, FACES.mostaza), open: asleep ? 0 : blinks(1), arcs: asleep ? 1 : 0, mouth: mouth('mostaza', t), smile: 0.1, shock: mostazaShout ? 1 : door ? 0.5 : 0, brow: mostazaShout ? 1 : 0.2 };
    const lu = t - T.lid, lid = lu > 0 && lu < 1.1 ? { dy: Math.max(0, 900 * lu - 0.5 * 1650 * lu * lu), spin: Math.sin(lu * 9) * 0.5 * (1 - lu) } : { dy: 0, spin: 0 };
    drawMostaza(paper, MOSTAZA, mF, { ...POSE, squash: bounce('mostaza', t), tilt: spk === 'mostaza' && !mostazaShout ? 0.04 : 0, arms: mostazaShout ? 'up' : 'down' }, lid);

    const natiL = speaking('nati', t);
    const nF: Face = { ...FACE, look: natiL ? (natiL.mode === 'whisper' ? { x: 0.8, y: 0.1 } : { x: 0, y: 0.15 }) : target(spk, FACES.nati), open: asleep ? 0 : blinks(2), arcs: asleep ? 1 : 0, mouth: mouth('nati', t), smile: 0.7, shock: natiL?.mode === 'shout' || (door && !natiL) ? 0.8 : 0, brow: natiL?.mode === 'shout' ? 1 : natiL?.mode === 'whisper' ? 0.6 : 0.2 };
    const nPose: Pose = { ...POSE, squash: bounce('nati', t), lean: natiL?.mode === 'whisper' ? 14 : 0, tilt: natiL?.mode === 'whisper' ? 0.12 : 0, arms: natiL?.mode === 'shout' ? 'up' : natiL?.mode === 'whisper' ? 'mouth' : 'down', lift: natiL?.mode === 'shout' ? Math.abs(Math.sin(t * 9)) * 10 : 0 };
    drawNati(paper, NATI, nF, nPose);

    const bF: Face = { ...FACE, look: spk === 'bruno' ? { x: -0.3, y: 0.2 } : target(spk, FACES.bruno), open: asleep ? 0 : blinks(3) * 0.95, arcs: asleep ? 1 : 0, mouth: mouth('bruno', t) * 0.8, smile: -0.2, shock: t >= T.lid && t < T.lid + 1.2 ? 0.7 : 0, brow: -0.1 };
    drawBruno(paper, BRUNO, bF, { ...POSE, squash: bounce('bruno', t) });
    this.glassShelf(SHELF1, 1040);

    // ---- middle shelf
    drawTupper(paper, TUPPER, { ...FACE, open: 0, arcs: 1, mouth: 0, smile: 0.4 });
    const tonoL = speaking('tono', t);
    const tF: Face = { ...FACE, look: tonoL ? (tonoL.mode === 'shout' ? { x: -0.5, y: -0.6 } : { x: 0.7, y: 0 }) : target(spk, tonoFace), open: fb ? 0.85 : blinks(4), mouth: mouth('tono', t), smile: fb && t > T.night0 + 1.3 ? 0.9 : -0.3, shock: tn.out && !fb && t < T.doorOpen + 0.9 ? 1 : t > T.grab && !fb ? 1 : 0, brow: tonoL?.mode === 'shout' ? -1 : 0.6 };
    const sweat = !fb && t > at(1) && t < T.doorOpen + 1 ? 0.6 + 0.4 * Math.sin(t * 3) : !fb && t > at(8) - 0.2 && t < T.doorClose ? 1 : 0;
    const tonoDraw = () => drawEgg(paper, tn.b, tF, { ...POSE, squash: tn.squash * bounce('tono', t), roll: tn.roll }, { hero: true, seed: 300, sweat });
    for (let i = 0; i < 5; i++) {
      const e = this.egg(i, t);
      if (e.gone || (e.b.x !== CUP(i).x && this.handPos(t).on)) continue;
      drawEgg(paper, e.b, { ...FACE, look: { x: 0.3, y: 0.2 }, open: door ? 1 : 0, arcs: door ? 0 : 1, shock: door ? 1 : 0, mouth: door ? 0.4 : 0, smile: 0.3 }, { ...POSE, squash: 1 + 0.02 * Math.sin(t * 2 + i) }, { seed: 310 + i, color: i % 2 ? '#e8c29a' : '#f4efe7', size: 0.94 });
    }
    if (!tn.out) tonoDraw();
    drawTray(paper, CUP(0).x, 6, 90, SHELF2);
    this.glassShelf(SHELF2, GAP_X);

    // ---- drawer
    const g = paper.context;
    g.fillStyle = 'rgba(160,225,195,0.32)'; g.fillRect(85, 1125, 910, 280);
    g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(85, 1121, 910, 7);
    drawVeg(paper, LETTUCE, CARROT, t);
    if (tn.out) tonoDraw();
    const pe = this.pepino(t);
    const peL = t >= at(3) + 1.0 && t < at(4);
    const blush = fb ? ramp(t, T.night0 + 1.2, T.night0 + 1.5) : 0;
    const pF: Face = { ...FACE, look: fb ? { x: 0.9, y: 0 } : peL ? { x: -0.1, y: 0.2 } : target(spk, { x: PEPINO.x + 85, y: PEPINO.y }), open: asleep && !fb ? 0 : 1, arcs: asleep && !fb ? 1 : 0, mouth: 0, smile: 0.9, shock: t > T.grab - 0.4 && t < T.grab + 0.2 ? 0.8 : 0, brow: 0.6, wink: peL ? clamp((t - at(3) - 1.3) / 0.12) * (1 - clamp((t - at(3) - 1.9) / 0.12)) : 0 };
    if (!pe.gone && !(t >= T.grab + 0.05 && this.handPos(t).on)) drawPepino(paper, pe.c, pe.ang, pF, { blush, scale: PEPINO_K });
    // sparkle on "fresquito"
    if (peL) this.sparkles(t, { x: PEPINO.x + 90, y: PEPINO.y - 50 });
    // drawer front lip
    g.fillStyle = 'rgba(215,245,250,0.58)'; g.fillRect(60, 1380, 960, 62);
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(60, 1378, 960, 6);
    g.fillStyle = 'rgba(80,140,160,0.35)'; g.beginPath(); rrect(470, 1398, 140, 22, 11).forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)'; for (let x = 90; x < 1000; x += 38) g.fillRect(x, 1392, 3, 44);
  }

  private drawHeldPepino(t: number): void {
    if (t < T.grab + 0.05) return;
    const pe = this.pepino(t);
    if (pe.gone) return;
    drawPepino(this.paper, pe.c, pe.ang, { ...FACE, look: { x: -0.6, y: 0.4 }, mouth: 0, smile: 0.8, shock: 0.2, brow: 0.8, wink: clamp((t - T.grab - 0.4) / 0.15) }, { scale: PEPINO_K });
  }

  private sparkles(t: number, c: V): void {
    const g = this.paper.context;
    g.save(); g.fillStyle = '#ffffff';
    for (let i = 0; i < 6; i++) {
      const ph = (t * 1.8 + hash(i * 3.3)) % 1, s = Math.sin(ph * Math.PI) * 14;
      const x = c.x + (hash(i * 1.1) - 0.5) * 220, y = c.y + (hash(i * 2.2) - 0.5) * 90;
      g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * 0.25, y - s * 0.25); g.lineTo(x + s, y); g.lineTo(x + s * 0.25, y + s * 0.25); g.lineTo(x, y + s); g.lineTo(x - s * 0.25, y + s * 0.25); g.lineTo(x - s, y); g.lineTo(x - s * 0.25, y - s * 0.25); g.fill();
    }
    g.restore();
  }

  // ---------------------------------------------------------------- overlays (screen space)

  private nightCam(t: number, frame: number): void {
    const { ctx } = this;
    grade(ctx, 'grayscale(1) brightness(0.95) contrast(1.45)');
    wash(ctx, '#3dff7a', 0.55, 'multiply');
    wash(ctx, '#0c3a1a', 0.25, 'screen');
    ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.22)';
    const off = (frame * 3) % 6;
    for (let y = off; y < H; y += 6) ctx.fillRect(0, y, W, 2);
    const bar = ((t * 0.35) % 1) * H; ctx.fillStyle = 'rgba(180,255,190,0.06)'; ctx.fillRect(0, bar, W, 90);
    ctx.restore();
    vignette(ctx, [0, 20, 5], 0.7, 0.35);
    ctx.save(); ctx.font = '700 40px "Courier New", "Liberation Mono"'; ctx.fillStyle = '#b7ffbf'; ctx.shadowColor = 'rgba(0,255,90,0.8)'; ctx.shadowBlur = 10;
    const final = t >= T.doorClose;
    ctx.fillText(final ? 'CAM 3   DÍA 24' : 'CAM 3   DÍA 22', 60, 290);
    ctx.fillText(final ? '03:12:07' : '03:12:' + String(Math.floor((t - T.night0) * 10 + 40) % 60).padStart(2, '0'), 60, 352);
    if (Math.floor(t * 2) % 2 === 0) { ctx.fillStyle = '#ff3b3b'; ctx.shadowColor = 'rgba(255,0,0,0.8)'; ctx.beginPath(); ctx.arc(W - 170, 290, 14, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#b7ffbf'; ctx.shadowColor = 'rgba(0,255,90,0.8)'; ctx.fillText('REC', W - 145, 304);
    ctx.restore();
  }

  private confesionario(t: number): void {
    const { ctx } = this, from = shotAt(t)[1], u = clamp((t - from) / 0.25);
    ctx.save();
    ctx.strokeStyle = '#ff4f8b'; ctx.lineWidth = 16; ctx.globalAlpha = u;
    ctx.beginPath(); rrect(36, 250, W - 72, 1150, 60).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.beginPath(); rrect(56, 270, W - 112, 1110, 48).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.stroke();
    ctx.restore();
    ransom(ctx, 'CONFESIONARIO', W / 2, 262, 50, 41, clamp((t - from) / 0.5));
  }

  /** "Se fugan juntos": a heart-shaped collage of Toño and the pepino. */
  private collage(t: number): void {
    const { ctx, paper } = this, from = shotAt(t)[1], u = clamp((t - from - 0.15) / 0.35);
    if (u <= 0) return;
    const polaroid = (x: number, y: number, rot: number, draw: () => void, seed: number) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot); const k = overshoot(u, 2); ctx.scale(k, k);
      ctx.shadowColor = 'rgba(10,5,30,0.45)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 8;
      ctx.fillStyle = '#fffdf7'; ctx.fillRect(-125, -140, 250, 290); ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#bfe6ee'; ctx.fillRect(-108, -122, 216, 216);
      ctx.save(); ctx.beginPath(); ctx.rect(-108, -122, 216, 216); ctx.clip(); draw(); ctx.restore();
      ctx.fillStyle = 'rgba(255,240,150,0.85)'; ctx.save(); ctx.rotate(-0.3 + hash(seed) * 0.2); ctx.fillRect(-40, -158, 80, 30); ctx.restore();
      ctx.restore();
    };
    polaroid(250, 1170, -0.12, () => drawEgg(paper, { x: 0, y: 100 }, { ...FACE, smile: 0.9, arcs: 1, open: 0, look: { x: 1, y: 0 } }, POSE, { hero: true, seed: 300, size: 1.6 }), 1);
    polaroid(830, 1170, 0.1, () => drawPepino(paper, { x: -70, y: 10 }, -0.35, { ...FACE, smile: 1, look: { x: -1, y: 0 }, brow: 0.8, wink: 1 }, { scale: 1.1 }), 2);
    // a torn paper heart between them
    const hk = overshoot(clamp((t - from - 0.35) / 0.3), 2.5) * (1 + 0.06 * Math.sin(t * 12));
    if (hk > 0) {
      ctx.save(); ctx.translate(540, 1180); ctx.scale(hk, hk); ctx.rotate(-0.06);
      ctx.shadowColor = 'rgba(10,5,30,0.45)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 6;
      ctx.fillStyle = '#ff2d6f'; ctx.beginPath(); ctx.moveTo(0, 60); ctx.bezierCurveTo(-110, -10, -60, -95, 0, -45); ctx.bezierCurveTo(60, -95, 110, -10, 0, 60); ctx.fill();
      ctx.restore();
    }
    stamp(ctx, '¡BOMBAZO!', 540, 1350, 70, '#ff2d6f', t - from - 0.55, -0.1);
  }

  private hud(t: number, night: boolean): void {
    const { ctx } = this;
    // progress bar
    ctx.fillStyle = 'rgba(20,16,40,0.35)'; ctx.fillRect(0, 0, W, 14);
    ctx.fillStyle = '#ff4f8b'; ctx.fillRect(0, 0, W * (t / T.duration), 14);
    ctx.fillStyle = '#ffe14d'; ctx.fillRect(W * (t / T.duration) - 6, 0, 6, 14);
    // title ribbon: ransom letters
    ransom(ctx, '¿ROMANCE EN LA NEVERA?', W / 2, 100, 50, 7, clamp(t / 0.9));
    // reality badge
    if (!night) {
      ctx.save(); ctx.font = '800 30px "Open Sans"'; const txt = 'LA NEVERA · DÍA 23'; const w = ctx.measureText(txt).width + 80;
      ctx.translate(W / 2, 182); ctx.fillStyle = 'rgba(20,16,40,0.78)'; ctx.beginPath(); rrect(-w / 2, -24, w, 48, 24).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.fill();
      ctx.fillStyle = Math.floor(t * 2) % 2 ? '#ff3b3b' : '#7a1c1c'; ctx.beginPath(); ctx.arc(-w / 2 + 30, 0, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, 14, 2); ctx.restore();
    }
    // the egg count as the hand takes them
    for (let k = 0; k < 5; k++) {
      const tp = T.pick0 + k * T.pickGap + 0.15, age = t - tp;
      if (age > 0 && age < 0.9 && t < T.doorClose) {
        const p = this.cam.toScreen({ x: CUP(4 - k).x, y: CUP(4 - k).y - 150 });
        ransom(ctx, String(k + 1), p.x, p.y - age * 40, 64, 70 + k, clamp(age / 0.2));
      }
    }
    stamp(ctx, '¡ESCÁNDALO!', 540, 1260, 78, '#e8173a', t - T.lid - 0.25, 0.08);
    // the closing question card
    if (t > at(11) - 0.1) ransom(ctx, '¿Y TÚ?', W / 2, 620, 110, 99, clamp((t - at(11) + 0.1) / 0.7));
    // speaker tag + subtitles
    const l = lineAt(t);
    if (l) {
      const [name, color] = NAMES[l.who] ?? [l.who.toUpperCase(), '#fff'];
      tag(ctx, name, color, W / 2, 1440, clamp((t - l.at + 0.05) / 0.2));
      subtitles(ctx, l, t, 1600, W);
    }
  }
}
