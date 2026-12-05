import { type Paper, type V, circlePoly, hash } from '../../src';

/** How a face looks this frame: all from the scene's timeline (see main.ts). */
export interface Face {
  /** Where the eyes look, −1…1 on each axis. */
  look: V;
  /** Lid openness 0 (closed) … 1. */
  open: number;
  /** Mouth openness while talking, 0…1. */
  mouth: number;
  /** −1 frown … 1 grin (closed mouth). */
  smile: number;
  /** 0…1: eyes wider, pupils smaller. */
  shock: number;
  /** −1 knitted … 1 raised. */
  brow: number;
  /** Eyes close into happy arcs (asleep / smug). */
  arcs?: number;
  /** One eye closes (a wink), 0…1. */
  wink?: number;
}

export const FACE: Face = { look: { x: 0, y: 0 }, open: 1, mouth: 0, smile: 0.3, shock: 0, brow: 0 };

const INK = '#1d1830';

/** Eyes, brows and mouth drawn straight on the current context (call inside `paper.inside`). */
export function drawFace(g: CanvasRenderingContext2D, c: V, s: number, f: Face, o: { gap?: number; lashes?: boolean; cheeks?: string; eye?: number; iris?: string; mouthY?: number; noBrows?: boolean } = {}): void {
  const gap = (o.gap ?? 24) * s, r = (o.eye ?? 13) * s * (1 + f.shock * 0.28);
  const open = Math.max(0, Math.min(1, f.open)) * (1 - (f.arcs ?? 0));
  g.save();
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (o.cheeks) {
    g.fillStyle = o.cheeks;
    for (const side of [-1, 1]) { g.beginPath(); g.ellipse(c.x + side * (gap + r * 0.7), c.y + r * 1.25, r * 0.85, r * 0.5, 0, 0, Math.PI * 2); g.fill(); }
  }
  for (const side of [-1, 1]) {
    const e = { x: c.x + side * gap, y: c.y };
    const eyeOpen = side === 1 ? open * (1 - (f.wink ?? 0)) : open;
    if (eyeOpen > 0.08) {
      const ry = r * (0.25 + 0.75 * eyeOpen);
      g.save();
      g.beginPath(); g.ellipse(e.x, e.y, r * 0.86, ry, 0, 0, Math.PI * 2);
      g.fillStyle = '#fffdf6'; g.fill();
      g.clip();
      const ir = r * (0.62 - f.shock * 0.2), ix = e.x + f.look.x * r * 0.3, iy = e.y + f.look.y * r * 0.3 + r * 0.06;
      g.fillStyle = o.iris ?? '#3b2a20'; g.beginPath(); g.arc(ix, iy, ir, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.22)'; g.beginPath(); g.arc(ix, iy + ir * 0.35, ir * 0.62, 0, Math.PI); g.fill();
      g.fillStyle = '#0e0a14'; g.beginPath(); g.arc(ix, iy, ir * 0.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(ix - ir * 0.35, iy - ir * 0.38, ir * 0.28, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(ix + ir * 0.3, iy + ir * 0.3, ir * 0.12, 0, Math.PI * 2); g.fill();
      g.restore();
      g.strokeStyle = INK; g.lineWidth = 2.6 * s;
      g.beginPath(); g.ellipse(e.x, e.y, r * 0.86, ry, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
      if (o.lashes) {
        g.lineWidth = 2.2 * s;
        for (let k = 0; k < 3; k++) {
          const a = Math.PI * (1.2 + k * 0.17) + (side < 0 ? 0 : 0);
          const px = e.x + Math.cos(a) * r * 0.86 * side * -1 * -1, py = e.y + Math.sin(a) * ry;
          const dx = side * (k - 0.5) * 0.35 + side * 0.4;
          g.beginPath(); g.moveTo(px, py); g.lineTo(px + dx * r * 0.6, py - r * 0.45); g.stroke();
        }
      }
    } else {
      // closed: an arc (happy/asleep) or a line
      g.strokeStyle = INK; g.lineWidth = 3 * s;
      g.beginPath();
      if ((f.arcs ?? 0) > 0.5) g.arc(e.x, e.y + r * 0.3, r * 0.7, Math.PI * 1.15, Math.PI * 1.85);
      else { g.moveTo(e.x - r * 0.75, e.y); g.quadraticCurveTo(e.x, e.y + r * 0.35, e.x + r * 0.75, e.y); }
      g.stroke();
    }
    if (!o.noBrows) {
      const by = e.y - r * (1.25 + f.shock * 0.45) - f.brow * r * 0.35;
      const tilt = -f.brow * 0.25 * side + (f.brow < 0 ? 0.3 * side : 0);
      g.strokeStyle = INK; g.lineWidth = 3.4 * s;
      g.beginPath(); g.moveTo(e.x - r * 0.7, by - tilt * r * side * -1 * 0.6); g.lineTo(e.x + r * 0.7, by + tilt * r * side * -1 * -0.6); g.stroke();
    }
  }
  const my = c.y + (o.mouthY ?? 30) * s;
  if (f.mouth > 0.04) {
    const w = (11 + 6 * f.mouth) * s * (1 + f.shock * 0.2), h = (3 + 15 * f.mouth) * s;
    g.fillStyle = '#4a1426'; g.beginPath(); g.ellipse(c.x, my + h * 0.3, w, h, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ff7b96'; g.beginPath(); g.ellipse(c.x, my + h * 0.85, w * 0.6, h * 0.42, 0, Math.PI, Math.PI * 2); g.fill();
    if (h > 8 * s) { g.fillStyle = '#fff'; g.fillRect(c.x - w * 0.5, my + h * 0.3 - h + 1 * s, w, Math.min(h * 0.28, 5 * s)); }
  } else {
    g.strokeStyle = INK; g.lineWidth = 3 * s;
    g.beginPath(); g.moveTo(c.x - 11 * s, my); g.quadraticCurveTo(c.x, my + f.smile * 9 * s, c.x + 11 * s, my - f.smile * 1 * s); g.stroke();
  }
  g.restore();
}

/** A rounded rectangle polygon. */
export function rrect(x: number, y: number, w: number, h: number, r: number, n = 5): V[] {
  const pts: V[] = [];
  const corner = (cx: number, cy: number, a0: number) => { for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * Math.PI / 2; pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }); } };
  corner(x + w - r, y + r, -Math.PI / 2); corner(x + w - r, y + h - r, 0); corner(x + r, y + h - r, Math.PI / 2); corner(x + r, y + r, Math.PI);
  return pts;
}

const tf = (b: V, sx: number, sy: number, rot = 0) => (p: V): V => {
  const x = p.x * sx, y = p.y * sy, c = Math.cos(rot), s = Math.sin(rot);
  return { x: b.x + x * c - y * s, y: b.y + x * s + y * c };
};

const RIM = 'rgba(255,255,255,0.75)', SHADE = 'rgba(30,40,80,0.28)';

/** Pose shared by the cast: squash (1 = rest), tilt (rad), lean x (px), arms. */
export interface Pose { squash: number; tilt: number; lean: number; arms?: 'down' | 'up' | 'mouth' | 'hips'; lift?: number }
export const POSE: Pose = { squash: 1, tilt: 0, lean: 0, arms: 'down' };

function arm(paper: Paper, from: V, to: V, color: string, seed: number, w = 9): void {
  const mid = { x: (from.x + to.x) / 2 + (to.y - from.y) * 0.15, y: (from.y + to.y) / 2 };
  paper.tube([from, mid, to], w, w * 0.8, color, { seed, tear: 0.8 });
  paper.piece(circlePoly(to, w * 1.05, 10), color, { seed: seed + 1, tear: 0.6 });
}

/** Doña Mostaza: an old mustard jar with a red lid, curlers and turquoise cat-eye glasses. */
export function drawMostaza(paper: Paper, b: V, f: Face, p: Pose, lid: { dy: number; spin: number }): void {
  const sy = p.squash, sx = 1 / Math.sqrt(p.squash), T = tf({ x: b.x + p.lean, y: b.y }, sx, sy, p.tilt);
  const g = () => paper.context;
  paper.sheet({ shadow: 10, rim: { color: RIM, width: 3 }, shade: { color: SHADE, width: 12 }, anchor: b }, () => {
    paper.piece(rrect(-82, -190, 164, 190, 26).map(T), '#f0bb24', { seed: 401, tear: 1.2 });
    paper.piece(rrect(-70, -204, 140, 22, 6).map(T), '#e9c66a', { seed: 402, tear: 0.8 });
    if (p.arms === 'up') { arm(paper, T({ x: -74, y: -100 }), T({ x: -112, y: -200 }), '#e8ae1c', 403); arm(paper, T({ x: 74, y: -100 }), T({ x: 112, y: -200 }), '#e8ae1c', 405); }
    else { arm(paper, T({ x: -74, y: -90 }), T({ x: -96, y: -30 }), '#e8ae1c', 403); arm(paper, T({ x: 74, y: -90 }), T({ x: 96, y: -30 }), '#e8ae1c', 405); }
    paper.inside(() => {
      const c = g();
      c.fillStyle = 'rgba(255,240,170,0.55)'; c.beginPath();
      const hl = [T({ x: -62, y: -170 }), T({ x: -44, y: -170 }), T({ x: -44, y: -30 }), T({ x: -62, y: -30 })];
      hl.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.fill();
      c.fillStyle = 'rgba(160,90,0,0.35)';
      c.beginPath(); [T({ x: -82, y: -26 }), T({ x: 82, y: -26 }), T({ x: 82, y: 0 }), T({ x: -82, y: 0 })].forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.fill();
      // label
      const lab = [T({ x: -82, y: -78 }), T({ x: 82, y: -78 }), T({ x: 82, y: -28 }), T({ x: -82, y: -28 })];
      c.fillStyle = '#fff3d9'; c.beginPath(); lab.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.fill();
      c.fillStyle = '#c23a2e'; c.fillRect(0, 0, 0, 0);
      const lc = T({ x: 0, y: -46 });
      c.save(); c.translate(lc.x, lc.y); c.rotate(p.tilt); c.scale(sx, sy);
      c.fillStyle = '#b8322a'; c.font = '700 24px "Roboto Condensed", Roboto'; c.textAlign = 'center'; c.fillText('MOSTAZA', 0, 2);
      c.fillStyle = '#7b5a2a'; c.font = 'italic 600 13px Lora'; c.fillText('antigua · desde 1987', 0, 18);
      c.restore();
      drawFace(c, T({ x: 0, y: -132 }), 1.05, f, { gap: 26, cheeks: 'rgba(240,110,60,0.35)', iris: '#4a3218' });
      // cat-eye glasses
      c.save(); const gc = T({ x: 0, y: -132 }); c.translate(gc.x, gc.y); c.rotate(p.tilt);
      c.strokeStyle = '#18a7a0'; c.lineWidth = 4.5;
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 8, -4); c.quadraticCurveTo(s * 18, 16, s * 34, 12); c.quadraticCurveTo(s * 48, 6, s * 50, -16); c.quadraticCurveTo(s * 30, -14, s * 8, -4); c.stroke(); }
      c.beginPath(); c.moveTo(-8, -4); c.quadraticCurveTo(0, -9, 8, -4); c.stroke();
      c.strokeStyle = 'rgba(24,167,160,0.6)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-50, -10); c.quadraticCurveTo(-70, 40, -40, 70); c.stroke();
      c.fillStyle = '#5a3015'; c.beginPath(); c.arc(30, 32, 3, 0, Math.PI * 2); c.fill();
      c.restore();
    });
  });
  // lid with curlers (its own sheet: it can pop off)
  const lc = T({ x: 0, y: -206 });
  const L = tf({ x: lc.x, y: lc.y - lid.dy }, 1, 1, p.tilt + lid.spin);
  paper.sheet({ shadow: 8, rim: { color: RIM, width: 2.5 }, shade: { color: SHADE, width: 8 }, anchor: lc }, () => {
    paper.piece(rrect(-78, -36, 156, 40, 8).map(L), '#d8343c', { seed: 410, tear: 0.9 });
    const colors = ['#ff9ec4', '#8fd3ff', '#ff9ec4', '#b9f0a0'];
    for (let i = 0; i < 4; i++) {
      const x = -54 + i * 36;
      paper.piece(rrect(x - 15, -66, 30, 34, 10).map(L), colors[i], { seed: 411 + i, tear: 0.6 });
    }
    paper.inside(() => {
      const c = paper.context;
      c.strokeStyle = 'rgba(90,10,20,0.45)'; c.lineWidth = 2.5;
      for (let i = 0; i < 9; i++) { const a = L({ x: -70 + i * 17.5, y: -30 }), z = L({ x: -70 + i * 17.5, y: 0 }); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(z.x, z.y); c.stroke(); }
      c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 2;
      for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) { const x = -54 + i * 36; const a = L({ x: x - 14, y: -60 + k * 10 }), z = L({ x: x + 14, y: -60 + k * 10 }); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(z.x, z.y); c.stroke(); }
    });
  });
}

/** Nati: a strawberry yogurt, foil lid peeled up like a fringe, lashes and blush. */
export function drawNati(paper: Paper, b: V, f: Face, p: Pose): void {
  const sy = p.squash, sx = 1 / Math.sqrt(p.squash), T = tf({ x: b.x + p.lean, y: b.y - (p.lift ?? 0) }, sx, sy, p.tilt);
  paper.sheet({ shadow: 10, rim: { color: RIM, width: 3 }, shade: { color: SHADE, width: 11 }, anchor: b }, () => {
    const arms = p.arms ?? 'down', skin = '#f7efe6';
    if (arms === 'up') { arm(paper, T({ x: -58, y: -80 }), T({ x: -100, y: -170 }), skin, 501, 8); arm(paper, T({ x: 58, y: -80 }), T({ x: 100, y: -170 }), skin, 503, 8); }
    else if (arms === 'mouth') { arm(paper, T({ x: 56, y: -70 }), T({ x: 18, y: -62 }), skin, 501, 8); arm(paper, T({ x: -56, y: -70 }), T({ x: -82, y: -22 }), skin, 503, 8); }
    else { arm(paper, T({ x: -58, y: -76 }), T({ x: -80, y: -20 }), skin, 501, 8); arm(paper, T({ x: 58, y: -76 }), T({ x: 80, y: -20 }), skin, 503, 8); }
    paper.piece([T({ x: -72, y: -150 }), T({ x: 72, y: -150 }), T({ x: 56, y: 0 }), T({ x: -56, y: 0 })], skin, { seed: 505, tear: 1 });
    paper.piece(rrect(-78, -162, 156, 18, 6).map(T), '#ffffff', { seed: 506, tear: 0.6 });
    // the peeled foil: a fringe flipping up from the rim
    const fl = [T({ x: -70, y: -160 }), T({ x: -30, y: -196 }), T({ x: 30, y: -214 }), T({ x: 72, y: -186 }), T({ x: 40, y: -168 }), T({ x: 0, y: -170 })];
    paper.blob(fl, '#e9a9c7', { seed: 507, tear: 1 });
    paper.inside(() => {
      const c = paper.context;
      c.fillStyle = '#ff6f9f';
      c.beginPath(); [T({ x: -62, y: -46 }), T({ x: 62, y: -46 }), T({ x: 56, y: 0 }), T({ x: -56, y: 0 })].forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.fill();
      c.fillStyle = '#d93e70';
      for (let i = 0; i < 7; i++) { const q = T({ x: -48 + i * 16, y: -24 + (i % 2) * 10 }); c.beginPath(); c.ellipse(q.x, q.y, 5, 6.5, 0, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = '#ffe14d';
      for (let i = 0; i < 7; i++) { const q = T({ x: -48 + i * 16, y: -26 + (i % 2) * 10 }); c.fillRect(q.x - 1, q.y - 1, 2, 2); }
      c.fillStyle = 'rgba(255,255,255,0.55)';
      const fs = [T({ x: -40, y: -190 }), T({ x: 20, y: -206 }), T({ x: 50, y: -190 })]; c.beginPath(); fs.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.7)'; c.stroke();
      drawFace(c, T({ x: 0, y: -100 }), 1.0, f, { gap: 24, lashes: true, cheeks: 'rgba(255,90,140,0.38)', iris: '#6a3a8a', mouthY: 30 });
    });
  });
}

/** Bruno: a milk carton, gable-top quiff, half-lidded deadpan eyes and a milk moustache. */
export function drawBruno(paper: Paper, b: V, f: Face, p: Pose): void {
  const sy = p.squash, sx = 1 / Math.sqrt(p.squash), T = tf({ x: b.x + p.lean, y: b.y }, sx, sy, p.tilt);
  paper.sheet({ shadow: 12, rim: { color: RIM, width: 3 }, shade: { color: SHADE, width: 14 }, anchor: b }, () => {
    arm(paper, T({ x: -82, y: -120 }), T({ x: -104, y: -40 }), '#eef3f8', 601, 10);
    arm(paper, T({ x: 82, y: -120 }), T({ x: 104, y: -40 }), '#eef3f8', 603, 10);
    paper.piece([T({ x: -88, y: -300 }), T({ x: 88, y: -300 }), T({ x: 88, y: 0 }), T({ x: -88, y: 0 })], '#f4f7fb', { seed: 605, tear: 1.2 });
    paper.piece([T({ x: -88, y: -298 }), T({ x: 0, y: -360 }), T({ x: 88, y: -298 })], '#dfe7f0', { seed: 606, tear: 1 });
    paper.piece([T({ x: -20, y: -352 }), T({ x: 20, y: -352 }), T({ x: 16, y: -384 }), T({ x: -12, y: -388 })], '#e8eef5', { seed: 607, tear: 0.8 });
    paper.inside(() => {
      const c = paper.context;
      const band = [T({ x: -88, y: -296 }), T({ x: 88, y: -296 }), T({ x: 88, y: -150 }), T({ x: -88, y: -150 })];
      c.fillStyle = '#7fb8f2'; c.beginPath(); band.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.fill();
      c.fillStyle = '#1d1830';
      const spots: [number, number, number][] = [[-60, -110, 20], [40, -80, 26], [-20, -40, 16], [70, -20, 14], [-70, -30, 12]];
      for (const [x, y, r] of spots) { const q = T({ x, y }); c.beginPath(); c.ellipse(q.x, q.y, r * 1.2, r, 0.3, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = 'rgba(60,90,140,0.25)'; const sd = [T({ x: 40, y: -360 }), T({ x: 88, y: -298 }), T({ x: 88, y: 0 }), T({ x: 60, y: 0 })]; c.beginPath(); sd.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.fill();
      const lc = T({ x: 0, y: -168 });
      c.save(); c.translate(lc.x, lc.y); c.rotate(p.tilt); c.fillStyle = '#ffffff'; c.font = '800 26px "Open Sans"'; c.textAlign = 'center'; c.fillText('LECHE', 0, 4); c.restore();
      drawFace(c, T({ x: 0, y: -236 }), 1.1, f, { gap: 30, iris: '#2b3a5a', mouthY: 36 });
      // heavy lids: deadpan
      if (f.shock < 0.5) {
        c.fillStyle = '#6aa3de';
        for (const s of [-1, 1]) { const e = T({ x: s * 33, y: -236 }); c.beginPath(); c.ellipse(e.x, e.y - 8, 17, 9, 0, Math.PI, Math.PI * 2); c.fill(); c.fillRect(e.x - 17, e.y - 9, 34, 4); c.strokeStyle = '#1d1830'; c.lineWidth = 3; c.beginPath(); c.moveTo(e.x - 16, e.y - 5); c.lineTo(e.x + 16, e.y - 5); c.stroke(); }
      }
      // milk moustache
      const m = T({ x: 0, y: -212 });
      c.fillStyle = '#ffffff';
      c.beginPath(); c.moveTo(m.x - 38, m.y + 6);
      for (let i = 0; i <= 6; i++) c.quadraticCurveTo(m.x - 38 + i * 12.6 - 6, m.y - 10 + (i % 2) * 4, m.x - 38 + i * 12.6, m.y + 2);
      c.lineTo(m.x + 38, m.y + 6); c.quadraticCurveTo(m.x + 20, m.y + 22, m.x + 12, m.y + 14); c.quadraticCurveTo(m.x, m.y + 26, m.x - 12, m.y + 14); c.quadraticCurveTo(m.x - 20, m.y + 22, m.x - 38, m.y + 6); c.fill();
      c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(m.x + 30, m.y + 26, 3.5, 6, 0, 0, Math.PI * 2); c.fill();
    });
  });
}

/** An egg: Toño (stamped 6, speckled) or one of the sleepy others. */
export function drawEgg(paper: Paper, b: V, f: Face, p: Pose & { roll?: number }, o: { hero?: boolean; seed: number; color?: string; size?: number; sweat?: number }): void {
  const k = o.size ?? 1, sy = p.squash, sx = 1 / Math.sqrt(p.squash);
  const rotc = { x: b.x + p.lean, y: b.y - 48 * k * sy };
  const rot = p.tilt + (p.roll ?? 0);
  const T = (q: V): V => {
    const x = q.x * sx * k, y = (q.y + 48) * sy * k, c = Math.cos(rot), s = Math.sin(rot);
    return { x: rotc.x + x * c - y * s, y: rotc.y + x * s + y * c };
  };
  const shell: V[] = Array.from({ length: 30 }, (_, i) => {
    const a = (i / 30) * Math.PI * 2, top = Math.sin(a) < 0;
    return { x: Math.cos(a) * (top ? 33 : 37), y: -48 + Math.sin(a) * (top ? 56 : 42) - 0 };
  });
  paper.sheet({ shadow: 7, rim: { color: RIM, width: 2.5 }, shade: { color: 'rgba(120,70,30,0.25)', width: 9 * k }, anchor: b }, () => {
    paper.piece(shell.map(T), o.color ?? (o.hero ? '#f4dfbe' : '#f3ede4'), { seed: o.seed, tear: 0.8 });
    paper.inside(() => {
      const c = paper.context;
      if (o.hero) {
        c.fillStyle = 'rgba(140,80,30,0.35)';
        for (let i = 0; i < 14; i++) { const q = T({ x: (hash(i * 3.1) - 0.5) * 60, y: -90 + hash(i * 7.7) * 85 }); c.beginPath(); c.arc(q.x, q.y, 1.4 + hash(i) * 1.6, 0, Math.PI * 2); c.fill(); }
        // the red ink stamp: "6"
        const sc = T({ x: 20, y: -18 });
        c.save(); c.translate(sc.x, sc.y); c.rotate(rot - 0.2); c.scale(k, k);
        c.strokeStyle = 'rgba(200,30,50,0.85)'; c.lineWidth = 2.2; c.beginPath(); c.ellipse(0, 0, 13, 10, 0, 0, Math.PI * 2); c.stroke();
        c.fillStyle = 'rgba(200,30,50,0.9)'; c.font = '700 15px "Courier New", Courier'; c.textAlign = 'center'; c.fillText('6', 0, 5);
        c.restore();
      }
      drawFace(c, T({ x: 0, y: -58 }), 0.62 * k, f, { gap: 22, eye: 15, cheeks: o.hero ? 'rgba(255,120,90,0.35)' : undefined, mouthY: 30 });
    });
  });
  if ((o.sweat ?? 0) > 0.05) {
    const c = paper.context, q = T({ x: 34, y: -80 });
    c.save(); c.globalAlpha = Math.min(1, o.sweat!); c.fillStyle = '#9ad8ff'; c.strokeStyle = '#2b5f8a'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(q.x, q.y - 12 * k); c.quadraticCurveTo(q.x + 8 * k, q.y + 2, q.x, q.y + 6 * k); c.quadraticCurveTo(q.x - 8 * k, q.y + 2, q.x, q.y - 12 * k); c.fill(); c.stroke(); c.restore();
  }
}

/** The cardboard egg tray: drawn after the eggs so the cups hold them. */
export function drawTray(paper: Paper, x0: number, n: number, pitch: number, y: number): void {
  paper.sheet({ shadow: 8, rim: { color: 'rgba(255,250,235,0.6)', width: 2 }, shade: { color: 'rgba(80,60,40,0.3)', width: 8 } }, () => {
    const pts: V[] = [{ x: x0 - 30, y }, { x: x0 - 30, y: y - 30 }];
    for (let i = 0; i < n; i++) { const cx = x0 + i * pitch; pts.push({ x: cx - pitch * 0.46, y: y - 30 }, { x: cx - pitch * 0.3, y: y - 44 }, { x: cx, y: y - 22 }, { x: cx + pitch * 0.3, y: y - 44 }, { x: cx + pitch * 0.46, y: y - 30 }); }
    pts.push({ x: x0 + (n - 1) * pitch + 30, y: y - 30 }, { x: x0 + (n - 1) * pitch + 30, y });
    paper.piece(pts, '#cdb99a', { seed: 700, tear: 1 });
    paper.inside(() => {
      const c = paper.context; c.strokeStyle = 'rgba(110,85,55,0.35)'; c.lineWidth = 2;
      for (let i = 0; i < n; i++) { const cx = x0 + i * pitch; c.beginPath(); c.moveTo(cx, y - 20); c.lineTo(cx, y - 2); c.stroke(); }
    });
  });
}

/** Pepe the cucumber: long, bumpy, smug. `c` is its center, `ang` its tilt. */
export function drawPepino(paper: Paper, c0: V, ang: number, f: Face, o: { blush?: number; seed?: number; scale?: number } = {}): void {
  const k = o.scale ?? 1, T = tf(c0, k, k, ang);
  const body: V[] = [{ x: -190, y: 4 }, { x: -170, y: -34 }, { x: -60, y: -46 }, { x: 80, y: -46 }, { x: 186, y: -30 }, { x: 196, y: 2 }, { x: 180, y: 34 }, { x: 60, y: 44 }, { x: -80, y: 42 }, { x: -176, y: 32 }];
  paper.sheet({ shadow: 9, rim: { color: 'rgba(230,255,200,0.7)', width: 3 }, shade: { color: 'rgba(10,40,20,0.35)', width: 12 }, anchor: c0 }, () => {
    paper.blob(body.map(T), '#2f8a3e', { seed: o.seed ?? 800, tear: 1.2 });
    paper.piece([T({ x: -196, y: -4 }), T({ x: -214, y: -12 }), T({ x: -214, y: 8 })], '#6b5a2a', { seed: 801, tear: 0.5 });
    paper.inside(() => {
      const g = paper.context;
      g.strokeStyle = 'rgba(150,215,110,0.55)'; g.lineWidth = 7 * k;
      for (const yy of [-26, -6, 16]) { g.beginPath(); const a = T({ x: -170, y: yy }), m = T({ x: 0, y: yy - 4 }), z = T({ x: 170, y: yy }); g.moveTo(a.x, a.y); g.quadraticCurveTo(m.x, m.y, z.x, z.y); g.stroke(); }
      g.fillStyle = 'rgba(20,70,25,0.7)';
      for (let i = 0; i < 26; i++) { const q = T({ x: -170 + hash(i * 1.7 + 3) * 330, y: -36 + hash(i * 5.3 + 1) * 70 }); g.beginPath(); g.arc(q.x, q.y, 2.4 * k, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,0.18)'; const hl = [T({ x: -150, y: -36 }), T({ x: 150, y: -38 }), T({ x: 150, y: -28 }), T({ x: -150, y: -26 })]; g.beginPath(); hl.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y))); g.fill();
      if ((o.blush ?? 0) > 0) { g.fillStyle = `rgba(255,90,120,${0.5 * o.blush!})`; for (const s of [-1, 1]) { const q = T({ x: 95 + s * 42, y: 12 }); g.beginPath(); g.ellipse(q.x, q.y, 16 * k, 8 * k, ang, 0, Math.PI * 2); g.fill(); } }
      drawFace(g, T({ x: 95, y: -8 }), 0.9 * k, f, { gap: 26, iris: '#2a4a18', mouthY: 28 });
      // a cocky eyebrow
      g.strokeStyle = '#123a16'; g.lineWidth = 4 * k; const e0 = T({ x: 112, y: -36 }), e1 = T({ x: 140, y: -44 }); g.beginPath(); g.moveTo(e0.x, e0.y); g.lineTo(e1.x, e1.y); g.stroke();
    });
  });
}

/** A lettuce head and two carrots: the drawer's extras. */
export function drawVeg(paper: Paper, lettuce: V, carrot: V, t: number): void {
  paper.sheet({ shadow: 7, rim: { color: 'rgba(230,255,200,0.6)', width: 2 }, shade: { color: 'rgba(20,60,20,0.3)', width: 10 }, anchor: lettuce }, () => {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (1.05 + (i / 8) * 0.9), r = 70 + (i % 3) * 12;
      const c = { x: lettuce.x + Math.cos(a) * r * 0.75, y: lettuce.y - 66 + Math.sin(a) * r * 0.6 };
      paper.blob(circlePoly(c, 40 + (i % 2) * 8, 9, 50), i % 2 ? '#7cc95a' : '#94d86c', { seed: 820 + i, tear: 3 });
    }
    paper.blob(circlePoly({ x: lettuce.x, y: lettuce.y - 52 }, 52, 12, 74), '#a6e07a', { seed: 830, tear: 3 });
    paper.inside(() => {
      const g = paper.context; g.strokeStyle = 'rgba(240,255,220,0.7)'; g.lineWidth = 3;
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.45; g.beginPath(); g.moveTo(lettuce.x, lettuce.y - 10); g.quadraticCurveTo(lettuce.x + Math.cos(a) * 40, lettuce.y - 50 + Math.sin(a) * 20, lettuce.x + Math.cos(a) * 70, lettuce.y - 60 + Math.sin(a) * 50); g.stroke(); }
    });
  });
  paper.sheet({ shadow: 6, rim: { color: 'rgba(255,230,190,0.6)', width: 2 }, anchor: carrot }, () => {
    for (let i = 0; i < 2; i++) {
      const b = { x: carrot.x + i * 46, y: carrot.y };
      const sway = Math.sin(t * 1.3 + i) * 3;
      paper.ribbon([{ x: b.x, y: b.y }, { x: b.x + 6, y: b.y - 60 }, { x: b.x + 10, y: b.y - 120 }], u => 18 * (1 - u * 0.85), i ? '#f07a2a' : '#f58b33', { seed: 840 + i, tear: 1 });
      for (let j = 0; j < 3; j++) paper.ribbon([{ x: b.x + 10, y: b.y - 118 }, { x: b.x + 10 + (j - 1) * 16 + sway, y: b.y - 160 }, { x: b.x + 10 + (j - 1) * 28 + sway * 1.5, y: b.y - 196 }], u => 7 * (1 - u * 0.7), '#4aa84a', { seed: 850 + i * 3 + j, tear: 1 });
    }
  });
}

/** The tupper with "NO TOCAR" masking tape, asleep on the middle shelf. */
export function drawTupper(paper: Paper, b: V, f: Face): void {
  paper.sheet({ shadow: 8, rim: { color: RIM, width: 2.5 }, shade: { color: SHADE, width: 8 }, anchor: b }, () => {
    paper.piece(rrect(b.x - 100, b.y - 86, 200, 86, 14), 'rgba(236,244,240,0.96)', { seed: 900, tear: 0.8 });
    paper.piece(rrect(b.x - 108, b.y - 104, 216, 24, 10), '#3f7fe0', { seed: 901, tear: 0.8 });
    paper.inside(() => {
      const g = paper.context;
      g.fillStyle = 'rgba(200,120,60,0.55)'; g.fillRect(b.x - 96, b.y - 56, 192, 50);
      g.fillStyle = 'rgba(160,80,40,0.5)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(b.x - 80 + i * 32, b.y - 40 + (i % 2) * 14, 9, 0, Math.PI * 2); g.fill(); }
      g.save(); g.translate(b.x, b.y - 66); g.rotate(-0.06); g.fillStyle = '#efe2b0'; g.fillRect(-66, -14, 132, 26);
      g.fillStyle = '#c01f2f'; g.font = '700 18px "Comic Relief", "Courier New"'; g.textAlign = 'center'; g.fillText('NO TOCAR', 0, 6); g.restore();
      drawFace(g, { x: b.x + 54, y: b.y - 28 }, 0.55, f, { gap: 20, mouthY: 22, noBrows: true });
    });
  });
}

/** The owner's hand: striped sleeve, red nails. `tip` = palm center, `ang` points the fingers, `grip` 0 open … 1 closed. */
export function drawHand(paper: Paper, tip: V, ang: number, grip: number): void {
  const T = tf(tip, 1, 1, ang);
  paper.sheet({ shadow: 22, rim: { color: 'rgba(255,240,220,0.8)', width: 4 }, shade: { color: 'rgba(120,50,30,0.3)', width: 18 }, anchor: tip }, () => {
    // sleeve: off toward −x of the hand frame
    paper.piece([T({ x: -150, y: -78 }), T({ x: -900, y: -110 }), T({ x: -900, y: 110 }), T({ x: -150, y: 80 })], '#f6f1e8', { seed: 950, tear: 2 });
    paper.piece([T({ x: -110, y: -62 }), T({ x: 30, y: -66 }), T({ x: 50, y: 50 }), T({ x: -110, y: 58 })], '#f2b48e', { seed: 951, tear: 1.4 });
    paper.piece([T({ x: -110, y: -64 }), T({ x: -96, y: -64 }), T({ x: -90, y: 60 }), T({ x: -110, y: 60 })], '#f2b48e', { seed: 952, tear: 1 });
    for (let i = 0; i < 4; i++) {
      const y = -46 + i * 30, L = 92 - Math.abs(i - 1.3) * 12;
      const bend = grip * 1.3;
      const p0 = T({ x: 28, y }), p1 = T({ x: 28 + L * 0.55 * Math.cos(bend * 0.6), y: y + L * 0.55 * Math.sin(bend * 0.6) * 0.6 });
      const p2 = T({ x: 28 + L * 0.55 * Math.cos(bend * 0.6) + L * 0.45 * Math.cos(bend * 1.6), y: y + (L * 0.55 * Math.sin(bend * 0.6) + L * 0.45 * Math.sin(bend * 1.6)) * 0.6 });
      paper.tube([p0, p1, p2], 13, 11, '#f4bb96', { seed: 960 + i, tear: 0.7 });
    }
    paper.tube([T({ x: -40, y: 50 }), T({ x: 10, y: 92 - grip * 30 }), T({ x: 58 - grip * 20, y: 104 - grip * 50 })], 16, 12, '#efb08a', { seed: 970, tear: 0.7 });
    paper.inside(() => {
      const g = paper.context;
      g.fillStyle = '#e8433f';
      for (let i = 0; i < 8; i++) { const a = T({ x: -170 - i * 90, y: -120 }), b2 = T({ x: -170 - i * 90, y: 120 }), c = T({ x: -205 - i * 90, y: 120 }), d = T({ x: -205 - i * 90, y: -120 }); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b2.x, b2.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y); g.fill(); }
      g.strokeStyle = 'rgba(150,70,50,0.35)'; g.lineWidth = 3;
      const k0 = T({ x: -60, y: -20 }), k1 = T({ x: 0, y: 30 }); g.beginPath(); g.moveTo(k0.x, k0.y); g.quadraticCurveTo(k1.x, k0.y, k1.x, k1.y); g.stroke();
    });
  });
  // nails (on top, small)
  const g = paper.context; g.save(); g.fillStyle = '#d61f3c';
  for (let i = 0; i < 4; i++) {
    const y = -46 + i * 30, L = 92 - Math.abs(i - 1.3) * 12, bend = grip * 1.3;
    const q = T({ x: 28 + L * 0.55 * Math.cos(bend * 0.6) + L * 0.4 * Math.cos(bend * 1.6), y: y + (L * 0.55 * Math.sin(bend * 0.6) + L * 0.4 * Math.sin(bend * 1.6)) * 0.6 });
    g.beginPath(); g.ellipse(q.x, q.y, 7, 5.5, ang + bend * 1.6, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}
