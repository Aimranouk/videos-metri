import {
  Camera, Mixer, Stage, clamp, fillGradient, frameSize, hash, hz, instrument, irisWipe, layer, noise1,
  overshoot, ramp, screenSpace, smoothstep, vignette, voice, wash, grain, type Framing, type Paper, type Stereo, type V,
} from '../../src';
import timings from './timings.json';
import { Tooth, clay, type ToothSpec } from './Tooth';

const W = 1080, H = 1920;
const GUM = 1250;
const MX = 150, PX = 470, CX = 790, LX = -430; // muela, paleta, colmillo, lengua
const BX = 5000, FLOOR = 1300;                 // bedroom

interface Line { who: string; text: string; mode?: string; at: number; dur: number }
const L = timings.lines as Line[];
const end = (i: number) => L[i].at + L[i].dur;

const LIE = end(3) + 0.08;
const TRUTH = L[7].at + 0.45;
const RISE = end(7) - 0.35;
const POP = L[10].at + 0.6;
const BED = L[11].at - 0.25;
const LAND = BED + 0.85;

const TAGS: Record<string, [string, string]> = {
  colmillo: ['COLMILLO · EL NOVIO', '#ff9b3d'],
  narrador: ['NARRADOR', '#c9c3ff'],
  lengua: ['LENGUA · PRESENTADORA', '#ff5c8a'],
  paleta: ['PALETA · LA ACUSADA', '#ff8fd0'],
  muela: ['MUELA · LA ABUELA', '#9fd4ff'],
  definitivo: ['DIENTE DEFINITIVO · EL OTRO', '#5ff2d0'],
};

function ell(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string, rot = 0): void {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2); ctx.fill();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
}

export class EnciaScene extends Stage {
  private readonly cam = new Camera(CX, { width: W, height: H, stiffness: 7, damping: 5, handheld: 4, ease: 3 });
  private readonly bedCam = new Camera(BX, { width: W, height: H, stiffness: 5, damping: 4.5, handheld: 3, ease: 1.6 });
  private readonly muela: Tooth;
  private readonly paleta: Tooth;
  private readonly colmillo: Tooth;
  private readonly def: Tooth;
  private shotKey = '';
  private rise = 0;
  private bulge = 0;
  private lengua = { sway: 0, talk: 0, lean: 0 };
  private landed = false;
  private flew = false;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: timings.duration, width: W, height: H, preroll: 0.6 });
    this.paper.light = { x: 0.5, y: 0.85 };
    this.paper.shadowColor = 'rgba(30, 0, 12, 0.45)';

    const lashes = (paper: Paper, s: ToothSpec) => {
      const ctx = paper.context, ey = -s.h * 0.6, ex = s.w * 0.2, er = Math.min(s.w * 0.15, 30);
      ctx.strokeStyle = '#2a0f18'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (const side of [-1, 1]) for (let k = 0; k < 3; k++) {
        const a = -Math.PI / 2 + side * (0.55 + k * 0.32);
        const x0 = side * ex + Math.cos(a) * er * 1.05, y0 = ey + Math.sin(a) * er * 1.15;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + Math.cos(a) * 16, y0 + Math.sin(a) * 16); ctx.stroke();
      }
    };

    this.muela = new Tooth(MX, GUM, {
      kind: 'molar', w: 270, h: 250, seed: 11, enamel: '#f6ead2', shade: 'rgba(150,110,70,0.45)', iris: '#5b7fb0',
      extras: (paper, st) => {
        const ctx = paper.context, h = st.spec.h, w = st.spec.w;
        clay(paper, [{ x: -60, y: -h * 0.98 }, { x: -30, y: -h * 1.22 }, { x: 30, y: -h * 1.24 }, { x: 62, y: -h * 1.0 }, { x: 0, y: -h * 0.9 }], '#c9c4d6', 31);
        clay(paper, [{ x: -w * 0.42, y: -h * 0.86 }, { x: -w * 0.25, y: -h * 0.98 }, { x: -w * 0.12, y: -h * 0.88 }, { x: -w * 0.25, y: -h * 0.78 }], '#a9b2bd', 32, 'rgba(40,50,70,0.4)');
        ctx.strokeStyle = '#c99a2e'; ctx.lineWidth = 6;
        const ey = -h * 0.6, ex = w * 0.2, r = Math.min(w * 0.15, 30) + 12;
        for (const side of [-1, 1]) { ctx.beginPath(); ctx.arc(side * ex, ey, r, 0, Math.PI * 2); ctx.stroke(); }
        ctx.beginPath(); ctx.moveTo(-ex + r, ey); ctx.quadraticCurveTo(0, ey - 12, ex - r, ey); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        for (const side of [-1, 1]) { ctx.beginPath(); ctx.arc(side * ex, ey, r - 3, Math.PI * 1.1, Math.PI * 1.5); ctx.lineTo(side * ex, ey); ctx.fill(); }
      },
    });
    this.paleta = new Tooth(PX, GUM, {
      kind: 'incisor', w: 200, h: 330, seed: 23, enamel: '#fff8ec', shade: 'rgba(170,120,110,0.42)', iris: '#c2408a',
      extras: (paper, st) => {
        lashes(paper, st.spec);
        const h = st.spec.h;
        clay(paper, [{ x: 28, y: -h * 1.0 }, { x: 70, y: -h * 1.16 }, { x: 96, y: -h * 1.02 }, { x: 70, y: -h * 0.93 }], '#ff4f9a', 41);
        clay(paper, [{ x: 28, y: -h * 1.0 }, { x: -14, y: -h * 1.14 }, { x: -36, y: -h * 1.0 }, { x: -12, y: -h * 0.92 }], '#ff4f9a', 42);
        clay(paper, [{ x: 14, y: -h * 1.04 }, { x: 40, y: -h * 1.04 }, { x: 40, y: -h * 0.95 }, { x: 14, y: -h * 0.95 }], '#d9327b', 43);
      },
    });
    this.colmillo = new Tooth(CX, GUM, {
      kind: 'canine', w: 185, h: 370, seed: 37, enamel: '#f9efdc', shade: 'rgba(160,110,70,0.45)', iris: '#7a4a1e',
      extras: (paper, st) => {
        const ctx = paper.context, h = st.spec.h, w = st.spec.w, y = -h * 0.17;
        ctx.strokeStyle = '#8d97a6'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(-w * 0.46, y); ctx.lineTo(w * 0.46, y); ctx.stroke();
        for (const x of [-w * 0.24, 0, w * 0.24]) {
          ctx.fillStyle = '#c3cad4'; roundRect(ctx, x - 14, y - 13, 28, 26, 5); ctx.fill();
          ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 9, y - 9, 7, 5);
        }
        // a quiff of hair
        clay(paper, [{ x: -20, y: -h * 0.94 }, { x: 10, y: -h * 1.13 }, { x: 64, y: -h * 1.12 }, { x: 30, y: -h * 1.03 }, { x: 22, y: -h * 0.93 }], '#3a2418', 51, 'rgba(0,0,0,0.4)');
      },
    });
    this.def = new Tooth(PX, GUM + 480, {
      kind: 'permanent', w: 250, h: 400, seed: 59, enamel: '#ffffff', shade: 'rgba(120,150,190,0.4)', iris: '#2b9b85',
      extras: (paper, st) => {
        const ctx = paper.context, h = st.spec.h;
        ctx.save(); ctx.translate(0, -h * 0.86); ctx.rotate(-0.08);
        ctx.fillStyle = '#16161e';
        roundRect(ctx, -96, -26, 88, 46, 18); ctx.fill(); roundRect(ctx, 8, -26, 88, 46, 18); ctx.fill();
        ctx.fillRect(-12, -14, 24, 8);
        ctx.fillStyle = 'rgba(140,240,255,0.45)'; ctx.fillRect(-84, -18, 26, 8); ctx.fillRect(20, -18, 26, 8);
        ctx.restore();
      },
    });
  }

  protected start(): void {
    this.cam.cut(this.shot(0).f);
    this.bedCam.cut({ x: BX, y: 1080, zoom: 1.3 });
  }

  private lineAt(t: number): number {
    for (let i = L.length - 1; i >= 0; i--) if (t >= L[i].at) return i;
    return -1;
  }

  private speaking(t: number, who: string): Line | null {
    for (const l of L) if (l.who === who && t >= l.at && t < l.at + l.dur) return l;
    return null;
  }

  private shot(t: number): { key: string; f: Framing } {
    const i = this.lineAt(t);
    const sh = (k: string, x: number, y: number, zoom: number, handheld = 4): { key: string; f: Framing } => ({ key: k, f: { x, y, zoom, handheld } });
    if (i <= 0) return sh('hook', CX - 20, 1040, 1.55 + ramp(t, 0, 3.6) * 0.2, 12);
    if (i === 1) return sh('wide', 330, 1010, 0.6 + ramp(t, L[1].at, end(1)) * 0.08, 3);
    if (i === 2) return sh('host', LX + 40, 1010, 1.4, 4);
    if (i === 3 || (i === 4 && t < L[4].at)) return sh('paleta', PX, 1040, t > LIE ? 1.85 : 1.6, t > LIE && t < LIE + 0.6 ? 18 : 4);
    if (i === 4) return sh('muela', MX + 40, 1060, 1.45, 3);
    if (i === 5) return sh('pair', 640, 1050, 1.28, 12);
    if (i === 6) return sh('host2', LX + 30, 950, 1.55 + ramp(t, L[6].at, end(6)) * 0.4, 2);
    if (i === 7 && t < RISE) return sh('paleta2', PX, 1030, 1.5 + ramp(t, L[7].at, RISE) * 0.25, 4);
    if (i === 7 || i === 8) return sh('rise', PX, 1000 - this.rise * 0.35, 1.2 - ramp(t, RISE, RISE + 1.2) * 0.2, t < RISE + 1.6 ? 14 : 4);
    if (i === 9) return sh('colm2', 650, 930, 1.12, 4);
    return sh('pop', 560, 860, 0.95, t > POP && t < POP + 0.5 ? 16 : 5);
  }

  protected update(t: number, dt: number): void {
    const teeth = [this.muela, this.paleta, this.colmillo, this.def];
    for (const th of teeth) th.intent = Tooth.rest();
    const P = this.paleta.intent, C = this.colmillo.intent, M = this.muela.intent, D = this.def.intent;
    const i = this.lineAt(t);

    // who talks
    const talk = (th: Tooth, who: string) => {
      const l = this.speaking(t, who);
      if (l) { th.intent.talk = l.mode === 'whisper' ? 0.55 : 1; th.intent.shout = l.mode === 'shout'; }
    };
    talk(this.muela, 'muela'); talk(this.paleta, 'paleta'); talk(this.colmillo, 'colmillo'); talk(this.def, 'definitivo');
    const lt = this.speaking(t, 'lengua');
    this.lengua.talk = lt ? (lt.mode === 'whisper' ? 0.5 : 1) : 0;
    this.lengua.lean = i === 6 ? 0.12 : i === 2 ? -0.04 : 0;
    this.lengua.sway = t;

    // looks and moods by story moment
    P.wobble = 0.5 + ramp(t, 10, 22) * 1.2;
    P.look = { x: -0.4, y: 0 };
    C.look = { x: -1, y: 0 }; M.look = { x: 1, y: 0 };
    if (i <= 0) { C.mood = 'angry'; C.lean = -0.08; P.mood = 'shock'; P.look = { x: 1, y: 0 }; }
    if (i === 1) { P.mood = 'sad'; C.mood = 'angry'; M.mood = 'sly'; }
    if (i === 2) { P.mood = 'shock'; P.look = { x: -1, y: -0.3 }; C.mood = 'angry'; M.mood = 'sly'; }
    if (i === 3) { P.mood = t < LIE ? 'normal' : 'shock'; P.look = { x: -0.8, y: -0.2 }; M.mood = 'sly'; C.mood = 'angry'; }
    if (i === 4) { M.mood = 'sly'; M.lean = 0.12; P.mood = 'sad'; C.mood = 'shock'; }
    if (i === 5) { C.mood = 'angry'; C.lean = -0.1; P.mood = 'sad'; P.lean = -0.12; P.look = { x: 1, y: 0 }; M.mood = 'shock'; }
    if (i === 6) { P.mood = 'shock'; C.mood = 'normal'; M.mood = 'sly'; P.look = { x: -1, y: -0.2 }; }
    if (i === 7) { P.mood = 'sad'; P.look = { x: 0, y: 0.6 }; C.mood = 'shock'; M.mood = 'shock'; }
    if (i >= 8) { D.mood = 'smug'; D.look = { x: 0.6, y: -0.3 }; P.mood = 'shock'; C.mood = 'shock'; M.mood = 'shock'; P.look = { x: 0, y: 1 }; C.look = { x: -1, y: -0.4 }; M.look = { x: 1, y: -0.4 }; }
    if (i === 9) { C.mood = 'shock'; }
    if (i >= 10) { P.mood = 'sad'; P.look = { x: 1, y: 0 }; C.mood = 'sad'; D.mood = 'smug'; }

    // the gum swells, then the permanent tooth comes up
    this.bulge = smoothstep(L[4].at, RISE, t) * 0.6 + smoothstep(RISE - 0.6, RISE, t) * 0.4 - smoothstep(RISE + 0.4, RISE + 1.0, t) * 0.7;
    const r = clamp((t - RISE) / 1.4);
    this.rise = r <= 0 ? 0 : 480 * Math.min(1.04, overshoot(r, 1.2));
    this.def.y = GUM + 480 - this.rise;
    P.lift = Math.max(0, this.rise - 10);
    if (this.rise > 10) P.wobble = 1.6;

    if (t >= POP && !this.flew) {
      this.flew = true;
      this.paleta.free = { x: PX, y: GUM - P.lift, vx: 260, vy: -1500, a: this.paleta.tilt.pos.x, va: 7 };
      this.def.kick(0.25);
      this.cue('pop');
    }
    if (!this.landed && t >= LAND) { this.landed = true; this.cue('clonc'); }

    for (const th of teeth) th.update(dt, t);
  }

  protected lateUpdate(t: number, dt: number): void {
    const s = this.shot(t);
    if (s.key !== this.shotKey) { this.shotKey = s.key; this.cam.cut(s.f); if (!this.settling) this.cue('cut'); }
    else this.cam.frame(s.f, dt, t);
    const bz = t < L[12].at ? 1.25 : t < L[13].at ? 1.25 + ramp(t, L[12].at, end(12)) * 0.35 : 1.6 - ramp(t, L[13].at, end(13)) * 0.55;
    this.bedCam.frame({ x: BX - 20, y: 1080 + (t > L[13].at ? -60 : 0), zoom: bz, handheld: 3 }, dt, t);
  }

  probe() {
    return {
      ...super.probe(), line: this.lineAt(this.time), shot: this.shotKey, rise: Math.round(this.rise),
      paleta: this.paleta.free ? { x: Math.round(this.paleta.free.x), y: Math.round(this.paleta.free.y) } : Math.round(this.paleta.intent.lift),
      cam: { x: Math.round(this.cam.x), z: +this.cam.zoom.toFixed(2) },
    };
  }

  // ───────────────────────── drawing ─────────────────────────

  protected draw(t: number): void {
    const { ctx } = this;
    const bedU = clamp((t - BED) / 0.55);
    if (bedU < 1) this.drawMouth(t);
    if (bedU > 0) {
      if (bedU < 1) irisWipe(ctx, bedU, { x: W * 0.6, y: H * 0.35 }, () => this.drawBedroom(t), { seed: 7 });
      else this.drawBedroom(t);
    }
    this.drawOverlay(t);
    grain(ctx, Math.round(t * 30), 0.035);
  }

  private drawMouth(t: number): void {
    const { ctx, paper, cam } = this;
    fillGradient(ctx, [[0, '#14020b'], [0.45, '#3b0920'], [1, '#6a1736']]);

    // back of the throat: bokeh lights and a neon sign
    cam.layer(paper, 0.4, v => {
      paper.layer(0.55, () => {
        const c = paper.context;
        for (let k = 0; k < 40; k++) {
          const x = cam.toLayer(-900, 0.4) + hash(k * 3.1) * 2200, y = 300 + hash(k * 7.7) * 1500;
          const col = ['#ff5c8a', '#5ff2d0', '#ffc45c', '#b28cff'][k % 4];
          ell(c, x, y + Math.sin(t * 0.7 + k) * 10, 26 + hash(k) * 40, 26 + hash(k) * 40, col);
        }
      }, 'screen', 'blur(14px)');
      void v;
    });
    cam.layer(paper, 0.62, () => {
      const c = paper.context, x0 = cam.toLayer(330, 0.62), y = 660;
      const on = 0.75 + 0.25 * Math.sin(t * 13) * (hash(Math.floor(t * 6)) > 0.85 ? 1 : 0);
      c.save();
      c.font = '900 150px "Archivo Black", sans-serif'; c.textAlign = 'center';
      c.shadowColor = '#ff3d7f'; c.shadowBlur = 40;
      c.strokeStyle = `rgba(255,120,170,${0.9 * on})`; c.lineWidth = 9; c.strokeText('EN DIRECTO', x0, y);
      c.shadowBlur = 0; c.strokeStyle = `rgba(255,235,245,${0.85 * on})`; c.lineWidth = 3; c.strokeText('EN DIRECTO', x0, y);
      c.restore();
    });

    // palate, uvula and studio bulbs
    cam.layer(paper, 0.85, () => {
      const c = paper.context;
      const arch: V[] = [];
      for (let x = -1100; x <= 1800; x += 60) arch.push({ x, y: 260 + 160 * ((x - 350) / 1450) ** 2 * 1.0 });
      paper.sheet({ shadow: 20, rim: { color: 'rgba(255,190,210,0.7)', width: 8 }, shade: { color: 'rgba(90,0,30,0.5)', width: 40 }, texture: 0.1 }, () => {
        paper.piece([{ x: -1100, y: -800 }, { x: 1800, y: -800 }, ...arch.slice().reverse()], '#d24a72', { seed: 3, tear: 0.4 });
        paper.inside(() => { const c = paper.context;
          c.strokeStyle = 'rgba(120,10,50,0.35)'; c.lineWidth = 10; c.lineCap = 'round';
          for (let k = 0; k < 9; k++) { const x = -700 + k * 300; c.beginPath(); c.moveTo(x, 80); c.quadraticCurveTo(x + 80, 150, x + 10, 240); c.stroke(); }
        });
      });
      const sw = Math.sin(t * 1.3) * 0.06;
      c.save(); c.translate(350, 330); c.rotate(sw);
      paper.sheet({ shadow: 14, rim: { color: 'rgba(255,200,215,0.8)', width: 6 }, shade: { color: 'rgba(90,0,30,0.45)', width: 22 } }, () => {
        paper.blob([{ x: -40, y: -60 }, { x: 40, y: -60 }, { x: 36, y: 90 }, { x: 52, y: 170 }, { x: 0, y: 215 }, { x: -52, y: 170 }, { x: -36, y: 90 }], '#e0607f', { seed: 5, tear: 0.3 });
      });
      c.restore();
      paper.layer(1, () => {
        for (let k = 0; k < 18; k++) {
          const x = -900 + k * 150, y = 290 + 160 * ((x - 350) / 1450) ** 2 + 18;
          const on = (Math.floor(t * 4) + k) % 3 === 0 ? 1 : 0.55;
          ell(c, x, y, 34, 34, `rgba(255,200,90,${0.35 * on})`);
          ell(c, x, y, 15, 15, `rgba(255,245,200,${on})`);
        }
      }, 'screen');
    });

    cam.layer(paper, 1, () => {
      const c = paper.context, lens = cam.zoom ** -0.55;
      // spotlight on whoever is talking
      const i = this.lineAt(t), who = i >= 0 ? L[i].who : '';
      const spot = who === 'lengua' ? { x: LX, y: 930 } : who === 'muela' ? this.muela.face() : who === 'colmillo' ? this.colmillo.face() : who === 'paleta' ? this.paleta.face() : who === 'definitivo' ? this.def.face() : null;
      if (spot && t < POP + 0.3) {
        paper.layer(0.55, () => {
          const g = c.createRadialGradient(spot.x, spot.y, 20, spot.x, spot.y, 520);
          g.addColorStop(0, 'rgba(255,220,160,0.9)'); g.addColorStop(1, 'rgba(255,220,160,0)');
          c.fillStyle = g; c.fillRect(spot.x - 600, spot.y - 600, 1200, 1200);
        }, 'screen');
      }
      // comic rays behind a shout or the big reveal
      const l = i >= 0 ? L[i] : null;
      const raysOn = (l && l.mode === 'shout' && t < l.at + l.dur) || (t > RISE + 0.5 && t < L[8].at + 1.2) || (t > LIE && t < LIE + 1.1);
      if (raysOn && spot) {
        const center = t > RISE + 0.5 && t < L[8].at + 1.2 ? this.def.face() : t > LIE && t < LIE + 1.1 ? this.paleta.face() : spot;
        paper.layer(0.22, () => {
          for (let k = 0; k < 18; k++) {
            const a0 = (k / 18) * Math.PI * 2 + t * 0.6, a1 = a0 + Math.PI / 18;
            c.fillStyle = k % 2 ? '#ffd23f' : '#ff7a3d';
            c.beginPath(); c.moveTo(center.x, center.y); c.lineTo(center.x + Math.cos(a0) * 1400, center.y + Math.sin(a0) * 1400); c.lineTo(center.x + Math.cos(a1) * 1400, center.y + Math.sin(a1) * 1400); c.fill();
          }
        });
      }

      this.drawLengua(paper, t, lens);
      // polygraph wires to the accused
      if (!this.paleta.free) {
        const f = this.paleta.face();
        c.lineCap = 'round';
        for (const [k, col] of [[0, '#ff3b5c'], [1, '#3bc1ff']] as const) {
          const ax = f.x + (k ? 60 : -40), ay = f.y + 90;
          c.strokeStyle = col; c.lineWidth = 8 * lens;
          c.beginPath(); c.moveTo(ax, ay); c.bezierCurveTo(ax + 80 + k * 30, ay + 140, 980 + k * 40, 1150, 1100 + k * 60, 1260 + Math.sin(t * 2 + k) * 10); c.stroke();
          ell(c, ax, ay, 15, 12, '#dfe6ee'); ell(c, ax - 4, ay - 4, 5, 4, '#ffffff');
        }
      }
      this.def.draw(paper, lens);
      this.muela.draw(paper, lens);
      this.colmillo.draw(paper, lens);
      if (!this.paleta.free) this.paleta.draw(paper, lens);
      this.drawGum(paper, t);
      if (this.paleta.free) this.paleta.draw(paper, lens);
      // spit bubbles
      paper.layer(0.7, () => {
        for (let k = 0; k < 16; k++) {
          const ph = (t * (0.08 + hash(k) * 0.06) + hash(k * 9)) % 1;
          const x = -500 + hash(k * 2.3) * 1600 + Math.sin(t + k) * 20, y = 1300 - ph * 900, r = 6 + hash(k * 5) * 12;
          c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
          ell(c, x - r * 0.35, y - r * 0.35, r * 0.25, r * 0.2, 'rgba(255,255,255,0.8)');
        }
      });
    });
    vignette(ctx, [20, 0, 10], 0.55);
  }

  private drawGum(paper: Paper, t: number): void {
    const teeth = [[MX, 135], [PX, 100], [CX, 92]] as const;
    const top: V[] = [];
    const swell = this.bulge;
    for (let x = -800; x <= 1600; x += 16) {
      let y = GUM - 34;
      for (const [cx, hw] of teeth) { const u = (x - cx) / hw; if (Math.abs(u) < 1) y += 30 * Math.cos(u * Math.PI / 2) ** 2; }
      y -= swell * 70 * Math.exp(-(((x - PX) / 130) ** 2));
      if (swell > 0.3) y += Math.sin(t * 50 + x) * 2 * swell;
      top.push({ x, y });
    }
    paper.sheet({ shadow: 22, rim: { color: 'rgba(255,210,225,0.85)', width: 9 }, shade: { color: 'rgba(80,0,30,0.45)', width: 50 }, texture: 0.1 }, () => {
      paper.piece([...top, { x: 1600, y: 2700 }, { x: -800, y: 2700 }], '#e25a7e', { seed: 9, tear: 0.35 });
      paper.inside(() => { const c = paper.context;
        const g = c.createLinearGradient(0, GUM, 0, GUM + 600);
        g.addColorStop(0, 'rgba(255,140,170,0)'); g.addColorStop(1, 'rgba(110,10,45,0.75)');
        c.fillStyle = g; c.fillRect(-800, GUM - 120, 2400, 1500);
        c.strokeStyle = 'rgba(255,240,245,0.65)'; c.lineWidth = 9; c.lineCap = 'round';
        c.beginPath(); top.forEach((p, k) => (k ? c.lineTo(p.x, p.y + 22) : c.moveTo(p.x, p.y + 22))); c.stroke();
        if (swell > 0) ell(c, PX, GUM + 10 - swell * 40, 110 * swell, 60 * swell, `rgba(200,20,60,${0.35 * swell})`);
        for (let k = 0; k < 60; k++) ell(c, -700 + hash(k * 1.7) * 2200, GUM + 60 + hash(k * 3.3) * 500, 4, 3, 'rgba(255,200,215,0.35)');
      });
    });
  }

  private drawLengua(paper: Paper, t: number, lens: number): void {
    const c = paper.context, L0 = this.lengua;
    const talkBob = L0.talk * Math.sin(t * 14) * 6;
    const spine: V[] = [];
    for (let k = 0; k <= 8; k++) {
      const u = k / 8;
      const sway = Math.sin(t * 1.6 - u * 2.2) * 28 * u + noise1(t * 0.7 + u, 77) * 14 * u;
      spine.push({ x: LX - 30 + Math.sin(u * Math.PI) * 70 + sway + L0.lean * 600 * u * u, y: 2050 - u * 1080 + talkBob * u });
    }
    const tip = spine[8];
    const width = (u: number) => 330 - 80 * u;
    paper.sheet({ shadow: 18, rim: { color: 'rgba(255,215,230,0.9)', width: 8 * lens }, shade: { color: 'rgba(110,10,50,0.45)', width: 36 * lens }, texture: 0.1 }, () => {
      paper.ribbon(spine, width, '#ff6f96', { seed: 13, tear: 0.3 });
      paper.blob([{ x: tip.x - 125, y: tip.y + 30 }, { x: tip.x - 110, y: tip.y - 70 }, { x: tip.x, y: tip.y - 130 }, { x: tip.x + 110, y: tip.y - 70 }, { x: tip.x + 125, y: tip.y + 30 }], '#ff6f96', { seed: 14, tear: 0.3 });
      paper.inside(() => { const c = paper.context;
        c.strokeStyle = 'rgba(170,20,70,0.4)'; c.lineWidth = 10; c.lineCap = 'round';
        c.beginPath(); spine.slice(0, 7).forEach((p, k) => (k ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.stroke();
        for (let k = 0; k < 70; k++) { const p = spine[Math.floor(hash(k) * 7)]; ell(c, p.x + (hash(k * 2.1) - 0.5) * 260, p.y + (hash(k * 4.4) - 0.5) * 120, 5, 4, 'rgba(255,190,210,0.6)'); }
        ell(c, tip.x - 50, tip.y - 70, 22, 40, 'rgba(255,255,255,0.55)', 0.4);
        // face
        const ey = tip.y - 40, open = L0.talk * (0.4 + 0.6 * Math.abs(Math.sin(t * 13)));
        for (const side of [-1, 1]) {
          const ex = tip.x + side * 48;
          c.fillStyle = '#fffdf7'; c.strokeStyle = '#3a0a1e'; c.lineWidth = 4;
          c.beginPath(); c.ellipse(ex, ey, 30, 34, 0, 0, Math.PI * 2); c.fill(); c.stroke();
          const blink = (t * 0.27 % 1) < 0.03;
          if (!blink) {
            ell(c, ex + 6, ey + 4, 19, 19, '#3a6fd8'); ell(c, ex + 6, ey + 4, 10, 10, '#0e0a1a'); ell(c, ex, ey - 4, 6, 6, '#fff');
          } else { ell(c, ex, ey, 30, 6, '#ff6f96'); }
          c.fillStyle = '#7a2be0'; c.beginPath(); c.ellipse(ex, ey - 22, 34, 18, 0, Math.PI, Math.PI * 2); c.fill();
          c.strokeStyle = '#1a0a12'; c.lineWidth = 5;
          for (let q = 0; q < 3; q++) { const a = -Math.PI / 2 + side * (0.7 + q * 0.3); c.beginPath(); c.moveTo(ex + Math.cos(a) * 30, ey + Math.sin(a) * 34); c.lineTo(ex + Math.cos(a) * 48, ey + Math.sin(a) * 52); c.stroke(); }
        }
        const my = tip.y + 40;
        c.fillStyle = '#5a0a24'; c.strokeStyle = '#c8104e'; c.lineWidth = 9;
        c.beginPath(); c.ellipse(tip.x, my, 42, 8 + open * 24, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      });
    });
    // microphone on a stand, in front
    const mx = tip.x + 150, my2 = tip.y + 60;
    c.strokeStyle = '#30303a'; c.lineWidth = 12 * lens; c.beginPath(); c.moveTo(mx + 30, 2100); c.lineTo(mx + 10, my2 + 60); c.stroke();
    paper.sheet({ shadow: 10, rim: { color: 'rgba(255,255,255,0.8)', width: 4 }, shade: { color: 'rgba(0,0,0,0.4)', width: 12 } }, () => {
      paper.blob([{ x: mx - 6, y: my2 + 80 }, { x: mx + 22, y: my2 + 80 }, { x: mx + 18, y: my2 + 10 }, { x: mx - 2, y: my2 + 10 }], '#2c2c34', { seed: 61, tear: 0.2 });
      paper.blob([{ x: mx - 36, y: my2 - 30 }, { x: mx + 8, y: my2 - 60 }, { x: mx + 46, y: my2 - 24 }, { x: mx + 30, y: my2 + 18 }, { x: mx - 20, y: my2 + 22 }], '#b7bec9', { seed: 62, tear: 0.2 });
      paper.inside(() => { const c = paper.context;
        c.strokeStyle = 'rgba(40,40,50,0.5)'; c.lineWidth = 3;
        for (let k = -3; k <= 3; k++) { c.beginPath(); c.moveTo(mx + k * 12 - 30, my2 - 60); c.lineTo(mx + k * 12 + 20, my2 + 30); c.stroke(); }
        ell(c, mx - 12, my2 - 30, 10, 6, 'rgba(255,255,255,0.8)');
      });
    });
  }

  private drawBedroom(t: number): void {
    const { ctx, paper } = this, cam = this.bedCam;
    fillGradient(ctx, [[0, '#0b0f33'], [0.6, '#1b2266'], [1, '#2a2f7d']]);
    cam.layer(paper, 1, () => {
      const c = paper.context;
      // moonlight
      paper.layer(0.35, () => {
        c.fillStyle = '#bcd0ff';
        c.beginPath(); c.moveTo(BX + 700, 0); c.lineTo(BX + 1000, 0); c.lineTo(BX + 100, FLOOR + 200); c.lineTo(BX - 380, FLOOR + 200); c.fill();
      }, 'screen', 'blur(20px)');
      // mattress
      paper.sheet({ shadow: 18, rim: { color: 'rgba(200,215,255,0.7)', width: 8 }, shade: { color: 'rgba(10,10,50,0.5)', width: 40 } }, () => {
        paper.piece([{ x: BX - 1200, y: FLOOR }, { x: BX + 1200, y: FLOOR - 10 }, { x: BX + 1200, y: 2600 }, { x: BX - 1200, y: 2600 }], '#5b67c9', { seed: 81, tear: 0.4 });
        paper.inside(() => { const c = paper.context;
          for (let k = 0; k < 26; k++) {
            const x = BX - 1100 + (k % 9) * 260 + (Math.floor(k / 9) % 2) * 130, y = FLOOR + 90 + Math.floor(k / 9) * 170;
            c.fillStyle = 'rgba(255,230,140,0.55)'; c.font = '60px "DejaVu Sans"'; c.textAlign = 'center'; c.fillText('★', x, y);
          }
        });
      });
      // the coin
      const cx = BX + 170, cy = FLOOR - 165;
      paper.sheet({ shadow: 20, rim: { color: 'rgba(255,255,240,0.9)', width: 8 }, shade: { color: 'rgba(60,40,0,0.45)', width: 26 } }, () => {
        paper.blob([{ x: cx - 170, y: cy }, { x: cx, y: cy - 170 }, { x: cx + 170, y: cy }, { x: cx, y: cy + 170 }], '#d8b24a', { seed: 83, tear: 0.2 });
        paper.inside(() => { const c = paper.context;
          ell(c, cx, cy, 112, 112, '#c9ccd4');
          c.strokeStyle = 'rgba(120,90,20,0.6)'; c.lineWidth = 5; c.beginPath(); c.arc(cx, cy, 150, 0, Math.PI * 2); c.stroke();
          c.fillStyle = '#6b6f7a'; c.font = '120px "Archivo Black"'; c.textAlign = 'center'; c.fillText('2€', cx + 4, cy + 44);
          c.fillStyle = '#ffffff'; c.fillText('2€', cx, cy + 40);
          c.fillStyle = 'rgba(255,255,255,0.6)'; c.beginPath(); c.ellipse(cx - 90, cy - 90, 20, 50, 0.8, 0, Math.PI * 2); c.fill();
          for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; ell(c, cx + Math.cos(a) * 135, cy + Math.sin(a) * 135, 7, 7, '#f6dd88'); }
        });
      });
      // coin sparkle
      paper.layer(1, () => {
        const s = 0.5 + 0.5 * Math.sin(t * 6);
        c.fillStyle = `rgba(255,250,210,${0.9 * s})`;
        const sx = cx + 120, sy = cy - 120, r = 40 * s;
        c.beginPath(); c.moveTo(sx, sy - r); c.lineTo(sx + 8, sy - 8); c.lineTo(sx + r, sy); c.lineTo(sx + 8, sy + 8); c.lineTo(sx, sy + r); c.lineTo(sx - 8, sy + 8); c.lineTo(sx - r, sy); c.lineTo(sx - 8, sy - 8); c.fill();
      }, 'screen');
      // Paleta drops in and complains
      const P = this.paleta;
      const drop = clamp((t - (BED + 0.3)) / 0.55);
      const bounce = t > LAND ? Math.abs(Math.sin((t - LAND) * 9)) * 60 * Math.exp(-(t - LAND) * 5) : 0;
      const py = drop < 1 ? -300 + (FLOOR + 50 + 300) * drop * drop : FLOOR + 50 - bounce;
      const tilt = drop < 1 ? 3 * (1 - drop) : Math.sin((t - LAND) * 8) * 0.2 * Math.exp(-(t - LAND) * 3) + 0.05;
      const saved = { free: P.free, x: P.x, y: P.y, intent: P.intent };
      P.free = { x: BX - 170, y: py, vx: 0, vy: 0, a: tilt, va: 0 };
      const l12 = this.speaking(t, 'paleta');
      P.intent = { ...Tooth.rest(), mood: t < L[12].at ? 'sad' : t < L[12].at + 1.0 ? 'shock' : 'angry', talk: l12 ? 1 : 0, look: { x: 1, y: 0.1 }, shout: !!l12 && t < L[12].at + 1.0 };
      P.draw(paper, cam.zoom ** -0.55);
      Object.assign(P, saved);
      // pillow on top
      const lift = 40 + Math.sin(t * 1.1) * 6;
      paper.sheet({ shadow: 30, rim: { color: 'rgba(230,230,255,0.85)', width: 10 }, shade: { color: 'rgba(40,40,110,0.45)', width: 70 } }, () => {
        paper.blob([{ x: BX - 1000, y: 120 }, { x: BX - 200, y: 40 }, { x: BX + 900, y: 100 }, { x: BX + 1050, y: 450 }, { x: BX + 700, y: 760 - lift }, { x: BX - 300, y: 700 - lift * 2 }, { x: BX - 1000, y: 620 }], '#e6e1fb', { seed: 85, tear: 0.3 });
        paper.inside(() => { const c = paper.context;
          c.strokeStyle = 'rgba(120,110,190,0.35)'; c.lineWidth = 8; c.lineCap = 'round';
          for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(BX - 700 + k * 320, 200); c.quadraticCurveTo(BX - 600 + k * 320, 420, BX - 680 + k * 320, 620); c.stroke(); }
        });
      });
    });
    vignette(ctx, [5, 5, 30], 0.6);
  }

  // ───────────────────────── graphics ─────────────────────────

  private drawOverlay(t: number): void {
    const { ctx } = this;
    ctx.save();
    screenSpace(ctx);
    const { width: FW } = frameSize(ctx);
    void FW;

    // flashes
    for (const l of L) if (l.mode === 'shout' && t >= l.at && t < l.at + 0.22) { ctx.restore(); wash(ctx, '#fff3c4', 0.35 * (1 - (t - l.at) / 0.22)); ctx.save(); screenSpace(ctx); }
    if (t > LIE && t < LIE + 0.35) { ctx.restore(); wash(ctx, '#ff1f4b', 0.4 * (1 - (t - LIE) / 0.35)); ctx.save(); screenSpace(ctx); }
    if (t > RISE + 0.6 && t < RISE + 0.9) { ctx.restore(); wash(ctx, '#ffffff', 0.5 * (1 - (t - RISE - 0.6) / 0.3)); ctx.save(); screenSpace(ctx); }

    this.drawProgress(ctx, t);
    this.drawTitle(ctx, t);
    // live badge
    const bed = t > BED + 0.3;
    ctx.font = '900 34px "Fira Sans", sans-serif'; ctx.textAlign = 'left';
    const badge = bed ? 'ESA NOCHE · BAJO LA ALMOHADA' : 'EN DIRECTO · BOCA DE LUCAS, 6 AÑOS';
    const bw = ctx.measureText(badge).width + 80;
    ctx.fillStyle = bed ? 'rgba(40,40,110,0.85)' : 'rgba(200,16,60,0.92)'; roundRect(ctx, 40, 238, bw, 58, 29); ctx.fill();
    ell(ctx, 72, 267, 11, 11, bed ? '#ffe68a' : (Math.floor(t * 2) % 2 ? '#ffffff' : '#ffb3c6'));
    ctx.fillStyle = '#fff'; ctx.fillText(badge, 96, 279);

    if (t > L[2].at - 0.2 && t < POP) this.drawPolygraph(ctx, t);
    this.drawStamp(ctx, t, LIE, '¡MENTIRA!', '#ff2050', -0.14);
    this.drawStamp(ctx, t, TRUTH, 'VERDAD', '#18c99a', 0.1);
    if (t > LAND && t < LAND + 1.0) this.drawStamp(ctx, t, LAND, '¡CLONC!', '#ffb21f', -0.08, 760);
    if (t > POP && t < POP + 0.9) this.drawStamp(ctx, t, POP, '¡PLOP!', '#ff4f9a', 0.12, 420);
    this.drawSubtitle(ctx, t);
    ctx.restore();
  }

  private drawProgress(ctx: CanvasRenderingContext2D, t: number): void {
    const p = clamp(t / timings.duration), x0 = 40, w = 1000, y = 46, h = 38;
    ctx.fillStyle = 'rgba(20,0,10,0.55)'; roundRect(ctx, x0, y, w, h, h / 2); ctx.fill();
    const fw = Math.max(h, w * p);
    ctx.save(); roundRect(ctx, x0, y, fw, h, h / 2); ctx.clip();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x0, y, fw, h);
    for (let k = -2; k < 40; k++) {
      const sx = x0 + k * 34 - (t * 40) % 34;
      ctx.fillStyle = k % 2 ? '#2fd6b4' : '#ff3d6e';
      ctx.beginPath(); ctx.moveTo(sx, y + h); ctx.lineTo(sx + 12, y + h); ctx.lineTo(sx + 26, y); ctx.lineTo(sx + 14, y); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x0, y + 5, fw, 6);
    ctx.restore();
    // the tube's nozzle riding the end of the paste
    const nx = x0 + fw;
    ctx.fillStyle = '#e8edf5'; roundRect(ctx, nx - 6, y - 10, 46, h + 20, 10); ctx.fill();
    ctx.fillStyle = '#1fb796'; roundRect(ctx, nx + 34, y - 16, 22, h + 32, 6); ctx.fill();
  }

  private drawTitle(ctx: CanvasRenderingContext2D, t: number): void {
    const y = 160, pop = overshoot(clamp(t / 0.45));
    ctx.save();
    ctx.translate(540, y); ctx.scale(pop, pop); ctx.rotate(-0.015 + Math.sin(t * 1.5) * 0.006);
    // floss ribbon
    ctx.fillStyle = '#16b391';
    ctx.beginPath(); ctx.moveTo(-520, -40); ctx.lineTo(-470, 0); ctx.lineTo(-520, 40); ctx.lineTo(520, 40); ctx.lineTo(470, 0); ctx.lineTo(520, -40); ctx.fill();
    ctx.fillStyle = '#5ff2d0';
    ctx.beginPath(); ctx.moveTo(-480, -46); ctx.lineTo(480, -46); ctx.lineTo(480, 46); ctx.lineTo(-480, 46); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3; ctx.setLineDash([14, 10]);
    ctx.beginPath(); ctx.moveTo(-470, -34); ctx.lineTo(470, -34); ctx.moveTo(-470, 34); ctx.lineTo(470, 34); ctx.stroke(); ctx.setLineDash([]);
    ctx.font = '62px "Archivo Black", sans-serif'; ctx.textAlign = 'center';
    ctx.lineJoin = 'round'; ctx.strokeStyle = '#063b30'; ctx.lineWidth = 12; ctx.strokeText('POLÍGRAFO EN LA BOCA', 0, 23);
    ctx.fillStyle = '#ffffff'; ctx.fillText('POLÍGRAFO EN LA BOCA', 0, 23);
    ctx.restore();
  }

  private drawPolygraph(ctx: CanvasRenderingContext2D, t: number): void {
    const x0 = 60, y0 = 1700, w = 960, h = 180, a = smoothstep(L[2].at - 0.2, L[2].at + 0.2, t) * (1 - smoothstep(POP - 0.3, POP, t));
    if (a <= 0) return;
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = '#c3cad4'; roundRect(ctx, x0 - 10, y0 - 10, w + 20, h + 20, 26); ctx.fill();
    ctx.fillStyle = '#062520'; roundRect(ctx, x0, y0, w, h, 18); ctx.fill();
    ctx.strokeStyle = 'rgba(95,242,208,0.15)'; ctx.lineWidth = 2;
    for (let gx = 0; gx < w; gx += 40) { const xx = x0 + gx - (t * 120) % 40; if (xx > x0) { ctx.beginPath(); ctx.moveTo(xx, y0); ctx.lineTo(xx, y0 + h); ctx.stroke(); } }
    for (let gy = 30; gy < h; gy += 40) { ctx.beginPath(); ctx.moveTo(x0, y0 + gy); ctx.lineTo(x0 + w, y0 + gy); ctx.stroke(); }
    const lie = t > LIE && t < LIE + 1.4, truth = t > TRUTH && t < TRUTH + 1.6;
    const amp = (s: number) => {
      let A = 10 + (this.speaking(s, 'paleta') ? 22 : 0);
      if (s > LIE - 0.05 && s < LIE + 1.3) A = 78;
      if (s > TRUTH && s < TRUTH + 1.5) A = 6;
      return A;
    };
    ctx.save(); roundRect(ctx, x0, y0, w, h, 18); ctx.clip();
    ctx.strokeStyle = lie ? '#ff3b5c' : truth ? '#5ff2d0' : '#9ff7e2'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
    ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 12;
    ctx.beginPath();
    for (let k = 0; k <= 120; k++) {
      const xx = x0 + 280 + (k / 120) * (w - 300), s = t - (1 - k / 120) * 2.5;
      const A = amp(s), v = A > 60 ? (hash(Math.floor(s * 40)) - 0.5) * 2 : Math.sin(s * 11) * 0.7 + noise1(s * 4, 5) * 0.5;
      const yy = y0 + h / 2 + v * A;
      k ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy);
    }
    ctx.stroke();
    ctx.restore();
    ctx.font = '900 30px "Fira Sans", sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#9ff7e2';
    ctx.fillText('POLÍGRAFO', x0 + 26, y0 + 50);
    ctx.font = '900 44px "Fira Sans", sans-serif';
    ctx.fillStyle = lie ? '#ff3b5c' : truth ? '#5ff2d0' : 'rgba(255,255,255,0.75)';
    ctx.fillText(lie ? 'MENTIRA ✗' : truth ? 'VERDAD ✓' : 'MIDIENDO…', x0 + 26, y0 + 120);
    ctx.restore();
  }

  private drawStamp(ctx: CanvasRenderingContext2D, t: number, at: number, text: string, color: string, angle: number, y = 560): void {
    const u = (t - at) / 1.2;
    if (u < 0 || u > 1) return;
    const s = 2.2 - 1.2 * overshoot(clamp(u * 6), 2.4), alpha = 1 - smoothstep(0.75, 1, u);
    ctx.save();
    ctx.globalAlpha = alpha; ctx.translate(540, y); ctx.rotate(angle); ctx.scale(s, s);
    ctx.font = '130px "Anton", sans-serif'; ctx.textAlign = 'center';
    const tw = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(255,255,255,0.92)'; roundRect(ctx, -tw / 2 - 40, -125, tw + 80, 160, 22); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 14; roundRect(ctx, -tw / 2 - 26, -111, tw + 52, 132, 14); ctx.stroke();
    ctx.fillStyle = color; ctx.fillText(text, 0, 2);
    ctx.restore();
  }

  private drawSubtitle(ctx: CanvasRenderingContext2D, t: number): void {
    let l: Line | null = null;
    for (const x of L) if (t >= x.at - 0.05 && t < x.at + x.dur + 0.25) l = x;
    if (!l) return;
    const words = l.text.toUpperCase().split(/\s+/);
    const weights = words.map(w => w.length + 2 + (/[.,!?…]$/.test(w) ? 3 : 0));
    const total = weights.reduce((a, b) => a + b, 0);
    const p = clamp((t - l.at) / l.dur) * total;
    let acc = 0, active = words.length - 1;
    for (let k = 0; k < words.length; k++) { if (p < acc + weights[k]) { active = k; break; } acc += weights[k]; }
    const size = words.join(' ').length > 46 ? 84 : 98;
    ctx.font = `${size}px "Anton", sans-serif`;
    const space = ctx.measureText(' ').width + 14, maxW = 980;
    const rows: { words: number[]; w: number }[] = [{ words: [], w: 0 }];
    words.forEach((w, k) => {
      const ww = ctx.measureText(w).width, row = rows[rows.length - 1];
      if (row.words.length && row.w + space + ww > maxW) rows.push({ words: [k], w: ww });
      else { row.w += (row.words.length ? space : 0) + ww; row.words.push(k); }
    });
    const lineH = size * 1.12, y0 = 1420 - ((rows.length - 1) * lineH) / 2 + (t > BED + 0.3 ? 120 : 0);
    const pop = overshoot(clamp((t - l.at + 0.05) / 0.18));
    // speaker tag
    const [tag, col] = TAGS[l.who] ?? [l.who.toUpperCase(), '#ffffff'];
    ctx.font = '900 34px "Fira Sans", sans-serif'; ctx.textAlign = 'center';
    const tw = ctx.measureText(tag).width + 48, ty = y0 - size - 30;
    ctx.save(); ctx.translate(540, ty); ctx.scale(pop, pop);
    ctx.fillStyle = col; roundRect(ctx, -tw / 2, -30, tw, 54, 27); ctx.fill();
    ctx.fillStyle = '#1a0610'; ctx.fillText(tag, 0, 10);
    ctx.restore();
    ctx.font = `${size}px "Anton", sans-serif`; ctx.textAlign = 'left'; ctx.lineJoin = 'round';
    rows.forEach((row, r) => {
      let x = 540 - row.w / 2;
      const y = y0 + r * lineH;
      for (const k of row.words) {
        const w = words[k], ww = ctx.measureText(w).width, on = k === active;
        ctx.save();
        ctx.translate(x + ww / 2, y);
        const sc = on ? 1.1 : 1; ctx.scale(sc, sc);
        ctx.strokeStyle = '#1a0610'; ctx.lineWidth = 16; ctx.strokeText(w, -ww / 2, 0);
        ctx.fillStyle = on ? '#5ff2d0' : k < active ? '#ffffff' : '#fff1f5';
        ctx.fillText(w, -ww / 2, 0);
        ctx.restore();
        x += ww + space;
      }
    });
  }

  // ───────────────────────── sound ─────────────────────────

  soundtrack(sr: number): Stereo {
    const mix = new Mixer(this.videoLength, sr)
      .bus('music', { gain: 0.32, reverb: 0.12 })
      .bus('fx', { gain: 0.8, reverb: 0.15 })
      .bus('crowd', { gain: 0.35, reverb: 0.3 });
    const beat = 60 / 120;
    // talk-show groove until the tooth pops
    const roots = [45, 45, 50, 52];
    for (let b = 0; b * beat < POP; b++) {
      const at = b * beat, bar = Math.floor(b / 4), root = roots[bar % 4];
      if (b % 2 === 0) mix.add('music', at, instrument.bass(root, sr, { decay: 0.5 }), { gain: 0.9 });
      else mix.add('music', at, instrument.bass(root + 7, sr, { decay: 0.35 }), { gain: 0.6 });
      mix.add('music', at + beat / 2, instrument.mallet(root + 24 + [0, 4, 7, 4][b % 4], sr, { decay: 0.18 }), { gain: 0.35, pan: 0.3 });
      mix.add('music', at, voice.noise({ duration: 0.06, seed: b, filter: 'highpass', freq: 7000, decay: 0.03 }, sr), { gain: 0.25, pan: -0.2 });
      if (b % 4 === 2) mix.add('music', at, voice.noise({ duration: 0.2, seed: b + 99, filter: 'bandpass', freq: 1800, q: 0.6, decay: 0.09 }, sr), { gain: 0.5 });
      if (b % 4 === 0) mix.add('music', at, voice.thump({ duration: 0.3, seed: b, from: 140, to: 50, sweep: 0.04, decay: 0.18 }, sr), { gain: 0.7 });
    }
    // hook stab
    for (const m of [57, 60, 64, 69]) mix.add('fx', 0.02, voice.tone({ freq: hz(m), length: 0.35, release: 0.4, wave: 'saw', voices: 3, detune: 18, cutoff: 2600 }, sr), { gain: 0.22 });
    mix.add('fx', 0.02, voice.thump({ duration: 0.6, seed: 1, from: 120, to: 40, sweep: 0.06, decay: 0.35, click: 0.6 }, sr), { gain: 1 });
    // whooshes on cuts
    for (const c of this.sound.named('cut')) mix.add('fx', this.videoTime(c.at) - 0.08, voice.noise({ duration: 0.3, seed: c.seed, filter: 'bandpass', freq: (u: number) => 600 + u * 9000, q: 0.9, attack: 0.08, decay: 0.12 }, sr), { gain: 0.35 });
    // lie buzzer + crowd "ooh"
    mix.add('fx', LIE, layer(sr, { buffer: voice.tone({ freq: 138, length: 0.75, release: 0.05, wave: 'square', cutoff: 1800 }, sr) }, { buffer: voice.tone({ freq: 146, length: 0.75, release: 0.05, wave: 'square', cutoff: 1800 }, sr) }), { gain: 0.35 });
    const ooh = (at: number, len: number, up = false) => {
      for (const [k, m] of [55, 59, 62, 64].entries()) mix.add('crowd', at + k * 0.03, voice.tone({ freq: (u: number) => hz(m) * (up ? 1 + u * 0.08 : 1 - u * 0.06), length: len, attack: 0.15, release: 0.4, wave: 'saw', voices: 4, detune: 30, cutoff: 700, vibrato: { rate: 5, depth: 20 }, seed: k + 3 }, sr), { gain: 0.3, pan: k % 2 ? 0.4 : -0.4 });
    };
    ooh(LIE + 0.3, 1.0);
    // truth ding
    mix.add('fx', TRUTH, instrument.chime(84, sr), { gain: 0.5 });
    mix.add('fx', TRUTH + 0.12, instrument.chime(88, sr), { gain: 0.45 });
    // rumble and the big reveal
    mix.add('fx', RISE - 1.4, voice.noise({ duration: 2.4, seed: 4, filter: 'lowpass', freq: 160, level: (u: number) => clamp(u / 1.4) * (u < 2.0 ? 1 : 0), crackle: 0.4 }, sr), { gain: 0.9 });
    for (let k = 0; k < 18; k++) mix.add('fx', RISE - 1.2 + k * 0.07, voice.noise({ duration: 0.08, seed: 200 + k, filter: 'bandpass', freq: 900, q: 0.7, decay: 0.04 }, sr), { gain: 0.15 + k * 0.02 });
    mix.add('fx', RISE + 0.6, voice.thump({ duration: 0.9, seed: 7, from: 90, to: 35, sweep: 0.1, decay: 0.5, click: 0.8 }, sr), { gain: 1.1 });
    for (const m of [62, 66, 69, 74]) mix.add('fx', RISE + 0.6, instrument.pad(m, 1.4, sr, { attack: 0.05, cutoff: 2200 }), { gain: 0.12 });
    mix.add('fx', RISE + 0.7, instrument.chime(96, sr), { gain: 0.35 });
    ooh(RISE + 0.9, 1.3, true);
    // pop and fall
    mix.add('fx', POP, voice.tone({ freq: (u: number) => 300 + u * 3000, length: 0.18, release: 0.05, wave: 'sine' }, sr), { gain: 0.5 });
    mix.add('fx', POP, voice.noise({ duration: 0.6, seed: 9, filter: 'bandpass', freq: (u: number) => 3000 - u * 2500, q: 1, attack: 0.02, decay: 0.3 }, sr), { gain: 0.3 });
    // clonc on landing + coin shimmer
    mix.add('fx', LAND, layer(sr, { buffer: voice.thump({ duration: 0.5, seed: 11, from: 260, to: 120, sweep: 0.03, decay: 0.2, click: 1 }, sr) }, { buffer: voice.bell({ freq: 420, duration: 0.6, ratio: 1.41, index: 3, decay: 0.18 }, sr), gain: 0.6 }), { gain: 0.9 });
    mix.add('fx', LAND + 0.25, voice.thump({ duration: 0.3, seed: 12, from: 240, to: 130, sweep: 0.03, decay: 0.12, click: 0.6 }, sr), { gain: 0.4 });
    for (let k = 0; k < 6; k++) mix.add('fx', BED + 0.2 + k * 0.08, instrument.chime(91 + k * 2, sr), { gain: 0.12 });
    // a sleepy music box for the ending
    const lull = [72, 76, 79, 76, 74, 77, 81, 77, 72, 76, 79, 84];
    lull.forEach((m, k) => mix.add('music', BED + 0.4 + k * 0.62, instrument.musicBox(m, sr), { gain: 0.55, pan: 0.2 }));
    return mix.render({ reverb: { room: 0.55, damp: 0.5 }, master: 0.9, ceiling: 0.9, fadeOut: 0.8 });
  }
}
