import {
  Camera, type Framing, Particles, Stage, type Stereo, type V,
  circlePoly, clamp, easeInOut, grain, hash, noise1, overshoot, ramp, smoothstep, vignette,
} from '../../src';
import { CREAM, INK, PINK, YELLOW, chunks, drawLabel, drawProgress, drawRibbon, drawSubtitles, type Line } from './hud';
import { type Mood, Planet } from './planeta';
import { orbitaSoundtrack } from './sound';
import T from './timings.json';

const W = 1080, H = 1920;
const LINES = T.lines as Line[];
const L = (i: number) => LINES[i];
const RING_AT = L(8).at + 0.55, RING_DUR = 1.15;
const DROP_AT = L(9).at + 1.15;
const SUN: V = { x: -300, y: 2300 };

type Shot = 'lunaHook' | 'saturnoVacio' | 'wide' | 'marte' | 'venusMarte' | 'marteGrita' | 'venus' | 'tierraCalor'
  | 'lunaGira' | 'saturno' | 'anillo' | 'todos' | 'tierraSi' | 'final';

const SHOTS: [Shot, number, boolean][] = [ // shot, start, soft (ease instead of a cut)
  ['lunaHook', 0, false],
  ['saturnoVacio', L(0).at + 0.85, false],
  ['wide', 3.0, false],
  ['marte', L(2).at, false],
  ['venusMarte', L(3).at, false],
  ['marteGrita', L(4).at, false],
  ['venus', L(5).at, false],
  ['tierraCalor', L(5).at + 0.95, true],
  ['lunaGira', L(6).at, false],
  ['saturno', L(7).at, false],
  ['anillo', L(8).at + 0.3, true],
  ['todos', L(8).at + 2.0, false],
  ['tierraSi', L(9).at, false],
  ['final', L(10).at - 0.15, false],
];

export class OrbitaScene extends Stage {
  private readonly cam = new Camera(W / 2, { width: W, height: H, stiffness: 7, damping: 5.5, handheld: 4, ease: 3.2 });
  private readonly saturno = new Planet({ x: 640, y: 470 }, { kind: 'saturno', r: 150, base: '#efcd8a', hi: '#fbe6b8', lo: '#c98a45', rim: '#fff3d6', seed: 11 });
  private readonly marte = new Planet({ x: 270, y: 875 }, { kind: 'marte', r: 88, base: '#ec5a3c', hi: '#ff8a5c', lo: '#b23a2a', rim: '#ffc2a0', seed: 23 });
  private readonly tierra = new Planet({ x: 790, y: 1300 }, { kind: 'tierra', r: 112, base: '#3f86e0', hi: '#7fb8ff', lo: '#2a5fae', rim: '#cfe6ff', seed: 37 });
  private readonly venus = new Planet({ x: 300, y: 1520 }, { kind: 'venus', r: 106, base: '#f4c65a', hi: '#ffe39a', lo: '#d39a38', rim: '#fff2c8', seed: 41 });
  private readonly luna = new Planet({ x: 790, y: 1300 }, { kind: 'luna', r: 62, base: '#d9d4e8', hi: '#f2eefa', lo: '#9e97b8', rim: '#ffffff', seed: 53 });
  private readonly all: Planet[];
  private readonly chunks = chunks(LINES);
  private readonly sparks = new Particles({ seed: 7, gravity: 0, drag: 1.6 });
  private readonly hearts = new Particles({ seed: 9, gravity: -60, drag: 0.8 });
  private shot: Shot = 'lunaHook';
  private shotAt = 0;
  private lunaTheta = Math.PI + 0.4;
  private moonsBurst = 0;
  private moonsPhase = 0;
  private ringOpen = 0;
  private bino = { x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, free: false };
  private lastSpoke = -1;
  private sparked = false;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: T.duration, width: W, height: H, preroll: 0.6 });
    this.paper.light = { x: 0.55, y: -0.8 }; // light from the sun, low at the bottom left
    this.paper.edgeColor = 'rgba(255,246,225,0.5)';
    this.paper.shadowColor = 'rgba(8,4,40,0.45)';
    this.all = [this.saturno, this.marte, this.tierra, this.venus, this.luna];
  }

  protected start(): void {
    this.luna.offset = { x: Math.cos(this.lunaTheta) * 270, y: Math.sin(this.lunaTheta) * 100 };
    this.luna.pos = { x: this.luna.home.x + this.luna.offset.x, y: this.luna.home.y + this.luna.offset.y };
    this.cam.cut(this.framing('lunaHook', 0));
  }

  private lineAt(t: number): number { return LINES.findIndex(l => t >= l.at && t < l.at + l.dur); }

  private framing(s: Shot, since: number): Framing {
    const close = (p: Planet, z: number, extra: Partial<Framing> = {}): Framing => ({ x: p.pos.x, y: p.pos.y + 150 / z, zoom: z, ...extra });
    const wideY = 1060;
    switch (s) {
      case 'lunaHook': return close(this.luna, 2.9, { handheld: 10, roll: -0.05 });
      case 'saturnoVacio': return { x: 640, y: 470 + 130 / 1.35, zoom: 1.35 + since * 0.05, handheld: 3 };
      case 'wide': return { x: 540, y: wideY, zoom: 0.92 + since * 0.02, handheld: 2 };
      case 'marte': return close(this.marte, 2.35, { handheld: 4 });
      case 'venusMarte': return { x: 330, y: 1220, zoom: 1.42, handheld: 3 };
      case 'marteGrita': return close(this.marte, 2.9, { handheld: 14, roll: 0.07 });
      case 'venus': return close(this.venus, 2.05, { handheld: 4 });
      case 'tierraCalor': return close(this.tierra, 1.9, { handheld: 4 });
      case 'lunaGira': return { x: 790, y: 1300 + 100, zoom: 1.42, handheld: 9, roll: -0.03 };
      case 'saturno': return { x: 640, y: 470 + 150 / 1.4, zoom: 1.4, handheld: 3 };
      case 'anillo': return { x: 640, y: 470 + 260 / 1.12, zoom: 1.12, handheld: 5 };
      case 'todos': return { x: 540, y: wideY, zoom: 0.92, handheld: 6 };
      case 'tierraSi': return { x: 700, y: 1300 + 120, zoom: 1.55, handheld: 3 };
      case 'final': return { x: 540, y: wideY, zoom: 0.9 + since * 0.012, handheld: 3 };
    }
  }

  private moodOf(p: Planet, t: number, li: number): Mood {
    const ln = li >= 0 ? L(li) : null;
    const me = Object.entries({ luna: this.luna, marte: this.marte, venus: this.venus, tierra: this.tierra, saturno: this.saturno }).find(([, v]) => v === p)![0];
    if (ln && ln.who === me) return ln.mode === 'shout' ? 'shout' : ln.mode === 'whisper' ? 'whisper' : me === 'tierra' && li === 9 ? 'blush' : 'talk';
    const ringed = t > RING_AT + 0.2;
    if (me === 'luna') {
      if (t < 3.2) return 'shock';
      if (t > L(5).at + 0.9 && t < L(6).at) return 'shock';
      if (t > L(10).at - 0.3) return 'angry';
      if (ringed) return 'shock';
      return 'calm';
    }
    if (me === 'tierra') {
      if (t > L(5).at + 0.7 && t < L(6).at) return 'blush';
      if (t >= L(6).at && t < L(7).at) return 'shock';
      if (t > L(10).at - 0.3) return 'blush';
      if (ringed) return 'shock';
      return 'calm';
    }
    if (me === 'saturno') {
      if (t > L(9).at + 0.4) return 'blush';
      if (t > 1.8 && t < L(7).at) return 'calm';
      return 'calm';
    }
    if (me === 'venus') {
      if (t > L(10).at - 0.3) return 'smug';
      if (ringed) return 'shock';
      if (t > L(2).at && t < L(7).at) return 'smug';
      return 'calm';
    }
    if (me === 'marte') {
      if (ringed) return 'shock';
      if (t > L(3).at + 1.8 && t < L(4).at) return 'shock';
      return 'calm';
    }
    return 'calm';
  }

  protected update(t: number, dt: number): void {
    if (this.settling) { for (const p of this.all) p.update(dt, 0); return; }
    // shot
    let s = SHOTS[0];
    for (const sh of SHOTS) if (t >= sh[1]) s = sh;
    if (s[0] !== this.shot) {
      this.shot = s[0]; this.shotAt = t;
      if (!s[2]) { this.cam.cut(this.framing(this.shot, 0)); this.cue('cut', { gain: 0.5 }); }
    }
    const li = this.lineAt(t);
    if (li !== this.lastSpoke && li >= 0) {
      this.lastSpoke = li;
      const ln = L(li);
      if (ln.mode === 'shout') { this.cue('shout', { gain: 1 }); const p = this.byName(ln.who); p?.kick(1); }
    }
    const speaker = li >= 0 ? this.byName(L(li).who) : null;

    // luna orbit: a jealous double lap while she shouts
    const lap = easeInOut(ramp(t, L(6).at + 0.15, L(7).at - 0.1));
    this.lunaTheta = Math.PI + 0.4 + lap * Math.PI * 4;
    this.luna.offset = { x: Math.cos(this.lunaTheta) * 270, y: Math.sin(this.lunaTheta) * 100 };
    if (lap > 0 && lap < 1) this.level('whirl', Math.sin(lap * Math.PI)); else this.level('whirl', 0);

    // mars moons scatter when he shouts
    const shoutM = li === 4 ? 1 : 0;
    this.moonsBurst += (shoutM * 1.2 - this.moonsBurst) * (1 - Math.exp(-(shoutM ? 10 : 2.5) * dt));
    this.moonsPhase += dt * (1.6 + this.moonsBurst * 9);

    // the ring
    const u = clamp((t - RING_AT) / RING_DUR);
    this.ringOpen = u <= 0 ? 0 : overshoot(u, 1.4);
    if (u > 0 && !this.sparked) {
      this.sparked = true;
      this.cue('ring', { gain: 1 });
      for (const p of [this.luna, this.marte, this.venus, this.tierra]) p.kick(0.8);
    }
    if (u > 0 && u < 0.9) {
      for (let k = 0; k < 3; k++) {
        const a = hash(t * 1000 + k) * Math.PI * 2;
        const c = this.saturno.pos, rx = 337 * (0.8 + 0.2 * hash(t * 77 + k)), ry = rx * (0.02 + 0.36 * this.ringOpen);
        this.sparks.emit({ x: c.x + Math.cos(a) * rx, y: c.y + Math.sin(a) * ry }, 1, { angle: a, spread: 1, speed: [40, 160], life: [0.6, 1.3], size: [6, 14] });
      }
    }
    this.sparks.update(dt);

    // hearts once Tierra says yes
    if (t > L(9).at + 1.0 && hash(Math.floor(t * 30) * 3.1) < 0.28) {
      const a = this.tierra.pos, b = this.saturno.pos, k = hash(Math.floor(t * 30) * 1.7);
      this.hearts.emit({ x: a.x + (b.x - a.x) * k * 0.6 + (hash(t * 9) - 0.5) * 120, y: a.y - 120 + (b.y - a.y) * k * 0.5 }, 1, { angle: -Math.PI / 2, spread: 1.2, speed: [30, 90], life: [1.2, 2.2], size: [16, 30] });
    }
    this.hearts.update(dt);

    // binoculars: held by Luna, dropped when Tierra says yes
    if (!this.bino.free) {
      const h = this.luna.handR.pos;
      this.bino.x = this.luna.pos.x + h.x + 10; this.bino.y = this.luna.pos.y + h.y - 4;
      this.bino.a = -0.25;
      if (t >= DROP_AT) { this.bino.free = true; this.bino.vx = 70; this.bino.vy = -260; this.bino.va = 5; this.cue('drop', { gain: 0.7 }); }
    } else {
      this.bino.vy += 900 * dt; this.bino.x += this.bino.vx * dt; this.bino.y += this.bino.vy * dt; this.bino.a += this.bino.va * dt;
    }

    for (const p of this.all) {
      p.mood = this.moodOf(p, t, li);
      const speaking = speaker === p;
      p.talk = speaking ? clamp(0.25 + 0.75 * Math.abs(noise1(t * 11, p.L.seed))) * smoothstep(0, 0.06, t - L(li).at) : 0;
      const target = speaker && speaker !== p ? speaker.pos : this.ringOpen > 0.1 && p !== this.saturno ? this.saturno.pos : null;
      p.look = target ? { x: (target.x - p.pos.x) / 300, y: (target.y - p.pos.y) / 400 } : { x: noise1(t * 0.5, p.L.seed) * 0.6, y: 0.1 };
      p.spin += dt * (p === this.saturno ? 0.5 : 0.25);
      p.heat = this.tierra === p ? smoothstep(L(5).at + 0.5, L(5).at + 1.3, t) * (1 - smoothstep(L(6).at + 0.5, L(7).at, t)) + (t > L(9).at ? 0.6 : 0) : 0;
      p.update(dt, t);
    }
  }

  private byName(n: string): Planet | null {
    return ({ luna: this.luna, marte: this.marte, venus: this.venus, tierra: this.tierra, saturno: this.saturno } as Record<string, Planet>)[n] ?? null;
  }

  protected lateUpdate(t: number, dt: number): void {
    if (this.settling) return;
    const s = SHOTS.find(x => x[0] === this.shot)!;
    this.cam.frame(this.framing(this.shot, t - Math.max(s[1], this.shotAt)), dt, t);
  }

  probe() {
    return { ...super.probe(), shot: this.shot, ring: +this.ringOpen.toFixed(2), luna: { x: Math.round(this.luna.pos.x), y: Math.round(this.luna.pos.y) }, moods: this.all.map(p => p.L.kind[0] + ':' + p.mood).join(' ') };
  }

  // ───────────────────────────── drawing ─────────────────────────────

  protected draw(t: number, frame: number): void {
    const { ctx, paper, cam } = this;
    const lens = cam.zoom ** -0.55;
    // backdrop: riso blue ink on cream paper
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#141a52'); g.addColorStop(0.55, '#26307f'); g.addColorStop(1, '#3a2a7c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    cam.layer(paper, 0.12, v => this.drawStars(v, t));
    cam.layer(paper, 0.35, () => this.drawNebula(t));
    cam.layer(paper, 1, () => {
      this.drawSunAndOrbits(lens);
      this.drawShoutRays(t);
      if (this.shot === 'saturnoVacio') this.drawMissingRing(t);
      // Saturn and its ring
      this.drawRing(-1, lens);
      this.misreg(this.saturno, lens);
      this.saturno.draw(paper, lens);
      this.drawRing(1, lens);
      // Mars with its two little moons
      this.drawMarsMoons(-1);
      this.misreg(this.marte, lens);
      this.marte.draw(paper, lens);
      this.drawMarsMoons(1);
      // Venus and her fan
      this.misreg(this.venus, lens);
      this.venus.draw(paper, lens);
      this.drawFan(t);
      // Earth and Moon in orbit order
      const lunaBehind = Math.sin(this.lunaTheta) < 0;
      const drawLuna = () => { this.misreg(this.luna, lens); this.luna.draw(paper, lens); this.drawBinoculars(); };
      if (lunaBehind) drawLuna();
      this.drawHeat(t);
      this.misreg(this.tierra, lens);
      this.tierra.draw(paper, lens);
      if (!lunaBehind) drawLuna();
      if (this.bino.free) this.drawBinoculars();
      this.drawParticles(t);
    });
    // foreground dust, blurred
    cam.layer(paper, 1.35, v => this.drawDust(v, t));

    // screen-space finishing
    vignette(ctx, [10, 6, 40], 0.45, 0.5);
    this.halftone(frame);
    grain(ctx, frame, 0.07);
    this.drawHud(t);
    // flashes on shouts and the reveal
    const li = this.lineAt(t);
    if (li >= 0 && L(li).mode === 'shout') {
      const k = 1 - clamp((t - L(li).at) / 0.18);
      if (k > 0) { ctx.fillStyle = `rgba(255,79,160,${0.35 * k})`; ctx.fillRect(0, 0, W, H); }
    }
    const rk = 1 - clamp((t - RING_AT) / 0.35);
    if (t > RING_AT && rk > 0) { ctx.fillStyle = `rgba(255,241,200,${0.55 * rk})`; ctx.fillRect(0, 0, W, H); }
    // fade in / out
    const fi = 1 - clamp(t / 0.2), fo = smoothstep(T.duration - 0.6, T.duration, t);
    if (fi + fo > 0) { ctx.fillStyle = `rgba(20,14,60,${Math.max(fi, fo)})`; ctx.fillRect(0, 0, W, H); }
    // cream paper frame
    this.paperFrame();
  }

  private misreg(p: Planet, lens: number): void {
    // riso misregistration: the pink plate printed a few px off
    const ctx = this.paper.context, o = 9 * lens;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = 'rgba(255,79,160,0.55)';
    ctx.beginPath(); ctx.arc(p.pos.x - o, p.pos.y + o * 0.6, p.r * 1.0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  private drawStars(v: { from: number; to: number; top: number; bottom: number }, t: number): void {
    const ctx = this.paper.context;
    const cell = 70;
    for (let gx = Math.floor(v.from / cell); gx <= v.to / cell; gx++) {
      for (let gy = Math.floor(v.top / cell); gy <= v.bottom / cell; gy++) {
        const h = hash(gx * 131.7 + gy * 71.3);
        if (h > 0.55) continue;
        const x = (gx + hash(gx * 3.1 + gy * 9.7)) * cell, y = (gy + hash(gx * 5.3 + gy * 2.9)) * cell;
        const tw = 0.55 + 0.45 * Math.sin(t * (1.5 + h * 4) + h * 40);
        if (h < 0.05) {
          const s = 9 + h * 120;
          ctx.fillStyle = h < 0.025 ? YELLOW : CREAM;
          ctx.globalAlpha = 0.6 + 0.4 * tw;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, rr = k % 2 ? s * 0.22 : s * tw; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
          ctx.closePath(); ctx.fill();
        } else {
          ctx.globalAlpha = 0.25 + 0.5 * tw * (h < 0.3 ? 1 : 0.5);
          ctx.fillStyle = h < 0.2 ? '#ffd2ea' : CREAM;
          ctx.beginPath(); ctx.arc(x, y, 1.6 + h * 4, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawNebula(t: number): void {
    const ctx = this.paper.context;
    const blobs: [number, number, number, string][] = [[880, 300, 380, 'rgba(255,79,160,0.16)'], [150, 1250, 420, 'rgba(90,200,255,0.10)'], [700, 1750, 360, 'rgba(255,79,160,0.12)']];
    for (const [x, y, r, c] of blobs) {
      const gg = ctx.createRadialGradient(x, y, 0, x, y, r);
      gg.addColorStop(0, c); gg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(x + Math.sin(t * 0.2) * 10, y, r, 0, Math.PI * 2); ctx.fill();
    }
    // a lazy comet
    const u = ((t * 0.07) % 1);
    const cx = -200 + u * 1600, cy = 120 + u * 500;
    const tail = ctx.createLinearGradient(cx, cy, cx - 260, cy - 80);
    tail.addColorStop(0, 'rgba(255,241,200,0.8)'); tail.addColorStop(1, 'rgba(255,241,200,0)');
    ctx.strokeStyle = tail; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - 260, cy - 80); ctx.stroke();
    ctx.fillStyle = CREAM; ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.fill();
  }

  private drawSunAndOrbits(lens: number): void {
    const ctx = this.paper.context;
    // the sun, peeking from the bottom left
    const rings: [number, string][] = [[1050, 'rgba(255,225,74,0.07)'], [900, 'rgba(255,170,60,0.10)'], [780, 'rgba(255,120,90,0.16)'], [690, '#ff9f45'], [640, '#ffd34a']];
    for (const [r, c] of rings) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(SUN.x, SUN.y, r, 0, Math.PI * 2); ctx.fill(); }
    // orbits: dotted cream arcs through every planet
    ctx.strokeStyle = 'rgba(251,241,220,0.42)'; ctx.lineWidth = 4 * lens; ctx.setLineDash([3 * lens, 16 * lens]); ctx.lineCap = 'round';
    for (const p of [this.venus, this.tierra, this.marte, this.saturno]) {
      const r = Math.hypot(p.home.x - SUN.x, p.home.y - SUN.y);
      ctx.beginPath(); ctx.arc(SUN.x, SUN.y, r, -Math.PI * 0.62, -Math.PI * 0.02); ctx.stroke();
    }
    // the moon's little orbit around the earth
    ctx.strokeStyle = 'rgba(251,241,220,0.3)';
    ctx.beginPath(); ctx.ellipse(this.tierra.pos.x, this.tierra.pos.y, 270, 100, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }

  private drawShoutRays(t: number): void {
    const li = this.lineAt(t);
    if (li < 0 || L(li).mode !== 'shout') return;
    const p = this.byName(L(li).who);
    if (!p) return;
    const ctx = this.paper.context, k = smoothstep(0, 0.15, t - L(li).at) * (1 - smoothstep(L(li).dur - 0.15, L(li).dur, t - L(li).at));
    ctx.save();
    ctx.globalAlpha = 0.5 * k;
    ctx.fillStyle = PINK;
    const n = 18, R = p.r * 6, rot = t * 0.6;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a0 = rot + (i / n) * Math.PI * 2, a1 = a0 + Math.PI / n;
      ctx.moveTo(p.pos.x, p.pos.y); ctx.lineTo(p.pos.x + Math.cos(a0) * R, p.pos.y + Math.sin(a0) * R); ctx.lineTo(p.pos.x + Math.cos(a1) * R, p.pos.y + Math.sin(a1) * R);
    }
    ctx.fill();
    ctx.restore();
  }

  private drawMissingRing(t: number): void {
    const ctx = this.paper.context, c = this.saturno.pos, k = smoothstep(0.1, 0.5, t - this.shotAt);
    ctx.save();
    ctx.globalAlpha = k;
    ctx.strokeStyle = YELLOW; ctx.lineWidth = 7; ctx.setLineDash([22, 16]); ctx.lineDashOffset = -t * 60;
    ctx.beginPath(); ctx.ellipse(c.x, c.y, 330, 120, -0.2, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  /** Saturn's ring: back half (side −1) before the body, front half after. */
  private drawRing(side: -1 | 1, lens: number): void {
    const c = this.saturno.pos, open = this.ringOpen, roll = -0.2 * clamp(open);
    const k = 0.015 + 0.36 * open;
    const bands: [number, number, string][] = [[2.25, 1.98, '#f6e2b0'], [1.96, 1.78, '#d9a35c'], [1.74, 1.45, '#fff0c9']];
    const r = this.saturno.r, a0 = side < 0 ? Math.PI : 0;
    const pt = (rx: number, a: number): V => {
      const x = Math.cos(a) * rx, y = Math.sin(a) * rx * k;
      return { x: c.x + x * Math.cos(roll) - y * Math.sin(roll), y: c.y + x * Math.sin(roll) + y * Math.cos(roll) };
    };
    this.paper.sheet({ shadow: side > 0 && open > 0.1 ? 10 : 0, rim: open > 0.1 ? { color: '#fffaf0', width: 3 * lens } : undefined, texture: 0.4, edge: open > 0.1, alpha: open > 0.1 ? 1 : 0.55 }, () => {
      bands.forEach(([o, i, col], bi) => {
        const pts: V[] = [];
        for (let s = 0; s <= 40; s++) pts.push(pt(o * r, a0 + (s / 40) * Math.PI));
        for (let s = 40; s >= 0; s--) pts.push(pt(i * r, a0 + (s / 40) * Math.PI));
        this.paper.piece(pts, col, { seed: 700 + bi * 3 + (side > 0 ? 1 : 0), tear: open > 0.1 ? 1.2 : 0 });
      });
    });
  }

  private drawMarsMoons(side: -1 | 1): void {
    const c = this.marte.pos, R = this.marte.r * (1.6 + this.moonsBurst * 0.9);
    [[0, 18, 1], [Math.PI * 0.9, 12, 1.4]].forEach(([ph, s, sp], i) => {
      const a = this.moonsPhase * sp + ph;
      if (Math.sign(Math.sin(a)) !== side) return;
      const p = { x: c.x + Math.cos(a) * R, y: c.y + Math.sin(a) * R * 0.32 - R * 0.1 };
      const poly = circlePoly(p, s, 12, s * 1.35).map((q, j) => ({ x: q.x + Math.sin(j * 2.1 + i) * 2.5, y: q.y + Math.cos(j * 1.3) * 2 }));
      this.paper.piece(poly, i ? '#b8a08f' : '#9c8676', { seed: 820 + i, tear: 1.5, shadow: 5, rim: { color: '#ffd9c0', width: 2 } });
      const ctx = this.paper.context;
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(p.x - s * 0.3, p.y - 2, 2.2, 0, Math.PI * 2); ctx.arc(p.x + s * 0.3, p.y - 2, 2.2, 0, Math.PI * 2); ctx.fill();
    });
  }

  private drawFan(t: number): void {
    const v = this.venus, h = v.handR.pos, ctx = this.paper.context;
    const hp = { x: v.pos.x + h.x * (1 + v.squash.pos.x), y: v.pos.y + h.y };
    const whisper = v.mood === 'whisper';
    const base = whisper ? -2.15 : -1.2 + Math.sin(t * 9) * 0.25;
    const R = v.r * 0.75, spread = 1.5;
    this.paper.sheet({ shadow: 8, rim: { color: '#ffd0e6', width: 3 }, texture: 0.4 }, () => {
      const pts: V[] = [hp];
      for (let i = 0; i <= 16; i++) { const a = base - spread / 2 + (i / 16) * spread; pts.push({ x: hp.x + Math.cos(a) * R, y: hp.y + Math.sin(a) * R }); }
      this.paper.piece(pts, PINK, { seed: 880, tear: 1 });
      this.paper.inside(() => {
        ctx.strokeStyle = '#c23a7c'; ctx.lineWidth = 2.5;
        for (let i = 0; i <= 8; i++) { const a = base - spread / 2 + (i / 8) * spread; ctx.beginPath(); ctx.moveTo(hp.x, hp.y); ctx.lineTo(hp.x + Math.cos(a) * R, hp.y + Math.sin(a) * R); ctx.stroke(); }
        ctx.strokeStyle = CREAM; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(hp.x, hp.y, R * 0.86, base - spread / 2, base + spread / 2); ctx.stroke();
      });
    });
  }

  private drawBinoculars(): void {
    const b = this.bino, ctx = this.paper.context;
    ctx.save();
    ctx.translate(b.x, b.y); ctx.rotate(b.a);
    this.paper.sheet({ shadow: 8, rim: { color: '#ffffff', width: 2 }, texture: 0.3 }, () => {
      for (const s of [-1, 1]) this.paper.piece(circlePoly({ x: s * 13, y: 0 }, 13, 14, 11), '#ff4fa0', { seed: 900 + s, tear: 0.8 });
      this.paper.piece([{ x: -8, y: -6 }, { x: 8, y: -6 }, { x: 8, y: 4 }, { x: -8, y: 4 }], '#c23a7c', { seed: 903, tear: 0.5 });
      this.paper.inside(() => { ctx.fillStyle = '#8fe3ff'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 13 + 3, -3, 5, 0, Math.PI * 2); ctx.fill(); } });
    });
    ctx.restore();
  }

  private drawHeat(t: number): void {
    const p = this.tierra, k = p.heat;
    if (k < 0.02) return;
    const ctx = this.paper.context;
    ctx.save();
    ctx.strokeStyle = `rgba(255,120,90,${0.85 * k})`; ctx.lineWidth = 6; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const x0 = p.pos.x + (i - 1) * 50, ph = (t * 1.2 + i * 0.33) % 1;
      ctx.globalAlpha = Math.sin(ph * Math.PI);
      ctx.beginPath();
      for (let j = 0; j <= 12; j++) { const y = p.pos.y - p.r - 20 - ph * 60 - j * 8; ctx.lineTo(x0 + Math.sin(j * 0.9 + t * 6 + i) * 10, y); }
      ctx.stroke();
    }
    // a sweat drop
    const d = (t * 0.8) % 1;
    ctx.globalAlpha = k * (1 - d);
    ctx.fillStyle = '#9fe0ff';
    const dx = p.pos.x + p.r * 0.78, dy = p.pos.y - p.r * 0.35 + d * 50;
    ctx.beginPath(); ctx.moveTo(dx, dy - 16); ctx.quadraticCurveTo(dx + 11, dy, dx, dy + 6); ctx.quadraticCurveTo(dx - 11, dy, dx, dy - 16); ctx.fill();
    ctx.restore();
  }

  private drawParticles(t: number): void {
    const ctx = this.paper.context;
    this.sparks.draw((p, u) => {
      const s = p.size * (1 - u) * (0.7 + 0.3 * Math.sin(t * 20 + p.seed * 9));
      ctx.fillStyle = p.seed < 0.5 ? YELLOW : CREAM;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, rr = k % 2 ? s * 0.25 : s; ctx.lineTo(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
    });
    this.hearts.draw((p, u) => {
      const s = p.size * Math.min(1, u * 6) * (1 - u * 0.4);
      ctx.save(); ctx.globalAlpha = 1 - smoothstep(0.7, 1, u);
      ctx.translate(p.x + Math.sin(t * 3 + p.seed * 10) * 12, p.y); ctx.rotate(Math.sin(t * 2 + p.seed * 6) * 0.3);
      ctx.fillStyle = p.seed < 0.5 ? PINK : '#ff8cc0'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, s * 0.35);
      ctx.bezierCurveTo(-s * 1.1, -s * 0.35, -s * 0.45, -s * 1.05, 0, -s * 0.45);
      ctx.bezierCurveTo(s * 0.45, -s * 1.05, s * 1.1, -s * 0.35, 0, s * 0.35);
      ctx.fill(); ctx.stroke(); ctx.restore();
    });
  }

  private drawDust(v: { from: number; to: number; top: number; bottom: number }, t: number): void {
    const ctx = this.paper.context;
    ctx.save();
    ctx.filter = 'blur(4px)';
    for (let i = 0; i < 14; i++) {
      const x = ((hash(i * 7.7) * 1600 + t * (12 + i * 2)) % 1600) - 260, y = hash(i * 3.3) * 2400 - 240;
      if (x < v.from - 60 || x > v.to + 60 || y < v.top - 60 || y > v.bottom + 60) continue;
      const s = 6 + hash(i * 9.1) * 16;
      ctx.fillStyle = i % 3 ? 'rgba(251,241,220,0.35)' : 'rgba(255,79,160,0.35)';
      ctx.beginPath(); ctx.ellipse(x, y, s, s * 0.7, i, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  private halftone(frame: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = 0.07;
    ctx.fillStyle = '#000';
    const s = 9, off = (frame % 2) * 0.5;
    ctx.beginPath();
    for (let y = 0; y < H; y += s) for (let x = (y / s) % 2 ? s / 2 : 0; x < W; x += s) { ctx.moveTo(x + off + 1.6, y); ctx.arc(x + off, y, 1.6, 0, Math.PI * 2); }
    ctx.fill();
    ctx.restore();
  }

  private paperFrame(): void {
    const ctx = this.ctx, b = 16;
    ctx.fillStyle = CREAM;
    ctx.fillRect(0, 0, W, b); ctx.fillRect(0, H - b, W, b); ctx.fillRect(0, 0, b, H); ctx.fillRect(W - b, 0, b, H);
    // registration marks
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    for (const [x, y] of [[b + 26, H - b - 26], [W - b - 26, H - b - 26]]) {
      ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.moveTo(x - 18, y); ctx.lineTo(x + 18, y); ctx.moveTo(x, y - 18); ctx.lineTo(x, y + 18); ctx.stroke();
    }
  }

  private drawHud(t: number): void {
    const ctx = this.ctx, cam = this.cam;
    drawProgress(ctx, t / T.duration, W);
    drawRibbon(ctx, t, W, '¿SATURNO, SIN ANILLO?', 'ATLAS DEL COTILLEO · TOMO 1');
    // encyclopedia labels in the wide shots
    const labels = (set: [Planet, string, string, number, number][], since: number) => {
      set.forEach(([p, a, b, dx, dy], i) => {
        const s = cam.toScreen(p.pos);
        const from = { x: s.x + Math.sign(dx) * p.r * cam.zoom * 0.7, y: s.y + Math.sign(dy) * p.r * cam.zoom * 0.5 };
        drawLabel(ctx, from, { x: s.x + dx, y: s.y + dy }, a, b, smoothstep(0, 0.3, since - i * 0.18));
      });
    };
    if (this.shot === 'wide') labels([
      [this.saturno, 'SATURNO', 'casado desde siempre', -280, -120],
      [this.marte, 'MARTE', 'se pica enseguida', 120, -150],
      [this.luna, 'LUNA', 'no le quita ojo a nadie', 40, 150],
      [this.venus, 'VENUS', 'lo sabe todo', 280, 40],
      [this.tierra, 'TIERRA', 'un poco calentita', 40, -170],
    ], t - this.shotAt);
    if (this.shot === 'final') labels([
      [this.saturno, 'SATURNO', 'anillo: puesto', -300, 130],
      [this.tierra, 'TIERRA', 'ha dicho que sí', 0, 200],
      [this.luna, 'LUNA', 'no lo supera', 60, -150],
    ], t - this.shotAt - 0.2);
    if (this.shot === 'saturnoVacio') {
      const s = cam.toScreen({ x: this.saturno.pos.x, y: this.saturno.pos.y + 150 });
      drawLabel(ctx, { x: s.x + 150, y: s.y + 40 }, { x: s.x + 120, y: s.y + 260 }, 'AQUÍ HABÍA UN ANILLO', 'desaparecido esta noche', smoothstep(0.2, 0.5, t - this.shotAt));
    }
    this.drawInset(t);
    drawSubtitles(ctx, this.chunks, t, W, 1650);
  }

  /** The reveal explained like an old atlas: seen edge-on, a ring is a line. */
  private drawInset(t: number): void {
    const a = smoothstep(RING_AT + 0.5, RING_AT + 0.8, t) * (1 - smoothstep(L(8).at + 1.8, L(8).at + 2.0, t));
    if (a <= 0.01) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(W / 2, 1290);
    ctx.rotate(0.03);
    const s = 0.8 + 0.2 * overshoot(clamp((t - RING_AT - 0.5) / 0.4), 2);
    ctx.scale(s, s);
    ctx.fillStyle = PINK; ctx.fillRect(-380 + 8, -105 + 8, 760, 210);
    ctx.fillStyle = CREAM; ctx.fillRect(-380, -105, 760, 210);
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.strokeRect(-380, -105, 760, 210);
    // tape
    ctx.fillStyle = 'rgba(255,225,74,0.8)'; ctx.save(); ctx.rotate(-0.12); ctx.fillRect(-60, -125, 120, 34); ctx.restore();
    const planet = (x: number, k: number, label: string) => {
      ctx.fillStyle = '#efcd8a'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, -10, 36, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 5; ctx.strokeStyle = '#c98a45';
      ctx.beginPath(); ctx.ellipse(x, -10, 78, Math.max(1.5, 78 * k), -0.15 * (k > 0.1 ? 1 : 0), 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = INK; ctx.font = 'italic 900 30px "Bitter", serif'; ctx.textAlign = 'center';
      ctx.fillText(label, x, 76);
    };
    planet(-200, 0, 'DE CANTO');
    planet(200, 0.38, 'DE FRENTE');
    ctx.font = '900 54px "Inter Display", sans-serif'; ctx.fillStyle = PINK; ctx.textAlign = 'center';
    ctx.fillText('=', 0, 0);
    ctx.font = 'italic 600 22px "Bitter", serif'; ctx.fillStyle = INK;
    ctx.fillText('(el mismo anillo)', 0, 40);
    ctx.restore();
  }

  soundtrack(sr: number): Stereo | null {
    return orbitaSoundtrack(this, sr, { ring: RING_AT, lines: LINES, duration: T.duration });
  }
}
