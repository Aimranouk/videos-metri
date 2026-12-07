import { type Paper, clamp, hash, noise1 } from '../../src';

type V = { x: number; y: number };

/** A damped scalar spring (tilt, hop, squash). */
export class Sp {
  v = 0;
  constructor(public x: number, private readonly k: number, private readonly c: number) {}
  step(target: number, dt: number): void {
    this.v += (this.k * (target - this.x) - this.c * this.v) * dt;
    this.x += this.v * dt;
  }
}

export type Kind = 'tilde' | 'enci' | 'atlas' | 'rosa' | 'dicc' | 'novel' | 'plain';

export interface BookSpec {
  name: string;
  kind: Kind;
  /** Centre of the bottom edge on the shelf. */
  x: number;
  base: number;
  w: number;
  h: number;
  color: string;
  dark: string;
  light: string;
  seed: number;
  /** Resting lean (rad, + leans right) and the pivot side (-1 bottom-left, 0 centre, 1 bottom-right). */
  lean?: number;
  pivot?: number;
  /** Face centre measured down from the top edge. */
  faceY?: number;
  iris?: string;
}

/** Everything the scene tells a book each step. */
export interface BookState {
  talk: number;        // mouth open 0…1
  look: V;             // world point the eyes follow
  shock: number;       // 0…1 wide eyes, raised brows
  sleep: number;       // 0…1 closed lids
  blush: number;
  sweat: number;
  angry: number;
  smug: number;
}

const rr = (x0: number, y0: number, x1: number, y1: number, r: number): V[] => {
  const pts: V[] = [];
  const corner = (cx: number, cy: number, a0: number) => {
    for (let i = 0; i <= 4; i++) { const a = a0 + (i / 4) * (Math.PI / 2); pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }); }
  };
  corner(x1 - r, y0 + r, -Math.PI / 2);
  corner(x1 - r, y1 - r, 0);
  corner(x0 + r, y1 - r, Math.PI / 2);
  corner(x0 + r, y0 + r, Math.PI);
  return pts;
};

export class Book {
  readonly tilt: Sp;
  readonly hop = new Sp(0, 420, 22);
  readonly squash = new Sp(0, 500, 18);
  readonly lean2 = new Sp(0, 90, 12);
  st: BookState = { talk: 0, look: { x: 540, y: 900 }, shock: 0, sleep: 0, blush: 0, sweat: 0, angry: 0, smug: 0 };
  /** Width can animate (the encyclopedia deflates). */
  w: number;
  extraLean = 0;
  hidden = false;

  constructor(readonly s: BookSpec) {
    this.tilt = new Sp(s.lean ?? 0, 260, 16);
    this.w = s.w;
  }

  kick(up: number, sq = 0.12): void { this.hop.v -= up; this.squash.v += sq * 30; }
  nudge(v: number): void { this.tilt.v += v; }

  update(dt: number, t: number): void {
    const wob = this.st.talk > 0.02 ? noise1(t * 3.1, this.s.seed) * 0.035 : 0;
    this.tilt.step((this.s.lean ?? 0) + this.extraLean + wob + this.lean2.x, dt);
    this.lean2.step(0, dt);
    this.hop.step(0, dt);
    if (this.hop.x > 0) { this.hop.x = 0; if (this.hop.v > 40) { this.squash.v += this.hop.v * 0.004; } this.hop.v = 0; }
    this.squash.step(0, dt);
  }

  /** Local → world (for placing effects on the book). */
  toWorld(lx: number, ly: number): V {
    const piv = (this.s.pivot ?? 0) * this.w / 2, a = this.tilt.x;
    const sx = 1 + this.squash.x * 0.6, sy = 1 - this.squash.x;
    const x = (lx - piv) * sx, y = ly * sy;
    return { x: this.s.x + piv + x * Math.cos(a) - y * Math.sin(a), y: this.s.base + this.hop.x + x * Math.sin(a) + y * Math.cos(a) };
  }

  get top(): V { return this.toWorld(0, -this.s.h); }
  get face(): V { return this.toWorld(0, -this.s.h + (this.s.faceY ?? 90)); }

  draw(paper: Paper, t: number, light: number): void {
    if (this.hidden) return;
    const s = this.s, w = this.w, h = s.h, ctx = paper.context;
    const piv = (s.pivot ?? 0) * w / 2;
    ctx.save();
    ctx.translate(s.x + piv, s.base + this.hop.x);
    ctx.rotate(this.tilt.x);
    ctx.scale(1 + this.squash.x * 0.6, 1 - this.squash.x);
    ctx.translate(-piv, 0);
    this.extrasBehind(paper, t);
    const body = s.kind === 'enci' ? this.bulgy(w, h) : rr(-w / 2, -h, w / 2, 0, s.kind === 'novel' || s.kind === 'rosa' || s.kind === 'tilde' ? 5 : 10);
    paper.sheet({ shadow: 12, rim: { color: s.light, width: 4 * light }, shade: { color: 'rgba(12,6,24,0.42)', width: 16 }, texture: 0.34 }, () => {
      paper.piece(body, s.color, { seed: s.seed, tear: 1.6 });
      if (s.kind === 'enci') {
        // grey bun on top
        paper.blob([{ x: -26, y: -h - 6 }, { x: -20, y: -h - 34 }, { x: 0, y: -h - 44 }, { x: 22, y: -h - 32 }, { x: 26, y: -h - 4 }], '#b9b3ad', { seed: s.seed + 7 });
      }
      paper.inside(() => this.markings(paper, t));
    });
    this.extrasFront(paper, t);
    ctx.restore();
  }

  private bulgy(w: number, h: number): V[] {
    const pts: V[] = [], b = Math.max(0, (w - 120) * 0.16);
    for (let i = 0; i <= 12; i++) { const u = i / 12; pts.push({ x: w / 2 + Math.sin(u * Math.PI) * b, y: -h + u * h }); }
    for (let i = 0; i <= 12; i++) { const u = i / 12; pts.push({ x: -w / 2 - Math.sin(u * Math.PI) * b, y: -u * h }); }
    // round the top corners a bit
    return pts;
  }

  private extrasBehind(paper: Paper, t: number): void {
    const s = this.s, w = this.w, h = s.h;
    if (s.kind === 'enci' && w > 130) {
      // pink page edges poking out of the top: the clue, there from the first frame
      const n = Math.round((w - 120) / 9);
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + 16 + (i / Math.max(1, n - 1)) * (w - 36), hh = 14 + hash(i * 7.3) * 18;
        paper.piece([{ x: x - 9, y: -h + 10 }, { x: x - 8, y: -h - hh }, { x: x + 8, y: -h - hh - 3 }, { x: x + 9, y: -h + 10 }], i % 2 ? '#ff6fa6' : '#ff9cc4', { seed: 900 + i, shadow: 3, tear: 1 });
      }
    }
    if (s.kind === 'tilde') {
      // ribbon bookmark sticking out of the top, swaying
      const sw = Math.sin(t * 2.3) * 6 + this.tilt.v * -8;
      const pts = [{ x: 18, y: -h + 6 }, { x: 22 + sw * 0.4, y: -h - 26 }, { x: 30 + sw, y: -h - 52 }];
      paper.tube(pts, 9, 9, '#ff5a4e', { seed: s.seed + 3, shadow: 4, tear: 0.6 });
    }
  }

  private extrasFront(_paper: Paper, _t: number): void {}

  private markings(paper: Paper, t: number): void {
    const s = this.s, w = this.w, h = s.h, g = paper.context;
    const band = (y: number, hh: number, c: string) => { g.fillStyle = c; g.fillRect(-w / 2 - 30, y, w + 60, hh); };
    // light falloff down the spine
    const grad = g.createLinearGradient(0, -h, 0, 0);
    grad.addColorStop(0, 'rgba(255,240,220,0.10)'); grad.addColorStop(1, 'rgba(10,5,20,0.22)');
    g.fillStyle = grad; g.fillRect(-w / 2 - 30, -h - 60, w + 60, h + 60);
    const gold = '#e2b24a', gold2 = '#9d7425';
    if (s.kind === 'enci') {
      band(-h + 24, 7, gold); band(-h + 36, 3, gold);
      band(-h * 0.36, 6, gold); band(-h * 0.36 + 12, 3, gold);
      band(-34, 3, gold); band(-26, 7, gold);
      // label TOMO P
      const ly = -h * 0.36 - 120;
      g.fillStyle = '#1c1214'; g.fillRect(-48, ly, 96, 100);
      g.strokeStyle = gold; g.lineWidth = 3; g.strokeRect(-42, ly + 6, 84, 88);
      g.fillStyle = gold; g.textAlign = 'center';
      g.font = '700 17px "Courier 10 Pitch", monospace'; g.fillText('TOMO', 0, ly + 30);
      g.font = '900 58px "Noto Serif CJK JP", serif'; g.fillText('P', 0, ly + 86);
      g.font = '700 14px "Courier 10 Pitch", monospace'; g.fillText('ENCICLOPEDIA', 0, -48);
    } else if (s.kind === 'atlas') {
      band(-h + 22, 6, gold); band(-30, 6, gold);
      const cy = -h * 0.42, r = 46;
      g.strokeStyle = gold; g.lineWidth = 4; g.beginPath(); g.arc(0, cy, r, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 2.5;
      for (const k of [-0.6, 0, 0.6]) { g.beginPath(); g.ellipse(0, cy, r * Math.abs(Math.cos(k * 1.4)) + 1, r, 0, 0, Math.PI * 2); g.stroke(); }
      for (const k of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(-r * Math.cos(Math.asin(k)), cy + k * r); g.lineTo(r * Math.cos(Math.asin(k)), cy + k * r); g.stroke(); }
      g.fillStyle = gold; g.textAlign = 'center'; g.font = '900 34px "Noto Serif CJK JP", serif'; g.fillText('ATLAS', 0, -h * 0.42 + 100);
      g.font = '700 15px "Courier 10 Pitch", monospace'; g.fillText('DEL MUNDO', 0, -h * 0.42 + 122);
    } else if (s.kind === 'dicc') {
      band(-h + 20, 7, gold); band(-h + 32, 3, gold); band(-36, 3, gold); band(-28, 7, gold);
      const ly = -h * 0.46;
      g.fillStyle = '#7a1f2e'; g.fillRect(-w / 2 + 18, ly, w - 36, 74);
      g.strokeStyle = gold; g.lineWidth = 2.5; g.strokeRect(-w / 2 + 24, ly + 6, w - 48, 62);
      g.fillStyle = gold; g.textAlign = 'center'; g.font = '900 27px "Noto Serif CJK JP", serif'; g.fillText('DICCIONARIO', 0, ly + 44);
      g.font = '700 15px "Courier 10 Pitch", monospace'; g.fillText('DE LA LENGUA', 0, ly + 62);
      g.font = '900 40px "Noto Serif CJK JP", serif'; g.fillText('A–Z', 0, ly + 140);
    } else if (s.kind === 'rosa') {
      g.fillStyle = '#ffd1e1'; g.fillRect(-w / 2 - 20, -h + 14, w + 40, 4); g.fillRect(-w / 2 - 20, -22, w + 40, 4);
      g.save(); g.translate(8, -h * 0.4); g.rotate(-Math.PI / 2);
      g.fillStyle = '#fff3f7'; g.textAlign = 'center'; g.font = 'italic 700 30px "Lora", serif'; g.fillText('Rosa Pasión', 0, 0);
      g.restore();
      heart(g, 0, -34, 14, '#c9184a');
    } else if (s.kind === 'tilde') {
      g.fillStyle = '#ff7a59'; g.beginPath(); g.arc(0, -70, 26, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '900 11px "Inter", sans-serif'; g.fillText('JUVENIL', 0, -66);
      g.save(); g.translate(6, -h * 0.36); g.rotate(-Math.PI / 2);
      g.fillStyle = '#0d3b34'; g.textAlign = 'center'; g.font = '900 26px "Archivo Black", sans-serif'; g.fillText('TILDE', 0, 0);
      g.restore();
    } else if (s.kind === 'novel') {
      g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(-w / 2 - 20, -h + 16, w + 40, 3); g.fillRect(-w / 2 - 20, -24, w + 40, 3);
      heart(g, 0, -h * 0.25, 10, 'rgba(255,255,255,0.7)');
      g.fillStyle = 'rgba(255,255,255,0.55)';
      for (let i = 0; i < 5; i++) g.fillRect(-4, -h * 0.75 + i * 26, 8, 16);
    } else if (s.kind === 'plain') {
      band(-h + 18, 5, gold2); band(-26, 5, gold2);
      g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(-w / 2 + 8, -h * 0.62, w - 16, 54);
      g.fillStyle = gold2; for (let i = 0; i < 3; i++) g.fillRect(-w / 2 + 14, -h * 0.62 + 12 + i * 13, (w - 28) * (0.6 + 0.4 * hash(s.seed + i)), 4);
    }
    if (s.kind !== 'novel' && s.kind !== 'plain') this.drawFace(g, t);
  }

  private drawFace(g: CanvasRenderingContext2D, t: number): void {
    const s = this.s, st = this.st, w = this.w, h = s.h;
    const fy = -h + (s.faceY ?? 90);
    const er = Math.min(w * 0.17, s.kind === 'tilde' ? 17 : 21) * (1 + st.shock * 0.18);
    const ex = Math.max(er * 1.25, Math.min(w * 0.22, 40));
    // eyes look toward the target (in world): approximate with the book's position
    const me = this.face, dx = st.look.x - me.x, dy = st.look.y - me.y, d = Math.hypot(dx, dy) || 1;
    const lx = (dx / d) * er * 0.38, ly = (dy / d) * er * 0.3;
    const bl = blinkAt(t, s.seed);
    const lid = clamp(Math.max(st.sleep, bl, st.smug * 0.45 + st.angry * 0.3));
    for (const side of [-1, 1]) {
      const cx = side * ex, cy = fy;
      // socket shadow
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(cx, cy + 2, er * 1.12, er * 1.3, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fffaf0'; g.beginPath(); g.ellipse(cx, cy, er, er * 1.22, 0, 0, Math.PI * 2); g.fill();
      g.save(); g.beginPath(); g.ellipse(cx, cy, er, er * 1.22, 0, 0, Math.PI * 2); g.clip();
      const ir = er * (0.66 - st.shock * 0.16);
      g.fillStyle = shadeOf(s.iris ?? '#3a6ea5'); g.beginPath(); g.arc(cx + lx, cy + ly, ir, 0, Math.PI * 2); g.fill();
      g.fillStyle = s.iris ?? '#3a6ea5'; g.beginPath(); g.arc(cx + lx, cy + ly + ir * 0.15, ir * 0.78, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#120a14'; g.beginPath(); g.arc(cx + lx, cy + ly, ir * 0.45, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + lx - ir * 0.32, cy + ly - ir * 0.34, ir * 0.26, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(cx + lx + ir * 0.3, cy + ly + ir * 0.3, ir * 0.11, 0, Math.PI * 2); g.fill();
      // lid
      if (lid > 0.02) {
        g.fillStyle = s.dark; g.fillRect(cx - er - 2, cy - er * 1.3, er * 2 + 4, er * 2.6 * lid);
        g.strokeStyle = '#140a10'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(cx - er, cy - er * 1.3 + er * 2.6 * lid); g.lineTo(cx + er, cy - er * 1.3 + er * 2.6 * lid); g.stroke();
      }
      g.restore();
      g.strokeStyle = '#140a10'; g.lineWidth = 2.6; g.beginPath(); g.ellipse(cx, cy, er, er * 1.22, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
      if (s.kind === 'rosa') {
        g.lineWidth = 2.4;
        for (let k = 0; k < 3; k++) { const a = Math.PI * (1.2 + k * 0.15) + (side < 0 ? -0.1 : 0.1); g.beginPath(); g.moveTo(cx + Math.cos(a) * er, cy + Math.sin(a) * er * 1.22); g.lineTo(cx + Math.cos(a) * er * 1.5, cy + Math.sin(a) * er * 1.6); g.stroke(); }
      }
      // brows
      const raise = st.shock * er * 0.5 - st.angry * er * 0.2;
      const tiltB = (st.angry * 0.45 - st.shock * 0.1 + st.sweat * -0.3) * side;
      const by = cy - er * 1.55 - raise;
      if (s.kind === 'dicc' || s.kind === 'atlas') {
        g.fillStyle = s.kind === 'dicc' ? '#f4efe6' : '#3a2416';
        g.save(); g.translate(cx, by); g.rotate(tiltB);
        g.beginPath(); g.ellipse(0, 0, er * 1.25, er * 0.42, 0, 0, Math.PI * 2); g.fill();
        for (let k = -2; k <= 2; k++) { g.beginPath(); g.ellipse(k * er * 0.45, -er * 0.25, er * 0.3, er * 0.25, k * 0.3, 0, Math.PI * 2); g.fill(); }
        g.restore();
      } else {
        g.strokeStyle = '#1a0f12'; g.lineWidth = s.kind === 'enci' ? 3.5 : 4.5; g.lineCap = 'round';
        g.beginPath(); g.moveTo(cx - er * 0.9, by + Math.sin(tiltB) * er * 0.9 * -1 * 1); g.quadraticCurveTo(cx, by - er * 0.35, cx + er * 0.9, by + Math.sin(tiltB) * er * 0.9); g.stroke();
      }
      if (s.kind === 'enci') {
        g.strokeStyle = '#e2b24a'; g.lineWidth = 3.5; g.beginPath(); g.arc(cx, cy, er * 1.32, 0, Math.PI * 2); g.stroke();
      }
    }
    if (s.kind === 'enci') { g.strokeStyle = '#e2b24a'; g.lineWidth = 3; g.beginPath(); g.moveTo(-ex + er * 1.32, fy); g.quadraticCurveTo(0, fy - 6, ex - er * 1.32, fy); g.stroke(); }
    // cheeks / blush
    const bl2 = Math.max(st.blush, s.kind === 'rosa' ? 0.35 : s.kind === 'tilde' ? 0.25 : 0);
    if (bl2 > 0) { g.fillStyle = `rgba(255,70,110,${0.45 * bl2})`; for (const side of [-1, 1]) { g.beginPath(); g.ellipse(side * (ex + er * 0.4), fy + er * 1.6, er * 0.75, er * 0.42, 0, 0, Math.PI * 2); g.fill(); } }
    // mouth
    const my = fy + er * 2.25, mw = Math.min(w * 0.2, 30);
    const open = Math.max(st.talk, st.shock * 0.6);
    if (s.kind === 'dicc' || s.kind === 'atlas') {
      if (open > 0.05) { g.fillStyle = '#3a0d14'; g.beginPath(); g.ellipse(0, my + 6, mw * 0.8, 4 + open * 14, 0, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = s.kind === 'dicc' ? '#f4efe6' : '#3a2416';
      const mx = mw * 1.7;
      g.beginPath(); g.moveTo(0, my - 8);
      g.bezierCurveTo(mx * 0.5, my - 16, mx, my - 4, mx * 1.05, my + 12);
      g.bezierCurveTo(mx * 0.7, my + 4, mx * 0.3, my + 2, 0, my + 2);
      g.bezierCurveTo(-mx * 0.3, my + 2, -mx * 0.7, my + 4, -mx * 1.05, my + 12);
      g.bezierCurveTo(-mx, my - 4, -mx * 0.5, my - 16, 0, my - 8); g.fill();
    } else if (open > 0.05) {
      g.fillStyle = '#3a0d14'; g.beginPath(); g.ellipse(0, my, mw * (0.7 + st.shock * 0.1), 3 + open * 15, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ff7b93'; g.beginPath(); g.ellipse(0, my + 2 + open * 8, mw * 0.45, 2 + open * 5, 0, 0, Math.PI); g.fill();
      if (s.kind === 'rosa') { g.strokeStyle = '#d0103a'; g.lineWidth = 4; g.beginPath(); g.ellipse(0, my, mw * 0.75, 4 + open * 15, 0, 0, Math.PI * 2); g.stroke(); }
    } else {
      g.strokeStyle = s.kind === 'rosa' ? '#d0103a' : '#1a0f12'; g.lineWidth = s.kind === 'rosa' ? 5 : 3.5; g.lineCap = 'round';
      const smile = st.sweat > 0.3 ? -5 : st.angry > 0.3 ? -4 : 7 + st.smug * 4;
      g.beginPath(); g.moveTo(-mw * 0.6, my); g.quadraticCurveTo(0, my + smile, mw * 0.6, my - st.smug * 4); g.stroke();
    }
    if (st.sweat > 0.05) {
      const k = (t * 0.9) % 1, sx = ex + er * 1.3, sy = fy - er + k * er * 3;
      g.fillStyle = `rgba(160,220,255,${0.9 * st.sweat})`;
      g.beginPath(); g.moveTo(sx, sy - 14); g.quadraticCurveTo(sx + 9, sy + 2, sx, sy + 8); g.quadraticCurveTo(sx - 9, sy + 2, sx, sy - 14); g.fill();
    }
  }
}

export function heart(g: CanvasRenderingContext2D, x: number, y: number, r: number, c: string): void {
  g.fillStyle = c; g.beginPath(); g.moveTo(x, y + r);
  g.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.7, y - r * 1.3, x, y - r * 0.45);
  g.bezierCurveTo(x + r * 0.7, y - r * 1.3, x + r * 1.6, y - r * 0.2, x, y + r); g.fill();
}

function shadeOf(c: string): string {
  const n = parseInt(c.slice(1), 16), r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
  return `rgb(${r * 0.45 | 0},${gg * 0.45 | 0},${b * 0.45 | 0})`;
}

function blinkAt(t: number, seed: number): number {
  const period = 3.1 + hash(seed) * 1.7, ph = (t + hash(seed * 3) * period) % period;
  return ph < 0.14 ? Math.sin((ph / 0.14) * Math.PI) : 0;
}
