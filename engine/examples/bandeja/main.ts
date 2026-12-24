import {
  Camera, type Framing, Particles, Stage, type Stereo, type V, circlePoly, clamp, fillGradient, grade, grain, hash,
  noise1, ramp, screenSpace, smoothClosed, vignette, wash,
} from '../../src';
import timings from './timings.json';
import guion from '../../../estrellas/2026-12-24-guion.json';
import { Duro, type Dulce, Peladilla, Polvoron, REST, Yema } from './dulces';
import { type Line, banderole, frame, progress, subtitles } from './hud';
import { bandejaSound } from './sound';

const W = 1080, H = 1920;
const L = timings.lines as Line[];
const at = (i: number): number => L[i].at;
const end = (i: number): number => L[i].at + L[i].dur;

/** Story marks (scene seconds), all from the voice timings. */
export const MARK = {
  rise: at(6) - 0.1,
  quiet: at(6),
  unwrap: at(8) + 0.55,
  gasp: at(9),
  memory: at(10) + 0.25,
  memoryEnd: end(10) + 0.1,
  hand: at(11) - 0.05,
  grab: at(11) + 0.7,
  lifted: at(11) + 1.6,
  crac: at(12) + 0.05,
  tooth: at(12) + 0.25,
  drop: at(12) + 0.75,
  outro: at(13),
};

const PLATTER = { x: 540, y: 1215, rx: 492, ry: 112 };

export class BandejaScene extends Stage {
  private readonly cam = new Camera(540, { width: W, height: H, stiffness: 14, damping: 9, handheld: 3, ease: 5 });
  private readonly peli = new Peladilla(150, 1238);
  private readonly duro = new Duro(352, 1196);
  private readonly yema = new Yema(578, 1200);
  private readonly polvo = new Polvoron(868, 1240);
  private readonly cast: Dulce[];
  private readonly dust = new Particles({ seed: 7, gravity: 260, drag: 1.6 });
  private readonly crumbs = new Particles({ seed: 9, gravity: 1400, drag: 0.4, floor: () => PLATTER.y + 20 });
  private shot = '';
  private readonly cracks: HTMLCanvasElement;
  private shakeAmt = 0;
  private prevT = 0;
  private readonly byName: Record<string, Dulce>;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: timings.duration, width: W, height: H, fps: 30, preroll: 0.3 });
    this.paper.light = { x: 0.72, y: 0.6 };
    this.paper.shadowColor = 'rgba(8, 3, 0, 0.75)';
    this.cast = [this.duro, this.yema, this.peli, this.polvo];
    this.byName = { peli: this.peli, duro: this.duro, yema: this.yema, polvo: this.polvo };
    this.cracks = craquelure(W, H, 5);
    void document.fonts?.load('700 90px "Crimson Text"');
    void document.fonts?.load('italic 700 90px "Crimson Text"');
    void document.fonts?.load('700 56px Cardo');
    void document.fonts?.load('italic 24px Cardo');
  }

  protected start(): void { this.cam.cut(this.framing(0).f); }

  private speaking(t: number): number { return L.findIndex(l => t >= l.at && t < l.at + l.dur); }

  /** The shot list, keyed to the lines. */
  private framing(t: number): { id: string; f: Framing } {
    const close = (d: Dulce, zoom: number, dy = 0): Framing => { const h = d.head(); return { x: clamp(h.x, W / 2 / zoom, W - W / 2 / zoom), y: h.y + 90 / zoom + dy, zoom }; };
    const s = (a: number): number => t - a;
    if (t < 1.7) return { id: 'peli0', f: { ...close(this.peli, 2.05 + s(0) * 0.05), handheld: 7 } };
    if (t < at(1)) return { id: 'polvo0', f: close(this.polvo, 1.75 + s(1.7) * 0.08) };
    if (t < at(2)) return { id: 'wide1', f: { x: 540, y: 960, zoom: 1.0 + s(at(1)) * 0.015 } };
    if (t < at(3)) return { id: 'duro2', f: close(this.duro, 1.8 + s(at(2)) * 0.04) };
    if (t < at(4)) return { id: 'two3', f: { x: 470, y: 1010, zoom: 1.5 + s(at(3)) * 0.03 } };
    if (t < at(5)) return { id: 'peli4', f: close(this.peli, 1.85 + s(at(4)) * 0.04) };
    if (t < at(6)) return { id: 'duro5', f: { ...close(this.duro, 2.1), handheld: 9 } };
    if (t < at(7)) return { id: 'polvo6', f: close(this.polvo, 1.55 + s(at(6)) * 0.12, 30) };
    if (t < at(8)) return { id: 'polvo7', f: close(this.polvo, 2.6 + s(at(7)) * 0.1, -20) };
    if (t < at(9)) return { id: 'polvo8', f: { x: 760, y: 1020, zoom: 1.4 } };
    if (t < at(10)) return { id: 'trio9', f: { x: 390, y: 1020, zoom: 1.45, handheld: 8 } };
    if (t < MARK.hand) return { id: 'polvo10', f: { x: 760, y: 960, zoom: 1.32 } };
    if (t < MARK.outro) return { id: 'hand11', f: { x: 620, y: 940, zoom: 1.04 } };
    return { id: 'out13', f: { x: 540, y: 960, zoom: 1.0 } };
  }

  protected update(t: number, dt: number): void {
    for (const d of this.cast) Object.assign(d.intent, REST, { look: null });
    if (this.settling) { for (const d of this.cast) d.step(dt, 0); return; }
    const i = this.speaking(t), ln = i >= 0 ? L[i] : null;
    const who = ln ? this.byName[ln.who] : undefined;
    const others = this.cast.filter(d => d !== who);
    if (who) {
      who.intent.talk = Math.abs(Math.sin(t * 15.5)) * (0.55 + 0.45 * noise1(t * 6, 3));
      who.intent.shout = ln!.mode === 'shout';
      for (const o of others) o.intent.look = who.head();
      const rest = others.filter(o => o !== this.polvo);
      who.intent.look = rest.length ? rest[Math.floor(t / 1.2) % rest.length].head() : null;
    }
    const P = this.polvo, ph = P.head();
    // per-line acting
    switch (i) {
      case 0: Object.assign(this.peli.intent, { arms: 'point', aim: ph, look: ph }); P.intent.face = 'worried'; for (const o of others) o.intent.look = ph; break;
      case 2: Object.assign(this.duro.intent, { arms: 'hips', face: 'angry', look: ph }); break;
      case 3: Object.assign(this.yema.intent, { arms: 'cover', lean: -0.13, look: this.duro.head() }); this.duro.intent.lean = 0.08; this.peli.intent.lean = 0.12; break;
      case 4: Object.assign(this.peli.intent, { arms: t > at(4) + 2.1 ? 'up' : 'rest', face: t > at(4) + 2.1 ? 'worried' : 'normal' }); break;
      case 5: Object.assign(this.duro.intent, { arms: 'point', aim: ph, face: 'angry' }); break;
    }
    if (t >= MARK.rise && t < MARK.hand) {
      P.intent.face = 'smug'; P.intent.stretch = 0.06;
      for (const o of [this.peli, this.duro, this.yema]) { o.intent.look = ph; if (o.intent.face === 'normal') o.intent.face = 'worried'; }
    }
    if (i === 7) P.intent.stretch = 0.12;
    if (t >= MARK.gasp && t < MARK.memory) for (const o of [this.peli, this.duro, this.yema]) Object.assign(o.intent, { face: 'shock', arms: 'up', stretch: 0.1, look: ph });
    if (t >= MARK.memory && t < MARK.hand) for (const o of [this.peli, this.duro, this.yema]) o.intent.face = 'shock';
    if (t >= MARK.hand && t < MARK.outro) {
      for (const o of [this.peli, this.duro, this.yema]) Object.assign(o.intent, { face: t > MARK.crac ? 'shock' : 'worried', look: { x: 900, y: 300 } });
      if (t > MARK.drop + 0.4) for (const o of [this.peli, this.duro, this.yema]) o.intent.look = ph;
      P.intent.face = t < MARK.grab ? 'shock' : 'smug';
    }
    if (t >= MARK.outro) {
      for (const o of [this.peli, this.duro, this.yema]) Object.assign(o.intent, { face: 'happy', talk: Math.abs(Math.sin(t * 11 + o.seed)) * 0.6, arms: 'up' });
      P.intent.face = 'smug';
      if (Math.floor(t * 3) !== Math.floor(this.prevT * 3)) for (const o of [this.peli, this.duro, this.yema]) o.hop.kick(380 + hash(o.seed + Math.floor(t * 3)) * 200);
    }
    // reactions with a jump
    for (const k of [0, 5, 9]) if (this.prevT < at(k) && t >= at(k)) for (const o of this.cast) if (o !== this.byName[L[k].who] || k === 9) o.hop.kick(k === 9 ? 700 : 320);
    if (this.prevT < MARK.rise && t >= MARK.rise) P.hop.kick(500);
    // unwrap
    P.reveal = t >= MARK.unwrap ? 1 : 0;
    if (this.prevT < MARK.unwrap && t >= MARK.unwrap) { this.dust.emit({ x: P.x, y: P.y - 80 }, 70, { angle: -Math.PI / 2, spread: 2.6, speed: [120, 520], life: [0.6, 1.6], size: [3, 9] }); P.hop.kick(600); this.cue('unwrap'); }
    // the hand lifts and drops him
    P.lift = 0;
    if (t >= MARK.grab && t < MARK.drop) P.lift = 1300 * ramp(t, MARK.grab + 0.15, MARK.lifted) ** 1.6;
    if (t >= MARK.drop) { const u = t - MARK.drop, fall = Math.max(0, 1300 - 0.5 * 5200 * u * u); P.lift = fall; if (fall === 0 && this.polvoLanded === 0) { this.polvoLanded = t; P.squash.kick(-6); this.cue('thud'); } }
    if (this.prevT < MARK.crac && t >= MARK.crac) { this.cue('crac'); this.shakeAmt = 30; this.crumbs.emit({ x: 800, y: 80 }, 26, { angle: Math.PI / 2, spread: 1.2, speed: [200, 600], life: [1.2, 2.2], size: [4, 10] }); }
    this.shakeAmt *= Math.exp(-dt * 6);
    for (const k of L.keys()) if (this.prevT < at(k) && t >= at(k) && L[k].mode === 'shout') { this.shakeAmt = Math.max(this.shakeAmt, 12); this.cue('shout', { data: { k } }); }
    for (const d of this.cast) { d.shake = d.intent.shout ? 5 : 0; d.step(dt, t); }
    this.dust.update(dt);
    this.crumbs.update(dt);
    this.prevT = t;
  }

  private polvoLanded = 0;

  protected lateUpdate(t: number, dt: number): void {
    const s = this.framing(t);
    const f = { ...s.f, x: s.f.x + noise1(t * 30, 5) * this.shakeAmt, y: s.f.y + noise1(t * 30, 6) * this.shakeAmt };
    if (s.id !== this.shot) { this.cam.cut(f); this.shot = s.id; if (!this.settling) this.cue('cut'); }
    else this.cam.frame(f, dt, t);
    const lens = this.cam.zoom ** -0.55;
    for (const d of this.cast) d.lens = lens;
  }

  probe(): Record<string, unknown> {
    return { ...super.probe(), shot: this.shot, zoom: +this.cam.zoom.toFixed(2), line: this.speaking(this.time), polvo: { lift: Math.round(this.polvo.lift), reveal: this.polvo.reveal }, head: this.polvo.head() };
  }

  // ——— drawing ———

  protected draw(t: number): void {
    const { ctx, paper, cam } = this;
    fillGradient(ctx, [[0, '#0b0604'], [0.5, '#1a0f08'], [1, '#080403']]);
    // the niche: dark stone wall with a deeper window recess (Sánchez Cotán's cantarero)
    cam.layer(paper, 0.85, () => this.drawWall(t));
    cam.layer(paper, 1, () => {
      this.drawLedge();
      this.drawCandle(t);
      this.drawHanging(t);
      this.drawPlatter();
      this.drawRays(t);
      for (const d of [this.duro, this.yema]) d.draw(paper);
      this.drawWrapperPieces(t);
      this.drawHolly();
      this.drawTooth(t);
      this.peli.draw(paper);
      this.polvo.draw(paper);
      this.drawHand(t);
      this.drawDust();
    });
    this.tenebrism(t);
    if (t >= MARK.memory - 0.2 && t < MARK.memoryEnd + 0.3) this.drawMemory(t);
    this.drawCrac(t);
    vignette(ctx, [6, 2, 0], 0.7, 0.32);
    ctx.save(); screenSpace(ctx);
    ctx.globalAlpha = 0.09; ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(this.cracks, 0, 0, W, H);
    ctx.restore();
    grade(ctx, 'sepia(0.12) saturate(1.12) contrast(1.06)');
    grain(ctx, Math.floor(t * 30), 0.06);
    // flashes on the shouts and the crac
    for (const k of L.keys()) if (L[k].mode === 'shout') { const d = t - at(k); if (d >= 0 && d < 0.25) wash(ctx, '#ffd890', 0.28 * (1 - d / 0.25), 'screen'); }
    if (t >= MARK.crac && t < MARK.crac + 0.3) wash(ctx, '#ffffff', 0.7 * (1 - (t - MARK.crac) / 0.3), 'screen');
    banderole(ctx, guion.title, ramp(t, 0.15, 0.9), t);
    progress(ctx, t / timings.duration, t);
    subtitles(ctx, L, t, 1640);
    frame(ctx);
    if (t < 0.12) wash(ctx, '#000', 1 - t / 0.12);
    const out = timings.duration - t;
    if (out < 0.5) wash(ctx, '#000', 1 - out / 0.5);
  }

  private drawWall(t: number): void {
    const g = this.paper.context;
    // stone blocks, barely lit
    g.fillStyle = '#1f140c'; g.fillRect(-300, -200, W + 600, 1350);
    g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 4;
    for (let r = 0; r < 12; r++) {
      const y = -200 + r * 110;
      g.beginPath(); g.moveTo(-300, y); g.lineTo(W + 300, y); g.stroke();
      for (let c = 0; c < 9; c++) { const x = -300 + c * 200 + (r % 2) * 100; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 110); g.stroke(); }
    }
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${hash(i) > 0.5 ? '90,60,35' : '0,0,0'},0.18)`; g.fillRect(-300 + hash(i * 3.7) * (W + 600), -200 + hash(i * 5.1) * 1350, 6 + hash(i) * 20, 4 + hash(i * 2) * 10); }
    // window recess: deeper black, with a night sky and one star (Nochebuena)
    const rx = 610, ry = 300, rw = 380, rh = 520;
    g.fillStyle = '#05030a'; g.fillRect(rx, ry, rw, rh);
    const sky = g.createLinearGradient(0, ry, 0, ry + rh);
    sky.addColorStop(0, '#0a0e2a'); sky.addColorStop(1, '#1a1430');
    g.fillStyle = sky; g.fillRect(rx + 26, ry + 26, rw - 52, rh - 52);
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(255,250,220,${0.3 + hash(i * 9) * 0.5})`; g.fillRect(rx + 30 + hash(i * 4.4) * (rw - 60), ry + 30 + hash(i * 6.6) * (rh - 100), 2, 2); }
    const sx = rx + rw * 0.66, sy = ry + 120, tw = 1 + Math.sin(t * 3) * 0.15;
    const sg = g.createRadialGradient(sx, sy, 1, sx, sy, 60 * tw);
    sg.addColorStop(0, 'rgba(255, 244, 200, 0.9)'); sg.addColorStop(1, 'rgba(255, 220, 150, 0)');
    g.fillStyle = sg; g.fillRect(sx - 70, sy - 70, 140, 140);
    g.strokeStyle = 'rgba(255, 248, 220, 0.9)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(sx - 22 * tw, sy); g.lineTo(sx + 22 * tw, sy); g.moveTo(sx, sy - 30 * tw); g.lineTo(sx, sy + 30 * tw); g.stroke();
    // reveal of the recess: a stone sill shadow
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(rx, ry, 26, rh); g.fillRect(rx, ry, rw, 26);
  }

  private drawLedge(): void {
    const { paper } = this, g = paper.context;
    // the table: a dark walnut top seen slightly from above, and its front edge
    const top = g.createLinearGradient(0, 1050, 0, 1440);
    top.addColorStop(0, '#2a170b'); top.addColorStop(1, '#4a2a14');
    paper.piece([{ x: -200, y: 1060 }, { x: W + 200, y: 1060 }, { x: W + 200, y: 1440 }, { x: -200, y: 1440 }], top, { seed: 501, tear: 1, shadow: 0 });
    const edge = g.createLinearGradient(0, 1440, 0, 1700);
    edge.addColorStop(0, '#6a3e1e'); edge.addColorStop(0.08, '#3a200e'); edge.addColorStop(1, '#120904');
    paper.piece([{ x: -200, y: 1440 }, { x: W + 200, y: 1440 }, { x: W + 200, y: 2100 }, { x: -200, y: 2100 }], edge, { seed: 502, tear: 1, shadow: 0 });
    g.strokeStyle = 'rgba(255, 200, 140, 0.25)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(-200, 1442); g.lineTo(W + 200, 1442); g.stroke();
    // white linen cloth hanging over the edge, left (as in a bodegón)
    paper.sheet({ shadow: 14, rim: { color: 'rgba(255,240,210,0.8)', width: 5 }, shade: { color: 'rgba(60,40,20,0.35)', width: 22 } }, () => {
      paper.piece([{ x: -40, y: 1290 }, { x: 330, y: 1300 }, { x: 300, y: 1440 }, { x: 270, y: 1640 }, { x: 200, y: 1600 }, { x: 120, y: 1690 }, { x: 40, y: 1620 }, { x: -40, y: 1660 }], '#e9e1cf', { seed: 503, tear: 2 });
      paper.inside(() => {
        const c = paper.context; c.strokeStyle = 'rgba(120, 100, 70, 0.35)'; c.lineWidth = 4;
        for (const x of [70, 150, 230]) { c.beginPath(); c.moveTo(x, 1445); c.quadraticCurveTo(x + 10, 1550, x - 6, 1660); c.stroke(); }
      });
    });
  }

  private drawCandle(t: number): void {
    const { paper } = this, g = paper.context;
    const cx = 120, base = 1090, top = 820;
    // brass holder
    paper.sheet({ shadow: 12, rim: { color: 'rgba(255, 230, 160, 0.9)', width: 5 } }, () => {
      paper.blob([{ x: cx - 70, y: base }, { x: cx - 50, y: base - 24 }, { x: cx, y: base - 30 }, { x: cx + 50, y: base - 24 }, { x: cx + 70, y: base }, { x: cx, y: base + 12 }], '#a77a2a', { seed: 511 });
      const wax = g.createLinearGradient(cx - 30, 0, cx + 30, 0);
      wax.addColorStop(0, '#f7eedb'); wax.addColorStop(0.6, '#e8dcc0'); wax.addColorStop(1, '#bfae8a');
      paper.piece([{ x: cx - 30, y: base - 26 }, { x: cx - 30, y: top + 6 }, { x: cx - 10, y: top }, { x: cx + 30, y: top + 4 }, { x: cx + 30, y: base - 26 }], wax, { seed: 512, tear: 1.2 });
      paper.inside(() => { g.fillStyle = '#f2e8d2'; g.beginPath(); g.ellipse(cx + 18, top + 40, 7, 28, 0, 0, Math.PI * 2); g.fill(); });
    });
    // flame
    const fl = noise1(t * 7, 1), fx = cx + fl * 4, fy = top - 6;
    const h = 62 + noise1(t * 9, 2) * 8;
    g.fillStyle = '#2a1a10'; g.fillRect(cx - 1.5, top - 10, 3, 10);
    const fg = g.createLinearGradient(0, fy - h, 0, fy);
    fg.addColorStop(0, 'rgba(255, 220, 120, 0.0)'); fg.addColorStop(0.3, '#ffd36a'); fg.addColorStop(0.8, '#fff6d8'); fg.addColorStop(1, '#5a7aff');
    g.fillStyle = fg;
    g.beginPath(); g.moveTo(fx + fl * 8, fy - h); g.quadraticCurveTo(fx + 16, fy - h * 0.3, fx, fy); g.quadraticCurveTo(fx - 16, fy - h * 0.3, fx + fl * 8, fy - h); g.fill();
  }

  /** A pomegranate hanging on a string from the top of the niche (it sways when someone shouts). */
  private drawHanging(t: number): void {
    const { paper } = this, g = paper.context;
    const ax = 960, ay = -100, len = 820;
    let kick = 0;
    for (const k of L.keys()) if (L[k].mode === 'shout') { const d = t - at(k); if (d > 0) kick += Math.exp(-d * 1.2) * Math.sin(d * 3.1) * 0.09; }
    const a = Math.sin(t * 1.1) * 0.03 + kick;
    const px = ax + Math.sin(a) * len, py = ay + Math.cos(a) * len;
    g.strokeStyle = 'rgba(200, 170, 120, 0.6)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(px, py); g.stroke();
    paper.sheet({ shadow: 12, rim: { color: 'rgba(255, 190, 150, 0.8)', width: 6 }, shade: { color: 'rgba(40, 0, 0, 0.45)', width: 24 } }, () => {
      paper.blob([{ x: px, y: py }, { x: px + 52, y: py + 30 }, { x: px + 60, y: py + 95 }, { x: px, y: py + 140 }, { x: px - 60, y: py + 95 }, { x: px - 52, y: py + 30 }], '#9a1a22', { seed: 521 });
      paper.piece([{ x: px - 12, y: py + 4 }, { x: px - 18, y: py - 16 }, { x: px - 4, y: py - 8 }, { x: px + 4, y: py - 18 }, { x: px + 8, y: py - 6 }, { x: px + 18, y: py - 16 }, { x: px + 12, y: py + 4 }], '#6a1014', { seed: 522 });
      paper.inside(() => { g.fillStyle = 'rgba(255, 150, 120, 0.35)'; g.beginPath(); g.ellipse(px - 22, py + 50, 12, 26, 0.3, 0, Math.PI * 2); g.fill(); });
    });
  }

  private drawPlatter(): void {
    const { paper } = this, g = paper.context, P = PLATTER;
    paper.sheet({ shadow: 22, rim: { color: 'rgba(255, 245, 225, 0.95)', width: 6 } }, () => {
      const rimG = g.createLinearGradient(P.x - P.rx, 0, P.x + P.rx, 0);
      rimG.addColorStop(0, '#f5f2ea'); rimG.addColorStop(0.25, '#8d8a86'); rimG.addColorStop(0.5, '#e9e6df'); rimG.addColorStop(0.8, '#6c6a66'); rimG.addColorStop(1, '#c9c6bf');
      paper.piece(circlePoly({ x: P.x, y: P.y }, P.rx, 64, P.rx).map(p => ({ x: p.x, y: P.y + (p.y - P.y) * (P.ry / P.rx) })), rimG, { seed: 531, tear: 0.8 });
      paper.inside(() => {
        const well = g.createRadialGradient(P.x - 120, P.y - 30, 20, P.x, P.y, P.rx * 0.9);
        well.addColorStop(0, '#d9d6cf'); well.addColorStop(0.7, '#8c8984'); well.addColorStop(1, '#4e4c49');
        g.fillStyle = well; g.beginPath(); g.ellipse(P.x, P.y + 4, P.rx * 0.86, P.ry * 0.74, 0, 0, Math.PI * 2); g.fill();
        // engraved gadroons on the rim
        g.strokeStyle = 'rgba(40, 38, 36, 0.35)'; g.lineWidth = 2;
        for (let i = 0; i < 48; i++) {
          const a = (i / 48) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
          g.beginPath(); g.moveTo(P.x + c * P.rx * 0.88, P.y + s * P.ry * 0.88); g.lineTo(P.x + c * P.rx * 0.98, P.y + s * P.ry * 0.98); g.stroke();
        }
        // candle reflection
        g.fillStyle = 'rgba(255, 220, 150, 0.35)'; g.beginPath(); g.ellipse(P.x - 330, P.y - 40, 60, 10, -0.1, 0, Math.PI * 2); g.fill();
      });
    });
    // doily under the sweets
    g.fillStyle = 'rgba(245, 238, 225, 0.5)';
    g.beginPath(); g.ellipse(P.x, P.y + 6, P.rx * 0.74, P.ry * 0.55, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(90, 80, 70, 0.25)';
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; g.beginPath(); g.arc(P.x + Math.cos(a) * P.rx * 0.66, P.y + 6 + Math.sin(a) * P.ry * 0.48, 5, 0, Math.PI * 2); g.fill(); }
  }

  private drawHolly(): void {
    const { paper } = this;
    const at0 = { x: 470, y: 1290 };
    paper.sheet({ shadow: 8, rim: { color: 'rgba(220, 255, 200, 0.6)', width: 3 } }, () => {
      for (const [dx, dy, a] of [[-50, 0, -0.4], [40, 4, 0.5]] as const) {
        const c = { x: at0.x + dx, y: at0.y + dy };
        const pts: V[] = [];
        for (let i = 0; i < 12; i++) { const u = i / 11, r = i % 2 ? 22 : 30; pts.push({ x: c.x + Math.cos(a) * (u - 0.5) * 110 + (i % 2 ? 0 : Math.sin(a) * 6), y: c.y + Math.sin(a) * (u - 0.5) * 110 + (i < 6 ? -r : r) * 0.6 }); }
        paper.blob(smoothClosed([...pts.filter((_, i) => i < 6), ...pts.filter((_, i) => i >= 6).reverse()], 2), '#1f5a2a', { seed: 541 + dx });
      }
      for (const [dx, dy] of [[-8, -10], [10, -16], [4, 6]]) paper.piece(circlePoly({ x: at0.x + dx, y: at0.y + dy }, 12, 12), '#c8141e', { seed: 551 + dx });
    });
  }

  private drawRays(t: number): void {
    const l = L.find(k => k.mode === 'shout' && t >= k.at && t < k.at + k.dur + 0.2);
    if (!l) return;
    const d = this.byName[l.who];
    if (!d) return;
    const g = this.paper.context, h = d.head(), u = clamp((t - l.at) / 0.2) * clamp((l.at + l.dur + 0.2 - t) / 0.3);
    g.save();
    g.globalAlpha = 0.55 * u;
    g.translate(h.x, h.y);
    g.rotate(t * 0.4);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const gr = g.createLinearGradient(0, 0, Math.cos(a) * 700, Math.sin(a) * 700);
      gr.addColorStop(0, 'rgba(255, 214, 120, 0.9)'); gr.addColorStop(1, 'rgba(255, 180, 60, 0)');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - 0.07) * 700, Math.sin(a - 0.07) * 700); g.lineTo(Math.cos(a + 0.07) * 700, Math.sin(a + 0.07) * 700); g.fill();
    }
    g.restore();
  }

  /** The two halves of the tissue wrapper, flung off when he unwraps. */
  private drawWrapperPieces(t: number): void {
    if (t < MARK.unwrap) return;
    const u = t - MARK.unwrap;
    if (u > 2.5) return;
    const { paper } = this, P = this.polvo;
    for (const side of [-1, 1]) {
      const x = P.x + side * (60 + 520 * u * Math.exp(-u * 0.8)), y = P.y - 80 - 900 * u + 0.5 * 1500 * u * u;
      if (y > PLATTER.y + 400) continue;
      const g = paper.context;
      g.save(); g.translate(x, y); g.rotate(side * u * 5);
      paper.sheet({ shadow: 10, rim: { color: 'rgba(255,250,235,0.8)', width: 4 } }, () => {
        paper.piece([{ x: -70, y: -50 }, { x: 60, y: -40 }, { x: 80, y: 10 }, { x: 40, y: 50 }, { x: -60, y: 45 }, { x: -90, y: 0 }], '#ece4d0', { seed: 561 + side, tear: 5 });
      });
      g.restore();
    }
  }

  private drawTooth(t: number): void {
    if (t < MARK.tooth) return;
    const u = t - MARK.tooth, g = this.paper.context;
    // falls from above, bounces twice on the silver
    const floor = PLATTER.y + 30, x = 700 + u * 70 * Math.exp(-u);
    let y: number;
    const t1 = 0.42, v1 = 1500 * 0.5;
    if (u < t1) y = floor - 1300 * (1 - (u / t1) ** 2);
    else { const k = u - t1; const b1 = 0.36; if (k < b1) y = floor - v1 * (k / b1) * (1 - k / b1) * 0.6; else { const k2 = k - b1, b2 = 0.2; y = k2 < b2 ? floor - 90 * (k2 / b2) * (1 - k2 / b2) * 4 * 0.5 : floor; } }
    g.save(); g.translate(x, y); g.rotate(u < 1.2 ? u * 9 : 0.4);
    g.fillStyle = '#fffaf0';
    g.beginPath(); g.moveTo(-16, -18); g.quadraticCurveTo(0, -26, 16, -18); g.lineTo(13, 4); g.lineTo(7, 20); g.lineTo(2, 6); g.lineTo(-3, 6); g.lineTo(-8, 20); g.lineTo(-13, 4); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(90, 80, 60, 0.6)'; g.lineWidth = 2; g.stroke();
    g.restore();
  }

  /** The brother-in-law's hand in a Christmas jumper sleeve. */
  private drawHand(t: number): void {
    if (t < MARK.hand || t > MARK.outro) return;
    const P = this.polvo;
    let hx: number, hy: number, closed = 0;
    if (t < MARK.grab) { const u = ramp(t, MARK.hand, MARK.grab); const e = 1 - (1 - u) ** 3; hx = 1250 + (P.x + 10 - 1250) * e; hy = -300 + (P.y - 190 + 300) * e; }
    else if (t < MARK.drop) { closed = clamp((t - MARK.grab) / 0.15); hx = P.x + 10; hy = P.y - 190 - P.lift; }
    else { const u = ramp(t, MARK.drop, MARK.drop + 0.8); hx = P.x + 10 + u * 300; hy = P.y - 190 - 1300 - u * 400; closed = 1 - u; }
    if (hy < -800) return;
    const { paper } = this, g = paper.context;
    const angle = 0.5;
    g.save(); g.translate(hx, hy); g.rotate(angle);
    paper.sheet({ shadow: 26, rim: { color: 'rgba(255, 210, 170, 0.9)', width: 7 }, shade: { color: 'rgba(60, 20, 10, 0.4)', width: 30 } }, () => {
      // sleeve
      paper.piece([{ x: -80, y: -180 }, { x: 90, y: -200 }, { x: 110, y: -900 }, { x: -110, y: -900 }], '#b3172a', { seed: 571, tear: 3 });
      // palm and fingers
      paper.blob([{ x: -78, y: -170 }, { x: 78, y: -175 }, { x: 92, y: -40 }, { x: 40, y: 10 }, { x: -50, y: 10 }, { x: -92, y: -60 }], '#e8b48e', { seed: 572 });
      for (let k = 0; k < 4; k++) {
        const fx = -60 + k * 40, len = 120 - Math.abs(k - 1.5) * 14;
        const bend = closed * 0.9;
        const p0 = { x: fx, y: 0 }, p1 = { x: fx + Math.sin(bend) * len * 0.5, y: len * 0.5 * Math.cos(bend) }, p2 = { x: p1.x + Math.sin(bend * 2) * len * 0.5, y: p1.y + len * 0.5 * Math.cos(bend * 2) };
        paper.tube([p0, p1, p2], 19, 15, '#e5b089', { seed: 573 + k, tear: 1.2 });
      }
      paper.tube([{ x: -80, y: -110 }, { x: -130, y: -40 }, { x: -120, y: 30 }], 22, 17, '#e2ab85', { seed: 579, tear: 1.2 });
      paper.inside(() => {
        // knit zigzag on the sleeve cuff, hairy knuckles
        g.strokeStyle = '#f5efe2'; g.lineWidth = 9;
        for (const yy of [-260, -330]) { g.beginPath(); for (let i = 0; i <= 10; i++) g.lineTo(-110 + i * 22, yy + (i % 2 ? -14 : 14)); g.stroke(); }
        g.fillStyle = '#f5efe2';
        for (let i = 0; i < 4; i++) { const x = -60 + i * 50, y = -460; g.beginPath(); g.moveTo(x, y - 24); g.lineTo(x + 12, y); g.lineTo(x, y + 24); g.lineTo(x - 12, y); g.fill(); }
        g.strokeStyle = 'rgba(60, 30, 10, 0.55)'; g.lineWidth = 2;
        for (let i = 0; i < 14; i++) { const x = -70 + hash(i * 3.3) * 150, y = -40 + hash(i * 5.5) * 40; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6, y - 10); g.stroke(); }
      });
    });
    g.restore();
  }

  private drawDust(): void {
    const g = this.paper.context;
    this.dust.draw((p, u) => { g.fillStyle = `rgba(240, 235, 222, ${0.8 * (1 - u)})`; g.beginPath(); g.arc(p.x, p.y, p.size * (1 + u), 0, Math.PI * 2); g.fill(); });
    this.crumbs.draw((p, u) => { g.fillStyle = `rgba(220, 215, 205, ${1 - u * 0.5})`; g.fillRect(p.x, p.y, p.size, p.size * 0.7); });
  }

  /** Tenebrism: everything outside the candle's pool sinks into warm black. */
  private tenebrism(t: number): void {
    const { ctx, cam } = this;
    ctx.save(); screenSpace(ctx);
    const c = cam.toScreen({ x: 330, y: 1000 }, 1), r = 1250 * cam.zoom;
    const flick = 1 + noise1(t * 6, 4) * 0.03;
    const g = ctx.createRadialGradient(c.x, c.y, r * 0.25 * flick, c.x, c.y, r * flick);
    g.addColorStop(0, 'rgba(10, 4, 0, 0)'); g.addColorStop(0.55, 'rgba(10, 4, 0, 0.25)'); g.addColorStop(1, 'rgba(6, 2, 0, 0.8)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // warm candle glow
    const cs = cam.toScreen({ x: 120, y: 760 }, 1), gr = ctx.createRadialGradient(cs.x, cs.y, 4, cs.x, cs.y, 520 * cam.zoom);
    gr.addColorStop(0, 'rgba(255, 190, 100, 0.35)'); gr.addColorStop(1, 'rgba(255, 140, 40, 0)');
    ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    // the spotlight on the polvorón when he speaks up
    const spot = ramp(t, MARK.quiet, MARK.quiet + 0.6) * (1 - ramp(t, MARK.hand, MARK.hand + 0.4));
    if (spot > 0) {
      ctx.globalCompositeOperation = 'source-over';
      const p = cam.toScreen(this.polvo.head(), 1), sg = ctx.createRadialGradient(p.x, p.y, 160 * cam.zoom, p.x, p.y, 520 * cam.zoom);
      sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(1, `rgba(4, 1, 0, ${0.55 * spot})`);
      ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  /** The memory in an oval gilded medallion: the stone in the tin-foil river of grandma's nativity scene. */
  private drawMemory(t: number): void {
    const { ctx } = this;
    const u = clamp((t - (MARK.memory - 0.2)) / 0.35) * clamp((MARK.memoryEnd + 0.3 - t) / 0.3);
    if (u <= 0) return;
    ctx.save(); screenSpace(ctx);
    const cx = 540, cy = 760, rx = 330 * (0.6 + 0.4 * u), ry = 280 * (0.6 + 0.4 * u);
    ctx.globalAlpha = u;
    ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 40;
    const gold = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
    gold.addColorStop(0, '#fff0b0'); gold.addColorStop(0.4, '#c99a3a'); gold.addColorStop(0.7, '#ffe6a0'); gold.addColorStop(1, '#7a5212');
    ctx.fillStyle = gold; ctx.beginPath(); ctx.ellipse(cx, cy, rx + 26, ry + 26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.clip();
    const sky = ctx.createLinearGradient(0, cy - ry, 0, cy + ry);
    sky.addColorStop(0, '#16224a'); sky.addColorStop(1, '#3a3a6a');
    ctx.fillStyle = sky; ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
    // cork mountains
    ctx.fillStyle = '#5a3a22';
    ctx.beginPath(); ctx.moveTo(cx - rx, cy + 40); for (let i = 0; i <= 12; i++) ctx.lineTo(cx - rx + (i / 12) * rx * 2, cy - 20 - hash(i * 3) * 120); ctx.lineTo(cx + rx, cy + ry); ctx.lineTo(cx - rx, cy + ry); ctx.fill();
    // moss
    ctx.fillStyle = '#3e6a2a'; ctx.fillRect(cx - rx, cy + 70, rx * 2, ry);
    // tin-foil river
    ctx.fillStyle = '#c9ccd4';
    ctx.beginPath(); ctx.moveTo(cx - rx, cy + 150); ctx.quadraticCurveTo(cx - 60, cy + 70, cx + rx, cy + 120); ctx.lineTo(cx + rx, cy + 200); ctx.quadraticCurveTo(cx - 60, cy + 150, cx - rx, cy + 230); ctx.fill();
    for (let i = 0; i < 18; i++) { const sx = cx - rx + hash(i * 7) * rx * 2, sy = cy + 120 + hash(i * 11) * 70; ctx.fillStyle = `rgba(255,255,255,${0.4 + 0.6 * Math.abs(Math.sin(t * 5 + i))})`; ctx.fillRect(sx, sy, 6, 2); }
    // sheep
    for (const [sx, sy] of [[cx - 200, cy + 60], [cx + 170, cy + 50], [cx + 230, cy + 75]]) {
      ctx.fillStyle = '#f4f0e6';
      for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(sx + (k - 2) * 9, sy - 8 + (k % 2) * 6, 12, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#222'; ctx.beginPath(); ctx.ellipse(sx + 26, sy - 6, 8, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(sx - 10, sy + 6, 3, 12); ctx.fillRect(sx + 10, sy + 6, 3, 12);
    }
    // him, as a stone in the river, then promoted (gold star)
    const st = { x: cx - 10, y: cy + 168 };
    ctx.fillStyle = '#a8a49a'; ctx.beginPath(); ctx.ellipse(st.x, st.y, 64, 34, 0, Math.PI, 0); ctx.lineTo(st.x + 64, st.y + 6); ctx.lineTo(st.x - 64, st.y + 6); ctx.fill();
    ctx.fillStyle = '#2a1408';
    const blinkS = Math.abs(Math.sin(t * 2.2)) > 0.98 ? 0.2 : 1;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(st.x + s * 18, st.y - 14, 6, 7 * blinkS, 0, 0, Math.PI * 2); ctx.fill(); }
    const promo = clamp((t - (MARK.memory + 2.4)) / 0.3);
    if (promo > 0) {
      ctx.fillStyle = '#ffd34a';
      ctx.save(); ctx.translate(st.x, st.y - 70 - (1 - promo) * 60); ctx.rotate((1 - promo) * 2);
      ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? 14 : 32; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#8a1a1e'; ctx.font = '700 40px Cardo, serif'; ctx.textAlign = 'center';
      ctx.globalAlpha = u * promo; ctx.fillText('¡ASCENDIDO!', cx, cy - ry + 90);
    }
    ctx.restore();
    ctx.globalAlpha = u;
    ctx.fillStyle = '#5a0f12'; ctx.font = 'italic 700 30px Cardo, serif'; ctx.textAlign = 'center';
    ctx.fillText('Belén de la abuela, 2019', cx, cy + ry + 70);
    ctx.restore();
  }

  private drawCrac(t: number): void {
    const u = t - MARK.crac;
    if (u < 0 || u > 1.4) return;
    const { ctx } = this;
    ctx.save(); screenSpace(ctx);
    const s = 1 + 0.6 * Math.exp(-u * 8);
    ctx.translate(540, 560); ctx.scale(s, s); ctx.rotate(-0.08);
    ctx.globalAlpha = clamp((1.4 - u) / 0.3);
    ctx.font = '700 230px Cardo, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 22; ctx.strokeStyle = '#1a0a02'; ctx.lineJoin = 'round';
    ctx.strokeText('¡CRAC!', 0, 0);
    const gg = ctx.createLinearGradient(0, -100, 0, 100);
    gg.addColorStop(0, '#fff6d0'); gg.addColorStop(0.5, '#e8b440'); gg.addColorStop(1, '#a8681a');
    ctx.fillStyle = gg; ctx.fillText('¡CRAC!', 0, 0);
    // a crack across the letters
    ctx.strokeStyle = '#1a0a02'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(-300, -40); ctx.lineTo(-120, 10); ctx.lineTo(-40, -30); ctx.lineTo(60, 30); ctx.lineTo(160, -10); ctx.lineTo(320, 40); ctx.stroke();
    ctx.restore();
  }

  soundtrack(sampleRate: number): Stereo | null {
    return bandejaSound(this, sampleRate, L, MARK);
  }

  /** For the sound module. */
  get cues() { return this.sound.cues; }
  vt(t: number): number { return this.videoTime(t); }
}

/** Fine network of cracks in old varnish, generated once. */
function craquelure(w: number, h: number, seed: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#5a4630'; g.lineWidth = 1.2;
  const cell = 46;
  const pt = (i: number, j: number): V => ({ x: i * cell + (hash(i * 131 + j * 17 + seed) - 0.5) * cell * 0.8, y: j * cell + (hash(i * 71 + j * 113 + seed) - 0.5) * cell * 0.8 });
  for (let i = 0; i <= w / cell + 1; i++) for (let j = 0; j <= h / cell + 1; j++) {
    const p = pt(i, j);
    for (const [di, dj] of [[1, 0], [0, 1]]) {
      if (hash(i * 7 + j * 13 + di * 3 + seed) < 0.12) continue;
      const q = pt(i + di, j + dj);
      g.beginPath(); g.moveTo(p.x, p.y);
      g.lineTo((p.x + q.x) / 2 + (hash(i + j * 3 + di) - 0.5) * 8, (p.y + q.y) / 2 + (hash(i * 5 + j + dj) - 0.5) * 8);
      g.lineTo(q.x, q.y); g.stroke();
    }
  }
  return c;
}

