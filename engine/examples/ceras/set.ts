import { type Paper, type V, type View, clamp, hash, hatch, lerp, noise1, sketch, smoothstep } from '../../src';
import { mix } from './color';

/** Everything about the desk, the box and the sheet of paper that isn't a character. */

export const DESK_Y = 1250;
export const BOX = { x0: 150, x1: 870, top: 1040, back: 960 };
export const FOLIO: V[] = [{ x: 1168, y: 1252 }, { x: 1528, y: 1252 }, { x: 1552, y: 742 }, { x: 1196, y: 730 }];

/** Graph-paper wall that goes from moonlit blue to morning cream. */
export function drawWall(paper: Paper, v: View, day: number): void {
  const g = paper.context;
  g.fillStyle = mix('#28306a', '#f4ead2', day);
  g.fillRect(v.from, v.top, v.to - v.from, v.bottom - v.top);
  g.strokeStyle = day > 0.5 ? 'rgba(80, 140, 210, 0.35)' : 'rgba(150, 175, 255, 0.22)';
  g.lineWidth = 2;
  const s = 44;
  g.beginPath();
  for (let x = Math.floor(v.from / s) * s; x < v.to; x += s) { g.moveTo(x, v.top); g.lineTo(x, v.bottom); }
  for (let y = Math.floor(v.top / s) * s; y < v.bottom; y += s) { g.moveTo(v.from, y); g.lineTo(v.to, y); }
  g.stroke();
  // red margin line of the notebook
  g.strokeStyle = 'rgba(230, 70, 90, 0.55)'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(-160, v.top); g.lineTo(-160, v.bottom); g.stroke();
}

/** The window: night sky with a crescent moon, or a sunrise; scribbled clouds. */
export function drawWindow(paper: Paper, t: number, day: number, sunrise: number): void {
  const g = paper.context;
  const x0 = 250, x1 = 790, y0 = 170, y1 = 690;
  const sky = g.createLinearGradient(0, y0, 0, y1);
  sky.addColorStop(0, mix('#0b1238', '#6ec3f2', day));
  sky.addColorStop(1, mix('#2d3d8e', '#ffd9a1', day));
  paper.sheet({ shadow: 10, texture: 0.2 }, () => {
    paper.piece([{ x: x0 - 34, y: y0 - 34 }, { x: x1 + 34, y: y0 - 34 }, { x: x1 + 34, y: y1 + 40 }, { x: x0 - 34, y: y1 + 40 }], mix('#5b3f7a', '#e8603c', day), { seed: 801, tear: 1.6 });
    paper.inside(() => { const g = paper.context;
      hatch(g, { x: x0 - 40, y: y0 - 40, w: x1 - x0 + 80, h: y1 - y0 + 90 }, { seed: 802, angle: 0.4, spacing: 11, length: 26, width: 3, colors: [mix('#3a2656', '#b93c24', day), mix('#7d5fa3', '#ff8a5c', day)], alpha: 0.45 });
    });
  });
  g.save();
  g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
  g.fillStyle = sky; g.fillRect(x0, y0, x1 - x0, y1 - y0);
  // stars
  if (day < 1) {
    for (let k = 0; k < 26; k++) {
      const sx = x0 + hash(k * 3.1) * (x1 - x0), sy = y0 + hash(k * 7.7) * (y1 - y0) * 0.75;
      const tw = 0.6 + 0.4 * Math.sin(t * 3 + k);
      g.fillStyle = `rgba(255, 245, 200, ${(1 - day) * tw})`;
      g.beginPath(); g.arc(sx, sy, 2 + hash(k) * 2.5, 0, Math.PI * 2); g.fill();
    }
  }
  // moon sinks, sun rises
  const my = lerp(330, 760, sunrise);
  g.fillStyle = '#fff3c4';
  g.beginPath(); g.arc(640, my, 58, 0, Math.PI * 2); g.fill();
  g.fillStyle = mix('#1a2560', '#ffd9a1', day);
  g.beginPath(); g.arc(666, my - 16, 52, 0, Math.PI * 2); g.fill();
  if (sunrise > 0) {
    const sy = lerp(760, 420, smoothstep(0.2, 1, sunrise));
    g.fillStyle = '#ffcf3a';
    g.beginPath(); g.arc(420, sy, 70, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ff9f1c'; g.lineWidth = 9; g.lineCap = 'round';
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + t * 0.4;
      g.beginPath(); g.moveTo(420 + Math.cos(a) * 88, sy + Math.sin(a) * 88); g.lineTo(420 + Math.cos(a) * 118, sy + Math.sin(a) * 118); g.stroke();
    }
  }
  // scribble clouds
  for (let c = 0; c < 2; c++) {
    const cx = 380 + c * 260 + Math.sin(t * 0.2 + c) * 20, cy = 280 + c * 150;
    const pts: V[] = [];
    for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; pts.push({ x: cx + Math.cos(a) * (90 + 20 * Math.sin(a * 3)), y: cy + Math.sin(a) * 34 }); }
    g.fillStyle = mix('rgba(120,140,220,0.5)', '#ffffff', day);
    g.globalAlpha = 0.75;
    g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill();
    g.globalAlpha = 1;
    sketch(g, pts, { seed: 810 + c, boil: paper.boil, jitter: 3, passes: 2 }, { color: mix('#8fa0ff', '#9ad0ff', day), width: 3, alpha: 0.7 });
  }
  g.restore();
  // window bars
  paper.sheet({ shadow: 6, texture: 0.2 }, () => {
    const bar = mix('#4b3468', '#d9532f', day);
    paper.piece([{ x: (x0 + x1) / 2 - 10, y: y0 }, { x: (x0 + x1) / 2 + 10, y: y0 }, { x: (x0 + x1) / 2 + 10, y: y1 }, { x: (x0 + x1) / 2 - 10, y: y1 }], bar, { seed: 820, tear: 1 });
    paper.piece([{ x: x0, y: (y0 + y1) / 2 - 10 }, { x: x1, y: (y0 + y1) / 2 - 10 }, { x: x1, y: (y0 + y1) / 2 + 10 }, { x: x0, y: (y0 + y1) / 2 + 10 }], bar, { seed: 821, tear: 1 });
  });
}

/** A kid's crayon drawing taped to the wall (a house, a sun, a family of stick crayons). */
export function drawPinned(paper: Paper, day: number): void {
  const g = paper.context;
  const pts = [{ x: 920, y: 260 }, { x: 1250, y: 250 }, { x: 1262, y: 560 }, { x: 928, y: 572 }];
  paper.sheet({ shadow: 9, texture: 0.3 }, () => {
    paper.piece(pts, mix('#8890c0', '#fffaf0', day), { seed: 830, tear: 2 });
    paper.inside(() => { const g = paper.context;
      g.lineCap = 'round'; g.lineJoin = 'round';
      sketch(g, [{ x: 990, y: 520 }, { x: 990, y: 430 }, { x: 1060, y: 370 }, { x: 1130, y: 430 }, { x: 1130, y: 520 }], { seed: 831, boil: paper.boil, closed: false, jitter: 3 }, { color: '#e2483c', width: 7 });
      sketch(g, [{ x: 1040, y: 520 }, { x: 1040, y: 470 }, { x: 1075, y: 470 }, { x: 1075, y: 520 }], { seed: 832, boil: paper.boil, closed: false, jitter: 2 }, { color: '#3f6fd8', width: 6 });
      const sun: V[] = []; for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; sun.push({ x: 1195 + Math.cos(a) * 30, y: 320 + Math.sin(a) * 30 }); }
      sketch(g, sun, { seed: 833, boil: paper.boil, jitter: 3 }, { color: '#f2b705', width: 7 });
      sketch(g, [{ x: 950, y: 540 }, { x: 1240, y: 530 }], { seed: 834, boil: paper.boil, closed: false, jitter: 3 }, { color: '#3c9a4c', width: 8 });
    });
  });
  // tape
  for (const [x, y, a] of [[930, 262, -0.5], [1250, 252, 0.5]] as const) {
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = 'rgba(240, 225, 170, 0.8)'; g.fillRect(-36, -13, 72, 26);
    g.restore();
  }
}

/** Desk top (a receding wooden band) and its front face. */
export function drawDesk(paper: Paper, v: View, day: number): void {
  paper.sheet({ shadow: 0, texture: 0.3, edge: false }, () => {
    paper.piece([{ x: v.from, y: 1150 }, { x: v.to, y: 1150 }, { x: v.to, y: 1340 }, { x: v.from, y: 1340 }], mix('#5b3c4a', '#e0a96a', day), { seed: 840, tear: 0.5 });
    paper.inside(() => { const g = paper.context;
      hatch(g, { x: v.from, y: 1150, w: v.to - v.from, h: 190 }, { seed: 841, angle: 0.05, spacing: 12, length: 60, width: 2.5, colors: [mix('#3b2533', '#b97a42', day), mix('#7a5566', '#f3c690', day)], alpha: 0.5, density: 0.7 });
    });
  });
  paper.sheet({ shadow: 0, texture: 0.3, edge: false }, () => {
    paper.piece([{ x: v.from, y: 1334 }, { x: v.to, y: 1334 }, { x: v.to, y: v.bottom + 50 }, { x: v.from, y: v.bottom + 50 }], mix('#3a2432', '#a8633a', day), { seed: 842, tear: 0.5 });
    paper.inside(() => { const g = paper.context;
      hatch(g, { x: v.from, y: 1334, w: v.to - v.from, h: v.bottom - 1334 + 50 }, { seed: 843, angle: 0.02, spacing: 14, length: 90, width: 3, colors: [mix('#2a1823', '#7f4527', day), mix('#5a3a4a', '#c98250', day)], alpha: 0.45, density: 0.7 });
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(v.from, 1334, v.to - v.from, 8);
    });
  });
}

/** Inside of the box (behind the crayons) and its open lid. */
export function drawBoxBack(paper: Paper): void {
  paper.sheet({ shadow: 10, texture: 0.25 }, () => {
    paper.piece([{ x: BOX.x0 + 10, y: BOX.back }, { x: BOX.x1 - 10, y: BOX.back }, { x: BOX.x1 + 20, y: 700 }, { x: BOX.x0 - 20, y: 700 }], '#1d4aa8', { seed: 850, tear: 1.5 });
    paper.piece([{ x: BOX.x0 + 10, y: BOX.back }, { x: BOX.x1 - 10, y: BOX.back }, { x: BOX.x1, y: BOX.top + 20 }, { x: BOX.x0, y: BOX.top + 20 }], '#16307a', { seed: 851, tear: 1 });
    paper.inside(() => { const g = paper.context;
      hatch(g, { x: BOX.x0 - 20, y: 700, w: BOX.x1 - BOX.x0 + 40, h: 360 }, { seed: 852, angle: 1.3, spacing: 12, length: 30, width: 3, colors: ['#163a8a', '#3a6ad0'], alpha: 0.45 });
      // the lid's inside: a printed rainbow of colours
      const cols = ['#e63946', '#f4a51c', '#ffd23a', '#3fb950', '#2f7de1', '#8f4bd6'];
      cols.forEach((c, k) => { g.fillStyle = c; g.globalAlpha = 0.85; g.fillRect(BOX.x0 + 40 + k * 108, 760, 80, 60); });
      g.globalAlpha = 1;
    });
  });
}

/** The front panel: blue cardboard, a big CERAS, a rainbow, Martina's name on masking tape. */
export function drawBoxFront(paper: Paper): void {
  const g = paper.context;
  const { x0, x1, top } = BOX;
  paper.sheet({ shadow: 14, rim: { color: 'rgba(255,255,255,0.4)', width: 5 }, shade: { color: 'rgba(0,0,40,0.3)', width: 22 }, texture: 0.3 }, () => {
    paper.piece([{ x: x0, y: top }, { x: x1, y: top }, { x: x1 + 6, y: DESK_Y + 6 }, { x: x0 - 6, y: DESK_Y + 6 }], '#2457c5', { seed: 860, tear: 1.6 });
    paper.inside(() => { const g = paper.context;
      hatch(g, { x: x0 - 10, y: top, w: x1 - x0 + 20, h: 230 }, { seed: 861, angle: 1.0, spacing: 11, length: 26, width: 3, colors: ['#173f9a', '#4f86ea'], alpha: 0.45 });
      const cols = ['#e63946', '#f4a51c', '#ffd23a', '#3fb950'];
      cols.forEach((c, k) => {
        g.strokeStyle = c; g.lineWidth = 14; g.beginPath();
        g.arc(x1 - 120, DESK_Y + 40, 150 - k * 16, Math.PI * 1.08, Math.PI * 1.62); g.stroke();
      });
      g.font = '900 104px "Archivo Black", sans-serif'; g.textAlign = 'left';
      g.lineJoin = 'round'; g.strokeStyle = '#0d1f55'; g.lineWidth = 14;
      g.strokeText('CERAS', x0 + 36, top + 150);
      g.fillStyle = '#ffe14a'; g.fillText('CERAS', x0 + 36, top + 150);
      g.font = '900 30px "Archivo Black", sans-serif'; g.fillStyle = '#ffffff';
      g.fillText('12 COLORES · GORDAS', x0 + 42, top + 196);
    });
  });
  // masking tape with the owner's name
  g.save(); g.translate(x1 - 150, top + 70); g.rotate(-0.08);
  g.fillStyle = 'rgba(242, 228, 180, 0.95)'; g.fillRect(-105, -32, 210, 64);
  g.fillStyle = '#2a2a6a'; g.font = '700 40px "Comic Relief", sans-serif'; g.textAlign = 'center';
  g.fillText('MARTINA', 0, 2); g.font = '700 24px "Comic Relief", sans-serif'; g.fillText('2º B', 0, 26);
  g.restore();
}

/** Curly wax shavings next to the sharpener: three white ones (the evidence) and a few colours. */
export function drawShavings(paper: Paper, t: number, glow: number): void {
  const g = paper.context;
  const list: [number, number, string, number][] = [[1082, 0.1, '#ffd23a', 0.8], [1112, -0.2, '#fdfdfb', 1], [1142, 0.3, '#f6f6f2', 1], [1104, 0.5, '#e63946', 0.7], [1158, -0.1, '#fbfbf7', 1]];
  list.forEach(([x, a, c, s], k) => {
    g.save();
    g.translate(x, DESK_Y + 4 - Math.max(0, Math.sin(t * 9 + k)) * glow * 10);
    g.rotate(a); g.scale(s, s);
    paper.sheet({ shadow: 5, texture: 0.2 }, () => {
      const pts: V[] = [];
      for (let i = 0; i <= 12; i++) { const u = i / 12, r = 10 + u * 26; pts.push({ x: Math.cos(Math.PI + u * Math.PI) * r, y: Math.sin(Math.PI + u * Math.PI) * r * 0.75 - 4 }); }
      for (let i = 12; i >= 0; i--) { const u = i / 12, r = 6 + u * 14; pts.push({ x: Math.cos(Math.PI + u * Math.PI) * r + (i % 2) * 2, y: Math.sin(Math.PI + u * Math.PI) * r * 0.6 - 4 }); }
      paper.piece(pts, c, { seed: 870 + k, tear: 1.6 });
      paper.inside(() => { g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2; g.beginPath(); g.arc(0, -4, 18, Math.PI, Math.PI * 2); g.stroke(); });
    });
    g.restore();
  });
  if (glow > 0.05) {
    g.save(); g.globalAlpha = glow * 0.6; g.strokeStyle = '#ffe14a'; g.lineWidth = 5; g.setLineDash([12, 10]);
    g.beginPath(); g.ellipse(1125, DESK_Y - 12, 70, 34, 0, 0, Math.PI * 2); g.stroke(); g.restore();
  }
}

/** The message, in white wax: invisible on white, revealed by the watercolour. */
export const MESSAGE = ['YEMA:', 'ERES', 'MI SOL'];

/** Brush path over the sheet (zig-zag rows); `u` in 0…1. */
export function brushPath(): V[] {
  const rows = [800, 905, 1010, 1115, 1205];
  const pts: V[] = [];
  rows.forEach((y, k) => {
    const l = 1180, r = 1545;
    if (k % 2 === 0) { pts.push({ x: l, y }, { x: r, y: y + 10 }); } else { pts.push({ x: r, y }, { x: l, y: y + 10 }); }
  });
  return pts;
}

export function pathAt(pts: V[], u: number): { at: V; upTo: V[] } {
  let total = 0; const seg: number[] = [];
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); seg.push(d); total += d; }
  let want = clamp(u) * total; const upTo: V[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    if (want <= seg[i - 1]) { const f = want / seg[i - 1]; const at = { x: lerp(pts[i - 1].x, pts[i].x, f), y: lerp(pts[i - 1].y, pts[i].y, f) }; upTo.push(at); return { at, upTo }; }
    want -= seg[i - 1]; upTo.push(pts[i]);
  }
  return { at: pts[pts.length - 1], upTo };
}

/** The sheet of paper leaning on the wall, the wash that has been painted, and the wax letters. */
export function drawFolio(paper: Paper, t: number, day: number, wash: number, writing: number): void {
  const g = paper.context;
  paper.sheet({ shadow: 12, texture: 0.25, rim: { color: 'rgba(255,255,255,0.5)', width: 4 } }, () => {
    paper.piece(FOLIO, mix('#c9cff0', '#fffdf7', day), { seed: 880, tear: 1.2 });
  });
  g.save();
  g.beginPath(); FOLIO.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.clip();
  if (wash > 0) {
    const { upTo } = pathAt(brushPath(), wash);
    g.save();
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(40, 110, 220, 0.78)'; g.lineWidth = 150;
    g.beginPath(); upTo.forEach((p, i) => (i ? g.lineTo(p.x, p.y + noise1(i, 3) * 6) : g.moveTo(p.x, p.y))); g.stroke();
    g.strokeStyle = 'rgba(20, 60, 170, 0.35)'; g.lineWidth = 118;
    g.beginPath(); upTo.forEach((p, i) => (i ? g.lineTo(p.x, p.y + 8) : g.moveTo(p.x, p.y + 8))); g.stroke();
    g.restore();
    // watercolour blooms
    for (let k = 0; k < 18; k++) {
      const bx = 1190 + hash(k * 4.1) * 340, by = 760 + hash(k * 9.3) * 470;
      g.fillStyle = `rgba(90, 160, 255, ${0.18 * smoothstep(0, 1, wash * 1.4 - hash(k) * 0.4)})`;
      g.beginPath(); g.arc(bx, by, 24 + hash(k * 2) * 30, 0, Math.PI * 2); g.fill();
    }
  }
  // the wax letters: white on white, nearly invisible until the wash goes over them
  g.save();
  g.translate(1356, 0); g.rotate(-0.03);
  g.font = '700 80px "Comic Relief", "Archivo Black", sans-serif'; g.textAlign = 'center';
  const rows = [850, 975, 1100];
  MESSAGE.forEach((line, k) => {
    const shown = clamp(writing * 3 - k);
    if (shown <= 0) return;
    g.save();
    g.beginPath(); g.rect(-260, rows[k] - 90, 520 * shown, 120); g.clip();
    g.fillStyle = day < 0.5 ? 'rgba(220, 226, 255, 0.07)' : '#fffef8';
    g.fillText(line, 0, rows[k]);
    if (day > 0.5) { g.strokeStyle = 'rgba(160, 170, 200, 0.18)'; g.lineWidth = 1.5; g.strokeText(line, 0, rows[k]); }
    g.restore();
  });
  // a little heart and a sun under the words
  if (writing >= 1) {
    g.fillStyle = day < 0.5 ? 'rgba(220, 226, 255, 0.07)' : '#fffef8';
    g.beginPath(); const hx = -60, hy = 1160;
    g.moveTo(hx, hy + 20); g.bezierCurveTo(hx - 40, hy - 5, hx - 20, hy - 35, hx, hy - 15); g.bezierCurveTo(hx + 20, hy - 35, hx + 40, hy - 5, hx, hy + 20); g.fill();
    g.beginPath(); g.arc(70, 1150, 22, 0, Math.PI * 2); g.fill();
    g.strokeStyle = g.fillStyle; g.lineWidth = 7; g.lineCap = 'round';
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.beginPath(); g.moveTo(70 + Math.cos(a) * 30, 1150 + Math.sin(a) * 30); g.lineTo(70 + Math.cos(a) * 44, 1150 + Math.sin(a) * 44); g.stroke(); }
  }
  g.restore();
  // a wax sheen glinting at night
  if (day < 0.5 && writing > 0) {
    const gl = Math.max(0, Math.sin(t * 2.2)) ** 6;
    g.fillStyle = `rgba(255,255,255,${0.7 * gl})`;
    g.beginPath(); g.ellipse(1300 + Math.sin(t) * 80, 960, 60, 8, -0.5, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

/** A round watercolour brush coming from Martina's hand, off frame at the top right. */
export function drawBrush(paper: Paper, tip: V, wet: number): void {
  const dir = { x: 0.55, y: -0.84 };
  const base = { x: tip.x + dir.x * 70, y: tip.y + dir.y * 70 };
  const end = { x: tip.x + dir.x * 1400, y: tip.y + dir.y * 1400 };
  const nx = -dir.y, ny = dir.x;
  paper.sheet({ shadow: 16, rim: { color: 'rgba(255,255,255,0.5)', width: 4 }, shade: { color: 'rgba(40,10,0,0.3)', width: 10 }, texture: 0.25 }, () => {
    paper.piece([
      { x: base.x + nx * 20 + dir.x * 120, y: base.y + ny * 20 + dir.y * 120 }, { x: end.x + nx * 30, y: end.y + ny * 30 },
      { x: end.x - nx * 30, y: end.y - ny * 30 }, { x: base.x - nx * 20 + dir.x * 120, y: base.y - ny * 20 + dir.y * 120 },
    ], '#d2452f', { seed: 890, tear: 1 });
    paper.piece([
      { x: base.x + nx * 18, y: base.y + ny * 18 }, { x: base.x + nx * 20 + dir.x * 125, y: base.y + ny * 20 + dir.y * 125 },
      { x: base.x - nx * 20 + dir.x * 125, y: base.y - ny * 20 + dir.y * 125 }, { x: base.x - nx * 18, y: base.y - ny * 18 },
    ], '#c4ccd4', { seed: 891, tear: 0.6 });
    paper.blob([
      { x: base.x + nx * 18, y: base.y + ny * 18 }, { x: tip.x + nx * 10 + dir.x * 25, y: tip.y + ny * 10 + dir.y * 25 }, tip,
      { x: tip.x - nx * 10 + dir.x * 25, y: tip.y - ny * 10 + dir.y * 25 }, { x: base.x - nx * 18, y: base.y - ny * 18 },
    ], mix('#5a3a24', '#1f5fd0', wet), { seed: 892, tear: 1 });
  });
}
