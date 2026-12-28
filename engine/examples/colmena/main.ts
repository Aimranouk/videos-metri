import {
  Camera, Mixer, Stage, type Framing, type Stereo, type V,
  clamp, easeInOut, grain, hash, hz, instrument, noise1, overshoot, smoothClosed, vignette, voice,
} from '../../src';
import { Bicho, type Intent } from './Bicho';
import { LEAD, darken, ellipse, glass, hexPts, lead, lighten, mix, mottle, pathOf } from './glass';
import timings from './timings.json';

const W = 1080, H = 1920;
interface Line { who: string; text: string; mode?: string; at: number; dur: number }
const LINES = timings.lines as Line[];
const DUR = timings.duration;
const TITLE = ['LA REINA DE LA COLMENA', '¿ES UNA AVISPA?'];

const FLOOR = 1400, DAIS = 1290, QX = 1090, CEIL = 70;
const DROP_FORM = 16.7, DROP_FALL = 17.8, HONEY_AT = 18.25;
const REVEAL = [19.3, 21.5] as const;

/** Shot list: start time and framing (s = seconds into the shot). */
const SHOTS: [number, (s: number) => Framing][] = [
  [0, s => ({ x: 490, y: 1125, zoom: 1.85 + s * 0.06, handheld: 9 })],
  [1.0, s => ({ x: QX, y: 1010, zoom: 1.42 + s * 0.05, handheld: 4 })],
  [1.95, s => ({ x: 350, y: 1130, zoom: 1.5 + s * 0.02, handheld: 3 })],
  [4.45, () => ({ x: 490, y: 1115, zoom: 2.0, handheld: 10 })],
  [6.15, s => ({ x: 350, y: 1130, zoom: 1.55 + s * 0.03, handheld: 3 })],
  [9.1, s => ({ x: 790, y: 1100, zoom: 1.72 + s * 0.03, handheld: 3 })],
  [12.0, s => ({ x: QX, y: 1010, zoom: 1.45 + s * 0.06, handheld: 3 })],
  [14.15, () => ({ x: QX, y: 950, zoom: 1.28, roll: 0.045, handheld: 11 })],
  [16.4, s => ({ x: 720 + s * 110, y: 880, zoom: 0.72 + s * 0.05, handheld: 2 })],
  [HONEY_AT, s => ({ x: QX, y: 880, zoom: 1.7 + s * 0.08, handheld: 7 })],
  [21.6, () => ({ x: QX, y: 990, zoom: 1.45, handheld: 3 })],
  [24.1, () => ({ x: 490, y: 1115, zoom: 2.05, handheld: 12 })],
  [25.2, s => ({ x: 950, y: 1000, zoom: 1.22 + s * 0.03, handheld: 3 })],
  [27.9, () => ({ x: 490, y: 1050, zoom: 1.55, handheld: 2 })],
  [29.65, s => ({ x: 350, y: 1115, zoom: 1.5 + s * 0.05, handheld: 3 })],
  [31.9, s => ({ x: 650, y: 1010, zoom: 0.8 + s * 0.01, handheld: 2 })],
];

const STAMPS: [number, string, string][] = [
  [9.95, '¡x3!', '#d0182e'],
  [HONEY_AT, '¡PLOF!', '#c2560a'],
  [20.4, '¡AVISPA!', '#17120c'],
  [30.55, '¡MOSCA!', '#33b6d8'],
];

const SPEAKER: Record<string, { name: string; color: string }> = {
  zumbi: { name: 'ZUMBI', color: '#d2332b' },
  melinda: { name: 'DOÑA MELINDA', color: '#2a7fd0' },
  bruno: { name: 'BRUNO, EL ZÁNGANO', color: '#1f8a4c' },
  reina: { name: 'LA REINA', color: '#7b1f8f' },
  narrador: { name: 'COLMENA DEL OLIVAR', color: '#8a5a12' },
};

interface Cell { c: V; color: string; kind: number; seed: number }

export class ColmenaScene extends Stage {
  private readonly cam = new Camera(540, { width: W, height: H, stiffness: 7, damping: 5, handheld: 3, ease: 3 });
  private readonly melinda = new Bicho({ name: 'melinda', kind: 'abeja', x: 205, ground: FLOOR, scale: 0.95, seed: 11, body: '#eaa83a', band: '#6b3d1c', head: '#ecb24c', limb: '#5a3618', iris: '#3b6fd0' });
  private readonly zumbi = new Bicho({ name: 'zumbi', kind: 'mosca', x: 490, ground: FLOOR, scale: 0.92, seed: 23, body: '#f4b833', band: '#3d2510', head: '#f2c04a', limb: '#3a2412', iris: '#000000' });
  private readonly bruno = new Bicho({ name: 'bruno', kind: 'zangano', x: 790, ground: FLOOR, scale: 1.0, seed: 37, body: '#cf7d2c', band: '#4a2a14', head: '#da8d3a', limb: '#4a2a14', iris: '#2f8a4c' });
  private readonly reina = new Bicho({ name: 'reina', kind: 'reina', x: QX, ground: DAIS, scale: 1.08, seed: 51, body: '#d7902c', band: '#5a3214', head: '#c98530', limb: '#3a2010', iris: '#7b1f8f' });
  private readonly cast: Record<string, Bicho>;
  private readonly cells: Cell[] = [];
  private shot = -1;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: DUR, width: W, height: H, preroll: 0.6 });
    this.paper.light = { x: -0.5, y: 0.85 };
    this.paper.shadowColor = 'rgba(30, 10, 0, 0.45)';
    this.cast = { melinda: this.melinda, zumbi: this.zumbi, bruno: this.bruno, reina: this.reina };
    const R = 64, dx = R * Math.sqrt(3), dy = R * 1.5;
    const tones = ['#f2a51a', '#e8901a', '#f7b733', '#d97a12', '#ffcf4a', '#eb9a22'];
    const accents = ['#2747a0', '#b3122e', '#1f8a4c', '#5b2a86'];
    for (let row = -12; row < 30; row++) for (let col = -10; col < 22; col++) {
      const seed = (row + 50) * 131 + col + 50;
      const r = hash(seed), r2 = hash(seed * 7 + 3);
      const kind = r < 0.16 ? 1 : r < 0.36 ? 2 : r < 0.42 ? 3 : 0; // 1 capped, 2 honey, 3 accent
      const color = kind === 1 ? '#f6e3a6' : kind === 2 ? '#c96a0c' : kind === 3 ? accents[Math.floor(r2 * 4)] : tones[Math.floor(r2 * tones.length)];
      this.cells.push({ c: { x: col * dx + (row % 2 ? dx / 2 : 0), y: row * dy }, color, kind, seed });
    }
  }

  protected start(): void {
    this.cam.cut(SHOTS[0][1](0));
    this.shot = 0;
  }

  private lineAt(t: number): { line: Line; idx: number } | null {
    let found: { line: Line; idx: number } | null = null;
    LINES.forEach((l, idx) => { if (t >= l.at) found = { line: l, idx }; });
    return found;
  }

  private speakingAt(t: number): Line | null {
    for (const l of LINES) if (t >= l.at && t <= l.at + l.dur) return l;
    return null;
  }

  protected update(t: number, dt: number): void {
    for (const b of Object.values(this.cast)) b.rest();
    if (!this.settling) this.direct(t);
    this.reina.reveal = easeInOut(clamp((t - REVEAL[0]) / (REVEAL[1] - REVEAL[0])));
    this.reina.honeyAt = t >= HONEY_AT ? HONEY_AT : Infinity;
    for (const b of Object.values(this.cast)) b.update(dt, t);
  }

  private direct(t: number): void {
    const cur = this.lineAt(t), speaking = this.speakingAt(t);
    const idx = cur ? cur.idx : 0;
    const who = speaking?.who ?? null;
    const target = who && this.cast[who] ? this.cast[who].headCenter() : null;
    const set = (name: string, o: Partial<Intent>) => Object.assign(this.cast[name].intent, o);
    for (const [name, b] of Object.entries(this.cast)) {
      b.intent.look = target && name !== who ? target : name === 'reina' ? this.zumbi.headCenter() : this.reina.headCenter();
    }
    if (speaking && this.cast[speaking.who]) {
      set(speaking.who, { talking: true, shouting: speaking.mode === 'shout', pose: speaking.mode === 'shout' ? 'shout' : 'talk' });
    }
    const zs = { talking: who === 'zumbi', shouting: who === 'zumbi' && speaking?.mode === 'shout' };
    switch (idx) {
      case 0: set('melinda', { brow: 'up' }); set('bruno', { pose: 'shock', brow: 'up' }); set('reina', { pose: 'proud', look: null }); break;
      case 1: set('melinda', { pose: 'whisper', dir: 1, brow: 'up' }); set('zumbi', { brow: 'angry' }); break;
      case 2: set('zumbi', { ...zs, pose: 'point', dir: 1, brow: 'angry' }); set('melinda', { pose: 'shock', brow: 'up' }); break;
      case 3: set('melinda', { pose: 'whisper', dir: 1, brow: 'worried' }); set('bruno', { brow: 'worried' }); break;
      case 4: set('bruno', { pose: 'talk', brow: 'worried' }); set('melinda', { pose: 'shock', brow: 'up' }); break;
      case 5: set('zumbi', { ...zs, pose: 'point', dir: 1, brow: 'angry' }); set('reina', { pose: 'proud', brow: 'angry' }); break;
      case 6: set('reina', { buzz: 1, brow: 'angry' }); for (const n of ['melinda', 'zumbi', 'bruno']) set(n, { pose: 'cower', brow: 'worried', look: this.reina.headCenter() }); break;
      case 7: {
        const drop = this.dropPos(t);
        for (const n of Object.keys(this.cast)) set(n, { look: drop ?? this.reina.headCenter(), brow: 'up' });
        if (t >= HONEY_AT) set('reina', { pose: 'shock', brow: 'worried', lid: 0 });
        else set('reina', { pose: 'proud' });
        break;
      }
      case 8: set('bruno', { pose: 'point', dir: 1, brow: 'up' }); set('reina', { pose: 'shock', brow: 'worried' }); set('melinda', { pose: 'shock', brow: 'up' }); set('zumbi', { pose: 'shock', brow: 'up' }); break;
      case 9: set('reina', { pose: 'smug', dir: -1 }); set('melinda', { pose: 'shock' }); set('bruno', { pose: 'shock', brow: 'worried' }); break;
      case 10: set('zumbi', { ...zs, pose: 'point', dir: 1, brow: 'angry', buzz: 1 }); set('reina', { pose: 'smug', dir: -1 }); break;
      case 11: set('reina', { pose: 'point', dir: -1, look: this.zumbi.headCenter() }); set('zumbi', { brow: 'worried' }); break;
      case 12: set('zumbi', { pose: 'count', brow: 'worried', turn: t < 28.75 ? -1 : t < 29.4 ? 1 : 0, look: null }); set('reina', { pose: 'smug', dir: -1 }); break;
      case 13: set('zumbi', { pose: 'sad', brow: 'worried', lid: 0.35 }); set('melinda', { pose: 'talk', dir: 1 }); set('reina', { pose: 'smug', dir: -1 }); break;
      default:
        for (const n of Object.keys(this.cast)) set(n, { look: null });
        set('zumbi', { pose: 'sad', brow: 'worried', lid: 0.3 }); set('reina', { pose: 'smug', dir: -1 }); set('bruno', { brow: 'up' }); set('melinda', { brow: 'up' });
    }
  }

  /** The honey drop: forms on the stalactite above the queen, then falls onto her crown. */
  private dropPos(t: number): V | null {
    if (t < DROP_FORM || t >= HONEY_AT) return null;
    if (t < DROP_FALL) return { x: QX, y: CEIL + 30 + 55 * easeInOut((t - DROP_FORM) / (DROP_FALL - DROP_FORM)) };
    const u = (t - DROP_FALL) / (HONEY_AT - DROP_FALL);
    return { x: QX, y: CEIL + 85 + (this.reina.headCenter().y - 90 - CEIL - 85) * u * u };
  }

  protected lateUpdate(t: number, dt: number): void {
    let k = 0;
    for (let i = 0; i < SHOTS.length; i++) if (t >= SHOTS[i][0]) k = i;
    const f = SHOTS[k][1](t - SHOTS[k][0]);
    if (k !== this.shot) { this.cam.cut(f); this.shot = k; } else this.cam.frame(f, dt, t);
  }

  probe() {
    return { ...super.probe(), shot: this.shot, zoom: this.cam.zoom, reveal: this.reina.reveal, line: this.lineAt(this.time)?.idx ?? -1 };
  }

  // ---------------- drawing ----------------

  protected draw(t: number): void {
    const { ctx, paper, cam } = this;
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#3a1a04'); bg.addColorStop(1, '#170902');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    cam.layer(paper, 0.8, v => this.drawWall(v, t));
    cam.layer(paper, 1, () => {
      this.drawCeiling(t);
      this.drawFloor();
      this.drawDais();
      const z = cam.zoom;
      this.reina.draw(paper, t, z);
      this.bruno.draw(paper, t, z);
      this.melinda.draw(paper, t, z);
      this.zumbi.draw(paper, t, z);
      this.drawDrop(t);
      this.drawPollen(t);
      this.drawSplash(t);
    });
    this.drawLight(t);
    vignette(ctx, [20, 6, 0], 0.55, 0.5);
    this.drawWingCount(t);
    this.drawStamps(t);
    this.drawFlash(t);
    grain(ctx, Math.floor(t * 30), 0.05);
    this.drawProgress(t);
    this.drawTitle(t);
    this.drawSubtitles(t);
  }

  private drawWall(v: { from: number; to: number; top: number; bottom: number }, t: number): void {
    const ctx = this.paper.context, R = 64;
    const light = { x: 1060, y: 380 };
    const all = new Path2D();
    for (const cell of this.cells) {
      const { c } = cell;
      if (c.x < v.from - R || c.x > v.to + R || c.y < v.top - R || c.y > v.bottom + R) continue;
      const d = Math.hypot(c.x - light.x, c.y - light.y);
      const lit = clamp(1 - d / 1500);
      const flick = 0.06 * noise1(t * 0.7 + cell.seed * 0.1, cell.seed);
      const base = mix(cell.color, '#1c0b02', (1 - lit) * 0.62 - flick);
      const pts = hexPts(c, R - 3);
      ctx.fillStyle = glass(ctx, c, R, base, 0.25 + lit * 0.4);
      ctx.fill(pathOf(pts));
      if (cell.kind === 2) { // honey meniscus
        ctx.fillStyle = 'rgba(255,220,120,0.22)';
        ctx.beginPath(); ctx.ellipse(c.x - 10, c.y - 18, R * 0.4, R * 0.18, -0.3, 0, Math.PI * 2); ctx.fill();
      }
      if (cell.kind === 1) { // wax cap dome
        ctx.strokeStyle = 'rgba(120,70,10,0.35)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(c.x, c.y + 8, R * 0.45, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      }
      mottle(ctx, c, R, cell.seed, 2);
      const p = pathOf(pts);
      all.addPath(p);
    }
    ctx.save();
    ctx.strokeStyle = LEAD; ctx.lineWidth = 13; ctx.lineJoin = 'round';
    ctx.stroke(all);
    ctx.restore();
    // rose window: the hive entrance, light pouring in
    const rc = light, rr = 210;
    ctx.save();
    const g = ctx.createRadialGradient(rc.x, rc.y, 10, rc.x, rc.y, rr);
    g.addColorStop(0, '#fffbe6'); g.addColorStop(0.55, '#ffe6a0'); g.addColorStop(1, '#f2b43a');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(rc.x, rc.y, rr, 0, Math.PI * 2); ctx.fill();
    const petals = ['#2747a0', '#b3122e', '#1f8a4c', '#5b2a86', '#e0901a', '#2747a0', '#b3122e', '#1f8a4c'];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + t * 0.03;
      const pc = { x: rc.x + Math.cos(a) * rr * 0.62, y: rc.y + Math.sin(a) * rr * 0.62 };
      const pts = ellipse(pc, rr * 0.3, rr * 0.17, 18, a);
      ctx.fillStyle = glass(ctx, pc, rr * 0.3, petals[k], 0.55);
      ctx.fill(pathOf(pts));
      lead(ctx, pts, 8);
      lead(ctx, [rc, { x: rc.x + Math.cos(a + Math.PI / 8) * rr, y: rc.y + Math.sin(a + Math.PI / 8) * rr }], 7, false, false);
    }
    const hub = ellipse(rc, 56, 56, 6, t * 0.03);
    ctx.fillStyle = glass(ctx, rc, 60, '#ffd23f', 0.7); ctx.fill(pathOf(hub)); lead(ctx, hub, 8, true, false);
    lead(ctx, ellipse(rc, rr, rr, 48), 16);
    ctx.restore();
  }

  private drawCeiling(t: number): void {
    const ctx = this.paper.context;
    const pts: V[] = [{ x: -800, y: -1200 }, { x: 2000, y: -1200 }];
    for (let x = 2000; x >= -800; x -= 40) pts.push({ x, y: CEIL - 40 + noise1(x * 0.01, 3) * 26 });
    ctx.fillStyle = glass(ctx, { x: 600, y: -200 }, 1200, '#7a3a08', 0.2);
    ctx.fill(pathOf(pts));
    lead(ctx, pts.slice(2), 14, false, false);
    // honey stalactites
    for (const sx of [130, 420, 760, QX, 1330, -150]) {
      const len = sx === QX ? 46 : 30 + hash(sx) * 50 + Math.sin(t * 0.8 + sx) * 4;
      const y0 = CEIL - 40 + noise1(sx * 0.01, 3) * 26;
      const p = [{ x: sx - 30, y: y0 - 6 }, { x: sx + 30, y: y0 - 6 }, { x: sx + 12, y: y0 + len * 0.6 }, { x: sx, y: y0 + len }, { x: sx - 12, y: y0 + len * 0.6 }];
      ctx.fillStyle = glass(ctx, { x: sx, y: y0 + len / 2 }, 40, '#e8a21c', 0.6);
      ctx.fill(pathOf(smoothClosed(p, 4)));
      lead(ctx, p, 7);
    }
  }

  private drawFloor(): void {
    const ctx = this.paper.context;
    const top: V[] = [];
    for (let x = -800; x <= 2000; x += 40) top.push({ x, y: FLOOR - 6 + noise1(x * 0.012, 7) * 10 });
    const pts = [...top, { x: 2000, y: 3200 }, { x: -800, y: 3200 }];
    ctx.fillStyle = glass(ctx, { x: 500, y: FLOOR + 100 }, 1100, '#d9a441', 0.35);
    ctx.fill(pathOf(pts));
    ctx.save(); ctx.clip(pathOf(pts));
    const R = 54, dx = R * Math.sqrt(3), all = new Path2D();
    for (let row = 0; row < 14; row++) for (let col = -6; col < 14; col++) {
      const c = { x: col * dx + (row % 2 ? dx / 2 : 0), y: FLOOR + 40 + row * R * 1.5 };
      const h = hexPts(c, R - 2);
      ctx.fillStyle = glass(ctx, c, R, mix('#f0cf7a', '#3a1a04', clamp(row * 0.09 + hash(row * 31 + col) * 0.15)), 0.3);
      ctx.fill(pathOf(h));
      all.addPath(pathOf(h));
    }
    ctx.strokeStyle = LEAD; ctx.lineWidth = 11; ctx.stroke(all);
    ctx.restore();
    lead(ctx, top, 14, false, false);
  }

  private drawDais(): void {
    const ctx = this.paper.context, x0 = 900, x1 = 1280;
    const pts = [{ x: x0, y: DAIS + 4 }, { x: x0 + 30, y: DAIS - 12 }, { x: x1 - 30, y: DAIS - 12 }, { x: x1, y: DAIS + 4 }, { x: x1 + 20, y: FLOOR + 6 }, { x: x0 - 20, y: FLOOR + 6 }];
    ctx.fillStyle = glass(ctx, { x: QX, y: DAIS + 40 }, 260, '#7b1f8f', 0.45);
    ctx.fill(pathOf(pts));
    // gold scallops
    for (let k = 0; k < 6; k++) {
      const c = { x: x0 + 40 + k * ((x1 - x0 - 80) / 5), y: DAIS + 52 };
      const e = ellipse(c, 24, 24, 16);
      ctx.fillStyle = glass(ctx, c, 26, '#f0b32e', 0.6); ctx.fill(pathOf(e)); lead(ctx, e, 6);
    }
    lead(ctx, pts, 12, true, false);
    lead(ctx, [{ x: x0 + 10, y: DAIS + 18 }, { x: x1 - 10, y: DAIS + 18 }], 8, false, false);
  }

  private drawDrop(t: number): void {
    const p = this.dropPos(t);
    if (!p) return;
    const ctx = this.paper.context;
    const forming = t < DROP_FALL;
    const r = 30 + (forming ? 14 * ((t - DROP_FORM) / (DROP_FALL - DROP_FORM)) : 14);
    const neckY = forming ? CEIL + 10 : p.y - r * 2.4;
    const pts = [{ x: p.x, y: neckY }, { x: p.x + r * 0.35, y: p.y - r * 0.9 }, { x: p.x + r, y: p.y }, { x: p.x + r * 0.7, y: p.y + r * 0.8 }, { x: p.x, y: p.y + r * 1.05 }, { x: p.x - r * 0.7, y: p.y + r * 0.8 }, { x: p.x - r, y: p.y }, { x: p.x - r * 0.35, y: p.y - r * 0.9 }];
    ctx.fillStyle = glass(ctx, p, r * 1.3, '#f0a81c', 0.7);
    ctx.fill(pathOf(smoothClosed(pts, 5)));
    lead(ctx, pts, 6);
    ctx.fillStyle = 'rgba(255,255,240,0.85)';
    ctx.beginPath(); ctx.ellipse(p.x - r * 0.35, p.y - r * 0.1, r * 0.18, r * 0.3, 0.3, 0, Math.PI * 2); ctx.fill();
    // glow so it reads in the wide shot
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4);
    g.addColorStop(0, 'rgba(255,200,80,0.55)'); g.addColorStop(1, 'rgba(255,200,80,0)');
    ctx.fillStyle = g; ctx.fillRect(p.x - r * 4, p.y - r * 4, r * 8, r * 8);
    ctx.restore();
  }

  private drawSplash(t: number): void {
    const u = t - HONEY_AT;
    if (u < 0 || u > 0.9) return;
    const ctx = this.paper.context, c = this.reina.headCenter();
    for (let k = 0; k < 12; k++) {
      const a = -Math.PI / 2 + (hash(k * 7) - 0.5) * 2.6, sp = 320 + hash(k * 13) * 380;
      const x = c.x + Math.cos(a) * sp * u, y = c.y - 80 + Math.sin(a) * sp * u + 1400 * u * u;
      const r = (7 + hash(k) * 9) * (1 - u * 0.6);
      ctx.fillStyle = glass(ctx, { x, y }, r, '#f0a81c', 0.6);
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = LEAD; ctx.lineWidth = 3; ctx.stroke();
    }
  }

  private drawPollen(t: number): void {
    if (t < 12.0 || t > 16.3) return;
    const ctx = this.paper.context, s = this.reina.s.scale;
    for (let k = 0; k < 26; k++) {
      const life = 1.6, ph = (t * 0.8 + hash(k * 3)) % 1;
      const x = QX + (hash(k * 5) - 0.5) * 150 * s + Math.sin(t * 2 + k) * 10;
      const y = DAIS - 260 * s + hash(k * 9) * 200 * s + ph * life * 140;
      const a = Math.sin(ph * Math.PI);
      ctx.fillStyle = `rgba(255,214,70,${0.85 * a})`;
      ctx.beginPath(); ctx.arc(x, y, 4 + hash(k) * 4, 0, Math.PI * 2); ctx.fill();
    }
  }

  private drawLight(t: number): void {
    const ctx = this.ctx, rc = this.cam.toScreen({ x: 1060, y: 380 }, 0.8);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let k = 0; k < 4; k++) {
      const a = 1.95 + k * 0.17 + Math.sin(t * 0.3 + k) * 0.02, len = 2600, w = 60 + k * 30;
      const ex = rc.x + Math.cos(a) * len, ey = rc.y + Math.sin(a) * len;
      const nx = -Math.sin(a), ny = Math.cos(a);
      const g = ctx.createLinearGradient(rc.x, rc.y, ex, ey);
      const al = 0.1 + 0.04 * Math.sin(t * 0.9 + k * 2);
      g.addColorStop(0, `rgba(255,226,150,${al})`); g.addColorStop(1, 'rgba(255,226,150,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(rc.x + nx * 20, rc.y + ny * 20); ctx.lineTo(ex + nx * w, ey + ny * w); ctx.lineTo(ex - nx * w, ey - ny * w); ctx.lineTo(rc.x - nx * 20, rc.y - ny * 20); ctx.fill();
    }
    const g = ctx.createRadialGradient(rc.x, rc.y, 0, rc.x, rc.y, 700 * this.cam.zoom);
    g.addColorStop(0, 'rgba(255,230,160,0.35)'); g.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  private drawFlash(t: number): void {
    let a = 0;
    for (const l of LINES) if (l.mode === 'shout') a = Math.max(a, t >= l.at && t < l.at + 0.25 ? 0.32 * (1 - (t - l.at) / 0.25) : 0);
    if (t >= HONEY_AT && t < HONEY_AT + 0.2) a = Math.max(a, 0.45 * (1 - (t - HONEY_AT) / 0.2));
    if (a <= 0) return;
    this.ctx.save(); this.ctx.globalCompositeOperation = 'screen'; this.ctx.fillStyle = `rgba(255,236,170,${a})`; this.ctx.fillRect(0, 0, W, H); this.ctx.restore();
  }

  /** A pane of stained glass with lead, holding text: used for stamps, labels and the title. */
  private plaque(text: string, c: V, font: string, size: number, fill: string, color: string, rot: number, pad = 28): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(c.x, c.y); ctx.rotate(rot);
    ctx.font = `${size}px ${font}`;
    const w = ctx.measureText(text).width + pad * 2, h = size * 1.25;
    const pts = [{ x: -w / 2, y: -h / 2 }, { x: w / 2, y: -h / 2 }, { x: w / 2, y: h / 2 }, { x: -w / 2, y: h / 2 }];
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
    ctx.fillStyle = glass(ctx, { x: 0, y: 0 }, w * 0.6, fill, 0.45);
    ctx.fill(pathOf(pts));
    ctx.shadowColor = 'transparent';
    lead(ctx, pts, 10, true, false);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.strokeStyle = LEAD; ctx.lineWidth = size * 0.16;
    ctx.strokeText(text, 0, size * 0.04);
    ctx.fillStyle = color; ctx.fillText(text, 0, size * 0.04);
    ctx.restore();
  }

  private drawStamps(t: number): void {
    for (const [at, text, fill] of STAMPS) {
      const u = t - at;
      if (u < 0 || u > 1.6) continue;
      const s = overshoot(clamp(u / 0.28)), fade = clamp((1.6 - u) / 0.25);
      this.ctx.save(); this.ctx.globalAlpha = fade;
      this.ctx.translate(W / 2, 560); this.ctx.scale(0.4 + s * 0.6, 0.4 + s * 0.6);
      this.plaque(text, { x: 0, y: 0 }, 'Anton', 130, fill, fill === '#17120c' ? '#ffd51c' : '#fff8e6', -0.08);
      this.ctx.restore();
    }
  }

  private drawWingCount(t: number): void {
    if (t < 28.2 || t > 29.75) return;
    const marks: [number, number, string][] = [[28.3, -1, '1'], [28.9, 1, '2']];
    for (const [at, side, label] of marks) {
      if (t < at) continue;
      const p = this.cam.toScreen(this.zumbi.wingTip(side), 1);
      const s = overshoot(clamp((t - at) / 0.25));
      this.ctx.save(); this.ctx.translate(p.x, p.y - 40); this.ctx.scale(s, s);
      this.plaque(label, { x: 0, y: 0 }, 'Anton', 110, '#33b6d8', '#fff8e6', 0, 22);
      this.ctx.restore();
    }
    if (t > 29.3) {
      const s = overshoot(clamp((t - 29.3) / 0.25));
      this.ctx.save(); this.ctx.translate(W / 2, 560); this.ctx.scale(s, s);
      this.plaque('¿3? ¿4?', { x: 0, y: 0 }, 'Anton', 110, '#d0182e', '#fff8e6', 0.05);
      this.ctx.restore();
    }
  }

  private drawProgress(t: number): void {
    const ctx = this.ctx, x0 = 40, x1 = W - 40, y = 34, h = 26;
    const u = clamp(t / DUR), xm = x0 + (x1 - x0) * u;
    const frame = [{ x: x0, y }, { x: x1, y }, { x: x1, y: y + h }, { x: x0, y: y + h }];
    ctx.fillStyle = 'rgba(40,16,2,0.85)'; ctx.fill(pathOf(frame));
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#ffe08a'); g.addColorStop(1, '#e0900e');
    ctx.fillStyle = g; ctx.fillRect(x0, y, xm - x0, h);
    // drip at the front
    ctx.beginPath(); ctx.ellipse(xm, y + h + 8 + Math.sin(t * 4) * 2, 8, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.strokeStyle = LEAD; ctx.lineWidth = 4;
    for (let k = 1; k < 12; k++) { const x = x0 + ((x1 - x0) * k) / 12; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + h); ctx.stroke(); }
    ctx.restore();
    lead(ctx, frame, 8, true, false);
  }

  private drawTitle(t: number): void {
    const ctx = this.ctx, cy = 205, w = 900, h = 190, x0 = W / 2 - w / 2;
    const drop = overshoot(clamp(t / 0.5));
    ctx.save();
    ctx.translate(0, (1 - drop) * -300);
    const sway = Math.sin(t * 1.4) * 4;
    // banner with folded tails
    const body = [{ x: x0, y: cy - h / 2 + sway }, { x: x0 + w, y: cy - h / 2 - sway }, { x: x0 + w, y: cy + h / 2 - sway }, { x: x0, y: cy + h / 2 + sway }];
    for (const side of [-1, 1]) {
      const ex = side < 0 ? x0 : x0 + w;
      const tail = [{ x: ex, y: cy - h / 2 + 30 }, { x: ex + side * 70, y: cy - h / 2 + 40 }, { x: ex + side * 40, y: cy + 10 }, { x: ex + side * 70, y: cy + h / 2 + 20 }, { x: ex, y: cy + h / 2 }];
      ctx.fillStyle = glass(ctx, { x: ex, y: cy }, 90, '#7d0f22', 0.3); ctx.fill(pathOf(tail)); lead(ctx, tail, 9, true, false);
    }
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
    ctx.fillStyle = glass(ctx, { x: W / 2, y: cy }, w * 0.55, '#b3122e', 0.45);
    ctx.fill(pathOf(body));
    ctx.shadowColor = 'transparent';
    // inner gold border
    const inner = body.map(p => ({ x: p.x + (p.x < W / 2 ? 16 : -16), y: p.y + (p.y < cy ? 14 : -14) }));
    ctx.strokeStyle = '#f0b32e'; ctx.lineWidth = 6; ctx.stroke(pathOf(inner));
    lead(ctx, body, 11, true, false);
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    const lines: [string, number, string, number][] = [[TITLE[0], 62, '#fff4d6', cy - 14], [TITLE[1], 86, '#ffd23f', cy + 72]];
    for (const [s, size, col, y] of lines) {
      ctx.font = `${size}px Anton`;
      ctx.strokeStyle = LEAD; ctx.lineWidth = size * 0.17; ctx.strokeText(s, W / 2, y);
      ctx.fillStyle = col; ctx.fillText(s, W / 2, y);
    }
    ctx.restore();
  }

  private drawSubtitles(t: number): void {
    const cur = this.lineAt(t);
    if (!cur) return;
    const { line } = cur;
    const next = LINES[cur.idx + 1];
    if (t > line.at + line.dur + 0.5 && (!next || t < next.at)) return;
    const ctx = this.ctx, size = 84, maxW = 960;
    ctx.font = `${size}px Anton`;
    const words = line.text.split(' ');
    // word timing by length
    const total = words.reduce((a, w) => a + w.length + 1, 0);
    let acc = 0, active = words.length - 1;
    const p = clamp((t - line.at) / line.dur) * total;
    for (let i = 0; i < words.length; i++) { acc += words[i].length + 1; if (p < acc) { active = i; break; } }
    // wrap
    const rows: number[][] = [[]];
    let rowW = 0;
    const space = ctx.measureText(' ').width;
    words.forEach((w, i) => {
      const ww = ctx.measureText(w.toUpperCase()).width;
      if (rowW + ww > maxW && rows[rows.length - 1].length) { rows.push([]); rowW = 0; }
      rows[rows.length - 1].push(i); rowW += ww + space;
    });
    const lh = size * 1.12, y0 = 1650 - ((rows.length - 1) * lh) / 2;
    const pop = overshoot(clamp((t - line.at) / 0.18));
    // speaker plaque
    const sp = SPEAKER[line.who];
    if (sp) {
      ctx.save(); ctx.translate(W / 2, y0 - size - 22); ctx.scale(pop, pop);
      this.plaque(sp.name, { x: 0, y: 0 }, 'Archivo Black', 34, sp.color, '#fff8e6', 0, 22);
      ctx.restore();
    }
    ctx.save();
    ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    rows.forEach((row, r) => {
      const ws = row.map(i => words[i].toUpperCase());
      const width = ws.reduce((a, w) => a + ctx.measureText(w).width, 0) + space * (ws.length - 1);
      let x = W / 2 - width / 2;
      const y = y0 + r * lh + size * 0.35;
      row.forEach((i, k) => {
        const w = ws[k], ww = ctx.measureText(w).width;
        const on = i === active, big = on ? 1.1 : 1;
        ctx.save();
        ctx.translate(x + ww / 2, y - size * 0.35);
        ctx.scale(big * (0.85 + 0.15 * pop), big * (0.85 + 0.15 * pop));
        ctx.textAlign = 'center';
        ctx.strokeStyle = LEAD; ctx.lineWidth = 17; ctx.strokeText(w, 0, size * 0.35);
        ctx.fillStyle = on ? '#ffc83a' : i < active ? '#fff4d6' : 'rgba(255,244,214,0.92)';
        ctx.fillText(w, 0, size * 0.35);
        ctx.restore();
        x += ww + space;
      });
    });
    ctx.restore();
  }

  // ---------------- sound ----------------

  soundtrack(sr: number): Stereo {
    const m = new Mixer(DUR, sr).bus('bed', { gain: 0.5 }).bus('music', { gain: 0.55, reverb: 0.25 }).bus('sfx', { gain: 0.9, reverb: 0.12 });
    // hive hum
    m.add('bed', 0, voice.tone({ freq: t => 118 + Math.sin(t * 0.7) * 3, length: DUR, attack: 0.3, release: 0.5, wave: 'saw', voices: 3, detune: 14, cutoff: 420, vibrato: { rate: 6, depth: 0.012 }, seed: 3 }, sr), { gain: 0.12 });
    m.add('bed', 0, voice.tone({ freq: 236, length: DUR, attack: 0.3, release: 0.5, wave: 'triangle', voices: 2, detune: 9, cutoff: 900, vibrato: { rate: 9, depth: 0.02 }, seed: 5 }, sr), { gain: 0.035, pan: 0.3 });

    // bouncy pizzicato in D major, 132 bpm, in three stretches
    const bpm = 132, beat = 60 / bpm;
    const chords = [[50, 54, 57, 62], [55, 59, 62, 67], [57, 61, 64, 69], [50, 54, 57, 62]];
    const play = (from: number, to: number, seedBase: number, minor = false) => {
      for (let b = 0; from + b * beat * 0.5 < to - 0.1; b++) {
        const at = from + b * beat * 0.5, bar = Math.floor(b / 8) % 4, ch = chords[bar].map(n => n - (minor && n % 12 === 6 ? 1 : 0));
        if (b % 2 === 0) m.add('music', at, instrument.bass(ch[0] - 12, sr, { seed: seedBase + b, decay: 0.5 }), { gain: 0.5 });
        const pat = [1, 2, 3, 2, 1, 3, 2, 0];
        m.add('music', at, instrument.harp(ch[pat[b % 8]] + 12, sr, { seed: seedBase + b * 3, decay: 0.35, brightness: 0.6 }), { gain: 0.28, pan: (b % 2 ? 0.25 : -0.25) });
      }
    };
    play(0.05, 16.3, 100);
    play(21.6, 27.9, 300);
    play(31.9, DUR - 0.3, 500);
    // tension under the drop: ticking pizz that slows, and a rising whistle
    for (let k = 0; k < 10; k++) { const at = 16.45 + k * 0.17 + k * k * 0.006; m.add('music', at, instrument.harp(81 - (k % 2) * 5, sr, { seed: 900 + k, decay: 0.2, brightness: 0.8 }), { gain: 0.2 }); }
    m.add('sfx', DROP_FALL, voice.tone({ freq: u => 1400 - u * 2200, length: HONEY_AT - DROP_FALL, release: 0.05, wave: 'sine', seed: 7 }, sr), { gain: 0.12 });
    m.add('sfx', DROP_FORM, voice.tone({ freq: u => 300 + u * 180, length: DROP_FALL - DROP_FORM, release: 0.1, wave: 'triangle', cutoff: 1200, vibrato: { rate: 3, depth: 0.05 }, seed: 8 }, sr), { gain: 0.08 });
    // the PLOF
    m.add('sfx', HONEY_AT, voice.thump({ duration: 0.6, seed: 11, from: 180, to: 55, sweep: 0.12, decay: 0.25, click: 0.5, tone: 0.3 }, sr), { gain: 0.9 });
    m.add('sfx', HONEY_AT, voice.noise({ duration: 0.5, seed: 12, filter: 'lowpass', freq: 900, decay: 0.2, crackle: 0.4 }, sr), { gain: 0.5 });
    // paint sliding off: a gloopy squelch
    m.add('sfx', REVEAL[0], voice.noise({ duration: 2.3, seed: 13, filter: 'bandpass', freq: u => 500 + Math.sin(u * 9) * 250, q: 3, level: u => Math.min(1, u * 3) * Math.max(0, 1 - u / 2.3) * 0.9, crackle: 0.35 }, sr), { gain: 0.35 });
    // shouts: a whoosh and a hit
    for (const [k, l] of LINES.entries()) {
      if (l.mode !== 'shout') continue;
      m.add('sfx', Math.max(0, l.at - 0.12), voice.noise({ duration: 0.35, seed: 20 + k, filter: 'bandpass', freq: u => 600 + u * 5000, q: 0.8, attack: 0.15, decay: 0.1 }, sr), { gain: 0.25 });
      m.add('sfx', l.at, voice.thump({ duration: 0.4, seed: 40 + k, from: 120, to: 45, sweep: 0.1, decay: 0.18, click: 0.3 }, sr), { gain: 0.5 });
    }
    // the queen's angry buzz
    m.add('sfx', 14.2, voice.tone({ freq: t => 210 + Math.sin(t * 40) * 12, length: 2.0, attack: 0.05, release: 0.2, wave: 'saw', voices: 2, detune: 20, cutoff: 1800, seed: 9 }, sr), { gain: 0.09 });
    m.add('sfx', 24.15, voice.tone({ freq: t => 330 + Math.sin(t * 50) * 20, length: 0.9, attack: 0.02, release: 0.15, wave: 'saw', voices: 2, detune: 25, cutoff: 2400, seed: 10 }, sr), { gain: 0.07 });
    // stamps
    for (const [k, [at]] of STAMPS.entries()) m.add('sfx', at, voice.thump({ duration: 0.3, seed: 60 + k, from: 220, to: 90, sweep: 0.06, decay: 0.1, click: 0.8 }, sr), { gain: 0.35 });
    m.add('sfx', 20.4, instrument.chime(84, sr), { gain: 0.2 });
    // counting the wings
    m.add('sfx', 28.3, instrument.chime(88, sr), { gain: 0.35, pan: -0.4 });
    m.add('sfx', 28.9, instrument.chime(91, sr), { gain: 0.35, pan: 0.4 });
    m.add('sfx', 29.3, voice.tone({ freq: 98, length: 0.4, release: 0.05, wave: 'square', cutoff: 900, seed: 14 }, sr), { gain: 0.12 });
    // sad trombone for the fly
    [[30.5, 62, 0.32], [30.85, 61, 0.32], [31.2, 60, 0.32], [31.55, 59, 0.9]].forEach(([at, n, len], k) =>
      m.add('music', at, voice.tone({ freq: hz(n), length: len, attack: 0.03, release: 0.15, wave: 'saw', voices: 2, detune: 8, cutoff: 1100, vibrato: k === 3 ? { rate: 6, depth: 0.03 } : undefined, seed: 70 + k }, sr), { gain: 0.16 }));
    m.add('sfx', 31.95, instrument.mallet(74, sr), { gain: 0.3 });
    return m.render({ reverb: { room: 0.55, damp: 0.5 }, master: -2, ceiling: -1.5, fadeOut: 0.6 });
  }
}

void lighten; void darken;
