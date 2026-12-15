import { type Stereo, Stage, type V, clamp, easeInOut, grain, hash, lerp, noise1, vignette, wash } from '../../src';
import { baul, bailaora, cheese, dress, kike, manolo, manoloSide, petra } from './cast';
import { C, Kit, eo, pop, ring, rr } from './kit';
import { belt, hall, lapCase, rays, sky, taxi, terminal, type View } from './set';
import { soundtrack } from './sound';
import { DURATION, GILL, LINES, board, header, loud, porthole, stamp } from './ui';

const W = 1080, H = 1920, TAU = Math.PI * 2;
const at = LINES.map(l => l.at), SCROLL = 62;
/** Cuts fall a breath before each line. */
const EMPTY = at[8] + 1.5, OPEN = at[7] - 0.28;
const CUTS = [0, at[1] - 0.06, at[2] - 0.05, at[3] - 0.05, at[4] - 0.05, at[5] - 0.05, at[6] - 0.12, at[8] - 0.08, EMPTY, at[9] - 0.06, at[10] - 0.08, at[11] - 0.14];

interface Cam { x: number; y: number; z: number; roll?: number }

/** "La cinta": a suitcase is left for her double on baggage belt 3. The whole film is a function of time. */
export class CintaScene extends Stage {
  private readonly k: Kit;
  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: DURATION, width: W, height: H, fps: 30, preroll: 0 });
    this.k = new Kit(this.paper);
  }
  protected update(): void {}
  soundtrack(sr: number): Stereo { return soundtrack(sr, this.videoLength, CUTS, OPEN); }
  probe(): Record<string, unknown> { return { ...super.probe(), shot: this.shot(this.time) }; }
  private shot(t: number): number { let i = 0; while (i + 1 < CUTS.length && t >= CUTS[i + 1]) i++; return i; }

  /** Draw in a parallax layer seen by `cam`. */
  private layer(cam: Cam, depth: number, t: number, draw: (v: View) => void): void {
    const c = this.ctx, z = cam.z, half = W / 2 / z + 60;
    c.save(); c.translate(W / 2, H / 2); c.rotate(cam.roll ?? 0); c.scale(z, z); c.translate(-cam.x * depth, -cam.y);
    draw({ from: cam.x * depth - half, to: cam.x * depth + half, t });
    c.restore();
  }
  /** The terminal, with the cast riding at `cam.x` = SCROLL·t so the world slides behind them. */
  private airport(cam: Cam, t: number, o: { sign?: number; jet?: V; cast: (v: View) => void; behind?: () => void; stopped?: boolean }): void {
    const j = o.jet ?? { x: -2000, y: 0 };
    this.layer(cam, 0.25, t, v => terminal(this.k, v, cam.x * 0.25 + j.x, j.y));
    this.layer(cam, 0.8, t, v => hall(this.k, v, cam.x * 0.8 + (o.sign ?? 0)));
    if (o.behind) this.layer(cam, 1, t, o.behind);
    this.layer(cam, 1, t, v => belt(this.k, v, o.stopped ? 0 : SCROLL * t));
    this.layer(cam, 1, t, o.cast);
  }

  protected draw(t: number, frame: number): void {
    const k = this.k, c = this.ctx, s = this.shot(t), u = t - CUTS[s], x = SCROLL * t, v = loud(t), end = (CUTS[s + 1] ?? DURATION) - CUTS[s], p = clamp(u / end);
    const shake = (a: number, f = 24): V => ({ x: noise1(t * f, 3) * a, y: noise1(t * f, 9) * a });
    const bob = (f: number, ph = 0): number => Math.sin(t * f + ph);
    const jolt = Math.exp(-u * 9); // every cut lands with a little push-in
    this.paper.light = { x: 0.5, y: 0.85 };
    this.paper.shadowColor = 'rgba(24, 12, 40, 0.42)';

    if (s === 0) { // the scream; behind her, he walks off hand in handle with the other one
      const q = shake(9 * v), cam = { x: x + q.x, y: -152 + q.y, z: lerp(1.46, 1.58, eo(p)) + jolt * 0.12, roll: -0.02 };
      this.airport(cam, t, {
        sign: 900, behind: () => {
          const mx = x + lerp(135, 320, p), ph = t * 8;
          petra(k, { t, x: mx - 92, y: -60 - Math.abs(Math.sin(ph)) * 4, s: 0.4, rot: 0.2, other: true, mood: 'smug', look: { x: -0.7, y: 0 }, lid: 0.42, handle: 130, roll: t * 12 });
          manoloSide(k, { t, x: mx + 20, y: -30, s: 0.5, phase: ph, happy: true, hold: { x: -150, y: -470 } });
        },
        cast: () => petra(k, {
          t, x: x - 105, y: 22, s: 1.02, rot: bob(31) * 0.012 * v - 0.03, squash: -0.05 * v + ring(u, 26, 7) * 0.12, mood: 'shout', open: 0.35 + v * 0.75, brow: -0.25, lid: 0.02, look: { x: 0.75, y: -0.1 }, tears: 1,
          armL: { x: -222, y: -330 + bob(22) * 12 }, handL: 'open', armR: { x: 232, y: -400 + bob(18) * 10 }, handR: 'point', bendR: -20, bendL: 46,
        }),
      });
      stamp(k, ['¡¡CON OTRA!!'], 730, 400, t - (at[0] + 0.98), 0.09, C.red, C.cream, 92);
    } else if (s === 1) { // wide: one lonely case going round
      const cam = { x, y: -60, z: lerp(0.8, 0.92, easeInOut(p)) };
      this.airport({ ...cam, y: -235 / cam.z }, t, {
        sign: -20, jet: { x: lerp(-560, 620, p), y: lerp(-420, -900, p) },
        cast: () => {
          petra(k, { t, x: x + lerp(-330, 120, easeInOut(p)), y: 22, s: 0.95, rot: Math.sin(u * 9) * 0.015, mood: 'sad', lid: 0.3, look: { x: Math.sin(u * 2.4) * 0.8, y: 0.2 }, tears: 0.7, roll: 0, armL: { x: -176, y: -96 }, armR: { x: 176, y: -96 }, handL: 'fist', handR: 'fist', squash: 0.02 + bob(3) * 0.012 });
          // a tumbleweed, because of course
          const tx = x + lerp(620, -760, p), ty = 250 - Math.abs(Math.sin(u * 4.4)) * 120;
          k.at(tx, ty, -u * 6, 1, 1, () => { for (let i = 0; i < 15; i++) { const a = i * 1.1, r = 64; k.line([0, 1, 2, 3].map(j => ({ x: Math.cos(a + j * 1.5) * r * (0.55 + hash(i * 4 + j) * 0.45), y: Math.sin(a + j * 1.5) * r * (0.55 + hash(i * 4 + j + 9) * 0.45) })), i % 3 ? '#8a5a2b' : '#c98548', 5); } });
        },
      });
      stamp(k, ['VUELTA Nº 40'], 800, 700, u - 1.5, 0.07, C.teal, C.cream, 58);
    } else if (s === 2) this.compare(t, u, v);
    else if (s === 3) { // the trunk whispers; the flashback opens in an aeroplane window
      const cam = { x: x + lerp(-20, 10, p), y: -205, z: 1.12 + p * 0.05 };
      this.airport(cam, t, {
        sign: 1400, cast: () => {
          petra(k, { t, x: x + 262, y: 22, s: 0.98, rot: -0.07, mood: 'sad', lid: 0.06 + 0.1 * (1 - p), look: { x: -0.9, y: 0.1 }, tears: u > 1.6 ? 0.8 : 0, armL: { x: -120, y: -150 }, armR: { x: 118, y: -146 }, bendL: -34, bendR: 34 });
          baul(k, { t, x: x - 205, y: 22, s: 1.02, rot: 0.07 + bob(5) * 0.008, squash: -0.03 * v, mood: 'smug', lid: 0.34, brow: 0.2, look: { x: u < 1.3 ? 0.85 : 0.1, y: u < 1.3 ? 0 : -0.8 }, open: v * 0.85, armR: { x: 158, y: -196 + bob(9) * 5 }, handR: 'open', bendR: 60, armL: { x: -206, y: -86 }, handL: 'fist' });
        },
      });
      porthole(k, 540, 560, 560, 420, u - 0.25, () => {
        sky(k, 0, 0, [[0, '#f0603a'], [1, '#f0603a']]);
        const g = k.c.createLinearGradient(0, -220, 0, 220); g.addColorStop(0, '#f2b134'); g.addColorStop(1, '#f0603a'); k.c.fillStyle = g; k.c.fillRect(-300, -230, 600, 460);
        rays(k, 60, 60, 600, 14, t * 0.2, '#fff1d6', 0.25);
        k.seed(50); k.s(rr(-320, 150, 640, 100, 0), '#7d2b33');
        const ph = t * 7, mx = lerp(-30, 90, p);
        petra(k, { t, x: mx - 112, y: 172 - Math.abs(Math.sin(ph)) * 5, s: 0.38, rot: 0.12, other: true, mood: 'smug', look: { x: 0.8, y: -0.5 }, lid: 0.3, handle: 120, roll: t * 12 });
        manoloSide(k, { t, x: mx + 50, y: 166, s: 0.345, phase: ph, happy: true, hold: { x: -290, y: -600 } });
        for (let i = 0; i < 4; i++) { const h = (t * 0.6 + i / 4) % 1, hx = -60 + Math.sin(h * 6 + i * 2) * 60, hy = 60 - h * 250, hs = 0.5 + 0.5 * Math.sin(h * Math.PI); this.heart(mx + hx * 1.1, hy, hs * 0.9); }
      });
    } else if (s === 4) { // Kike rubs it in
      const low = u > 1.62, cam = low ? { x: x - 60, y: -100, z: 2.3 + (u - 1.62) * 0.1 } : { x: x + 20, y: -160, z: 1.5 + p * 0.06 };
      this.airport(cam, t, {
        sign: 1400, cast: () => {
          if (!low) kike(k, { t, x: x + 10, y: 22, s: 1.02, rot: bob(4) * 0.03, squash: -0.035 * v, mood: 'smug', lid: 0.36, brow: 0.15, look: { x: -0.6, y: 0.05 }, open: v * 0.9, armR: { x: 226, y: -330 + bob(7) * 14 }, handR: 'open', armL: { x: -214, y: -316 - bob(7) * 14 }, handL: 'open' });
          else { const sq = Math.sin(t * 16); petra(k, { t, x, y: 22 + Math.abs(sq) * 3, s: 1, rot: sq * 0.022, mood: 'sad', lid: 0.1, look: { x: -0.3, y: 0.95 }, roll: t * 7 });
            for (let i = 0; i < 3; i++) { const a = -2.6 + i * 0.4, r = 40 + (t * 5 % 1) * 12; k.line([{ x: x - 108 + Math.cos(a) * r, y: -6 + Math.sin(a) * r }, { x: x - 108 + Math.cos(a) * (r + 24), y: -6 + Math.sin(a) * (r + 24) }], C.mustard, 7); } }
        },
      });
      if (low) stamp(k, ['¡ÑIIIC!'], 330 + bob(40) * 4, 800, u - 1.7, -0.14, C.mustard, C.ink, 104);
      else stamp(k, ['MODELO NUEVO'], 720, 400, u - 0.75, 0.07, C.red, C.cream, 62);
    } else if (s === 5) { // fifteen years
      const q = shake(8 * v), cam = { x: x + q.x, y: lerp(-165, -185, p) + q.y, z: lerp(1.36, 1.62, easeInOut(p)), roll: lerp(0.02, -0.03, p) };
      const b2 = u > 1.45;
      this.airport(cam, t, { sign: -1500, cast: () => petra(k, {
        t, x, y: 22, s: 1, rot: bob(27) * 0.014 * v, squash: -0.05 * v + ring(u, 24, 7) * 0.1, mood: 'shout', open: 0.2 + v * 0.8, brow: b2 ? -0.3 : 0.28, lid: 0.04, look: b2 ? { x: 0.2, y: -0.85 } : { x: 0, y: 0 }, tears: 1.1,
        armL: b2 ? { x: -150, y: -520 + bob(16) * 8 } : { x: -225, y: -300 + bob(20) * 22 }, armR: b2 ? { x: 150, y: -520 + bob(16, 1) * 8 } : { x: 225, y: -300 - bob(20) * 22 }, handL: b2 ? 'point' : 'open', handR: b2 ? 'point' : 'open', bendL: b2 ? -90 : 40, bendR: b2 ? 90 : -40,
      }) });
      stamp(k, ['15 AÑOS', 'JUNTOS'], 250, 440, u - 0.75, -0.12, C.teal, C.cream, 70);
    } else if (s === 6) this.cab(t, u, v);
    else if (s === 7) { // he runs back, shedding cheese
      const fx = t * 1150, cam = { x: fx, y: -330, z: 1.0, roll: -0.04 }, ph = t * 20;
      this.airport(cam, t, { sign: 2400, stopped: true, cast: () => {
        k.c.save(); k.c.globalAlpha = 0.5; for (let i = 0; i < 16; i++) { const yy = -900 + hash(i + 4) * 1100, xx = fx + 700 - ((t * 2600 + hash(i) * 1700) % 1700); k.line([{ x: xx, y: yy }, { x: xx + 170 + hash(i + 7) * 180, y: yy }], C.cream, 7); } k.c.restore();
        for (let i = 0; i < 9; i++) { const a = (t * 1.5 + i / 9) % 1; cheese(k, fx - 140 - a * 620, -150 - Math.sin(a * Math.PI) * (120 + hash(i) * 260) + a * 110, t * 9 + i, 0.8, i); }
        petra(k, { t, x: fx - 250, y: -60 - Math.abs(Math.sin(ph)) * 30, s: 0.74, rot: 0.5 + Math.sin(ph) * 0.05, other: true, mood: 'shout', open: 0.6, brow: 0.2, lid: 0, look: { x: 0.6, y: 0 }, handle: 90 });
        manoloSide(k, { t, x: fx + 90, y: 60, s: 1.0, phase: ph, run: 1, open: 0.7, hold: { x: -140, y: -478 - Math.abs(Math.sin(ph)) * 30 } });
      } });
    } else if (s === 8) { // empty
      const cam = { x: 5000, y: -250, z: lerp(0.86, 0.96, eo(p)) };
      this.airport({ ...cam, y: -225 / cam.z }, t, { sign: 0, cast: () => {
        k.seed(60); // only her bow is left behind
        const bx = 4760 + SCROLL * u * 1.4;
        k.at(bx, 6, 0.12, 0.8, 0.8, () => k.sheet(() => { for (const d of [-1, 1]) { k.blob([{ x: 0, y: 0 }, { x: d * 62, y: -48 }, { x: d * 116, y: -30 }, { x: d * 104, y: 22 }, { x: d * 50, y: 26 }], C.red); k.blob([{ x: d * 30, y: -4 }, { x: d * 70, y: -22 }, { x: d * 92, y: -6 }, { x: d * 64, y: 10 }], C.deep); } k.s(rr(-20, -24, 40, 46, 13), '#ee4a4a'); }));
      } });
      c.save(); const g = c.createRadialGradient(500, 1120, 120, 500, 1000, 1000); g.addColorStop(0, 'rgba(10,10,40,0)'); g.addColorStop(1, 'rgba(10,10,40,0.62)'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore();
    } else if (s === 9) { // "Petra! Where is my Petra!?"
      const q = shake(10 * v), cam = { x: 5000 + q.x, y: -250 + q.y, z: 1.12 + p * 0.1 };
      this.airport(cam, t, { sign: 1500, stopped: true, behind: () => manolo(k, { t, x: 5000, y: -330 + (1 - pop(u / 0.5)) * 420, s: 1.02, squash: -0.02 * v, rot: bob(13) * 0.02 * v, mood: 'shout', open: 0.2 + v * 0.8, brow: -0.3, lid: 0.02, look: { x: Math.sin(u * 5) * 0.7, y: 0.15 }, hat: 1 - 0.14 * v, armL: { x: -330, y: -210 + bob(17) * 16 }, armR: { x: 330, y: -210 - bob(17) * 16 }, bendL: 70, bendR: -70 }),
        cast: () => {} });
    } else if (s === 10) { // the trunk delivers it
      const cam = { x: 5000, y: -240, z: 1.12 + p * 0.06 }, late = u > 1.35;
      this.airport(cam, t, { sign: 1500, stopped: true, behind: () => manolo(k, { t, x: 5205, y: -335, s: 0.84, mood: late ? 'shout' : 'sad', open: late ? 0.7 : 0.1, brow: -0.2, lid: late ? 0 : 0.2, look: { x: late ? 0 : -0.9, y: late ? 0 : 0.6 }, rot: -0.05, hat: late ? 1 - 0.2 * pop((u - 1.35) / 0.4) : 1, armL: { x: -120, y: 60 }, armR: late ? { x: 130, y: -230 } : { x: 150, y: 250 }, bendL: 40, bendR: late ? -120 : -60 }),
        cast: () => baul(k, { t, x: 4808, y: 22, s: 1.06, rot: -0.03 + bob(4) * 0.012, squash: -0.04 * v, mood: 'smug', lid: 0.4, brow: -0.1, look: { x: u < 1.1 ? 0.9 : -0.2, y: -0.2 }, open: v * 0.9, armL: { x: -205, y: -398 + bob(8) * 7 }, handL: 'point', bendL: -84, armR: { x: 186, y: -84 }, handR: 'fist' }) });
      if (late) stamp(k, ['¡ZAS!'], 800, 415, u - 1.4, 0.12, C.red, C.cream, 108);
    } else this.finale(t, u, v);

    if (s !== 11) {
      c.save(); c.globalCompositeOperation = 'multiply'; const g = c.createLinearGradient(0, 0, 0, 420); g.addColorStop(0, 'rgba(20,20,60,0.55)'); g.addColorStop(1, 'rgba(20,20,60,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 420); c.restore();
    }
    vignette(c, [30, 10, 40], 0.4);
    grain(c, frame, 0.07);
    header(k, t, s === 11 ? clamp(u / 0.3) : 0);
    board(k, t);
    if (s && u < 0.1) wash(c, '#fff1d6', 0.5 * (1 - u / 0.1));
  }

  private heart(x: number, y: number, s: number): void {
    const k = this.k;
    k.at(x, y, 0, s, s, () => { const c = k.c; c.fillStyle = C.red; c.beginPath(); c.moveTo(0, 26); c.bezierCurveTo(-52, -8, -26, -44, 0, -16); c.bezierCurveTo(26, -44, 52, -8, 0, 26); c.fill(); });
  }

  /** "Spot the difference": a puzzle page with Petra and her double. */
  private compare(t: number, u: number, v: number): void {
    const k = this.k, c = this.ctx, b = u > 0.16 ? pop((u - 0.16) / 0.5) : 0;
    sky(k, W, H, [[0, '#f2b134'], [1, '#f08a3a']]);
    rays(k, 540, 820, 1500, 22, t * 0.12, '#fff1d6', 0.28);
    for (const [i, d] of [-1, 1].entries()) {
      k.seed(300 + i * 40);
      k.at(540 + d * 252, 800 + (i ? (1 - b) * 900 : 0), d * 0.025, 1, 1, () => {
        k.sheet(() => { k.s(rr(-238, -410, 476, 800, 26), C.cream); k.s(rr(-216, -388, 432, 690, 16), i ? '#f58f8f' : C.aqua); }, { shadow: 16 });
        k.text(i ? 'LA OTRA' : 'PETRA', 0, 346, `bold 66px ${GILL}`, i ? C.red : C.night);
      });
    }
    petra(k, { t, x: 288, y: 1080, s: 1.02, rot: Math.sin(t * 24) * 0.01 * v - 0.025, squash: -0.04 * v, mood: 'sad', brow: 0.3, lid: 0.12, look: { x: 0.95, y: 0 }, open: 0.1 + v * 0.8, tears: 0.7, armR: { x: 206, y: -300 }, handR: 'point', armL: { x: -160, y: -110 }, handL: 'fist', bendL: 24 });
    if (u > 0.16) petra(k, { t, x: 792, y: 1080 + (1 - b) * 900, s: 1.02, rot: 0.025, other: true, mood: 'smug', lid: 0.42, look: { x: -0.7, y: 0 }, brow: 0.1, roll: t * 3, armR: { x: 130, y: -120 }, bendR: 60, handR: 'fist' });
    if (b > 0.5) for (let i = 0; i < 4; i++) { const a = Math.max(0, Math.sin(t * 5 + i * 1.7)), x = [630, 960, 940, 640][i], y = [520, 560, 900, 830][i]; c.fillStyle = '#fff'; c.beginPath(); for (let j = 0; j < 8; j++) { const r = (j % 2 ? 7 : 34) * a, g = j * Math.PI / 4; c.lineTo(x + Math.cos(g) * r, y + Math.sin(g) * r); } c.fill(); }
    stamp(k, ['7 DIFERENCIAS: ¡CERO!'], 540, 388, u - 1.35, -0.03, C.red, C.cream, 78);
  }

  /** In the taxi he opens the wrong case. */
  private cab(t: number, u: number, v: number): void {
    const k = this.k, c = this.ctx, o = t - OPEN, boom = o > 0, zip = clamp((o + 0.62) / 0.62), q = boom ? Math.exp(-o * 5) * 16 : 0, talk = t > at[7];
    c.save(); c.translate(540 + noise1(t * 26, 1) * (q + 1.5), 960 + noise1(t * 26, 2) * (q + 2)); const z = 1 + (boom ? 0.06 + 0.04 * clamp(o / 2) : 0.05 * u / 3); c.scale(z, z); c.translate(-540, -960);
    taxi(k, t);
    manolo(k, boom ? { t, x: 540, y: 880, s: 1.08, squash: -0.06 * Math.exp(-o * 6) - 0.02 * v, rot: Math.sin(t * 15) * 0.015 * v, mood: 'shout', open: talk ? 0.15 + v * 0.85 : 0.5, brow: -0.25, lid: 0, look: { x: Math.sin(o * 4) * 0.5, y: 0.35 }, hat: clamp(1 - o / 0.35), dress: o > 0.85 ? (o - 0.85) / 0.4 : 0, armL: { x: -330, y: -40 + Math.sin(t * 17) * 18 }, armR: { x: 330, y: -40 - Math.sin(t * 17) * 18 }, bendL: 70, bendR: -70 }
      : { t, x: 540, y: 880, s: 1.08, rot: Math.sin(t * 2.4) * 0.02, mood: 'happy', lid: 0.24, brow: 0.05, look: { x: lerp(-0.4, 0.5, zip), y: 0.8 }, open: 0, armL: { x: -180, y: 250 }, armR: { x: lerp(-120, 210, zip), y: 252 }, bendL: 60, bendR: -40 });
    k.seed(450);
    k.sheet(() => { for (const d of [-1, 1]) k.blob([{ x: 540 + d * 20, y: 1290 }, { x: 540 + d * 290, y: 1270 }, { x: 540 + d * 350, y: 1600 }, { x: 540 + d * 330, y: 2050 }, { x: 540 + d * 60, y: 2050 }], '#e6c88e'); }, { shade: 16, rim: '#fff0c0', rimW: 6 });
    const lid = boom ? pop(o / 0.4) : 0;
    if (boom) { k.at(540, 1150, 0, 1.05, pop(o / 0.5) * 1.05, () => { k.at(-150, -20, -0.14, 0.9, 0.9, () => dress(k, t)); for (let i = 0; i < 5; i++) cheese(k, -30 + i * 72, -34 - (i % 2) * 34, i, 0.9, i); }); }
    lapCase(k, 540, 1150, lid);
    if (boom) for (let i = 0; i < 12; i++) { // twelve cheeses, counted
      const a = o - i * 0.075; if (a < 0) continue;
      const vx = (i % 2 ? 1 : -1) * (170 + hash(i + 2) * 420), vy = -1500 - hash(i + 8) * 500;
      cheese(k, 540 + vx * a, 1130 + vy * a + 1250 * a * a, a * (5 + hash(i) * 6) * (i % 2 ? 1 : -1), 1 + hash(i + 3) * 0.35, i);
    }
    c.restore();
    if (!boom && u > 1.6) stamp(k, ['RIIIIS…'], 760, 1010, t - (OPEN - 0.6), -0.1, C.mustard, C.ink, 64);
    if (boom && o < 0.12) wash(c, '#fff1d6', 0.8 * (1 - o / 0.12));
  }

  /** Petra on tour: the shot freezes into a travel poster. */
  private finale(t: number, u: number, v: number): void {
    const k = this.k, c = this.ctx, f = eo(clamp((t - at[12] + 0.35) / 0.5)), talk = t < at[12] - 0.2;
    sky(k, W, H, [[0, '#0f6b70'], [0.28, '#58b7ab'], [0.46, '#ffd27a'], [0.62, '#f0603a'], [1, '#d92b34']]);
    rays(k, 540, 900, 1700, 20, t * 0.16, '#fff1d6', 0.24);
    k.seed(400);
    const z = 1.06 - f * 0.1 + Math.exp(-u * 7) * 0.12;
    c.save(); c.translate(540, 1000); c.scale(z, z); c.translate(-540, -1000);
    k.s(Array.from({ length: 40 }, (_, i) => ({ x: 540 + Math.cos(i / 40 * TAU) * 330, y: 840 + Math.sin(i / 40 * TAU) * 330 })), '#fff1c4');
    k.s(Array.from({ length: 40 }, (_, i) => ({ x: 540 + Math.cos(i / 40 * TAU) * 286, y: 840 + Math.sin(i / 40 * TAU) * 286 })), '#ffd25a');
    c.save(); c.translate(lerp(60, 840, clamp(u / 4.6)), lerp(700, 505, clamp(u / 4.6))); c.scale(0.85, 0.85); c.translate(0, 0); this.jetAt(); c.restore();
    k.s([{ x: -80, y: 1150 }, { x: 1160, y: 1150 }, { x: 1160, y: 2100 }, { x: -80, y: 2100 }], '#5a1530');
    k.s([{ x: 380, y: 1150 }, { x: 700, y: 1150 }, { x: 1200, y: 2100 }, { x: -120, y: 2100 }], '#741c3a');
    for (let i = 0; i < 5; i++) { const a = (i / 5 + t * 0.35) % 1, yy = 1150 + a * a * 900; k.s(rr(540 - 8 - a * 26, yy, 16 + a * 52, 20 + a * 120, 3), C.mustard); }
    bailaora(k, { t, x: 285, y: 1235, s: 0.9 });
    const hop = Math.abs(Math.sin(t * 8.4));
    petra(k, { t, x: 735, y: 1225 - hop * 34, s: 1.12, rot: Math.sin(t * 8.4) * 0.07, squash: 0.05 * (1 - hop) - 0.03 * v, star: true, bow: false, mood: 'happy', open: talk ? v * 0.95 : 0.28, lid: t > at[12] + 0.2 && t < at[12] + 1.6 ? 0.12 : 0.2, brow: 0.12, look: { x: f > 0.5 ? 0 : -0.4, y: 0 }, armL: { x: -206, y: -470 + Math.sin(t * 9) * 22 }, armR: { x: 206, y: -500 - Math.sin(t * 9) * 22 }, bendL: 60, bendR: -60, handL: 'open', handR: 'open' });
    for (let i = 0; i < 14; i++) { // carnations thrown from the gallery
      const a = (t * (0.28 + hash(i) * 0.14) + hash(i + 30)) % 1, px = hash(i + 60) * 1200 - 60 + Math.sin(a * 7 + i) * 50;
      k.at(px, -60 + a * 1330, a * 8 + i, 0.8, 0.8, () => { for (let j = 0; j < 5; j++) { c.fillStyle = j % 2 ? C.red : '#ee4a4a'; c.beginPath(); c.arc(Math.cos(j * 1.257) * 13, Math.sin(j * 1.257) * 13, 13, 0, 7); c.fill(); } });
    }
    c.restore();
    if (!f) stamp(k, ['¡OLÉ!'], 800, 400, t - (at[11] + 1.2), 0.1, C.mustard, C.ink, 130);
    if (f > 0) { // poster frame
      k.seed(500); const m = 46 * f;
      k.sheet(() => { const g = k.c; g.fillStyle = C.cream; g.beginPath(); g.rect(-10, -10, W + 20, H + 20); g.rect(W - m, m, -(W - 2 * m), H - 2 * m); g.fill('evenodd'); k.s(rr(-10, -10, 4, 4, 1), C.cream); k.s(rr(W + 6, H + 6, 4, 4, 1), C.cream); }, { shadow: 12 });
      k.at(540, 225 - (1 - f) * 400, 0, 1, 1, () => { c.save(); c.shadowColor = 'rgba(20,10,40,0.55)'; c.shadowBlur = 14; c.shadowOffsetY = 7; k.text('PETRA', 0, 0, `bold 218px ${GILL}`, C.cream); c.restore(); k.s(rr(-330, 92, 660, 92, 14), C.red); k.text('GIRA MUNDIAL', 0, 140, `bold 78px ${GILL}`, C.cream); });
    }
  }
  private jetAt(): void { jetShape(this.k); }
}
import { jet } from './set';
const jetShape = (k: Kit): void => jet(k, 0, 0, 1, -0.3);
