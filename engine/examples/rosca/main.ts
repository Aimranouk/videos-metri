import { Camera, type Framing, Spring, type Stereo, Stage, type V, clamp, envelope, grain, hash, overshoot, ramp, screenSpace, vignette, wash } from '../../src';
import { INK, type Pose, drawArandela, drawLlave, drawPinza, drawTornillo, drawTuerca, heart } from './cast';
import MOUTH from './mouth.json';
import { buildSound } from './sound';
import TIMINGS from './timings.json';

const W = 1080, H = 1920;
const LINE = 'rgba(226,241,255,0.88)', FAINT = 'rgba(200,225,255,0.34)', ORANGE = '#ff7a1a';
const ISO = '"TeX Gyre Heros Cn"', CAP = '"TeX Gyre Adventor"';

type Who = 'tuerca' | 'tornillo' | 'llave' | 'pinza' | 'arandela' | 'narrador';
export interface Line { who: Who; text: string; mode: string; at: number; dur: number }
export const LINES: Line[] = TIMINGS.lines.map(l => ({ who: (l.who === 'mari' ? 'arandela' : l.who) as Who, text: l.text, mode: l.mode ?? 'normal', at: l.at, dur: l.dur }));
const END = TIMINGS.duration;
const NAMES: Record<Who, string> = { tuerca: 'TUERCA', tornillo: 'TORNILLO', llave: 'DRA. LLAVE', pinza: 'PINZA · CAJÓN 13', arandela: 'ARANDELA', narrador: 'NARRADOR' };
const COLORS: Record<Who, string> = { tuerca: '#f0c04e', tornillo: '#c9d3df', llave: '#ff5a43', pinza: '#ffd23a', arandela: '#ff8fb6', narrador: '#8fe0ff' };

/** Expression per line: who frowns, who swoons. */
const MOOD: Partial<Record<Who, { angry?: number; love?: number }>>[] = [
  { tuerca: { angry: 0.8 }, tornillo: { angry: 0.1 } },
  { tuerca: { angry: 0.5 } },
  { tornillo: { angry: 0.7 }, tuerca: { angry: 0.6 } },
  { tuerca: { angry: 0.9 }, tornillo: { angry: 0.3 } },
  { pinza: { angry: 0.35 }, tuerca: { angry: 0.2 } },
  { tuerca: { angry: 1 }, pinza: { angry: 0.4 } },
  { pinza: { angry: 0.6 }, tuerca: { angry: 0.7 } },
  { tuerca: { angry: 0.4 } },
  { tornillo: { angry: 0.2 } },
  { tuerca: { love: 1 }, tornillo: { love: 1 } },
  { tuerca: { love: 1 }, tornillo: { love: 1 } },
  { tornillo: { love: 1 } },
  { tornillo: { love: 1 }, arandela: { love: 0 } },
  { tuerca: { love: 1 }, tornillo: { love: 1 } },
];

/** Shot per line: the face of whoever speaks, a two-shot or the wide. */
const SHOTS: Framing[] = [
  { x: 500, y: 1052, zoom: 1.9, handheld: 12 },
  { x: 205, y: 840, zoom: 1.6, handheld: 4 },
  { x: 770, y: 955, zoom: 1.7, handheld: 5 },
  { x: 500, y: 1052, zoom: 2.0, handheld: 14, roll: -0.03 },
  { x: 850, y: 930, zoom: 1.55, handheld: 4 },
  { x: 760, y: 1000, zoom: 1.08, handheld: 12, roll: 0.02 },
  { x: 950, y: 900, zoom: 1.75, handheld: 6 },
  { x: 205, y: 840, zoom: 1.45, handheld: 3 },
  { x: 580, y: 1010, zoom: 0.98, handheld: 9 },
  { x: 500, y: 1050, zoom: 1.75, handheld: 2 },
  { x: 630, y: 1030, zoom: 1.0, handheld: 3 },
  { x: 640, y: 1040, zoom: 1.4, handheld: 14, roll: 0.025 },
  { x: 642, y: 1095, zoom: 2.0, handheld: 3 },
  { x: 610, y: 1010, zoom: 0.98, handheld: 3 },
];

class Actor {
  readonly bob = new Spring({ x: 0, y: 0 }, 240, 13);
  readonly tilt = new Spring({ x: 0, y: 0 }, 170, 9);
  readonly sq = new Spring({ x: 1, y: 0 }, 320, 11);
  readonly at: Spring;
  talk = 0; angry = 0; love = 0; shout = 0;
  look: V = { x: 0, y: 0 };
  constructor(x: number, y: number, readonly seed: number) { this.at = new Spring({ x, y }, 60, 13); }
  pose(t: number, lens: number, blinkRate = 1): Pose {
    const period = 3.1 / blinkRate, ph = (t + hash(this.seed) * period) % period;
    const open = ph < 0.13 ? Math.abs(ph - 0.065) / 0.065 : 1;
    return {
      x: this.at.pos.x, y: this.at.pos.y + this.bob.pos.y, tilt: this.tilt.pos.x, squash: this.sq.pos.x,
      talk: this.talk, look: this.look, open, love: this.love, angry: this.angry, shout: this.shout, lens, t,
    };
  }
}

export class RoscaScene extends Stage {
  private readonly cam = new Camera(540, { width: W, height: H, stiffness: 7, damping: 5.5, handheld: 4, ease: 3.2 });
  private readonly tuerca = new Actor(500, 1170, 1);
  private readonly tornillo = new Actor(770, 1292, 2);
  private readonly llave = new Actor(178, 1332, 3);
  private readonly pinza = new Actor(1056, 1380, 4);
  private readonly arandela = new Actor(642, 640, 5);
  private readonly cast: Record<Exclude<Who, 'narrador'>, Actor>;
  private line = -1;
  private shotStart = 0;
  private washerVel = 0;
  private washerLanded = 0;
  private bagY = -1200;
  private bagVel = 0;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: END, width: W, height: H, preroll: 0.4 });
    this.paper.light = { x: 0.55, y: 0.85 };
    this.paper.shadowColor = 'rgba(3,12,40,0.55)';
    this.paper.edgeColor = 'rgba(255,255,255,0.35)';
    this.cast = { tuerca: this.tuerca, tornillo: this.tornillo, llave: this.llave, pinza: this.pinza, arandela: this.arandela };
  }

  protected start(): void { this.cam.cut(SHOTS[0]); }

  private lineAt(t: number): number {
    let i = -1;
    for (let k = 0; k < LINES.length; k++) if (LINES[k].at - 0.05 <= t) i = k;
    return i;
  }

  protected update(t: number, dt: number): void {
    if (this.settling) return;
    const i = this.lineAt(t);
    if (i !== this.line) { this.line = i; this.shotStart = t; if (i >= 0) this.onLine(i); }
    const L = LINES[Math.max(0, i)], speaking = i >= 0 && t < L.at + L.dur + 0.05;
    const env = (MOUTH as number[])[Math.min(MOUTH.length - 1, Math.round(t * 30))] ?? 0;
    const mood = MOOD[Math.max(0, i)] ?? {};
    const speaker = speaking && L.who !== 'narrador' ? this.cast[L.who] : null;
    for (const [name, a] of Object.entries(this.cast) as [Exclude<Who, 'narrador'>, Actor][]) {
      const m = mood[name] ?? {};
      a.angry += ((m.angry ?? 0) - a.angry) * Math.min(1, dt * 8);
      a.love += ((m.love ?? 0) - a.love) * Math.min(1, dt * 6);
      a.talk = a === speaker ? env : a.talk * 0.8;
      a.shout = a === speaker && L.mode === 'shout' ? 1 : a.shout * 0.94;
      const target = speaker && speaker !== a ? speaker : name === 'llave' ? this.tuerca : this.llave;
      a.look = { x: clamp((target.at.pos.x - a.at.pos.x) / 250, -1, 1), y: clamp((target.at.pos.y - 120 - (a.at.pos.y - 120)) / 400, -0.6, 0.6) };
      if (a.love > 0.5) a.look = { x: name === 'tuerca' ? 0.8 : name === 'tornillo' ? -0.8 : 0, y: -0.2 };
      a.bob.step({ x: 0, y: -a.talk * 9 + (a === speaker ? Math.sin(t * 14) * a.shout * 4 : 0) }, dt);
      a.tilt.step({ x: a === speaker ? Math.sin(t * 2.3 + a.seed) * 0.04 + (a.shout ? Math.sin(t * 31) * 0.035 : 0) : Math.sin(t * 0.9 + a.seed) * 0.012, y: 0 }, dt);
      a.sq.step({ x: 1 + a.talk * 0.03, y: 0 }, dt);
    }
    // the gossip pops up over the divider, and sinks back when the bag comes
    const pinzaUp = t > 10.9 && t < 24.6;
    this.pinza.at.step({ x: 1052, y: pinzaUp ? 938 : 1380 }, dt);
    // the bag closes over the couple: they are squeezed apart to make room in the middle
    if (t > 24.5) {
      this.tuerca.at.step({ x: 452, y: 1170 }, dt);
      this.tornillo.at.step({ x: 830, y: 1292 }, dt);
      this.bagVel += (0 - this.bagY) * 70 * dt - this.bagVel * 9 * dt;
      this.bagY += this.bagVel * dt;
    }
    // the washer drops into the bag and bounces on the seat
    if (t > 25.75) {
      const a = this.arandela;
      this.washerVel += 3200 * dt;
      let y = a.at.pos.y + this.washerVel * dt;
      if (y > 1182) {
        y = 1182;
        if (this.washerVel > 120) {
          this.cue('clink', { gain: Math.min(1, this.washerVel / 1500), pitch: 1 + this.washerLanded * 0.12, pan: 0.1 });
          a.sq.vel.x += this.washerVel / 260;
          this.washerLanded++;
        }
        this.washerVel = -this.washerVel * 0.38;
        if (Math.abs(this.washerVel) < 90) this.washerVel = 0;
      }
      a.at.pos = { x: 642, y };
    }
  }

  private onLine(i: number): void {
    const L = LINES[i];
    this.cam.cut(SHOTS[i]);
    this.cue('cut', { gain: L.mode === 'shout' ? 1 : 0.5, data: { line: i } });
    if (L.who !== 'narrador') {
      const a = this.cast[L.who];
      if (L.mode === 'shout') { a.sq.vel.x -= 5; a.tilt.vel.x += (hash(i) - 0.5) * 3; this.cue('shout', { gain: 1, data: { line: i } }); }
      else a.sq.vel.x -= 1.5;
      for (const o of Object.values(this.cast)) if (o !== a && L.mode === 'shout') o.bob.vel.y -= 260;
    }
  }

  protected lateUpdate(t: number, dt: number): void {
    if (this.settling) return;
    const i = Math.max(0, this.line), s = SHOTS[i], since = t - this.shotStart;
    this.cam.frame({ ...s, zoom: s.zoom * (1 + since * 0.025) }, dt, t);
  }

  probe(): Record<string, unknown> {
    return { ...super.probe(), line: this.line, zoom: +this.cam.zoom.toFixed(2), bag: Math.round(this.bagY), washer: Math.round(this.arandela.at.pos.y), pinza: Math.round(this.pinza.at.pos.y) };
  }

  soundtrack(sr: number): Stereo | null { return buildSound(this, sr, LINES); }

  // ── drawing ─────────────────────────────────────────────────────────────────────────────────────
  protected draw(t: number): void {
    const { ctx, paper, cam } = this;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#16509a'); g.addColorStop(0.55, '#0f3d80'); g.addColorStop(1, '#0a2a5e');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const lens = cam.zoom ** -0.55;
    cam.layer(paper, 0.85, v => this.drawGrid(v));
    cam.layer(paper, 1, () => {
      this.drawRoom(t);
      this.drawCouchBack();
      drawTornillo(paper, this.tornillo.pose(t, lens));
      drawTuerca(paper, this.tuerca.pose(t, lens, 1.2));
      if (t > 25.6) drawArandela(paper, this.arandela.pose(t, lens, 0.8));
      this.drawCouchFront();
      drawLlave(paper, this.llave.pose(t, lens, 0.9));
      if (this.pinza.at.pos.y < 1360) drawPinza(paper, { ...this.pinza.pose(t, lens), tilt: -0.32 + this.pinza.tilt.pos.x });
      this.drawDivider();
      this.drawNotes(t);
      if (t > 24.3) this.drawBag(t);
      this.drawShout(t);
      this.drawHearts(t);
    });
    screenSpace(ctx);
    vignette(ctx, [2, 10, 34], 0.55, 0.5);
    this.drawInset(t);
    this.drawExploded(t);
    this.drawCTA(t);
    this.drawTitle(t);
    this.drawProgress(t);
    this.drawCaption(t);
    const L = LINES[Math.max(0, this.line)];
    if (L.mode === 'shout') wash(ctx, ORANGE, 0.16 * envelope(t, L.at, L.at + 0.02, L.at + 0.06, L.at + 0.22), 'screen');
    grain(ctx, Math.round(t * 30), 0.06);
    if (t < 0.12) wash(ctx, '#fff', 0.5 * (1 - t / 0.12), 'screen');
  }

  private drawGrid(v: { from: number; to: number; top: number; bottom: number }): void {
    const g = this.paper.context;
    g.save();
    for (const [step, color, w] of [[40, 'rgba(170,210,255,0.08)', 1.2], [200, 'rgba(170,210,255,0.17)', 2]] as const) {
      g.strokeStyle = color; g.lineWidth = w; g.beginPath();
      for (let x = Math.floor(v.from / step) * step; x < v.to; x += step) { g.moveTo(x, v.top); g.lineTo(x, v.bottom); }
      for (let y = Math.floor(v.top / step) * step; y < v.bottom; y += step) { g.moveTo(v.from, y); g.lineTo(v.to, y); }
      g.stroke();
    }
    g.restore();
  }

  private ink(draw: (g: CanvasRenderingContext2D) => void, color = LINE, w = 3.2, dash: number[] = []): void {
    const g = this.paper.context;
    g.save(); g.strokeStyle = color; g.fillStyle = color; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.setLineDash(dash);
    draw(g);
    g.restore();
  }

  private hatch(x0: number, y0: number, x1: number, y1: number, gap = 16): void {
    this.ink(g => {
      g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
      g.beginPath();
      for (let x = x0 - (y1 - y0); x < x1; x += gap) { g.moveTo(x, y1); g.lineTo(x + (y1 - y0), y0); }
      g.stroke(); g.restore();
      g.strokeRect(x0, y0, x1 - x0, y1 - y0);
    }, FAINT, 2);
  }

  private label(text: string, at: V, size = 24, color = LINE, align: CanvasTextAlign = 'left', font = ISO): void {
    const g = this.paper.context;
    g.save(); g.font = `italic ${size}px ${font}`; g.fillStyle = color; g.textAlign = align; g.fillText(text, at.x, at.y); g.restore();
  }

  private drawRoom(t: number): void {
    // drawer: back panel, floor in section, front board
    this.ink(g => { g.beginPath(); g.moveTo(-400, 560); g.lineTo(1500, 560); g.stroke(); });
    this.ink(g => { g.beginPath(); g.moveTo(-400, 600); g.lineTo(1500, 600); g.stroke(); }, FAINT, 2);
    this.hatch(-400, 1332, 1500, 1376);
    this.ink(g => { g.lineWidth = 5; g.beginPath(); g.moveTo(-400, 1332); g.lineTo(1500, 1332); g.stroke(); });
    this.ink(g => { g.beginPath(); g.moveTo(-400, 1376); g.lineTo(1500, 1376); g.stroke(); g.strokeRect(330, 1790, 420, 96); }, FAINT, 2);
    this.label('Nº 12 · TORNILLERÍA M8', { x: 540, y: 1850 }, 34, FAINT, 'center');
    this.label('SECCIÓN A–A', { x: -20, y: 590 }, 22, FAINT);
    this.label('CAJÓN 12', { x: 40, y: 650 }, 44, LINE);
    this.label('13', { x: 1150, y: 680 }, 64, FAINT, 'center');
    // diploma
    this.ink(g => { g.strokeRect(410, 640, 300, 170); g.strokeRect(422, 652, 276, 146); });
    this.label('TÍTULO OFICIAL', { x: 560, y: 690 }, 22, LINE, 'center');
    this.label('TERAPIA DE PAREJAS', { x: 560, y: 728 }, 30, LINE, 'center');
    this.label('Colegio de Llaves Ajustables', { x: 560, y: 760 }, 18, FAINT, 'center');
    this.ink(g => { g.beginPath(); g.arc(660, 778, 15, 0, Math.PI * 2); g.stroke(); });
    // hanging lamp with a soft cone of light
    const sway = Math.sin(t * 1.3) * 6;
    this.ink(g => {
      g.beginPath(); g.moveTo(880, 560); g.lineTo(880 + sway, 650); g.stroke();
      g.beginPath(); g.moveTo(840 + sway, 700); g.lineTo(855 + sway, 650); g.lineTo(905 + sway, 650); g.lineTo(920 + sway, 700); g.closePath(); g.stroke();
    });
    this.paper.layer(0.12, () => {
      const g = this.paper.context, gr = g.createLinearGradient(0, 700, 0, 1300);
      gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(1, 'rgba(255,240,200,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(840 + sway, 700); g.lineTo(920 + sway, 700); g.lineTo(1060, 1330); g.lineTo(560, 1330); g.closePath(); g.fill();
    }, 'screen');
    // dimension along the couch
    this.ink(g => {
      g.beginPath(); g.moveTo(330, 1410); g.lineTo(990, 1410); g.moveTo(330, 1390); g.lineTo(330, 1430); g.moveTo(990, 1390); g.lineTo(990, 1430); g.stroke();
      for (const [x, d] of [[330, 1], [990, -1]] as const) { g.beginPath(); g.moveTo(x, 1410); g.lineTo(x + d * 22, 1402); g.lineTo(x + d * 22, 1418); g.closePath(); g.fill(); }
    }, FAINT, 2);
  }

  private drawCouchBack(): void {
    const p = this.paper;
    p.sheet({ shadow: 16, rim: { color: 'rgba(255,240,200,0.7)', width: 4 }, shade: { color: 'rgba(80,30,0,0.35)', width: 18 } }, () => {
      p.blob([{ x: 350, y: 1010 }, { x: 650, y: 985 }, { x: 960, y: 1012 }, { x: 975, y: 1190 }, { x: 340, y: 1190 }], '#e39a33', { seed: 501, tear: 1.4 });
      p.inside(() => this.grit(340, 990, 980, 1190, 7));
    });
  }

  private drawCouchFront(): void {
    const p = this.paper;
    p.sheet({ shadow: 18, rim: { color: 'rgba(255,240,200,0.8)', width: 4 }, shade: { color: 'rgba(80,30,0,0.38)', width: 18 } }, () => {
      p.blob([{ x: 330, y: 1186 }, { x: 650, y: 1172 }, { x: 990, y: 1186 }, { x: 996, y: 1330 }, { x: 324, y: 1330 }], '#f0ac42', { seed: 502, tear: 1.4 });
      p.blob([{ x: 300, y: 1090 }, { x: 352, y: 1070 }, { x: 380, y: 1110 }, { x: 384, y: 1330 }, { x: 296, y: 1330 }], '#e8a23b', { seed: 503, tear: 1.2 });
      p.blob([{ x: 940, y: 1110 }, { x: 968, y: 1070 }, { x: 1020, y: 1090 }, { x: 1024, y: 1330 }, { x: 936, y: 1330 }], '#e8a23b', { seed: 504, tear: 1.2 });
      p.inside(() => {
        p.piece([{ x: 330, y: 1176 }, { x: 990, y: 1176 }, { x: 990, y: 1200 }, { x: 330, y: 1200 }], '#f7c463', { seed: 505, tear: 1 });
        this.grit(290, 1170, 1030, 1330, 8);
      });
    });
    this.label('ESPONJA DE LIJA · grano 120', { x: 660, y: 1300 }, 22, 'rgba(90,40,0,0.55)', 'center');
  }

  /** Sanding grit: stateless specks. */
  private grit(x0: number, y0: number, x1: number, y1: number, seed: number): void {
    const g = this.paper.context, n = Math.round(((x1 - x0) * (y1 - y0)) / 260);
    g.save();
    for (let i = 0; i < n; i++) {
      const x = x0 + hash(seed * 1000 + i) * (x1 - x0), y = y0 + hash(seed * 2000 + i) * (y1 - y0), r = 1.2 + hash(seed * 3000 + i) * 2.4;
      g.fillStyle = hash(seed * 4000 + i) > 0.5 ? 'rgba(120,55,5,0.55)' : 'rgba(255,225,160,0.5)';
      g.fillRect(x, y, r, r);
    }
    g.restore();
  }

  private drawDivider(): void {
    const p = this.paper;
    p.sheet({ shadow: 10, edge: true, texture: 0.2 }, () => {
      p.piece([{ x: 1030, y: 990 }, { x: 1078, y: 990 }, { x: 1078, y: 1334 }, { x: 1030, y: 1334 }], '#123f82', { seed: 601, tear: 0.4 });
    });
    this.hatch(1030, 990, 1078, 1334, 12);
  }

  /** Blueprint call-outs on the cast: leader lines and part numbers. */
  private drawNotes(t: number): void {
    const a = ramp(t, 0.3, 1.2);
    if (a <= 0) return;
    const note = (from: V, to: V, text: string, align: CanvasTextAlign) => {
      this.ink(g => { g.globalAlpha = a; g.beginPath(); g.moveTo(from.x, from.y); g.lineTo(to.x, to.y); g.lineTo(to.x + (align === 'left' ? 130 : -130), to.y); g.stroke(); g.beginPath(); g.arc(from.x, from.y, 5, 0, Math.PI * 2); g.fill(); }, FAINT, 2);
      const g = this.paper.context; g.save(); g.globalAlpha = a; this.label(text, { x: to.x + (align === 'left' ? 4 : -4), y: to.y - 10 }, 22, FAINT, align); g.restore();
    };
    const tu = this.tuerca.at.pos, to = this.tornillo.at.pos;
    note({ x: tu.x - 90, y: tu.y - 130 }, { x: tu.x - 150, y: tu.y - 250 }, 'TUERCA M8 · latón', 'right');
    note({ x: to.x + 60, y: to.y - 400 }, { x: to.x + 110, y: to.y - 470 }, 'TORNILLO M8×60', 'left');
    if (t < 24) note({ x: 230, y: 760 }, { x: 290, y: 600 + 20 }, 'Dra. LLAVE · terapeuta', 'left');
  }

  private drawBag(t: number): void {
    const y = this.bagY, x0 = 300, x1 = 1010, top = 790 + y, bottom = 1325 + y;
    const g = this.paper.context;
    g.save();
    g.fillStyle = 'rgba(215,236,255,0.17)'; g.strokeStyle = 'rgba(240,250,255,0.85)'; g.lineWidth = 4;
    g.beginPath(); g.roundRect(x0, top, x1 - x0, bottom - top, 18); g.fill(); g.stroke();
    // glare
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.beginPath(); g.moveTo(x0 + 40, top + 110); g.lineTo(x0 + 90, top + 110); g.lineTo(x0 + 40, bottom - 60); g.lineTo(x0 + 20, bottom - 60); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(x1 - 80, top + 120); g.lineTo(x1 - 60, top + 120); g.lineTo(x1 - 150, bottom - 40); g.lineTo(x1 - 165, bottom - 40); g.closePath(); g.fill();
    // header with zip and label
    g.fillStyle = 'rgba(235,245,255,0.92)'; g.fillRect(x0, top, x1 - x0, 84);
    g.strokeStyle = '#e8392f'; g.lineWidth = 7; g.beginPath(); g.moveTo(x0 + 8, top + 96); g.lineTo(x1 - 8, top + 96); g.stroke();
    g.fillStyle = INK; g.font = `bold 44px ${CAP}`; g.textAlign = 'center';
    g.fillText('PACK 3 u. · M8', (x0 + x1) / 2 - 70, top + 60);
    g.fillStyle = ORANGE; g.beginPath(); g.roundRect(x1 - 210, top + 14, 180, 56, 10); g.fill();
    g.fillStyle = '#fff'; g.font = `bold 38px ${CAP}`; g.fillText('0,20 €', x1 - 120, top + 56);
    g.restore();
    // the shopkeeper's hand pinching the header, then letting go
    const lift = keysLift(t);
    if (lift < 1) this.drawHand({ x: 655, y: top + 30 - lift * 900 });
  }

  private drawHand(at: V): void {
    const p = this.paper;
    p.sheet({ shadow: 16, rim: { color: 'rgba(255,240,220,0.8)', width: 4 }, shade: { color: 'rgba(110,40,20,0.35)', width: 16 } }, () => {
      p.piece([{ x: at.x - 70, y: at.y - 700 }, { x: at.x + 90, y: at.y - 700 }, { x: at.x + 80, y: at.y - 140 }, { x: at.x - 80, y: at.y - 140 }], '#3b6fb6', { seed: 701, tear: 1 });
      p.blob([{ x: at.x - 95, y: at.y - 160 }, { x: at.x + 95, y: at.y - 165 }, { x: at.x + 110, y: at.y - 50 }, { x: at.x + 40, y: at.y + 10 }, { x: at.x - 60, y: at.y + 5 }, { x: at.x - 110, y: at.y - 60 }], '#f1c39d', { seed: 702, tear: 1 });
      p.tube([{ x: at.x - 40, y: at.y - 20 }, { x: at.x - 30, y: at.y + 40 }], 34, 28, '#f1c39d', { seed: 703, tear: 0.8 });
      p.tube([{ x: at.x + 30, y: at.y - 30 }, { x: at.x + 10, y: at.y + 40 }], 32, 28, '#e9b58e', { seed: 704, tear: 0.8 });
      p.inside(() => p.piece([{ x: at.x - 70, y: at.y - 160 }, { x: at.x + 90, y: at.y - 160 }, { x: at.x + 90, y: at.y - 135 }, { x: at.x - 70, y: at.y - 135 }], '#e9e2d4', { seed: 705, tear: 0.6 }));
    });
  }

  /** Shout: blueprint "impact" lines around the speaker's head. */
  private drawShout(t: number): void {
    const L = LINES[Math.max(0, this.line)];
    if (L.mode !== 'shout' || L.who === 'narrador') return;
    const a = this.cast[L.who], k = envelope(t, L.at, L.at + 0.08, L.at + L.dur - 0.2, L.at + L.dur + 0.1);
    if (k <= 0) return;
    const head: V = { x: a.at.pos.x, y: a.at.pos.y - (L.who === 'tornillo' ? 380 : L.who === 'tuerca' ? 100 : 120) };
    this.ink(g => {
      g.globalAlpha = k;
      for (let i = 0; i < 11; i++) {
        const ang = -Math.PI + (i / 10) * Math.PI + (hash(i * 7 + Math.floor(t * 12)) - 0.5) * 0.12;
        const r0 = 150 + hash(i) * 20, r1 = r0 + 50 + hash(i + 40 + Math.floor(t * 12)) * 50;
        g.beginPath(); g.moveTo(head.x + Math.cos(ang) * r0, head.y + Math.sin(ang) * r0); g.lineTo(head.x + Math.cos(ang) * r1, head.y + Math.sin(ang) * r1); g.stroke();
      }
    }, '#ffd27a', 6);
  }

  private drawHearts(t: number): void {
    if (t < 22.9) return;
    const p = this.paper;
    for (let i = 0; i < 9; i++) {
      const born = 22.95 + i * 0.4 + hash(i) * 0.3, age = t - born;
      if (age < 0 || age > 2.6) continue;
      const src = i % 2 ? this.tuerca.at.pos : { x: this.tornillo.at.pos.x, y: this.tornillo.at.pos.y - 300 };
      const c = { x: src.x + (hash(i + 9) - 0.5) * 160 + Math.sin(age * 3 + i) * 14, y: src.y - 200 - age * 120 };
      p.layer(Math.min(1, age * 4) * (1 - age / 2.6), () => p.piece(heart(c, 16 + hash(i + 3) * 12), '#ff4f8b', { seed: 800 + i, tear: 0.4, shadow: 4 }));
    }
  }

  // ── screen-space graphics ───────────────────────────────────────────────────────────────────────
  private text(s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'center', strokeW = 0): void {
    const g = this.ctx;
    g.save(); g.font = font; g.textAlign = align; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
    if (strokeW) { g.strokeStyle = INK; g.lineWidth = strokeW; g.strokeText(s, x, y); }
    g.fillStyle = color; g.fillText(s, x, y); g.restore();
  }

  private panel(x: number, y: number, w: number, h: number, a: number): void {
    const g = this.ctx;
    g.save(); g.globalAlpha = a;
    g.fillStyle = 'rgba(9,34,80,0.93)'; g.strokeStyle = LINE; g.lineWidth = 4;
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 24; g.shadowOffsetY = 10;
    g.fillRect(x, y, w, h); g.shadowColor = 'transparent'; g.strokeRect(x, y, w, h); g.lineWidth = 1.5; g.strokeRect(x + 10, y + 10, w - 20, h - 20);
    g.restore();
  }

  /** "Detalle A": the washer seen around his neck, as the gossip tells it. */
  private drawInset(t: number): void {
    const L = LINES[4], a = envelope(t, L.at + 0.1, L.at + 0.4, L.at + L.dur + 0.1, L.at + L.dur + 0.4);
    if (a <= 0) return;
    const g = this.ctx, c = { x: 250, y: 560 }, r = 175 * (0.6 + 0.4 * overshoot(clamp((t - L.at - 0.1) / 0.4)));
    g.save(); g.globalAlpha = a;
    g.fillStyle = 'rgba(9,34,80,0.95)'; g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 24;
    g.beginPath(); g.arc(c.x, c.y, r, 0, Math.PI * 2); g.fill(); g.shadowColor = 'transparent';
    g.strokeStyle = LINE; g.lineWidth = 5; g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.arc(c.x, c.y, r - 12, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(c.x, c.y, r - 14, 0, Math.PI * 2); g.clip();
    // bolt in side view, with the washer around its neck
    const s = r / 175;
    g.translate(c.x, c.y); g.scale(s, s);
    g.fillStyle = '#b3bfcd'; g.strokeStyle = INK; g.lineWidth = 3;
    g.beginPath(); g.rect(-70, -150, 140, 70); g.fill(); g.stroke();
    g.fillStyle = '#9eabbb'; g.beginPath(); g.rect(-30, -80, 60, 260); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(11,37,80,0.6)';
    for (let y = -50; y < 180; y += 20) { g.beginPath(); g.moveTo(-30, y + 6); g.lineTo(30, y - 6); g.stroke(); }
    const hug = Math.sin(t * 6) * 3;
    g.fillStyle = '#d6dee8'; g.strokeStyle = INK; g.lineWidth = 3;
    g.beginPath(); g.rect(-75 - hug, -60, 150 + hug * 2, 22); g.fill(); g.stroke();
    g.restore();
    const p = this.paper;
    g.save(); g.globalAlpha = a;
    p.piece(heart({ x: c.x + 70, y: c.y - 120 + Math.sin(t * 5) * 6 }, 22), '#ff4f8b', { seed: 851, tear: 0.4, shadow: 4 });
    g.restore();
    g.save(); g.globalAlpha = a;
    this.text('DETALLE A', c.x, c.y + 215, `bold 34px ${ISO}`, LINE);
    this.text('cajón 13 · 03:12 h', c.x, c.y + 250, `italic 26px ${ISO}`, FAINT);
    g.restore();
  }

  /** The twist as an assembly drawing: bolt, washer, nut slide together on one axis. */
  private drawExploded(t: number): void {
    const L = LINES[8], a = envelope(t, L.at + 0.15, L.at + 0.45, LINES[9].at + LINES[9].dur + 0.1, LINES[9].at + LINES[9].dur + 0.5);
    if (a <= 0) return;
    const g = this.ctx, X = 70, Y = 330, Wd = 940, Hd = 420;
    this.panel(X, Y, Wd, Hd, a);
    g.save(); g.globalAlpha = a;
    this.text('VISTA EXPLOSIONADA · MONTAJE', X + Wd / 2, Y + 58, `bold 34px ${ISO}`, LINE);
    const ay = Y + 230, join = ramp(t, L.at + 1.25, L.at + 1.95);
    g.strokeStyle = FAINT; g.lineWidth = 2; g.setLineDash([26, 8, 4, 8]);
    g.beginPath(); g.moveTo(X + 30, ay); g.lineTo(X + Wd - 30, ay); g.stroke(); g.setLineDash([]);
    // 1 bolt
    const bx = X + 70;
    g.fillStyle = '#b3bfcd'; g.strokeStyle = INK; g.lineWidth = 3;
    g.beginPath(); g.rect(bx, ay - 70, 56, 140); g.fill(); g.stroke();
    g.fillStyle = '#9eabbb'; g.beginPath(); g.rect(bx + 56, ay - 28, 420, 56); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(11,37,80,0.6)';
    for (let x = bx + 120; x < bx + 470; x += 18) { g.beginPath(); g.moveTo(x - 6, ay + 28); g.lineTo(x + 6, ay - 28); g.stroke(); }
    // 2 washer and 3 nut slide in from the right
    const wx = bx + 300 + (1 - join) * 300, nx = bx + 324 + (1 - join) * 420;
    g.fillStyle = '#d6dee8'; g.strokeStyle = INK; g.lineWidth = 3;
    g.beginPath(); g.rect(wx, ay - 82, 22, 164); g.fill(); g.stroke();
    g.fillStyle = '#e2b04a'; g.beginPath(); g.rect(nx, ay - 76, 78, 152); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(nx, ay - 26); g.lineTo(nx + 78, ay - 26); g.moveTo(nx, ay + 26); g.lineTo(nx + 78, ay + 26); g.stroke();
    // balloons
    const balloon = (n: string, at: V, to: V, text: string, color: string) => {
      g.strokeStyle = LINE; g.lineWidth = 2; g.beginPath(); g.moveTo(at.x, at.y); g.lineTo(to.x, to.y); g.stroke();
      g.fillStyle = 'rgba(9,34,80,1)'; g.beginPath(); g.arc(to.x, to.y, 26, 0, Math.PI * 2); g.fill(); g.lineWidth = 3; g.stroke();
      this.text(n, to.x, to.y + 11, `bold 32px ${ISO}`, LINE);
      this.text(text, to.x, to.y + (to.y < ay ? -38 : 66), `bold 30px ${ISO}`, color);
    };
    balloon('1', { x: bx + 28, y: ay - 70 }, { x: bx + 40, y: ay - 120 }, 'TORNILLO', COLORS.tornillo);
    balloon('2', { x: wx + 11, y: ay + 82 }, { x: wx + 11, y: ay + 130 }, 'ARANDELA', COLORS.arandela);
    balloon('3', { x: nx + 39, y: ay - 76 }, { x: nx + 39, y: ay - 120 }, 'TUERCA', COLORS.tuerca);
    g.restore();
    // stamp once it clicks together
    const st = clamp((t - L.at - 2.0) / 0.25);
    if (st > 0) {
      g.save(); g.globalAlpha = a; g.translate(X + Wd - 210, Y + 345); g.rotate(-0.12); const k = 1.6 - 0.6 * overshoot(st); g.scale(k, k);
      g.strokeStyle = ORANGE; g.lineWidth = 6; g.strokeRect(-170, -40, 340, 80);
      this.text('SIN ROCES ✔', 0, 16, `bold 44px ${CAP}`, ORANGE);
      g.restore();
    }
  }

  private drawCTA(t: number): void {
    const L = LINES[13], a = ramp(t, L.at - 0.1, L.at + 0.25);
    if (a <= 0) return;
    const g = this.ctx, k = 0.7 + 0.3 * overshoot(clamp((t - L.at + 0.1) / 0.45));
    g.save(); g.globalAlpha = a; g.translate(W / 2, 520); g.rotate(-0.03); g.scale(k, k);
    this.panel(-440, -150, 880, 300, 1);
    this.text('¿TÚ PERDONARÍAS', 0, -38, `bold 78px ${CAP}`, '#fff');
    this.text('AL TORNILLO?', 0, 50, `bold 78px ${CAP}`, ORANGE);
    this.text('SÍ  ·  NO  →  COMENTA', 0, 118, `bold 34px ${ISO}`, FAINT);
    g.restore();
  }

  private drawTitle(t: number): void {
    const g = this.ctx, drop = overshoot(clamp(t / 0.35)), y = 112 + (1 - drop) * -220;
    g.save(); g.translate(W / 2, y + 88); g.rotate(-0.018);
    // a strip of drafting tape
    this.paper.piece([{ x: -505, y: -92 }, { x: 505, y: -96 }, { x: 510, y: 88 }, { x: -500, y: 92 }], '#f4eedd', { seed: 901, tear: 2.4, shadow: 14, texture: 0.4 });
    this.text('PLANO Nº 12 · TERAPIA DE PAREJA · ESC. 1:1', -480, -56, `italic 25px ${ISO}`, '#2a5aa8', 'left');
    const font = `bold 62px ${CAP}`;
    this.words(['¡MI', 'TORNILLO', 'ME', 'ENGAÑA'], 0, 10, font, ['ENGAÑA']);
    this.words(['CON', 'UNA', 'ARANDELA!'], 0, 76, font, ['ARANDELA!']);
    g.restore();
  }

  private words(ws: string[], cx: number, y: number, font: string, hot: string[]): void {
    const g = this.ctx;
    g.save(); g.font = font;
    const space = g.measureText(' ').width, widths = ws.map(w => g.measureText(w).width);
    let x = cx - (widths.reduce((s, w) => s + w, 0) + space * (ws.length - 1)) / 2;
    ws.forEach((w, i) => { this.text(w, x, y, font, hot.includes(w) ? '#e8501a' : INK, 'left'); x += widths[i] + space; });
    g.restore();
  }

  /** Progress as a tape measure running out along the top. */
  private drawProgress(t: number): void {
    const g = this.ctx, x0 = 24, x1 = W - 24, y = 26, h = 44, u = clamp(t / (END - 0.3)), xe = x0 + (x1 - x0) * u;
    g.save();
    g.fillStyle = 'rgba(5,20,52,0.6)'; g.fillRect(x0, y, x1 - x0, h);
    g.fillStyle = '#ffd23a'; g.fillRect(x0, y, xe - x0, h);
    g.save(); g.beginPath(); g.rect(x0, y, xe - x0, h); g.clip();
    g.strokeStyle = '#1b1b1b'; g.fillStyle = '#1b1b1b'; g.lineWidth = 2;
    for (let x = x0, i = 0; x < x1; x += 10, i++) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + (i % 10 === 0 ? 24 : i % 5 === 0 ? 16 : 9)); g.stroke(); }
    g.font = `bold 18px ${ISO}`;
    for (let i = 1; i * 100 < x1 - x0; i++) g.fillText(String(i), x0 + i * 100 + 4, y + h - 5);
    g.restore();
    // hook at the end of the tape
    g.fillStyle = '#c7ced8'; g.strokeStyle = INK; g.lineWidth = 2;
    g.beginPath(); g.rect(xe - 4, y - 6, 12, h + 12); g.fill(); g.stroke();
    g.restore();
  }

  /** Big captions, the word being said on an orange chip; speaker on a dimension line above. */
  private drawCaption(t: number): void {
    const i = this.line;
    if (i < 0) return;
    const L = LINES[i], next = LINES[i + 1]?.at ?? END, end = Math.min(next - 0.02, L.at + L.dur + 0.6);
    if (t > end) return;
    const g = this.ctx, shout = L.mode === 'shout', whisper = L.mode === 'whisper';
    const words = L.text.toLocaleUpperCase('es').split(/\s+/).filter(Boolean);
    const weights = words.map(w => w.replace(/[^\p{L}\p{N}]/gu, '').length + 1.5), total = weights.reduce((s, w) => s + w, 0);
    const u = clamp((t - L.at) / L.dur) * total;
    let acc = 0, active = words.length - 1;
    for (let k = 0; k < words.length; k++) { acc += weights[k]; if (u < acc) { active = k; break; } }
    let size = shout ? 84 : 76;
    const fontOf = (s: number) => `${whisper ? 'italic ' : ''}bold ${s}px ${CAP}`;
    let rows: number[][] = [];
    for (;;) {
      g.font = fontOf(size); rows = [];
      const sp = g.measureText(' ').width;
      let row: number[] = [], w = 0;
      words.forEach((word, k) => {
        const ww = g.measureText(word).width;
        if (row.length && w + sp + ww > 960) { rows.push(row); row = []; w = 0; }
        w += (row.length ? sp : 0) + ww; row.push(k);
      });
      if (row.length) rows.push(row);
      if (rows.length <= 3 || size < 56) break;
      size -= 6;
    }
    const pop = overshoot(clamp((t - L.at + 0.05) / 0.22)), lh = size * 1.18;
    const top = 1600 - (rows.length - 1) * lh * 0.4;
    g.save();
    g.translate(W / 2, top); g.scale(0.85 + 0.15 * pop, 0.85 + 0.15 * pop); g.translate(-W / 2, -top);
    // speaker on a dimension line
    const name = NAMES[L.who], col = COLORS[L.who];
    g.font = `bold 32px ${ISO}`;
    const nw = g.measureText(name).width, ty = top - size - 26;
    g.fillStyle = 'rgba(6,22,58,0.88)'; g.beginPath(); g.roundRect(W / 2 - nw / 2 - 134, ty - 42, nw + 268, 56, 28); g.fill();
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 3;
    g.beginPath(); g.moveTo(W / 2 - nw / 2 - 120, ty - 11); g.lineTo(W / 2 - nw / 2 - 18, ty - 11); g.moveTo(W / 2 + nw / 2 + 18, ty - 11); g.lineTo(W / 2 + nw / 2 + 120, ty - 11); g.stroke();
    for (const [x, d] of [[W / 2 - nw / 2 - 120, 1], [W / 2 + nw / 2 + 120, -1]] as const) {
      g.beginPath(); g.moveTo(x, ty - 11); g.lineTo(x + d * 18, ty - 19); g.lineTo(x + d * 18, ty - 3); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(x, ty - 26); g.lineTo(x, ty + 4); g.stroke();
    }
    this.text(name, W / 2, ty, `bold 32px ${ISO}`, col);
    rows.forEach((row, r) => {
      g.font = fontOf(size);
      const sp = g.measureText(' ').width, ws = row.map(k => g.measureText(words[k]).width);
      let x = W / 2 - (ws.reduce((s, w) => s + w, 0) + sp * (row.length - 1)) / 2;
      const y = top + r * lh;
      row.forEach((k, j) => {
        const on = k === active && t < L.at + L.dur + 0.05;
        if (on) {
          g.save(); g.fillStyle = shout ? '#ff3d5e' : whisper ? '#7fe3ff' : ORANGE;
          g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 10; g.shadowOffsetY = 5;
          g.beginPath(); g.roundRect(x - 12, y - size * 0.84, ws[j] + 24, size * 1.06, 12); g.fill(); g.restore();
          this.text(words[k], x, y, fontOf(size), whisper ? INK : '#fff', 'left', 0);
        } else {
          const said = k < active;
          this.text(words[k], x, y, fontOf(size), said || k === active ? '#ffffff' : 'rgba(255,255,255,0.92)', 'left', 12);
        }
        x += ws[j] + sp;
      });
    });
    g.restore();
  }
}

/** The hand holds the bag until the zip closes, then lifts away. */
function keysLift(t: number): number { return ramp(t, 26.3, 27.0); }

