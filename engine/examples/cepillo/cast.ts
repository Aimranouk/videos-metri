import { type Paper, type V, circlePoly } from '../../src';

/** Rotate + translate a local point (pivot at the base, up = −y). */
export const place = (o: V, a: number, s = 1) => (p: V): V => {
  const c = Math.cos(a), si = Math.sin(a);
  return { x: o.x + (p.x * c - p.y * si) * s, y: o.y + (p.x * si + p.y * c) * s };
};

export interface Face {
  talk: number;     // 0…1 mouth open
  blink: number;    // 1 open … 0 closed
  lid: number;      // 0 awake … 1 heavy lids (tired)
  surprise: number; // 0…1 eyes bigger, round mouth
  look: V;          // iris offset −1…1
  angry: number;    // brows knitted
}

const RIM = 'rgba(255,250,240,0.85)';
const SHADE = 'rgba(30,20,40,0.32)';

/** Two cartoon eyes and a mouth, drawn in local space through `m`. */
export function drawFace(paper: Paper, m: (p: V) => V, s: number, f: Face, at: V, gap: number, r: number, mouthY: number, mouthW: number, lip = '#7a1630'): void {
  const ctx = paper.context;
  const R = r * (1 + f.surprise * 0.25);
  for (const side of [-1, 1]) {
    const c = m({ x: at.x + side * gap, y: at.y });
    const open = Math.max(0.08, f.blink * (1 - f.lid * 0.55));
    // white
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, R * s, R * 1.12 * s * open, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#fffdf8';
    ctx.fill();
    ctx.clip();
    // iris
    const ix = c.x + f.look.x * R * 0.38 * s, iy = c.y + f.look.y * R * 0.3 * s + R * 0.08 * s;
    ctx.beginPath(); ctx.arc(ix, iy, R * 0.62 * s, 0, Math.PI * 2); ctx.fillStyle = '#3b2a22'; ctx.fill();
    ctx.beginPath(); ctx.arc(ix, iy + R * 0.18 * s, R * 0.42 * s, 0, Math.PI * 2); ctx.fillStyle = '#6b4a35'; ctx.fill();
    ctx.beginPath(); ctx.arc(ix, iy, R * 0.3 * s, 0, Math.PI * 2); ctx.fillStyle = '#120a08'; ctx.fill();
    ctx.beginPath(); ctx.arc(ix - R * 0.22 * s, iy - R * 0.25 * s, R * 0.16 * s, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
    // lid shadow
    ctx.fillStyle = 'rgba(60,30,40,0.25)';
    ctx.fillRect(c.x - R * s, c.y - R * 1.2 * s, R * 2 * s, R * 0.35 * s);
    ctx.restore();
    // upper lid line
    ctx.save();
    ctx.strokeStyle = '#2a1820'; ctx.lineWidth = Math.max(2, R * 0.18 * s); ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, R * s, R * 1.12 * s * open, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    // brow
    const by = c.y - R * 1.55 * s - f.surprise * R * 0.4 * s;
    const tilt = f.angry * 0.5 * side - f.surprise * 0.15 * side;
    ctx.lineWidth = Math.max(2, R * 0.22 * s);
    ctx.beginPath();
    ctx.moveTo(c.x - R * 0.8 * s, by - Math.sin(-tilt) * R * 0.5 * s);
    ctx.lineTo(c.x + R * 0.8 * s, by + Math.sin(-tilt) * R * 0.5 * s);
    ctx.stroke();
    ctx.restore();
  }
  // mouth
  const mc = m({ x: at.x, y: mouthY });
  const w = mouthW * s * (1 - f.surprise * 0.35), h = (3 + f.talk * mouthW * 0.75 + f.surprise * mouthW * 0.6) * s;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(mc.x, mc.y, w / 2, Math.max(1.5 * s, h / 2), 0, 0, Math.PI * 2);
  ctx.fillStyle = lip;
  ctx.fill();
  if (h > 8 * s) {
    ctx.clip();
    ctx.beginPath(); ctx.ellipse(mc.x, mc.y + h * 0.45, w * 0.32, h * 0.3, 0, 0, Math.PI * 2); ctx.fillStyle = '#ff7a8a'; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(mc.x - w * 0.3, mc.y - h / 2, w * 0.6, h * 0.16);
  }
  ctx.restore();
}

export interface BrushLook {
  body: string; light: string; dark: string; grip: string;
  bristle: string; tip: string;
  side: 1 | -1;      // which way the bristles face
  ruin: number;      // 0 clean … 1 splayed, grey, stained
}

const L = 300;

/** A chunky toy toothbrush standing on its base pivot. */
export function drawBrush(paper: Paper, base: V, angle: number, squash: number, look: BrushLook, face: Face, lens: number, seed: number): void {
  const m = place(base, angle);
  const sy = 1 - squash, sx = 1 + squash * 0.6;
  const q = (p: V) => m({ x: p.x * sx, y: p.y * sy });
  const side = look.side;
  const body: V[] = [
    { x: -19, y: 0 }, { x: 19, y: 0 }, { x: 24, y: -120 }, { x: 34, y: -L + 140 }, { x: 38, y: -L + 80 },
    { x: 20, y: -L + 30 }, { x: 15, y: -L + 5 }, { x: 28, y: -L - 20 }, { x: 28, y: -L - 140 }, { x: 0, y: -L - 152 },
    { x: -28, y: -L - 140 }, { x: -28, y: -L - 20 }, { x: -15, y: -L + 5 }, { x: -20, y: -L + 30 }, { x: -38, y: -L + 80 },
    { x: -34, y: -L + 140 }, { x: -24, y: -120 },
  ];
  // bristles: tufts on one side of the head
  const tufts: { pts: V[]; w: number }[] = [];
  for (let i = 0; i < 7; i++) {
    const y = -L - 30 - i * 17;
    const fan = look.ruin * ((i - 3) * 0.22 + Math.sin(i * 2.7 + seed) * 0.25);
    const len = 52 + look.ruin * (10 + ((i * 37) % 13));
    const a = fan;
    tufts.push({ pts: [{ x: side * 22, y }, { x: side * (22 + Math.cos(a) * len * 0.5), y: y + Math.sin(a) * len * 0.5 - look.ruin * 4 }, { x: side * (22 + Math.cos(a) * len), y: y + Math.sin(a) * len }], w: 15 });
  }
  const bristle = look.ruin > 0.5 ? '#c9c2b0' : look.bristle;
  const tip = look.ruin > 0.5 ? '#8f8a6a' : look.tip;
  paper.sheet({ shadow: 7, rim: { color: RIM, width: 2.5 * lens }, shade: { color: SHADE, width: 9 * lens }, anchor: base }, () => {
    for (const [i, t] of tufts.entries()) paper.ribbon(t.pts.map(q), u => t.w * (1 - u * 0.25), bristle, { seed: seed * 31 + i, tear: 0.6 });
    paper.blob(body.map(q), look.body, { seed, tear: 0.9 });
    paper.inside(() => {
      // tips of the bristles
      for (const [i, t] of tufts.entries()) {
        const a = t.pts[1], b = t.pts[2];
        paper.ribbon([{ x: a.x + (b.x - a.x) * 0.55, y: a.y + (b.y - a.y) * 0.55 }, b].map(q), () => t.w, tip, { seed: seed * 17 + i, tear: 0.4 });
      }
      // lighter plane and grip
      paper.blob([{ x: -30, y: -L + 150 }, { x: -12, y: -L + 150 }, { x: -8, y: -40 }, { x: -18, y: -20 }].map(q), look.light, { seed: seed + 3, tear: 0.5 });
      paper.blob([{ x: -26, y: -60 }, { x: 26, y: -60 }, { x: 28, y: -150 }, { x: -28, y: -150 }].map(q), look.grip, { seed: seed + 4, tear: 0.6 });
      for (let k = 0; k < 4; k++) paper.line([{ x: -22, y: -75 - k * 20 }, { x: 22, y: -75 - k * 20 }].map(q), look.dark, 3 * lens);
      // cheeks
      for (const sd of [-1, 1]) {
        const c = q({ x: sd * 24, y: -L + 125 });
        const ctx = paper.context;
        ctx.beginPath(); ctx.ellipse(c.x, c.y, 9, 6, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,120,140,0.45)'; ctx.fill();
      }
      if (look.ruin > 0) {
        // stains and a drip of bleach
        paper.layer(0.4 * look.ruin, () => {
          paper.blob([{ x: -24, y: -L - 110 }, { x: 4, y: -L - 125 }, { x: 22, y: -L - 95 }, { x: -6, y: -L - 80 }].map(q), '#8d8a3a', { seed: seed + 9, tear: 1.5 });
          paper.blob([{ x: 10, y: -30 }, { x: 24, y: -40 }, { x: 22, y: -5 }].map(q), '#6f6d2c', { seed: seed + 10, tear: 1.2 });
        });
      }
      drawFace(paper, q, 1, face, { x: 0, y: -L + 92 }, 18, 15, -L + 133, 24);
    });
  });
}

/** Where a brush's handle middle is (for the hand's grip). */
export const brushGrip = (base: V, angle: number): V => place(base, angle)({ x: 0, y: -170 });
export const brushTop = (base: V, angle: number): V => place(base, angle)({ x: 0, y: -L - 150 });

/** The toothpaste tube, standing on its cap. */
export function drawTube(paper: Paper, base: V, angle: number, squash: number, face: Face, lens: number, cap: boolean): void {
  const m = place(base, angle);
  const q = (p: V) => m({ x: p.x * (1 + squash * 0.5), y: p.y * (1 - squash) });
  const capPts: V[] = [{ x: -34, y: 0 }, { x: 34, y: 0 }, { x: 32, y: -58 }, { x: -32, y: -58 }];
  const body: V[] = [
    { x: -26, y: -55 }, { x: 26, y: -55 }, { x: 62, y: -105 }, { x: 72, y: -170 }, { x: 52, y: -235 }, { x: 70, y: -300 },
    { x: 80, y: -360 }, { x: 84, y: -380 }, { x: 0, y: -384 }, { x: -84, y: -380 }, { x: -80, y: -360 }, { x: -70, y: -300 },
    { x: -52, y: -235 }, { x: -72, y: -170 }, { x: -62, y: -105 },
  ];
  paper.sheet({ shadow: 8, rim: { color: RIM, width: 2.5 * lens }, shade: { color: SHADE, width: 12 * lens }, anchor: base }, () => {
    paper.blob(body.map(q), '#f4f6f2', { seed: 501, tear: 0.8 });
    if (cap) paper.piece(capPts.map(q), '#d7263d', { seed: 502, tear: 0.5 });
    paper.inside(() => {
      // crimp at the top
      for (let k = 0; k < 9; k++) paper.line([{ x: -78 + k * 19, y: -366 }, { x: -78 + k * 19, y: -382 }].map(q), '#b9c2bd', 3 * lens);
      paper.blob([{ x: -82, y: -300 }, { x: 82, y: -300 }, { x: 82, y: -330 }, { x: -82, y: -330 }].map(q), '#2fae86', { seed: 503, tear: 0.4 });
      paper.blob([{ x: -70, y: -120 }, { x: 70, y: -120 }, { x: 70, y: -150 }, { x: -70, y: -150 }].map(q), '#2fae86', { seed: 504, tear: 0.4 });
      paper.blob([{ x: -70, y: -150 }, { x: 70, y: -150 }, { x: 70, y: -158 }, { x: -70, y: -158 }].map(q), '#d7263d', { seed: 505, tear: 0.3 });
      paper.blob([{ x: -60, y: -110 }, { x: -40, y: -110 }, { x: -48, y: -360 }, { x: -68, y: -360 }].map(q), 'rgba(255,255,255,0.9)', { seed: 506, tear: 0.4 });
      if (cap) for (let k = 0; k < 6; k++) paper.line([{ x: -26 + k * 10.5, y: -6 }, { x: -26 + k * 10.5, y: -52 }].map(q), '#a5172b', 3 * lens);
      // squeeze wrinkles at the waist
      for (const sd of [-1, 1]) paper.line([{ x: sd * 52, y: -228 }, { x: sd * 30, y: -238 }, { x: sd * 44, y: -248 }].map(q), '#c3ccc6', 3 * lens);
      drawFace(paper, q, 1, face, { x: 0, y: -262 }, 26, 17, -205, 30);
      // gold round glasses
      const ctx = paper.context;
      ctx.save();
      ctx.strokeStyle = '#c9962e'; ctx.lineWidth = 4 * lens;
      for (const sd of [-1, 1]) { const c = q({ x: sd * 26, y: -262 }); ctx.beginPath(); ctx.arc(c.x, c.y, 24, 0, Math.PI * 2); ctx.stroke(); }
      const a = q({ x: -3, y: -264 }), b = q({ x: 3, y: -264 });
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.restore();
    });
  });
}

/** The rubber duck, looking right. */
export function drawDuck(paper: Paper, base: V, angle: number, squash: number, face: Face, lens: number): void {
  const m = place(base, angle);
  const q = (p: V) => m({ x: p.x * (1 + squash * 0.5), y: p.y * (1 - squash) });
  const body: V[] = [{ x: -80, y: -10 }, { x: -96, y: -70 }, { x: -70, y: -100 }, { x: -20, y: -95 }, { x: 40, y: -100 }, { x: 78, y: -70 }, { x: 70, y: -15 }, { x: 0, y: 0 }];
  const head = circlePoly({ x: 22, y: -150 }, 56, 22);
  const beak: V[] = [{ x: 66, y: -146 }, { x: 118, y: -140 }, { x: 112, y: -124 }, { x: 66, y: -126 }];
  paper.sheet({ shadow: 7, rim: { color: RIM, width: 2.5 * lens }, shade: { color: SHADE, width: 10 * lens }, anchor: base }, () => {
    paper.blob(body.map(q), '#ffd23f', { seed: 601, tear: 0.8 });
    paper.piece(head.map(q), '#ffd23f', { seed: 602, tear: 0.8 });
    paper.blob(beak.map(q), '#ff8c1a', { seed: 603, tear: 0.6 });
    paper.inside(() => {
      paper.blob([{ x: -60, y: -60 }, { x: -10, y: -80 }, { x: 30, y: -55 }, { x: -20, y: -40 }].map(q), '#f2b51e', { seed: 604, tear: 0.6 });
      paper.blob([{ x: -10, y: -196 }, { x: 30, y: -200 }, { x: 10, y: -185 }].map(q), '#fff1a6', { seed: 605, tear: 0.5 });
      drawFace(paper, q, 1, { ...face, talk: 0 }, { x: 34, y: -160 }, 18, 11, -120, 1);
      // beak opens with the voice
      if (face.talk > 0.05) paper.blob([{ x: 70, y: -128 }, { x: 112, y: -126 }, { x: 70, y: -124 + face.talk * 22 }].map(q), '#c25f0a', { seed: 606, tear: 0.4 });
    });
  });
}
