import { type Paper, type V, Spring, clamp, hash } from '../../src';
import { type Mood, drawFace, heartPath, roundRect } from './cast';

export const C = {
  yellow: '#f6c21c', yellowDark: '#c98f0c', yellowLight: '#ffe27a',
  ink: '#1d3b8f', inkDark: '#10204f', red: '#d7263d', cream: '#f3e7cf', creamDark: '#d9c7a4',
  pink: '#f7a1b5', pinkDark: '#d9708b', lipstick: '#c8102e', green: '#2f7d5b', greenDark: '#1d5640', greenLight: '#58a97f',
  kraft: '#b98e5a', kraftDark: '#8a6236', grey: '#8f97a3', night: '#141a33', skin: '#e8b48c', sleeve: '#2b4fa3',
};

const poly = (pts: V[], o: V, s = 1): V[] => pts.map(p => ({ x: o.x + p.x * s, y: o.y + p.y * s }));

/** The street mailbox: a big yellow character whose mouth is the slot. Local frame: base at the foot of the post. */
export class Buzon {
  readonly squash = new Spring({ x: 0, y: 0 }, 260, 12);
  readonly eyes = new Spring({ x: 0, y: 0 }, 120, 15);
  intent = { mood: 'calm' as Mood, talk: 0, look: { x: 0, y: 0 }, blush: 0, door: 0 };
  open = 1;
  readonly door = new Spring({ x: 0, y: 0 }, 60, 9);
  constructor(public x: number, public base: number) {}
  kick(a: number): void { this.squash.vel.x += a; }
  update(dt: number): void {
    this.squash.step({ x: 0, y: 0 }, dt);
    this.eyes.step(this.intent.look, dt);
    this.door.step({ x: this.intent.door, y: 0 }, dt);
  }
  /** Top of the slot, in world coordinates (where letters go in or come out). */
  get slot(): V { return { x: this.x, y: this.base - 300 - 520 * (1 - this.squash.pos.x * 0.5) + 150 }; }
  get doorAt(): V { return { x: this.x, y: this.base - 300 - 120 }; }

  draw(paper: Paper, lens: number, t: number): void {
    const q = clamp(this.squash.pos.x, -0.3, 0.3), sy = 1 - q, sx = 1 + q * 0.5;
    const W = 340 * sx, H = 520 * sy, post = 300, top = this.base - post - H, x0 = this.x - W / 2, x1 = this.x + W / 2;
    const rim = { color: '#fff3c0', width: 6 * lens }, shade = { color: 'rgba(60,30,0,0.32)', width: 22 * lens };
    // post
    paper.sheet({ shadow: 10, rim, shade, anchor: { x: this.x, y: this.base } }, () => {
      paper.piece(roundRect(this.x - 42, this.base - post - 10, this.x + 42, this.base, 6), C.yellowDark, { seed: 501, tear: 1 });
      paper.piece(roundRect(this.x - 70, this.base - 26, this.x + 70, this.base, 8), C.yellowDark, { seed: 502, tear: 1 });
    });
    paper.sheet({ shadow: 16, rim, shade, anchor: { x: this.x, y: this.base } }, () => {
      const body: V[] = [];
      for (let i = 0; i <= 16; i++) { const a = Math.PI + (i / 16) * Math.PI; body.push({ x: this.x + Math.cos(a) * W / 2, y: top + W / 2 + Math.sin(a) * W / 2 * 0.55 }); }
      body.push({ x: x1, y: top + H }, { x: x0, y: top + H });
      paper.piece(body, C.yellow, { seed: 503, tear: 1.5 });
      paper.inside(() => {
        const ctx = paper.context;
        // dome cap band and lighter top plane
        ctx.fillStyle = 'rgba(255,240,170,0.35)'; ctx.fillRect(x0, top, W, W * 0.32);
        ctx.fillStyle = C.yellowDark; ctx.fillRect(x0, top + W * 0.36, W, 14 * sy);
        // slot = mouth
        const sw = W * 0.62, open = 10 + clamp(this.intent.talk) * 46, sl = top + H * 0.44;
        ctx.fillStyle = '#3a2a08';
        ctx.beginPath(); ctx.roundRect(this.x - sw / 2 - 10, sl - 14, sw + 20, open + 28, 18); ctx.fill();
        ctx.fillStyle = '#120c05';
        ctx.beginPath(); ctx.roundRect(this.x - sw / 2, sl, sw, open, 12); ctx.fill();
        if (open > 20) { ctx.fillStyle = C.pink; ctx.fillRect(this.x - sw * 0.25, sl + open - 12, sw * 0.3, 12); ctx.fillStyle = C.cream; ctx.fillRect(this.x + sw * 0.05, sl + open - 9, sw * 0.28, 9); }
        ctx.fillStyle = 'rgba(255,250,220,0.5)'; ctx.fillRect(this.x - sw / 2 - 10, sl - 14, sw + 20, 4);
        // label plate
        const py = top + H * 0.56;
        ctx.fillStyle = C.ink; ctx.beginPath(); ctx.roundRect(this.x - W * 0.3, py, W * 0.6, 46 * sy, 6); ctx.fill();
        ctx.fillStyle = C.yellowLight; ctx.font = `${Math.round(30 * sy)}px "Archivo Black"`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('CARTAS', this.x, py + 24 * sy);
        // door
        const dy = top + H * 0.7, dh = H * 0.25, dw = W * 0.7, op = clamp(this.door.pos.x, 0, 1.05);
        ctx.fillStyle = 'rgba(100,60,0,0.35)'; ctx.fillRect(this.x - dw / 2 - 4, dy - 4, dw + 8, dh + 8);
        if (op > 0.02) {
          ctx.fillStyle = '#2a1c06'; ctx.fillRect(this.x - dw / 2, dy, dw, dh);
          ctx.fillStyle = C.pink; ctx.fillRect(this.x - dw * 0.2, dy + dh * 0.55, dw * 0.45, dh * 0.3);
        }
        const dwOpen = dw * Math.cos(op * Math.PI / 2);
        ctx.fillStyle = C.yellow; ctx.fillRect(this.x - dw / 2, dy, Math.max(0, dwOpen), dh);
        ctx.strokeStyle = C.yellowDark; ctx.lineWidth = 4; ctx.strokeRect(this.x - dw / 2, dy, Math.max(0, dwOpen), dh);
        ctx.fillStyle = '#3a2a08'; ctx.beginPath(); ctx.arc(this.x - dw / 2 + dwOpen * 0.85, dy + dh / 2, 7, 0, Math.PI * 2); ctx.fill();
        // rivets
        ctx.fillStyle = 'rgba(120,70,0,0.5)';
        for (const [rx, ry] of [[0.1, 0.42], [0.9, 0.42], [0.1, 0.95], [0.9, 0.95]]) { ctx.beginPath(); ctx.arc(x0 + W * rx, top + H * ry, 5, 0, Math.PI * 2); ctx.fill(); }
        // face above the slot
        ctx.save(); ctx.translate(this.x, top + H * 0.27);
        drawFace(ctx, { cx: 0, cy: 0, w: W * 0.95, mood: this.intent.mood, talk: 0, look: this.eyes.pos, open: this.open, iris: '#3c6fd1', cheek: '#ff6a3d', skin: C.yellow, blush: this.intent.blush, noMouth: true });
        ctx.restore();
        // moustache: a little ink band so it reads as an old gentleman
        ctx.fillStyle = C.ink;
        for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(this.x + s * W * 0.13, sl - 22, W * 0.14, 13, s * -0.15, 0, Math.PI * 2); ctx.fill(); }
        void t;
      });
    });
  }
}

/** The bin across the street, in love: green perforated drum on a post with a banana-peel bow. */
export class Papelera {
  readonly squash = new Spring({ x: 0, y: 0 }, 300, 11);
  readonly hop = new Spring({ x: 0, y: 0 }, 240, 12);
  readonly eyes = new Spring({ x: 0, y: 0 }, 120, 15);
  intent = { mood: 'shy' as Mood, talk: 0, look: { x: 0, y: 0 }, blush: 0.3 };
  open = 1;
  /** Letter sticking out of the top, 0…1. */
  holding = 0;
  constructor(public x: number, public base: number) {}
  kick(a: number): void { this.squash.vel.x += a; }
  update(dt: number): void { this.squash.step({ x: 0, y: 0 }, dt); this.hop.step({ x: 0, y: 0 }, dt); this.eyes.step(this.intent.look, dt); }
  get mouth(): V { return { x: this.x, y: this.base - 210 - 250 }; }

  draw(paper: Paper, lens: number, t: number): void {
    const q = clamp(this.squash.pos.x, -0.3, 0.3), sy = 1 - q, sx = 1 + q * 0.5, lift = Math.max(0, this.hop.pos.x);
    const W = 210 * sx, H = 250 * sy, post = 210, base = this.base, top = base - post - H - lift, x0 = this.x - W / 2;
    const rim = { color: '#d8ffe8', width: 5 * lens }, shade = { color: 'rgba(0,30,20,0.35)', width: 18 * lens };
    paper.sheet({ shadow: 8, rim, shade, anchor: { x: this.x, y: base } }, () => {
      paper.piece(roundRect(this.x - 16, base - post - 20, this.x + 16, base, 4), '#4a5560', { seed: 601, tear: 0.8 });
      paper.piece(roundRect(this.x - 44, base - 16, this.x + 44, base, 6), '#4a5560', { seed: 602, tear: 0.8 });
    });
    if (this.holding > 0) {
      paper.sheet({ shadow: 6, anchor: { x: this.x, y: top } }, () => {
        paper.piece(poly([{ x: -60, y: 0 }, { x: 70, y: -20 }, { x: 80, y: 70 }, { x: -50, y: 90 }], { x: this.x + 10, y: top - 60 * this.holding + 30 }), C.pink, { seed: 603, tear: 1 });
        paper.inside(() => { const ctx = paper.context; ctx.fillStyle = C.red; ctx.save(); ctx.translate(this.x + 20, top - 60 * this.holding + 60); ctx.rotate(-0.15); ctx.fillRect(-46, -14, 92, 28); ctx.fillStyle = '#fff'; ctx.font = '16px "Archivo Black"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('SIN SELLO', 0, 1); ctx.restore(); });
      });
    }
    paper.sheet({ shadow: 12, rim, shade, anchor: { x: this.x, y: base } }, () => {
      paper.piece(roundRect(x0, top, x0 + W, top + H, 22), C.green, { seed: 604, tear: 1.3 });
      paper.piece(roundRect(x0 - 12, top - 10, x0 + W + 12, top + 26, 10), C.greenDark, { seed: 605, tear: 1 });
      // banana peel bow on top: three flaps
      const bx = this.x - W * 0.18, by = top - 6, sway = Math.sin(t * 3.1) * 0.08;
      for (let k = -1; k <= 1; k++) {
        const a = -Math.PI / 2 + k * 0.95 + sway * (k + 1);
        const tip = { x: bx + Math.cos(a) * 70, y: by + Math.sin(a) * 70 + (k !== 0 ? 34 : 0) };
        paper.ribbon([{ x: bx, y: by }, { x: (bx + tip.x) / 2 + k * 10, y: (by + tip.y) / 2 - 10 }, tip], u => 24 * (1 - u * 0.7), '#ffd84a', { seed: 606 + k, tear: 0.8 });
      }
      paper.inside(() => {
        const ctx = paper.context;
        ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x0, top, W * 0.35, H);
        ctx.fillStyle = 'rgba(0,25,15,0.35)';
        for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
          const hx = x0 + 22 + c * (W - 44) / 5, hy = top + H * 0.62 + r * 22;
          ctx.beginPath(); ctx.arc(hx, hy, 6, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#7a5a1a'; ctx.beginPath(); ctx.arc(this.x - W * 0.18, top - 6, 8, 0, Math.PI * 2); ctx.fill();
        ctx.save(); ctx.translate(this.x, top + H * 0.36);
        drawFace(ctx, { cx: 0, cy: 0, w: W * 1.05, mood: this.intent.mood, talk: this.intent.talk, look: this.eyes.pos, open: this.open, iris: '#2f9a5a', cheek: '#ff5b7a', skin: C.green, lashes: true, blush: this.intent.blush, lip: C.lipstick });
        ctx.restore();
      });
    });
  }
}

/** The street lamp between them, who has always known. */
export class Farola {
  readonly eyes = new Spring({ x: 0, y: 0 }, 160, 14);
  look = { x: 0, y: 0 };
  sweat = 0;
  constructor(public x: number, public base: number) {}
  update(dt: number): void { this.eyes.step(this.look, dt); }
  head(): V { return { x: this.x, y: this.base - 600 }; }
  draw(paper: Paper, lens: number, lit: number): void {
    const h = this.head();
    paper.sheet({ shadow: 6, rim: { color: '#b6c4ff', width: 3 * lens }, anchor: { x: this.x, y: this.base } }, () => {
      paper.piece(roundRect(this.x - 12, h.y + 40, this.x + 12, this.base, 4), '#2d3550', { seed: 701, tear: 0.8 });
      paper.piece(roundRect(this.x - 30, this.base - 40, this.x + 30, this.base, 6), '#2d3550', { seed: 702, tear: 0.8 });
      paper.piece([{ x: h.x - 70, y: h.y - 70 }, { x: h.x + 70, y: h.y - 70 }, { x: h.x + 50, y: h.y + 50 }, { x: h.x - 50, y: h.y + 50 }], '#2d3550', { seed: 703, tear: 0.8 });
      paper.piece([{ x: h.x - 90, y: h.y - 70 }, { x: h.x, y: h.y - 120 }, { x: h.x + 90, y: h.y - 70 }], '#2d3550', { seed: 704, tear: 0.8 });
      paper.inside(() => {
        const ctx = paper.context;
        const g = ctx.createLinearGradient(0, h.y - 60, 0, h.y + 45);
        g.addColorStop(0, `rgba(255,${Math.round(200 + 40 * lit)},120,${0.35 + 0.65 * lit})`); g.addColorStop(1, `rgba(255,170,80,${0.3 + 0.6 * lit})`);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(h.x - 56, h.y - 58); ctx.lineTo(h.x + 56, h.y - 58); ctx.lineTo(h.x + 40, h.y + 40); ctx.lineTo(h.x - 40, h.y + 40); ctx.fill();
        for (const s of [-1, 1]) {
          const ex = h.x + s * 22, ey = h.y - 14;
          ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.ellipse(ex, ey, 13, 16, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#1b1530'; ctx.beginPath(); ctx.arc(ex + this.eyes.pos.x * 6, ey + 2, 7, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + this.eyes.pos.x * 6 - 2, ey - 1, 2.2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.strokeStyle = '#3a1a10'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(h.x - 14, h.y + 18); ctx.lineTo(h.x + 14, h.y + 16); ctx.stroke();
      });
    });
    if (this.sweat > 0.01) {
      const ctx = paper.context;
      ctx.fillStyle = `rgba(150,210,255,${this.sweat})`;
      ctx.beginPath(); ctx.moveTo(h.x + 60, h.y - 40); ctx.quadraticCurveTo(h.x + 76, h.y - 10, h.x + 60, h.y - 2); ctx.quadraticCurveTo(h.x + 44, h.y - 10, h.x + 60, h.y - 40); ctx.fill();
    }
  }
}

export interface CartaOpts {
  /** 0 front, 1 back. */
  side: 0 | 1;
  /** Red ink "SIN SELLO" stamp, 0…1 (it slams in). */
  stamped?: number;
  /** Pulsing alarm on the empty stamp box. */
  alarm?: number;
  /** Kiss pulse. */
  kiss?: number;
  /** Readable handwriting (only in close inserts). */
  text?: string[];
  /** How much of the handwriting has been written, 0…1. */
  write?: number;
  glow?: number;
}

/** The love letter: pink envelope, a lipstick kiss and an empty dashed stamp box. Drawn centered at `at`. */
export function drawCarta(paper: Paper, at: V, angle: number, scale: number, o: CartaOpts, seed = 900): void {
  const w = 300, h = 200;
  const m = (p: V): V => { const c = Math.cos(angle), s = Math.sin(angle); return { x: at.x + (p.x * c - p.y * s) * scale, y: at.y + (p.x * s + p.y * c) * scale }; };
  paper.sheet({ shadow: 12 * Math.min(2, scale), rim: { color: '#ffe3ec', width: 3 }, shade: { color: 'rgba(120,20,60,0.25)', width: 10 * Math.min(2, scale) }, anchor: at }, () => {
    paper.piece(roundRect(-w / 2, -h / 2, w / 2, h / 2, 8).map(m), C.pink, { seed, tear: 1.2 });
    paper.inside(() => {
      const ctx = paper.context;
      ctx.save(); ctx.translate(at.x, at.y); ctx.rotate(angle); ctx.scale(scale, scale);
      if (o.glow) {
        const g = ctx.createRadialGradient(0, 0, 10, 0, 0, w * 0.7);
        g.addColorStop(0, `rgba(255,245,220,${o.glow})`); g.addColorStop(1, 'rgba(255,200,210,0)');
        ctx.fillStyle = g; ctx.fillRect(-w / 2, -h / 2, w, h);
      }
      ctx.strokeStyle = 'rgba(150,40,80,0.35)'; ctx.lineWidth = 2.2;
      if (o.side === 1) {
        ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(0, h * 0.12); ctx.lineTo(w / 2, -h / 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-w / 2, h / 2); ctx.lineTo(-w * 0.1, -h * 0.02); ctx.moveTo(w / 2, h / 2); ctx.lineTo(w * 0.1, -h * 0.02); ctx.stroke();
      }
      // kiss
      const kx = o.side === 1 ? (o.text ? w * 0.3 : 0) : o.text ? -w * 0.33 : -w * 0.3, ky = o.side === 1 ? (o.text ? h * 0.3 : h * 0.1) : o.text ? -h * 0.33 : h * 0.22, ks = (1 + (o.kiss ?? 0) * 0.3) * (o.text ? 0.75 : 1);
      ctx.save(); ctx.translate(kx, ky); ctx.scale(ks, ks); ctx.rotate(-0.2);
      ctx.fillStyle = C.lipstick;
      ctx.beginPath(); ctx.moveTo(-28, 0); ctx.quadraticCurveTo(-14, -18, 0, -8); ctx.quadraticCurveTo(14, -18, 28, 0); ctx.quadraticCurveTo(0, 4, -28, 0); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-26, 3); ctx.quadraticCurveTo(0, 26, 26, 3); ctx.quadraticCurveTo(0, 8, -26, 3); ctx.fill();
      ctx.restore();
      if (o.side === 0) {
        // empty stamp box
        const a = o.alarm ?? 0;
        ctx.setLineDash([9, 7]); ctx.lineWidth = 3 + a * 3;
        ctx.strokeStyle = a > 0 ? `rgba(215,38,61,${0.5 + 0.5 * a})` : 'rgba(150,40,80,0.6)';
        ctx.strokeRect(w * 0.22, -h * 0.4, w * 0.22, h * 0.36);
        ctx.setLineDash([]);
        ctx.fillStyle = ctx.strokeStyle; ctx.font = '30px "Archivo Black"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('?', w * 0.33, -h * 0.22);
        if (!o.text) {
          ctx.strokeStyle = 'rgba(29,59,143,0.7)'; ctx.lineWidth = 3;
          for (let k = 0; k < 3; k++) { ctx.beginPath(); for (let i = 0; i <= 20; i++) { const x = -w * 0.15 + i * w * 0.028 - k * 10, y = h * 0.0 + k * 26 + Math.sin(i * 1.7 + k) * 4; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke(); }
        }
      }
      if (o.text) {
        ctx.fillStyle = '#1d3b8f'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        const total = o.text.join('').length; let shown = Math.round(total * clamp(o.write ?? 1));
        o.text.forEach((line, i) => {
          const big = i === 0 ? 30 : 34;
          ctx.font = `bold ${big}px "Comic Relief"`;
          const part = line.slice(0, Math.max(0, shown)); shown -= line.length;
          ctx.fillText(part, -w * 0.4, (o.side === 0 ? -h * 0.05 : -h * 0.3) + i * 42 + (o.side === 1 && i > 0 ? 60 : 0));
        });
      }
      if ((o.stamped ?? 0) > 0) {
        const s = o.stamped!, k = 1 + (1 - s) * 1.5;
        ctx.save(); ctx.translate(w * 0.05, -h * 0.05); ctx.rotate(-0.18); ctx.scale(k, k);
        ctx.globalAlpha = s * 0.92;
        ctx.strokeStyle = C.red; ctx.lineWidth = 6; ctx.strokeRect(-110, -34, 220, 68);
        ctx.lineWidth = 2; ctx.strokeRect(-102, -26, 204, 52);
        ctx.fillStyle = C.red; ctx.font = '40px "Archivo Black"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('SIN SELLO', 0, 3);
        ctx.restore();
      }
      ctx.restore();
    });
  });
}

/** Background envelopes piled on the floor of the mailbox. */
export function drawHeap(paper: Paper, floor: number, from: number, to: number, seed: number, depthTone: number): void {
  const cols = [C.cream, '#e6edf7', C.kraft, '#f0dcc0', '#dfe8d8'];
  paper.sheet({ shadow: 6, edge: true, texture: 0.3 }, () => {
    for (let i = 0; i < 26; i++) {
      const u = hash(i * 7.1 + seed), x = from + (to - from) * (i / 25) + (hash(i + seed * 3) - 0.5) * 80;
      const w = 200 + u * 90, h = 130 + hash(i * 3.3 + seed) * 50, a = (hash(i * 9.1 + seed) - 0.5) * 0.9;
      const y = floor - 30 - hash(i * 5.7 + seed) * 70;
      const c = Math.cos(a), s = Math.sin(a);
      const pts = roundRect(-w / 2, -h / 2, w / 2, h / 2, 6).map(p => ({ x: x + p.x * c - p.y * s, y: y + p.x * s + p.y * c }));
      paper.piece(pts, cols[i % cols.length], { seed: seed + i, tear: 1 });
    }
    paper.inside(() => {
      const ctx = paper.context;
      for (let i = 0; i < 26; i += 3) {
        const x = from + (to - from) * (i / 25), y = floor - 60 - hash(i * 5.7 + seed) * 40;
        ctx.fillStyle = 'rgba(215,38,61,0.55)'; ctx.fillRect(x + 30, y - 40, 34, 40);
        ctx.strokeStyle = 'rgba(29,59,143,0.45)'; ctx.lineWidth = 3;
        for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(x - 60, y - 10 + k * 18); ctx.lineTo(x + 20, y - 12 + k * 18); ctx.stroke(); }
      }
      ctx.fillStyle = `rgba(20,14,40,${depthTone})`; ctx.fillRect(from - 300, floor - 400, to - from + 600, 500);
    });
  });
}

/** The postman's arm reaching in from the left edge to `hand`. */
export function drawArm(paper: Paper, from: V, hand: V, grip: number): void {
  paper.sheet({ shadow: 14, rim: { color: '#c9d8ff', width: 4 }, shade: { color: 'rgba(10,15,50,0.35)', width: 14 }, anchor: from }, () => {
    const mid = { x: (from.x + hand.x) / 2, y: (from.y + hand.y) / 2 + 30 };
    paper.tube([from, mid, { x: hand.x - 60, y: hand.y + 4 }], 78, 62, C.sleeve, { seed: 801, tear: 1 });
    paper.blob(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return { x: hand.x - 20 + Math.cos(a) * 46, y: hand.y + Math.sin(a) * (34 - grip * 6) }; }), C.skin, { seed: 802, tear: 0.6 });
    for (let k = 0; k < 3; k++) paper.tube([{ x: hand.x + 10, y: hand.y - 22 + k * 18 }, { x: hand.x + 44 - grip * 22, y: hand.y - 20 + k * 18 + grip * 10 }], 15, 13, C.skin, { seed: 803 + k, tear: 0.4 });
    paper.inside(() => {
      const ctx = paper.context;
      ctx.fillStyle = C.yellow; ctx.save(); ctx.translate(hand.x - 70, hand.y); ctx.fillRect(-12, -40, 18, 80); ctx.restore();
    });
  });
}

/** A wooden rubber stamp coming down. */
export function drawRubberStamp(paper: Paper, at: V): void {
  paper.sheet({ shadow: 14, rim: { color: '#ffe0b8', width: 4 }, shade: { color: 'rgba(60,20,0,0.35)', width: 12 }, anchor: at }, () => {
    paper.piece(roundRect(at.x - 120, at.y - 40, at.x + 120, at.y, 6), '#8a4b22', { seed: 811, tear: 1 });
    paper.piece(roundRect(at.x - 124, at.y - 6, at.x + 124, at.y + 10, 3), C.red, { seed: 812, tear: 0.6 });
    paper.tube([{ x: at.x, y: at.y - 40 }, { x: at.x, y: at.y - 170 }], 44, 36, '#b06a35', { seed: 813, tear: 0.8 });
    paper.blob(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return { x: at.x + Math.cos(a) * 52, y: at.y - 200 + Math.sin(a) * 44 }; }), '#b06a35', { seed: 814, tear: 0.8 });
  });
}

export { heartPath };
