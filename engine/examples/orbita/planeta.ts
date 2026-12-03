import { type Paper, Spring, type V, circlePoly, clamp, ik, noise1 } from '../../src';

export type Kind = 'luna' | 'marte' | 'venus' | 'tierra' | 'saturno';
export type Mood = 'calm' | 'talk' | 'shout' | 'whisper' | 'shock' | 'blush' | 'angry' | 'smug';

export interface Look {
  kind: Kind;
  r: number;
  base: string;
  hi: string;
  lo: string;
  rim: string;
  seed: number;
}

const INK = '#1a1446';
const PINK = '#ff4fa0';

/** A planet with a face and two little paper arms, driven by springs and a mood. */
export class Planet {
  /** Where the body is drawn this frame (home + offsets the scene adds). */
  pos: V;
  /** Extra offset the scene sets (an orbit, a lean). */
  offset: V = { x: 0, y: 0 };
  mood: Mood = 'calm';
  talk = 0;
  look: V = { x: 0, y: 0 };
  /** Surface rotation (rad-ish), features slide with it. */
  spin = 0;
  heat = 0;
  readonly bob = new Spring({ x: 0, y: 0 }, 70, 9);
  readonly squash = new Spring({ x: 0, y: 0 }, 260, 11);
  readonly eye = new Spring({ x: 0, y: 0 }, 90, 14);
  readonly handL: Spring;
  readonly handR: Spring;
  readonly blushS = new Spring({ x: 0, y: 0 }, 40, 12);
  readonly brow = new Spring({ x: 0, y: 0 }, 120, 14);
  private t = 0;

  constructor(readonly home: V, readonly L: Look) {
    this.pos = { ...home };
    const r = L.r;
    this.handL = new Spring({ x: -r * 1.15, y: r * 0.55 }, 90, 11);
    this.handR = new Spring({ x: r * 1.15, y: r * 0.55 }, 90, 11);
  }

  get r(): number { return this.L.r; }

  /** Startle: a squash kick and a jump. */
  kick(amount = 1): void {
    this.squash.vel.x += 6 * amount;
    this.bob.vel.y -= 260 * amount;
  }

  update(dt: number, t: number): void {
    this.t = t;
    const r = this.r, m = this.mood, s = this.L.seed;
    // idle float
    const idle = { x: noise1(t * 0.4, s) * r * 0.05, y: Math.sin(t * 1.6 + s) * r * 0.05 };
    if (m === 'shout') { idle.y -= r * 0.06; idle.x += noise1(t * 30, s + 3) * r * 0.035; }
    this.bob.step(idle, dt);
    const sq = m === 'shout' ? -0.06 + 0.05 * Math.sin(t * 25) : m === 'shock' ? -0.08 : m === 'whisper' ? 0.04 : this.talk * 0.035;
    this.squash.step({ x: sq, y: 0 }, dt);
    this.eye.step({ x: clamp(this.look.x, -1, 1), y: clamp(this.look.y, -1, 1) }, dt);
    const blush = m === 'blush' ? 1 : this.heat * 0.7;
    this.blushS.step({ x: blush, y: 0 }, dt);
    const browT = m === 'shout' || m === 'angry' ? -1 : m === 'shock' ? 1 : m === 'smug' || m === 'whisper' ? 0.45 : m === 'blush' ? 0.6 : 0;
    this.brow.step({ x: browT, y: 0 }, dt);

    // hands (local to the center)
    const sw = Math.sin(t * 2.3 + s) * r * 0.06;
    let L: V = { x: -r * 1.18, y: r * 0.5 + sw }, R: V = { x: r * 1.18, y: r * 0.5 - sw };
    if (m === 'talk') { R = { x: r * 1.25, y: r * 0.05 + Math.sin(t * 7) * r * 0.18 }; }
    if (m === 'shout' || m === 'angry') { L = { x: -r * 1.05, y: -r * 0.95 + Math.sin(t * 18) * r * 0.08 }; R = { x: r * 1.05, y: -r * 0.95 - Math.sin(t * 18) * r * 0.08 }; }
    if (m === 'shock') { L = { x: -r * 0.55, y: r * 0.32 }; R = { x: r * 0.55, y: r * 0.32 }; }
    if (m === 'whisper') { R = { x: r * 0.62, y: r * 0.28 }; }
    if (m === 'blush') { L = { x: -r * 0.5, y: r * 0.05 }; R = { x: r * 0.5, y: r * 0.05 }; }
    if (m === 'smug') { L = { x: -r * 1.05, y: r * 0.62 }; R = { x: r * 1.1, y: r * 0.62 }; }
    this.handL.step(L, dt);
    this.handR.step(R, dt);
    this.bob.step(idle, 0);
    this.pos = { x: this.home.x + this.offset.x + this.bob.pos.x, y: this.home.y + this.offset.y + this.bob.pos.y };
  }

  /** Map a local point (unit = px around the center) through squash. */
  private P(lx: number, ly: number): V {
    const q = this.squash.pos.x;
    return { x: this.pos.x + lx * (1 + q), y: this.pos.y + ly * (1 - q) };
  }

  private arm(paper: Paper, side: -1 | 1, tone: string): void {
    const r = this.r, hand = side < 0 ? this.handL.pos : this.handR.pos;
    const sh = this.P(side * r * 0.82, r * 0.22);
    const hp = this.P(hand.x, hand.y);
    const l = Math.max(r * 0.42, 26);
    const el = ik(sh, hp, l, l, side, 1.3);
    paper.tube([sh, el, hp], Math.max(r * 0.15, 11), Math.max(r * 0.12, 9), tone, { seed: this.L.seed * 10 + side + 5, tear: 1.4 });
    paper.piece(circlePoly(hp, Math.max(r * 0.13, 10), 12), tone, { seed: this.L.seed * 10 + side + 8, tear: 1.2 });
  }

  draw(paper: Paper, lens: number): void {
    const { L } = this, r = this.r;
    paper.sheet({ shadow: 16, rim: { color: L.rim, width: 6 * lens }, shade: { color: 'rgba(26,12,70,0.38)', width: r * 0.3 }, texture: 0.55, anchor: this.home }, () => {
      this.arm(paper, -1, L.lo);
      this.arm(paper, 1, L.lo);
      if (L.kind === 'venus') this.venusHair(paper);
      paper.piece(this.bodyPoly(), L.base, { seed: L.seed, tear: 2 });
      paper.inside(() => {
        this.surface(paper);
        this.face(paper, lens);
      });
    });
  }

  bodyPoly(): V[] {
    const r = this.r, out: V[] = [];
    for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; out.push(this.P(Math.cos(a) * r, Math.sin(a) * r)); }
    return out;
  }

  private venusHair(paper: Paper): void {
    const r = this.r;
    const puffs: [number, number, number][] = [[-0.75, -0.62, 0.42], [-0.35, -0.95, 0.46], [0.12, -1.05, 0.48], [0.58, -0.88, 0.42], [0.92, -0.5, 0.34], [-1.0, -0.2, 0.3]];
    puffs.forEach(([x, y, s], i) => {
      const w = Math.sin(this.t * 1.3 + i) * r * 0.02;
      paper.piece(circlePoly(this.P(x * r + w, y * r), s * r, 20), '#fff1cf', { seed: 900 + i, tear: 2.5 });
    });
  }

  private surface(paper: Paper): void {
    const { L } = this, r = this.r, ctx = paper.context, sp = this.spin;
    const wrap = (u: number) => ((u % 2) + 2) % 2 - 1; // −1…1
    if (L.kind === 'saturno') {
      const bands: [number, number, string][] = [[-0.78, 0.16, '#f6e2b0'], [-0.5, 0.12, '#c98a45'], [-0.22, 0.1, '#f2d39a'], [0.06, 0.16, '#b8743a'], [0.36, 0.1, '#f3dca5'], [0.6, 0.14, '#d2a060']];
      for (const [y, h, col] of bands) {
        const pts: V[] = [];
        for (let i = 0; i <= 16; i++) { const u = i / 16 * 2 - 1; pts.push(this.P(u * r * 1.1, (y + Math.sin(u * 3 + sp * 2 + y * 9) * 0.02) * r)); }
        for (let i = 16; i >= 0; i--) { const u = i / 16 * 2 - 1; pts.push(this.P(u * r * 1.1, (y + h + Math.sin(u * 3 + sp * 2 + y * 7) * 0.02) * r)); }
        paper.piece(pts, col, { seed: L.seed + Math.round(y * 100), tear: 1.5 });
      }
      // the storm, a little rosy spot
      const sx = wrap(sp * 0.3 + 0.3) * r * 1.1;
      paper.piece(circlePoly(this.P(sx, r * 0.45), r * 0.11, 14, r * 0.17), '#e7935f', { seed: L.seed + 77, tear: 1 });
    }
    if (L.kind === 'marte') {
      const spots: [number, number, number][] = [[-0.5, 0.2, 0.32], [0.3, 0.45, 0.25], [0.6, -0.1, 0.2], [-0.1, 0.65, 0.22], [1.2, 0.3, 0.3], [-1.3, 0.4, 0.24]];
      spots.forEach(([x, y, s], i) => {
        const px = wrap((x + sp * 0.25) / 1.4 + 1) * 1.4 * r;
        paper.piece(circlePoly(this.P(px, y * r), s * r, 16, s * r * 1.5), '#a8352a', { seed: L.seed + i * 7, tear: 3 });
      });
      // polar cap, worn like a beret
      paper.piece(circlePoly(this.P(-r * 0.05, -r * 0.98), r * 0.36, 18, r * 0.62), '#fff3dc', { seed: L.seed + 61, tear: 3 });
    }
    if (L.kind === 'venus') {
      for (let k = 0; k < 4; k++) {
        const pts: V[] = [];
        const y0 = -0.35 + k * 0.32;
        for (let i = 0; i <= 18; i++) { const u = i / 18 * 2 - 1; pts.push(this.P(u * r * 1.05, (y0 + Math.sin(u * 4 + sp * 3 + k) * 0.06) * r)); }
        ctx.strokeStyle = k % 2 ? 'rgba(255,240,200,0.55)' : 'rgba(214,140,60,0.35)';
        ctx.lineWidth = r * 0.07; ctx.lineCap = 'round';
        ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
      }
    }
    if (L.kind === 'tierra') {
      const lands: [number, number, number, number][] = [[-0.55, -0.35, 0.38, 0.28], [0.35, 0.3, 0.32, 0.42], [-0.2, 0.62, 0.3, 0.16], [1.0, -0.4, 0.3, 0.22], [-1.1, 0.35, 0.35, 0.3]];
      lands.forEach(([x, y, w, h], i) => {
        const px = wrap((x + sp * 0.25) / 1.5 + 1) * 1.5 * r;
        const poly = circlePoly(this.P(px, y * r), h * r, 18, w * r).map((p, j) => ({ x: p.x + Math.sin(j * 1.7 + i) * r * 0.05, y: p.y + Math.cos(j * 2.3 + i) * r * 0.04 }));
        paper.piece(poly, '#5fbf6a', { seed: L.seed + i * 11, tear: 3 });
        paper.piece(circlePoly(this.P(px - w * r * 0.25, y * r - h * r * 0.2), h * r * 0.45, 10, w * r * 0.4), '#e6d27a', { seed: L.seed + i * 13, tear: 2 });
      });
      for (let k = 0; k < 3; k++) {
        const px = wrap((k * 0.7 - 0.6 + sp * 0.4) / 1.4 + 1) * 1.4 * r;
        paper.piece(circlePoly(this.P(px, (-0.65 + k * 0.55) * r), r * 0.06, 10, r * 0.3), 'rgba(255,255,255,0.85)', { seed: L.seed + 40 + k, tear: 2 });
      }
    }
    if (L.kind === 'luna') {
      const craters: [number, number, number][] = [[-0.5, -0.4, 0.2], [0.45, 0.5, 0.17], [-0.3, 0.55, 0.12], [0.6, -0.3, 0.13], [0.0, -0.75, 0.1], [-0.75, 0.15, 0.1]];
      craters.forEach(([x, y, s], i) => {
        const p = this.P(x * r, y * r);
        paper.piece(circlePoly(p, s * r, 14), L.lo, { seed: L.seed + i * 5, tear: 1.5 });
        paper.piece(circlePoly({ x: p.x + s * r * 0.2, y: p.y + s * r * 0.2 }, s * r * 0.72, 12), '#a9a3bd', { seed: L.seed + i * 5 + 1, tear: 1 });
      });
    }
    // terminator: a soft darker side, riso style (halftone-ish band)
    const g = ctx.createLinearGradient(this.pos.x - r, this.pos.y - r, this.pos.x + r, this.pos.y + r);
    g.addColorStop(0, 'rgba(255,255,255,0.18)');
    g.addColorStop(0.55, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(30,10,80,0.25)');
    ctx.fillStyle = g;
    ctx.fillRect(this.pos.x - r * 1.5, this.pos.y - r * 1.5, r * 3, r * 3);
  }

  private face(paper: Paper, lens: number): void {
    const { L } = this, r = this.r, ctx = paper.context, m = this.mood, t = this.t;
    const es = L.kind === 'saturno' ? 0.16 : L.kind === 'luna' ? 0.25 : 0.21;
    const ey = L.kind === 'saturno' ? -0.12 : -0.1;
    const gap = L.kind === 'saturno' ? 0.3 : 0.33;
    const lx = this.eye.pos.x, ly = this.eye.pos.y;
    // blink
    const bp = (t + L.seed * 0.37) % 3.4;
    const blink = bp < 0.12 ? 1 - Math.abs(bp - 0.06) / 0.06 : 0;
    const wide = m === 'shock' ? 1.25 : m === 'shout' ? 1.1 : 1;
    const lid = Math.max(blink, m === 'whisper' || m === 'smug' ? 0.42 : m === 'angry' ? 0.3 : m === 'blush' ? 0.25 : 0);
    const w = this.squash.pos.x;
    for (const side of [-1, 1]) {
      const ec = this.P(side * gap * r + lx * r * 0.06, ey * r + ly * r * 0.05);
      const ew = es * r * wide, eh = es * r * 1.2 * wide * (1 - w);
      paper.piece(circlePoly(ec, eh, 22, ew), '#fffaf0', { seed: L.seed + 300 + side, tear: 0.8 });
      const ic = { x: ec.x + lx * ew * 0.35, y: ec.y + ly * eh * 0.3 + eh * 0.08 };
      const ir = ew * (m === 'shock' ? 0.45 : 0.6);
      ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(ic.x, ic.y, ir, ir * 1.1, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = L.kind === 'venus' ? '#6a3fc4' : L.kind === 'tierra' ? '#1f6fb5' : '#4a3a8a';
      ctx.beginPath(); ctx.ellipse(ic.x, ic.y + ir * 0.25, ir * 0.7, ir * 0.55, 0, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ic.x + ir * 0.35, ic.y - ir * 0.4, ir * 0.28, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ic.x - ir * 0.3, ic.y + ir * 0.35, ir * 0.12, 0, Math.PI * 2); ctx.fill();
      // upper lid (skin colored), lowered by blink / mood
      if (lid > 0.01) {
        ctx.fillStyle = L.base;
        ctx.beginPath();
        ctx.ellipse(ec.x, ec.y - eh * 2 + eh * 2 * lid * 1.05, ew * 1.15, eh * 1.05, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2.5, r * 0.025) * lens; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.ellipse(ec.x, ec.y, ew, eh, 0, Math.PI * 1.1 + 0 * side, Math.PI * 1.9); ctx.stroke();
      if (L.kind === 'venus' || L.kind === 'luna' || L.kind === 'tierra') {
        // lashes
        for (let k = 0; k < 3; k++) {
          const a = -Math.PI / 2 + side * (0.35 + k * 0.28);
          const p0 = { x: ec.x + Math.cos(a) * ew, y: ec.y + Math.sin(a) * eh - eh * 2 * lid * 0.9 * 0 };
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p0.x + Math.cos(a) * ew * 0.35, p0.y + Math.sin(a) * eh * 0.35); ctx.stroke();
        }
      }
      // brows
      const b = this.brow.pos.x;
      const bw = L.kind === 'saturno' ? r * 0.2 : r * 0.14;
      const by = ec.y - eh * 1.35 - b * r * 0.05;
      const tiltIn = b < 0 ? -b * 0.45 : -b * 0.2;
      const bx0 = ec.x - side * bw * 0.2, bx1 = ec.x + side * bw;
      ctx.strokeStyle = L.kind === 'saturno' ? '#fffaf0' : INK;
      ctx.lineWidth = (L.kind === 'saturno' ? r * 0.09 : r * 0.05);
      const smugSide = m === 'smug' && side > 0 ? -r * 0.06 : 0;
      ctx.beginPath();
      ctx.moveTo(bx0 - side * bw * 0.6, by + tiltIn * r * 0.18 + smugSide);
      ctx.quadraticCurveTo((bx0 + bx1) / 2, by - r * 0.05 + smugSide, bx1, by - tiltIn * r * 0.12 + smugSide);
      ctx.stroke();
    }
    // blush
    const bl = this.blushS.pos.x;
    if (bl > 0.02) {
      ctx.fillStyle = `rgba(255,79,160,${0.6 * clamp(bl)})`;
      for (const side of [-1, 1]) { const p = this.P(side * r * 0.52, r * 0.2); ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 0.17, r * 0.09, 0, 0, Math.PI * 2); ctx.fill(); }
    }
    // mouth
    const mc = this.P(0, r * (L.kind === 'saturno' ? 0.38 : 0.33));
    const open = m === 'shout' ? 0.55 + this.talk * 0.45 : m === 'shock' ? 0.55 : this.talk;
    const mw = r * (m === 'shout' ? 0.34 : m === 'shock' ? 0.16 : 0.24);
    if (open > 0.06) {
      const mh = r * 0.04 + open * r * (m === 'shout' ? 0.3 : 0.17);
      ctx.fillStyle = '#5b0f2e'; ctx.beginPath(); ctx.ellipse(mc.x, mc.y + mh * 0.3, mw, mh, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff7aa8'; ctx.beginPath(); ctx.ellipse(mc.x, mc.y + mh * 0.85, mw * 0.55, mh * 0.45, 0, Math.PI, Math.PI * 2); ctx.fill();
      if (m !== 'shock') { ctx.fillStyle = '#fffaf0'; ctx.fillRect(mc.x - mw * 0.55, mc.y + mh * 0.3 - mh, mw * 1.1, mh * 0.28); }
      if (L.kind === 'venus') { ctx.strokeStyle = PINK; ctx.lineWidth = r * 0.05; ctx.beginPath(); ctx.ellipse(mc.x, mc.y + mh * 0.3, mw, mh, 0, 0, Math.PI * 2); ctx.stroke(); }
    } else {
      ctx.strokeStyle = L.kind === 'venus' ? PINK : INK; ctx.lineWidth = L.kind === 'venus' ? r * 0.06 : Math.max(3, r * 0.035); ctx.lineCap = 'round';
      const smile = m === 'angry' ? -0.5 : m === 'blush' ? 0.9 : m === 'smug' ? 0.7 : 0.55;
      ctx.beginPath(); ctx.moveTo(mc.x - mw, mc.y - (m === 'smug' ? r * 0.04 : 0)); ctx.quadraticCurveTo(mc.x, mc.y + smile * r * 0.14, mc.x + mw, mc.y - (m === 'smug' ? r * 0.08 : 0)); ctx.stroke();
    }
    if (L.kind === 'saturno') {
      // a big white moustache
      for (const side of [-1, 1]) {
        const p0 = this.P(0, r * 0.25);
        const pts: V[] = [];
        for (let i = 0; i <= 10; i++) {
          const u = i / 10;
          pts.push({ x: p0.x + side * u * r * 0.48, y: p0.y + Math.sin(u * Math.PI) * r * 0.07 - u * u * r * 0.03 + (open > 0.06 ? -open * r * 0.04 : 0) });
        }
        paper.ribbon(pts, u => r * 0.11 * Math.sin(Math.PI * (0.15 + u * 0.85)) + 2, '#fffaf0', { seed: L.seed + 500 + side, tear: 1.5 });
      }
    }
    if (L.kind === 'venus') {
      // beauty mark + pearl earrings
      const bm = this.P(r * 0.34, r * 0.38);
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(bm.x, bm.y, r * 0.025, 0, Math.PI * 2); ctx.fill();
    }
  }
}
