import {
  Camera, type Framing, Mixer, Particles, Spring, Stage, type Stereo, type V, type View,
  clamp, darkness, easeInOut, envelope, grain, hz, instrument, layer, noise1, overshoot, ramp, rng, screenSpace, smoothstep, vignette, voice,
} from '../../src';
import timings from './timings.json';
import { C, type Face, drawJarra, drawKefi, drawNefi, drawTiyu, drawToto } from './cast';

const W = 1080, H = 1920, FLOOR = 1430;
interface Line { who: string; text: string; mode?: string; at: number; dur: number }
const L = timings.lines as Line[];
const END = timings.duration;
const T = L.map(l => l.at);

// cast placement
const TIYU = { x: 205, y: FLOOR }, TOTO = { x: 880, y: FLOOR }, JARRA = { x: 450, y: FLOOR }, NEFI = { x: 655, y: FLOOR };
const TIYU_FACE = { x: 205, y: 878 }, TOTO_FACE = { x: 880, y: 862 }, JARRA_FACE = { x: 450, y: 1080 }, NEFI_FACE = { x: 655, y: 1192 };

// the inscription: glyphs along the wall
const ROW_Y = 520;
type Glyph = 'feather' | 'eye' | 'heart' | 'sun' | 'water' | 'viper' | 'reed' | 'cat';
const GLYPHS: { g: Glyph; x: number; word?: string }[] = [
  { g: 'feather', x: 125, word: 'pluma' }, { g: 'eye', x: 232, word: 'ojo' }, { g: 'heart', x: 338, word: 'corazón' },
  { g: 'water', x: 520, word: 'Nefi' }, { g: 'viper', x: 600, word: 'Nefi' }, { g: 'reed', x: 676, word: 'Nefi' },
  { g: 'sun', x: 800, word: 'sol' }, { g: 'cat', x: 935 },
];
const CARTOUCHE = { x0: 462, x1: 734 };
const CAT_GLYPH = { x: 935, y: ROW_Y };

/** Word timing within a line, proportional to letters (the same rule the subtitles use). */
function words(i: number): { w: string; a: number; b: number }[] {
  const l = L[i], ws = l.text.split(/\s+/).filter(Boolean);
  const weight = ws.map(w => w.replace(/[^\p{L}\p{N}]/gu, '').length + 1.5);
  const total = weight.reduce((s, x) => s + x, 0);
  let acc = 0;
  return ws.map((w, k) => { const a = l.at + (acc / total) * l.dur; acc += weight[k]; return { w, a, b: l.at + (acc / total) * l.dur }; });
}
const wordAt = (i: number, word: string) => words(i).find(w => w.w.toLowerCase().includes(word.toLowerCase()))?.a ?? Infinity;

function talking(who: string, t: number): number {
  for (const l of L) if (l.who === who && t >= l.at && t < l.at + l.dur) {
    return clamp(0.25 + 0.75 * Math.abs(noise1(t * 13 + l.at, 7)) * 1.6) * (l.mode === 'shout' ? 1.15 : l.mode === 'whisper' ? 0.6 : 1);
  }
  return 0;
}
const lineNow = (t: number) => { let k = -1; for (let i = 0; i < L.length; i++) if (t >= L[i].at - 0.05) k = i; return k; };

// Kefi's flight plan: where he wants to be, and whether he flies there
function kefiPlan(t: number): { at: V; fly: number; point: V | null } {
  const onJar = { x: 450, y: 945 };
  if (t < T[1] - 0.1) return { at: { x: 560, y: 700 }, fly: 1, point: { x: -0.4, y: -1 } };
  if (t < T[2] - 0.6) return { at: t < T[1] + 1.1 ? { x: 500, y: 860 } : onJar, fly: t < T[1] + 1.3 ? 1 : 0, point: null };
  if (t < T[3] - 0.3) {
    const ws = GLYPHS.filter(g => g.word).map(g => ({ x: g.x, a: wordAt(2, g.word!) })).sort((a, b) => a.a - b.a);
    let x = 140; for (const g of ws) if (t > g.a - 0.25) x = g.x;
    return { at: { x, y: ROW_Y + 150 }, fly: 1, point: { x: 0, y: -1 } };
  }
  if (t < T[6] - 0.3) return { at: { x: 590, y: 1010 }, fly: 1, point: null };
  if (t < T[7]) return { at: { x: 470 + ramp(t, T[6], T[6] + 2.5) * 150, y: 880 }, fly: 1, point: { x: 0.2, y: -1 } };
  if (t < T[8] - 0.3) return { at: { x: 560, y: 1000 }, fly: 1, point: null };
  if (t < T[9] - 0.25) return { at: { x: 800, y: 1110 }, fly: 1, point: null };
  if (t < T[10]) return { at: { x: 860, y: ROW_Y + 150 }, fly: 1, point: { x: 0.4, y: -1 } };
  return { at: { x: 600, y: 1010 }, fly: 1, point: null };
}

const SHOUTS = L.map((l, i) => (l.mode === 'shout' ? i : -1)).filter(i => i >= 0);

export class TumbaScene extends Stage {
  private readonly cam = new Camera(W / 2, { width: W, height: H, stiffness: 14, damping: 7.5, handheld: 3, ease: 5 });
  private readonly kefi = new Spring({ x: 560, y: 700 }, 40, 9);
  private kefiFlap = 0;
  private kefiWing = 1;
  private readonly hops = { tiyu: new Spring({ x: 0, y: 0 }, 260, 11), toto: new Spring({ x: 0, y: 0 }, 260, 11), jarra: new Spring({ x: 0, y: 0 }, 300, 12), nefi: new Spring({ x: 0, y: 0 }, 200, 10) };
  private readonly lid = new Spring({ x: 0, y: 0 }, 120, 9);
  private readonly dust = new Particles({ seed: 9, gravity: 420, drag: 0.6 });
  private shot = -1;
  private prevT = 0;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: END, width: W, height: H, preroll: 0.3 });
    this.paper.light = { x: 0.55, y: 0.8 };
  }

  protected start(): void { this.cam.cut(this.framing(0)); this.shot = 0; }

  private framing(t: number): Framing & { shot: number } {
    const k = this.kefi.pos;
    const on = (p: V, zoom: number, sy: number, shot: number): Framing & { shot: number } => {
      const hw = W / 2 / zoom, hh = H / 2 / zoom;
      return { x: clamp(p.x, hw, W - hw), y: clamp(p.y + (H / 2 - sy) / zoom, hh, H - hh), zoom, shot };
    };
    const i = lineNow(t);
    if (i <= 0) return on({ x: 560, y: 680 }, 2.2, 840, 0);
    if (i === 1) return on({ x: 540, y: 960 }, 1 + ramp(t, T[1], T[2]) * 0.07, 960, 1);
    if (i === 2) return on({ x: clamp(k.x, 300, 780), y: ROW_Y + 60 }, 1.5, 820, 2);
    if (i === 3) return on(JARRA_FACE, 1.8, 900, 3);
    if (i === 4) return on(TIYU_FACE, 1.75, 860, 4);
    if (i === 5) return on(TOTO_FACE, 1.7, 860, 5);
    if (i === 6) return on({ x: 540 + ramp(t, T[6], T[7]) * 40, y: 770 }, 1.65, 820, 6);
    if (i === 7) return on(TIYU_FACE, 2.0, 840, 7);
    if (i === 8) return on(NEFI_FACE, 2.3, 900, 8);
    if (i === 9) return on(CAT_GLYPH, 2.1, 760, 9);
    if (i === 10) return on(TOTO_FACE, 1.85, 860, 10);
    return i === 11 ? on({ x: 540, y: 960 }, 1, 960, 11) : on({ x: 540, y: 1000 + ramp(t, T[12], END) * 40 }, 1.1 + ramp(t, T[12], END) * 0.08, 960, 12);
  }

  private shake(t: number): number {
    let s = 0;
    for (const i of SHOUTS) s = Math.max(s, envelope(t, T[i], T[i] + 0.05, T[i] + 0.3, T[i] + 1.0) * (i === 11 ? 1.6 : 1));
    return s;
  }

  protected update(t: number, dt: number): void {
    if (this.settling) return;
    // hops on shouts
    const crossed = (a: number) => this.prevT < a && t >= a;
    for (const i of SHOUTS) if (crossed(T[i])) {
      const who = L[i].who;
      if (who === 'tiyu') { this.hops.tiyu.vel.y -= 900; this.hops.toto.vel.y -= 250; this.hops.jarra.vel.y -= 300; this.lid.vel.x += 3; }
      if (who === 'kefi') { this.hops.jarra.vel.y -= 200; }
      for (let k = 0; k < (i === 11 ? 40 : 18); k++) {
        const r = rng(i * 100 + k);
        this.dust.emit({ x: 60 + r() * 960, y: 340 }, 1, { angle: Math.PI / 2, spread: 0.4, speed: [60, 180], life: [1.8, 2.4], size: [3, 8] });
      }
    }
    if (crossed(T[11] + 0.15)) {
      for (let k = 0; k < 70; k++) { const r = rng(900 + k); this.dust.emit({ x: 840 + r() * 90, y: 345 }, 1, { angle: Math.PI / 2, spread: 0.15, speed: [120, 320], life: [2.5, 3], size: [4, 10] }); }
    }
    if (crossed(T[8])) this.hops.nefi.vel.y -= 120;
    if (crossed(T[9] + 0.15)) this.hops.nefi.vel.y -= 260;
    // jar lid leans toward Kefi while whispering
    const lean = envelope(t, T[3] - 0.2, T[3] + 0.3, T[3] + L[3].dur - 0.2, T[3] + L[3].dur + 0.4) * 0.28;
    this.lid.step({ x: lean, y: 0 }, dt);
    for (const s of Object.values(this.hops)) s.step({ x: 0, y: 0 }, dt);
    // Kefi
    const plan = kefiPlan(t);
    this.kefiWing += ((plan.fly) - this.kefiWing) * (1 - Math.exp(-8 * dt));
    this.kefiFlap += dt * (40 + 10 * this.kefiWing);
    const bob = this.kefiWing * Math.sin(t * 5.3) * 8;
    this.kefi.step({ x: plan.at.x, y: plan.at.y + bob }, dt);
    this.dust.update(dt);
    this.prevT = t;
  }

  protected lateUpdate(t: number, dt: number): void {
    const f = this.framing(t), s = this.shake(t);
    const fr = { ...f, x: f.x + noise1(t * 22, 3) * 18 * s, y: f.y + noise1(t * 21, 4) * 14 * s, handheld: 3 + s * 6 };
    if (f.shot !== this.shot) { this.cam.cut(fr); this.shot = f.shot; } else this.cam.frame(fr, dt, t);
  }

  probe() {
    return { ...super.probe(), line: lineNow(this.time), shot: this.shot, kefi: { x: Math.round(this.kefi.pos.x), y: Math.round(this.kefi.pos.y) }, zoom: +this.cam.zoom.toFixed(2) };
  }

  // ------------------------------------------------------------------ faces

  private faces(t: number) {
    const look = (from: V, to: V): V => { const dx = to.x - from.x, dy = to.y - from.y, d = Math.hypot(dx, dy) || 1; return { x: dx / d, y: dy / d * 0.6 }; };
    const k = this.kefi.pos;
    const blinkAt = (seed: number) => { const p = (t + seed * 1.7) % 3.4; return p < 0.12 ? 0.1 : 1; };
    const tiyuWake = ramp(t, wordAt(3, 'Tiyu') - 0.1, wordAt(3, 'Tiyu') + 0.25);
    const tiyuAngry = Math.max(envelope(t, T[4] - 0.1, T[4], T[5] + 2, T[6]), envelope(t, T[7] - 0.1, T[7], T[8] - 0.2, T[8] + 0.4), ramp(t, T[11] - 0.1, T[11]));
    const tiyuLook = t > T[8] - 0.1 && t < T[9] + 0.5 ? look(TIYU_FACE, NEFI_FACE) : t < T[3] ? look(TIYU_FACE, k) : look(TIYU_FACE, TOTO_FACE);
    const tiyu: Face = { open: (0.85 + tiyuAngry * 0.2) * blinkAt(1), mouth: talking('tiyu', t), brow: -tiyuAngry * 1 + (1 - tiyuAngry) * (t > T[9] - 0.2 && t < T[10] ? 0.6 : -0.2), look: tiyuLook, asleep: 1 - tiyuWake };
    const totoWake = ramp(t, T[4] + 0.5, T[4] + 1.0);
    const smug = envelope(t, T[10] - 0.1, T[10] + 0.2, T[11] - 0.05, T[11]);
    const totoLook = t > T[10] - 0.1 && t < T[11] ? look(TOTO_FACE, NEFI_FACE) : t > T[11] ? look(TOTO_FACE, TIYU_FACE) : look(TOTO_FACE, TIYU_FACE);
    const toto: Face = { open: (t > T[11] ? 1.05 : 0.5 + smug * 0.15) * blinkAt(2), mouth: talking('toto', t), brow: t > T[11] ? 0.9 : smug * 0.6 - 0.2, look: totoLook, asleep: 1 - totoWake };
    const jarra: Face = { open: 0.9 * blinkAt(3), mouth: talking('jarra', t), brow: t > T[3] && t < T[4] ? 0.6 : 0.1, look: t < T[4] - 0.1 ? look(JARRA_FACE, k) : look(JARRA_FACE, TIYU_FACE), asleep: 0 };
    const nefiAwake = ramp(t, T[8], T[8] + 0.5);
    const yawn = envelope(t, T[8], T[8] + 0.25, T[8] + 0.55, T[8] + 0.8);
    const nefi: Face = { open: 1 - envelope(t, T[10], T[10] + 0.2, END, END + 1) * 0.4, mouth: Math.max(yawn, talking('nefi', t) * 0.5), brow: 0, look: t > T[9] ? { x: 0, y: 0 } : { x: -0.6, y: 0 }, asleep: 0 };
    const kefiShout = t < T[1] || (t > T[6] - 0.1 && t < T[7]);
    const kefi: Face = { open: blinkAt(4) * (t > T[9] && t < T[10] ? 0.6 : 1), mouth: talking('kefi', t), brow: kefiShout ? 0.7 : t > T[9] && t < T[10] ? -0.3 : 0.2, look: look(k, t < T[3] - 0.3 && t > T[2] - 0.5 ? { x: k.x, y: ROW_Y } : t > T[8] - 0.3 && t < T[9] ? NEFI_FACE : { x: k.x, y: k.y + 300 }), asleep: 0 };
    return { tiyu, toto, jarra, nefi, nefiAwake, kefi };
  }

  // ------------------------------------------------------------------ drawing

  protected draw(t: number): void {
    const { ctx, paper, cam } = this;
    screenSpace(ctx);
    ctx.fillStyle = '#120a06'; ctx.fillRect(0, 0, W, H);
    const lens = cam.zoom ** -0.55;
    const F = this.faces(t);

    cam.layer(paper, 1, v => {
      this.drawRoom(t, v);
      // light: two torches and the flashlight from the broken seal
      const beam = this.beam(t);
      paper.edgeColor = 'rgba(255,230,190,0.35)';
      darkness(paper, v, {
        rgb: '18,8,4', alpha: 0.52, lights: [
          { at: { x: 40, y: 760 }, radius: 520, strength: 0.85 + noise1(t * 7, 1) * 0.1, core: 0.2 },
          { at: { x: 1040, y: 760 }, radius: 520, strength: 0.85 + noise1(t * 7, 2) * 0.1, core: 0.2 },
          { at: { x: 540, y: 1150 }, radius: 700, strength: 0.55, core: 0.1, aspect: 0.8 },
          ...(beam ? [{ at: beam.at, radius: beam.r, strength: beam.a, core: 0.5 }] : []),
        ],
      });
      this.torches(t);
      if (beam) {
        paper.layer(1, () => {
          const g = paper.context, gr = g.createRadialGradient(beam.at.x, beam.at.y, 0, beam.at.x, beam.at.y, beam.r);
          gr.addColorStop(0, `rgba(255,248,215,${0.35 * beam.a})`); gr.addColorStop(1, 'rgba(255,248,215,0)');
          g.fillStyle = gr; g.fillRect(beam.at.x - beam.r, beam.at.y - beam.r, beam.r * 2, beam.r * 2);
        }, 'screen');
      }
      // cast, back to front
      const hop = (s: Spring) => ({ x: 0, y: Math.min(0, s.pos.y * 0.0) + s.pos.y });
      const ty = hop(this.hops.tiyu), oy = hop(this.hops.toto), jy = hop(this.hops.jarra), ny = hop(this.hops.nefi);
      const tiyuLean = ramp(t, T[11] - 0.05, T[11] + 0.1) * (1 - ramp(t, T[11] + 0.8, T[11] + 1.6)) * 0.09;
      drawTiyu(paper, { at: { x: TIYU.x, y: TIYU.y + Math.min(0, ty.y * 0.06) }, rot: tiyuLean + this.hops.tiyu.vel.y * -0.00002, sx: 1 + ty.y * 0.0002, sy: 1 - ty.y * 0.0002 }, F.tiyu, lens, t);
      drawToto(paper, { at: { x: TOTO.x, y: TOTO.y + Math.min(0, oy.y * 0.05) }, rot: 0, sx: 1 + oy.y * 0.0002, sy: 1 - oy.y * 0.0002 }, F.toto, lens, t);
      drawJarra(paper, { at: { x: JARRA.x, y: JARRA.y + Math.min(0, jy.y * 0.05) }, rot: 0, sx: 1, sy: 1 }, this.lid.pos.x + jy.y * -0.0004, F.jarra, lens);
      const stretch = envelope(t, T[8], T[8] + 0.3, T[8] + 0.7, T[8] + 1.1) * 0.08;
      drawNefi(paper, { at: { x: NEFI.x, y: NEFI.y + Math.min(0, ny.y * 0.08) }, rot: Math.sin(t * 1.3) * 0.01 * F.nefiAwake, sx: 1 - stretch * 0.5, sy: 1 + stretch }, F.nefi, F.nefiAwake, lens, t);
      const plan = kefiPlan(t);
      drawKefi(paper, this.kefi.pos, 0.62, this.kefiWing, this.kefiFlap, F.kefi, plan.point && this.kefiWing > 0.5 ? plan.point : null, lens, t);
      // falling dust and sand
      this.dust.draw((p, u) => { const g = paper.context; g.fillStyle = `rgba(226,196,140,${0.9 * (1 - u)})`; g.fillRect(p.x, p.y, p.size, p.size * 1.6); });
    });

    screenSpace(ctx);
    vignette(ctx, [20, 8, 2], 0.55, 0.5);
    this.overlays(t);
    grain(ctx, Math.round(t * 30), 0.06);
    if (t < 0.25) { ctx.fillStyle = `rgba(0,0,0,${1 - t / 0.25})`; ctx.fillRect(0, 0, W, H); }
    if (t > END - 0.5) { ctx.fillStyle = `rgba(0,0,0,${(t - END + 0.5) / 0.5})`; ctx.fillRect(0, 0, W, H); }
  }

  private beam(t: number): { at: V; r: number; a: number } | null {
    const a0 = T[1] + 0.5, a1 = T[2] + 0.2;
    if (t < a0) return null;
    const u = easeInOut(clamp((t - a0) / (a1 - a0)));
    const x = 150 + u * 780 + Math.sin(t * 2.1) * 20 * (1 - ramp(t, a1, a1 + 1));
    const settle = ramp(t, a1, a1 + 1.5);
    return { at: { x: x * (1 - settle) + 540 * settle, y: ROW_Y + Math.sin(t * 1.7) * 18 * (1 - settle) + 140 * settle }, r: 200 + settle * 330, a: ramp(t, a0, a0 + 0.2) * (0.95 - settle * 0.35) };
  }

  private drawRoom(t: number, v: View) {
    const { paper } = this;
    const g = paper.context;
    // ceiling: lapis with gold stars
    paper.piece([{ x: v.from, y: v.top }, { x: v.to, y: v.top }, { x: v.to, y: 345 }, { x: v.from, y: 345 }], C.lapisDark, { seed: 1, tear: 0, shadow: 0, texture: 0.3 });
    g.save(); g.fillStyle = C.gold;
    const r = rng(7);
    for (let k = 0; k < 46; k++) {
      const x = r() * 1180 - 50, y = 30 + r() * 290, s = 9 + r() * 6;
      g.beginPath();
      for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + (j / 10) * Math.PI * 2, rr = j % 2 ? s * 0.42 : s; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      g.fill();
    }
    g.restore();
    // khekher frieze
    paper.piece([{ x: v.from, y: 340 }, { x: v.to, y: 340 }, { x: v.to, y: 410 }, { x: v.from, y: 410 }], '#e9d6a8', { seed: 2, tear: 1.5, shadow: 6 });
    g.save();
    const cols = [C.red, C.turq, C.lapis, C.green];
    for (let k = -2; k < 40; k++) {
      const x = k * 30;
      g.fillStyle = cols[((k % 4) + 4) % 4];
      g.beginPath(); g.moveTo(x + 4, 410); g.lineTo(x + 4, 360); g.quadraticCurveTo(x + 15, 344, x + 26, 360); g.lineTo(x + 26, 410); g.fill();
      g.fillStyle = '#e9d6a8'; g.beginPath(); g.arc(x + 15, 372, 5, 0, 7); g.fill();
    }
    g.restore();
    // limestone wall
    const wall = g.createLinearGradient(0, 410, 0, FLOOR);
    wall.addColorStop(0, '#e2c693'); wall.addColorStop(1, '#c9a46c');
    paper.piece([{ x: v.from, y: 405 }, { x: v.to, y: 405 }, { x: v.to, y: FLOOR }, { x: v.from, y: FLOOR }], wall as unknown as string, { seed: 3, tear: 0, shadow: 0, texture: 0.45 });
    g.save();
    // blocks
    g.strokeStyle = 'rgba(120,80,40,0.25)'; g.lineWidth = 3;
    for (let row = 0; row < 7; row++) {
      const y = 410 + row * 146; g.beginPath(); g.moveTo(v.from, y); g.lineTo(v.to, y); g.stroke();
      for (let k = 0; k < 5; k++) { const x = (row % 2 ? 110 : 0) + k * 250; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 146); g.stroke(); }
    }
    // register lines framing the inscription
    g.fillStyle = C.lapis; g.fillRect(40, ROW_Y - 78, 1000, 6); g.fillRect(40, ROW_Y + 78, 1000, 6);
    g.fillStyle = C.red; g.fillRect(40, ROW_Y - 70, 1000, 3); g.fillRect(40, ROW_Y + 72, 1000, 3);
    g.restore();
    this.inscription(t);
    this.painting(t);
    // dado and floor
    g.save();
    g.fillStyle = '#2a1a10'; g.fillRect(v.from, FLOOR - 90, v.to - v.from, 90);
    g.fillStyle = C.red; g.fillRect(v.from, FLOOR - 90, v.to - v.from, 10);
    g.fillStyle = C.goldDark; g.fillRect(v.from, FLOOR - 76, v.to - v.from, 5);
    g.restore();
    const fl = g.createLinearGradient(0, FLOOR, 0, 1950);
    fl.addColorStop(0, '#8a6038'); fl.addColorStop(1, '#4a2e18');
    paper.piece([{ x: v.from, y: FLOOR }, { x: v.to, y: FLOOR }, { x: v.to, y: v.bottom }, { x: v.from, y: v.bottom }], fl as unknown as string, { seed: 4, tear: 0, shadow: 0, texture: 0.5 });
    g.save(); g.strokeStyle = 'rgba(30,15,5,0.4)'; g.lineWidth = 3;
    for (let k = -6; k <= 6; k++) { g.beginPath(); g.moveTo(540 + k * 120, FLOOR); g.lineTo(540 + k * 420, 1950); g.stroke(); }
    for (const y of [1500, 1610, 1760]) { g.beginPath(); g.moveTo(v.from, y); g.lineTo(v.to, y); g.stroke(); }
    // sand drifts
    g.fillStyle = 'rgba(226,190,130,0.35)';
    g.beginPath(); g.ellipse(120, FLOOR + 20, 220, 26, 0, 0, 7); g.ellipse(960, FLOOR + 30, 260, 30, 0, 0, 7); g.fill();
    g.restore();
  }

  private glyphLight(t: number, i: number): number {
    const gl = GLYPHS[i];
    if (gl.g === 'cat') return ramp(t, T[9] + 0.15, T[9] + 0.4);
    const a = wordAt(2, gl.word!);
    return ramp(t, a - 0.05, a + 0.15) * (1 - 0.5 * ramp(t, T[3] + 0.5, T[3] + 1.5));
  }

  private inscription(t: number) {
    const g = this.paper.context;
    // cartouche around the name
    const lit = ramp(t, wordAt(2, 'Nefi') - 0.05, wordAt(2, 'Nefi') + 0.2);
    g.save();
    g.strokeStyle = lit > 0 ? `rgb(${Math.round(26 + 200 * lit)},${Math.round(52 + 130 * lit)},${Math.round(116 - 60 * lit)})` : C.lapis;
    g.lineWidth = 7;
    g.beginPath(); g.roundRect(CARTOUCHE.x0, ROW_Y - 58, CARTOUCHE.x1 - CARTOUCHE.x0, 116, 58); g.stroke();
    g.beginPath(); g.moveTo(CARTOUCHE.x1 + 8, ROW_Y - 50); g.lineTo(CARTOUCHE.x1 + 8, ROW_Y + 50); g.stroke();
    g.restore();
    GLYPHS.forEach((gl, i) => {
      const l = this.glyphLight(t, i);
      if (l > 0.01) {
        g.save(); g.globalCompositeOperation = 'screen';
        const gr = g.createRadialGradient(gl.x, ROW_Y, 0, gl.x, ROW_Y, 90);
        gr.addColorStop(0, `rgba(255,214,110,${0.8 * l})`); gr.addColorStop(1, 'rgba(255,214,110,0)');
        g.fillStyle = gr; g.fillRect(gl.x - 90, ROW_Y - 90, 180, 180); g.restore();
      }
      const pop = gl.g === 'cat' ? 1 + overshoot(clamp((t - T[9] - 0.15) / 0.4)) * 0.35 * (t > T[9] ? 1 : 0) * (1 - ramp(t, T[10], T[10] + 0.5)) : 1;
      glyph(g, gl.g, { x: gl.x, y: ROW_Y }, 1.0 * pop, l);
    });
  }

  private painting(t: number) {
    const g = this.paper.context;
    const cx = 540, by = 880;
    g.save();
    // sun disc with wings
    g.fillStyle = C.red; g.beginPath(); g.arc(cx, 662, 26, 0, 7); g.fill();
    g.strokeStyle = C.gold; g.lineWidth = 4; g.stroke();
    for (const s of [-1, 1]) {
      g.fillStyle = C.turq; g.beginPath(); g.moveTo(cx + s * 26, 655); g.quadraticCurveTo(cx + s * 110, 630, cx + s * 160, 660); g.quadraticCurveTo(cx + s * 100, 676, cx + s * 26, 672); g.fill();
      g.strokeStyle = C.lapis; g.lineWidth = 2; for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(cx + s * (40 + k * 22), 660); g.lineTo(cx + s * (50 + k * 22), 672); g.stroke(); }
    }
    // water
    g.strokeStyle = C.lapis; g.lineWidth = 4;
    for (let row = 0; row < 3; row++) { g.beginPath(); for (let k = 0; k <= 26; k++) g.lineTo(330 + k * 16, by + 16 + row * 12 + (k % 2 ? -6 : 0)); g.stroke(); }
    // boat: papyrus barque with curled ends
    g.fillStyle = C.ochre; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.beginPath(); g.moveTo(350, by - 40); g.quadraticCurveTo(372, by + 6, 430, by + 8); g.lineTo(660, by + 8); g.quadraticCurveTo(718, by + 6, 735, by - 46);
    g.quadraticCurveTo(745, by - 60, 728, by - 56); g.quadraticCurveTo(700, by - 12, 650, by - 10); g.lineTo(440, by - 10); g.quadraticCurveTo(380, by - 12, 362, by - 52); g.quadraticCurveTo(346, by - 58, 350, by - 40); g.fill(); g.stroke();
    g.strokeStyle = C.red; g.lineWidth = 2; for (let k = 0; k < 10; k++) { g.beginPath(); g.moveTo(450 + k * 20, by - 8); g.lineTo(450 + k * 20, by + 6); g.stroke(); }
    // pharaoh in profile (painted, flat)
    const px = 480, py = by - 10;
    g.fillStyle = C.skinDark; g.beginPath(); g.moveTo(px - 12, py); g.lineTo(px - 8, py - 70); g.lineTo(px + 10, py - 70); g.lineTo(px + 14, py); g.fill(); // legs
    g.fillStyle = '#f4ecd8'; g.beginPath(); g.moveTo(px - 22, py - 40); g.lineTo(px + 22, py - 40); g.lineTo(px + 14, py - 78); g.lineTo(px - 12, py - 78); g.fill(); // kilt
    g.fillStyle = C.skinDark; g.beginPath(); g.moveTo(px - 16, py - 78); g.lineTo(px + 16, py - 78); g.lineTo(px + 20, py - 128); g.lineTo(px - 18, py - 128); g.fill(); // torso
    g.strokeStyle = C.skinDark; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(px + 14, py - 122); g.lineTo(px + 52, py - 104); g.lineTo(px + 78, py - 112); g.stroke(); // arm to the cat
    g.fillStyle = C.skinDark; g.beginPath(); g.ellipse(px + 4, py - 146, 17, 20, 0, 0, 7); g.fill(); // head
    g.fillStyle = C.lapis; g.beginPath(); g.moveTo(px - 18, py - 168); g.lineTo(px + 14, py - 168); g.lineTo(px + 14, py - 150); g.lineTo(px - 4, py - 146); g.lineTo(px - 22, py - 116); g.lineTo(px - 28, py - 126); g.fill(); // nemes
    g.strokeStyle = C.gold; g.lineWidth = 2; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(px - 24 + k * 2, py - 160 + k * 10); g.lineTo(px + 12, py - 160 + k * 6); g.stroke(); }
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(px + 13, py - 149, 5, 2.6, 0, 0, 7); g.fill(); g.fillStyle = C.kohl; g.beginPath(); g.arc(px + 14, py - 149, 1.8, 0, 7); g.fill();
    g.fillStyle = C.skinDark; g.beginPath(); g.moveTo(px + 20, py - 146); g.lineTo(px + 26, py - 138); g.lineTo(px + 18, py - 136); g.fill(); // nose
    // heart between them
    const hl = ramp(t, T[6] + 1.2, T[6] + 1.6);
    g.fillStyle = hl > 0 ? `rgb(${196 + 59 * hl},${64 + 20 * hl},${47 + 80 * hl})` : C.red;
    heartPath(g, { x: 560, y: py - 150 }, 15 + 4 * hl * (1 + Math.sin(t * 9) * 0.15)); g.fill();
    // the cat, sitting in profile (painted): the clue nobody reads
    const cx2 = 600, cy2 = py, catLit = ramp(t, T[9] + 0.15, T[9] + 0.4);
    if (catLit > 0) {
      g.save(); g.globalCompositeOperation = 'screen';
      const gr = g.createRadialGradient(cx2, cy2 - 40, 0, cx2, cy2 - 40, 80); gr.addColorStop(0, `rgba(255,214,110,${0.8 * catLit})`); gr.addColorStop(1, 'rgba(255,214,110,0)');
      g.fillStyle = gr; g.fillRect(cx2 - 80, cy2 - 120, 160, 160); g.restore();
    }
    catProfile(g, { x: cx2, y: cy2 }, 1.15, C.ink, C.gold);
    g.restore();
  }

  private torches(t: number) {
    const g = this.paper.context;
    for (const x of [40, 1040]) {
      g.save();
      g.fillStyle = '#3a2412'; g.fillRect(x - 10, 790, 20, 90);
      g.fillStyle = C.goldDark; g.beginPath(); g.moveTo(x - 24, 790); g.lineTo(x + 24, 790); g.lineTo(x + 14, 812); g.lineTo(x - 14, 812); g.fill();
      g.globalCompositeOperation = 'screen';
      const fl = 1 + noise1(t * 9 + x, 5) * 0.2;
      const gr = g.createRadialGradient(x, 740, 0, x, 740, 120 * fl);
      gr.addColorStop(0, 'rgba(255,190,90,0.7)'); gr.addColorStop(1, 'rgba(255,120,30,0)');
      g.fillStyle = gr; g.fillRect(x - 130, 610, 260, 260);
      g.globalCompositeOperation = 'source-over';
      for (const [col, s] of [['#ff7a1a', 1], ['#ffd25a', 0.6]] as const) {
        g.fillStyle = col; g.beginPath();
        const h = 70 * s * fl, sway = noise1(t * 6 + x, 6) * 10;
        g.moveTo(x - 20 * s, 792); g.quadraticCurveTo(x - 24 * s, 760, x + sway, 792 - h); g.quadraticCurveTo(x + 24 * s, 760, x + 20 * s, 792); g.fill();
      }
      g.restore();
    }
  }

  // ------------------------------------------------------------------ overlays (screen space)

  private overlays(t: number) {
    const ctx = this.ctx;
    // progress bar
    ctx.fillStyle = C.lapisDark; ctx.fillRect(0, 0, W, 18);
    const pg = ctx.createLinearGradient(0, 0, W, 0); pg.addColorStop(0, C.goldDark); pg.addColorStop(1, C.goldLight);
    ctx.fillStyle = pg; ctx.fillRect(0, 0, W * clamp(t / END), 18);
    // title cartouche
    const tin = overshoot(clamp((t - 0.05) / 0.45));
    ctx.save(); ctx.translate(W / 2, 150); ctx.scale(tin, tin);
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
    ctx.fillStyle = C.goldLight;
    ctx.beginPath(); ctx.roundRect(-470, -78, 920, 156, 78); ctx.fill();
    ctx.shadowColor = 'transparent';
    const tg = ctx.createLinearGradient(0, -78, 0, 78); tg.addColorStop(0, C.goldLight); tg.addColorStop(1, C.gold);
    ctx.fillStyle = tg; ctx.beginPath(); ctx.roundRect(-470, -78, 920, 156, 78); ctx.fill();
    ctx.strokeStyle = C.lapis; ctx.lineWidth = 8; ctx.beginPath(); ctx.roundRect(-458, -66, 896, 132, 66); ctx.stroke();
    ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(470, -70); ctx.lineTo(470, 70); ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillStyle = C.lapisDark;
    ctx.font = '700 62px "TeX Gyre Adventor"'; ctx.fillText('EL FARAÓN TENÍA OTRA', -6, -6);
    ctx.fillStyle = C.redDark; ctx.font = '700 italic 38px "TeX Gyre Adventor"'; ctx.fillText('…y lo pone en la pared', -6, 44);
    ctx.restore();
    // stickers
    this.sticker(t, T[1] + 0.6, T[2] - 0.2, { x: 800, y: 330 }, -0.08, 'SELLADA HACE 3.000 AÑOS', C.lapis, '#fff');
    this.sticker(t, T[3] + 0.4, T[4] - 0.1, { x: 760, y: 420 }, 0.07, 'VASO CANOPO · GUARDA LOS PULMONES', C.turqDark, '#fff', 30);
    this.sticker(t, T[9] + 0.3, T[11], { x: 540, y: 1300 }, -0.1, 'NEFI = LA GATA', C.red, '#fff', 84);
    this.sticker(t, T[10] + 0.2, T[11] - 0.05, { x: 740, y: 400 }, 0.06, 'TESTIGO: TIYU RONCA', C.lapis, '#fff', 38);
    // subtitles
    const i = L.findIndex(l => t >= l.at - 0.05 && t < l.at + l.dur + 0.35);
    if (i >= 0) this.subtitle(t, i);
  }

  private sticker(t: number, a: number, b: number, at: V, rot: number, text: string, bg: string, fg: string, size = 44) {
    if (t < a || t > b) return;
    const ctx = this.ctx, k = overshoot(clamp((t - a) / 0.35)) * (1 - ramp(t, b - 0.2, b));
    ctx.save(); ctx.translate(at.x, at.y); ctx.rotate(rot); ctx.scale(k, k);
    ctx.font = `700 ${size}px "TeX Gyre Adventor"`;
    const w = ctx.measureText(text).width + size * 1.1, h = size * 1.7;
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6;
    ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 12); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = C.goldLight; ctx.lineWidth = 5; ctx.beginPath(); ctx.roundRect(-w / 2 + 8, -h / 2 + 8, w - 16, h - 16, 8); ctx.stroke();
    ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, 2);
    ctx.restore();
  }

  private subtitle(t: number, i: number) {
    const ctx = this.ctx, l = L[i];
    const NAMES: Record<string, string> = {
      kefi: 'KEFI · el escarabajo', jarra: 'DOÑA JARRA · la cotilla', tiyu: 'LA REINA TIYU', toto: 'EL FARAÓN TOTÓ',
      nefi: t > T[9] ? 'NEFI · la gata' : '¿¿NEFI??', narrador: '',
    };
    const COLORS: Record<string, string> = { kefi: C.turq, jarra: '#b48a6e', tiyu: C.red, toto: C.gold, nefi: C.green, narrador: C.lapis };
    const shout = l.mode === 'shout', whisper = l.mode === 'whisper', narr = l.who === 'narrador';
    const pop = overshoot(clamp((t - l.at + 0.05) / 0.25));
    const ws = words(i);
    const size = narr ? 64 : shout ? 84 : 76;
    ctx.save();
    ctx.font = `${narr ? 'italic ' : ''}700 ${size}px "TeX Gyre Adventor"`;
    // wrap
    const maxW = 960, lines: { w: string; a: number; b: number; x: number; width: number }[][] = [[]];
    let lw = 0;
    const space = ctx.measureText(' ').width;
    for (const w of ws) {
      const word = w.w.toUpperCase(), width = ctx.measureText(word).width;
      if (lw + width > maxW && lines[lines.length - 1].length) { lines.push([]); lw = 0; }
      lines[lines.length - 1].push({ ...w, w: word, x: lw, width }); lw += width + space;
    }
    const lineH = size * 1.18, y0 = 1600 - ((lines.length - 1) * lineH) / 2;
    ctx.translate(W / 2, y0); ctx.scale(0.85 + 0.15 * pop, 0.85 + 0.15 * pop); ctx.translate(-W / 2, -y0);
    // speaker label
    if (NAMES[l.who]) {
      ctx.font = '700 38px "TeX Gyre Adventor"';
      const label = NAMES[l.who], lwid = ctx.measureText(label).width + 56, ly = y0 - lineH / 2 - 62;
      ctx.fillStyle = COLORS[l.who] ?? C.lapis;
      ctx.beginPath(); ctx.roundRect(W / 2 - lwid / 2, ly - 30, lwid, 60, 30); ctx.fill();
      ctx.strokeStyle = C.goldLight; ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, W / 2, ly + 2);
    }
    ctx.font = `${narr ? 'italic ' : ''}700 ${size}px "TeX Gyre Adventor"`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    lines.forEach((row, r) => {
      const rowW = row.length ? row[row.length - 1].x + row[row.length - 1].width : 0;
      const x0 = W / 2 - rowW / 2, y = y0 + r * lineH;
      for (const w of row) {
        const active = t >= w.a && t < w.b + 0.05;
        if (active) {
          ctx.fillStyle = shout ? C.red : whisper ? '#8a5fc9' : narr ? C.lapis : C.gold;
          ctx.beginPath(); ctx.roundRect(x0 + w.x - 12, y - size * 0.62, w.width + 24, size * 1.2, 14); ctx.fill();
        }
        ctx.lineJoin = 'round'; ctx.lineWidth = 14; ctx.strokeStyle = '#140c06';
        ctx.strokeText(w.w, x0 + w.x, y + 2);
        ctx.fillStyle = active ? (shout || whisper || narr ? '#fff' : C.lapisDark) : '#fff8e6';
        ctx.fillText(w.w, x0 + w.x, y + 2);
      }
    });
    ctx.restore();
  }

  // ------------------------------------------------------------------ sound

  soundtrack(sr: number): Stereo | null {
    const mix = new Mixer(this.videoLength, sr);
    mix.bus('music', { gain: 0.5, reverb: 0.25 }).bus('sfx', { gain: 0.75, reverb: 0.2 }).bus('air', { gain: 0.35, reverb: 0.4 });
    const beat = 60 / 104, e = beat / 2;
    const D = 50; // D3
    // sections where the groove plays
    const grooves: [number, number, number][] = [[T[1] - 0.05, T[4] - 0.05, 0], [T[5] - 0.05, T[8] - 0.1, 1], [T[9] + 0.3, T[11] - 0.05, 2], [T[12] - 0.1, END - 0.4, 3]];
    const riffs = [[62, -1, 58, 57, 58, -1, 57, 54, 55, -1, 54, 51, 50, -1, -1, -1], [62, 63, 66, 63, 62, -1, 58, 57, 58, 57, 54, 55, 57, -1, -1, -1]];
    for (const [a, b, kind] of grooves) {
      let n = 0;
      for (let tt = a; tt < b - 0.05; tt += e, n++) {
        const pos = n % 8;
        if (pos === 0 || pos === 4) mix.add('music', tt, voice.thump({ duration: 0.4, seed: n, from: 130, to: 52, sweep: 0.06, decay: 0.22, click: 0.3 }, sr), { gain: 0.9 });
        if (pos === 1 || pos === 3 || pos === 6) mix.add('music', tt, voice.noise({ duration: 0.12, seed: n + 5, filter: 'bandpass', freq: 2600, q: 1.2, decay: 0.05 }, sr), { gain: 0.45, pan: 0.25 });
        if (kind === 3 && tt > END - 2.6) continue;
        const riff = riffs[(Math.floor(n / 16) + kind) % 2], m = riff[n % 16];
        if (m > 0) mix.add('music', tt, instrument.harp(m, sr, { brightness: 0.6, decay: 0.45, seed: n }), { gain: 0.42, pan: -0.15 });
      }
      // drone
      mix.add('music', a, instrument.pad(D - 12, b - a, sr, { cutoff: 520, attack: 0.3, release: 0.6 }), { gain: 0.22 });
      mix.add('music', a, instrument.pad(D - 5, b - a, sr, { cutoff: 520, attack: 0.3, release: 0.6, seed: 3 }), { gain: 0.14 });
    }
    // final cadence
    mix.add('music', END - 2.4, instrument.harp(62, sr, { decay: 1.4, brightness: 0.6 }), { gain: 0.5 });
    mix.add('music', END - 2.1, instrument.harp(57, sr, { decay: 1.4, brightness: 0.6 }), { gain: 0.45 });
    mix.add('music', END - 1.8, instrument.harp(50, sr, { decay: 2, brightness: 0.5 }), { gain: 0.6 });
    mix.add('music', END - 1.8, voice.thump({ duration: 0.8, seed: 77, from: 110, to: 40, sweep: 0.1, decay: 0.5, click: 0.3 }, sr), { gain: 1 });
    // suspense before the cat
    mix.add('music', T[8] - 0.1, instrument.pad(D - 12, T[9] - T[8] + 0.4, sr, { cutoff: 400 }), { gain: 0.25 });
    for (let k = 0; k < 4; k++) mix.add('music', T[8] + k * 0.42, instrument.chime(86 + (k % 2) * 3, sr), { gain: 0.18, pan: k % 2 ? 0.4 : -0.4 });
    // reveal: hijaz glissando + sparkle
    [50, 51, 54, 55, 57, 58, 60, 62, 63, 66, 67, 69].forEach((m, k) => mix.add('music', T[9] + 0.1 + k * 0.035, instrument.harp(m, sr, { decay: 0.7, brightness: 0.7, seed: k }), { gain: 0.35 }));
    for (let k = 0; k < 3; k++) mix.add('sfx', T[9] + 0.3 + k * 0.08, voice.bell({ freq: hz(93 + k * 3), duration: 0.8, ratio: 7.1, index: 1, decay: 0.3 }, sr), { gain: 0.2 });
    // shouts: hits, dust, a gong on the hook
    for (const i of SHOUTS) {
      const at = T[i];
      mix.add('sfx', at, layer(sr, { buffer: voice.thump({ duration: 0.7, seed: i, from: 150, to: 38, sweep: 0.08, decay: 0.35, click: 0.7, tone: 0.3 }, sr) }, { buffer: voice.noise({ duration: 1.4, seed: i + 50, filter: 'bandpass', freq: 1800, q: 0.6, crackle: 0.8, attack: 0.05, decay: 0.6 }, sr), gain: 0.3, delay: 0.1 }), { gain: i === 11 ? 1.1 : 0.8 });
    }
    mix.add('sfx', T[0], voice.bell({ freq: 98, duration: 3, ratio: 1.41, index: 2.2, decay: 1.4, indexDecay: 0.5 }, sr), { gain: 0.5 });
    mix.add('sfx', T[4], voice.bell({ freq: 92, duration: 2, ratio: 1.41, index: 2, decay: 0.9, indexDecay: 0.4 }, sr), { gain: 0.35 });
    // sand pouring on Totó
    mix.add('sfx', T[11] + 0.15, voice.noise({ duration: 1.6, seed: 91, filter: 'bandpass', freq: 3000, q: 0.7, crackle: 0.9, level: (x: number) => envelope(x, 0, 0.1, 0.9, 1.6) }, sr), { gain: 0.35, pan: 0.6 });
    // flashlight click and stone grind at the start of the narration
    mix.add('sfx', T[1] + 0.45, voice.noise({ duration: 0.05, seed: 3, filter: 'highpass', freq: 3000, decay: 0.01 }, sr), { gain: 0.6 });
    mix.add('sfx', T[1] - 0.05, voice.noise({ duration: 1.2, seed: 4, filter: 'lowpass', freq: 260, crackle: 0.5, level: (x: number) => envelope(x, 0, 0.3, 0.8, 1.2) }, sr), { gain: 0.8 });
    // glyphs lighting up
    GLYPHS.forEach((gl, k) => { if (gl.word && gl.g !== 'viper' && gl.g !== 'reed') mix.add('sfx', wordAt(2, gl.word), voice.bell({ freq: hz(81 + k * 2), duration: 0.6, ratio: 3.5, index: 0.8, decay: 0.25 }, sr), { gain: 0.22 }); });
    // Tiyu snoring through the narration (the clue for the last line)
    mix.add('air', T[1], voice.noise({ duration: T[3] - T[1], seed: 12, filter: 'lowpass', freq: 380, q: 2, level: (x: number) => Math.max(0, Math.sin(x * 2.4)) ** 3 * 0.9 }, sr), { gain: 0.5, pan: -0.5 });
    // Kefi's wings: a buzz while flying
    const flyBuzz = (x: number) => { const p = kefiPlan(x); return p.fly; };
    mix.add('air', 0, voice.tone({ freq: (x: number) => 150 + Math.sin(x * 37) * 6, length: this.videoLength - 0.4, wave: 'saw', cutoff: 900, release: 0.2, seed: 5 }, sr).map((s, n) => s * flyBuzz(n / sr) * (0.6 + 0.4 * Math.sin(n / sr * 2 * Math.PI * 30))), { gain: 0.12 });
    // room tone
    mix.add('air', 0, voice.noise({ duration: this.videoLength, seed: 33, filter: 'lowpass', freq: 220, level: 0.35 }, sr), { gain: 0.3 });
    void smoothstep;
    return mix.render({ reverb: { room: 0.7, damp: 0.4, width: 1 }, ceiling: -1, fadeIn: 0.2, fadeOut: 0.5 });
  }
}

// ------------------------------------------------------------------ hieroglyphs (painted)

function heartPath(g: CanvasRenderingContext2D, c: V, s: number) {
  g.beginPath();
  g.moveTo(c.x, c.y + s * 0.9);
  g.bezierCurveTo(c.x - s * 1.4, c.y, c.x - s * 0.8, c.y - s * 1.1, c.x, c.y - s * 0.4);
  g.bezierCurveTo(c.x + s * 0.8, c.y - s * 1.1, c.x + s * 1.4, c.y, c.x, c.y + s * 0.9);
}

function catProfile(g: CanvasRenderingContext2D, c: V, s: number, ink: string, accent: string) {
  g.save(); g.translate(c.x, c.y); g.scale(s, s);
  g.fillStyle = ink;
  g.beginPath();
  g.moveTo(-18, 0); g.quadraticCurveTo(-24, -30, -10, -46); g.lineTo(-6, -62); g.lineTo(-2, -72); g.lineTo(2, -62);
  g.lineTo(8, -70); g.lineTo(10, -58); g.quadraticCurveTo(18, -52, 14, -44); g.lineTo(8, -42);
  g.quadraticCurveTo(14, -20, 14, 0); g.closePath(); g.fill();
  g.strokeStyle = ink; g.lineWidth = 5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-16, -2); g.quadraticCurveTo(-36, -2, -34, -22); g.stroke();
  g.fillStyle = accent; g.beginPath(); g.ellipse(6, -56, 2.6, 2, 0, 0, 7); g.fill();
  g.fillStyle = C.red; g.fillRect(-6, -42, 14, 3);
  g.restore();
}

function glyph(g: CanvasRenderingContext2D, kind: Glyph, c: V, s: number, lit: number) {
  const ink = lit > 0.3 ? '#1b2f74' : C.lapis;
  g.save(); g.translate(c.x, c.y); g.scale(s, s);
  g.fillStyle = ink; g.strokeStyle = ink; g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round';
  switch (kind) {
    case 'feather':
      g.beginPath(); g.moveTo(-4, 44); g.quadraticCurveTo(-24, -10, 10, -48); g.quadraticCurveTo(22, -8, 4, 44); g.closePath(); g.fill();
      g.strokeStyle = C.gold; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 42); g.quadraticCurveTo(-4, 0, 9, -44); g.stroke();
      break;
    case 'eye':
      g.lineWidth = 5; g.beginPath(); g.moveTo(-40, -2); g.quadraticCurveTo(0, -34, 40, -2); g.quadraticCurveTo(0, 22, -40, -2); g.stroke();
      g.beginPath(); g.arc(0, -4, 11, 0, 7); g.fill();
      g.beginPath(); g.moveTo(-30, -22); g.quadraticCurveTo(0, -42, 38, -24); g.stroke();
      g.beginPath(); g.moveTo(-6, 14); g.lineTo(-10, 40); g.moveTo(10, 12); g.quadraticCurveTo(26, 30, 14, 42); g.stroke();
      break;
    case 'heart':
      g.fillStyle = C.red; g.beginPath(); g.moveTo(-18, -30); g.lineTo(18, -30); g.quadraticCurveTo(34, 4, 16, 34); g.lineTo(-16, 34); g.quadraticCurveTo(-34, 4, -18, -30); g.fill();
      g.fillStyle = ink; g.fillRect(-12, -42, 24, 12); g.fillRect(-20, -46, 8, 10); g.fillRect(12, -46, 8, 10);
      break;
    case 'sun':
      g.fillStyle = C.red; g.beginPath(); g.arc(0, 0, 30, 0, 7); g.fill();
      g.fillStyle = ink; g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill();
      g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 30, 0, 7); g.stroke();
      break;
    case 'water':
      g.lineWidth = 5; g.beginPath(); for (let k = 0; k <= 8; k++) g.lineTo(-32 + k * 8, (k % 2 ? -8 : 8)); g.stroke();
      break;
    case 'viper':
      g.lineWidth = 7; g.beginPath(); g.moveTo(-36, 20); g.quadraticCurveTo(-10, 30, 6, 18); g.quadraticCurveTo(24, 4, 18, -14); g.stroke();
      g.beginPath(); g.ellipse(22, -20, 14, 9, -0.4, 0, 7); g.fill();
      g.beginPath(); g.moveTo(16, -28); g.lineTo(10, -40); g.moveTo(26, -28); g.lineTo(28, -40); g.stroke();
      break;
    case 'reed':
      g.lineWidth = 6; g.beginPath(); g.moveTo(-2, 44); g.lineTo(-2, -20); g.stroke();
      g.beginPath(); g.moveTo(-2, -20); g.quadraticCurveTo(-18, -38, 2, -50); g.quadraticCurveTo(14, -36, -2, -20); g.fill();
      g.beginPath(); g.moveTo(-2, 8); g.lineTo(14, -6); g.stroke();
      break;
    case 'cat':
      catProfile(g, { x: 0, y: 44 }, 1.2, ink, C.gold);
      break;
  }
  g.restore();
}
