import { type Paper, type V, circlePoly } from '../../src';

/** What a character shows at this frame: pose from the scene's springs, expression from the beats. */
export interface Pose {
  x: number;
  y: number;
  tilt: number;
  /** Squash: >1 wider and shorter. */
  squash: number;
  /** Mouth openness 0…1 (from the voice). */
  talk: number;
  /** Where the eyes look: −1 left … 1 right, and up/down. */
  look: V;
  /** Eyelids: 1 open, 0 shut. */
  open: number;
  love: number;
  angry: number;
  shout: number;
  /** Rim/shade line weights scale with zoom. */
  lens: number;
  t: number;
}

export const INK = '#0b2550';
const RIM = 'rgba(235,248,255,0.85)';
const SHADE = 'rgba(8,20,55,0.38)';

/** Run `draw` in the character's local frame: origin on its floor point, +y down. */
function local(paper: Paper, p: Pose, draw: () => void): void {
  const ctx = paper.context;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.tilt);
  const sq = p.squash;
  ctx.scale(sq, 1 / sq);
  draw();
  ctx.restore();
}

function hex(cx: number, cy: number, r: number): V[] {
  return Array.from({ length: 6 }, (_, i) => ({ x: cx + Math.cos((i * Math.PI) / 3) * r, y: cy + Math.sin((i * Math.PI) / 3) * r }));
}

function heart(c: V, s: number): V[] {
  return Array.from({ length: 30 }, (_, i) => {
    const a = (i / 30) * Math.PI * 2;
    const x = 16 * Math.sin(a) ** 3, y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
    return { x: c.x + (x * s) / 16, y: c.y + (y * s) / 16 };
  });
}

/** Cut a hole through the sheet being drawn (the backdrop shows through, and the sheet rims it). */
function hole(paper: Paper, poly: V[]): void {
  const g = paper.context;
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.beginPath();
  poly.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
  g.closePath();
  g.fill();
  g.restore();
}

function stroke(paper: Paper, pts: V[], color: string, w: number, close = false): void {
  const g = paper.context;
  g.save();
  g.strokeStyle = color;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  pts.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
  if (close) g.closePath();
  g.stroke();
  g.restore();
}

/** An eye: white, two-tone iris, pupil, catchlight, a lid in the body color, lashes or a brow. */
function eye(paper: Paper, c: V, r: number, p: Pose, lid: string, o: { lashes?: boolean; side: 1 | -1; seed: number }): void {
  const rx = r * 0.86;
  paper.piece(circlePoly(c, r, 22, rx), '#fbfdff', { seed: o.seed, tear: 0.4 });
  if (p.love > 0.5) {
    paper.piece(heart({ x: c.x, y: c.y + r * 0.05 }, r * 0.95), '#ff3f7f', { seed: o.seed + 1, tear: 0.3 });
    paper.piece(circlePoly({ x: c.x - r * 0.3, y: c.y - r * 0.3 }, r * 0.16), '#fff', { seed: o.seed + 2, tear: 0 });
  } else {
    const ir = r * (0.56 - p.shout * 0.12), ix = c.x + p.look.x * r * 0.3, iy = c.y + p.look.y * r * 0.25 + r * 0.05;
    paper.piece(circlePoly({ x: ix, y: iy }, ir, 18), '#1b3260', { seed: o.seed + 1, tear: 0.2 });
    paper.piece(circlePoly({ x: ix, y: iy + ir * 0.25 }, ir * 0.7, 16), '#3f6fb8', { seed: o.seed + 3, tear: 0.2 });
    paper.piece(circlePoly({ x: ix, y: iy }, ir * 0.45, 14), '#07142e', { seed: o.seed + 4, tear: 0 });
    paper.piece(circlePoly({ x: ix - ir * 0.35, y: iy - ir * 0.4 }, ir * 0.24, 10), '#fff', { seed: o.seed + 5, tear: 0 });
  }
  // eyelid: comes down from the top (blink) or sits low (angry, sly)
  const close = Math.max(1 - p.open, p.angry * 0.38);
  if (close > 0.02) {
    const top = c.y - r - 2, bottom = c.y - r + close * 2 * r + 1;
    const tilt = p.angry * o.side * r * 0.35;
    paper.piece([{ x: c.x - rx - 3, y: top }, { x: c.x + rx + 3, y: top }, { x: c.x + rx + 3, y: bottom + tilt }, { x: c.x - rx - 3, y: bottom - tilt }], lid, { seed: o.seed + 6, tear: 0.3 });
    stroke(paper, [{ x: c.x - rx, y: bottom - tilt }, { x: c.x + rx, y: bottom + tilt }], INK, 3);
  } else {
    // upper lid line
    const g = paper.context;
    g.save();
    g.strokeStyle = INK; g.lineWidth = 3.2; g.lineCap = 'round';
    g.beginPath(); g.ellipse(c.x, c.y, rx, r, 0, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    g.restore();
  }
  if (o.lashes) {
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + o.side * (0.45 + i * 0.3);
      const bx = c.x + Math.cos(a) * rx;
      const by = close > 0.02 ? c.y - r + close * 2 * r + (bx - c.x) / rx * p.angry * o.side * r * 0.35 : c.y + Math.sin(a) * r;
      stroke(paper, [{ x: bx, y: by }, { x: bx + Math.cos(a) * 11, y: by + Math.sin(a) * 11 - 3 }], INK, 3);
    }
  }
}

function brow(paper: Paper, c: V, w: number, p: Pose, side: 1 | -1, thick = 6, color = INK): void {
  const lift = -p.shout * 10 + p.angry * 6 - p.love * 4;
  const inner = { x: c.x - side * w * 0.5, y: c.y + lift + p.angry * 12 };
  const outer = { x: c.x + side * w * 0.5, y: c.y + lift - p.angry * 4 - p.shout * 4 };
  stroke(paper, [inner, { x: c.x, y: c.y + lift - 5 }, outer], color, thick);
}

/** A mouth: closed smile, or open with a dark inside and a tongue. */
function mouth(paper: Paper, c: V, w: number, p: Pose, seed: number, lip?: string): void {
  const open = Math.min(1, p.talk * 1.15 + p.shout * 0.25);
  if (open < 0.08) {
    const smile = p.angry > 0.3 ? -6 : 7 + p.love * 4;
    stroke(paper, [{ x: c.x - w / 2, y: c.y }, { x: c.x, y: c.y + smile }, { x: c.x + w / 2, y: c.y }], lip ?? INK, lip ? 7 : 4.5);
    return;
  }
  const h = 6 + open * w * 0.55, ww = w * (0.75 + open * 0.2 + p.shout * 0.15);
  const poly = circlePoly({ x: c.x, y: c.y + h * 0.3 }, h, 20, ww / 2).map(q => ({ x: q.x, y: q.y < c.y + h * 0.3 ? c.y + h * 0.3 - (c.y + h * 0.3 - q.y) * 0.55 : q.y }));
  if (lip) paper.piece(circlePoly({ x: c.x, y: c.y + h * 0.3 }, h + 5, 20, ww / 2 + 6), lip, { seed: seed + 9, tear: 0.3 });
  paper.piece(poly, '#3a0b1c', { seed, tear: 0.3 });
  paper.clip(poly, () => paper.piece(circlePoly({ x: c.x, y: c.y + h * 1.05 }, h * 0.55, 14, ww * 0.32), '#e8577a', { seed: seed + 1, tear: 0.2 }));
}

function cheeks(paper: Paper, a: V, b: V, r: number, alpha: number): void {
  paper.layer(alpha, () => {
    paper.piece(circlePoly(a, r, 16, r * 1.2), '#ff6f9a', { seed: 901, tear: 0.5 });
    paper.piece(circlePoly(b, r, 16, r * 1.2), '#ff6f9a', { seed: 902, tear: 0.5 });
  });
}

function bow(paper: Paper, c: V, s: number, seed: number): void {
  paper.blob([{ x: c.x, y: c.y }, { x: c.x - s, y: c.y - s * 0.7 }, { x: c.x - s * 1.1, y: c.y + s * 0.6 }], '#ff4f8b', { seed, tear: 0.5 });
  paper.blob([{ x: c.x, y: c.y }, { x: c.x + s, y: c.y - s * 0.7 }, { x: c.x + s * 1.1, y: c.y + s * 0.6 }], '#ff4f8b', { seed: seed + 1, tear: 0.5 });
  paper.piece(circlePoly(c, s * 0.32), '#d92d6a', { seed: seed + 2, tear: 0.3 });
}

const sheetOpts = (p: Pose, anchor: V) => ({ shadow: 14, rim: { color: RIM, width: 4 * p.lens }, shade: { color: SHADE, width: 14 * p.lens }, anchor, texture: 0.3 });

// ── Tuerca: a brass hex nut standing on a flat edge, face around her hole ───────────────────────
export const NUT_R = 108;
export function drawTuerca(paper: Paper, p: Pose): void {
  const cy = -NUT_R * 0.866;
  local(paper, p, () => {
    paper.sheet(sheetOpts(p, { x: p.x, y: p.y }), () => {
      paper.piece(hex(0, cy, NUT_R), '#d9a23c', { seed: 11, tear: 0.8 });
      paper.inside(() => {
        // faces of the hex: lighter top, darker underside
        paper.piece([{ x: -NUT_R, y: cy }, { x: -NUT_R / 2, y: cy - 94 }, { x: NUT_R / 2, y: cy - 94 }, { x: NUT_R, y: cy }], '#e8bb55', { seed: 12, tear: 0.6 });
        paper.piece([{ x: -NUT_R, y: cy + 4 }, { x: NUT_R, y: cy + 4 }, { x: NUT_R / 2, y: cy + 96 }, { x: -NUT_R / 2, y: cy + 96 }], '#c58c2c', { seed: 13, tear: 0.6 });
        // chamfer circle of the face
        paper.piece(circlePoly({ x: 0, y: cy }, NUT_R * 0.84, 40), '#e2b04a', { seed: 14, tear: 0.5 });
        paper.piece(circlePoly({ x: -6, y: cy - 6 }, NUT_R * 0.74, 40), '#ecc263', { seed: 15, tear: 0.5 });
        // thread ring around the hole
        paper.piece(circlePoly({ x: 0, y: cy }, 42, 30), '#a8731f', { seed: 16, tear: 0.3 });
        cheeks(paper, { x: -64, y: cy + 26 }, { x: 64, y: cy + 26 }, 13, 0.55 + p.love * 0.35 + p.shout * 0.2);
        eye(paper, { x: -40, y: cy - 46 }, 21, p, '#e8bb55', { lashes: true, side: -1, seed: 20 });
        eye(paper, { x: 40, y: cy - 46 }, 21, p, '#e8bb55', { lashes: true, side: 1, seed: 30 });
        brow(paper, { x: -42, y: cy - 80 }, 32, p, -1, 5);
        brow(paper, { x: 42, y: cy - 80 }, 32, p, 1, 5);
        mouth(paper, { x: 0, y: cy + 58 }, 44, p, 40, '#ff3f7f');
      });
      hole(paper, circlePoly({ x: 0, y: cy }, 30, 30));
      bow(paper, { x: -62, y: cy - 86 }, 24, 50);
    });
    // thread lines inside the hole's rim
    const g = paper.context;
    g.save(); g.strokeStyle = 'rgba(90,55,10,0.55)'; g.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(0, cy, 34 + i * 3, Math.PI * (0.15 + i * 0.1), Math.PI * (0.85 + i * 0.1)); g.stroke(); }
    g.restore();
  });
}

// ── Tornillo: a zinc hex-head bolt with a moustache, threads down the shank ──────────────────────
export const BOLT = { headW: 176, headH: 112, shankW: 70, shank: 320 };
export function drawTornillo(paper: Paper, p: Pose): void {
  const { headW: hw, headH: hh, shankW: sw, shank: sl } = BOLT, top = -(sl + hh);
  local(paper, p, () => {
    paper.sheet(sheetOpts(p, { x: p.x, y: p.y }), () => {
      // shank with a point
      paper.piece([{ x: -sw / 2, y: top + hh - 4 }, { x: sw / 2, y: top + hh - 4 }, { x: sw / 2, y: -26 }, { x: 0, y: 6 }, { x: -sw / 2, y: -26 }], '#9eabbb', { seed: 61, tear: 0.6 });
      // washer face under the head
      paper.piece([{ x: -hw * 0.46, y: top + hh - 10 }, { x: hw * 0.46, y: top + hh - 10 }, { x: hw * 0.44, y: top + hh + 6 }, { x: -hw * 0.44, y: top + hh + 6 }], '#8d9aab', { seed: 62, tear: 0.4 });
      // hex head with chamfered top
      paper.piece([{ x: -hw / 2, y: top + 16 }, { x: -hw / 2 + 14, y: top }, { x: hw / 2 - 14, y: top }, { x: hw / 2, y: top + 16 }, { x: hw / 2, y: top + hh - 8 }, { x: -hw / 2, y: top + hh - 8 }], '#b3bfcd', { seed: 63, tear: 0.6 });
      paper.inside(() => {
        // the three visible faces of the hex
        paper.piece([{ x: -hw * 0.27, y: top - 4 }, { x: hw * 0.27, y: top - 4 }, { x: hw * 0.27, y: top + hh }, { x: -hw * 0.27, y: top + hh }], '#c9d3df', { seed: 64, tear: 0.4 });
        paper.piece([{ x: hw * 0.27, y: top - 4 }, { x: hw * 0.6, y: top - 4 }, { x: hw * 0.6, y: top + hh }, { x: hw * 0.27, y: top + hh }], '#9aa8b9', { seed: 65, tear: 0.4 });
        // threads
        for (let y = top + hh + 18; y < -30; y += 21) {
          paper.piece([{ x: -sw / 2 - 4, y: y + 8 }, { x: sw / 2 + 4, y: y - 4 }, { x: sw / 2 + 4, y: y + 2 }, { x: -sw / 2 - 4, y: y + 14 }], '#7f8c9e', { seed: 70 + y, tear: 0.2 });
          paper.piece([{ x: -sw / 2 - 4, y: y + 3 }, { x: sw / 2 + 4, y: y - 9 }, { x: sw / 2 + 4, y: y - 6 }, { x: -sw / 2 - 4, y: y + 6 }], '#d4dce6', { seed: 170 + y, tear: 0.2 });
        }
        eye(paper, { x: -34, y: top + 50 }, 22, p, '#c9d3df', { side: -1, seed: 80 });
        eye(paper, { x: 34, y: top + 50 }, 22, p, '#c9d3df', { side: 1, seed: 90 });
        brow(paper, { x: -36, y: top + 20 }, 40, p, -1, 8, '#2c3240');
        brow(paper, { x: 36, y: top + 20 }, 40, p, 1, 8, '#2c3240');
        mouth(paper, { x: 0, y: top + hh + 44 }, 40, p, 95);
      });
      // moustache over the shank, part of the silhouette
      const m = top + hh + 18, wig = Math.sin(p.t * 9) * p.talk * 4;
      paper.blob([{ x: 0, y: m - 8 }, { x: -46, y: m - 10 + wig }, { x: -78, y: m + 6 }, { x: -60, y: m + 14 }, { x: -24, y: m + 10 }, { x: 0, y: m + 4 }], '#3b3f4c', { seed: 96, tear: 0.6 });
      paper.blob([{ x: 0, y: m - 8 }, { x: 46, y: m - 10 - wig }, { x: 78, y: m + 6 }, { x: 60, y: m + 14 }, { x: 24, y: m + 10 }, { x: 0, y: m + 4 }], '#3b3f4c', { seed: 97, tear: 0.6 });
    });
  });
}

// ── Doña Llave: an adjustable wrench, red handle, the jaw is her mouth, round glasses ────────────
export function drawLlave(paper: Paper, p: Pose): void {
  const hl = 420, hy = -hl;
  local(paper, p, () => {
    paper.sheet(sheetOpts(p, { x: p.x, y: p.y }), () => {
      // handle
      paper.piece([{ x: -30, y: hy + 20 }, { x: 30, y: hy + 20 }, { x: 36, y: -40 }, { x: 30, y: -8 }, { x: 0, y: 0 }, { x: -30, y: -8 }, { x: -36, y: -40 }], '#a9b4c2', { seed: 101, tear: 0.6 });
      // rubber grip
      paper.piece([{ x: -38, y: hy + 150 }, { x: 38, y: hy + 150 }, { x: 42, y: -36 }, { x: 0, y: -2 }, { x: -42, y: -36 }], '#d8412f', { seed: 102, tear: 0.8 });
      // head block + fixed jaw (left) + moving jaw (right)
      const gap = 14 + p.talk * 38 + p.shout * 10;
      paper.blob([{ x: -92, y: hy - 20 }, { x: -60, y: hy - 112 }, { x: 0, y: hy - 128 }, { x: 70, y: hy - 112 }, { x: 96, y: hy - 30 }, { x: 40, y: hy + 40 }, { x: -40, y: hy + 40 }], '#b9c4d2', { seed: 103, tear: 0.7 });
      paper.piece([{ x: -92, y: hy - 100 }, { x: -76, y: hy - 196 }, { x: -24 - gap / 2, y: hy - 196 }, { x: -24 - gap / 2, y: hy - 112 }], '#b9c4d2', { seed: 104, tear: 0.6 });
      paper.piece([{ x: 24 + gap / 2, y: hy - 112 }, { x: 24 + gap / 2, y: hy - 182 }, { x: 88, y: hy - 182 }, { x: 100, y: hy - 104 }], '#aab6c5', { seed: 105, tear: 0.6 });
      paper.inside(() => {
        for (let y = hy + 160; y < -50; y += 26) paper.piece([{ x: -50, y }, { x: 50, y }, { x: 50, y: y + 7 }, { x: -50, y: y + 7 }], '#b3301f', { seed: 110 + y, tear: 0.3 });
        // knurled worm under the jaw
        paper.piece([{ x: -20, y: hy - 30 }, { x: 70, y: hy - 30 }, { x: 70, y: hy + 2 }, { x: -20, y: hy + 2 }], '#7e8b9c', { seed: 106, tear: 0.3 });
        for (let x = -16; x < 70; x += 10) paper.piece([{ x, y: hy - 30 }, { x: x + 4, y: hy - 30 }, { x: x + 4, y: hy + 2 }, { x, y: hy + 2 }], '#5d6878', { seed: 120 + x, tear: 0 });
        // inside of the mouth gap
        paper.piece([{ x: -26 - gap / 2, y: hy - 200 }, { x: 26 + gap / 2, y: hy - 200 }, { x: 26 + gap / 2, y: hy - 110 }, { x: -26 - gap / 2, y: hy - 110 }], '#e0e6ee', { seed: 107, tear: 0.3 });
        cheeks(paper, { x: -62, y: hy - 52 }, { x: 74, y: hy - 52 }, 11, 0.45);
        eye(paper, { x: -30, y: hy - 70 }, 17, p, '#b9c4d2', { side: -1, seed: 130, lashes: true });
        eye(paper, { x: 38, y: hy - 70 }, 17, p, '#b9c4d2', { side: 1, seed: 140, lashes: true });
      });
      hole(paper, [{ x: -20 - gap / 2, y: hy - 230 }, { x: 20 + gap / 2, y: hy - 230 }, { x: 20 + gap / 2, y: hy - 116 }, { x: -20 - gap / 2, y: hy - 116 }]);
      hole(paper, circlePoly({ x: 0, y: -40 }, 12, 16));
    });
    // round glasses and their pearl chain (wire, not paper)
    const g = paper.context;
    g.save();
    g.strokeStyle = '#f5f0e6'; g.lineWidth = 4.5;
    for (const ex of [-30, 38]) { g.beginPath(); g.arc(ex, hy - 70, 25, 0, Math.PI * 2); g.stroke(); }
    g.beginPath(); g.moveTo(-5, hy - 74); g.quadraticCurveTo(4, hy - 82, 13, hy - 74); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.18)';
    for (const ex of [-30, 38]) { g.beginPath(); g.arc(ex, hy - 70, 23, Math.PI * 1.05, Math.PI * 1.55); g.lineTo(ex, hy - 70); g.fill(); }
    g.fillStyle = '#fff6e8';
    for (let i = 0; i <= 14; i++) {
      const u = i / 14, x = -55 + u * 117, y = hy - 66 + Math.sin(u * Math.PI) * 70;
      g.beginPath(); g.arc(x, y, 4.2, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  });
}

// ── Pinza: long-nose pliers peeking over the divider; the jaws are her mouth ─────────────────────
export function drawPinza(paper: Paper, p: Pose): void {
  local(paper, p, () => {
    const open = 0.06 + p.talk * 0.22 + p.shout * 0.05;
    paper.sheet(sheetOpts(p, { x: p.x, y: p.y }), () => {
      // yellow handles going down out of frame
      paper.ribbon([{ x: -14, y: 30 }, { x: -50, y: 160 }, { x: -70, y: 340 }], u => 40 - u * 6, '#f2c230', { seed: 201, tear: 0.8 });
      paper.ribbon([{ x: 14, y: 30 }, { x: 50, y: 160 }, { x: 72, y: 340 }], u => 40 - u * 6, '#e3b021', { seed: 202, tear: 0.8 });
      // jaws
      const jaw = (side: 1 | -1, seed: number, fill: string) => {
        const a = side * open, c = Math.cos(a), s = Math.sin(a);
        const pts = [{ x: side * 4, y: 10 }, { x: side * 52, y: -40 }, { x: side * 26, y: -180 }, { x: side * 3, y: -200 }, { x: 0, y: -40 }]
          .map(q => ({ x: q.x * c - q.y * s, y: q.x * s + q.y * c }));
        paper.piece(pts, fill, { seed, tear: 0.6 });
      };
      jaw(-1, 203, '#b2bdcb');
      jaw(1, 204, '#a3afbf');
      paper.piece(circlePoly({ x: 0, y: 4 }, 40, 26), '#bcc7d4', { seed: 205, tear: 0.6 });
      paper.inside(() => {
        paper.piece(circlePoly({ x: 0, y: 6 }, 13, 16), '#7d8a9b', { seed: 206, tear: 0.2 });
        paper.piece(circlePoly({ x: -3, y: 3 }, 6, 12), '#dfe6ee', { seed: 207, tear: 0 });
        for (let i = 0; i < 4; i++) paper.piece([{ x: -40, y: 70 + i * 14 }, { x: 40, y: 64 + i * 14 }, { x: 40, y: 69 + i * 14 }, { x: -40, y: 75 + i * 14 }], '#c99a12', { seed: 210 + i, tear: 0.2 });
        eye(paper, { x: -24, y: -60 }, 19, p, '#b2bdcb', { lashes: true, side: -1, seed: 220 });
        eye(paper, { x: 24, y: -60 }, 19, p, '#a3afbf', { lashes: true, side: 1, seed: 230 });
        cheeks(paper, { x: -30, y: -28 }, { x: 30, y: -28 }, 9, 0.5);
      });
    });
    // lipstick on the tips
    const g = paper.context;
    g.save(); g.fillStyle = '#ff3f7f';
    for (const side of [-1, 1]) {
      const a = side * open;
      g.save(); g.rotate(a); g.beginPath(); g.ellipse(side * 10, -192, 9, 10, 0, 0, Math.PI * 2); g.fill(); g.restore();
    }
    g.restore();
  });
}

// ── Arandela: a little steel washer with a bow ──────────────────────────────────────────────────
export function drawArandela(paper: Paper, p: Pose): void {
  const R = 64, cy = -R;
  local(paper, p, () => {
    paper.sheet(sheetOpts(p, { x: p.x, y: p.y }), () => {
      paper.piece(circlePoly({ x: 0, y: cy }, R, 40), '#c3ccd8', { seed: 301, tear: 0.6 });
      paper.inside(() => {
        paper.piece(circlePoly({ x: -5, y: cy - 6 }, R * 0.86, 40), '#d6dee8', { seed: 302, tear: 0.4 });
        paper.piece(circlePoly({ x: 0, y: cy }, 33, 30), '#97a4b6', { seed: 303, tear: 0.3 });
        cheeks(paper, { x: -40, y: cy + 22 }, { x: 40, y: cy + 22 }, 9, 0.6);
        eye(paper, { x: -20, y: cy - 42 }, 13, p, '#d6dee8', { lashes: true, side: -1, seed: 310 });
        eye(paper, { x: 20, y: cy - 42 }, 13, p, '#d6dee8', { lashes: true, side: 1, seed: 320 });
        mouth(paper, { x: 0, y: cy + 44 }, 22, p, 330, '#ff3f7f');
      });
      hole(paper, circlePoly({ x: 0, y: cy }, 25, 28));
      bow(paper, { x: 34, y: cy - 54 }, 17, 340);
    });
  });
}

export { heart };
