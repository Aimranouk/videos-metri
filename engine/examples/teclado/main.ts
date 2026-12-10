import {
  Camera, Particles, Stage, type Stereo, type V, clamp, easeInOut, fillGradient, grain, lerp, noise1, overshoot, ramp, smoothstep,
  vignette, wash, hash,
} from '../../src';
import T from '../../../estrellas/2026-12-10/timings.json';
import {
  BOARD, CALM, CREAM, CharKey, type Face, KEY, KEYS, type Key, MOD, MODS, type Tint, U, KY, capShape, drawFace, drawPlainCap,
  drawStem, mapper, roundPoly,
} from './keys';
import { type DialogSpec, type Line, type Speaker, W, H, dialog, paginate, progressBar, subtitles, titleBar } from './ui';
import { teclaSound } from './sound';

export const LINES = T.lines as Line[];
const L = (i: number) => LINES[i];
const end = (i: number) => L(i).at + L(i).dur;

/** Story marks (video seconds). */
export const M = {
  hole: 1.1,
  wide: L(1).at,
  supr: L(2).at,
  altgr: L(2).at + 2.05,
  intro: L(3).at,
  alarm: L(4).at,
  screenOn: L(4).at + 0.12,
  typing: L(5).at,
  ano: L(6).at,
  noPulses: L(7).at,
  send: end(7) - 0.02,
  ene: L(8).at,
  borro: L(9).at,
  ctrl: L(10).at,
  read: L(10).at + 1.45,
  smug: L(11).at,
  outro: L(12).at,
  end: T.duration,
};

const TYPED = 'Feliz ano nuevo a toda la empresa!!';
const SEGMENTS: [string, number, number][] = [
  ['Feliz', 0.0, 0.42], [' ', 0.55, 0.55], ['a', 0.85, 0.85], ['n', 1.2, 1.2], ['o', 1.55, 1.55], [' nuevo', 1.68, 2.05], [' a toda la empresa!!', 2.15, 3.0],
];
interface Tap { t: number; key: Key; ch: string }
export const TAPS: Tap[] = [];
for (const [s, a, b] of SEGMENTS) {
  [...s].forEach((ch, i) => {
    const t = M.typing + (s.length > 1 ? lerp(a, b, i / (s.length - 1)) : a);
    const id = ch === ' ' ? 'SPACE' : ch === '!' ? '1' : ch.toUpperCase();
    TAPS.push({ t, key: KEY[id], ch });
  });
}

const SPEAKERS: Record<string, Speaker> = {
  esc: { name: 'ESC', color: '#e8433f', ink: '#fff' },
  supr: { name: 'DOÑA SUPR', color: '#b58ee8', ink: '#120a24' },
  intro: { name: 'INTRO ↵', color: '#2fb6a3', ink: '#120a24' },
  ene: { name: 'LA Ñ', color: '#ff5fa8', ink: '#120a24' },
  ctrl: { name: 'CTRL', color: '#f2b632', ink: '#120a24' },
  narrador: { name: 'NARRADOR', color: '#efe5cf', ink: '#120a24' },
};

const TINTS: Record<string, Tint> = {
  esc: { top: '#ee4a46', topHi: '#ff7a6c', skirt: '#a8242b', legend: '#ffe9e0' },
  supr: { top: '#b48de6', topHi: '#d3b6ff', skirt: '#7c5bb6', legend: '#2b1650' },
  intro: { top: '#30b9a5', topHi: '#62e2cc', skirt: '#1b7a6d', legend: '#0d3631' },
  ene: { top: '#ff5fa8', topHi: '#ff9acb', skirt: '#c0306f', legend: '#4a0a2a' },
  ctrl: { top: '#f2b632', topHi: '#ffd76b', skirt: '#b98314', legend: '#4a3005' },
  z: CREAM,
  altgr: { top: '#3549b3', topHi: '#5b70dc', skirt: '#1f2a75', legend: '#d8e0ff' },
};

const DIALOGS: DialogSpec[] = [
  { at: 0.3, end: M.wide - 0.1, y: 300, kind: 'error', title: 'ERROR 404', lines: ['TECLA «Ñ»', 'NO ENCONTRADA'], buttons: ['ACEPTAR'], tilt: -0.03 },
  { at: M.intro + 1.3, end: M.alarm - 0.1, y: 300, kind: 'info', title: 'ESTADÍSTICAS', lines: ['USO DE LA Ñ:', '1 VEZ AL AÑO'], buttons: ['VALE'], tilt: 0.025 },
  { at: M.ano + 0.15, end: M.noPulses - 0.05, y: 300, kind: 'error', title: '¡PELIGRO!', lines: ['AÑO ≠ ANO'], buttons: ['BORRAR'], tilt: -0.035 },
  { at: M.send + 0.05, end: M.ene - 0.02, y: 300, kind: 'ok', title: 'ENVIADO ✔✔', lines: ['A: TODA LA', 'EMPRESA (48)'], buttons: ['OK'], tilt: 0.02 },
  { at: M.outro + 0.2, end: M.end + 1, y: 300, kind: 'ask', title: 'PREGUNTA', lines: ['¿TÚ HAS ENVIADO', 'ALGO SIN QUERER?'], buttons: ['SÍ', 'NO'], tilt: -0.02 },
];

/** Monitor geometry (world). */
const MON = { x0: 210, x1: 1890, y0: -330, y1: 690 };
const SCR = { x0: 252, x1: 1848, y0: -288, y1: 648 };

interface Shot { at: number; frame: (t: number) => { x: number; y: number; zoom: number; handheld?: number; roll?: number }; ease?: boolean }

const center = (id: string) => { const k = KEY[id]; return { x: k.x + k.w / 2, y: k.y + k.h * 0.46 }; };
const HOLE = center('Ñ');
const INTRO_C = { x: KEY.INTRO.x + 105, y: KY + U * 1.62 };

const SHOTS: Shot[] = [
  { at: 0, frame: t => ({ x: center('ESC').x + 60, y: center('ESC').y + 10, zoom: 2.45 + t * 0.06, handheld: 12, roll: -0.04 }) },
  { at: M.hole, frame: t => ({ x: HOLE.x, y: HOLE.y + 40, zoom: 2.3 + (t - M.hole) * 0.2, handheld: 6, roll: 0.03 }) },
  { at: M.wide, frame: t => ({ x: lerp(1050, 1260, easeInOut(ramp(t, M.wide, M.supr))), y: lerp(740, 980, easeInOut(ramp(t, M.wide, M.supr))), zoom: lerp(0.49, 0.62, easeInOut(ramp(t, M.wide, M.supr))), handheld: 3 }) },
  { at: M.supr, frame: t => ({ x: center('SUPR').x - 60, y: center('SUPR').y + 90, zoom: 2.15 + (t - M.supr) * 0.04, handheld: 4, roll: 0.02 }) },
  { at: M.altgr, frame: t => ({ x: center('ALT GR').x, y: center('ALT GR').y - 60, zoom: 2.35 + (t - M.altgr) * 0.05, handheld: 4, roll: -0.03 }) },
  { at: M.intro, frame: t => ({ x: INTRO_C.x - 60, y: INTRO_C.y + 30, zoom: 2.05 + (t - M.intro) * 0.03, handheld: 4 }) },
  { at: M.alarm, frame: t => ({ x: 1050, y: 700 + (t - M.alarm) * 30, zoom: 0.52, handheld: 10 }) },
  { at: M.typing, frame: t => ({ x: 1000, y: lerp(560, 760, ramp(t, M.typing, M.ano)), zoom: lerp(0.62, 0.7, ramp(t, M.typing, M.ano)), handheld: 4 }) },
  { at: M.ano, frame: t => ({ x: 600, y: 560, zoom: 1.75 + 0.25 * overshoot(clamp((t - M.ano) / 0.3)), handheld: 9, roll: -0.03 }) },
  { at: M.noPulses, frame: t => ({ x: INTRO_C.x - 90, y: INTRO_C.y + 80, zoom: 1.6 + (t - M.noPulses) * 0.12, handheld: t > M.send ? 16 : 9, roll: 0.03 }) },
  { at: M.ene, frame: t => ({ x: HOLE.x, y: HOLE.y + 20 - ramp(t, M.ene, M.ene + 0.5) * 40, zoom: 2.5 + (t - M.ene) * 0.04, handheld: 5 }) },
  { at: M.borro, frame: t => ({ x: center('SUPR').x - 80, y: center('SUPR').y + 80, zoom: 2.2 + (t - M.borro) * 0.05, handheld: 4 }) },
  { at: M.ctrl, frame: t => ({ x: 290, y: KY + U * 4 - 10, zoom: 1.9 + (t - M.ctrl) * 0.05, handheld: 3 }) },
  { at: M.read, frame: t => ({ x: 1060, y: 330, zoom: 1.45 + (t - M.read) * 0.05, handheld: 4 }) },
  { at: M.smug, frame: t => ({ x: HOLE.x, y: HOLE.y + 30, zoom: 2.45 + (t - M.smug) * 0.08, handheld: 4, roll: 0.02 }) },
  { at: M.outro, frame: t => ({ x: 1050, y: lerp(980, 760, easeInOut(ramp(t, M.outro, M.outro + 2.5))), zoom: lerp(0.9, 0.49, easeInOut(ramp(t, M.outro, M.outro + 2.5))), handheld: 3 }), ease: false },
];

function speaking(who: string, t: number): Line | null {
  for (const l of LINES) if (l.who === who && t >= l.at && t < l.at + l.dur) return l;
  return null;
}

export class TecladoScene extends Stage {
  private readonly cam = new Camera(1050, { width: W, height: H, stiffness: 7, damping: 6, handheld: 3, ease: 3 });
  private readonly chars: Record<string, CharKey>;
  private readonly crumbs = new Particles({ seed: 77, gravity: 2600, drag: 0.6, floor: x => KY + 2 * U + 120 + Math.sin(x * 0.05) * 30 });
  private readonly pages = LINES.flatMap(line => paginate(line).map(page => ({ page, line })));
  private shot = -1;
  private hopClock: Record<string, number> = {};
  private enePopped = false;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: T.duration, width: W, height: H, fps: 30, preroll: 0.5 });
    this.paper.light = { x: 0.25, y: 1 };
    this.paper.edgeColor = 'rgba(255,240,255,0.35)';
    this.chars = {
      esc: new CharKey(KEY.ESC, TINTS.esc, 11),
      supr: new CharKey(KEY.SUPR, TINTS.supr, 12),
      intro: new CharKey(KEY.INTRO, TINTS.intro, 13),
      ene: new CharKey(KEY['Ñ'], TINTS.ene, 14),
      ctrl: new CharKey(KEY.CTRL, TINTS.ctrl, 15),
      z: new CharKey(KEY.Z, TINTS.z, 16),
      altgr: new CharKey(KEY['ALT GR'], TINTS.altgr, 17),
    };
    this.chars.ene.hidden = true;
  }

  protected start(): void {
    this.cam.cut(SHOTS[0].frame(0));
    this.shot = 0;
  }

  private faceCenter(id: string): V {
    const c = this.chars[id], sh = capShape(c.key), M2 = mapper(sh, c.pose(this.time, 0));
    const tb = sh.topBox;
    return M2({ x: tb.x + tb.w / 2, y: tb.y + tb.h * 0.55 });
  }

  protected update(t: number, dt: number): void {
    if (this.settling) return;
    const C = this.chars;
    for (const [id, c] of Object.entries(C)) {
      c.liftTarget = 0;
      c.tiltTarget = 0;
      c.press = 0;
      const l = speaking(id, t);
      const f: Face = { ...CALM, look: { ...CALM.look } };
      // blinks
      const bp = (t * 0.37 + c.seed * 0.13) % 1;
      f.blink = bp < 0.035 ? 1 - Math.abs(bp / 0.0175 - 1) : 0;
      if (l) {
        const shout = l.mode === 'shout';
        f.open = (shout ? 0.55 : 0.25) + (shout ? 0.45 : 0.5) * Math.abs(noise1(t * 13, c.seed));
        f.shout = shout;
        f.brow = shout ? 0.9 : 0.3;
        const period = shout ? 0.32 : 0.75;
        const last = this.hopClock[id] ?? -9;
        if (t - last > period) {
          c.hop(shout ? 520 : 200);
          this.hopClock[id] = t;
          this.cue('hop', { gain: shout ? 1 : 0.5, pan: (c.key.x - 1050) / 1500 });
        }
      } else {
        // look at whoever speaks
        const who = LINES.find(x => t >= x.at && t < x.at + x.dur)?.who;
        if (who && C[who] && who !== id) {
          const a = this.faceCenter(id), b = this.faceCenter(who);
          const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          f.look = { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
        }
        if (t > M.screenOn && t < M.ene) f.look = { x: (1050 - this.faceCenter(id).x) / 1200, y: -1 };
      }
      c.face = f;
    }
    // character-specific acting
    const esc = C.esc;
    esc.face.brow = Math.max(esc.face.brow, 0.6);
    if (!speaking('esc', t)) esc.face.open = Math.max(esc.face.open, 0.12);
    if (t < M.wide) esc.tiltTarget = -0.12;
    const supr = C.supr;
    if (speaking('supr', t)?.mode === 'whisper') { supr.tiltTarget = -0.18; supr.face.look = { x: -1, y: 0.2 }; }
    if (t >= M.typing && t < M.ano) supr.face.look = { x: -0.6, y: -1 };
    if (t >= M.borro && t < end(9)) { supr.face.happy = 0; supr.face.smile = 1; }
    const intro = C.intro;
    if (speaking('intro', t) && t < M.alarm) { intro.face.brow = -0.8; intro.face.shout = false; }
    if (t >= M.noPulses && t < M.send) { intro.face.brow = 1; intro.face.shout = true; intro.tiltTarget = noise1(t * 9, 4) * 0.08; }
    if (t >= M.send && t < M.send + 2.4) {
      const u = (t - M.send) / 0.12;
      intro.press = u < 1 ? u : Math.max(0, 1 - (t - M.send - 0.4) / 0.6);
      intro.face = { ...intro.face, happy: 0, sleep: true, open: 0.3, shout: false };
    }
    const ctrl = C.ctrl;
    ctrl.face.brow = Math.max(ctrl.face.brow, 0.2);
    ctrl.face.blink = Math.max(ctrl.face.blink, 0.35);
    const z = C.z;
    z.face = { ...CALM, sleep: true, open: 0.12 + 0.1 * Math.sin(t * 4.2), smile: 0 };
    const altgr = C.altgr;
    altgr.face.smile = 0.8;
    if (t >= M.altgr && t < M.intro) { altgr.face.happy = 0; altgr.hop(0); altgr.tiltTarget = 0.1 * Math.sin((t - M.altgr) * 6); }
    // la Ñ
    const ene = C.ene;
    if (!this.enePopped && t >= M.ene - 0.12) {
      this.enePopped = true;
      ene.hidden = false;
      ene.lift.pos.x = 0;
      ene.lift.vel.x = 1100;
      this.crumbs.emit({ x: HOLE.x, y: HOLE.y + 10 }, 46, { angle: -Math.PI / 2, spread: 2.4, speed: [350, 1100], life: [1.2, 2.4], size: [5, 13] });
      this.cue('pop');
    }
    if (t > M.ene && t < M.borro) ene.face.happy = 0.8;
    if (t >= M.smug) { ene.face.happy = 0; ene.face.smile = 1; ene.tiltTarget = -0.1; }
    // shouting rattles the hole's crumbs before she pops out
    this.crumbs.update(dt);
    for (const c of Object.values(C)) c.update(dt);
  }

  protected lateUpdate(t: number, dt: number): void {
    let i = 0;
    for (let j = 0; j < SHOTS.length; j++) if (t >= SHOTS[j].at) i = j;
    const f = SHOTS[i].frame(t);
    if (i !== this.shot) {
      this.shot = i;
      if (SHOTS[i].ease !== false) this.cam.cut(f);
    }
    this.cam.frame(f, dt, t);
  }

  probe() {
    return { ...super.probe(), shot: this.shot, zoom: +this.cam.zoom.toFixed(2), eneLift: Math.round(this.chars.ene.lift.pos.x), crumbs: this.crumbs.list.length };
  }

  // ---------- finger ----------

  private fingertip(t: number): { p: V; hover: number; on: boolean } {
    const off = { p: { x: 1400, y: 2900 }, hover: 1, on: false };
    if (t < M.alarm + 0.15 || t > M.send + 1.3) return off;
    const top = (k: Key) => (k.id === 'SPACE' ? { x: k.x + k.w * 0.42, y: k.y + k.h * 0.42 } : k.id === 'INTRO' ? INTRO_C : { x: k.x + k.w / 2, y: k.y + k.h * 0.42 });
    const first = top(TAPS[0].key);
    if (t < M.typing) {
      const u = easeInOut(ramp(t, M.alarm + 0.15, M.typing - 0.1));
      return { p: { x: lerp(1500, first.x, u), y: lerp(2900, first.y, u) }, hover: 1, on: true };
    }
    const lastTap = TAPS[TAPS.length - 1];
    if (t < lastTap.t + 0.06) {
      let i = 0;
      while (i < TAPS.length - 1 && TAPS[i + 1].t <= t) i++;
      const a = TAPS[i], b = TAPS[Math.min(TAPS.length - 1, i + 1)];
      const pa = top(a.key), pb = top(b.key);
      const span = Math.max(0.03, b.t - a.t), u = clamp((t - a.t) / span);
      const dip = 1 - smoothstep(0, Math.min(0.06, span * 0.5), t - a.t);
      const m = easeInOut(clamp((u - 0.3) / 0.7));
      return { p: { x: lerp(pa.x, pb.x, m), y: lerp(pa.y, pb.y, m) }, hover: 1 - dip, on: true };
    }
    const ip = INTRO_C, lp = top(lastTap.key);
    if (t < M.send - 0.25) {
      const u = easeInOut(ramp(t, lastTap.t + 0.3, M.noPulses + 0.7));
      const wob = t > M.noPulses ? noise1(t * 6, 3) * 18 : 0;
      return { p: { x: lerp(lp.x, ip.x, u) + wob, y: lerp(lp.y, ip.y, u) + wob * 0.5 }, hover: 1, on: true };
    }
    if (t < M.send) return { p: ip, hover: 1 + 0.8 * ramp(t, M.send - 0.25, M.send - 0.1), on: true };
    if (t < M.send + 0.3) return { p: ip, hover: 0, on: true };
    const u = easeInOut(ramp(t, M.send + 0.3, M.send + 1.3));
    return { p: { x: lerp(ip.x, 1700, u), y: lerp(ip.y, 2900, u) }, hover: 1, on: true };
  }

  private keyPress(k: Key, t: number): number {
    let p = 0;
    for (const tap of TAPS) {
      if (tap.key !== k) continue;
      const d = t - tap.t;
      if (d >= 0 && d < 0.12) p = Math.max(p, 1 - d / 0.12);
    }
    return p;
  }

  private typedAt(t: number): string {
    let n = 0;
    for (const tap of TAPS) if (tap.t <= t) n++;
    return TYPED.slice(0, n);
  }

  // ---------- drawing ----------

  protected draw(t: number): void {
    const { ctx, paper, cam } = this;
    const z = cam.zoom, lens = Math.pow(z, -0.55);
    const alarm = t >= M.alarm && t < M.send + 0.3 ? 1 : 0;
    fillGradient(ctx, [[0, '#0d0820'], [0.5, '#1a1036'], [1, '#0a0614']]);

    // wall behind the desk
    cam.layer(paper, 0.35, v => this.drawWall(v, t));

    cam.layer(paper, 1, v => {
      this.drawDesk(v, t);
      this.drawMonitor(t, lens);
      this.drawBoard(t, lens, alarm);
      this.drawHand(t, lens);
    });

    // flashes
    if (t >= M.screenOn && t < M.screenOn + 0.35) wash(ctx, '#e8f4ff', 0.55 * (1 - (t - M.screenOn) / 0.35), 'screen');
    if (t >= M.send && t < M.send + 0.3) wash(ctx, '#ffffff', 0.6 * (1 - (t - M.send) / 0.3), 'screen');
    if (t >= M.ano && t < M.ano + 0.25) wash(ctx, '#ff2050', 0.35 * (1 - (t - M.ano) / 0.25), 'screen');
    vignette(ctx, [6, 2, 18], 0.55, 0.42);
    grain(ctx, Math.round(t * 30), 0.06);
    // scanlines
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 0.05;
    ctx.fillStyle = '#000';
    const sc = ctx.canvas.height / H;
    for (let y = 0; y < ctx.canvas.height; y += 6 * sc) ctx.fillRect(0, y, ctx.canvas.width, 2 * sc);
    ctx.restore();

    // overlays
    progressBar(ctx, t / M.end, t);
    titleBar(ctx, t < M.alarm ? '¡LA Ñ SE HA ESCAPADO!' : t < M.ene ? '¡¡RAMÓN ESTÁ ESCRIBIENDO!!' : '¡LA Ñ HA VUELTO!', t, alarm);
    for (const d of DIALOGS) dialog(ctx, d, t);
    subtitles(ctx, this.pages, t, SPEAKERS, 1580);
    if (t < 0.25) wash(ctx, '#000', 1 - t / 0.25);
    if (t > M.end - 0.5) wash(ctx, '#000', (t - (M.end - 0.5)) / 0.5);
  }

  private drawWall(v: { from: number; to: number; top: number; bottom: number }, t: number): void {
    const g = this.paper.context;
    g.fillStyle = '#1b1233';
    g.fillRect(v.from, v.top, v.to - v.from, v.bottom - v.top);
    // window with blinds and moonlight
    const wx = 860, wy = -620, ww = 520, wh = 760;
    g.fillStyle = '#2c3d7a';
    g.fillRect(wx, wy, ww, wh);
    for (let i = 0; i < 14; i++) {
      g.fillStyle = i % 2 ? '#3a4f99' : '#46229a';
      g.fillRect(wx, wy + i * (wh / 14), ww, wh / 14 - 14);
    }
    g.fillStyle = 'rgba(190,210,255,0.08)';
    g.beginPath();
    g.moveTo(wx, wy + wh); g.lineTo(wx + ww, wy + wh); g.lineTo(wx + ww + 500, wy + wh + 900); g.lineTo(wx - 200, wy + wh + 900);
    g.fill();
    // calendar
    const cx = 150, cy = -560;
    this.paper.piece(roundPoly([{ x: cx, y: cy }, { x: cx + 230, y: cy }, { x: cx + 230, y: cy + 290 }, { x: cx, y: cy + 290 }], 8), '#e9dfcf', { seed: 900, tear: 1.2, shadow: 6 });
    g.fillStyle = '#c8243f';
    g.fillRect(cx + 8, cy + 8, 214, 64);
    g.fillStyle = '#fff';
    g.font = '42px Unifont';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('DIC', cx + 115, cy + 42);
    g.fillStyle = '#3a2d4d';
    g.font = '96px Unifont';
    g.fillText('31', cx + 115, cy + 180);
    g.textAlign = 'left';
    // plant silhouette
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.32 + noise1(t * 0.4 + i, 5) * 0.04, len = 300 + hash(i + 3) * 160;
      this.paper.ribbon([{ x: 1560, y: 250 }, { x: 1560 + Math.cos(a) * len * 0.5, y: 250 + Math.sin(a) * len * 0.5 }, { x: 1560 + Math.cos(a) * len, y: 250 + Math.sin(a) * len + 40 }], u => 38 * Math.sin(Math.PI * Math.min(1, u * 1.1 + 0.05)), '#20183f', { seed: 910 + i, tear: 1 });
    }
  }

  private drawDesk(v: { from: number; to: number; top: number; bottom: number }, t: number): void {
    const g = this.paper.context;
    const gr = g.createLinearGradient(0, 600, 0, 2800);
    gr.addColorStop(0, '#2b1a2f');
    gr.addColorStop(1, '#3d2534');
    g.fillStyle = gr;
    g.fillRect(v.from, 640, v.to - v.from, v.bottom - 640);
    g.strokeStyle = 'rgba(255,200,170,0.05)';
    g.lineWidth = 6;
    for (let i = 0; i < 18; i++) {
      const y = 700 + i * 120 + Math.sin(i * 2.1) * 20;
      g.beginPath(); g.moveTo(v.from, y); g.bezierCurveTo(400, y + 30, 1400, y - 30, v.to, y + 10); g.stroke();
    }
    // monitor stand base
    this.paper.piece(roundPoly([{ x: 860, y: 700 }, { x: 1240, y: 700 }, { x: 1330, y: 930 }, { x: 770, y: 930 }], 20), '#2a2438', { seed: 920, tear: 1, shadow: 10 });
    // mug
    const mx = 1930, my = 1980;
    this.paper.sheet({ shadow: 14, rim: { color: 'rgba(255,255,255,0.4)', width: 4 } }, () => {
      this.paper.piece(roundPoly([{ x: mx - 130, y: my - 220 }, { x: mx + 130, y: my - 220 }, { x: mx + 120, y: my + 90 }, { x: mx - 120, y: my + 90 }], 26), '#f4efe6', { seed: 930, tear: 1 });
      this.paper.tube([{ x: mx + 120, y: my - 150 }, { x: mx + 220, y: my - 90 }, { x: mx + 120, y: my + 10 }], 34, 34, '#f4efe6', { seed: 931, tear: 1 });
    });
    g.fillStyle = '#ff5fa8';
    g.font = '40px Unifont';
    g.textAlign = 'center';
    g.fillText('MEJOR', mx, my - 90);
    g.fillText('JEFE ♥', mx, my - 40);
    g.textAlign = 'left';
    g.fillStyle = '#4a2a1a';
    g.beginPath(); g.ellipse(mx, my - 212, 118, 20, 0, 0, Math.PI * 2); g.fill();
    // steam
    g.strokeStyle = 'rgba(255,255,255,0.12)';
    g.lineWidth = 10;
    for (let i = 0; i < 2; i++) {
      g.beginPath();
      for (let k = 0; k < 12; k++) {
        const y = my - 240 - k * 24, x = mx - 30 + i * 60 + Math.sin(k * 0.6 + t * 2 + i) * 16;
        k ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
    }
    // half-eaten cupcake and crumbs
    const px = 250, py = 2010;
    this.paper.sheet({ shadow: 10 }, () => {
      this.paper.piece([{ x: px - 110, y: py - 60 }, { x: px + 110, y: py - 60 }, { x: px + 80, y: py + 70 }, { x: px - 80, y: py + 70 }], '#e8e2f0', { seed: 940, tear: 1.5 });
      this.paper.blob([{ x: px - 120, y: py - 60 }, { x: px - 60, y: py - 150 }, { x: px + 10, y: py - 165 }, { x: px + 40, y: py - 110 }, { x: px + 90, y: py - 120 }, { x: px + 120, y: py - 60 }], '#e3a24a', { seed: 941, tear: 2 });
    });
    for (let i = 0; i < 26; i++) {
      const cx = 120 + hash(i * 3 + 1) * 1500, cy = 1790 + hash(i * 3 + 2) * 260, r = 5 + hash(i * 7) * 9;
      g.fillStyle = i % 3 ? '#c98a3c' : '#e3a24a';
      g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx, cy - r * 0.8); g.lineTo(cx + r, cy + r * 0.2); g.lineTo(cx - r * 0.3, cy + r * 0.8); g.fill();
    }
  }

  private drawMonitor(t: number, lens: number): void {
    const { paper } = this, g = paper.context;
    // neck
    paper.piece([{ x: 990, y: 600 }, { x: 1110, y: 600 }, { x: 1120, y: 790 }, { x: 980, y: 790 }], '#231d33', { seed: 950, tear: 1, shadow: 6 });
    paper.sheet({ shadow: 22, rim: { color: 'rgba(170,150,255,0.5)', width: 4 * lens }, shade: { color: 'rgba(0,0,0,0.35)', width: 16 * lens } }, () => {
      paper.piece(roundPoly([{ x: MON.x0, y: MON.y0 }, { x: MON.x1, y: MON.y0 }, { x: MON.x1, y: MON.y1 }, { x: MON.x0, y: MON.y1 }], 34), '#2b2540', { seed: 951, tear: 1.2 });
    });
    g.save();
    g.beginPath();
    g.rect(SCR.x0, SCR.y0, SCR.x1 - SCR.x0, SCR.y1 - SCR.y0);
    g.clip();
    if (t < M.screenOn) this.drawStandby(g, t);
    else this.drawChat(g, t);
    // glass glare
    const gl = g.createLinearGradient(SCR.x0, SCR.y0, SCR.x1, SCR.y1);
    gl.addColorStop(0, 'rgba(255,255,255,0.08)');
    gl.addColorStop(0.35, 'rgba(255,255,255,0)');
    gl.addColorStop(0.62, 'rgba(255,255,255,0)');
    gl.addColorStop(0.7, 'rgba(255,255,255,0.05)');
    gl.addColorStop(0.75, 'rgba(255,255,255,0)');
    g.fillStyle = gl;
    g.fillRect(SCR.x0, SCR.y0, SCR.x1 - SCR.x0, SCR.y1 - SCR.y0);
    g.restore();
    // power led
    g.fillStyle = t < M.screenOn ? (Math.floor(t * 1.5) % 2 ? '#ffb000' : '#5a3a00') : '#3dff8a';
    g.beginPath(); g.arc(1780, 670, 9, 0, Math.PI * 2); g.fill();
  }

  private drawStandby(g: CanvasRenderingContext2D, t: number): void {
    g.fillStyle = '#060a1c';
    g.fillRect(SCR.x0, SCR.y0, SCR.x1 - SCR.x0, SCR.y1 - SCR.y0);
    const bx = 620 + Math.sin(t * 0.7) * 300, by = 120 + Math.cos(t * 0.9) * 180;
    g.fillStyle = '#1f6b5a';
    g.font = '150px Unifont';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('03:07', bx + 300, by);
    g.font = '44px Unifont';
    g.fillText('zzz...', bx + 300, by + 110);
    g.textAlign = 'left';
  }

  private drawChat(g: CanvasRenderingContext2D, t: number): void {
    const x0 = SCR.x0, y0 = SCR.y0, w = SCR.x1 - SCR.x0;
    g.fillStyle = '#17122b';
    g.fillRect(x0, y0, w, SCR.y1 - SCR.y0);
    // header
    g.fillStyle = '#5a2fd6';
    g.fillRect(x0, y0, w, 110);
    g.textBaseline = 'middle';
    g.fillStyle = '#fff';
    g.font = '58px Unifont';
    g.fillText('# TODA-LA-EMPRESA', x0 + 40, y0 + 42);
    g.font = '32px Unifont';
    g.fillStyle = '#d8ccff';
    g.fillText('48 miembros · 03:07', x0 + 44, y0 + 88);
    const sent = t >= M.send;
    const shift = sent ? 170 * easeInOut(clamp((t - M.send) / 0.35)) : 0;
    const bubbles: [string, string, string][] = [
      ['MARI CARMEN · RR. HH.', 'Recordad: cena el día 19', '#2c2350'],
      ['PACO · ALMACÉN', '¿Hay que llevar algo?', '#2c2350'],
      ['LUCÍA · CONTABILIDAD', 'Yo llevo el turrón', '#2c2350'],
    ];
    bubbles.forEach(([who, msg, col], i) => {
      const by = y0 + 150 + i * 135 - shift;
      g.fillStyle = col;
      g.fillRect(x0 + 40, by, 900, 115);
      g.fillStyle = ['#ffb000', '#3ef0ff', '#ff5fa8'][i];
      g.font = '30px Unifont';
      g.fillText(who, x0 + 64, by + 30);
      g.fillStyle = '#efeaff';
      g.font = '46px Unifont';
      g.fillText(msg, x0 + 64, by + 80);
    });
    // input box
    const iy = SCR.y1 - 130;
    g.fillStyle = '#0d0a1c';
    g.fillRect(x0, iy - 20, w, 150);
    g.fillStyle = '#271f45';
    g.fillRect(x0 + 30, iy, w - 60, 100);
    g.font = '56px Unifont';
    const typed = sent ? '' : this.typedAt(t);
    if (!typed && !sent) {
      g.fillStyle = '#6d6390';
      g.fillText('Escribe un mensaje...', x0 + 60, iy + 52);
    } else if (sent) {
      g.fillStyle = '#6d6390';
      g.fillText('Escribe un mensaje...', x0 + 60, iy + 52);
    }
    if (typed) {
      g.fillStyle = '#ffffff';
      g.fillText(typed, x0 + 60, iy + 52);
      if (Math.floor(t * 3) % 2 === 0) { g.fillStyle = '#b6ff3b'; g.fillRect(x0 + 64 + g.measureText(typed).width, iy + 22, 26, 60); }
      if (t >= M.ano) this.markAno(g, x0 + 60, iy + 52, t);
    }
    // the sent bubble
    if (sent) {
      const u = easeInOut(clamp((t - M.send) / 0.35));
      const bw = 1060, bx = SCR.x1 - 40 - bw, by = lerp(iy, y0 + 560, u);
      g.fillStyle = '#b6ff3b';
      g.fillRect(bx, by, bw, 130);
      g.fillStyle = '#120a24';
      g.font = '56px Unifont';
      g.fillText(TYPED, bx + 30, by + 58);
      this.markAno(g, bx + 30, by + 58, t);
      g.font = '30px Unifont';
      g.fillStyle = '#2f5a10';
      g.fillText('03:07 ✓✓', bx + bw - 190, by + 108);
      if (t >= M.read) {
        const n = Math.round(lerp(1, 48, easeInOut(ramp(t, M.read + 0.1, M.read + 1.4))));
        g.font = '44px Unifont';
        g.fillStyle = '#3ef0ff';
        g.fillText(`Leído por ${n}`, bx + 20, by + 180);
        const reacts: [string, number][] = [['😳', 12], ['😂', 31], ['💀', 5]];
        reacts.forEach(([e, c], i) => {
          const at = M.read + 0.5 + i * 0.3;
          if (t < at) return;
          const s = overshoot(clamp((t - at) / 0.25));
          g.save();
          g.translate(bx + 470 + i * 190, by + 175);
          g.scale(s, s);
          g.fillStyle = '#2c2350';
          g.fillRect(-80, -34, 170, 68);
          g.font = '44px "Noto Color Emoji", Unifont';
          g.fillText(e, -66, 2);
          g.font = '44px Unifont';
          g.fillStyle = '#fff';
          g.fillText(String(c), -6, 2);
          g.restore();
        });
      }
    }
  }

  private markAno(g: CanvasRenderingContext2D, x: number, y: number, t: number): void {
    const pre = g.measureText('Feliz ').width, wd = g.measureText('ano').width;
    const u = clamp((t - M.ano) / 0.3);
    g.save();
    g.strokeStyle = '#ff2050';
    g.lineWidth = 9;
    g.beginPath();
    g.ellipse(x + pre + wd / 2, y, wd / 2 + 26, 46, -0.05, 0, Math.PI * 2 * u);
    g.stroke();
    g.restore();
  }

  private drawBoard(t: number, lens: number, alarm: number): void {
    const { paper } = this, g = paper.context;
    // chassis
    paper.sheet({ shadow: 26, rim: { color: 'rgba(200,180,255,0.5)', width: 4 * lens }, shade: { color: 'rgba(0,0,0,0.4)', width: 18 * lens } }, () => {
      paper.piece(roundPoly([{ x: BOARD.x0, y: BOARD.y0 }, { x: BOARD.x1, y: BOARD.y0 }, { x: BOARD.x1, y: BOARD.y1 }, { x: BOARD.x0, y: BOARD.y1 }], 40), '#221b33', { seed: 960, tear: 1.2 });
    });
    // RGB underglow
    const shoutAmp = LINES.some(l => l.mode === 'shout' && t >= l.at && t < l.at + l.dur) ? 1 : 0;
    paper.layer(0.95, () => {
      const c = paper.context;
      for (const k of KEYS) {
        if (k.id === 'INTRO2') continue;
        const h = alarm ? 350 + Math.sin(t * 12) * 10 : (k.x / 2100) * 300 + t * 60;
        const l = alarm ? 45 + 15 * Math.abs(Math.sin(t * 6)) : 58;
        c.fillStyle = `hsl(${h % 360}, 100%, ${l}%)`;
        if (k.id === 'INTRO') { c.fillRect(k.x - 2, k.y - 2, k.w + 4, 2 * U + 4); continue; }
        c.fillRect(k.x - 2, k.y - 2, k.w + 4, k.h + 4);
      }
    }, 'screen', 'blur(10px)');
    // sockets
    g.fillStyle = '#0d0a16';
    for (const k of KEYS) {
      if (k.id === 'INTRO2' || k.id === 'INTRO') continue;
      g.fillRect(k.x + 14, k.y + 14, k.w - 28, k.h - 28);
    }
    // the Ñ socket: switch, stem and crumbs
    const hk = KEY['Ñ'];
    g.fillStyle = '#3b3352';
    g.fillRect(hk.x + 34, hk.y + 30, hk.w - 68, hk.h - 64);
    g.fillStyle = '#9b93b5';
    g.fillRect(hk.x + hk.w / 2 - 22, hk.y + 58, 44, 12);
    g.fillRect(hk.x + hk.w / 2 - 6, hk.y + 42, 12, 44);
    if (t < M.ene) {
      const jig = t > M.ene - 0.5 ? 4 : 0;
      for (let i = 0; i < 9; i++) {
        const cx = hk.x + 26 + hash(i * 5 + 50) * 88 + noise1(t * 30 + i, 2) * jig, cy = hk.y + 30 + hash(i * 5 + 51) * 80, r = 5 + hash(i * 3 + 52) * 6;
        g.fillStyle = i % 2 ? '#c98a3c' : '#e3a24a';
        g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx, cy - r * 0.8); g.lineTo(cx + r, cy + r * 0.2); g.lineTo(cx - r * 0.3, cy + r * 0.8); g.fill();
      }
    }
    if (t >= M.hole && t < M.wide + 1.5) {
      // dashed outline of the missing key
      g.save();
      g.setLineDash([16, 12]);
      g.lineDashOffset = -t * 60;
      g.strokeStyle = '#ff3df0';
      g.lineWidth = 6;
      g.strokeRect(hk.x + 9, hk.y + 9, hk.w - 18, hk.h - 18);
      g.restore();
      g.fillStyle = '#ff3df0';
      g.font = '120px Unifont';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(t * 5));
      g.fillText('?', hk.x + hk.w / 2, hk.y + hk.h / 2 - 6);
      g.globalAlpha = 1;
      g.textAlign = 'left';
    }
    // plain caps, row by row
    const charIds = new Set(Object.values(this.chars).map(c => c.key.id));
    for (const k of KEYS) {
      if (k.id === 'INTRO2' || charIds.has(k.id)) continue;
      const tapP = this.keyPress(k, t);
      const rattle = shoutAmp * Math.max(0, noise1(t * 18 + k.i * 1.7, 11)) * 0.55;
      const pose = { lift: 0, press: Math.max(tapP, rattle), squash: 0, tilt: 0, dx: 0 };
      drawPlainCap(paper, k, MODS.has(k.id) ? MOD : CREAM, pose, tapP);
    }
    // character caps (drawn after, so a hop rises over the row above)
    const order = ['ctrl', 'z', 'altgr', 'ene', 'intro', 'esc', 'supr'];
    const shake = (id: string) => (speaking(id, t)?.mode === 'shout' ? 1 : id === 'intro' && t >= M.noPulses && t < M.send + 0.5 ? 1.4 : 0);
    for (const id of order) {
      const c = this.chars[id];
      if (c.hidden) continue;
      this.drawCharCap(id, c, t, lens, shake(id));
    }
    // crumbs flying
    this.crumbs.draw((p, u) => {
      g.fillStyle = p.seed > 0.5 ? '#e3a24a' : '#c98a3c';
      g.globalAlpha = 1 - smoothstep(0.75, 1, u);
      const r = p.size;
      g.beginPath(); g.moveTo(p.x - r, p.y); g.lineTo(p.x, p.y - r * 0.8); g.lineTo(p.x + r, p.y + r * 0.2); g.lineTo(p.x - r * 0.3, p.y + r * 0.8); g.fill();
      g.globalAlpha = 1;
    });
    // screen light on the keys
    const on = t >= M.screenOn ? 1 : 0.25;
    paper.layer(0.4 * on, () => {
      const c = paper.context;
      const gr = c.createLinearGradient(0, BOARD.y0 - 50, 0, BOARD.y1);
      gr.addColorStop(0, 'rgba(140,190,255,0.8)');
      gr.addColorStop(1, 'rgba(140,190,255,0)');
      c.fillStyle = gr;
      c.fillRect(BOARD.x0, BOARD.y0 - 50, BOARD.x1 - BOARD.x0, BOARD.y1 - BOARD.y0 + 50);
    }, 'soft-light');
    this.drawGags(t);
  }

  private drawCharCap(id: string, c: CharKey, t: number, lens: number, shake: number): void {
    const { paper } = this, g = paper.context;
    const sh = capShape(c.key), pose = c.pose(t, shake), Mp = mapper(sh, pose), tint = c.tint;
    drawStem(paper, c.key, sh, pose.lift);
    if (pose.lift > 6) {
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.beginPath();
      g.ellipse(sh.bottom.x, sh.bottom.y - 20, c.key.w * 0.38, 22, 0, 0, Math.PI * 2);
      g.fill();
    }
    const tb = sh.topBox, fc = Mp({ x: tb.x + tb.w / 2, y: tb.y + tb.h * 0.56 });
    const s = Math.min(tb.w, tb.h * 1.1) * (id === 'intro' ? 1.05 : 1);
    paper.sheet({ shadow: 9, rim: { color: 'rgba(255,255,255,0.55)', width: 3.5 * lens }, shade: { color: 'rgba(25,8,45,0.35)', width: 10 * lens }, anchor: sh.bottom }, () => {
      if (id === 'supr') {
        // grey bun on top
        const b = Mp({ x: tb.x + tb.w / 2, y: tb.y - 30 });
        paper.blob(circle(b, 44, 0.9), '#b9b4c4', { seed: c.seed * 10 + 1, tear: 1.6 });
      }
      if (id === 'ctrl') {
        const a = Mp({ x: tb.x - 6, y: tb.y + 10 }), b = Mp({ x: tb.x + tb.w + 6, y: tb.y + 10 }), m = Mp({ x: tb.x + tb.w / 2, y: tb.y - 34 });
        paper.blob([a, { x: lerp(a.x, m.x, 0.5), y: m.y + 8 }, m, { x: lerp(m.x, b.x, 0.5), y: m.y + 8 }, b, Mp({ x: tb.x + tb.w / 2, y: tb.y + 30 })], '#2b1a33', { seed: c.seed * 10 + 2, tear: 1.4 });
      }
      paper.piece(sh.outer.map(Mp), tint.skirt, { seed: c.seed * 10 + 3, tear: 0.8 });
      const a = Mp({ x: 0, y: tb.y }), b = Mp({ x: 0, y: tb.y + tb.h });
      const grad = g.createLinearGradient(a.x, a.y, b.x, b.y);
      grad.addColorStop(0, tint.topHi);
      grad.addColorStop(1, tint.top);
      paper.piece(sh.top.map(Mp), grad, { seed: c.seed * 10 + 4, tear: 0.5, edge: false });
      if (id === 'ene') {
        // the tilde as a fringe curl
        const pts: V[] = [];
        for (let i = 0; i <= 12; i++) {
          const u = i / 12;
          pts.push(Mp({ x: tb.x - 8 + u * (tb.w + 16), y: tb.y - 26 - Math.sin(u * Math.PI * 2) * 18 }));
        }
        paper.ribbon(pts, u => 26 * Math.sin(Math.PI * Math.min(1, 0.08 + u * 0.9)), '#c0306f', { seed: c.seed * 10 + 5, tear: 1 });
      }
    });
    // legend
    g.save();
    const lp = Mp({ x: tb.x + 10, y: tb.y + 4 });
    g.translate(lp.x, lp.y);
    g.rotate(pose.tilt);
    g.fillStyle = tint.legend;
    g.textBaseline = 'top';
    g.font = `${id === 'ene' || id === 'z' ? 34 : 24}px Unifont`;
    g.fillText(id === 'intro' ? 'INTRO ↵' : id === 'altgr' ? 'ALT GR' : c.key.label, 0, 0);
    g.restore();
    // face
    g.save();
    g.translate(fc.x, fc.y);
    g.rotate(pose.tilt);
    g.translate(-fc.x, -fc.y);
    const f = c.face;
    const iris = { esc: '#2a7be0', supr: '#7a4fb0', intro: '#1d5a52', ene: '#3fbf6a', ctrl: '#8a5a14', z: '#555', altgr: '#222' }[id] ?? '#333';
    if (id === 'altgr') {
      drawFace(g, fc, s, { ...f, sleep: false, happy: 0, blink: 0, open: f.open }, { iris, lens, mouthY: 0.24 });
      // sunglasses over the eyes
      const ey = fc.y - s * 0.08;
      g.fillStyle = '#0d0a16';
      for (const side of [-1, 1]) {
        g.beginPath();
        g.moveTo(fc.x + side * s * 0.05, ey - s * 0.12); g.lineTo(fc.x + side * s * 0.36, ey - s * 0.12);
        g.lineTo(fc.x + side * s * 0.33, ey + s * 0.09); g.lineTo(fc.x + side * s * 0.08, ey + s * 0.1);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.7)';
        g.fillRect(fc.x + side * s * 0.25 - 4, ey - s * 0.09, 8, s * 0.06);
        g.fillStyle = '#0d0a16';
      }
      g.fillRect(fc.x - s * 0.06, ey - s * 0.1, s * 0.12, s * 0.035);
      // wink: one lens dips
      if (t >= M.altgr + 0.4 && t < M.altgr + 0.9) { g.fillStyle = '#3549b3'; g.fillRect(fc.x + s * 0.06, ey - s * 0.16, s * 0.32, s * 0.08); }
      // gold chain
      g.strokeStyle = '#ffd23f';
      g.lineWidth = 5 * lens;
      g.beginPath(); g.arc(fc.x, fc.y + s * 0.1, s * 0.38, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
    } else {
      drawFace(g, fc, s, f, { iris, lens, lashes: id === 'ene' || id === 'ctrl' || id === 'supr', eyeGap: id === 'intro' ? 0.22 : 0.2 });
    }
    if (id === 'supr') {
      g.strokeStyle = '#d9a93b';
      g.lineWidth = 4 * lens;
      const ey = fc.y - s * 0.08;
      for (const side of [-1, 1]) { g.beginPath(); g.arc(fc.x + side * s * 0.2, ey, s * 0.15, 0, Math.PI * 2); g.stroke(); }
      g.beginPath(); g.moveTo(fc.x - s * 0.05, ey); g.lineTo(fc.x + s * 0.05, ey); g.stroke();
      // rosy cheeks
      g.fillStyle = 'rgba(255,110,150,0.35)';
      for (const side of [-1, 1]) { g.beginPath(); g.ellipse(fc.x + side * s * 0.32, fc.y + s * 0.12, s * 0.07, s * 0.045, 0, 0, Math.PI * 2); g.fill(); }
    }
    if (id === 'intro') {
      // big moustache
      const my = fc.y + s * 0.11;
      g.fillStyle = '#e8e4ee';
      g.strokeStyle = '#1d1430';
      g.lineWidth = 2.5 * lens;
      for (const side of [-1, 1]) {
        g.beginPath();
        g.moveTo(fc.x, my - s * 0.03);
        g.quadraticCurveTo(fc.x + side * s * 0.16, my - s * 0.09, fc.x + side * s * 0.3, my + s * 0.03);
        g.quadraticCurveTo(fc.x + side * s * 0.18, my + s * 0.06, fc.x, my + s * 0.04);
        g.fill(); g.stroke();
      }
    }
    if (id === 'ctrl') {
      g.fillStyle = '#fff6ea';
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (0.18 + i * 0.107);
        g.beginPath(); g.arc(fc.x + Math.cos(a) * s * 0.5, fc.y - s * 0.05 + Math.sin(a) * s * 0.42, s * 0.04, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = 'rgba(255,90,130,0.35)';
      for (const side of [-1, 1]) { g.beginPath(); g.ellipse(fc.x + side * s * 0.33, fc.y + s * 0.1, s * 0.07, s * 0.045, 0, 0, Math.PI * 2); g.fill(); }
    }
    if (id === 'esc') {
      // sweat drop
      const d = (t * 1.3) % 1, sx = fc.x + s * 0.48, sy = fc.y - s * 0.3 + d * s * 0.35;
      g.fillStyle = '#9fe6ff';
      g.beginPath(); g.moveTo(sx, sy - 16); g.quadraticCurveTo(sx + 11, sy, sx, sy + 9); g.quadraticCurveTo(sx - 11, sy, sx, sy - 16); g.fill();
    }
    if (id === 'ene') {
      g.fillStyle = 'rgba(255,90,140,0.4)';
      for (const side of [-1, 1]) { g.beginPath(); g.ellipse(fc.x + side * s * 0.33, fc.y + s * 0.1, s * 0.07, s * 0.045, 0, 0, Math.PI * 2); g.fill(); }
      if (t < M.borro + 1) {
        for (let i = 0; i < 6; i++) {
          const cx = fc.x + (hash(i + 70) - 0.5) * s * 0.8, cy = fc.y + (hash(i + 80) - 0.5) * s * 0.5 - s * 0.25, r = 4 + hash(i + 90) * 4;
          g.fillStyle = '#d99a42';
          g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx, cy - r); g.lineTo(cx + r, cy + r * 0.3); g.fill();
        }
      }
      if (t >= M.smug + 0.5 && t < M.smug + 0.9) {
        // wink
        g.fillStyle = tint.top;
        g.fillRect(fc.x + s * 0.08, fc.y - s * 0.26, s * 0.25, s * 0.3);
        g.strokeStyle = '#1d1430'; g.lineWidth = 4 * lens;
        g.beginPath(); g.arc(fc.x + s * 0.2, fc.y - s * 0.08, s * 0.08, 1.15 * Math.PI, 1.85 * Math.PI); g.stroke();
      }
    }
    g.restore();
  }

  private drawGags(t: number): void {
    const g = this.paper.context;
    // Z snores
    const zk = center('Z');
    for (let i = 0; i < 3; i++) {
      const u = ((t * 0.6 + i / 3) % 1);
      g.globalAlpha = Math.sin(Math.PI * u);
      g.fillStyle = '#efe5cf';
      g.font = `${30 + u * 40}px Unifont`;
      g.fillText('z', zk.x + 30 + u * 70 + Math.sin(u * 8) * 10, zk.y - 50 - u * 150);
    }
    g.globalAlpha = 1;
    // Alt Gr's symbols
    if (t >= M.altgr - 0.2 && t < M.intro + 0.3) {
      const ak = center('ALT GR');
      ['@', '€', '#', '♥', '&'].forEach((s, i) => {
        const u = clamp((t - M.altgr - i * 0.22) / 1.6);
        if (u <= 0) return;
        const a = -Math.PI / 2 + (i - 2) * 0.45;
        g.globalAlpha = Math.sin(Math.PI * Math.min(1, u * 1.1));
        g.fillStyle = ['#3ef0ff', '#b6ff3b', '#ffd23f', '#ff3df0', '#ffffff'][i];
        g.font = '64px Unifont';
        g.textAlign = 'center';
        g.fillText(s, ak.x + Math.cos(a) * (60 + u * 170), ak.y - 40 + Math.sin(a) * (60 + u * 170));
        g.textAlign = 'left';
      });
      g.globalAlpha = 1;
    }
  }

  private drawHand(t: number, lens: number): void {
    const f = this.fingertip(t);
    if (!f.on) return;
    const { paper } = this, g = paper.context;
    const lift = f.hover * 55, F = { x: f.p.x, y: f.p.y + lift };
    // shadow on the keys
    g.save();
    g.fillStyle = `rgba(5,0,15,${0.35 - f.hover * 0.12})`;
    g.filter = 'blur(14px)';
    g.beginPath();
    g.ellipse(f.p.x + 70 + lift * 0.6, f.p.y + 230 + lift, 150, 230, -0.35, 0, Math.PI * 2);
    g.fill();
    g.restore();
    const skin = '#f2c3a0', sleeve = '#33407a';
    const ang = -0.38, dir = { x: Math.sin(-ang), y: Math.cos(-ang) };
    const at = (d: number, side: number): V => ({ x: F.x + dir.x * d + dir.y * side, y: F.y + dir.y * d - dir.x * side });
    paper.sheet({ shadow: 18, rim: { color: 'rgba(255,240,230,0.7)', width: 4 * lens }, shade: { color: 'rgba(80,20,40,0.35)', width: 16 * lens }, anchor: F }, () => {
      paper.tube([at(560, 30), at(1700, 120)], 250, 300, sleeve, { seed: 970, tear: 2 });
      paper.blob([at(170, -90), at(190, 40), at(260, 140), at(420, 150), at(560, 95), at(560, -80), at(430, -140), at(280, -130)], skin, { seed: 971, tear: 1.2 });
      paper.tube([at(250, -20), at(110, -8), at(10, 0)], 72, 62, skin, { seed: 972, tear: 1 });
      paper.tube([at(320, -125), at(240, -175), at(200, -150)], 66, 54, skin, { seed: 973, tear: 1 });
    });
    paper.sheet({ shadow: 0 }, () => {
      paper.tube([at(530, 30), at(640, 50)], 270, 270, '#26305f', { seed: 974, tear: 1.5 });
    });
    g.strokeStyle = 'rgba(120,50,40,0.45)';
    g.lineWidth = 4 * lens;
    for (const [d, s] of [[250, 40], [270, 100]] as [number, number][]) {
      const a = at(d, s), b = at(d + 30, s + 25);
      g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo((a.x + b.x) / 2 + 10, (a.y + b.y) / 2, b.x, b.y); g.stroke();
    }
    // fingernail
    const n0 = at(30, 0);
    g.fillStyle = '#ffe1d0';
    g.beginPath(); g.ellipse(n0.x, n0.y, 22, 28, ang, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(150,70,60,0.5)'; g.lineWidth = 3; g.stroke();
  }

  soundtrack(sampleRate: number): Stereo | null {
    return teclaSound(sampleRate, this.videoLength, {
      alarm: M.alarm, screenOn: M.screenOn, send: M.send, ene: M.ene, read: M.read, outro: M.outro, end: M.end,
      dialogs: DIALOGS.map(d => d.at), cuts: SHOTS.slice(1).filter(s => s.ease !== false).map(s => s.at), taps: TAPS.map(tp => tp.t),
    }, this.sound.cues);
  }
}

function circle(c: V, r: number, ry = 1): V[] {
  const out: V[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    out.push({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r * ry });
  }
  return out;
}
