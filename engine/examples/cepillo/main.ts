import {
  Camera, type Framing, Leap, Particles, Spring, Stage, type V, blink, circlePoly, clamp, envelope, fillGradient, frameSize,
  grain, hash, keys, noise1, pixelScale, ramp, screenSpace, vignette, wash,
} from '../../src';
import { type BrushLook, type Face, drawBrush, drawDuck, drawTube, place } from './cast';
import { cepilloSound } from './sound';
import { DURATION, LINES, T, at } from './story';

const W = 1080, H = 1920;
const TOP = 1250; // the counter top

const MENTA: BrushLook = { body: '#ff6f91', light: '#ff9ab2', dark: '#d94a6f', grip: '#e2557a', bristle: '#ffffff', tip: '#ff9ab2', side: 1, ruin: 0 };
const BRUNO: BrushLook = { body: '#2f62d0', light: '#5d8af0', dark: '#1f469f', grip: '#2550b0', bristle: '#f4f8ff', tip: '#7fb2ff', side: -1, ruin: 1 };

const NAMES: Record<string, [string, string]> = {
  menta: ['MENTA', '#ff6f91'], pasta: ['DOÑA PASTA', '#2fae86'], patito: ['PATITO', '#f2b51e'], bruno: ['BRUNO', '#3d72e0'], narrador: ['', '#ffffff'],
};

const restFace = (): Face => ({ talk: 0, blink: 1, lid: 0, surprise: 0, look: { x: 0, y: 0 }, angry: 0 });

interface Shot { from: number; f: (since: number) => Framing }

export class CepilloScene extends Stage {
  private readonly cam = new Camera(W / 2, { width: W, height: H, stiffness: 6, damping: 5, handheld: 3, ease: 3 });
  private readonly shots: Shot[];
  private shot = -1;
  private shotStart = 0;
  private readonly lean = { menta: new Spring({ x: 0, y: 0 }, 90, 9), bruno: new Spring({ x: 0, y: 0 }, 90, 9), pasta: new Spring({ x: 0, y: 0 }, 60, 8), patito: new Spring({ x: 0, y: 0 }, 120, 9) };
  private readonly squash = { menta: new Spring({ x: 0, y: 0 }, 260, 12), bruno: new Spring({ x: 0, y: 0 }, 260, 12), pasta: new Spring({ x: 0, y: 0 }, 200, 10), patito: new Spring({ x: 0, y: 0 }, 300, 10) };
  private leap: Leap | null = null;
  private bruno: V = { x: 1200, y: 2100 };
  private brunoMode: 'away' | 'air' | 'cup' | 'held' | 'gone' = 'away';
  private brunoAngle = 0;
  private hand: V = { x: 520, y: -500 };
  private readonly drops = new Particles({ seed: 7, gravity: 1600, drag: 0.4, floor: () => TOP + 4 });
  private readonly paste = new Particles({ seed: 9, gravity: 1500, drag: 0.3, floor: () => TOP + 2 });
  private readonly foam = new Particles({ seed: 11, gravity: -60, drag: 1.5 });
  private readonly saidLines = new Set<number>();
  landedAt = Infinity;
  private dripClock = 0;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: DURATION, width: W, height: H, preroll: 0.4 });
    this.paper.light = { x: 0.55, y: 0.75 }; // morning light from the frosted window, upper left
    const s = (i: number) => at(i) - 0.05;
    this.shots = [
      { from: 0, f: u => ({ x: 420, y: 990 - u * 10, zoom: 2.05 + u * 0.08, handheld: 9, roll: 0.03 }) },
      { from: s(1), f: u => ({ x: 540, y: 1010, zoom: 1.0 + u * 0.025, handheld: 3 }) },
      { from: s(2), f: u => ({ x: 690, y: 1030, zoom: 1.85 + u * 0.03, handheld: 4 }) },
      { from: s(3), f: u => ({ x: 250, y: 1120, zoom: 2.15 + u * 0.04, handheld: 5 }) },
      { from: s(4), f: u => ({ x: 440, y: 990, zoom: 2.3 + u * 0.05, handheld: 12, roll: -0.05 }) },
      { from: s(5), f: u => ({ x: 575, y: 1010, zoom: 1.42 + u * 0.03, handheld: 4 }) },
      { from: s(6), f: () => ({ x: 600, y: 1080, zoom: 1.0, handheld: 3 }) },
      { from: s(7), f: u => ({ x: 470, y: 980, zoom: 2.05 + u * 0.04, handheld: 4 }) },
      { from: s(8), f: () => ({ x: 410, y: 980, zoom: 2.6, handheld: 13, roll: 0.05 }) },
      { from: s(9), f: u => ({ x: 450, y: 960, zoom: 1.65 + u * 0.03, handheld: 4 }) },
      { from: s(10), f: u => ({ x: 540, y: 960, zoom: 1.0 + u * 0.02, handheld: 3 }) },
      { from: s(11) - 0.4, f: () => ({ x: 460, y: 900, zoom: 1.32, handheld: 12 }) },
      { from: s(12) - 0.25, f: u => ({ x: 540, y: 620, zoom: 1.55 + u * 0.04, handheld: 5 }) },
      { from: s(13) - 0.35, f: u => ({ x: 540, y: 1010, zoom: 1.08 - u * 0.01, handheld: 3 }) },
    ];
  }

  protected start(): void {
    this.shot = 0; this.shotStart = 0;
    this.cam.cut(this.shots[0].f(0));
  }

  /** Index of the line being said at t, or −1. */
  private speaking(t: number): number {
    for (let i = 0; i < LINES.length; i++) if (t >= LINES[i].at && t <= LINES[i].at + LINES[i].dur) return i;
    return -1;
  }

  private talk(who: string, t: number): number {
    const i = this.speaking(t);
    if (i < 0 || LINES[i].who !== who) return 0;
    const u = t - LINES[i].at;
    return clamp(0.25 + 0.75 * Math.abs(Math.sin(u * 15 + noise1(u * 3, i) * 2)) * (0.6 + 0.4 * noise1(u * 6, i + 9)));
  }

  protected update(t: number, dt: number): void {
    if (this.settling) return;
    // line starts kick the speaker
    for (let i = 0; i < LINES.length; i++) {
      if (t >= LINES[i].at && !this.saidLines.has(i)) {
        this.saidLines.add(i);
        const l = LINES[i], k = l.mode === 'shout' ? 1 : 0.4;
        const who = l.who as keyof typeof this.squash;
        if (this.squash[who]) { this.squash[who].vel.x -= 5 * k; this.lean[who].vel.x += (i % 2 ? 1 : -1) * 1.2 * k; }
      }
    }
    // Bruno comes back
    if (this.brunoMode === 'away' && t >= T.leap) {
      this.brunoMode = 'air';
      this.bruno = { x: 1150, y: 1960 };
      this.leap = new Leap({ ...this.bruno }, { x: 488, y: TOP - 14 }, TOP - 560, 5600);
      this.leapT = 0;
    }
    if (this.brunoMode === 'air' && this.leap) {
      this.leapT += dt;
      this.bruno = this.leap.at(this.leapT);
      this.brunoAngle = -0.9 * (1 - this.leap.progress(this.leapT)) + Math.sin(this.leapT * 9) * 0.3 * (1 - this.leap.progress(this.leapT));
      if (this.leapT >= this.leap.duration) {
        this.bruno = { ...this.leap.to }; this.leap = null; this.brunoMode = 'cup'; this.brunoAngle = 0;
        this.squash.bruno.vel.x += 9; this.lean.bruno.vel.x -= 2; this.squash.menta.vel.x += 4; this.lean.menta.vel.x += 1.5;
        this.landedAt = t;
        this.drops.emit({ x: 478, y: TOP - 260 }, 14, { angle: -Math.PI / 2, spread: 1.6, speed: [200, 520], life: [0.6, 1.1], size: [4, 9] });
      }
    }
    // bleach drips while he sits there
    if (this.brunoMode === 'cup') {
      this.dripClock += dt;
      if (this.dripClock > 0.55) { this.dripClock = 0; this.drops.emit(place(this.bruno, this.brunoAngle)({ x: -30, y: -320 }), 1, { angle: Math.PI / 2, spread: 0.2, speed: [20, 60], life: [0.9, 1.2], size: [4, 6] }); }
    }
    // the hand
    const handY = keys(t, [[T.hand, -520], [T.grab, 840], [T.lift, 840], [T.lift + 0.75, -700]]);
    const handX = keys(t, [[T.hand, 640], [T.grab, 505], [T.lift + 0.75, 560]]);
    this.hand = { x: handX, y: handY };
    if (this.brunoMode === 'cup' && t >= T.grab) { this.brunoMode = 'held'; this.squash.menta.vel.x -= 6; }
    if (this.brunoMode === 'held') {
      this.brunoAngle = 0.1 * Math.sin((t - T.grab) * 12) * ramp(t, T.grab, T.lift);
      this.bruno = { x: this.hand.x - 26, y: this.hand.y + 172 };
      if (this.hand.y < -620) this.brunoMode = 'gone';
    }
    // the tube faints and the cap pops
    if (t >= T.faint && !this.fainted) {
      this.fainted = true;
      this.paste.emit({ x: 750, y: TOP - 30 }, 22, { angle: 0.1, spread: 0.35, speed: [500, 900], life: [1.4, 2.2], size: [8, 14] });
      this.capPop = new Leap({ x: 705, y: TOP - 30 }, { x: 880, y: TOP - 30 }, TOP - 260, 2600);
    }
    // foam in the mirror while he brushes
    if (t > T.brush && t < T.brush + 2.4 && Math.floor(t * 30) !== Math.floor((t - dt) * 30)) {
      const mx = 540 + Math.sin(t * 22) * 40;
      this.foam.emit({ x: mx, y: 700 }, 2, { angle: -Math.PI / 2, spread: 2.4, speed: [30, 120], life: [0.8, 1.6], size: [8, 20] });
    }
    // springs
    for (const k of Object.keys(this.squash) as (keyof typeof this.squash)[]) {
      this.squash[k].step({ x: 0, y: 0 }, dt);
      this.lean[k].step({ x: this.leanTarget(k, t), y: 0 }, dt);
    }
    this.drops.update(dt);
    this.paste.update(dt);
    this.foam.update(dt);
    if (this.capPop) this.capT += dt;
    // the shot list
    let s = 0;
    for (let i = 0; i < this.shots.length; i++) if (t >= this.shots[i].from) s = i;
    if (s !== this.shot) { this.shot = s; this.shotStart = t; this.cutNow = true; this.cue('cut', { gain: 0.5 }); }
    if (t >= T.leap && !this.firedLeap) { this.firedLeap = true; }
  }

  private leapT = 0;
  private fainted = false;
  private capPop: Leap | null = null;
  private capT = 0;
  private cutNow = false;
  private firedLeap = false;

  private leanTarget(k: string, t: number): number {
    if (k === 'menta') {
      if (t > T.grab - 0.4 && t < T.lift + 1.2) return 0.32;               // reaching after Bruno
      if (this.brunoMode === 'cup') return -0.1;                           // leaning to him
      return -0.04 + 0.05 * Math.sin(t * 1.3);
    }
    if (k === 'bruno') return this.brunoMode === 'cup' ? 0.13 + 0.02 * Math.sin(t * 2) : 0;
    if (k === 'pasta') {
      if (t >= T.faint) return 1.42;
      const i = this.speaking(t);
      return i >= 0 && LINES[i].who === 'pasta' ? -0.1 : -0.02 + 0.03 * Math.sin(t * 1.1);
    }
    return 0.04 * Math.sin(t * 2.2);
  }

  protected lateUpdate(t: number, dt: number): void {
    if (this.settling) return;
    const f = this.shots[Math.max(0, this.shot)].f(t - this.shotStart);
    if (this.cutNow) { this.cam.cut(f); this.cam.update(f.x, 0, t, f.y); this.cutNow = false; }
    else this.cam.frame(f, dt, t);
  }

  probe() {
    return { ...super.probe(), shot: this.shot, bruno: this.brunoMode, bx: Math.round(this.bruno.x), by: Math.round(this.bruno.y), hand: Math.round(this.hand.y), landed: this.landedAt };
  }

  // ───────────────────────── drawing ─────────────────────────

  private faceFor(who: string, t: number): Face {
    const f = restFace();
    f.talk = this.talk(who, t);
    const seedBlinks = [1.3, 3.9, 6.1, 8.8, 11.4, 13.7, 16.2, 18.9, 21.3, 24.4, 27.2, 31.1, 34.0].map(b => b + (who.length % 3) * 0.37);
    f.blink = blink(t, seedBlinks, 0.08);
    const i = this.speaking(t);
    const line = i >= 0 ? LINES[i] : null;
    const shouting = !!line && line.who === who && line.mode === 'shout';
    f.surprise = shouting ? 0.8 : 0;
    // look at whoever talks
    const pos: Record<string, number> = { patito: 200, menta: 410, bruno: 478, pasta: 720 };
    if (line && line.who !== who && pos[line.who] !== undefined) f.look = { x: Math.sign(pos[line.who] - pos[who]), y: 0.1 };
    if (who === 'menta') {
      f.angry = t > at(4) && t < at(6) ? 0.6 : 0;
      if (t > T.hand - 0.2) { f.surprise = 1; f.look = { x: 0.4, y: -1 }; }
      if (t > T.brush) { f.surprise = 1; f.look = { x: 0.5, y: -1 }; f.talk = Math.max(f.talk, 0.7); }
      if (this.brunoMode === 'cup' && t > at(8) && t < at(9)) f.surprise = 1;
    }
    if (who === 'bruno') {
      f.lid = 0.65; f.look = { x: -0.6, y: 0.25 };
      if (this.brunoMode === 'held') { f.surprise = 1; f.lid = 0; }
    }
    if (who === 'pasta') {
      f.lid = 0.25;
      if (line?.mode === 'whisper' && line.who === 'pasta') f.look = { x: -1, y: 0 };
      if (t > T.brush) f.surprise = 1;
      if (t > T.faint + 0.3) { f.blink = 0.05; f.surprise = 0; }
    }
    if (who === 'patito' && t > T.brush) f.surprise = 1;
    return f;
  }

  protected draw(t: number): void {
    const { ctx, paper, cam } = this;
    const lights = clamp(ramp(t, T.click, T.click + 0.05) * (t < T.click + 0.5 ? (Math.sin(t * 90) > 0.2 ? 1 : 0.2) : 1));
    fillGradient(ctx, [[0, '#cfe9df'], [1, '#a8d6c6']]);
    const lens = Math.pow(cam.zoom, -0.55);

    // wall, mirror and morning light (slight parallax)
    cam.layer(paper, 0.94, v => {
      this.drawWall(v, t);
      this.drawMirror(t, lights);
    });

    // counter, cast, props
    cam.layer(paper, 1, () => {
      this.drawCounter(lens);
      const ruin = 1;
      drawDuck(paper, { x: 200, y: TOP }, this.lean.patito.pos.x, this.squash.patito.pos.x * 0.06 + (t > at(3) && t < at(3) + 0.3 ? 0.08 : 0), this.faceFor('patito', t), lens);
      this.drawCup(true, lens);
      drawBrush(paper, { x: 410, y: TOP - 14 }, this.lean.menta.pos.x, this.squash.menta.pos.x * 0.05, MENTA, this.faceFor('menta', t), lens, 101);
      if (this.brunoMode === 'cup' || this.brunoMode === 'air' || this.brunoMode === 'held') {
        drawBrush(paper, this.bruno, this.brunoAngle + this.lean.bruno.pos.x, this.squash.bruno.pos.x * 0.05, { ...BRUNO, ruin }, this.faceFor('bruno', t), lens, 202);
        if (this.brunoMode === 'cup') this.drawStink(t);
      }
      this.drawCup(false, lens);
      // empty slot for Bruno: a dotted outline while he's away
      if (this.brunoMode === 'away') {
        ctx.save(); ctx.setLineDash([10, 10]); ctx.strokeStyle = 'rgba(47,98,208,0.7)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.roundRect(452, TOP - 470, 56, 360, 22); ctx.stroke(); ctx.restore();
        ctx.save(); ctx.font = '800 26px Montserrat, sans-serif'; ctx.fillStyle = 'rgba(47,98,208,0.85)'; ctx.textAlign = 'center';
        ctx.fillText('¿?', 480, TOP - 500); ctx.restore();
      }
      const tubeA = this.lean.pasta.pos.x;
      drawTube(paper, { x: 720, y: TOP }, tubeA, this.squash.pasta.pos.x * 0.05, this.faceFor('pasta', t), lens, !this.fainted);
      // the cap flying off
      if (this.capPop) {
        const p = this.capPop.at(Math.min(this.capT, this.capPop.duration));
        const a = this.capT * 14;
        paper.piece([{ x: -30, y: -26 }, { x: 30, y: -26 }, { x: 28, y: 26 }, { x: -28, y: 26 }].map(place(p, Math.min(a, 7.85))), '#d7263d', { seed: 777, tear: 0.5, shadow: 5 });
      }
      this.drawParticles();
      if (this.brunoMode === 'held' || (t > T.hand && t < T.lift + 0.8)) this.drawHand(lens);
    });

    // shower of light from the window
    ctx.save(); screenSpace(ctx);
    const g = ctx.createLinearGradient(0, 0, W * 0.8, H * 0.7);
    g.addColorStop(0, `rgba(255,236,190,${0.28 * (1 - lights * 0.6)})`); g.addColorStop(1, 'rgba(255,236,190,0)');
    ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
    if (lights > 0) wash(ctx, '#e8f6ff', 0.08 * lights, 'screen');
    if (t > T.click && t < T.click + 0.5) wash(ctx, '#ffffff', 0.25 * (Math.sin(t * 90) > 0.2 ? 1 : 0), 'screen');
    // red flash on the shouts
    const i = this.speaking(t);
    if (i >= 0 && LINES[i].mode === 'shout') wash(ctx, '#ff3060', 0.1 * envelope(t - LINES[i].at, 0, 0.05, 0.15, 0.45), 'screen');

    vignette(ctx, [20, 40, 40], 0.42, 0.5);
    grain(ctx, Math.floor(t * 30), 0.06);
    this.drawUi(t);
    if (t < 0.25) wash(ctx, '#000', 1 - t / 0.25);
    if (t > DURATION - 0.6) wash(ctx, '#000', (t - (DURATION - 0.6)) / 0.6);
  }

  private drawWall(v: { from: number; to: number; top: number; bottom: number }, t: number): void {
    const { paper } = this, ctx = paper.context;
    const S = 135, x0 = Math.floor(v.from / S) * S, y0 = Math.max(-400, Math.floor(v.top / S) * S);
    ctx.fillStyle = '#eef6f2';
    ctx.fillRect(v.from, v.top, v.to - v.from, TOP + 60 - v.top);
    for (let x = x0; x < v.to; x += S) {
      for (let y = y0; y < TOP; y += S) {
        const n = hash(x * 0.37 + y * 1.91);
        const g = ctx.createLinearGradient(x, y, x + S, y + S);
        g.addColorStop(0, n > 0.85 ? '#d7efe5' : '#c4e7da');
        g.addColorStop(1, n > 0.85 ? '#b3dccb' : '#a6d4c2');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.roundRect(x + 4, y + 4, S - 8, S - 8, 10); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath(); ctx.roundRect(x + 12, y + 10, S * 0.35, 10, 5); ctx.fill();
      }
    }
    // a border of darker tiles at counter height
    for (let x = x0; x < v.to; x += S / 2) {
      ctx.fillStyle = (x / (S / 2)) % 2 ? '#2fae86' : '#258f6e';
      ctx.fillRect(x + 3, TOP - 72, S / 2 - 6, 30);
    }
    // the steam drifting up
    paper.layer(0.35, () => {
      for (let k = 0; k < 6; k++) {
        const y = TOP - 200 - ((t * 40 + k * 190) % 1100);
        const x = 860 + Math.sin(t * 0.7 + k) * 60 + k * 18;
        const g = ctx.createRadialGradient(x, y, 0, x, y, 160);
        g.addColorStop(0, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fillRect(x - 160, y - 160, 320, 320);
      }
    });
  }

  private drawMirror(t: number, lights: number): void {
    const { paper } = this, ctx = paper.context;
    const X0 = 150, X1 = 930, Y0 = 200, Y1 = 1080;
    paper.piece([{ x: X0 - 22, y: Y0 - 22 }, { x: X1 + 22, y: Y0 - 22 }, { x: X1 + 22, y: Y1 + 22 }, { x: X0 - 22, y: Y1 + 22 }], '#b9c3c8', { seed: 900, tear: 0.3, shadow: 10, rim: { color: '#ffffff', width: 4 } });
    ctx.save();
    ctx.beginPath(); ctx.roundRect(X0, Y0, X1 - X0, Y1 - Y0, 14); ctx.clip();
    const g = ctx.createLinearGradient(X0, Y0, X1, Y1);
    g.addColorStop(0, '#dcebee'); g.addColorStop(1, '#9fbcc4');
    ctx.fillStyle = g; ctx.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
    // the reflected room: door and a striped towel
    ctx.fillStyle = '#c7b39a'; ctx.fillRect(X0 + 60, Y0 + 120, 260, Y1 - Y0);
    ctx.fillStyle = '#b39d82'; ctx.fillRect(X0 + 80, Y0 + 140, 220, 300);
    ctx.fillStyle = '#d6c2a8'; ctx.beginPath(); ctx.arc(X0 + 290, Y0 + 520, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9d6d9'; ctx.fillRect(X1 - 330, Y0 + 260, 230, 12);
    for (let k = 0; k < 6; k++) { ctx.fillStyle = k % 2 ? '#f0a37a' : '#fbe7d4'; ctx.fillRect(X1 - 310 + k * 33, Y0 + 272, 33, 260); }
    // the cuñado
    const rise = ramp(t, T.click + 0.2, T.click + 1.0);
    if (rise > 0) this.drawCunado(t, rise);
    // glass tint, sheen and fog
    ctx.fillStyle = 'rgba(170,205,215,0.22)'; ctx.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
    ctx.globalCompositeOperation = 'screen';
    for (const [x, w] of [[X0 + 120, 70], [X0 + 260, 26], [X1 - 220, 50]] as const) {
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath(); ctx.moveTo(x, Y0); ctx.lineTo(x + w, Y0); ctx.lineTo(x + w - 380, Y1); ctx.lineTo(x - 380, Y1); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    const fog = 0.6 * (1 - lights * 0.8);
    for (let k = 0; k < 9; k++) {
      const fx = X0 + hash(k * 3.1) * (X1 - X0), fy = Y1 - 40 - hash(k * 7.3) * 380;
      const r = 140 + hash(k * 5.7) * 160;
      const gg = ctx.createRadialGradient(fx, fy, 0, fx, fy, r);
      gg.addColorStop(0, `rgba(250,252,252,${fog})`); gg.addColorStop(1, 'rgba(250,252,252,0)');
      ctx.fillStyle = gg; ctx.fillRect(fx - r, fy - r, r * 2, r * 2);
    }
    // a heart drawn with a finger in the fog
    ctx.strokeStyle = `rgba(150,180,190,${0.55 * (1 - lights)})`; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); const hx = 720, hy = 930;
    ctx.moveTo(hx, hy + 40); ctx.bezierCurveTo(hx - 70, hy - 10, hx - 40, hy - 60, hx, hy - 25); ctx.bezierCurveTo(hx + 40, hy - 60, hx + 70, hy - 10, hx, hy + 40); ctx.stroke();
    ctx.font = '800 34px Montserrat, sans-serif'; ctx.fillStyle = `rgba(150,180,190,${0.55 * (1 - lights)})`; ctx.textAlign = 'center';
    ctx.fillText('M + B', hx, hy + 95);
    ctx.restore();
  }

  /** The brother-in-law, seen in the mirror: sleepy, bedhead, stubble. Yawns, then brushes with Bruno. */
  private drawCunado(t: number, rise: number): void {
    const { paper } = this, ctx = paper.context;
    const c = { x: 540, y: 700 + (1 - rise) * 600 };
    const yawn = envelope(t, T.yawn, T.yawn + 0.4, T.yawn + 1.2, T.yawn + 1.6);
    const brushing = t > T.brush ? 1 : 0;
    const scrub = Math.sin((t - T.brush) * 22) * 55 * brushing;
    // body (pyjama)
    paper.piece([{ x: c.x - 330, y: c.y + 230 }, { x: c.x + 330, y: c.y + 230 }, { x: c.x + 420, y: c.y + 700 }, { x: c.x - 420, y: c.y + 700 }], '#4d6fb3', { seed: 950, tear: 0.6, shadow: 0 });
    for (let k = -4; k <= 4; k++) ctx.fillStyle = 'rgba(255,255,255,0.4)', ctx.fillRect(c.x + k * 80 - 12, c.y + 235, 24, 470);
    paper.piece([{ x: c.x - 60, y: c.y + 160 }, { x: c.x + 60, y: c.y + 160 }, { x: c.x + 80, y: c.y + 260 }, { x: c.x - 80, y: c.y + 260 }], '#e3a882', { seed: 951, tear: 0.4, shadow: 0 });
    // head
    paper.piece(circlePoly(c, 215, 40, 190), '#eab58f', { seed: 952, tear: 0.7, shadow: 0 });
    ctx.fillStyle = 'rgba(200,120,100,0.25)';
    ctx.beginPath(); ctx.ellipse(c.x - 120, c.y + 40, 45, 30, 0, 0, Math.PI * 2); ctx.ellipse(c.x + 120, c.y + 40, 45, 30, 0, 0, Math.PI * 2); ctx.fill();
    // stubble
    ctx.fillStyle = 'rgba(70,50,50,0.35)';
    for (let k = 0; k < 160; k++) {
      const a = Math.PI * (0.12 + hash(k * 1.7) * 0.76), r = 120 + hash(k * 2.3) * 90;
      ctx.fillRect(c.x + Math.cos(a) * r * 0.95, c.y + Math.sin(a) * r * 0.9, 4, 4);
    }
    // bedhead
    for (let k = 0; k < 11; k++) {
      const a = -Math.PI * (0.08 + k * 0.084);
      const base = { x: c.x + Math.cos(a) * 175, y: c.y + Math.sin(a) * 165 };
      const tip = { x: c.x + Math.cos(a + 0.25 * Math.sin(k * 3)) * (290 + hash(k) * 70), y: c.y + Math.sin(a + 0.2) * (280 + hash(k + 4) * 60) };
      paper.ribbon([base, { x: (base.x + tip.x) / 2 + 15, y: (base.y + tip.y) / 2 }, tip], u => 70 * (1 - u), '#4a3326', { seed: 960 + k, tear: 0.8, shadow: 0 });
    }
    paper.piece(circlePoly({ x: c.x, y: c.y - 175 }, 165, 30, 80), '#4a3326', { seed: 959, tear: 0.8, shadow: 0 });
    // ears
    for (const sd of [-1, 1]) paper.piece(circlePoly({ x: c.x + sd * 210, y: c.y + 10 }, 42, 16, 55), '#e3a882', { seed: 970 + sd, tear: 0.5, shadow: 0 });
    // eyes: sleepy, half shut
    for (const sd of [-1, 1]) {
      const e = { x: c.x + sd * 78, y: c.y - 20 };
      ctx.fillStyle = 'rgba(120,70,90,0.35)'; ctx.beginPath(); ctx.ellipse(e.x, e.y + 30, 48, 20, 0, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(e.x, e.y, 40, 30 * (yawn > 0.3 ? 0.08 : 0.32), 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2a1a14'; ctx.beginPath(); ctx.arc(e.x, e.y + 4, 11 * (yawn > 0.3 ? 0.3 : 1), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(e.x - 44, e.y - 6); ctx.quadraticCurveTo(e.x, e.y - 14, e.x + 44, e.y - 6); ctx.stroke();
      ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(e.x - 44, e.y - 58); ctx.lineTo(e.x + 40, e.y - 50 + sd * 4); ctx.stroke();
    }
    // nose
    paper.piece([{ x: c.x - 10, y: c.y - 10 }, { x: c.x + 30, y: c.y + 55 }, { x: c.x - 25, y: c.y + 62 }], '#d9946c', { seed: 975, tear: 0.4, shadow: 0 });
    // mouth
    const mo = { x: c.x, y: c.y + 112 };
    ctx.fillStyle = '#5a1a22';
    ctx.beginPath(); ctx.ellipse(mo.x, mo.y, 62 + brushing * 10, 10 + yawn * 70 + brushing * 26, 0, 0, Math.PI * 2); ctx.fill();
    if (yawn > 0.2) { ctx.fillStyle = '#ff8a8a'; ctx.beginPath(); ctx.ellipse(mo.x, mo.y + 40 * yawn, 34, 20 * yawn, 0, 0, Math.PI * 2); ctx.fill(); }
    if (brushing) {
      // foam on the lips
      ctx.fillStyle = '#ffffff';
      for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; ctx.beginPath(); ctx.arc(mo.x + Math.cos(a) * 70 + scrub * 0.15, mo.y + Math.sin(a) * 34, 14 + hash(k) * 10, 0, Math.PI * 2); ctx.fill(); }
      // Bruno in the mouth, held by a fist on the right
      const bx = mo.x + 60 + scrub;
      ctx.save();
      ctx.fillStyle = '#2f62d0';
      ctx.beginPath(); ctx.roundRect(bx, mo.y - 16, 300, 34, 16); ctx.fill();
      ctx.fillStyle = '#fffdf8';
      for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(bx + 150 + sd * 18, mo.y - 2, 11, 12, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#120a08';
      for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(bx + 150 + sd * 18 - 4, mo.y + 2, 5, 0, Math.PI * 2); ctx.fill(); }
      paper.piece(circlePoly({ x: bx + 250, y: mo.y + 10 }, 62, 18, 70), '#e3a882', { seed: 980, tear: 0.5, shadow: 0 });
      ctx.fillStyle = 'rgba(160,90,70,0.6)';
      for (let k = 0; k < 3; k++) ctx.fillRect(bx + 205, mo.y - 25 + k * 26, 85, 5);
      ctx.restore();
    }
  }

  private drawCounter(lens: number): void {
    const { paper } = this, ctx = paper.context;
    // cabinet front
    paper.piece([{ x: -400, y: TOP + 40 }, { x: 1480, y: TOP + 40 }, { x: 1480, y: 2600 }, { x: -400, y: 2600 }], '#d9b38c', { seed: 300, tear: 0.3, shadow: 0 });
    for (const x0 of [-20, 545]) {
      paper.piece([{ x: x0 + 20, y: TOP + 90 }, { x: x0 + 535, y: TOP + 90 }, { x: x0 + 535, y: 2400 }, { x: x0 + 20, y: 2400 }], '#e4c29e', { seed: 301 + x0, tear: 0.3, shadow: 4, rim: { color: '#fff1dc', width: 3 * lens } });
      ctx.fillStyle = 'rgba(150,100,60,0.18)';
      for (let k = 0; k < 7; k++) ctx.fillRect(x0 + 40, TOP + 150 + k * 90 + (k % 3) * 9, 470, 3);
    }
    paper.piece(circlePoly({ x: 520, y: TOP + 200 }, 16, 12), '#c9cfd2', { seed: 310, tear: 0.2, shadow: 4 });
    paper.piece(circlePoly({ x: 580, y: TOP + 200 }, 16, 12), '#c9cfd2', { seed: 311, tear: 0.2, shadow: 4 });
    // counter top: white porcelain with a rounded front edge
    paper.piece([{ x: -400, y: TOP - 8 }, { x: 1480, y: TOP - 8 }, { x: 1480, y: TOP + 56 }, { x: -400, y: TOP + 56 }], '#f7f7f3', { seed: 320, tear: 0.3, shadow: 12, rim: { color: '#ffffff', width: 4 * lens }, shade: { color: 'rgba(60,80,90,0.25)', width: 14 * lens } });
    // sink basin rim and tap at the right
    paper.blob([{ x: 860, y: TOP - 4 }, { x: 1200, y: TOP - 4 }, { x: 1180, y: TOP + 24 }, { x: 880, y: TOP + 24 }], '#dfe5e6', { seed: 330, tear: 0.3 });
    paper.sheet({ shadow: 8, rim: { color: '#ffffff', width: 3 * lens }, shade: { color: 'rgba(40,60,70,0.35)', width: 10 * lens } }, () => {
      paper.blob([{ x: 1000, y: TOP }, { x: 1050, y: TOP }, { x: 1046, y: TOP - 190 }, { x: 1010, y: TOP - 230 }, { x: 930, y: TOP - 230 }, { x: 920, y: TOP - 200 }, { x: 1004, y: TOP - 190 }], '#c3ccd0', { seed: 340, tear: 0.3 });
    });
  }

  private drawCup(back: boolean, lens: number): void {
    const { paper } = this, ctx = paper.context;
    const c = 445, top = TOP - 125, poly = [{ x: c - 85, y: top }, { x: c + 85, y: top }, { x: c + 72, y: TOP }, { x: c - 72, y: TOP }];
    if (back) {
      paper.layer(0.5, () => paper.piece(poly, '#bfe0e8', { seed: 400, tear: 0.2, shadow: 6 }));
      ctx.fillStyle = 'rgba(120,170,180,0.35)';
      ctx.beginPath(); ctx.ellipse(c, TOP - 20, 70, 14, 0, 0, Math.PI * 2); ctx.fill();
      return;
    }
    paper.layer(0.38, () => {
      ctx.fillStyle = '#e8f6fa';
      ctx.beginPath(); ctx.moveTo(poly[0].x, poly[0].y); for (const p of poly) ctx.lineTo(p.x, p.y); ctx.fill();
    });
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 6 * lens;
    ctx.beginPath(); ctx.ellipse(c, top, 85, 14, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 12 * lens; ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.moveTo(c - 62, top + 30); ctx.lineTo(c - 54, TOP - 30); ctx.stroke();
    ctx.strokeStyle = 'rgba(80,130,140,0.6)'; ctx.lineWidth = 3 * lens;
    ctx.beginPath(); ctx.moveTo(poly[0].x, poly[0].y); for (const p of poly) ctx.lineTo(p.x, p.y); ctx.closePath(); ctx.stroke();
    // marker names on the glass
    ctx.font = '800 24px Montserrat, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = '#e0406a'; ctx.fillText('MENTA', c - 26, TOP - 70);
    ctx.fillStyle = '#2f62d0'; ctx.fillText('♥ BRUNO', c + 8, TOP - 34);
    ctx.restore();
  }

  private drawStink(t: number): void {
    const ctx = this.paper.context;
    ctx.save();
    ctx.strokeStyle = 'rgba(140,170,40,0.75)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const x = this.bruno.x - 50 + k * 40, y0 = this.bruno.y - 470;
      const ph = (t * 0.8 + k * 0.33) % 1;
      ctx.globalAlpha = Math.sin(ph * Math.PI);
      ctx.beginPath();
      for (let j = 0; j <= 12; j++) { const y = y0 - j * 9 - ph * 60; const xx = x + Math.sin(j * 0.9 + t * 4 + k) * 10; if (j) ctx.lineTo(xx, y); else ctx.moveTo(xx, y); }
      ctx.stroke();
    }
    // a fly
    const f = { x: this.bruno.x + Math.sin(t * 3.1) * 70, y: this.bruno.y - 520 + Math.cos(t * 4.3) * 40 };
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#1c1c1c'; ctx.beginPath(); ctx.arc(f.x, f.y, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(220,240,255,0.7)';
    const w = Math.sin(t * 80) * 4;
    ctx.beginPath(); ctx.ellipse(f.x - 6, f.y - 8, 8, 4 + w, -0.6, 0, Math.PI * 2); ctx.ellipse(f.x + 6, f.y - 8, 8, 4 - w, 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  private drawHand(lens: number): void {
    const { paper } = this, h = this.hand;
    // sleeve (pyjama stripes)
    paper.sheet({ shadow: 12, rim: { color: '#ffffff', width: 3 * lens }, shade: { color: 'rgba(20,30,60,0.3)', width: 14 * lens } }, () => {
      paper.blob([{ x: h.x - 95, y: h.y - 900 }, { x: h.x + 105, y: h.y - 900 }, { x: h.x + 95, y: h.y + 10 }, { x: h.x - 85, y: h.y + 10 }], '#4d6fb3', { seed: 990, tear: 0.6 });
      paper.inside(() => { for (let k = -2; k <= 2; k++) paper.blob([{ x: h.x + k * 40 - 9, y: h.y - 900 }, { x: h.x + k * 40 + 9, y: h.y - 900 }, { x: h.x + k * 40 + 9, y: h.y + 10 }, { x: h.x + k * 40 - 9, y: h.y + 10 }], '#e9eef8', { seed: 991 + k, tear: 0.3 }); });
    });
    paper.sheet({ shadow: 10, rim: { color: '#fff3e6', width: 3 * lens }, shade: { color: 'rgba(120,50,30,0.3)', width: 14 * lens } }, () => {
      paper.blob([{ x: h.x - 75, y: h.y }, { x: h.x + 80, y: h.y }, { x: h.x + 95, y: h.y + 120 }, { x: h.x + 60, y: h.y + 210 }, { x: h.x - 70, y: h.y + 205 }, { x: h.x - 92, y: h.y + 110 }], '#e3a882', { seed: 995, tear: 0.6 });
      paper.inside(() => {
        for (let k = 0; k < 3; k++) paper.line([{ x: h.x - 60, y: h.y + 120 + k * 32 }, { x: h.x + 70, y: h.y + 115 + k * 32 }], 'rgba(150,80,60,0.55)', 4 * lens);
        paper.blob([{ x: h.x - 92, y: h.y + 60 }, { x: h.x - 50, y: h.y + 80 }, { x: h.x - 40, y: h.y + 150 }, { x: h.x - 90, y: h.y + 130 }], '#d9946c', { seed: 996, tear: 0.4 });
      });
    });
  }

  private drawParticles(): void {
    const ctx = this.paper.context;
    this.drops.draw((p, u) => { ctx.fillStyle = `rgba(196,220,90,${0.9 * (1 - u * 0.6)})`; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size * 0.6, p.landed ? p.size * 0.3 : p.size, 0, 0, Math.PI * 2); ctx.fill(); });
    this.paste.draw((p, u) => {
      ctx.fillStyle = (p.seed > 0.5 ? '#ffffff' : '#3cc79a');
      ctx.globalAlpha = 1 - u * 0.3;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size * 1.3, p.landed ? p.size * 0.55 : p.size, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    });
    if (this.time > T.brush) {
      this.foam.draw((p, u) => { ctx.fillStyle = `rgba(255,255,255,${0.85 * (1 - u)})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.6 + u), 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = `rgba(160,200,220,${0.6 * (1 - u)})`; ctx.lineWidth = 2; ctx.stroke(); });
    }
  }

  // ───────────────────────── UI: progress, title, subtitles ─────────────────────────

  private drawUi(t: number): void {
    const ctx = this.ctx;
    ctx.save();
    screenSpace(ctx);
    const { width } = frameSize(ctx), ps = pixelScale(ctx);
    // progress bar
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, width, 16);
    const pg = ctx.createLinearGradient(0, 0, width, 0); pg.addColorStop(0, '#ff6f91'); pg.addColorStop(1, '#ffe14d');
    ctx.fillStyle = pg; ctx.fillRect(0, 0, width * clamp(t / DURATION), 16);
    // title ribbon
    const drop = keys(t, [[0, -260], [0.35, 0]]);
    ctx.save();
    ctx.translate(W / 2, 150 + drop); ctx.rotate(-0.025);
    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 18 * ps; ctx.shadowOffsetY = 8 * ps;
    ctx.fillStyle = '#ff3d6e';
    ctx.beginPath(); ctx.moveTo(-500, -88); ctx.lineTo(500, -88); ctx.lineTo(470, 0); ctx.lineTo(500, 88); ctx.lineTo(-500, 88); ctx.lineTo(-470, 0); ctx.closePath(); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.font = '800 50px Montserrat, sans-serif';
    ctx.fillText('¡EL CEPILLO DE ÉL HA ESTADO', 0, -14);
    ctx.fillStyle = '#ffe14d'; ctx.font = '800 62px Montserrat, sans-serif';
    ctx.fillText('EN OTRA BOCA!', 0, 54);
    ctx.restore();
    ctx.restore();

    // subtitles
    let idx = -1;
    for (let i = 0; i < LINES.length; i++) {
      const end = i + 1 < LINES.length ? Math.min(LINES[i + 1].at, LINES[i].at + LINES[i].dur + 0.5) : DURATION;
      if (t >= LINES[i].at - 0.02 && t < end) idx = i;
    }
    if (idx < 0) return;
    const l = LINES[idx], last = idx === LINES.length - 1;
    const shout = l.mode === 'shout';
    const text = shout ? l.text.toUpperCase() : l.text;
    const words = text.split(' ');
    const weights = words.map(w => w.length + 2), total = weights.reduce((a, b) => a + b, 0);
    let acc = 0;
    const starts = weights.map(w => { const s = l.at + (acc / total) * l.dur; acc += w; return s; });
    let active = 0;
    for (let k = 0; k < words.length; k++) if (t >= starts[k]) active = k;
    const size = last ? 92 : shout ? 96 : 84;
    ctx.save();
    screenSpace(ctx);
    ctx.font = `800 ${size}px Montserrat, sans-serif`;
    // wrap
    const maxW = 960, rows: string[][] = [[]];
    const rowIdx: number[][] = [[]];
    for (let k = 0; k < words.length; k++) {
      const row = rows[rows.length - 1];
      const test = [...row, words[k]].join(' ');
      if (row.length && ctx.measureText(test).width > maxW) { rows.push([words[k]]); rowIdx.push([k]); }
      else { row.push(words[k]); rowIdx[rowIdx.length - 1].push(k); }
    }
    const lh = size * 1.14;
    const baseY = last ? 1000 - (rows.length * lh) / 2 : 1560 - ((rows.length - 1) * lh) / 2;
    const pop = 1 + 0.12 * (1 - clamp((t - l.at) / 0.18));
    // speaker tag
    const [name, color] = NAMES[l.who] ?? ['', '#fff'];
    if (name) {
      ctx.font = '800 42px Montserrat, sans-serif';
      const tw = ctx.measureText(name).width + 50;
      const ty = baseY - size - 34;
      ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(W / 2 - tw / 2, ty - 40, tw, 58, 29); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.fillText(name, W / 2, ty + 4);
    }
    if (last) { ctx.fillStyle = 'rgba(10,20,30,0.55)'; ctx.fillRect(0, baseY - size - 40, W, rows.length * lh + 80); }
    ctx.font = `800 ${size}px Montserrat, sans-serif`;
    ctx.textAlign = 'left'; ctx.lineJoin = 'round';
    rows.forEach((row, r) => {
      const y = baseY + r * lh;
      const full = ctx.measureText(row.join(' ')).width;
      let x = W / 2 - full / 2;
      row.forEach((w, j) => {
        const k = rowIdx[r][j], ww = ctx.measureText(w).width, sp = ctx.measureText(' ').width;
        const on = k === active && t <= l.at + l.dur + 0.05;
        if (on) x += ww * 0.07;
        ctx.save();
        ctx.translate(x + ww / 2, y - size * 0.35);
        const s = (on ? 1.12 : 1) * (r === 0 && j === 0 ? 1 : 1) * pop;
        ctx.scale(s, s);
        ctx.strokeStyle = '#111018'; ctx.lineWidth = size * 0.2;
        ctx.strokeText(w, -ww / 2, size * 0.35);
        ctx.fillStyle = on ? '#ffe14d' : k < active ? '#ffffff' : '#f1f1f1';
        ctx.fillText(w, -ww / 2, size * 0.35);
        ctx.restore();
        x += ww * (on ? 1.08 : 1) + sp * 1.25;
      });
    });
    ctx.restore();
  }

  soundtrack(sampleRate: number) {
    return cepilloSound(this, sampleRate);
  }
}
