import {
  Camera, type Framing, Particles, Spring, Stage, type Stereo, type V, clamp, easeInOut, fillGradient, grain, hash, keys, lerp,
  noise1, overshoot, ramp, tearWipe, vignette, wash,
} from '../../src';
import { Card, type Mood, heartPath, postmark, postmarkLines, roundRect, stampShape } from './cast';
import { type Line, drawBurst, drawCaptions, drawProgress, drawRibbon, drawStampFrame } from './hud';
import { Buzon, C, Farola, Papelera, drawArm, drawCarta, drawHeap, drawRubberStamp } from './props';
import { buildSoundtrack } from './sound';
import T from './timings.json';

const W = 1080, H = 1920, OX = 10000, F = 1320;
const LINES = T.lines as Line[];
const L = (i: number): number => LINES[i].at;
const E = (i: number): number => LINES[i].at + LINES[i].dur;
const TITLE = '¡CARTA DE AMOR SIN SELLO!';

type Shot = 'hook' | 'cert1' | 'multa' | 'postal2' | 'lee' | 'mirad' | 'para' | 'shock' | 'buzon' | 'remite' | 'papel1' | 'cert2' | 'dos' | 'cartero' | 'vuelo' | 'beso' | 'final';
type Set = 'in' | 'out' | 'insert';

const TEAR = L(8) - 0.3;
const SHOTS: [Shot, number, Set][] = [
  ['hook', 0, 'in'], ['cert1', L(1), 'in'], ['multa', L(2), 'in'], ['postal2', L(3), 'in'], ['lee', L(4), 'insert'],
  ['mirad', L(5), 'in'], ['para', L(6), 'insert'], ['shock', L(7), 'in'], ['buzon', TEAR, 'out'], ['remite', L(9), 'insert'],
  ['papel1', L(9) + 1.4, 'out'], ['cert2', L(10), 'in'], ['dos', L(11), 'out'], ['cartero', L(12), 'out'], ['vuelo', L(12) + 2.3, 'out'],
  ['beso', L(13), 'out'], ['final', L(14), 'out'],
];

const S = L(12); // the postman's clock
const THROW = S + 2.3, LAND = THROW + 0.85, STAMP = S + 1.5;

export class BuzonScene extends Stage {
  private readonly camIn = new Camera(600, { width: W, height: H, stiffness: 7, damping: 5.5, handheld: 4, ease: 3 });
  private readonly camOut = new Camera(OX + 500, { width: W, height: H, stiffness: 5, damping: 4.6, handheld: 3, ease: 2.2 });
  private readonly postal = new Card(230, F, { w: 250, h: 330, body: '#fbf3e2', rim: '#fff7e0', iris: '#2aa7c9', cheek: '#ff7a8a', seed: 11, faceY: 0.36, lashes: true });
  private readonly multa = new Card(905, F - 8, { w: 280, h: 300, body: C.kraft, rim: '#ffe2b8', iris: '#6b4a2a', cheek: '#e0705a', seed: 31, faceY: 0.58 });
  private readonly cert = new Card(1215, F, { w: 270, h: 345, body: C.cream, rim: '#fffbe9', iris: '#4f7f5c', cheek: '#f08a8a', seed: 51, faceY: 0.55, lashes: true });
  private readonly buzon = new Buzon(OX + 300, 1470);
  private readonly papelera = new Papelera(OX + 830, 1170);
  private readonly farola = new Farola(OX + 590, 1150);
  private readonly glasses = new Spring({ x: 0, y: 0 }, 140, 7);
  private readonly hearts = new Particles({ seed: 77, gravity: -160, drag: 1.4 });
  private shot: Shot = 'hook';
  private lastT = -1;
  private readonly log: string[] = [];

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: T.duration, width: W, height: H, fps: 30, preroll: 0.5 });
    this.paper.light = { x: 0.25, y: 1 };
  }

  private setAt(t: number): { shot: Shot; set: Set; start: number } {
    let k = 0;
    for (let i = 0; i < SHOTS.length; i++) if (t >= SHOTS[i][1]) k = i;
    return { shot: SHOTS[k][0], set: SHOTS[k][2], start: SHOTS[k][1] };
  }

  private framing(shot: Shot, since: number): Framing {
    switch (shot) {
      case 'hook': return { x: 440, y: 1090, zoom: 1.2 + since * 0.04, handheld: 7 };
      case 'cert1': return { x: 1185, y: 1090, zoom: 1.62, handheld: 3 };
      case 'multa': return { x: 790, y: 1110, zoom: 1.5, handheld: 3 };
      case 'postal2': return { x: 450, y: 1120, zoom: 1.42 + since * 0.03, handheld: 4 };
      case 'mirad': return { x: 330, y: 1100, zoom: 1.75, handheld: 11 };
      case 'shock': return { x: 720, y: 1000, zoom: 0.8, handheld: 16 };
      case 'cert2': return { x: 1200, y: 1080, zoom: 1.85, handheld: 12, roll: -0.04 };
      case 'buzon': return { x: OX + 330, y: 1060, zoom: 1.12 + since * 0.03, handheld: 3 };
      case 'papel1': return { x: OX + 800, y: 960, zoom: 1.7, handheld: 3 };
      case 'dos': return { x: OX + 560, y: 1040, zoom: 0.96 - since * 0.01, handheld: 3 };
      case 'cartero': return { x: OX + 380, y: 1160, zoom: 1.12, handheld: 4 };
      case 'vuelo': return { x: OX + 620, y: 1040, zoom: 0.95, handheld: 4 };
      case 'beso': return { x: OX + 810, y: 930, zoom: 1.65, handheld: 6 };
      case 'final': return { x: OX + 560, y: 1050, zoom: 0.98 - since * 0.05, handheld: 3 };
      default: return { x: 600, y: 1040, zoom: 1 };
    }
  }

  protected start(): void {
    this.camIn.cut(this.framing('hook', 0));
    this.camOut.cut(this.framing('buzon', 0));
  }

  private crossed(at: number, t: number): boolean { return this.lastT < at && t >= at; }

  private speaking(who: string, t: number): number {
    for (const l of LINES) if (l.who === who && t >= l.at && t < l.at + l.dur) {
      const s = l.mode === 'shout' ? 1 : l.mode === 'whisper' ? 0.55 : 0.8;
      const u = t - l.at, env = clamp(u / 0.06) * clamp((l.dur - u) / 0.1);
      return env * s * (0.35 + 0.65 * Math.abs(Math.sin(u * 15 + noise1(u * 3, l.at) * 2)));
    }
    return 0;
  }

  private current(t: number): Line | null {
    let c: Line | null = null;
    for (const l of LINES) if (t >= l.at - 0.05) c = l;
    return c;
  }

  private cartaIn(t: number): { at: V; angle: number } {
    const u = t + 0.14, fall = 0.42;
    if (u < fall) { const k = (u / fall) ** 2; return { at: { x: lerp(690, 610, k), y: lerp(430, F - 95, k) }, angle: lerp(0.9, -0.22, k) }; }
    const s = u - fall;
    return { at: { x: 610, y: F - 95 - Math.abs(Math.sin(s * 14)) * 30 * Math.exp(-s * 6) }, angle: -0.22 + Math.sin(s * 12) * 0.25 * Math.exp(-s * 5) };
  }

  /** Where the postman's hand is (world), and the letter when it is carried or thrown. */
  private hand(t: number): V {
    const s = t - S;
    return {
      x: OX + keys(s, [[0, -260], [0.6, 250], [1.0, 250], [1.3, 330], [2.1, 330], [2.3, 380], [2.5, 330], [3.2, -300]]),
      y: keys(s, [[0, 1150], [0.6, 1085], [1.0, 1085], [1.3, 1240], [2.1, 1240], [2.3, 1180], [3.2, 1250]]),
    };
  }

  private cartaOut(t: number): { at: V; angle: number; visible: boolean } {
    if (t < S + 1.0) return { at: { x: 0, y: 0 }, angle: 0, visible: false };
    if (t < THROW) { const h = this.hand(t); return { at: { x: h.x + 70, y: h.y + 10 }, angle: -0.08, visible: true }; }
    if (t < LAND) {
      const u = (t - THROW) / (LAND - THROW), from = { x: OX + 450, y: 1190 }, to = this.papelera.mouth;
      return { at: { x: lerp(from.x, to.x, u), y: lerp(from.y, to.y, u) - 4 * 360 * u * (1 - u) }, angle: -0.08 + u * Math.PI * 3, visible: true };
    }
    return { at: { x: 0, y: 0 }, angle: 0, visible: false };
  }

  protected update(t: number): void {
    if (this.settling) return;
    const { shot } = this.setAt(t);
    if (shot !== this.shot) { this.log.push(`${shot}@${t.toFixed(2)}`); if (shot !== 'vuelo') this.cue('cut', { gain: 0.5 }); this.shot = shot; }
    const cur = this.current(t), who = cur?.who ?? 'narrador';
    const cast: [string, Card][] = [['postal', this.postal], ['multa', this.multa], ['certificada', this.cert]];
    const speakerX = who === 'postal' ? this.postal.x : who === 'multa' ? this.multa.x : who === 'certificada' ? this.cert.x : 610;
    for (const [name, c] of cast) {
      c.intent.talk = this.speaking(name, t);
      c.intent.look = { x: clamp((speakerX - c.x) / 350, -1, 1), y: -0.05 };
      if (who === name || who === 'narrador') c.intent.look = { x: clamp((610 - c.x) / 350, -1, 1), y: 0.25 };
      c.intent.mood = 'calm'; c.intent.arms = 0; c.intent.lean = 0; c.intent.hop = 0;
      c.open = 1 - Math.max(0, Math.sin(t * 1.9 + c.x) * 30 - 29);
    }
    this.multa.intent.mood = 'angry';
    const between = (a: number, b: number) => t >= a && t < b;
    if (between(0, E(0))) { this.postal.intent.mood = 'shock'; this.postal.intent.arms = 1; this.postal.intent.lean = 0.1; this.cert.intent.mood = 'shock'; this.multa.intent.mood = 'shock'; }
    if (between(L(1), E(1))) { this.cert.intent.mood = 'smug'; this.cert.intent.lean = -0.06; }
    if (between(L(2), E(2))) { this.multa.intent.mood = 'sniff'; this.multa.intent.lean = -0.16; this.multa.intent.look = { x: -1, y: 0.4 }; }
    if (between(L(3), E(3))) { this.postal.intent.mood = 'love'; this.postal.intent.arms = 0.6; this.postal.intent.lean = 0.12; }
    if (between(L(5), E(5) + 0.1)) { this.postal.intent.mood = 'shock'; this.postal.intent.arms = 1; }
    if (between(L(7), TEAR + 0.6)) {
      for (const [, c] of cast) { c.intent.mood = 'shock'; c.intent.look = { x: 0, y: -1 }; c.intent.arms = 0.9; }
    }
    if (between(L(10), E(10) + 0.2)) { this.cert.intent.mood = 'shock'; this.cert.intent.arms = 1; this.cert.intent.lean = 0.05; }
    // one-shot kicks
    if (this.crossed(0.02, t)) this.postal.kick(5);
    if (this.crossed(L(5), t)) this.postal.kick(5);
    if (this.crossed(L(7), t)) { for (const [, c] of cast) c.kick(6); this.cue('dun', { gain: 1 }); }
    if (this.crossed(L(10), t)) { this.cert.kick(6); this.glasses.vel.y -= 900; this.cue('boing', { gain: 0.7 }); }
    if (this.crossed(L(1), t)) this.cert.kick(2);
    if (this.crossed(L(2), t)) this.cue('sniff', { gain: 0.6 });
    if (this.crossed(L(3) + 0.9, t)) this.cue('kiss', { gain: 0.7 });
    if (this.crossed(L(4), t)) this.cue('glow', { gain: 0.6 });
    if (this.crossed(L(6), t)) this.cue('write', { gain: 0.5 });
    if (this.crossed(L(9), t)) this.cue('write', { gain: 0.5 });
    if (this.crossed(0.3, t)) this.cue('drop', { gain: 0.8 });
    if (this.crossed(TEAR, t)) this.cue('tear', { gain: 0.9 });
    for (const [, c] of cast) c.update(this.dt);
    this.glasses.step({ x: 0, y: 0 }, this.dt);

    // outside
    const bz = this.buzon, pp = this.papelera, fr = this.farola;
    bz.intent.talk = this.speaking('buzon', t);
    bz.intent.look = { x: 0.4, y: 0 }; bz.intent.mood = 'calm'; bz.intent.blush = 0;
    pp.intent.talk = this.speaking('papelera', t);
    pp.intent.look = { x: -0.9, y: 0.1 }; pp.intent.mood = 'shy'; pp.intent.blush = 0.3;
    fr.look = { x: Math.sin(t * 2.3) > 0 ? 1 : -1, y: 0 }; fr.sweat = 0;
    if (between(L(8), E(8) + 0.3)) { bz.intent.mood = 'shock'; bz.intent.look = { x: 0, y: -0.6 }; }
    if (between(L(9), L(11))) { pp.intent.mood = 'shy'; pp.intent.blush = 0.9; }
    if (between(L(11), S)) {
      bz.intent.mood = 'love'; bz.intent.blush = clamp((t - L(11)) / 1.2); bz.intent.look = { x: 1, y: 0.2 };
      pp.intent.mood = 'love'; pp.intent.blush = 1; fr.sweat = clamp((t - L(11) - 0.8) / 0.5); fr.look = { x: Math.sin(t * 5) > 0 ? 1 : -1, y: 0 };
    }
    if (t >= S) { bz.intent.look = { x: -0.8, y: 0.4 }; bz.intent.mood = 'shock'; pp.intent.look = { x: -0.8, y: 0.2 }; }
    bz.intent.door = between(S + 0.7, S + 1.9) ? 1 : 0;
    if (this.crossed(S + 0.7, t)) this.cue('creak', { gain: 0.6 });
    if (this.crossed(S + 0.25, t)) this.cue('click', { gain: 0.5 });
    if (this.crossed(STAMP, t)) { this.cue('stamp', { gain: 1 }); bz.kick(2); }
    if (this.crossed(THROW, t)) this.cue('throw', { gain: 0.8 });
    if (this.crossed(LAND, t)) { this.cue('clang', { gain: 1 }); pp.kick(6); pp.holding = 0.01; }
    if (pp.holding > 0) pp.holding = Math.min(1, pp.holding + this.dt * 3);
    if (t >= LAND) { pp.intent.mood = 'love'; pp.intent.blush = 1; pp.intent.look = { x: 0, y: -0.2 }; bz.intent.mood = 'shy'; bz.intent.blush = 1; bz.intent.look = { x: 1, y: 0 }; }
    if (between(L(13), E(13))) { pp.intent.mood = 'love'; }
    if (this.crossed(L(13), t)) { pp.hop.vel.x += 900; pp.kick(4); this.hearts.emit(pp.mouth, 22, { angle: -Math.PI / 2, spread: 2.2, speed: [250, 650], life: [1.2, 2.2], size: [16, 34] }); this.cue('hearts', { gain: 1 }); }
    if (between(L(11) + 0.5, S) && Math.floor(t * 6) !== Math.floor(this.lastT * 6)) this.hearts.emit({ x: bz.x + 60, y: bz.base - 760 }, 1, { angle: -1.2, spread: 0.6, speed: [120, 200], life: [1.4, 1.8], size: [12, 20] });
    if (t >= L(14) && Math.floor(t * 5) !== Math.floor(this.lastT * 5)) {
      this.hearts.emit({ x: pp.x, y: pp.mouth.y - 30 }, 1, { angle: -1.9, spread: 0.6, speed: [120, 220], life: [1.6, 2], size: [14, 22] });
      this.hearts.emit({ x: bz.x + 40, y: bz.base - 800 }, 1, { angle: -1.2, spread: 0.6, speed: [120, 220], life: [1.6, 2], size: [14, 22] });
    }
    bz.open = 1 - Math.max(0, Math.sin(t * 1.6 + 2) * 30 - 29);
    pp.open = 1 - Math.max(0, Math.sin(t * 2.1 + 1) * 30 - 29);
    bz.update(this.dt); pp.update(this.dt); fr.update(this.dt);
    this.hearts.update(this.dt);
    this.lastT = t;
  }

  protected lateUpdate(t: number, dt: number): void {
    if (this.settling) return;
    const { shot, start } = this.setAt(t);
    const f = this.framing(shot, t - start);
    const cam = this.setAt(t).set === 'in' ? this.camIn : this.camOut;
    if (this.cutPending !== shot) {
      this.cutPending = shot;
      if (shot === 'vuelo' || shot === 'final') cam.frame(f, dt, t); else cam.cut(f);
    } else cam.frame(f, dt, t);
    // the outside camera keeps the mailbox framed through the tear
    if (shot === 'shock') this.camOut.cut(this.framing('buzon', 0));
  }
  private cutPending: Shot | null = null;

  probe(): Record<string, unknown> {
    return { ...super.probe(), shot: this.shot, zoomIn: +this.camIn.zoom.toFixed(2), zoomOut: +this.camOut.zoom.toFixed(2), hearts: this.hearts.list.length, shots: this.log.join(' ') };
  }

  // ---------------------------------------------------------------- drawing

  private lens(cam: Camera): number { return cam.zoom ** -0.55; }

  private drawInside(t: number): void {
    const { ctx, paper } = this, cam = this.camIn, k = this.lens(cam);
    this.paper.light = { x: 0.25, y: 1 };
    this.paper.edgeColor = 'rgba(255,240,200,0.35)';
    fillGradient(ctx, [[0, '#24180a'], [0.5, '#1a1208'], [1, '#0d0904']]);
    const shake = t >= L(7) && t < TEAR + 0.5 ? Math.sin(t * 60) * 8 * Math.exp(-(t - L(7)) * 2) : 0;
    ctx.save(); ctx.translate(shake, 0);
    cam.layer(paper, 0.82, v => {
      // back wall: riveted metal panels
      const ctx2 = paper.context;
      for (let i = -3; i < 9; i++) {
        const x = cam.toLayer(0, 0.82) - 400 + i * 260;
        if (x > v.to || x + 260 < v.from) continue;
        const g = ctx2.createLinearGradient(x, 0, x + 260, 0);
        g.addColorStop(0, '#4a3510'); g.addColorStop(0.5, '#5c4314'); g.addColorStop(1, '#3d2c0c');
        ctx2.fillStyle = g; ctx2.fillRect(x, v.top, 256, v.bottom - v.top);
        ctx2.fillStyle = 'rgba(0,0,0,0.35)'; ctx2.fillRect(x + 256, v.top, 4, v.bottom - v.top);
        ctx2.fillStyle = 'rgba(255,220,140,0.18)';
        for (let y = 200; y < 1800; y += 180) { ctx2.beginPath(); ctx2.arc(x + 18, y, 6, 0, Math.PI * 2); ctx2.arc(x + 238, y, 6, 0, Math.PI * 2); ctx2.fill(); }
      }
      // ceiling with the slot
      ctx2.fillStyle = '#2a1e08'; ctx2.fillRect(v.from, v.top, v.to - v.from, 380 - v.top);
      const sx = cam.toLayer(700, 0.82);
      const g = ctx2.createLinearGradient(0, 360, 0, 400); g.addColorStop(0, '#fff3c8'); g.addColorStop(1, '#ffc96a');
      ctx2.fillStyle = g; ctx2.beginPath(); ctx2.roundRect(sx - 230, 360, 460, 42, 14); ctx2.fill();
      drawHeap(paper, F + 40, cam.toLayer(-300, 0.82), cam.toLayer(1700, 0.82), 300, 0.42);
    });
    // light beam from the slot
    cam.layer(paper, 1, () => {
      paper.layer(1, () => {
        const c2 = paper.context, flick = t >= L(7) && t < TEAR ? 0.6 + 0.4 * Math.abs(Math.sin(t * 40)) : 1;
        const g = c2.createLinearGradient(0, 380, 0, F + 60);
        g.addColorStop(0, `rgba(255,236,170,${0.55 * flick})`); g.addColorStop(1, `rgba(255,200,120,${0.12 * flick})`);
        c2.fillStyle = g;
        c2.beginPath(); c2.moveTo(470, 380); c2.lineTo(930, 380); c2.lineTo(860, F + 60); c2.lineTo(330, F + 60); c2.closePath(); c2.fill();
        c2.fillStyle = 'rgba(255,245,210,0.55)';
        for (let i = 0; i < 40; i++) {
          const u = hash(i * 3.1), y = 400 + ((hash(i * 7.7) * 900 + t * (14 + u * 20)) % 900), x = lerp(500, 860, hash(i * 1.3)) - (y - 400) * 0.12 + Math.sin(t + i) * 10;
          c2.beginPath(); c2.arc(x, y, 1.5 + u * 2.5, 0, Math.PI * 2); c2.fill();
        }
      }, 'screen');
    });
    cam.layer(paper, 1, () => {
      drawHeap(paper, F + 80, -400, 1700, 400, 0.12);
      // the letter
      const ci = this.cartaIn(t);
      const alarm = t < E(0) + 0.3 ? 0.5 + 0.5 * Math.sin(t * 18) : 0;
      const kiss = t >= L(3) && t < E(3) ? Math.abs(Math.sin((t - L(3)) * 7)) : 0;
      drawCarta(paper, ci.at, ci.angle, 1, { side: 0, alarm, kiss, glow: 0.5 });
      if (t >= L(2) && t < E(2) + 0.3) {
        const c2 = paper.context, a = envelopeK(t, L(2), E(2) + 0.3);
        for (let i = 0; i < 3; i++) {
          c2.strokeStyle = `rgba(230,220,90,${0.8 * a})`; c2.lineWidth = 7 * k; c2.lineCap = 'round';
          c2.beginPath();
          for (let s = 0; s <= 24; s++) {
            const u = s / 24, x = lerp(650 + i * 25, 830, u), y = lerp(F - 150 - i * 30, F - 260 - i * 20, u) + Math.sin(u * 9 + t * 6 + i) * 14;
            if (s) c2.lineTo(x, y); else c2.moveTo(x, y);
          }
          c2.stroke();
        }
      }
      this.drawPostal(k, t);
      this.drawMulta(k);
      this.drawCert(k);
    });
    cam.layer(paper, 1.18, v => {
      paper.layer(1, () => drawHeap(paper, v.bottom + 40, v.from, v.to, 500, 0.35), 'source-over', 'blur(5px)');
    });
    ctx.restore();
    if (t >= L(7) && t < TEAR) {
      const kk = overshoot(clamp((t - L(7)) / 0.25));
      drawBurst(ctx, 540, 520, 150, kk, '¡¿BUZÓN?!');
    }
    if (t < 0.9) drawBurst(ctx, 760, 520, 130, overshoot(clamp((t - 0.1) / 0.25)) * (1 - ramp(t, 0.7, 0.9)), '¡SIN SELLO!');
  }

  private drawPostal(k: number, _t: number): void {
    const c = this.postal, { w, h } = c.look;
    c.draw(this.paper, k, ctx => {
      const top = -h, ph = h * 0.42;
      const g = ctx.createLinearGradient(0, top, 0, top + ph);
      g.addColorStop(0, '#66d0e8'); g.addColorStop(0.55, '#bdeaf2'); g.addColorStop(0.56, '#1e8fb3'); g.addColorStop(0.75, '#2aa7c9'); g.addColorStop(0.76, '#f2d58f'); g.addColorStop(1, '#e8c36f');
      ctx.fillStyle = g; ctx.fillRect(-w / 2, top, w, ph);
      ctx.fillStyle = '#ffcf3a'; ctx.beginPath(); ctx.arc(-w * 0.22, top + ph * 0.32, 22, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#2f6b3a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(w * 0.05, top + ph); ctx.quadraticCurveTo(w * 0.02, top + ph * 0.5, w * 0.08, top + ph * 0.3); ctx.stroke();
      ctx.fillStyle = '#3f8f55';
      for (let i = 0; i < 4; i++) { ctx.save(); ctx.translate(w * 0.08, top + ph * 0.3); ctx.rotate(-2.4 + i * 1.0); ctx.beginPath(); ctx.ellipse(18, 0, 22, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
      ctx.fillStyle = '#fff'; ctx.font = 'italic 800 22px Montserrat'; ctx.textAlign = 'left'; ctx.fillText('¡Recuerdos!', -w * 0.42, top + ph * 0.92);
      stampShape(ctx, w * 0.18, top + 10, 70, 84, '#fffaf0', '#2aa7c9', c2 => { c2.fillStyle = '#e2487a'; c2.fillRect(w * 0.18, top + 10, 70, 84); c2.fillStyle = '#fff'; c2.font = '22px "Archivo Black"'; c2.textAlign = 'center'; c2.fillText('2€', w * 0.18 + 35, top + 62); });
      postmarkLines(ctx, w * 0.05, top + 30, 120, 3, 12, 4, 'rgba(20,30,80,0.6)', 3);
    });
  }

  private drawMulta(k: number): void {
    const c = this.multa, { w, h } = c.look;
    c.draw(this.paper, k, ctx => {
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(-w / 2, -h, w, h * 0.3);
      ctx.save(); ctx.translate(-w * 0.18, -h * 0.9); ctx.rotate(-0.12);
      ctx.strokeStyle = C.red; ctx.lineWidth = 4; ctx.strokeRect(-70, -20, 140, 40);
      ctx.fillStyle = C.red; ctx.font = '26px "Archivo Black"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('URGENTE', 0, 2);
      ctx.restore();
      ctx.fillStyle = 'rgba(235,245,255,0.75)'; ctx.fillRect(-w * 0.4, -h * 0.25, w * 0.62, h * 0.18);
      ctx.fillStyle = '#26304a';
      for (let i = 0; i < 22; i++) { const bw = hash(i * 3.7) > 0.5 ? 4 : 2; ctx.fillRect(-w * 0.36 + i * 7, -h * 0.22, bw, h * 0.08); }
      ctx.font = '18px "Anonymous Pro"'; ctx.textAlign = 'left'; ctx.fillText('Nº 000-000-13', -w * 0.36, -h * 0.1);
    });
  }

  private drawCert(k: number): void {
    const c = this.cert, { w, h } = c.look, gl = this.glasses.pos.y;
    c.draw(this.paper, k, ctx => {
      ctx.strokeStyle = 'rgba(120,90,40,0.45)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-w / 2, -h); ctx.lineTo(0, -h * 0.74); ctx.lineTo(w / 2, -h); ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.rect(-w / 2, -h, w, h); ctx.clip();
      ctx.translate(-w * 0.2, -h * 0.12); ctx.rotate(-0.5);
      ctx.fillStyle = C.green; ctx.fillRect(-200, -22, 400, 44);
      ctx.fillStyle = '#fff'; ctx.font = '22px "Archivo Black"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('CERTIFICADA', 0, 2);
      ctx.restore();
      // wax seal brooch
      ctx.fillStyle = '#a3132c'; ctx.beginPath();
      for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, r = i % 2 ? 26 : 31; ctx.lineTo(w * 0.22 + Math.cos(a) * r, -h * 0.17 + Math.sin(a) * r); }
      ctx.fill();
      ctx.fillStyle = '#d33a50'; ctx.font = '26px "Archivo Black"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('C', w * 0.22, -h * 0.17 + 1);
      // pearls
      ctx.fillStyle = '#fffdf6';
      for (let i = 0; i < 9; i++) { const a = Math.PI * (0.15 + i * 0.0875); ctx.beginPath(); ctx.arc(Math.cos(a) * w * 0.3, -h * 0.36 + Math.sin(a) * 26, 6, 0, Math.PI * 2); ctx.fill(); }
    }, ctx2 => void ctx2);
    // gold glasses ride on top of the face, and fly off on the shout
    const m = c.frame, fy = -h * c.look.faceY + gl * 0.001;
    const ctx = this.paper.context;
    ctx.save(); ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
    ctx.translate(0, fy + Math.min(0, gl)); ctx.rotate(gl < -5 ? gl * -0.002 : 0);
    ctx.strokeStyle = '#d9a520'; ctx.lineWidth = 5;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * w * 0.2, 0, w * 0.15, 0, Math.PI * 2); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-w * 0.06, -4); ctx.quadraticCurveTo(0, -12, w * 0.06, -4); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * w * 0.2, 0, w * 0.11, -2.4, -1.6); ctx.stroke(); }
    ctx.restore();
  }

  private drawOutside(t: number): void {
    const { ctx, paper } = this, cam = this.camOut, k = this.lens(cam);
    const dawn = ramp(t, S - 0.3, S + 1.6);
    this.paper.light = { x: lerp(0.35, -0.55, dawn), y: lerp(1, 0.6, dawn) };
    this.paper.edgeColor = 'rgba(230,235,255,0.3)';
    const mix = (a: string, b: string) => lerpColor(a, b, dawn);
    fillGradient(ctx, [[0, mix('#0b1030', '#7187c9')], [0.45, mix('#2a2352', '#f0a98c')], [0.7, mix('#5a3d6e', '#ffd49a')], [1, mix('#2a2352', '#f6c38f')]]);
    cam.layer(paper, 0.04, () => {
      const c2 = paper.context;
      c2.fillStyle = `rgba(255,255,240,${0.9 * (1 - dawn)})`;
      for (let i = 0; i < 70; i++) { const x = cam.toLayer(OX + 560, 0.04) - 700 + hash(i * 3.3) * 1400, y = hash(i * 5.1) * 1100; c2.beginPath(); c2.arc(x, y, 1.2 + hash(i) * 2.2 * (0.6 + 0.4 * Math.sin(t * 2 + i)), 0, Math.PI * 2); c2.fill(); }
      const mx = cam.toLayer(OX + 820, 0.04);
      c2.fillStyle = `rgba(255,246,214,${1 - dawn * 0.7})`; c2.beginPath(); c2.arc(mx, 420 + dawn * 200, 70, 0, Math.PI * 2); c2.fill();
      c2.fillStyle = mix('#0b1030', '#7187c9'); c2.beginPath(); c2.arc(mx + 28, 405 + dawn * 200, 62, 0, Math.PI * 2); c2.fill();
    });
    cam.layer(paper, 0.35, v => {
      paper.sheet({ shadow: 4, edge: false, texture: 0.25 }, () => {
        for (let i = 0; i < 9; i++) {
          const x = cam.toLayer(OX + 560, 0.35) - 900 + i * 230 + hash(i) * 40, hgt = 380 + hash(i * 2.2) * 420, w = 200 + hash(i * 4.4) * 60;
          paper.piece([{ x, y: 1110 - hgt }, { x: x + w, y: 1110 - hgt }, { x: x + w, y: v.bottom }, { x, y: v.bottom }], mix(i % 2 ? '#2b2c55' : '#353668', i % 2 ? '#c98b8d' : '#d9a093'), { seed: 1000 + i, tear: 1.2 });
        }
        paper.inside(() => {
          const c2 = paper.context;
          for (let i = 0; i < 9; i++) {
            const x = cam.toLayer(OX + 560, 0.35) - 900 + i * 230 + hash(i) * 40, hgt = 380 + hash(i * 2.2) * 420, w = 200 + hash(i * 4.4) * 60;
            for (let r = 0; r < 12; r++) for (let cc = 0; cc < 3; cc++) {
              const wy = 1110 - hgt + 40 + r * 62; if (wy > 1080) continue;
              const lit = hash(i * 100 + r * 10 + cc) > 0.55 ? 1 - dawn : 0.1;
              c2.fillStyle = lit > 0.3 ? `rgba(255,214,120,${lit})` : mix('rgba(20,20,45,0.6)', 'rgba(255,240,220,0.35)');
              c2.fillRect(x + 22 + cc * (w - 44) / 3, wy, (w - 44) / 3 - 14, 34);
            }
          }
          c2.fillStyle = mix('rgba(90,61,110,0.35)', 'rgba(255,212,154,0.35)'); c2.fillRect(v.from, 700, v.to - v.from, 420);
        });
      });
    });
    cam.layer(paper, 1, v => {
      const c2 = paper.context;
      // far sidewalk, road with zebra crossing, near sidewalk
      c2.fillStyle = mix('#5d5a78', '#cdb7a6'); c2.fillRect(v.from, 1100, v.to - v.from, 90);
      c2.fillStyle = mix('#3d3b58', '#a8908a'); c2.fillRect(v.from, 1180, v.to - v.from, 14);
      c2.fillStyle = mix('#23253d', '#6d6676'); c2.fillRect(v.from, 1194, v.to - v.from, 260);
      c2.fillStyle = mix('rgba(230,230,240,0.75)', 'rgba(255,250,240,0.9)');
      for (let i = 0; i < 8; i++) { const x = OX + 120 + i * 120; c2.beginPath(); c2.moveTo(x, 1214); c2.lineTo(x + 60, 1214); c2.lineTo(x + 80, 1430); c2.lineTo(x + 10, 1430); c2.fill(); }
      c2.fillStyle = mix('#6d6a88', '#d9c4b2'); c2.fillRect(v.from, 1440, v.to - v.from, v.bottom - 1440);
      c2.fillStyle = mix('#8a87a6', '#eadbc9'); c2.fillRect(v.from, 1440, v.to - v.from, 16);
      c2.strokeStyle = mix('rgba(40,40,70,0.5)', 'rgba(150,120,110,0.5)'); c2.lineWidth = 3;
      for (let y = 1520; y < v.bottom; y += 90) { c2.beginPath(); c2.moveTo(v.from, y); c2.lineTo(v.to, y); c2.stroke(); }
      for (let x = OX - 600; x < OX + 1800; x += 140) { c2.beginPath(); c2.moveTo(x, 1456); c2.lineTo(x - 60, v.bottom); c2.stroke(); }
      // lamp glow
      const lit = 1 - ramp(t, S + 0.2, S + 0.35);
      if (lit > 0) paper.layer(lit, () => {
        const h = this.farola.head(), g = paper.context.createRadialGradient(h.x, h.y, 10, h.x, h.y + 300, 700);
        g.addColorStop(0, 'rgba(255,210,130,0.7)'); g.addColorStop(1, 'rgba(255,180,90,0)');
        paper.context.fillStyle = g; paper.context.fillRect(h.x - 800, h.y - 200, 1600, 1500);
      }, 'screen');
      this.farola.draw(paper, k, lit);
      this.papelera.draw(paper, k, t);
      this.buzon.draw(paper, k, t);
      const co = this.cartaOut(t);
      const inHand = t >= S + 1.0 && t < THROW;
      if (co.visible && inHand) drawCarta(paper, co.at, co.angle, 0.9, { side: 0, stamped: ramp(t, STAMP - 0.06, STAMP) });
      if (t >= S && t < S + 3.3) drawArm(paper, { x: OX - 400, y: this.hand(t).y + 120 }, this.hand(t), inHand ? 1 : 0);
      if (co.visible && !inHand) drawCarta(paper, co.at, co.angle, 0.9, { side: 0, stamped: 1 });
      if (t >= STAMP - 0.6 && t < STAMP + 0.9) {
        const h = this.hand(STAMP);
        const y = keys(t - STAMP, [[-0.6, 600], [0, h.y], [0.25, h.y], [0.9, 500]]);
        drawRubberStamp(paper, { x: h.x + 80, y: y - 8 });
      }
      this.hearts.draw((p, u) => {
        const c3 = paper.context, s = p.size * (u < 0.15 ? u / 0.15 : 1);
        c3.globalAlpha = 1 - ramp(u, 0.7, 1);
        c3.fillStyle = p.seed > 0.5 ? '#ff3f6c' : '#ff8fb0'; heartPath(c3, p.x, p.y, s); c3.fill();
        c3.globalAlpha = 1;
      });
    });
    if (t >= LAND - 0.05 && t < LAND + 0.5) {
      const p = this.camOut.toScreen(this.papelera.mouth);
      drawBurst(ctx, p.x, p.y - 120, 110, overshoot(clamp((t - LAND) / 0.2)) * (1 - ramp(t, LAND + 0.35, LAND + 0.5)), '¡CLONC!', C.ink);
    }
    if (t >= STAMP && t < STAMP + 0.45) {
      const p = this.camOut.toScreen({ x: this.hand(STAMP).x + 80, y: this.hand(STAMP).y });
      drawBurst(ctx, p.x + 160, p.y - 200, 100, overshoot(clamp((t - STAMP) / 0.15)) * (1 - ramp(t, STAMP + 0.3, STAMP + 0.45)), '¡PUM!');
    }
  }

  private drawInsert(t: number, which: Shot): void {
    const { ctx, paper } = this;
    const start = which === 'lee' ? L(4) : which === 'para' ? L(6) : L(9);
    const u = t - start;
    this.paper.light = { x: 0.2, y: 1 };
    if (which === 'lee') {
      fillGradient(ctx, [[0, '#2a1a0c'], [0.5, '#5a3a16'], [1, '#1a1006']]);
      paper.layer(1, () => {
        const g = paper.context.createRadialGradient(540, 860, 40, 540, 860, 760);
        g.addColorStop(0, 'rgba(255,240,200,0.95)'); g.addColorStop(1, 'rgba(255,190,110,0)');
        paper.context.fillStyle = g; paper.context.fillRect(0, 0, W, H);
      }, 'screen');
    } else {
      fillGradient(ctx, [[0, '#1d3b8f'], [1, '#10204f']]);
      const c2 = ctx;
      c2.save(); c2.globalAlpha = 0.18;
      for (let i = 0; i < 9; i++) postmarkLines(c2, -60, 260 + i * 170, 1200, 3, 18, 10, '#f3e7cf', 5, i + u * 2);
      c2.restore();
    }
    const s = 2.9 + u * 0.08, a = (which === 'remite' ? 0.04 : -0.05) + Math.sin(u * 1.4) * 0.01;
    const text = which === 'lee' ? ['', 'Te miro cada día…', '…bocazas. ♥'] : which === 'para' ? ['Para:', 'el buzón amarillo', 'de la esquina'] : ['Remite:', 'la papelera', 'de enfrente'];
    const writeDur = which === 'lee' ? LINES[4].dur * 0.95 : which === 'para' ? LINES[6].dur * 0.9 : 0.75;
    drawCarta(paper, { x: 540, y: 880 }, a, s, { side: which === 'remite' ? 1 : 0, text, write: easeInOut(clamp((u - 0.1) / writeDur)), glow: which === 'lee' ? 0.9 : 0.2 });
    if (which === 'remite') {
      // a small banana doodle signs it
      ctx.save(); ctx.translate(780, 1080); ctx.rotate(0.3);
      ctx.strokeStyle = '#1d3b8f'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.globalAlpha = clamp((u - 0.7) / 0.2);
      ctx.beginPath(); ctx.arc(0, -40, 50, 0.4, 2.4); ctx.stroke();
      ctx.restore();
    }
    if (which === 'para') postmark(ctx, 820, 470, 90, 'CORREO DEL BARRIO', '29 DIC', 'rgba(243,231,207,0.8)');
  }

  protected draw(t: number): void {
    const { ctx } = this;
    const { shot, set } = this.setAt(t);
    if (set === 'insert') this.drawInsert(t, shot);
    else if (set === 'in') this.drawInside(t);
    else if (t < TEAR + 0.5) {
      this.drawInside(t);
      tearWipe(ctx, (t - TEAR) / 0.5, () => this.drawOutside(t), { seed: 9, angle: Math.PI / 2, paper: C.cream });
    } else this.drawOutside(t);

    if (t >= S - 0.15 && t < S + 0.12) wash(ctx, '#fff2d8', 0.5 * (1 - Math.abs(t - S) / 0.15), 'screen');
    vignette(ctx, [10, 8, 25], 0.55, 0.5);
    grain(ctx, Math.floor(t * 30), 0.07);
    // HUD
    drawProgress(ctx, t / T.duration);
    drawRibbon(ctx, t, t >= L(14) ? '¿Y TÚ, A QUIÉN?' : TITLE);
    drawCaptions(ctx, LINES, t, 1580);
    drawStampFrame(ctx);
    if (t > T.duration - 0.5) wash(ctx, '#000', ramp(t, T.duration - 0.5, T.duration), 'source-over');
    if (t < 0.12) wash(ctx, '#000', 1 - t / 0.12);
  }

  soundtrack(sampleRate: number): Stereo {
    return buildSoundtrack(this, sampleRate, { lines: LINES, tear: TEAR, S, stamp: STAMP, thr: THROW, land: LAND });
  }
}

function envelopeK(t: number, a: number, b: number): number { return clamp((t - a) / 0.25) * clamp((b - t) / 0.25); }

function lerpColor(a: string, b: string, u: number): string {
  const p = (s: string): number[] => {
    if (s.startsWith('#')) return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16), 1];
    const m = s.match(/[\d.]+/g)!.map(Number); return [m[0], m[1], m[2], m[3] ?? 1];
  };
  const A = p(a), B = p(b);
  return `rgba(${Math.round(lerp(A[0], B[0], u))},${Math.round(lerp(A[1], B[1], u))},${Math.round(lerp(A[2], B[2], u))},${lerp(A[3], B[3], u).toFixed(3)})`;
}

export type { Mood };
void roundRect;
