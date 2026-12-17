import { Stage, type Stereo, clamp, easeInOut, envelope, grain, hash, lerp, ramp, smoothstep, vignette } from '../../src';
import { Arm } from './arm';
import { type Act, R2, TWO, anchor, machine, rays, skull, swallow, tiger, vanesa } from './cast';
import { audioCard, carCard } from './flash';
import env from './env.json';
import { DUR, LINES, hud } from './hud';
import { Ink } from './ink';
import { soundtrack } from './sound';

const at = (i: number): number => LINES[i].at, end = (i: number): number => at(i) + LINES[i].dur;
type Who = 'golondrina' | 'ancla' | 'calavera' | 'vanesa' | 'tigre';
const POS: Record<Who, [number, number]> = { golondrina: [-330, -600], tigre: [430, -620], vanesa: [0, 0], calavera: [-450, 550], ancla: [430, 535] };
interface Shot { t: number; x: number; y: number; z: number; x2?: number; y2?: number; z2?: number; card?: 'audio' | 'car'; roll?: number }
const SHOTS: Shot[] = [
  { t: 0, x: -165, y: -235, z: 0.83, z2: 0.87, roll: -0.03 },
  { t: at(1) - 0.08, x: -10, y: 10, z: 0.64, z2: 0.575 },
  { t: at(2) - 0.06, x: 420, y: 535, z: 1.16, z2: 1.24 },
  { t: at(2) + 2.05, x: 0, y: 0, z: 1, card: 'audio' },
  { t: at(3) - 0.07, x: -330, y: -600, z: 1.2, z2: 1.32, roll: 0.04 },
  { t: at(4) - 0.07, x: -440, y: 545, z: 1.28, z2: 1.36, roll: -0.03 },
  { t: at(4) + 1.45, x: 0, y: 0, z: 1, card: 'car' },
  { t: at(5) - 0.07, x: 0, y: 20, z: 1.36, z2: 1.48 },
  { t: at(6) - 0.07, x: 410, y: 515, z: 1.12, z2: 1.16 },
  { t: at(6) + 1.75, x: 430, y: -605, z: 1.28, z2: 1.4 },
  { t: at(7) - 0.1, x: 430, y: -595, z: 1.62, z2: 1.7 },
  { t: at(8) - 0.1, x: 60, y: 0, z: 0.64, x2: 60, y2: 30, z2: 0.72 },
  { t: at(9) - 0.08, x: 10, y: 30, z: 1.3, z2: 1.4, roll: 0.03 },
  { t: at(10) - 0.08, x: -235, y: 290, z: 0.9, x2: -215, y2: 285, z2: 0.95 },
  { t: at(10) + 1.55, x: -60, y: 165, z: 1.3, z2: 1.4 },
  { t: at(11) - 0.06, x: -165, y: -225, z: 0.82, z2: 0.87, roll: -0.03 },
  { t: at(11) + 1.12, x: -20, y: 110, z: 1.3, z2: 1.36, roll: 0.03 },
  { t: at(12) - 0.06, x: 0, y: 85, z: 1.28, z2: 1.36 },
  { t: at(13) - 0.1, x: -215, y: 290, z: 0.92, x2: -40, y2: 190, z2: 1.12 },
  { t: at(14) - 0.2, x: 0, y: -20, z: 0.64, y2: 0, z2: 0.585 },
];
const DRAW = [at(9) - 0.1, at(10) + 0.5, at(10) + 1.6, end(10) + 0.05]; // ribbon from–to, numeral from–to
const needle = (t: number): number => Math.max(envelope(t, at(8) + 0.7, at(8) + 0.85, DRAW[3], DRAW[3] + 0.15), envelope(t, DUR - 0.95, DUR - 0.85, DUR, DUR + 1));

/** Tattoos gossiping on an arm: will Vanesa be covered with a tiger? */
export class TintaScene extends Stage {
  private readonly k: Ink; private readonly arm = new Arm(Object.values(POS));
  constructor(canvas: HTMLCanvasElement) { super(canvas, { width: 1080, height: 1920, duration: DUR, preroll: 0 }); this.k = new Ink(this.ctx); }
  protected update(): void { /* stateless: everything derives from the time */ }
  soundtrack(sr: number): Stereo { return soundtrack(sr, this.videoLength, SHOTS.map(s => s.t), needle); }
  probe(): Record<string, unknown> { return { ...super.probe(), shot: SHOTS.filter(s => s.t <= this.time).length - 1, line: LINES.filter(l => l.at <= this.time).length - 1 }; }

  private act(who: Who, t: number, fear: number, look: [number, number]): Act {
    const i = LINES.findIndex(l => l.who === who && t >= l.at - 0.02 && t < l.at + l.dur), f = t * 30, n = Math.floor(f), e = env as number[], v = lerp(e[n] ?? 0, e[n + 1] ?? 0, f - n);
    const sh = LINES.reduce((m, l) => Math.max(m, l.who === who && l.mode === 'shout' ? envelope(t, l.at - 0.06, l.at + 0.06, l.at + l.dur, l.at + l.dur + 0.3) : 0), 0);
    const s = hash(who.length * 7.3), bl = (t * 0.42 + s * 2.4) % 1; // a blink every 2.4 s or so
    return { t: t + s * 10, open: i < 0 ? 0 : smoothstep(0.08, 0.95, v), shout: sh, fear, look, blink: bl > 0.95 && sh < 0.1 ? 1 : 0, mood: sh * 0.6 - fear };
  }

  protected draw(t: number, frame: number): void {
    const { ctx: c, k } = this; k.boil = Math.floor(frame / 4) % 6;
    const n = SHOTS.filter(s => s.t <= t + 1e-6).length - 1, s = SHOTS[n], next = SHOTS[n + 1]?.t ?? DUR, u = easeInOut(clamp((t - s.t) / (next - s.t))), since = t - s.t;
    const shout = LINES.reduce((m, l) => Math.max(m, l.mode === 'shout' ? envelope(t, l.at - 0.03, l.at + 0.05, l.at + 0.25, l.at + l.dur) : 0), 0);
    if (s.card) { (s.card === 'audio' ? audioCard : carCard)(k, t, since); this.finish(t, frame, since); return; }
    const on = needle(t), kick = Math.exp(-since * 11) * 0.07, z = lerp(s.z, s.z2 ?? s.z, u) * (1 + kick);
    const cx = lerp(s.x, s.x2 ?? s.x, u), cy = lerp(s.y, s.y2 ?? s.y, u), jx = Math.sin(t * 83) * shout * 7 + Math.sin(t * 170) * on * 1.6, jy = Math.cos(t * 71) * shout * 7;
    const scare = Math.max(shout * 0.7, envelope(t, at(8) + 0.6, at(8) + 1, at(10), at(10) + 0.8), envelope(t, at(13) + 1.2, at(13) + 1.5, DUR - 1.4, DUR - 1.1), ramp(t, DUR - 0.95, DUR - 0.8));
    c.save(); c.translate(540 + jx, 800 + jy); c.rotate((s.roll ?? 0) * (1 - u * 0.4)); c.scale(z, z); c.translate(-cx, -cy);
    this.arm.studio(c, t);
    const flex = 1 + Math.sin(t * 1.6) * 0.004 + shout * 0.006; c.scale(flex, 1);
    this.arm.base(c, scare);
    c.save(); c.globalAlpha = 0.9; this.arm.filler(k, t); c.restore();
    const ribbon = ramp(t, DRAW[0], DRAW[1]), two = ramp(t, DRAW[2], DRAW[3]), three = ramp(t, at(13) + 0.65, at(13) + 1.4);
    this.arm.sore(c, R2.x, R2.y, 230, ribbon * (1 - 0.45 * ramp(t, end(10), DUR)));
    // who everybody looks at
    const talker = [...LINES].reverse().find(l => t >= l.at - 0.1 && l.who !== 'narrador')?.who as Who ?? 'golondrina';
    const target: [number, number] = t > DUR - 1 ? [300, 400] : t > at(13) + 0.6 ? [130, 270] : t > at(8) + 0.5 && t < at(11) ? [R2.x, R2.y] : t > at(11) && t < at(12) ? [0, 60] : t > at(6) + 1.6 && t < at(8) ? POS.tigre : POS[talker];
    const look = (w: Who): [number, number] => { if (w === talker && !(t > at(8) + 0.4 && t < at(11)) && t < at(13) && !(w === 'golondrina' && t > at(11) && t < at(12))) return [Math.sin(t * 2.3) * 0.25, 0.05]; const d = [target[0] - POS[w][0], target[1] - POS[w][1]], l = Math.hypot(...d) || 1; return l < 2 ? [0, 0.2] : [d[0] / l, d[1] / l]; };
    const fear = envelope(t, at(8) + 0.55, at(8) + 0.8, at(10) - 0.1, at(10) + 0.5), last = ramp(t, DUR - 0.95, DUR - 0.8);
    const put = (w: Who, f: number, draw: (a: Act) => void, r: number): void => {
      const a = this.act(w, t, Math.max(f, last), look(w)), trem = a.fear * 3.5, sq = a.open * 0.03 + a.shout * 0.04 * Math.abs(Math.sin(t * 17));
      k.at(POS[w][0] + Math.sin(t * 61 + r) * trem, POS[w][1] + Math.cos(t * 67 + r) * trem - a.open * 9, Math.sin(t * 1.9 + r) * 0.022 + a.shout * Math.sin(t * 31) * 0.018, 1 - sq * 0.5 + a.shout * 0.05, 1 + sq + a.shout * 0.05, () => { rays(k, r, r + 120, a.shout, r); draw(a); });
    };
    const cute = envelope(t, at(7) - 0.12, at(7), at(9), at(9) + 0.3), name = envelope(t, at(6) + 2.7, at(6) + 2.95, at(7) - 0.2, at(7) - 0.05);
    put('golondrina', fear * 0.8, a => swallow(k, a), 340);
    put('tigre', 0, a => tiger(k, a, cute, name), 270);
    put('ancla', fear * 0.8, a => anchor(k, a), 330);
    put('calavera', fear * 0.6, a => skull(k, a), 290);
    put('vanesa', Math.max(fear, envelope(t, at(5) - 0.1, at(5), end(5), at(6)) * 0.4, ramp(t, at(13) + 1.2, at(13) + 1.4) * 0.9), a => vanesa(k, a, { ribbon, two, three, tears: Math.max(envelope(t, at(5) - 0.1, at(5) + 0.3, at(6), at(6) + 0.2), envelope(t, at(9), at(9) + 0.2, at(10), at(10) + 0.4)) }), 305);
    this.arm.over(k, t, scare);
    this.hand(t, ribbon, two, on);
    c.restore(); this.finish(t, frame, since);
  }

  private hand(t: number, ribbon: number, two: number, on: number): void {
    const k = this.k, back = ramp(t, DUR - 1.05, DUR - 0.7), away = ramp(t, DRAW[3] + 0.1, DRAW[3] + 0.5);
    if (t < at(8) || (away >= 1 && back <= 0)) return;
    let x: number, y: number;
    if (back > 0) { x = lerp(900, 230, easeInOut(back)); y = lerp(900, 300, easeInOut(back)); }
    else {
      const come = easeInOut(ramp(t, at(8) + 0.1, at(8) + 1)), near = easeInOut(ramp(t, at(9) - 0.45, at(9) - 0.1)), q = ribbon * 6.283 * 1.5;
      x = lerp(lerp(950, 290, come), R2.x + (ribbon > 0 && ribbon < 1 ? Math.cos(q) * 92 : 0), near); y = lerp(lerp(900, 330, come), R2.y + (ribbon > 0 && ribbon < 1 ? Math.sin(q) * 46 : 0), near);
      if (two > 0) { const m = (TWO.length - 1) * two, i = Math.min(TWO.length - 2, Math.floor(m)); x = R2.x + lerp(TWO[i][0], TWO[i + 1][0], m - i); y = R2.y + lerp(TWO[i][1], TWO[i + 1][1], m - i); }
      x += away * 900; y += away * 700;
    }
    k.at(x, y, 0.5, 0.82, 0.82, () => machine(k, t, on));
  }

  private finish(t: number, frame: number, since: number): void {
    const c = this.ctx; vignette(c, [44, 10, 20], 0.42);
    const f = Math.max(since < 0.12 && t > 0.3 ? 0.5 * (1 - since / 0.12) : 0, envelope(t, at(11) - 0.04, at(11), at(11) + 0.02, at(11) + 0.22) * 0.7);
    if (f > 0) { c.fillStyle = `rgba(255,240,214,${f})`; c.fillRect(0, 0, 1080, 1920); }
    grain(c, frame, 0.06); hud(this.k, t);
  }
}
