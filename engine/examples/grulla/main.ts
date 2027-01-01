import {
  Camera, Particles, Stage, clamp, easeInOut, hash, lerp, noise1, overshoot, screenSpace, smoothstep, vignette, grain, wash,
  type Stereo, type V,
} from '../../src';
import { Crane, Thread, type Kami } from './Crane';
import { diagramStep, progress, stamp, subtitles, title, H, W, type Line } from './hud';
import { buildSoundtrack } from './sound';
import TIMINGS from './timings.json';

const LINES = TIMINGS.lines as Line[];
const L = (i: number) => LINES[i];
const end = (i: number) => L(i).at + L(i).dur;

const KAMI: Record<string, Kami> = {
  pico: { base: '#ff6b7d', dark: '#d63f5a', light: '#ffa3ae', rim: '#ffe3d6' },
  dobla: { base: '#6f8fe8', dark: '#4461c2', light: '#a9bdf5', rim: '#e6ecff' },
  tito: { base: '#58cf86', dark: '#2f9c5c', light: '#9be8b8', rim: '#eafff0' },
  mil: { base: '#f7f0de', dark: '#ddd0ad', light: '#fffaf0', rim: '#ffffff' },
};
const DECO: Kami[] = [
  { base: '#f2b233', dark: '#c98612', light: '#ffd77a', rim: '#fff3d0' },
  { base: '#3fb6b2', dark: '#22837f', light: '#86dcd8', rim: '#e6fffd' },
  { base: '#b99be8', dark: '#8a6cc4', light: '#d9c8f7', rim: '#f6f0ff' },
  { base: '#ff8a3d', dark: '#d9621d', light: '#ffb98a', rim: '#fff0e2' },
  { base: '#e85a9c', dark: '#b8367a', light: '#f7a0c8', rim: '#fff0f7' },
  { base: '#9ad64f', dark: '#6ea52d', light: '#c8ee95', rim: '#f6ffe8' },
];
const BLUES: Kami[] = [
  { base: '#2f5fd6', dark: '#1d3d9a', light: '#6f95ff', rim: '#dfe8ff' },
  { base: '#3d8cf0', dark: '#2260b8', light: '#8ec0ff', rim: '#e6f2ff' },
  { base: '#1f3f9e', dark: '#142a6b', light: '#4f73d6', rim: '#d6e0ff' },
];

type Shot = 'mil' | 'milLetter' | 'milWing' | 'pico' | 'dobla' | 'tito' | 'wide' | 'letter' | 'door';

const ROD = 330, DESK = 1330, DX = 4000;
const U0 = end(6) + 0.05;               // the unfolding starts
const BACK = L(8).at;                    // the letter drops onto the desk
const DOOR = L(9).at + L(9).dur * 0.62;  // cut to the door
const BLUE0 = L(10).at - 0.1;            // the first blue crane slides in
const NBLUE = 64;

export class GrullaScene extends Stage {
  private readonly cam = new Camera(540, { width: W, height: H, stiffness: 7, damping: 6, handheld: 2, ease: 3.2 });
  private readonly threads: Thread[] = [];
  private readonly cast: Record<'pico' | 'dobla' | 'tito', Crane>;
  private readonly mil: Crane;
  private readonly deco: Crane[] = [];
  private readonly blues: Crane[] = [];
  private readonly bits = new Particles({ seed: 7, gravity: 900, drag: 1.6 });
  private readonly shots: [number, Shot][];
  private shot: Shot | null = null;
  private shotAt = 0;
  private kicked = new Set<number>();
  private lastBlue = -1;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: TIMINGS.duration, width: W, height: H, preroll: 1.2 });
    this.paper.light = { x: -0.55, y: 0.8 };
    const th = (x: number, len: number, n: number) => { const t = new Thread(this.world, x, ROD, len, n); this.threads.push(t); return t; };
    const tPico = th(235, 560, 12), tDobla = th(560, 380, 9), tTito = th(860, 500, 11);
    const tA = th(70, 820, 14), tB = th(400, 250, 6), tC = th(715, 280, 7), tD = th(1010, 760, 14);
    this.cast = {
      pico: new Crane({ kami: KAMI.pico, size: 1.42, face: true, lashes: true, seed: 11 }, { thread: tPico, u: 1 }),
      dobla: new Crane({ kami: KAMI.dobla, size: 1.38, face: true, glasses: true, seed: 23 }, { thread: tDobla, u: 1 }),
      tito: new Crane({ kami: KAMI.tito, size: 1.36, face: true, sweat: true, seed: 37 }, { thread: tTito, u: 1 }),
    };
    this.cast.pico.facing = 1; this.cast.dobla.facing = 1; this.cast.tito.facing = -1;
    this.mil = new Crane({ kami: KAMI.mil, size: 1.5, face: true, letter: true, seed: 41 });
    this.mil.facing = -1;
    const deco = (t: Thread, u: number, k: number, size: number, f: number) => {
      const c = new Crane({ kami: DECO[k % DECO.length], size, seed: 100 + this.deco.length }, { thread: t, u });
      c.facing = f; this.deco.push(c);
    };
    deco(tPico, 0.35, 0, 0.55, -1); deco(tPico, 0.66, 1, 0.58, 1);
    deco(tDobla, 0.45, 2, 0.55, 1);
    deco(tTito, 0.33, 3, 0.55, 1); deco(tTito, 0.64, 4, 0.58, -1);
    deco(tA, 0.3, 5, 0.6, 1); deco(tA, 0.6, 1, 0.62, -1); deco(tA, 0.92, 3, 0.66, 1);
    deco(tB, 1, 4, 0.6, -1); deco(tC, 1, 0, 0.6, 1);
    deco(tD, 0.28, 2, 0.6, -1); deco(tD, 0.58, 5, 0.62, 1); deco(tD, 0.9, 0, 0.66, -1);
    for (let i = 0; i < NBLUE; i++) {
      const c = new Crane({ kami: BLUES[i % 3], size: 0.62, seed: 300 + i });
      c.facing = hash(i * 3 + 1) < 0.5 ? -1 : 1;
      this.blues.push(c);
    }
    this.shots = [
      [0, 'mil'], [1.2, 'pico'], [L(1).at, 'dobla'], [L(1).at + L(1).dur * 0.55, 'milLetter'],
      [L(2).at, 'pico'], [L(3).at, 'tito'], [L(4).at, 'dobla'], [L(4).at + L(4).dur * 0.5, 'milWing'],
      [L(5).at, 'wide'], [L(6).at, 'mil'], [U0 - 0.05, 'letter'], [BACK, 'wide'], [L(9).at, 'dobla'], [DOOR, 'door'],
    ];
  }

  private speaker(t: number): Line | null {
    for (const l of LINES) if (t >= l.at && t < l.at + l.dur) return l;
    return null;
  }

  private shotAtTime(t: number): Shot {
    let s: Shot = 'mil';
    for (const [at, k] of this.shots) if (t >= at) s = k;
    return s;
  }

  private blueSpawn(i: number): number { return BLUE0 + 6.3 * (i / NBLUE) ** 0.62; }

  protected update(t: number, dt: number): void {
    if (!this.settling) {
      LINES.forEach((l, i) => {
        if (t < l.at || this.kicked.has(i)) return;
        this.kicked.add(i);
        const who = l.who as 'pico' | 'dobla' | 'tito';
        const c = this.cast[who];
        if (l.mode === 'shout') {
          const all = i === 5 || i === 8;
          this.threads.forEach((th, k) => th.kick((all ? 300 : 90) * (k % 2 ? 1 : -1), dt));
          if (c?.ride) c.ride.thread.kick(380 * c.facing, dt);
          if (c) this.bits.emit(c.pos, 26, { angle: -Math.PI / 2, spread: 2.6, speed: [300, 900], life: [0.8, 1.5], size: [8, 18] });
          this.cue('swish', { gain: all ? 1 : 0.7 });
        } else if (c?.ride) c.ride.thread.kick(120 * c.facing, dt);
      });
    }
    // acting
    const sp = this.speaker(t);
    const who = sp?.who;
    const talkers: Record<string, Crane> = { ...this.cast, mil: this.mil };
    const focus = who && talkers[who] ? talkers[who].pos : { x: 540, y: 1000 };
    for (const [name, c] of Object.entries(talkers)) {
      c.talk = who === name ? 1 : 0;
      const d = { x: focus.x - c.pos.x, y: focus.y - c.pos.y }, n = Math.hypot(d.x, d.y) || 1;
      c.look = name === who ? { x: 0, y: 0.6 } : { x: d.x / n, y: d.y / n };
      c.mood = 0;
    }
    if (t >= U0 && t < BACK + 2) for (const c of Object.values(this.cast)) { c.mood = -1; c.look = { x: (540 - c.pos.x) / 400, y: 1 }; }
    if (t >= L(8).at) this.cast.tito.mood = -1;
    if (t >= L(0).at && t < end(0)) this.cast.pico.mood = -0.6;
    if (t >= L(6).at && t < end(6)) this.mil.mood = 0.2;
    this.mil.collapse = clamp((t - U0) / 0.35);
    for (const c of Object.values(this.cast)) c.update(dt, t);
    this.mil.update(dt, t, { x: 540 + noise1(t * 0.5, 9) * 2, y: DESK - 30 + Math.sin(t * 2.1) * 3 });
    for (const c of this.deco) c.update(dt, t);
    this.bits.update(dt);
    // a soft paper swish each time a blue crane lands
    for (let i = this.lastBlue + 1; i < NBLUE; i++) {
      if (t < this.blueSpawn(i) + 0.5) break;
      this.lastBlue = i;
      if (i === 0) this.cue('boom');
      this.cue('slide', { gain: 0.5 + hash(i) * 0.4, pan: (hash(i + 9) - 0.5) * 1.2, data: { i } });
    }
  }

  private framing(s: Shot, since: number): { x: number; y: number; zoom: number; handheld?: number } {
    const push = 1 + Math.min(since, 4) * 0.025;
    const on = (p: V, zoom: number, sy = 860) => {
      const z = zoom * push, half = 540 / z;
      return { x: clamp(p.x, -160 + half, 1240 - half), y: p.y + (960 - sy) / z, zoom: z };
    };
    switch (s) {
      case 'mil': return on(this.mil.pos, 1.55, 900);
      case 'milLetter': return on({ x: this.mil.pos.x, y: this.mil.pos.y + 10 }, 2.2, 900);
      case 'milWing': return on({ x: this.mil.pos.x + 20, y: this.mil.pos.y - 70 }, 2.4, 880);
      case 'pico': return { ...on(this.cast.pico.pos, 1.55), handheld: 4 };
      case 'dobla': return on(this.cast.dobla.pos, 1.6);
      case 'tito': return { ...on(this.cast.tito.pos, 1.55), handheld: 7 };
      case 'wide': return { x: 540, y: 880, zoom: 1.0 + Math.min(since, 3) * 0.01, handheld: 3 };
      case 'letter': return { x: 540, y: 930, zoom: 1.02 + Math.min(since, 4) * 0.02 };
      case 'door': {
        const z = lerp(1.45, 0.98, smoothstep(BLUE0 - DOOR, BLUE0 - DOOR + 3.5, since));
        return { x: DX + 540, y: lerp(1170, 1020, smoothstep(BLUE0 - DOOR, BLUE0 - DOOR + 3.5, since)), zoom: z };
      }
    }
  }

  protected lateUpdate(t: number): void {
    const s = this.shotAtTime(t);
    if (s !== this.shot) {
      this.shot = s; this.shotAt = t;
      this.cam.cut({ ...this.framing(s, 0), handheld: 2 });
      if (!this.settling && t > 0.05) this.cue('cut', { gain: s === 'door' ? 1 : 0.5 });
    } else this.cam.frame(this.framing(s, t - this.shotAt), this.dt, t);
  }

  protected start(): void {
    this.shot = 'mil'; this.shotAt = 0;
    this.cam.cut(this.framing('mil', 0));
  }

  probe(): Record<string, unknown> {
    const r = (v: V) => `${Math.round(v.x)},${Math.round(v.y)}`;
    return {
      ...super.probe(), shot: this.shot, zoom: +this.cam.zoom.toFixed(2),
      pico: r(this.cast.pico.pos), dobla: r(this.cast.dobla.pos), tito: r(this.cast.tito.pos), mil: r(this.mil.pos),
      collapse: +this.mil.collapse.toFixed(2), blues: this.lastBlue + 1,
    };
  }

  soundtrack(sampleRate: number): Stereo | null {
    return buildSoundtrack(this, sampleRate, {
      lines: LINES, U0, BACK, DOOR, BLUE0, cues: this.sound.cues,
    });
  }

  // ───────────────────────── drawing ─────────────────────────

  protected draw(t: number, frame: number): void {
    const { ctx, paper, cam } = this;
    const lens = cam.zoom ** -0.55;
    screenSpace(ctx);
    ctx.fillStyle = '#2b1d1a'; ctx.fillRect(0, 0, W, H);
    if (this.shot === 'door') this.drawDoor(t, lens);
    else {
      cam.layer(paper, 0.82, v => this.drawWall(v, t));
      cam.layer(paper, 1, () => {
        this.drawLights(t, 0);
        this.drawRod();
        for (const th of this.threads) th.draw(paper, lens);
        for (const c of this.deco) c.draw(paper, lens);
        this.drawLights(t, 1);
        this.drawDesk(t, lens);
        this.mil.draw(paper, lens);
        this.mil.collapse < 1 && this.drawTag(t);
        this.cast.dobla.draw(paper, lens);
        this.cast.pico.draw(paper, lens);
        this.cast.tito.draw(paper, lens);
        this.drawLetter(t, lens);
        this.drawBits();
      });
    }
    // finishing
    screenSpace(ctx);
    vignette(ctx, [30, 12, 20], 0.5, 0.5);
    const flash = Math.max(...LINES.map((l, i) => (l.mode === 'shout' && (i === 5 || i === 8) ? Math.max(0, 1 - (t - l.at) / 0.18) * (t >= l.at ? 1 : 0) : 0)));
    wash(ctx, '#fff4e0', flash * 0.35, 'screen');
    if (t >= BLUE0 && t < BLUE0 + 0.2) wash(ctx, '#bcd4ff', (1 - (t - BLUE0) / 0.2) * 0.45, 'screen');
    grain(ctx, frame, 0.07);
    this.drawHud(t);
    const fadeIn = 1 - clamp(t / 0.15), fadeOut = clamp((t - (TIMINGS.duration - 0.6)) / 0.6);
    screenSpace(ctx);
    wash(ctx, '#000', Math.max(fadeIn, fadeOut));
  }

  private drawHud(t: number): void {
    const ctx = this.ctx;
    title(ctx, t);
    progress(ctx, t / TIMINGS.duration);
    stamp(ctx, '¿CARTA DE AMOR?', { x: 540, y: 560 }, t - 0.2, 1.05, { size: 78 });
    stamp(ctx, '«VUELV…»', { x: 560, y: 560 }, t - (L(2).at + 0.9), 1.0, { color: '#2f4aa0', size: 86, angle: 0.08 });
    stamp(ctx, '«NUNCA»', { x: 520, y: 540 }, t - (L(4).at + L(4).dur * 0.55), 1.2, { size: 92, angle: -0.1 });
    diagramStep(ctx, '1000', 'DESDOBLAR', { x: 110, y: 380 }, t - (U0 - 0.2), 1.9);
    stamp(ctx, '¡NO VUELVAS!', { x: 540, y: 520 }, t - (L(8).at + 0.05), 1.5, { size: 96, angle: -0.08 });
    if (this.shot === 'door') this.drawCounter(t);
    if (t >= L(11).at - 0.2) this.drawVersus(t - (L(11).at - 0.2));
    subtitles(ctx, LINES, t);
  }

  /** Blue cranes counted as they come in: a tally that runs up to a thousand. */
  private drawCounter(t: number): void {
    const ctx = this.ctx;
    let n = 0;
    for (let i = 0; i < NBLUE; i++) if (t >= this.blueSpawn(i) + 0.3) n = i + 1;
    if (!n) return;
    const shown = n >= NBLUE ? 1000 : Math.round(1000 * (n / NBLUE) ** 1.8);
    screenSpace(ctx);
    ctx.save();
    ctx.translate(540, 330);
    const kick = 1 + 0.12 * Math.max(0, 1 - ((t - BLUE0) % 0.25) / 0.25);
    ctx.scale(kick, kick);
    ctx.font = '900 64px "Inter Display"'; ctx.textAlign = 'center';
    const txt = `GRULLAS AZULES: ${shown.toLocaleString('es-ES')}`;
    const w = ctx.measureText(txt).width + 60;
    ctx.fillStyle = '#2f5fd6';
    ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6;
    ctx.beginPath(); ctx.moveTo(-w / 2 + 14, -52); ctx.lineTo(w / 2, -52); ctx.lineTo(w / 2 - 14, 30); ctx.lineTo(-w / 2, 30); ctx.closePath(); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#fff'; ctx.fillText(txt, 0, 4);
    ctx.restore();
  }

  /** The closing card: pink thousand against blue thousand. */
  private drawVersus(age: number): void {
    const ctx = this.ctx, a = overshoot(clamp(age / 0.4));
    screenSpace(ctx);
    ctx.save();
    ctx.translate(540, 760); ctx.scale(a, a); ctx.rotate(-0.03);
    ctx.fillStyle = 'rgba(255,248,232,0.96)';
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
    ctx.beginPath(); ctx.moveTo(-440, -170); ctx.lineTo(440, -190); ctx.lineTo(420, 190); ctx.lineTo(-430, 170); ctx.closePath(); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.setLineDash([14, 10]); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -180); ctx.lineTo(0, 180); ctx.stroke(); ctx.setLineDash([]);
    ctx.textAlign = 'center';
    ctx.font = '900 120px "Inter Display"';
    ctx.fillStyle = '#ff3d5a'; ctx.fillText('1.000', -215, 10);
    ctx.fillStyle = '#2f5fd6'; ctx.fillText('1.000', 215, 10);
    ctx.font = '900 46px "Inter Display"'; ctx.fillStyle = '#2a1b17';
    ctx.fillText('ELLA', -215, 90); ctx.fillText('ÉL', 215, 90);
    ctx.font = '900 40px "Inter Display"';
    ctx.fillStyle = '#2a1b17';
    ctx.fillText('COMENTA: ROSA 🩷 o AZUL 💙', 0, 160);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2a1b17'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(0, -8, 56, 0, Math.PI * 2); ctx.fillStyle = '#2a1b17'; ctx.fill();
    ctx.font = '900 44px "Inter Display"'; ctx.fillStyle = '#ffd23f'; ctx.fillText('VS', 0, 8);
    ctx.restore();
  }

  private drawBits(): void {
    const ctx = this.paper.context;
    this.bits.draw((p, u) => {
      const k = PALETTE_BITS[Math.floor(p.seed * PALETTE_BITS.length)];
      const a = p.age * (4 + p.seed * 8) + p.seed * 6;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a); ctx.scale(1, Math.cos(a * 1.3));
      ctx.globalAlpha = 1 - u * u;
      ctx.fillStyle = k;
      ctx.beginPath(); ctx.moveTo(0, -p.size); ctx.lineTo(p.size * 0.8, p.size * 0.6); ctx.lineTo(-p.size * 0.8, p.size * 0.6); ctx.closePath(); ctx.fill();
      ctx.restore();
    });
  }

  // ───────────────────────── the room ─────────────────────────

  private drawWall(v: { from: number; to: number; top: number; bottom: number }, t: number): void {
    const ctx = this.paper.context;
    const g = ctx.createLinearGradient(0, v.top, 0, v.bottom);
    g.addColorStop(0, '#e9d3ad'); g.addColorStop(0.55, '#e2c69b'); g.addColorStop(1, '#b98f66');
    ctx.fillStyle = g; ctx.fillRect(v.from, v.top, v.to - v.from, v.bottom - v.top);
    // wallpaper: an origami crease pattern, printed faint (valley dashes, mountain dot-dash, arrows)
    const S = 240;
    ctx.save();
    ctx.strokeStyle = 'rgba(150,70,50,0.16)'; ctx.lineWidth = 2.5;
    for (let gx = Math.floor(v.from / S) * S; gx < v.to; gx += S) {
      for (let gy = Math.floor(v.top / S) * S; gy < v.bottom; gy += S) {
        ctx.setLineDash([12, 9]);
        ctx.strokeRect(gx + 20, gy + 20, S - 40, S - 40);
        ctx.beginPath(); ctx.moveTo(gx + 20, gy + 20); ctx.lineTo(gx + S - 20, gy + S - 20); ctx.stroke();
        ctx.setLineDash([16, 6, 3, 6]);
        ctx.beginPath(); ctx.moveTo(gx + S - 20, gy + 20); ctx.lineTo(gx + 20, gy + S - 20); ctx.stroke();
        ctx.setLineDash([]);
        const h = hash(Math.round(gx / S) * 17 + Math.round(gy / S) * 131);
        if (h < 0.5) {
          ctx.beginPath(); ctx.arc(gx + S / 2, gy + S / 2, 46, Math.PI * 1.1, Math.PI * 1.75); ctx.stroke();
          const ax = gx + S / 2 + Math.cos(Math.PI * 1.75) * 46, ay = gy + S / 2 + Math.sin(Math.PI * 1.75) * 46;
          ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax - 16, ay - 2); ctx.moveTo(ax, ay); ctx.lineTo(ax - 4, ay + 15); ctx.stroke();
        }
      }
    }
    ctx.restore();
    // warm lamp glow from the upper right
    const lg = ctx.createRadialGradient(1000, 250, 20, 1000, 250, 900);
    lg.addColorStop(0, 'rgba(255,214,150,0.55)'); lg.addColorStop(1, 'rgba(255,214,150,0)');
    ctx.fillStyle = lg; ctx.fillRect(v.from, v.top, v.to - v.from, v.bottom - v.top);
    // the tally pinned to the wall: 999 done, one to go
    this.paper.sheet({ shadow: 10, rim: { color: '#fffaf0', width: 2 } }, () => {
      this.paper.piece([{ x: 770, y: 1020 }, { x: 1000, y: 1035 }, { x: 990, y: 1290 }, { x: 760, y: 1275 }], '#fff9ea', { seed: 901, tear: 1.6 });
      this.paper.inside(() => {
        const ctx = this.paper.context;
        for (let y = 1065; y < 1280; y += 24) this.paper.line([{ x: 760, y: y - 0.02 * (y - 1020) }, { x: 1000, y: y + 14 - 0.02 * (y - 1020) }], 'rgba(90,130,200,0.35)', 1.5);
        ctx.save(); ctx.translate(880, 1100); ctx.rotate(0.06);
        ctx.fillStyle = '#2b3f8c'; ctx.textAlign = 'center';
        ctx.font = '700 30px "Comic Relief"'; ctx.fillText('GRULLAS', 0, 0);
        ctx.font = '900 64px "Comic Relief"'; ctx.fillText('999', 0, 70);
        ctx.strokeStyle = '#e8283f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(0, 48, 80, 40, -0.1, 0, Math.PI * 2); ctx.stroke();
        ctx.font = '700 26px "Comic Relief"'; ctx.fillStyle = '#2b3f8c'; ctx.fillText('+1 = DESEO ★', 0, 135);
        ctx.restore();
      });
    });
    ctx.fillStyle = '#d23a3a'; ctx.beginPath(); ctx.arc(882, 1036, 9, 0, Math.PI * 2); ctx.fill();
    void t;
  }

  private drawRod(): void {
    const p = this.paper;
    p.sheet({ shadow: 14, rim: { color: '#ffe3b8', width: 3 }, shade: { color: 'rgba(40,20,10,0.45)', width: 8 } }, () => {
      p.piece([{ x: -200, y: ROD - 16 }, { x: 1280, y: ROD - 16 }, { x: 1280, y: ROD + 14 }, { x: -200, y: ROD + 14 }], '#a8693c', { seed: 801, tear: 0.8 });
      p.inside(() => {
        p.line([{ x: -200, y: ROD - 6 }, { x: 1280, y: ROD - 7 }], 'rgba(255,220,170,0.35)', 3);
        for (let i = 0; i < 9; i++) p.line([{ x: -150 + i * 170, y: ROD + 4 }, { x: -60 + i * 170, y: ROD + 2 }], 'rgba(70,35,15,0.35)', 1.5);
      });
    });
    for (const th of this.threads) {
      const c = this.paper.context;
      c.fillStyle = '#f3e7d0'; c.beginPath(); c.ellipse(th.x, ROD + 2, 7, 15, 0, 0, Math.PI * 2); c.fill();
    }
  }

  /** Fairy lights in two swags along the rod; `pass` 0 draws the wire and bulbs, 1 their glow. */
  private drawLights(t: number, pass: number): void {
    const ctx = this.paper.context;
    const swag = (x0: number, x1: number, dip: number) => {
      const pts: V[] = [];
      for (let i = 0; i <= 16; i++) { const u = i / 16; pts.push({ x: lerp(x0, x1, u), y: ROD + 8 + Math.sin(u * Math.PI) * dip }); }
      return pts;
    };
    const swags = [swag(-120, 540, 120), swag(540, 1200, 110)];
    swags.forEach((pts, s) => {
      if (pass === 0) this.paper.line(pts, '#3c5a2c', 2.5);
      pts.forEach((p, i) => {
        if (i % 2 || i === 0 || i === 16) return;
        const hue = ['#ffd36b', '#ff8d6b', '#ffe9a8', '#ffb347'][(i + s) % 4];
        const tw = 0.75 + 0.25 * Math.sin(t * 3 + i * 1.7 + s);
        if (pass === 0) {
          ctx.fillStyle = hue; ctx.beginPath(); ctx.ellipse(p.x, p.y + 12, 7, 11, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#5b4a2e'; ctx.fillRect(p.x - 4, p.y, 8, 6);
        } else {
          ctx.save(); ctx.globalCompositeOperation = 'screen';
          const g = ctx.createRadialGradient(p.x, p.y + 12, 2, p.x, p.y + 12, 70);
          g.addColorStop(0, `rgba(255,220,150,${0.55 * tw})`); g.addColorStop(1, 'rgba(255,200,120,0)');
          ctx.fillStyle = g; ctx.fillRect(p.x - 70, p.y - 58, 140, 140);
          ctx.restore();
        }
      });
    });
  }

  private drawDesk(t: number, lens: number): void {
    const p = this.paper, ctx = p.context;
    // top surface
    p.sheet({ shadow: 16, rim: { color: '#ffd9a8', width: 3 * lens } }, () => {
      p.piece([{ x: -200, y: DESK }, { x: 1280, y: DESK }, { x: 1280, y: DESK + 120 }, { x: -200, y: DESK + 120 }], '#c88f58', { seed: 701, tear: 0.6 });
      p.inside(() => {
        const ctx = p.context;
        for (let i = 0; i < 7; i++) p.line([{ x: -200, y: DESK + 14 + i * 16 }, { x: 1280, y: DESK + 10 + i * 17 }], 'rgba(120,70,35,0.18)', 2);
        const g = ctx.createRadialGradient(540, DESK + 40, 20, 540, DESK + 40, 500);
        g.addColorStop(0, 'rgba(255,230,180,0.35)'); g.addColorStop(1, 'rgba(255,230,180,0)');
        ctx.fillStyle = g; ctx.fillRect(-200, DESK, 1480, 120);
      });
    });
    p.sheet({ shadow: 0, shade: { color: 'rgba(30,10,5,0.4)', width: 10 } }, () => {
      p.piece([{ x: -200, y: DESK + 118 }, { x: 1280, y: DESK + 118 }, { x: 1280, y: 2400 }, { x: -200, y: 2400 }], '#7a4728', { seed: 702, tear: 0.6 });
      p.inside(() => {
        p.piece([{ x: -200, y: DESK + 118 }, { x: 1280, y: DESK + 118 }, { x: 1280, y: DESK + 142 }, { x: -200, y: DESK + 142 }], '#a0643a', { seed: 703, tear: 0, shadow: 0, edge: false, texture: 0 });
        for (let i = 0; i < 12; i++) {
          const y = DESK + 170 + i * 52;
          p.line([{ x: -200, y }, { x: 300, y: y + 6 + Math.sin(i) * 8 }, { x: 800, y: y - 4 }, { x: 1280, y: y + 5 }], 'rgba(40,18,8,0.25)', 2);
        }
      });
    });
    // a stack of origami paper and a pencil on the left
    const cols = ['#3fb6b2', '#f2b233', '#ff6b7d', '#6f8fe8', '#58cf86', '#b99be8'];
    cols.forEach((c, i) => {
      const y = DESK + 70 - i * 7, x = 150 + Math.sin(i * 2.3) * 8;
      p.piece([{ x: x - 110, y: y }, { x: x + 20, y: y - 34 }, { x: x + 130, y: y - 4 }, { x: x + 2, y: y + 32 }], c, { seed: 720 + i, tear: 0.4, shadow: i ? 3 : 10, rim: { color: '#fff', width: 1.5 } });
    });
    p.sheet({ shadow: 8 }, () => {
      p.piece([{ x: 250, y: DESK + 100 }, { x: 420, y: DESK + 74 }, { x: 424, y: DESK + 84 }, { x: 254, y: DESK + 110 }], '#f2b233', { seed: 740, tear: 0.2 });
      p.piece([{ x: 420, y: DESK + 74 }, { x: 446, y: DESK + 76 }, { x: 424, y: DESK + 84 }], '#e8c9a0', { seed: 741, tear: 0.1 });
    });
    // crumpled tissues on the right: she cried folding it
    const tissue = (cx: number, cy: number, r: number, seed: number) => {
      const pts: V[] = [];
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, k = 0.75 + 0.35 * hash(seed + i); pts.push({ x: cx + Math.cos(a) * r * k, y: cy + Math.sin(a) * r * k * 0.72 }); }
      p.sheet({ shadow: 9, shade: { color: 'rgba(90,80,110,0.3)', width: 9 }, rim: { color: '#fff', width: 2 } }, () => {
        p.blob(pts, '#f4f1f7', { seed, tear: 1.6 });
        p.inside(() => { for (let i = 0; i < 4; i++) p.line([{ x: cx - r * 0.5 + i * r * 0.3, y: cy - r * 0.4 }, { x: cx - r * 0.3 + i * r * 0.25, y: cy + r * 0.3 }], 'rgba(120,110,140,0.35)', 1.6); });
      });
    };
    tissue(880, DESK + 58, 52, 750); tissue(960, DESK + 40, 44, 760); tissue(830, DESK + 30, 36, 770);
    // the thousandth crane's halo
    if (this.mil.collapse < 1) {
      ctx.save(); ctx.globalCompositeOperation = 'screen';
      const g = ctx.createRadialGradient(540, DESK - 30, 10, 540, DESK - 30, 260);
      const pulse = 0.35 + 0.1 * Math.sin(t * 3);
      g.addColorStop(0, `rgba(255,235,190,${pulse})`); g.addColorStop(1, 'rgba(255,235,190,0)');
      ctx.fillStyle = g; ctx.fillRect(280, DESK - 290, 520, 520);
      ctx.restore();
    }
  }

  /** A little paper tag with "Nº 1000" tied to the new crane. */
  private drawTag(t: number): void {
    const p = this.paper, s = 1 - this.mil.collapse;
    if (s <= 0.05) return;
    const base = { x: this.mil.pos.x + 70 * s, y: this.mil.pos.y + 50 * s }, sw = Math.sin(t * 2.4) * 0.08;
    const tag = { x: base.x + 60 * s, y: base.y + 20 * s };
    p.line([base, { x: tag.x - 30 * s, y: tag.y }], '#c0392b', 2);
    p.sheet({ shadow: 6 }, () => {
      const q = (x: number, y: number) => ({ x: tag.x + (x * Math.cos(sw) - y * Math.sin(sw)) * s, y: tag.y + (x * Math.sin(sw) + y * Math.cos(sw)) * s });
      p.piece([q(-34, -18), q(44, -18), q(44, 18), q(-34, 18), q(-44, 0)], '#ffd23f', { seed: 780, tear: 0.3 });
      p.inside(() => {
        const ctx = p.context; ctx.save(); ctx.translate(tag.x, tag.y); ctx.rotate(sw); ctx.scale(s, s);
        ctx.fillStyle = '#5a3a00'; ctx.font = '900 22px "Inter Display"'; ctx.textAlign = 'center'; ctx.fillText('Nº 1000', 6, 8);
        ctx.restore();
      });
    });
  }

  /** The unfolded letter: it opens from a quarter in two flips, then later drops onto the desk. */
  private drawLetter(t: number, lens: number): void {
    const u1 = easeInOut(clamp((t - U0 - 0.2) / 0.38)), u2 = easeInOut(clamp((t - U0 - 0.58) / 0.38));
    if (t < U0 + 0.2) return;
    const drop = easeInOut(clamp((t - BACK) / 0.45));
    const size = lerp(820, 360, drop), cx = 540, cy = lerp(960, DESK + 50, drop), sy = lerp(1, 0.42, drop);
    const x0 = cx - size / 2, y0 = cy - (size / 2) * sy, w = size, h = size * sy, ax = cx, ay = cy;
    const p = this.paper;
    const c1 = Math.cos(Math.PI * (1 - u1)), c2 = Math.cos(Math.PI * (1 - u2));
    const grow = 0.55 + 0.45 * clamp((t - U0 - 0.2) / 0.2);
    const P = (x: number, y: number): V => ({ x: cx + (x - cx) * grow, y: cy + (y - cy) * grow });
    // panels: top-right quarter fixed; top-left flips over the vertical crease; the bottom half over the horizontal
    const panels: { poly: V[]; front: boolean; region: V[] }[] = [];
    const rectP = (a: number, b: number, c: number, d: number) => [P(a, b), P(c, b), P(c, d), P(a, d)];
    panels.push({ poly: rectP(ax, y0, x0 + w, ay), front: true, region: rectP(ax, y0, x0 + w, ay) });
    const lx = ax - (w / 2) * c1;
    panels.push({ poly: rectP(Math.min(ax, lx), y0, Math.max(ax, lx), ay), front: c1 > 0, region: rectP(x0, y0, ax, ay) });
    if (u1 >= 1) {
      const by = ay + (h / 2) * c2;
      panels.push({ poly: rectP(x0, Math.min(ay, by), x0 + w, Math.max(ay, by)), front: c2 > 0, region: rectP(x0, ay, x0 + w, y0 + h) });
    }
    const rim = { color: '#ffffff', width: 2.5 * lens };
    for (const [i, pn] of panels.entries()) {
      if (i === 2 && !(u1 >= 1)) continue;
      const flip = i === 1 ? c1 : i === 2 ? c2 : 1;
      p.sheet({ shadow: 18 - drop * 8, rim, shade: { color: 'rgba(60,40,20,0.22)', width: 10 * lens } }, () => {
        p.piece(pn.poly, pn.front ? '#fbf6ea' : '#e7dcc2', { seed: 600 + i, tear: 0.5 });
        if (!pn.front) return;
        p.inside(() => {
          const ctx = p.context;
          ctx.save();
          // map the panel's own content (its region of the full letter) onto its current, flipped extent
          if (i === 1) { ctx.translate(P(ax, 0).x, 0); ctx.scale(flip, 1); ctx.translate(-P(ax, 0).x, 0); }
          if (i === 2) { ctx.translate(0, P(0, ay).y); ctx.scale(1, flip); ctx.translate(0, -P(0, ay).y); }
          ctx.translate(cx, cy); ctx.scale(grow, grow * sy); ctx.translate(-cx, -cy);
          this.letterInk(ctx, cx, cy, size, drop);
          ctx.restore();
        });
        // a folding panel darkens as it turns edge-on
        if (i > 0 && Math.abs(flip) < 0.999) p.inside(() => {
          const ctx = p.context; ctx.fillStyle = `rgba(60,40,20,${(1 - Math.abs(flip)) * 0.35})`;
          const b = pn.poly; ctx.fillRect(b[0].x, b[0].y, b[1].x - b[0].x, b[2].y - b[0].y);
        });
      });
    }
  }

  /** The letter's ruled lines, crease pattern and handwriting, drawn for a square of side `size` at (cx, cy). */
  private letterInk(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, drop: number): void {
    const x0 = cx - size / 2, y0 = cy - size / 2, k = size / 820;
    ctx.strokeStyle = 'rgba(90,130,200,0.4)'; ctx.lineWidth = 2 * k;
    for (let y = y0 + 90 * k; y < y0 + size - 20 * k; y += 56 * k) { ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + size, y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(220,80,90,0.45)';
    ctx.beginPath(); ctx.moveTo(x0 + 100 * k, y0); ctx.lineTo(x0 + 100 * k, y0 + size); ctx.stroke();
    // crease pattern of the crane (diagram notation: valley dashes, mountain dot-dash)
    ctx.save();
    ctx.strokeStyle = 'rgba(120,90,60,0.35)'; ctx.lineWidth = 2.4 * k;
    ctx.setLineDash([14 * k, 10 * k]);
    const line = (a: V, b: V) => { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); };
    const Pt = (u: number, v: number) => ({ x: x0 + u * size, y: y0 + v * size });
    line(Pt(0, 0), Pt(1, 1)); line(Pt(1, 0), Pt(0, 1));
    ctx.setLineDash([20 * k, 7 * k, 3 * k, 7 * k]);
    line(Pt(0.5, 0), Pt(0.5, 1)); line(Pt(0, 0.5), Pt(1, 0.5));
    ctx.setLineDash([14 * k, 10 * k]);
    for (const [a, b] of [[Pt(0.5, 0), Pt(0.29, 0.29)], [Pt(0, 0.5), Pt(0.29, 0.29)], [Pt(0.5, 1), Pt(0.71, 0.71)], [Pt(1, 0.5), Pt(0.71, 0.71)], [Pt(0.5, 0), Pt(0.71, 0.29)], [Pt(1, 0.5), Pt(0.71, 0.29)], [Pt(0, 0.5), Pt(0.29, 0.71)], [Pt(0.5, 1), Pt(0.29, 0.71)]] as [V, V][]) line(a, b);
    ctx.restore();
    // handwriting
    ctx.fillStyle = '#1f3fa8'; ctx.textAlign = 'left';
    ctx.font = `700 ${58 * k}px "Comic Relief"`;
    ctx.fillText('Dani:', x0 + 130 * k, y0 + 135 * k);
    ctx.font = `900 ${84 * k}px "Comic Relief"`;
    ctx.fillStyle = '#d4283e'; ctx.fillText('NUNCA', x0 + 150 * k, y0 + 250 * k);
    const nw = ctx.measureText('NUNCA').width;
    ctx.fillStyle = '#1f3fa8'; ctx.font = `700 ${70 * k}px "Comic Relief"`;
    ctx.fillText('vuelvas.', x0 + 170 * k + nw, y0 + 250 * k);
    ctx.strokeStyle = '#d4283e'; ctx.lineWidth = 5 * k;
    ctx.beginPath(); ctx.moveTo(x0 + 150 * k, y0 + 268 * k); ctx.lineTo(x0 + 150 * k + nw, y0 + 262 * k); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x0 + 156 * k, y0 + 282 * k); ctx.lineTo(x0 + 150 * k + nw, y0 + 278 * k); ctx.stroke();
    ctx.font = `700 ${58 * k}px "Comic Relief"`;
    ctx.fillText('Me quedo el piso…', x0 + 130 * k, y0 + 375 * k);
    ctx.fillText('…y el gato. 🐈', x0 + 190 * k, y0 + 490 * k);
    ctx.font = `700 ${52 * k}px "Comic Relief"`;
    ctx.fillText('— Lucía', x0 + 470 * k, y0 + 640 * k);
    // a wet blot where a tear fell
    ctx.fillStyle = `rgba(80,120,220,${0.18 * (1 - drop)})`;
    ctx.beginPath(); ctx.ellipse(x0 + 640 * k, y0 + 380 * k, 38 * k, 30 * k, 0.4, 0, Math.PI * 2); ctx.fill();
  }

  // ───────────────────────── the door ─────────────────────────

  private drawDoor(t: number, lens: number): void {
    const { paper: p, cam } = this;
    const GAP = 1240;
    cam.layer(p, 1, () => {
      const ctx = p.context;
      // wall around the door
      ctx.fillStyle = '#d8bd92'; ctx.fillRect(DX - 600, -600, 2400, GAP + 600);
      // door leaf
      p.sheet({ shadow: 12, rim: { color: '#fffaf0', width: 3 * lens }, shade: { color: 'rgba(60,40,30,0.25)', width: 12 * lens } }, () => {
        p.piece([{ x: DX + 80, y: -600 }, { x: DX + 1000, y: -600 }, { x: DX + 1000, y: GAP }, { x: DX + 80, y: GAP }], '#9fbfb0', { seed: 501, tear: 0.5 });
        p.inside(() => {
          const ctx = p.context;
          for (const [x, y, w, h] of [[DX + 180, 300, 330, 820], [DX + 570, 300, 330, 820], [DX + 180, -500, 330, 700], [DX + 570, -500, 330, 700]]) {
            ctx.strokeStyle = 'rgba(40,70,60,0.45)'; ctx.lineWidth = 8; ctx.strokeRect(x, y, w, h);
            ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3; ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
          }
        });
      });
      ctx.fillStyle = '#d9a441'; ctx.beginPath(); ctx.arc(DX + 930, 700, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f7d27a'; ctx.beginPath(); ctx.arc(DX + 922, 692, 10, 0, Math.PI * 2); ctx.fill();
      // frame
      for (const x of [DX + 40, DX + 1000]) p.piece([{ x, y: -600 }, { x: x + 40, y: -600 }, { x: x + 40, y: GAP + 20 }, { x, y: GAP + 20 }], '#e6d9c2', { seed: 510 + x, tear: 0.4, shadow: 8 });
      // floor: parquet boards converging on the door
      const fg = ctx.createLinearGradient(0, GAP, 0, 2600);
      fg.addColorStop(0, '#8f5a33'); fg.addColorStop(1, '#5e3820');
      ctx.fillStyle = fg; ctx.fillRect(DX - 600, GAP + 20, 2400, 1800);
      ctx.strokeStyle = 'rgba(30,12,4,0.35)'; ctx.lineWidth = 3;
      for (let i = -14; i <= 14; i++) { ctx.beginPath(); ctx.moveTo(DX + 540 + i * 70, GAP + 20); ctx.lineTo(DX + 540 + i * 260, 2600); ctx.stroke(); }
      // light from the hall spilling through the gap, broken by two feet
      const feet = smoothstep(DOOR - 0.1, DOOR + 0.4, t);
      ctx.save(); ctx.globalCompositeOperation = 'screen';
      const lg = ctx.createLinearGradient(0, GAP, 0, GAP + 520);
      lg.addColorStop(0, 'rgba(255,215,140,0.75)'); lg.addColorStop(1, 'rgba(255,215,140,0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.moveTo(DX + 80, GAP + 20); ctx.lineTo(DX + 1000, GAP + 20); ctx.lineTo(DX + 1250, GAP + 520); ctx.lineTo(DX - 170, GAP + 520); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ffe3a3'; ctx.fillRect(DX + 80, GAP, 920, 20);
      ctx.fillStyle = `rgba(20,10,8,${0.9 * feet})`;
      for (const fx of [DX + 380, DX + 600]) ctx.fillRect(fx, GAP, 110, 20);
      ctx.fillStyle = `rgba(20,10,8,${0.35 * feet})`;
      for (const fx of [DX + 380, DX + 600]) { ctx.beginPath(); ctx.moveTo(fx, GAP + 20); ctx.lineTo(fx + 110, GAP + 20); ctx.lineTo(fx + 150, GAP + 400); ctx.lineTo(fx - 50, GAP + 400); ctx.closePath(); ctx.fill(); }
      // blue cranes slide under the door and pile up
      for (let i = 0; i < NBLUE; i++) {
        const a = t - this.blueSpawn(i);
        if (a < 0) continue;
        const c = this.blues[i], k = easeOut(clamp(a / 0.55));
        const sx = DX + 150 + hash(i * 5 + 2) * 780, sy = GAP + 14;
        const pile = i / NBLUE;
        const tx = DX + 540 + (hash(i * 7 + 3) - 0.5) * 880 * (1 - 0.45 * pile);
        const ty = 1500 - 260 * pile * (1 - Math.min(1, Math.abs(tx - DX - 540) / 560)) + (hash(i * 11) - 0.5) * 50;
        c.pos = { x: lerp(sx, tx, k), y: lerp(sy, ty, k) - Math.sin(k * Math.PI) * 60 };
        c.ang = (hash(i * 13) - 0.5) * 0.9 * k;
        c.collapse = 0;
        const flat = 1 - k;
        c.look0.size = lerp(0.28, 0.66 + 0.2 * (1 - pile) * 0.3, k) * (1 - flat * 0.2);
        c.draw(p, lens);
      }
    });
  }
}

const PALETTE_BITS = ['#ff6b7d', '#6f8fe8', '#58cf86', '#f2b233', '#3fb6b2', '#fff3dc'];
const easeOut = (u: number) => 1 - (1 - u) ** 3;
