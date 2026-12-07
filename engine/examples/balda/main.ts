import {
  Camera, Stage, type Stereo, clamp, easeInOut, fillGradient, frameSize, grain, hash, noise1, overshoot, rng,
  screenSpace, smoothstep, vignette, wash,
} from '../../src';
import { Book, type BookSpec, heart } from './Book';
import { buildSoundtrack } from './sound';
import timings from './timings.json';

const W = 1080, H = 1920;
const UP = 880, LOW = 1430; // shelf tops
export interface Line { who: string; mode?: string; text: string; at: number; dur: number }
export const LINES = timings.lines as Line[];
const L = (i: number) => LINES[i];
const end = (i: number) => L(i).at + L(i).dur;

const NAMES: Record<string, string> = {
  tilde: 'TILDE · novela juvenil', enciclopedia: 'Dª ENCICLOPEDIA · tomo P', atlas: 'ATLAS · del mundo',
  rosa: 'ROSA PASIÓN · romántica', diccionario: 'DON DICCIONARIO', narrador: 'LA BIBLIOTECARIA',
};
const WHO_BOOK: Record<string, string> = { tilde: 'tilde', enciclopedia: 'enci', atlas: 'atlas', rosa: 'rosa', diccionario: 'dicc' };

interface Flyer { x: number; y: number; vx: number; vy: number; a: number; va: number; w: number; h: number; c: string; floor: number; rest: boolean; seed: number }
interface Scrap { x: number; y: number; vx: number; vy: number; a: number; va: number; life: number; c: string }

export const BURST = L(10).at + 0.12;

export class BaldaScene extends Stage {
  private readonly cam = new Camera(540, { width: W, height: H, stiffness: 14, damping: 8, handheld: 2, ease: 3.2 });
  private readonly books: Book[] = [];
  private readonly by: Record<string, Book> = {};
  private readonly back: HTMLCanvasElement;
  private flyers: Flyer[] = [];
  private scraps: Scrap[] = [];
  private cap = { x: 0, y: 0, vx: 0, vy: 0, a: 0.5, va: 0, off: false };
  private burstDone = false;
  private readonly r = rng(77);
  readonly shouts: number[] = [];
  private sign = { a: 0, v: 0 };

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: timings.duration, width: W, height: H, fps: 30, preroll: 0.5 });
    this.paper.light = { x: 0.55, y: 0.83 };
    this.paper.shadowColor = 'rgba(8,4,16,0.55)';
    const add = (s: BookSpec) => { const b = new Book(s); this.books.push(b); this.by[s.name] = b; return b; };
    // upper shelf: reference section
    add({ name: 'atlas', kind: 'atlas', x: 178, base: UP, w: 232, h: 440, color: '#1f3f73', dark: '#132a4f', light: '#9cc0ff', seed: 11, faceY: 96, iris: '#8a5a2b' });
    add({ name: 'enci', kind: 'enci', x: 410, base: UP, w: 172, h: 520, color: '#7d2131', dark: '#4e111c', light: '#ffb8a6', seed: 23, faceY: 118, iris: '#557a3d' });
    add({ name: 'tilde', kind: 'tilde', x: 578, base: UP, w: 96, h: 382, color: '#3fbfa5', dark: '#22806e', light: '#dcfff6', seed: 31, faceY: 80, iris: '#6b3f1d' });
    const fill = [['#5b4a8a', 70, 340], ['#a0632d', 58, 300], ['#2f5d50', 84, 362], ['#8a2b3b', 62, 318], ['#3f4f6b', 78, 350]] as const;
    let fx = 636;
    fill.forEach(([c, w, h], i) => { fx += w / 2; add({ name: `f${i}`, kind: 'plain', x: fx, base: UP, w, h, color: c, dark: c, light: '#e8d9b5', seed: 40 + i, lean: i === 4 ? 0.04 : 0 }); fx += w / 2 + 4; });
    // lower shelf: romance, leaning on the dictionary
    const nov = [['#ff86b0', 66, 340, 0.33, 372], ['#d56ad6', 72, 372, 0.27, 446], ['#ff5f8a', 62, 332, 0.21, 517], ['#f7a1c4', 70, 362, 0.16, 584]] as const;
    nov.forEach(([c, w, h, lean, x], i) => add({ name: `n${i}`, kind: 'novel', x, base: LOW, w, h, color: c, dark: c, light: '#ffe2ee', seed: 60 + i, lean, pivot: 1 }));
    add({ name: 'rosa', kind: 'rosa', x: 664, base: LOW, w: 102, h: 384, color: '#ff4f8f', dark: '#c22a63', light: '#ffd6e6', seed: 71, lean: 0.115, pivot: 1, faceY: 84, iris: '#3c2a6b' });
    add({ name: 'dicc', kind: 'dicc', x: 872, base: LOW, w: 232, h: 424, color: '#1f5b48', dark: '#113a2d', light: '#b9ffdc', seed: 83, faceY: 104, iris: '#6b3a1a' });
    this.back = makeMarble(W, 1400);
  }

  protected start(): void { this.cam.cut(this.shot(0)); }

  private speaking(t: number): Line | null {
    for (const l of LINES) if (t >= l.at && t <= l.at + l.dur) return l;
    return null;
  }

  private shot(t: number): { x: number; y: number; zoom: number; handheld?: number; roll?: number } {
    if (t < L(1).at) return { x: 660, y: 930, zoom: 1.24 };
    if (t < L(2).at - 0.1) return { x: 540, y: 960, zoom: 1.0 + 0.04 * smoothstep(L(1).at, L(2).at, t) };
    if (t < L(4).at - 0.05) return { x: 445, y: 720, zoom: 1.24 };
    if (t < L(6).at - 0.1) return { x: 640, y: 1235, zoom: 1.2 };
    if (t < L(8).at - 0.05) return { x: 636, y: 1240, zoom: 1.27 };
    if (t < L(9).at + 1.6) return { x: 560, y: 1000, zoom: 1.04 };
    if (t < BURST) return { x: 452, y: 740, zoom: 1.34 };
    if (t < L(12).at - 0.1) return { x: 540, y: 860, zoom: 1.12 };
    return { x: 540, y: 960, zoom: 1.0 };
  }

  protected update(t: number, dt: number): void {
    if (this.settling) { for (const b of this.books) b.update(dt, 0); return; }
    const sp = this.speaking(t), prev = this.speaking(t - dt);
    const speaker = sp && WHO_BOOK[sp.who] ? this.by[WHO_BOOK[sp.who]] : null;
    // a new line begins
    if (sp && sp !== prev) {
      if (sp.mode === 'shout') {
        this.shouts.push(t);
        this.sign.v += 3.2;
        if (speaker) speaker.kick(380, 0.1);
        for (const b of this.books) if (b !== speaker) { b.kick(160 + hash(b.s.seed) * 80, 0.05); }
        this.cue('shout', { gain: 1 });
      }
      this.cue('line');
    }
    for (const b of this.books) {
      const st = b.st;
      st.talk = 0; st.shock = 0; st.sleep = 0; st.blush = 0; st.sweat = 0; st.angry = 0; st.smug = 0;
      b.extraLean = 0;
      st.look = speaker && speaker !== b ? speaker.face : { x: b.face.x + (540 - b.face.x) * 0.2, y: b.face.y + 200 };
    }
    if (speaker) {
      speaker.st.talk = (0.3 + 0.7 * Math.abs(Math.sin(t * 16 + speaker.s.seed))) * (0.65 + 0.35 * noise1(t * 7, speaker.s.seed));
      if (sp!.mode === 'shout') speaker.st.shock = 0.6;
    }
    // reactions after shouts
    for (const s of this.shouts) { const k = clamp(1 - (t - s) / 1.1); if (k > 0) for (const b of this.books) if (b !== speaker) b.st.shock = Math.max(b.st.shock, k); }
    const { enci, tilde, atlas, rosa, dicc } = this.by;
    // the dictionary sleeps until he is named for the second time
    const wake = L(6).at - 0.3;
    dicc.st.sleep = t < wake ? 1 : clamp(1 - (t - wake) / 0.25);
    if (t < wake) { dicc.st.shock = 0; dicc.st.look = { x: dicc.face.x, y: dicc.face.y + 100 }; }
    if (t >= wake && t < wake + 0.9) dicc.st.shock = Math.max(dicc.st.shock, 1 - (t - wake) / 0.9);
    if (t >= wake && !this.cap.off) {
      this.cap.off = true; const p = dicc.toWorld(dicc.w / 2 - 46, -dicc.s.h - 6);
      Object.assign(this.cap, { x: p.x, y: p.y, vx: 160, vy: -520, va: 5 });
      dicc.kick(260, 0.08); this.cue('pop');
    }
    if (this.cap.off) { this.cap.vy += 1900 * dt; this.cap.x += this.cap.vx * dt; this.cap.y += this.cap.vy * dt; this.cap.a += this.cap.va * dt; }
    // gossip poses
    if (t >= L(2).at && t < end(2)) { enci.extraLean = -0.09; enci.st.smug = 0.8; atlas.st.look = enci.face; }
    if (t >= L(3).at && t < end(3)) { atlas.extraLean = 0.05; }
    if (t >= L(4).at && t < end(5) + 0.4) { rosa.st.blush = 1; }
    if (t >= L(5).at && t < end(5)) { rosa.st.angry = 0.5; }
    if (t >= L(7).at && t < end(7) + 0.5) {
      const k = smoothstep(L(7).at + 0.6, L(7).at + 1.6, t) - smoothstep(end(7) - 0.4, end(7) + 0.3, t);
      for (let i = 0; i < 4; i++) this.by[`n${i}`].extraLean = 0.07 * k * (1 + i * 0.1);
      rosa.extraLean = 0.05 * k; dicc.extraLean = 0.03 * k; dicc.st.sweat = k;
    }
    if (t >= L(8).at && t < end(8)) { tilde.extraLean = -0.1; for (const b of this.books) if (b.s.kind !== 'plain' && b.s.kind !== 'novel') b.st.look = { x: b.face.x + Math.sin(t * 5 + b.s.seed) * 300, y: b.face.y - 40 }; }
    if (t >= L(9).at + 1.0 && t < BURST) {
      for (const b of [tilde, atlas, rosa, dicc]) b.st.look = enci.face;
      enci.st.sweat = smoothstep(L(9).at + 1.0, L(9).at + 1.8, t);
      enci.st.look = { x: enci.face.x - 200 * Math.sign(Math.sin(t * 3)), y: enci.face.y + 30 };
    }
    // the burst: twelve novels shoot out of volume P
    if (t >= BURST && !this.burstDone) {
      this.burstDone = true;
      enci.kick(520, 0.16); this.sign.v += 4;
      const top = enci.top, cols = ['#ff86b0', '#ff5f8a', '#d56ad6', '#f7a1c4', '#ff4f8f', '#e07bd0'];
      for (let i = 0; i < 12; i++) {
        const side = i % 2 ? 1 : -1, sp2 = 0.5 + this.r();
        this.flyers.push({
          x: top.x + (this.r() - 0.5) * 60, y: top.y + 20, vx: side * (120 + 360 * this.r()) + (this.r() - 0.5) * 80, vy: -(900 + 520 * sp2),
          a: this.r() * 6, va: (this.r() - 0.5) * 16, w: 100 + this.r() * 40, h: 30 + this.r() * 10, c: cols[i % cols.length], floor: UP, rest: false, seed: 300 + i,
        });
      }
      for (let i = 0; i < 26; i++) this.scraps.push({ x: top.x, y: top.y + 10, vx: (this.r() - 0.5) * 900, vy: -300 - this.r() * 800, a: this.r() * 6, va: (this.r() - 0.5) * 20, life: 1.6 + this.r(), c: this.r() < 0.5 ? '#fff1e0' : '#ffc0d6' });
      this.cue('burst');
    }
    if (this.burstDone) {
      const u = clamp((t - BURST) / 0.35);
      enci.w = 172 - 54 * easeInOut(u);
      if (t > BURST && t < BURST + 1.2) enci.st.shock = 1;
      if (t >= L(11).at - 0.2) { enci.st.smug = 0.6; enci.st.blush = 0.8; enci.st.look = { x: enci.face.x + 40, y: enci.face.y + 300 }; }
      for (const b of [tilde, atlas]) if (t > BURST + 1.2) b.st.angry = 0.6;
    }
    for (const f of this.flyers) {
      if (f.rest) continue;
      f.vy += 2300 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a += f.va * dt;
      if (f.x < 60) { f.x = 60; f.vx = Math.abs(f.vx) * 0.5; }
      if (f.x > 1020) { f.x = 1020; f.vx = -Math.abs(f.vx) * 0.5; }
      if (f.vy > 0 && f.y + f.h / 2 > f.floor) {
        f.y = f.floor - f.h / 2;
        if (f.vy > 500) { this.cue('thud', { gain: Math.min(1, f.vy / 1400), pan: (f.x - 540) / 540 }); f.vy = -f.vy * 0.28; f.vx *= 0.6; f.va *= 0.4; }
        else { f.rest = true; f.vy = 0; f.a = Math.round(f.a / Math.PI) * Math.PI; }
      }
    }
    for (const s of this.scraps) { s.vy += 900 * dt; s.vx *= 0.985; s.vy *= 0.985; s.x += s.vx * dt; s.y += s.vy * dt; s.a += s.va * dt; s.life -= dt; }
    this.scraps = this.scraps.filter(s => s.life > 0);
    // SILENCIO sign swings
    this.sign.v += (-30 * this.sign.a - 1.6 * this.sign.v) * dt; this.sign.a += this.sign.v * dt;
    for (const b of this.books) b.update(dt, t);
  }

  protected lateUpdate(t: number, dt: number): void {
    const f = this.shot(t);
    let hh = 2;
    for (const s of this.shouts) hh += 14 * clamp(1 - (t - s) / 0.6);
    if (this.burstDone) hh += 26 * clamp(1 - (t - BURST) / 0.9);
    this.cam.frame({ ...f, handheld: hh }, dt, t);
  }

  probe() {
    const sp = this.speaking(this.time);
    return { ...super.probe(), line: sp?.who ?? '-', zoom: +this.cam.zoom.toFixed(2), enciW: Math.round(this.by.enci.w), flyers: this.flyers.filter(f => f.rest).length + '/' + this.flyers.length };
  }

  soundtrack(sampleRate: number): Stereo {
    return buildSoundtrack(this, sampleRate);
  }

  protected draw(t: number): void {
    const { ctx, paper, cam } = this;
    fillGradient(ctx, [[0, '#120b14'], [1, '#07050a']]);
    cam.layer(paper, 1, () => {
      this.drawCase(t);
      this.drawGhosts(t);
      for (const b of this.books) if (b.s.kind === 'plain') b.draw(paper, t, 1);
      for (const n of ['atlas', 'enci', 'tilde']) this.by[n].draw(paper, t, 1);
      // lower shelf: right to left so leaning books lie over their neighbours
      for (const n of ['dicc', 'rosa', 'n3', 'n2', 'n1', 'n0']) this.by[n].draw(paper, t, 1);
      this.drawBoards();
      this.drawSign(t);
      this.drawCap(t);
      this.drawZ(t);
      this.drawWords(t);
      this.drawFlyers(t);
      this.drawMoon(t);
    });
    this.drawCards(t);
    vignette(ctx, [6, 3, 12], 0.55, 0.42);
    this.drawFlash(t);
    this.drawUI(t);
    grain(ctx, Math.floor(t * 30), 0.05);
  }

  // ---------- set ----------
  private drawCase(_t: number): void {
    const { paper } = this, g = paper.context;
    // marbled endpaper lining the back of the bookcase
    g.drawImage(this.back, 0, 180);
    const sh = g.createLinearGradient(0, 0, 0, 1);
    sh.addColorStop(0, 'rgba(0,0,0,0)');
    for (const [y0, y1] of [[240, UP], [940, LOW]]) {
      const gr = g.createLinearGradient(0, y0, 0, y1);
      gr.addColorStop(0, 'rgba(6,3,10,0.72)'); gr.addColorStop(0.35, 'rgba(6,3,10,0.38)'); gr.addColorStop(1, 'rgba(6,3,10,0.6)');
      g.fillStyle = gr; g.fillRect(0, y0, W, y1 - y0);
    }
    // crown
    paper.piece([{ x: -40, y: 120 }, { x: W + 40, y: 120 }, { x: W + 40, y: 250 }, { x: -40, y: 250 }], '#3b2115', { seed: 5, tear: 1 });
    paper.piece([{ x: -40, y: 232 }, { x: W + 40, y: 232 }, { x: W + 40, y: 262 }, { x: -40, y: 262 }], '#5d3620', { seed: 6, tear: 1, rim: { color: '#c99063', width: 3 } });
    // uprights
    for (const [x0, x1, s] of [[-60, 36, 7], [W - 36, W + 60, 8]] as const) {
      paper.piece([{ x: x0, y: 100 }, { x: x1, y: 100 }, { x: x1, y: 2000 }, { x: x0, y: 2000 }], '#4a2a19', { seed: s, tear: 1.2, rim: { color: '#b07a52', width: 3 } });
    }
    // lower cabinet
    paper.piece([{ x: 20, y: 1480 }, { x: W - 20, y: 1480 }, { x: W - 20, y: 2000 }, { x: 20, y: 2000 }], '#341d12', { seed: 9, tear: 1 });
    for (const x0 of [70, 560]) paper.piece([{ x: x0, y: 1540 }, { x: x0 + 450, y: 1540 }, { x: x0 + 450, y: 1960 }, { x: x0, y: 1960 }], '#432616', { seed: 10 + x0, tear: 1.4, rim: { color: '#8f5f3e', width: 2 } });
  }

  private drawBoards(): void {
    const { paper } = this;
    for (const [y, s, label, plaque] of [[UP, 12, 'CONSULTA', '#c9a54c'], [LOW, 13, 'NOVELA ROMÁNTICA', '#e88aa8']] as const) {
      paper.sheet({ shadow: 14, rim: { color: '#d39a6c', width: 3 } }, () => {
        paper.piece([{ x: 0, y: y - 4 }, { x: W, y: y - 4 }, { x: W, y: y + 58 }, { x: 0, y: y + 58 }], '#5a321d', { seed: s, tear: 1 });
        paper.inside(() => {
          const g = paper.context;
          g.fillStyle = 'rgba(255,220,180,0.12)'; g.fillRect(0, y - 4, W, 9);
          g.strokeStyle = 'rgba(30,12,6,0.35)'; g.lineWidth = 2;
          for (let i = 0; i < 6; i++) { g.beginPath(); const yy = y + 12 + i * 8; g.moveTo(0, yy); for (let x = 0; x <= W; x += 40) g.lineTo(x, yy + Math.sin(x * 0.01 + i) * 2.5); g.stroke(); }
        });
      });
      const pw = label.length * 19 + 70;
      paper.sheet({ shadow: 6, rim: { color: '#fff3c4', width: 2 } }, () => {
        paper.piece([{ x: 540 - pw / 2, y: y + 10 }, { x: 540 + pw / 2, y: y + 10 }, { x: 540 + pw / 2, y: y + 50 }, { x: 540 - pw / 2, y: y + 50 }], plaque, { seed: s + 50, tear: 0.6 });
        paper.inside(() => {
          const g = paper.context;
          g.fillStyle = '#2a140c'; g.textAlign = 'center'; g.font = '700 26px "Courier 10 Pitch", monospace'; g.fillText(label, 540, y + 39);
          for (const sx of [-1, 1]) { g.beginPath(); g.arc(540 + sx * (pw / 2 - 14), y + 30, 4, 0, Math.PI * 2); g.fill(); }
        });
      });
    }
  }

  private drawGhosts(t: number): void {
    // outlines left by the missing novels at the left of the romance shelf
    const g = this.paper.context, k = 0.35 + 0.65 * smoothstep(L(7).at + 0.3, L(7).at + 0.9, t) * (1 - smoothstep(end(7) + 0.5, end(7) + 1.2, t));
    g.save();
    g.setLineDash([12, 9]); g.lineWidth = 3; g.strokeStyle = `rgba(255,214,170,${0.25 + 0.5 * k})`;
    const xs = [[70, 66, 352], [146, 70, 368], [222, 60, 330], [290, 64, 356]];
    xs.forEach(([x, w, h]) => { g.strokeRect(x, LOW - h, w, h); });
    g.setLineDash([]);
    if (k > 0.5) {
      g.fillStyle = `rgba(255,220,180,${(k - 0.5) * 1.6})`; g.font = '900 56px "Noto Serif CJK JP", serif'; g.textAlign = 'center';
      xs.forEach(([x, w, h], i) => g.fillText('?', x + w / 2, LOW - h / 2 + Math.sin(t * 4 + i) * 6));
    }
    // dust line
    g.fillStyle = 'rgba(200,190,170,0.18)'; g.fillRect(60, LOW - 6, 300, 6);
    g.restore();
  }

  private drawSign(t: number): void {
    const { paper } = this, g = paper.context, a = this.sign.a * 0.12 + Math.sin(t * 0.9) * 0.01;
    const px = 868, py = 262, len = 70;
    g.save(); g.translate(px, py); g.rotate(a);
    g.strokeStyle = '#b8964a'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(-70, 0); g.lineTo(-90, len); g.moveTo(70, 0); g.lineTo(90, len); g.stroke();
    paper.sheet({ shadow: 10, rim: { color: '#ffe7b0', width: 3 } }, () => {
      paper.piece([{ x: -128, y: len }, { x: 128, y: len }, { x: 128, y: len + 82 }, { x: -128, y: len + 82 }], '#2b1a12', { seed: 600, tear: 1.2 });
      paper.inside(() => {
        const gg = paper.context;
        gg.strokeStyle = '#d4a94c'; gg.lineWidth = 3; gg.strokeRect(-118, len + 9, 236, 64);
        gg.fillStyle = '#f2d28a'; gg.textAlign = 'center'; gg.font = '900 44px "Noto Serif CJK JP", serif'; gg.fillText('SILENCIO', 0, len + 58);
      });
    });
    g.restore();
  }

  private drawCap(t: number): void {
    const d = this.by.dicc;
    let x: number, y: number, a: number;
    if (!this.cap.off) { const p = d.toWorld(d.w / 2 - 50, -d.s.h + 4); x = p.x; y = p.y; a = 0.35 + d.tilt.x; }
    else { if (this.cap.y > 1700) return; x = this.cap.x; y = this.cap.y; a = this.cap.a; }
    const { paper } = this, g = paper.context;
    g.save(); g.translate(x, y); g.rotate(a);
    const flop = Math.sin(t * 1.7) * 6;
    paper.sheet({ shadow: 8, rim: { color: '#ffc9c9', width: 3 } }, () => {
      paper.blob([{ x: -58, y: 6 }, { x: -40, y: -40 }, { x: 10 + flop, y: -82 }, { x: 70 + flop, y: -60 }, { x: 40, y: -30 }, { x: 58, y: 6 }], '#c8323e', { seed: 700 });
      paper.piece([{ x: -64, y: -8 }, { x: 64, y: -8 }, { x: 64, y: 14 }, { x: -64, y: 14 }], '#f3ece0', { seed: 701 });
      paper.inside(() => { const gg = paper.context; gg.fillStyle = 'rgba(255,255,255,0.25)'; for (let i = 0; i < 4; i++) gg.fillRect(-50 + i * 26, -60, 8, 50); });
    });
    paper.piece(circle(72 + flop, -60, 15), '#f3ece0', { seed: 702, shadow: 5 });
    g.restore();
  }

  private drawZ(t: number): void {
    const d = this.by.dicc, wake = L(6).at - 0.3;
    if (t > wake) return;
    const g = this.paper.context, base = d.toWorld(-40, -d.s.h - 10);
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.45 + i / 3) % 1;
      g.save(); g.globalAlpha = Math.sin(ph * Math.PI) * 0.95;
      g.fillStyle = '#f3e6c8'; g.font = `900 ${28 + ph * 34}px "Noto Serif CJK JP", serif`; g.textAlign = 'center';
      g.strokeStyle = '#1a0f12'; g.lineWidth = 6; g.lineJoin = 'round';
      const x = base.x - 30 - ph * 60 + Math.sin(ph * 9) * 14, y = base.y - ph * 150;
      g.strokeText('z', x, y); g.fillText('z', x, y);
      g.restore();
    }
  }

  private drawWords(t: number): void {
    // words the dictionary mumbles in his sleep float to Rosa
    if (t < L(5).at + 0.3 || t > end(5) + 1.2) return;
    const g = this.paper.context, words = ['adj.', 'sust.', 'v. tr.', 'm.', 'loc. adv.'];
    const from = this.by.dicc.toWorld(-60, -this.by.dicc.s.h + 150), to = this.by.rosa.toWorld(-10, -330);
    words.forEach((w, i) => {
      const u = clamp((t - L(5).at - 0.3 - i * 0.45) / 1.6);
      if (u <= 0 || u >= 1) return;
      const x = from.x + (to.x - from.x - 120 + i * 40) * u, y = from.y + (to.y - from.y - 60) * u - Math.sin(u * Math.PI) * 120;
      g.save(); g.translate(x, y); g.rotate(Math.sin(u * 6 + i) * 0.2); g.globalAlpha = Math.sin(u * Math.PI) * 1.3;
      g.font = 'italic 700 34px "Lora", serif'; const tw = g.measureText(w).width;
      g.fillStyle = '#f6ecd6'; roundRect(g, -tw / 2 - 14, -32, tw + 28, 46, 10); g.fill();
      g.strokeStyle = '#7a1f2e'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#7a1f2e'; g.textAlign = 'center'; g.fillText(w, 0, 0);
      g.restore();
    });
  }

  private drawFlyers(t: number): void {
    const { paper } = this, g = paper.context;
    for (const f of this.flyers) {
      g.save(); g.translate(f.x, f.y); g.rotate(f.a);
      paper.sheet({ shadow: 9, rim: { color: '#ffe2ee', width: 2.5 } }, () => {
        paper.piece([{ x: -f.w / 2, y: -f.h / 2 }, { x: f.w / 2, y: -f.h / 2 }, { x: f.w / 2, y: f.h / 2 }, { x: -f.w / 2, y: f.h / 2 }], f.c, { seed: f.seed, tear: 1 });
        paper.inside(() => { const gg = paper.context; gg.fillStyle = 'rgba(255,255,255,0.6)'; gg.fillRect(-f.w / 2 + 8, -3, f.w - 16, 3); heart(gg, f.w / 2 - 16, 0, 7, '#fff'); });
      });
      g.restore();
    }
    for (const s of this.scraps) {
      g.save(); g.translate(s.x, s.y); g.rotate(s.a); g.globalAlpha = clamp(s.life);
      g.fillStyle = s.c; g.fillRect(-9 * Math.cos(t * 9 + s.a), -6, 18 * Math.abs(Math.cos(t * 9 + s.a)) + 2, 12);
      g.restore();
    }
  }

  private drawMoon(t: number): void {
    const { paper } = this;
    paper.layer(0.16, () => {
      const g = paper.context, gr = g.createLinearGradient(0, 0, 900, 1500);
      gr.addColorStop(0, '#bcd6ff'); gr.addColorStop(1, 'rgba(120,160,255,0)');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(-200, 150); g.lineTo(260, 150); g.lineTo(1200, 1700); g.lineTo(520, 1700); g.closePath(); g.fill();
    }, 'screen');
    const g = paper.context;
    for (let i = 0; i < 40; i++) {
      const u = (hash(i * 3.1) + t * 0.01 * (0.5 + hash(i))) % 1, x0 = -100 + hash(i * 7.7) * 500;
      const x = x0 + u * 800 + noise1(t * 0.3 + i, i) * 30, y = 200 + u * 1300 + noise1(t * 0.25 + i * 2, i + 9) * 40;
      g.fillStyle = `rgba(220,235,255,${0.25 + 0.35 * hash(i * 5)})`; g.beginPath(); g.arc(x, y, 1.5 + hash(i * 9) * 2.5, 0, Math.PI * 2); g.fill();
    }
  }

  // ---------- screen space ----------
  private drawFlash(t: number): void {
    let a = 0;
    for (const s of this.shouts) a = Math.max(a, 0.22 * clamp(1 - (t - s) / 0.18));
    if (this.burstDone) a = Math.max(a, 0.5 * clamp(1 - (t - BURST) / 0.25));
    if (a > 0) wash(this.ctx, '#fff4e0', a, 'screen');
  }

  private drawCards(t: number): void {
    const { ctx, paper } = this;
    screenSpace(ctx);
    const card = (a: number, b: number, cx: number, cy: number, rot: number, draw: (g: CanvasRenderingContext2D) => void, pop = 0.32) => {
      if (t < a || t > b + 0.3) return;
      const uin = overshoot((t - a) / pop), uout = 1 - clamp((t - b) / 0.3);
      const s = uin * uout;
      if (s <= 0.01) return;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot + (1 - uin) * 0.3); ctx.scale(s, s);
      draw(ctx);
      ctx.restore();
    };
    const paperCard = (w: number, h: number, fill: string, seed: number, inner: (g: CanvasRenderingContext2D) => void) => {
      paper.sheet({ shadow: 18, rim: { color: '#ffffff', width: 2 } }, () => {
        paper.piece([{ x: -w / 2, y: -h / 2 }, { x: w / 2, y: -h / 2 }, { x: w / 2, y: h / 2 }, { x: -w / 2, y: h / 2 }], fill, { seed, tear: 1.6 });
        paper.inside(() => inner(paper.context));
      });
    };
    // hook: a printer's fist points at the sleeping dictionary
    if (t < L(1).at + 0.6) {
      const k = overshoot(t / 0.35) * (1 - clamp((t - L(1).at) / 0.5));
      const p = this.cam.toScreen(this.by.dicc.toWorld(-150, -this.by.dicc.s.h + 70));
      ctx.save(); ctx.translate(p.x - Math.sin(t * 9) * 10, p.y); ctx.scale(k, k); manicule(ctx); ctx.restore();
    }
    // stamp: library, 3 a.m.
    card(L(1).at + 0.6, end(1), 230, 1250, -0.18, g => stamp(g, 'BIBLIOTECA MUNICIPAL', '03:00 H', '#6a3fa0', true), 0.18);
    // "por la A, de amor"
    card(L(2).at + 0.5, end(2) + 0.2, 830, 430, 0.05, () => paperCard(380, 260, '#f6ecd6', 801, g => {
      g.fillStyle = '#7a1f2e'; g.font = '900 64px "Noto Serif CJK JP", serif'; g.textAlign = 'left'; g.fillText('A', -170, -50);
      g.fillStyle = '#ffe14d'; g.globalAlpha = 0.85; g.fillRect(-170, -20, 190, 46); g.globalAlpha = 1;
      g.fillStyle = '#1b1020'; g.font = '700 40px "Lora", serif'; g.fillText('amor', -165, 16);
      g.font = 'italic 400 28px "Lora", serif'; g.fillText('(m.)', 30, 16);
      g.fillStyle = 'rgba(40,20,30,0.35)'; for (let i = 0; i < 3; i++) g.fillRect(-165, 46 + i * 22, 300 - i * 60, 8);
      heart(g, 125, -62, 30, '#ff3d7a');
    }));
    // escape route: Romántica → Viajes
    card(L(3).at + 0.4, end(3) + 0.2, 830, 430, -0.04, () => paperCard(390, 270, '#efe0bd', 802, g => {
      g.strokeStyle = 'rgba(80,60,40,0.25)'; g.lineWidth = 1.5;
      for (let i = -5; i <= 5; i++) { g.beginPath(); g.moveTo(i * 38, -135); g.lineTo(i * 38, 135); g.stroke(); g.beginPath(); g.moveTo(-195, i * 28); g.lineTo(195, i * 28); g.stroke(); }
      g.fillStyle = '#c22a63'; g.font = '900 24px "Courier 10 Pitch", monospace'; g.textAlign = 'center'; g.fillText('ROMÁNTICA', -95, 100);
      g.fillStyle = '#1f3f73'; g.fillText('VIAJES', 110, -88);
      const u = clamp((t - L(3).at - 0.6) / 2.2);
      g.setLineDash([10, 8]); g.strokeStyle = '#7a1f2e'; g.lineWidth = 4; g.beginPath();
      const P = (v: number) => ({ x: -95 + 205 * v, y: 70 - 150 * v - Math.sin(v * Math.PI) * 70 });
      for (let i = 0; i <= 30 * u; i++) { const q = P(i / 30); i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); } g.stroke(); g.setLineDash([]);
      const q = P(u); heart(g, q.x, q.y, 18, '#ff3d7a');
      g.fillStyle = '#c22a63'; g.beginPath(); g.arc(-95, 70, 9, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#1f3f73'; g.lineWidth = 5; g.beginPath(); g.moveTo(98, -70); g.lineTo(122, -46); g.moveTo(122, -70); g.lineTo(98, -46); g.stroke();
    }));
    // Rosa's cover, as a polaroid
    card(L(4).at + 1.0, end(4) + 0.4, 280, 480, -0.07, () => paperCard(330, 420, '#fbf6ee', 803, g => {
      const cg = g.createLinearGradient(0, -190, 0, 120); cg.addColorStop(0, '#ff8fb5'); cg.addColorStop(1, '#ff4f8f');
      g.fillStyle = cg; g.fillRect(-145, -190, 290, 310);
      // sunset and a very dramatic gentleman
      g.fillStyle = '#ffd36b'; g.beginPath(); g.arc(70, -40, 60, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#e2a679'; g.beginPath(); g.ellipse(-10, 60, 92, 70, 0, Math.PI, 0); g.fill(); g.fillRect(-102, 60, 184, 60);
      g.beginPath(); g.ellipse(-10, -30, 40, 48, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#5a2e14'; g.beginPath(); g.moveTo(-52, -40); g.bezierCurveTo(-70, -110, 40, -120, 40, -50); g.bezierCurveTo(60, -10, 80, 10, 90, 40); g.bezierCurveTo(50, 0, 30, -60, -10, -70); g.bezierCurveTo(-30, -60, -45, -30, -52, -40); g.fill();
      g.strokeStyle = 'rgba(120,60,30,0.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(-10, 40); g.lineTo(-10, 110); g.moveTo(-50, 70); g.quadraticCurveTo(-30, 80, -12, 70); g.moveTo(32, 70); g.quadraticCurveTo(12, 80, -8, 70); g.stroke();
      g.fillStyle = '#1b1020'; g.beginPath(); g.arc(-24, -30, 4, 0, 7); g.arc(4, -30, 4, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.font = 'italic 700 38px "Lora", serif'; g.textAlign = 'center'; g.fillText('Rosa Pasión', 0, -140);
      g.fillStyle = '#1b1020'; g.font = '700 26px "Courier 10 Pitch", monospace'; g.fillText('portada (sin camiseta)', 0, 170);
    }));
    // definitions
    const def = (a: number, b: number, x: number, y: number, word: string, cat: string, txt: string[], seed: number) =>
      card(a, b, x, y, -0.04, () => paperCard(470, 92 + txt.length * 44, '#f6ecd6', seed, g => {
        const top = -(92 + txt.length * 44) / 2;
        g.fillStyle = '#7a1f2e'; g.fillRect(-235, top, 470, 10);
        g.textAlign = 'left'; g.fillStyle = '#1b1020'; g.font = '900 44px "Noto Serif CJK JP", serif'; g.fillText(word, -205, top + 66);
        const ww = g.measureText(word).width; g.font = 'italic 400 30px "Lora", serif'; g.fillStyle = '#7a1f2e'; g.fillText(cat, -195 + ww, top + 64);
        g.fillStyle = '#2b1d22'; g.font = '400 30px "Lora", serif'; txt.forEach((s, i) => g.fillText(s, -205, top + 112 + i * 40));
      }));
    def(L(6).at + 1.6, end(6) + 0.3, 300, 440, 'sujetalibros', ' m.', ['Objeto que impide que', 'los libros se caigan.'], 804);
    def(L(9).at + 0.2, BURST - 0.4, 560, 1250, 'ladrona', ' adj.', ['Dícese de la que esconde', 'doce novelas en el tomo P.'], 805);
    // stamps
    card(BURST + 0.15, L(11).at - 0.1, 560, 1240, -0.16, g => stamp(g, '¡PILLADA!', '12 NOVELAS', '#7a2fb0', false), 0.14);
    card(L(11).at + 0.1, timings.duration - 0.8, 540, 1260, 0.03, () => paperCard(700, 320, '#f3e9d2', 806, g => {
      g.fillStyle = '#c33'; g.fillRect(-350, -112, 700, 3); g.fillStyle = '#4a6fb5'; for (let i = 0; i < 5; i++) g.fillRect(-350, -60 + i * 40, 700, 2);
      g.fillStyle = '#1b1020'; g.textAlign = 'left'; g.font = '700 30px "Courier 10 Pitch", monospace';
      g.fillText('FICHA DE PRÉSTAMO', -320, -126);
      g.fillText('Lectora: Dª Enciclopedia (P)', -320, -72);
      g.fillText('Novelas prestadas ....... 12', -320, -32);
      g.fillText('Devueltas ................ 0', -320, 8);
      g.fillText('Pide: 4ª parte de', -320, 48); g.fillStyle = '#c22a63'; g.fillText('"Pasión en el faro"', -20, 48);
      g.save(); g.translate(230, 110); g.rotate(-0.2); stamp(g, 'URGENTE', '', '#c8323e', false, 0.55); g.restore();
    }));
  }

  private drawUI(t: number): void {
    const ctx = this.ctx, { paper } = this;
    screenSpace(ctx);
    const { width } = frameSize(ctx);
    // progress: a gold-tooled band with a ribbon tassel
    const p = clamp(t / timings.duration);
    ctx.fillStyle = '#2a1218'; ctx.fillRect(0, 0, width, 18);
    const gg = ctx.createLinearGradient(0, 0, 0, 18); gg.addColorStop(0, '#ffe29a'); gg.addColorStop(0.5, '#d9a93b'); gg.addColorStop(1, '#8e6418');
    ctx.fillStyle = gg; ctx.fillRect(0, 0, width * p, 18);
    ctx.fillStyle = '#c8323e'; ctx.beginPath(); ctx.moveTo(width * p - 10, 10); ctx.lineTo(width * p + 10, 10); ctx.lineTo(width * p + 10, 46); ctx.lineTo(width * p, 38); ctx.lineTo(width * p - 10, 46); ctx.closePath(); ctx.fill();
    // title: a bookcloth label tooled in gold
    const tin = overshoot(t / 0.5);
    ctx.save(); ctx.translate(540, 150); ctx.scale(tin, tin); ctx.rotate(-0.012);
    paper.sheet({ shadow: 16, rim: { color: '#9fe0c2', width: 3 } }, () => {
      paper.piece([{ x: -500, y: -78 }, { x: 500, y: -78 }, { x: 500, y: 78 }, { x: -500, y: 78 }], '#1d5a46', { seed: 901, tear: 1.5 });
      paper.inside(() => {
        const g = paper.context;
        g.strokeStyle = '#d9a93b'; g.lineWidth = 4; g.strokeRect(-486, -64, 972, 128); g.lineWidth = 1.5; g.strokeRect(-476, -54, 952, 108);
        g.fillStyle = '#d9a93b'; for (const sx of [-1, 1]) { g.beginPath(); g.arc(sx * 450, 0, 7, 0, 7); g.fill(); }
        g.textAlign = 'center'; g.fillStyle = '#f6ecd6'; g.font = 'italic 700 40px "Lora", serif'; g.fillText('El diccionario duerme en', 0, -14);
        const fg = g.createLinearGradient(0, 0, 0, 52); fg.addColorStop(0, '#fff0b8'); fg.addColorStop(0.5, '#e7b84a'); fg.addColorStop(1, '#a8771f');
        g.fillStyle = fg; g.font = '900 54px "Noto Serif CJK JP", serif'; g.fillText('NOVELA ROMÁNTICA', 0, 46);
      });
    });
    ctx.restore();
    this.drawSubs(t);
  }

  private drawSubs(t: number): void {
    const ctx = this.ctx;
    let line: Line | null = null;
    for (const l of LINES) if (t >= l.at - 0.05 && t <= l.at + l.dur + 0.25) line = l;
    if (!line) return;
    const shout = line.mode === 'shout', whisper = line.mode === 'whisper';
    const pin = overshoot((t - line.at + 0.05) / 0.22);
    // speaker tag: an index card tab
    ctx.save(); ctx.translate(70, 1522); ctx.rotate(-0.02); ctx.scale(pin, pin);
    const name = NAMES[line.who] ?? line.who.toUpperCase();
    ctx.font = '700 32px "Courier 10 Pitch", monospace'; const nw = ctx.measureText(name).width;
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(6, -34, nw + 40, 52);
    ctx.fillStyle = '#f3e9d2'; ctx.fillRect(0, -40, nw + 40, 52); ctx.fillStyle = '#c8323e'; ctx.fillRect(0, -40, nw + 40, 5);
    ctx.fillStyle = '#1b1020'; ctx.textAlign = 'left'; ctx.fillText(name, 20, -2);
    ctx.restore();
    // words, the active one in gold leaf
    const words = line.text.split(' ');
    let size = shout ? 82 : 76;
    const font = (s: number) => `${whisper ? 'italic ' : ''}900 ${s}px "Noto Serif CJK JP", Georgia, serif`;
    let rows: string[][] = [];
    for (;;) {
      ctx.font = font(size); rows = []; let cur: string[] = [];
      for (const w of words) { const test = [...cur, w].join(' '); if (ctx.measureText(test).width + (cur.length) * 10 > 940 && cur.length) { rows.push(cur); cur = [w]; } else cur.push(w); }
      if (cur.length) rows.push(cur);
      if (rows.length <= 3 || size < 58) break; size -= 6;
    }
    const total = words.reduce((s, w) => s + w.length + 1, 0);
    const u = clamp((t - line.at) / Math.max(0.3, line.dur - 0.15));
    let acc = 0, active = words.length - 1;
    for (let i = 0; i < words.length; i++) { acc += words[i].length + 1; if (acc / total >= u) { active = i; break; } }
    const lh = size * 1.18, y0 = 1690 - ((rows.length - 1) * lh) / 2;
    let wi = 0;
    ctx.save(); ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    rows.forEach((row, ri) => {
      ctx.font = font(size);
      const widths = row.map(w => ctx.measureText(w).width), space = ctx.measureText(' ').width * 1.5;
      let x = 540 - (widths.reduce((a, b) => a + b, 0) + space * (row.length - 1)) / 2;
      const y = y0 + ri * lh;
      row.forEach((w, k) => {
        const isA = wi === active, done = wi < active;
        const jit = shout ? Math.sin(t * 40 + wi) * 2.5 : 0;
        const sc = isA ? 1 + 0.05 * clamp(1 - ((t - line!.at) * 8) % 1) : 1;
        ctx.save(); ctx.translate(x + widths[k] / 2, y + jit); ctx.scale(sc * pin, sc * pin);
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#140a12'; ctx.lineWidth = size * 0.2; ctx.strokeText(w, 0, 0);
        if (isA) {
          const fg = ctx.createLinearGradient(0, -size / 2, 0, size / 2); fg.addColorStop(0, '#fff2bf'); fg.addColorStop(0.5, '#f0bf4c'); fg.addColorStop(1, '#b07f1e');
          ctx.fillStyle = shout ? '#ff5c93' : fg;
        } else ctx.fillStyle = done ? '#f6ecd6' : 'rgba(246,236,214,0.78)';
        ctx.fillText(w, 0, 0);
        ctx.restore();
        x += widths[k] + space; wi++;
      });
    });
    ctx.restore();
  }
}

// ---------- helpers ----------
function circle(x: number, y: number, r: number) { return Array.from({ length: 14 }, (_, i) => ({ x: x + Math.cos(i / 14 * Math.PI * 2) * r, y: y + Math.sin(i / 14 * Math.PI * 2) * r })); }

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

function stamp(g: CanvasRenderingContext2D, top: string, bottom: string, color: string, round: boolean, s = 1): void {
  g.save(); g.scale(s, s); g.globalAlpha *= 0.9;
  g.strokeStyle = color; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (round) {
    g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 135, 0, 7); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 112, 0, 7); g.stroke();
    g.font = '700 25px "Courier 10 Pitch", monospace';
    const chars = top.split(''); chars.forEach((c, i) => { const a = -Math.PI * 0.85 + (i / (chars.length - 1)) * Math.PI * 0.7; g.save(); g.rotate(a + Math.PI / 2); g.fillText(c, 0, -122 + 0); g.restore(); });
    g.font = '900 50px "Noto Serif CJK JP", serif'; g.fillText(bottom, 0, 8);
    g.font = '700 22px "Courier 10 Pitch", monospace'; g.fillText('7 DIC', 0, 58);
  } else {
    g.font = '900 96px "Noto Serif CJK JP", serif'; const w = g.measureText(top).width + 60;
    g.lineWidth = 10; g.strokeRect(-w / 2, -80, w, bottom ? 170 : 140); g.lineWidth = 3; g.strokeRect(-w / 2 + 12, -68, w - 24, bottom ? 146 : 116);
    g.fillText(top, 0, -10);
    if (bottom) { g.font = '700 34px "Courier 10 Pitch", monospace'; g.fillText(bottom, 0, 56); }
  }
  // worn ink: knock out specks
  g.restore();
}

function manicule(g: CanvasRenderingContext2D): void {
  // ☞ the printer's fist, cut from cream paper
  g.save();
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.translate(4, 6); drawFist(g); g.translate(-4, -6);
  g.fillStyle = '#f6ecd6'; g.strokeStyle = '#1b1020'; g.lineWidth = 4; drawFist(g); g.stroke();
  g.fillStyle = '#7a1f2e'; g.fillRect(-120, -26, 34, 58);
  g.restore();
}
function drawFist(g: CanvasRenderingContext2D): void {
  g.beginPath();
  g.moveTo(-90, -30); g.lineTo(-30, -36); g.quadraticCurveTo(-10, -42, 10, -30); g.lineTo(96, -24);
  g.quadraticCurveTo(112, -14, 96, -6); g.lineTo(14, -4);
  g.quadraticCurveTo(26, 6, 14, 14); g.quadraticCurveTo(26, 22, 12, 30); g.quadraticCurveTo(20, 40, 4, 42);
  g.lineTo(-30, 40); g.quadraticCurveTo(-60, 40, -90, 30); g.closePath(); g.fill();
}

/** Marbled endpaper ("papel de aguas"), made once: combed bands of colour with pale veins. */
function makeMarble(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!, img = g.createImageData(w, h), d = img.data;
  const pal = [[34, 40, 92], [96, 30, 52], [180, 132, 58], [30, 86, 92], [70, 46, 110], [150, 60, 70]];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x + 70 * Math.sin(y * 0.011 + 2.2 * Math.sin(x * 0.006)) + 18 * Math.sin(y * 0.07);
    const v = y + 60 * Math.sin(x * 0.009 + 1.7 * Math.sin(y * 0.008));
    const b = u * 0.018 + v * 0.006 + 2.4 * Math.sin(v * 0.017 + u * 0.004);
    const k = Math.floor(b), f = b - k, col = pal[((k % pal.length) + pal.length) % pal.length];
    const vein = f < 0.06 || f > 0.97 ? 1 : 0, comb = 0.85 + 0.15 * Math.sin(u * 0.5);
    const i = (y * w + x) * 4;
    d[i] = vein ? 214 : col[0] * comb; d[i + 1] = vein ? 196 : col[1] * comb; d[i + 2] = vein ? 160 : col[2] * comb; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}
