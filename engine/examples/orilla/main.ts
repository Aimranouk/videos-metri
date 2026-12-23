import {
  Camera, type Framing, Mixer, Stage, type Stereo, type V, clamp, envelope, grain, hash, instrument, lerp, noise1, note,
  overshoot, ramp, smoothstep, vignette, voice, wash,
} from '../../src';
import { type CrabState, blend, drawConcha, drawCrab, drawHearts, drawPepa, drawTito, drawTowel, flatTowel, ghostTowel, sandShadow } from './cast';
import { C, FACE, type Face, ellipse, keyline, path } from './ink';
import timings from './timings.json';

const W = 1080, H = 1920;
const HORIZON = 800, SHORE = 1165;
const SERIF = '"Noto Serif CJK JP", serif';

interface Line { who: string; mode?: string; text: string; at: number; dur: number }
const LINES: Line[] = timings.lines as Line[];
const END = timings.duration;

type Who = 'pepa' | 'tito' | 'concha' | 'ramon' | 'narrador';
const NAMES: Record<string, [string, string]> = {
  pepa: ['PEPA', 'la chancla'], tito: ['TITO', 'el cubo'], concha: ['CONCHA', 'la sombrilla'], ramon: ['RAMÓN', '¿?'],
};

// Where everyone stands (world = screen at zoom 1).
const POS = {
  pepa: { x: 150, y: 1545 }, tito: { x: 365, y: 1530 }, concha: { x: 885, y: 1352 }, towel: { x: 560, y: 1292 },
};
const FACES: Record<Exclude<Who, 'narrador'>, V> = {
  pepa: { x: 150, y: 1280 }, tito: { x: 365, y: 1410 }, concha: { x: 867, y: 1000 }, ramon: { x: 560, y: 1120 },
};

// Story marks (scene seconds), from the voice timings.
const L = (i: number) => LINES[i];
const WAVE_IN = L(6).at + 0.2;               // "Sube la marea"
const RISE = L(6).at + 1.0;                  // the towel lifts into a ghost
const REVEAL = L(7).at - 0.15;               // Ramón throws the towel off
const BLUSH = L(11).at;                      // Concha goes red
const STAMP = L(14).at;                      // the closing question

/** Shot per line: framing and how much to push in while it plays. */
const SHOTS: (Framing & { push?: number })[] = [
  { x: 200, y: 1300, zoom: 2.0, push: 0.06 },       // 0 Pepa shouts the hook
  { x: 540, y: 980, zoom: 1.0, push: 0.04 },        // 1 wide: the beach at 7 am
  { x: 560, y: 1150, zoom: 1.32, push: 0.05 },      // 2 Tito, yacht on the horizon
  { x: 850, y: 1060, zoom: 1.75, push: 0.05 },      // 3 Concha
  { x: 230, y: 1300, zoom: 2.25, push: 0.08, handheld: 5 }, // 4 Pepa whispers
  { x: 400, y: 1380, zoom: 2.2, push: 0.04, handheld: 9 },  // 5 Tito: ¡fantasma!
  { x: 600, y: 1080, zoom: 1.05, push: 0.08 },      // 6 wide: the tide comes in
  { x: 560, y: 1150, zoom: 2.1, push: 0.05 },       // 7 Ramón revealed
  { x: 850, y: 1060, zoom: 1.9, push: 0.03, handheld: 9 },  // 8 Concha shouts
  { x: 720, y: 1110, zoom: 1.4, push: 0.07 },       // 9 two-shot: the confession
  { x: 862, y: 1020, zoom: 2.5, push: 0.03 },       // 10 "¿Yo?"
  { x: 750, y: 1060, zoom: 1.5, push: -0.05 },      // 11 she goes red
  { x: 200, y: 1300, zoom: 2.1, push: 0.05 },       // 12 Pepa, unimpressed
  { x: 560, y: 1140, zoom: 2.35, push: 0.06 },      // 13 the crab's confession
  { x: 540, y: 1000, zoom: 1.0, push: 0.03 },       // 14 wide: the question
];

/** Index of the line being heard (or the last one heard) at t. */
function lineIndex(t: number): number {
  let i = -1;
  for (let k = 0; k < LINES.length; k++) if (LINES[k].at - 0.08 <= t) i = k;
  return i;
}

function speaking(who: string, t: number): Line | null {
  for (const l of LINES) if (l.who === who && t >= l.at && t <= l.at + l.dur) return l;
  return null;
}

function lastStart(who: string, t: number): number {
  let s = -Infinity;
  for (const l of LINES) if (l.who === who && l.at <= t) s = l.at;
  return s;
}

/** Damped bounce after an event at `from`. */
function bounce(t: number, from: number, amp: number, freq = 16, decay = 6): number {
  if (!Number.isFinite(from) || t < from) return 0;
  const s = t - from;
  return amp * Math.exp(-decay * s) * Math.sin(freq * s);
}

export class OrillaScene extends Stage {
  private readonly cam = new Camera(540, { width: W, height: H, stiffness: 14, damping: 8, handheld: 2, ease: 4 });
  private shot = -2;
  private shotAt = 0;
  private readonly grainSeed = 7;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: END, width: W, height: H, fps: 30, preroll: 0.3 });
    this.paper.light = { x: 0.75, y: 0.55 };
    this.paper.edgeColor = 'rgba(255, 246, 232, 0.32)';
  }

  protected start(): void {
    this.cam.cut(SHOTS[0]);
    this.shot = 0;
  }

  protected update(): void {}

  protected lateUpdate(t: number, dt: number): void {
    const i = Math.max(0, lineIndex(t));
    const s = SHOTS[i];
    if (i !== this.shot) { this.shot = i; this.shotAt = t; this.cam.cut(s); }
    const since = t - this.shotAt;
    const shout = LINES[i].mode === 'shout' ? Math.exp(-since * 3) : 0;
    this.cam.frame({ ...s, zoom: s.zoom * (1 + (s.push ?? 0) * Math.min(since, 3)), handheld: (s.handheld ?? 2) + shout * 16 }, dt, t);
  }

  probe(): Record<string, unknown> {
    const t = this.time;
    return { ...super.probe(), line: lineIndex(t), shot: this.shot, zoom: +this.cam.zoom.toFixed(2), towel: +this.ghost(t).toFixed(2), crab: +this.crabRise(t).toFixed(2) };
  }

  // ── story state, derived from time ─────────────────────────────────────────────────────────

  /** Towel: 0 flat … 1 ghost; after the reveal it lies thrown behind the crab. */
  private ghost(t: number): number {
    if (t >= REVEAL) return 0;
    return smoothstep(RISE, RISE + 1.1, t);
  }

  private crabRise(t: number): number {
    if (t < RISE) return 0;
    if (t < REVEAL) return smoothstep(RISE, RISE + 1.1, t) * 0.85;
    return 0.85 + 0.15 * smoothstep(REVEAL, REVEAL + 0.3, t);
  }

  /** How far the wash of the wave reaches up the beach (y of its front). */
  private washFront(x: number, t: number): number {
    const lap = (Math.sin(t * 1.6) * 0.5 + 0.5) * 34;
    const big = smoothstep(WAVE_IN, WAVE_IN + 0.8, t) * (1 - smoothstep(WAVE_IN + 1.6, WAVE_IN + 3.4, t)) * 210;
    return SHORE + 6 + lap + big + Math.sin(x * 0.012 + t * 1.3) * 10 + noise1(x * 0.01, 3) * 8;
  }

  private faceFor(who: Exclude<Who, 'narrador'>, t: number): Face {
    const f: Face = { ...FACE, look: { x: 0, y: 0 } };
    const line = LINES[Math.max(0, lineIndex(t))];
    const me = FACES[who];
    // look at whoever is talking, or at the towel
    const target = line.who !== who && line.who !== 'narrador' ? FACES[line.who as Exclude<Who, 'narrador'>] : t > RISE ? FACES.ramon : POS.towel;
    f.look = { x: clamp((target.x - me.x) / 250, -1, 1), y: clamp((target.y - me.y) / 400, -0.6, 0.8) };
    if (who === line.who) f.look = { x: 0, y: 0.1 };
    const seed = { pepa: 1, tito: 2, concha: 3, ramon: 4 }[who];
    f.blink = blinkAt(t, seed);
    const sp = speaking(who, t);
    if (sp) {
      const u = (t - sp.at) * 13;
      f.mouth = clamp(0.3 + 0.7 * Math.abs(Math.sin(u)) * (0.6 + 0.4 * noise1(t * 7, seed)) * (sp.mode === 'whisper' ? 0.45 : 1));
      if (sp.mode === 'shout') { f.surprise = 0.8; f.mouth = Math.max(f.mouth, 0.6); }
      if (sp.mode === 'whisper') f.sly = 0.6;
    }
    // listeners react to shouts and to the reveal
    for (const l of LINES) {
      if (l.mode === 'shout' && l.who !== who && t >= l.at && t < l.at + 1.2) f.surprise = Math.max(f.surprise, 1 - (t - l.at) / 1.2);
    }
    if (t >= REVEAL && t < REVEAL + 1.6 && who !== 'ramon') f.surprise = Math.max(f.surprise, 1 - (t - REVEAL) / 1.6);
    f.smile = who === 'pepa' && t > L(12).at - 0.3 && t < L(13).at ? -0.6 : 0.35;
    if (who === 'concha') {
      if (t > L(9).at + 1.5) { f.smile = 0.9; f.look = { x: -0.6, y: 0.5 }; }
      if (t > BLUSH) { f.blush = 1; f.sly = 0.3; }
      if (t > L(13).at + 0.6) { f.surprise = Math.max(f.surprise, 0.9); f.smile = -0.3; }
    }
    if (who === 'ramon') {
      f.smile = 0.8; f.blush = t > L(9).at && t < L(12).at ? 0.8 : 0.2;
      if (t > L(13).at) { f.sly = 0.7; f.smile = 1; }
    }
    if (who === 'tito' && t > L(5).at && t < L(5).at + 1.6) f.surprise = 1;
    return f;
  }

  // ── drawing ────────────────────────────────────────────────────────────────────────────────

  protected draw(t: number, frame: number): void {
    const { ctx, paper, cam } = this;
    const lens = cam.zoom ** -0.55;
    // sky bokashi in screen space, tied to the horizon
    const hy = cam.toScreen({ x: 540, y: HORIZON }, 1).y;
    const dawn = smoothstep(0, END, t);
    const sky = ctx.createLinearGradient(0, hy - 1400, 0, hy);
    sky.addColorStop(0, C.prussianDeep);
    sky.addColorStop(0.45, '#33548f');
    sky.addColorStop(0.75, mix('#e9a184', '#f2b48c', dawn));
    sky.addColorStop(1, '#f7dcb4');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

    // sun, low on the left, rising slowly
    cam.layer(paper, 0.35, () => {
      const sun = { x: 250, y: lerp(820, 650, ramp(t, 0, END)) };
      const g = paper.context;
      const glow = g.createRadialGradient(sun.x, sun.y, 60, sun.x, sun.y, 420);
      glow.addColorStop(0, 'rgba(255, 190, 140, 0.55)'); glow.addColorStop(1, 'rgba(255, 190, 140, 0)');
      g.fillStyle = glow; g.fillRect(sun.x - 420, sun.y - 420, 840, 840);
      paper.piece(ellipse(sun.x, sun.y, 135, 135, 48), C.verm, { seed: 11, tear: 0.8, shadow: 0 });
    });
    // kasumi: banded mist clouds
    cam.layer(paper, 0.45, () => {
      for (let i = 0; i < 4; i++) {
        const y = 470 + i * 85, x0 = -300 + hash(i + 3) * 300 + Math.sin(t * 0.08 + i) * 30, w = 520 + hash(i + 9) * 380;
        const x = i % 2 ? x0 + 500 : x0;
        const band = roundBand(x, y, w, 38);
        paper.piece(band, i % 2 ? '#f6cfb0' : '#f3e2c4', { seed: 20 + i, tear: 1.2, shadow: 0, texture: 0.4 });
      }
    });
    // gulls
    cam.layer(paper, 0.55, () => {
      const g = paper.context;
      g.strokeStyle = C.ink; g.lineCap = 'round'; g.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        const x = ((hash(i) * 1400 + t * (40 + i * 12)) % 1600) - 260, y = 380 + hash(i + 7) * 260 + Math.sin(t * 2 + i) * 12;
        const flap = Math.sin(t * 7 + i * 2) * 10;
        g.beginPath(); g.moveTo(x - 22, y - flap); g.quadraticCurveTo(x - 10, y - 14, x, y); g.quadraticCurveTo(x + 10, y - 14, x + 22, y - flap); g.stroke();
      }
    });
    // headland with a white village, Prussian-blue bokashi
    cam.layer(paper, 0.7, () => {
      const hill: V[] = [{ x: 640, y: 900 }, { x: 700, y: 760 }, { x: 790, y: 690 }, { x: 880, y: 650 }, { x: 980, y: 640 }, { x: 1120, y: 680 }, { x: 1500, y: 700 }, { x: 1500, y: 900 }];
      paper.sheet({ shadow: 0, rim: { color: 'rgba(255, 220, 190, 0.5)', width: 3 }, edge: true }, () => {
        paper.blob(hill, '#4d6fa3', { seed: 31, tear: 2 });
        paper.inside(() => {
          const g = paper.context;
          const grd = g.createLinearGradient(0, 640, 0, 820);
          grd.addColorStop(0, 'rgba(20,38,80,0.45)'); grd.addColorStop(1, 'rgba(240,200,170,0.35)');
          g.fillStyle = grd; g.fillRect(600, 600, 1000, 320);
          for (let i = 0; i < 9; i++) {
            const x = 760 + i * 44 + hash(i) * 14, y = 690 - Math.sin((i / 8) * Math.PI) * 30 + hash(i + 2) * 20;
            g.fillStyle = '#f6efe0'; g.fillRect(x, y, 30, 24);
            g.fillStyle = C.vermDeep; path(g, [{ x: x - 3, y }, { x: x + 15, y: y - 12 }, { x: x + 33, y }]); g.fill();
            g.fillStyle = C.ink; g.fillRect(x + 11, y + 10, 7, 9);
          }
          // lighthouse tower
          g.fillStyle = '#f6efe0'; g.fillRect(1085, 600, 26, 80);
          g.fillStyle = C.verm; g.fillRect(1085, 620, 26, 14); g.fillRect(1085, 650, 26, 14);
          g.fillStyle = C.ink; g.fillRect(1081, 592, 34, 10);
        });
      });
    });
    // the yacht of the "millionaire", only while Tito talks about it
    const yachtK = envelope(t, L(2).at - 0.5, L(2).at + 0.3, L(3).at - 0.2, L(3).at + 0.6);
    if (yachtK > 0) {
      cam.layer(paper, 0.85, () => {
        const x = lerp(1060, 820, ramp(t, L(2).at - 0.5, L(3).at)), y = HORIZON - 8 + Math.sin(t * 2.4) * 3;
        paper.sheet({ shadow: 0, alpha: yachtK, rim: { color: 'rgba(255,230,200,0.8)', width: 2 } }, () => {
          paper.piece([{ x: x - 70, y }, { x: x + 80, y }, { x: x + 60, y: y + 22 }, { x: x - 55, y: y + 22 }], '#f6efe0', { seed: 41, tear: 0.5 });
          paper.piece([{ x: x - 30, y: y - 4 }, { x: x + 40, y: y - 4 }, { x: x + 30, y: y - 26 }, { x: x - 22, y: y - 26 }], '#f6efe0', { seed: 42, tear: 0.5 });
          paper.piece([{ x: x + 5, y: y - 30 }, { x: x + 8, y: y - 30 }, { x: x + 8, y: y - 120 }, { x: x + 5, y: y - 120 }], C.ink, { seed: 43, tear: 0.2 });
          paper.piece([{ x: x + 10, y: y - 110 }, { x: x + 70, y: y - 36 }, { x: x + 10, y: y - 36 }], C.washi, { seed: 44, tear: 0.6 });
          paper.inside(() => { const g = paper.context; g.fillStyle = C.gold; g.fillRect(x - 70, y + 4, 150, 5); g.fillStyle = C.ink; for (let i = 0; i < 4; i++) g.fillRect(x - 20 + i * 14, y - 18, 7, 6); });
        });
      });
    }

    // the sea and the beach, on the action plane
    cam.layer(paper, 1, view => {
      this.drawSea(view.from, view.to, t, lens);
      this.drawSand(view.from, view.to, view.bottom, t, lens);
      this.drawWash(view.from, view.to, t, lens);
      this.drawCastLayer(t, lens);
      this.drawShoutRays(t, lens);
    });

    // woodblock finishing: paper grain + vignette
    vignette(ctx, [30, 20, 50], 0.35, 0.5);
    if (t > BLUSH && t < BLUSH + 0.25) wash(ctx, '#ffb0a0', 0.25 * (1 - (t - BLUSH) / 0.25), 'screen');
    const sh = lineIndex(t) >= 0 ? LINES[lineIndex(t)] : null;
    if (sh?.mode === 'shout' && t - sh.at < 0.12) wash(ctx, '#fff4e0', 0.35, 'screen');
    if (t >= REVEAL && t < REVEAL + 0.12) wash(ctx, '#fff4e0', 0.4, 'screen');
    grain(ctx, frame + this.grainSeed, 0.06);

    this.drawTitle(t);
    this.drawProgress(t);
    this.drawSubtitles(t);
    this.drawStamp(t);
    // fade in / out
    if (t < 0.25) wash(ctx, '#000', 1 - t / 0.25);
    if (t > END - 0.5) wash(ctx, '#000', (t - (END - 0.5)) / 0.5);
  }

  private drawSea(from: number, to: number, t: number, lens: number): void {
    const { paper } = this;
    const g = paper.context;
    const grd = g.createLinearGradient(0, HORIZON, 0, SHORE + 60);
    grd.addColorStop(0, C.prussianDeep); grd.addColorStop(0.35, C.prussian); grd.addColorStop(1, C.seaLight);
    g.fillStyle = grd; g.fillRect(from, HORIZON, to - from, SHORE + 80 - HORIZON);
    // horizon keyline
    g.strokeStyle = 'rgba(20, 20, 50, 0.6)'; g.lineWidth = 2.5 * lens;
    g.beginPath(); g.moveTo(from, HORIZON); g.lineTo(to, HORIZON); g.stroke();
    // rows of scalloped crests, growing toward the beach (perspective)
    for (let r = 0; r < 9; r++) {
      const u = r / 8, y = HORIZON + 14 + (SHORE - HORIZON - 30) * u * u * 0.95 + u * 18;
      const R = 10 + u * 46, drift = (t * (8 + u * 20) + r * 37) % (R * 2);
      g.strokeStyle = r % 2 ? 'rgba(244, 239, 226, 0.75)' : 'rgba(170, 205, 235, 0.7)';
      g.lineWidth = (1.5 + u * 4) * lens;
      g.beginPath();
      for (let x = from - R * 2 + drift - ((from - R * 2) % (R * 2)); x < to + R * 2; x += R * 2) {
        g.moveTo(x - R, y);
        g.arc(x, y, R, Math.PI, Math.PI * 1.65);
      }
      g.stroke();
    }
    // the big wave rolling in before the tide reaches the towel
    const roll = ramp(t, WAVE_IN - 1.3, WAVE_IN + 0.3);
    if (roll > 0 && roll < 1) {
      const y = lerp(HORIZON + 120, SHORE + 10, roll * roll), h = lerp(30, 110, roll);
      const crest: V[] = [];
      for (let x = from; x <= to + 20; x += 20) crest.push({ x, y: y - h * (0.6 + 0.4 * Math.sin(x * 0.01 + t * 2)) });
      paper.sheet({ shadow: 6, rim: { color: 'rgba(255,255,255,0.8)', width: 4 * lens } }, () => {
        paper.piece([...crest, { x: to + 20, y: y + 30 }, { x: from, y: y + 30 }], C.sea, { seed: 51, tear: 1.5 });
        paper.inside(() => {
          const gg = paper.context;
          // foam claws on the lip
          gg.fillStyle = C.foam;
          for (let x = from; x < to; x += 46) {
            const cy = y - h * (0.6 + 0.4 * Math.sin(x * 0.01 + t * 2));
            path(gg, [{ x, y: cy - 4 }, { x: x + 20, y: cy - 16 }, { x: x + 34, y: cy + 4 }, { x: x + 22, y: cy + 2 }, { x: x + 12, y: cy + 14 }]); gg.fill();
          }
          gg.fillStyle = 'rgba(244,239,226,0.5)'; gg.fillRect(from, y - 6, to - from, 10);
        });
      });
    }
  }

  private drawSand(from: number, to: number, bottom: number, t: number, lens: number): void {
    const g = this.paper.context;
    const grd = g.createLinearGradient(0, SHORE - 10, 0, 1950);
    grd.addColorStop(0, C.sandDeep); grd.addColorStop(0.12, C.sand); grd.addColorStop(1, C.sandLight);
    const edge: V[] = [];
    for (let x = from; x <= to + 30; x += 30) edge.push({ x, y: SHORE - 6 + Math.sin(x * 0.01) * 8 });
    path(g, [...edge, { x: to + 30, y: bottom + 40 }, { x: from, y: bottom + 40 }]);
    g.fillStyle = grd; g.fill();
    // stippled sand: hashed dots fixed in the world
    g.fillStyle = 'rgba(140, 90, 40, 0.35)';
    const step = 34;
    for (let gy = Math.floor(SHORE / step) * step; gy < bottom + 40; gy += step) {
      for (let gx = Math.floor(from / step) * step; gx < to; gx += step) {
        const h1 = hash(gx * 0.37 + gy * 1.91);
        if (h1 < 0.55) continue;
        const x = gx + hash(gx + gy * 3.1) * step, y = gy + hash(gx * 2.3 + gy) * step;
        g.beginPath(); g.arc(x, y, (1.4 + h1 * 2) * lens ** 0.5, 0, Math.PI * 2); g.fill();
      }
    }
    // shell, starfish and a wet line
    g.strokeStyle = 'rgba(120, 80, 50, 0.35)'; g.lineWidth = 3 * lens;
    g.beginPath(); for (let x = from; x < to; x += 20) { const y = SHORE + 52 + Math.sin(x * 0.02) * 6; if (x === from) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke();
    const shell = ellipse(990, 1640, 24, 16, 14);
    path(g, shell); g.fillStyle = '#f4d7c6'; g.fill(); keyline(g, shell, 3 * lens);
    void t;
  }

  private drawWash(from: number, to: number, t: number, lens: number): void {
    const g = this.paper.context;
    const front: V[] = [];
    for (let x = from; x <= to + 20; x += 20) front.push({ x, y: this.washFront(x, t) });
    path(g, [{ x: from, y: SHORE - 20 }, { x: to + 20, y: SHORE - 20 }, ...front.reverse()]);
    g.fillStyle = 'rgba(160, 205, 230, 0.55)'; g.fill();
    g.strokeStyle = 'rgba(250, 248, 240, 0.95)'; g.lineWidth = 6 * lens; g.lineJoin = 'round';
    path(g, front, false); g.stroke();
    g.fillStyle = 'rgba(250,248,240,0.9)';
    for (const p of front) if (hash(p.x * 0.3) > 0.6) { g.beginPath(); g.arc(p.x, p.y - 4, 4 * lens, 0, Math.PI * 2); g.fill(); }
  }

  private drawCastLayer(t: number, lens: number): void {
    const { paper } = this;
    const k = lens * 1.1;
    // crab under / behind the towel
    const rise = this.crabRise(t);
    const crabFace = this.faceFor('ramon', t);
    const crab: CrabState = {
      rise,
      face: t > L(9).at - 0.4 && t < L(12).at ? 1 : 0,
      wave: envelope(t, REVEAL, REVEAL + 0.3, L(8).at, L(8).at + 0.4) + envelope(t, L(13).at + 0.8, L(13).at + 1.1, END, END + 1) * 0.5,
      wink: envelope(t, L(13).at + 1.0, L(13).at + 1.15, L(13).at + 1.6, L(13).at + 1.8),
    };
    const towelBase = flatTowel(POS.towel, 420, 500, 90);
    const thrown = flatTowel({ x: 600, y: 1228 }, 380, 450, 60, 40);
    const ghostK = this.ghost(t);
    const ghost = ghostTowel({ x: POS.towel.x + Math.sin(t * 3) * 8 * ghostK, y: 1330 }, 280, lerp(40, 250, ghostK), t);
    const jiggle = envelope(t, L(5).at + 0.1, L(5).at + 0.3, L(5).at + 1.2, L(5).at + 1.6);
    const towel = jiggle > 0 && ghostK === 0 ? blend(towelBase, ghostTowel({ x: POS.towel.x, y: 1325 }, 300, 70, t), jiggle * 0.25 * (0.5 + 0.5 * Math.sin(t * 30)))
      : ghostK > 0 ? blend(towelBase, ghost, ghostK) : towelBase;
    const crabPose = { at: { x: POS.towel.x, y: POS.towel.y + 20 }, squash: bounce(t, REVEAL, 0.12, 14, 5) + bounce(t, lastStart('ramon', t), 0.05), lean: Math.sin(t * 2) * 0.02, lens: k };
    if (t < REVEAL) {
      drawTowel(paper, towel, k, smoothstep(RISE + 0.8, RISE + 1.1, t), t);
    } else {
      const fly = clamp((t - REVEAL) / 0.45);
      const lift = Math.sin(fly * Math.PI) * 160;
      drawTowel(paper, blend(ghostTowel({ x: POS.towel.x, y: 1330 }, 280, 250, t), thrown, overshoot(fly, 0.6), lift), k, 0, t);
      if (fly >= 1) sandShadow(paper.context, { x: POS.towel.x, y: POS.towel.y + 18 }, 150, 22, 0.25);
      drawCrab(paper, crabPose, crabFace, t, crab);
    }
    if (t >= REVEAL && t < REVEAL + 0.6) this.splash(POS.towel, t - REVEAL);
    drawConcha(paper, { at: POS.concha, squash: bounce(t, lastStart('concha', t), 0.06), lean: noise1(t * 0.6, 4) * 0.015 + bounce(t, BLUSH, 0.05, 10, 4), lens: k }, this.faceFor('concha', t), t, smoothstep(BLUSH, BLUSH + 0.9, t));
    drawTito(paper, { at: POS.tito, squash: bounce(t, lastStart('tito', t), 0.1) - envelope(t, L(5).at, L(5).at + 0.12, L(5).at + 0.4, L(5).at + 0.8) * 0.14, lean: noise1(t, 8) * 0.02, lens: k }, this.faceFor('tito', t), t);
    drawPepa(paper, { at: POS.pepa, squash: bounce(t, lastStart('pepa', t), 0.08), lean: (speaking('pepa', t)?.mode === 'whisper' ? 0.12 : 0) + noise1(t * 0.8, 2) * 0.02, lens: k }, this.faceFor('pepa', t), t);
    drawHearts(paper.context, { x: 690, y: 1080 }, t, L(9).at + 1.2, L(11).at + 1.5);
  }

  private splash(c: V, age: number): void {
    const g = this.paper.context;
    g.save();
    g.fillStyle = C.sandLight; g.strokeStyle = C.ink; g.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const a = -Math.PI + (i / 13) * Math.PI, v = 300 + hash(i) * 260;
      const x = c.x + Math.cos(a) * v * age, y = c.y - 20 + Math.sin(a) * v * age + 900 * age * age;
      g.globalAlpha = 1 - age / 0.6;
      g.beginPath(); g.arc(x, y, 6 + hash(i + 3) * 6, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    g.restore();
  }

  /** Ink "concentration lines" around whoever shouts. */
  private drawShoutRays(t: number, lens: number): void {
    const i = lineIndex(t);
    if (i < 0) return;
    const l = LINES[i];
    if (l.mode !== 'shout' || l.who === 'narrador') return;
    const age = t - l.at;
    if (age > 0.9) return;
    const c = FACES[l.who as Exclude<Who, 'narrador'>];
    const g = this.paper.context;
    g.save();
    g.globalAlpha = 1 - age / 0.9;
    for (let k = 0; k < 22; k++) {
      const a = (k / 22) * Math.PI * 2 + hash(k + Math.floor(t * 12)) * 0.12;
      const r0 = 190 + hash(k * 3) * 50, r1 = r0 + 90 + hash(k * 5) * 120;
      g.strokeStyle = k % 3 ? C.ink : C.verm;
      g.lineWidth = (5 + hash(k) * 6) * lens;
      g.beginPath(); g.moveTo(c.x + Math.cos(a) * r0, c.y + Math.sin(a) * r0); g.lineTo(c.x + Math.cos(a) * r1, c.y + Math.sin(a) * r1); g.stroke();
    }
    g.restore();
  }

  // ── screen-space graphics ──────────────────────────────────────────────────────────────────

  private drawTitle(t: number): void {
    const { ctx } = this;
    const drop = overshoot(clamp((t - 0.05) / 0.55));
    const y0 = lerp(-260, 96, drop);
    ctx.save();
    ctx.translate(0, y0 - 96);
    // cartouche: washi strip, double keyline, vermilion seal
    const box = { x: 48, y: 96, w: 984, h: 196 };
    ctx.shadowColor = 'rgba(20,10,30,0.45)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
    ctx.fillStyle = C.washi; ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = C.ink; ctx.lineWidth = 6; ctx.strokeRect(box.x + 8, box.y + 8, box.w - 16, box.h - 16);
    ctx.lineWidth = 2; ctx.strokeRect(box.x + 18, box.y + 18, box.w - 36, box.h - 36);
    ctx.fillStyle = C.prussian;
    ctx.font = `900 58px ${SERIF}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('¡LA TOALLA SIN DUEÑO!', box.x + 44, box.y + 104);
    ctx.fillStyle = C.ink; ctx.font = `700 36px ${SERIF}`;
    ctx.fillText('lleva TRES VERANOS en primera fila', box.x + 46, box.y + 158);
    // seal
    ctx.save();
    ctx.translate(box.x + box.w - 96, box.y + 98); ctx.rotate(-0.08);
    ctx.fillStyle = C.verm; roundRect(ctx, -62, -62, 124, 124, 14); ctx.fill();
    ctx.strokeStyle = C.washi; ctx.lineWidth = 4; roundRect(ctx, -52, -52, 104, 104, 8); ctx.stroke();
    ctx.fillStyle = C.washi; ctx.textAlign = 'center'; ctx.font = `900 34px ${SERIF}`;
    ctx.fillText('CHIS', 0, -6); ctx.fillText('ME', 0, 34);
    ctx.restore();
    ctx.restore();
  }

  private drawProgress(t: number): void {
    const { ctx } = this;
    const u = clamp(t / END);
    const x0 = 48, x1 = 1032, y = 40, h = 26;
    ctx.save();
    ctx.fillStyle = 'rgba(248, 240, 220, 0.85)'; roundRect(ctx, x0, y, x1 - x0, h, 13); ctx.fill();
    ctx.save(); roundRect(ctx, x0, y, (x1 - x0) * u, h, 13); ctx.clip();
    ctx.fillStyle = C.prussian; ctx.fillRect(x0, y, x1 - x0, h);
    ctx.strokeStyle = 'rgba(248,240,220,0.7)'; ctx.lineWidth = 2.5;
    for (let x = x0; x < x1; x += 26) { ctx.beginPath(); ctx.arc(x + 13, y + h + 2, 12, Math.PI, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(x + 13, y + h + 2, 6, Math.PI, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = C.ink; ctx.lineWidth = 3; roundRect(ctx, x0, y, x1 - x0, h, 13); ctx.stroke();
    // the head: a little rising sun
    const hx = x0 + (x1 - x0) * u;
    ctx.fillStyle = C.verm; ctx.beginPath(); ctx.arc(hx, y + h / 2, 20, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  }

  private drawSubtitles(t: number): void {
    const i = lineIndex(t);
    if (i < 0) return;
    const l = LINES[i];
    const next = LINES[i + 1]?.at ?? END;
    if (t > Math.min(next, l.at + l.dur + 0.7)) return;
    const { ctx } = this;
    const size = l.text.length > 60 ? 66 : 76;
    ctx.save();
    ctx.font = `900 ${size}px ${SERIF}`;
    const words = l.text.split(/\s+/);
    // active word by character-weighted timing
    const total = words.reduce((s, w) => s + w.length + 1, 0);
    const prog = clamp((t - l.at) / l.dur) * total;
    let acc = 0, active = words.length - 1;
    for (let k = 0; k < words.length; k++) { acc += words[k].length + 1; if (prog < acc) { active = k; break; } }
    // wrap
    const rows: { w: string; k: number }[][] = [[]];
    let width = 0;
    const space = ctx.measureText(' ').width, maxW = 960;
    words.forEach((w, k) => {
      const ww = ctx.measureText(w).width;
      if (width + ww > maxW && rows[rows.length - 1].length) { rows.push([]); width = 0; }
      rows[rows.length - 1].push({ w, k }); width += ww + space;
    });
    const lh = size * 1.18, baseY = 1690 - ((rows.length - 1) * lh) / 2;
    const pop = overshoot(clamp((t - l.at + 0.08) / 0.25));
    const shake = l.mode === 'shout' ? Math.exp(-(t - l.at) * 4) * 8 : 0;
    ctx.translate(540 + noise1(t * 30, 1) * shake, baseY + noise1(t * 30, 2) * shake);
    ctx.scale(0.85 + 0.15 * pop, 0.85 + 0.15 * pop);
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.lineJoin = 'round';
    rows.forEach((row, r) => {
      const rw = row.reduce((s, x) => s + ctx.measureText(x.w).width, 0) + space * (row.length - 1);
      let x = -rw / 2;
      const y = r * lh;
      for (const { w, k } of row) {
        const ww = ctx.measureText(w).width;
        ctx.lineWidth = 16; ctx.strokeStyle = C.ink; ctx.strokeText(w, x, y);
        ctx.fillStyle = k === active ? (l.who === 'narrador' ? C.gold : '#ff5a3c') : k < active ? '#fff8ea' : '#f3e7cc';
        ctx.fillText(w, x, y);
        x += ww + space;
      }
    });
    ctx.restore();
    // speaker seal
    const name = NAMES[l.who];
    if (name) {
      const shown = l.who === 'ramon' && t >= L(9).at ? ['RAMÓN', 'el cangrejo'] : name;
      ctx.save();
      const y = baseY - size - 52;
      ctx.translate(70, y); ctx.rotate(-0.05);
      ctx.font = `900 40px ${SERIF}`;
      const nw = ctx.measureText(shown[0]).width;
      ctx.font = `700 28px ${SERIF}`;
      const rw = ctx.measureText(shown[1]).width;
      ctx.fillStyle = C.verm; roundRect(ctx, 0, -44, nw + 40, 60, 8); ctx.fill();
      ctx.strokeStyle = C.washi; ctx.lineWidth = 3; roundRect(ctx, 6, -38, nw + 28, 48, 5); ctx.stroke();
      ctx.fillStyle = C.washi; ctx.font = `900 40px ${SERIF}`; ctx.fillText(shown[0], 20, 3);
      ctx.fillStyle = 'rgba(29,27,51,0.75)'; roundRect(ctx, nw + 50, -34, rw + 28, 44, 8); ctx.fill();
      ctx.fillStyle = C.washi; ctx.font = `700 28px ${SERIF}`; ctx.fillText(shown[1], nw + 64, -3);
      ctx.restore();
    }
  }

  private drawStamp(t: number): void {
    if (t < STAMP) return;
    const { ctx } = this;
    const k = overshoot(clamp((t - STAMP) / 0.35), 2.2);
    ctx.save();
    ctx.translate(540, 760); ctx.rotate(-0.12); ctx.scale(k, k);
    ctx.fillStyle = C.verm; roundRect(ctx, -250, -120, 500, 240, 26); ctx.fill();
    ctx.strokeStyle = C.washi; ctx.lineWidth = 8; roundRect(ctx, -232, -102, 464, 204, 18); ctx.stroke();
    ctx.fillStyle = C.washi; ctx.textAlign = 'center'; ctx.font = `900 110px ${SERIF}`;
    ctx.fillText('¿Y TÚ?', 0, 40);
    ctx.restore();
  }

  // ── sound ───────────────────────────────────────────────────────────────────────────────────

  soundtrack(sr: number): Stereo {
    const len = this.videoLength;
    const mix = new Mixer(len, sr).bus('sea', { gain: 0.5, reverb: 0.1 }).bus('sfx', { gain: 0.8, reverb: 0.2 }).bus('music', { gain: 0.42, reverb: 0.35 });
    // surf bed: slow swells of low-passed noise
    mix.add('sea', 0, voice.noise({ duration: len, seed: 3, filter: 'lowpass', freq: 700, q: 0.5, level: (x: number) => 0.18 + 0.14 * (0.5 + 0.5 * Math.sin(x * 1.6)) }, sr));
    mix.add('sea', 0, voice.noise({ duration: len, seed: 4, filter: 'bandpass', freq: 2600, q: 0.6, level: (x: number) => 0.04 + 0.05 * Math.max(0, Math.sin(x * 1.6 + 0.6)) ** 3 }, sr), { pan: 0.3 });
    // gulls
    for (let i = 0; i < 6; i++) {
      const at = 1.5 + i * 6.3 + hash(i) * 2;
      mix.add('sfx', at, instrument.chirp(1500, 1050, 0.16, sr, { vibrato: 40 }), { gain: 0.09, pan: -0.6 + hash(i + 1) * 1.2 });
      mix.add('sfx', at + 0.2, instrument.chirp(1400, 980, 0.22, sr, { vibrato: 40 }), { gain: 0.08, pan: -0.6 + hash(i + 1) * 1.2 });
    }
    // taiko + whoosh on every shout, a soft tap on every cut
    for (const l of LINES) {
      if (l.mode === 'shout') {
        mix.add('sfx', l.at - 0.02, voice.thump({ duration: 0.6, seed: 5, from: 140, to: 48, sweep: 0.12, decay: 0.32, click: 0.4, tone: 0.3 }, sr), { gain: 0.9 });
        mix.add('sfx', l.at - 0.15, voice.noise({ duration: 0.3, seed: 6, filter: 'bandpass', freq: (x: number) => 300 + x * 8000, q: 1.2, attack: 0.12, decay: 0.1 }, sr), { gain: 0.35 });
      } else {
        mix.add('sfx', l.at - 0.03, voice.noise({ duration: 0.12, seed: 7, filter: 'highpass', freq: 3000, q: 0.7, attack: 0.002, decay: 0.03, crackle: 0.6 }, sr), { gain: 0.12 });
      }
    }
    // the big wave
    mix.add('sea', WAVE_IN - 1.2, voice.noise({ duration: 3.4, seed: 8, filter: 'lowpass', freq: (x: number) => 400 + 3600 * Math.exp(-((x - 1.4) ** 2) * 2), q: 0.6, level: (x: number) => Math.exp(-((x - 1.4) ** 2) * 1.5) }, sr), { gain: 1.3 });
    // ghost rise: eerie glide
    mix.add('music', RISE, voice.tone({ freq: (x: number) => 220 + x * 120, length: 1.4, attack: 0.4, release: 0.4, wave: 'sine', vibrato: { rate: 6, depth: 40 } }, sr), { gain: 0.5 });
    // the reveal: pop + sand
    mix.add('sfx', REVEAL, voice.thump({ duration: 0.5, seed: 9, from: 300, to: 90, sweep: 0.08, decay: 0.15, click: 0.8 }, sr), { gain: 0.8 });
    mix.add('sfx', REVEAL, voice.noise({ duration: 0.6, seed: 10, filter: 'bandpass', freq: 1800, q: 0.7, attack: 0.005, decay: 0.25, crackle: 0.9 }, sr), { gain: 0.4 });
    // claw clacks
    for (let i = 0; i < 4; i++) mix.add('sfx', REVEAL + 0.5 + i * 0.35, voice.noise({ duration: 0.05, seed: 11 + i, filter: 'bandpass', freq: 3200, q: 3, attack: 0.001, decay: 0.012 }, sr), { gain: 0.5, pan: 0.1 });
    // blush sparkle and the wink
    for (let i = 0; i < 3; i++) mix.add('sfx', BLUSH + i * 0.08, instrument.chime(note('E6') + i * 4, sr), { gain: 0.18 });
    mix.add('sfx', L(13).at + 1.05, instrument.chime(note('B6'), sr), { gain: 0.2 });
    // the stamp
    mix.add('sfx', STAMP, voice.thump({ duration: 0.5, seed: 12, from: 110, to: 45, sweep: 0.1, decay: 0.25, click: 0.6 }, sr), { gain: 0.9 });

    // score: a koto-like pluck over a seaside pentatonic, 104 bpm, with palmas off-beats
    const beat = 60 / 104;
    const scale = [0, 2, 4, 7, 9];
    const root = note('D4');
    const quiet = (x: number) => (x > RISE - 0.3 && x < REVEAL) ? 0.25 : 1;
    const motif = [0, 2, 3, 4, 3, 2, 1, 0, 2, 4, 5, 4, 3, 1, 2, 0];
    for (let b = 0, x = 0.1; x < len - 1; b++, x = 0.1 + b * beat / 2) {
      if (b % 2 === 0 || hash(b) > 0.6) {
        const d = motif[b % motif.length] + (Math.floor(b / 32) % 2 ? 1 : 0);
        const m = root + scale[d % 5] + 12 * Math.floor(d / 5);
        mix.add('music', x, instrument.harp(m, sr, { seed: b, decay: 0.5, brightness: 0.7 }), { gain: 0.32 * quiet(x), pan: -0.25 });
      }
      if (b % 8 === 0) mix.add('music', x, instrument.bass(root - 12 + [0, 0, 5, 7][(b / 8) % 4], sr), { gain: 0.5 * quiet(x) });
      if (b % 2 === 1) mix.add('music', x, voice.noise({ duration: 0.08, seed: 20 + b, filter: 'bandpass', freq: 1500, q: 1.1, attack: 0.001, decay: 0.03 }, sr), { gain: 0.22 * quiet(x), pan: 0.35 });
    }
    // romance pad under the confession
    for (const [i, m] of [[0, note('D4')], [1, note('F#4')], [2, note('A4')]] as const) mix.add('music', L(9).at + i * 0.05, instrument.pad(m, 6, sr, { attack: 0.8 }), { gain: 0.18 });
    return mix.render({ reverb: { room: 0.55, damp: 0.5 }, ceiling: -1.5, fadeIn: 0.2, fadeOut: 0.6 });
  }
}

function blinkAt(t: number, seed: number): number {
  const period = 3.1 + seed * 0.7;
  const ph = (t + seed * 1.3) % period;
  return ph < 0.14 ? Math.sin((ph / 0.14) * Math.PI) : 0;
}

function roundBand(x: number, y: number, w: number, h: number): V[] {
  const pts: V[] = [];
  for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI; pts.push({ x: x + w + Math.cos(a) * h / 2, y: y + Math.sin(a) * h / 2 }); }
  for (let i = 0; i <= 10; i++) { const a = Math.PI / 2 + (i / 10) * Math.PI; pts.push({ x: x + Math.cos(a) * h / 2, y: y + Math.sin(a) * h / 2 }); }
  return pts;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function mix(a: string, b: string, k: number): string {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (sh: number) => Math.round(lerp((pa >> sh) & 255, (pb >> sh) & 255, clamp(k)));
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
}
