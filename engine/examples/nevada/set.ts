import { type Paper, type V, type View, circlePoly, drawSnow, hash, noise1 } from '../../src';
import { drawHula } from './cast';

/** Our globe: glass center and radius, where the glass meets the base, the snow line. */
export const G = { x: 520, y: 990, r: 420 };
export const BASE_TOP = 1296, SHELF = 1480;
/** Beach globe (on the shelf, a little further back). */
export const B = { x: 1000, y: 1262, r: 168, depth: 0.92 };

export const snowTop = (x: number): number => 1232 + Math.sin(x * 0.018) * 7 + Math.sin(x * 0.047 + 1) * 4;

export function globePoly(): V[] { return circlePoly({ x: G.x, y: G.y }, G.r - 4, 90); }

/** The living room behind, at night: wallpaper, a window with real snow, fairy lights, a lamp. */
export function drawRoom(paper: Paper, v: View, t: number): void {
  const ctx = paper.context;
  const g = ctx.createLinearGradient(0, v.top, 0, v.bottom);
  g.addColorStop(0, '#1b1840');
  g.addColorStop(0.55, '#2a2257');
  g.addColorStop(1, '#3a2348');
  ctx.fillStyle = g;
  ctx.fillRect(v.from, v.top, v.to - v.from, v.bottom - v.top);
  // wallpaper stripes with little stars
  ctx.save();
  for (let x = Math.floor(v.from / 90) * 90; x < v.to; x += 90) {
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    ctx.fillRect(x, v.top, 30, v.bottom - v.top);
    for (let y = Math.floor(v.top / 120) * 120; y < v.bottom; y += 120) {
      ctx.fillStyle = 'rgba(255,214,120,0.12)';
      ctx.beginPath();
      ctx.arc(x + 60, y + ((x / 90) % 2) * 60, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  // window, upper left
  const w = { x: -40, y: 300, w: 380, h: 520 };
  const pane: V[] = [{ x: w.x, y: w.y }, { x: w.x + w.w, y: w.y }, { x: w.x + w.w, y: w.y + w.h }, { x: w.x, y: w.y + w.h }];
  paper.piece(pane.map(p => ({ x: p.x + (p.x > w.x ? 26 : -26), y: p.y + (p.y > w.y ? 26 : -26) })), '#5a3a2a', { seed: 501, tear: 1, shadow: 10 });
  paper.clip(pane, () => {
    const s = ctx.createLinearGradient(0, w.y, 0, w.y + w.h);
    s.addColorStop(0, '#0e1a3a');
    s.addColorStop(1, '#2d4a7a');
    ctx.fillStyle = s;
    ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.fillStyle = '#fff8d8';
    ctx.beginPath(); ctx.arc(w.x + 270, w.y + 110, 40, 0, Math.PI * 2); ctx.fill();
    // roofs
    for (let i = 0; i < 5; i++) {
      const rx = w.x + i * 90 - 20, ry = w.y + w.h - 120 + hash(i + 7) * 50;
      ctx.fillStyle = '#16203e';
      ctx.fillRect(rx, ry, 84, 200);
      ctx.fillStyle = '#e9f1ff';
      ctx.fillRect(rx - 4, ry - 10, 92, 14);
      if (i % 2) { ctx.fillStyle = '#ffcf5a'; ctx.fillRect(rx + 30, ry + 40, 18, 22); }
    }
    drawSnow(ctx, { seed: 77, density: 4, period: 0.9, speed: [40, 70], drift: 14, sway: 10, swayRate: 0.6, size: [2, 4.5], color: '#ffffff', alpha: [0.5, 0.95] }, { from: w.x, to: w.x + w.w, top: w.y, bottom: w.y + w.h }, t);
  });
  paper.piece([{ x: w.x + w.w / 2 - 8, y: w.y }, { x: w.x + w.w / 2 + 8, y: w.y }, { x: w.x + w.w / 2 + 8, y: w.y + w.h }, { x: w.x + w.w / 2 - 8, y: w.y + w.h }], '#5a3a2a', { seed: 502, tear: 0.6, shadow: 4 });
  paper.piece([{ x: w.x, y: w.y + w.h / 2 - 8 }, { x: w.x + w.w, y: w.y + w.h / 2 - 8 }, { x: w.x + w.w, y: w.y + w.h / 2 + 8 }, { x: w.x, y: w.y + w.h / 2 + 8 }], '#5a3a2a', { seed: 503, tear: 0.6, shadow: 4 });
  // fairy lights swagging across the top
  const bulbs: V[] = [];
  for (let i = 0; i <= 18; i++) { const u = i / 18, x = -120 + u * 1400; bulbs.push({ x, y: 360 + Math.abs(Math.sin(u * Math.PI * 3)) * 120 }); }
  paper.line(bulbs, '#1a1426', 3);
  const cols = ['#ff4d6d', '#ffd84d', '#5cc8ff', '#3ddc84', '#ffb347'];
  paper.layer(1, () => {
    bulbs.forEach((b, i) => {
      const on = 0.6 + 0.4 * Math.max(0, noise1(t * 1.5 + i, 3));
      const r = ctx.createRadialGradient(b.x, b.y + 10, 0, b.x, b.y + 10, 70);
      r.addColorStop(0, cols[i % 5]);
      r.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.5 * on;
      ctx.fillStyle = r;
      ctx.fillRect(b.x - 70, b.y - 60, 140, 140);
    });
  }, 'screen');
  bulbs.forEach((b, i) => paper.piece(circlePoly({ x: b.x, y: b.y + 10 }, 8, 10, 6), cols[i % 5], { seed: 510 + i, tear: 0.2, shadow: 3 }));
  // lamp glow right
  paper.layer(0.55, () => {
    const r = ctx.createRadialGradient(1100, 700, 0, 1100, 700, 520);
    r.addColorStop(0, '#ffb347');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = r;
    ctx.fillRect(500, 100, 1200, 1300);
  }, 'screen');
}

/** The shelf: a wooden plank, and dark below it (where the subtitles sit). */
export function drawShelf(paper: Paper, v: View): void {
  const ctx = paper.context;
  ctx.fillStyle = '#140f22';
  ctx.fillRect(v.from, SHELF + 40, v.to - v.from, v.bottom - SHELF);
  paper.sheet({ shadow: 14, rim: { color: 'rgba(255,210,160,0.7)', width: 3 }, shade: { color: 'rgba(30,10,0,0.45)', width: 18 } }, () => {
    paper.piece([{ x: v.from - 20, y: SHELF - 6 }, { x: v.to + 20, y: SHELF - 6 }, { x: v.to + 20, y: SHELF + 66 }, { x: v.from - 20, y: SHELF + 66 }], '#7a4526', { seed: 520, tear: 1.4 });
    paper.inside(() => {
      paper.piece([{ x: v.from - 20, y: SHELF - 6 }, { x: v.to + 20, y: SHELF - 6 }, { x: v.to + 20, y: SHELF + 10 }, { x: v.from - 20, y: SHELF + 10 }], '#a0643a', { seed: 521, tear: 1 });
      for (let i = 0; i < 6; i++) paper.line([{ x: v.from + i * 260, y: SHELF + 28 + i % 3 * 8 }, { x: v.from + i * 260 + 180, y: SHELF + 32 + i % 2 * 8 }], 'rgba(40,16,4,0.35)', 2);
    });
  });
}

/** Inside of the globe behind the cast: the blue "water", far snowy hills and tiny pines. */
export function drawInteriorBack(paper: Paper, _t: number, shake: number): void {
  const ctx = paper.context;
  const g = ctx.createRadialGradient(G.x - 80, G.y - 160, 40, G.x, G.y, G.r * 1.05);
  g.addColorStop(0, '#5f8fd0');
  g.addColorStop(0.6, '#2f5aa0');
  g.addColorStop(1, '#1c3270');
  ctx.fillStyle = g;
  ctx.fillRect(G.x - G.r, G.y - G.r, G.r * 2, G.r * 2);
  // tiny moon inside
  paper.piece(circlePoly({ x: G.x - 170, y: G.y - 210 }, 34, 20), '#fff3c4', { seed: 530, tear: 0.6, shadow: 0, rim: { color: '#ffffff', width: 2 } });
  paper.edgeColor = 'rgba(255,255,255,0.12)';
  const hill = (seed: number, y0: number, amp: number, col: string) => {
    const pts: V[] = [{ x: G.x - G.r, y: 1300 }];
    for (let x = G.x - G.r; x <= G.x + G.r; x += 30) pts.push({ x, y: y0 - amp * (0.5 + 0.5 * Math.sin(x * 0.011 + seed)) - 30 * Math.max(0, Math.sin(x * 0.023 + seed * 2)) });
    pts.push({ x: G.x + G.r, y: 1300 });
    paper.piece(pts, col, { seed, tear: 1.2, shadow: 4 });
  };
  hill(531, 1120, 90, '#9fb9e6');
  for (let i = 0; i < 9; i++) {
    const px = G.x - 300 + i * 74 + hash(i + 40) * 30, py = 1150 + hash(i + 50) * 30, h = 50 + hash(i + 60) * 30;
    paper.piece([{ x: px, y: py - h }, { x: px + 18, y: py }, { x: px - 18, y: py }], '#557cb8', { seed: 540 + i, tear: 0.6, shadow: 2 });
  }
  hill(532, 1190, 50, '#c8daf5');
  paper.edgeColor = 'rgba(255, 246, 232, 0.28)';
  void shake;
}

/** The snow floor of the globe with its bald patches (the snow that went missing), the pond, the hole. */
export function drawGround(paper: Paper, holeOpen: number, bald: number): void {
  const pts: V[] = [];
  for (let x = G.x - G.r; x <= G.x + G.r; x += 16) pts.push({ x, y: snowTop(x) });
  pts.push({ x: G.x + G.r, y: 1420 }, { x: G.x - G.r, y: 1420 });
  paper.sheet({ shadow: 6, rim: { color: '#ffffff', width: 3 }, shade: { color: 'rgba(60,90,160,0.3)', width: 22 } }, () => {
    paper.piece(pts, '#eef5ff', { seed: 550, tear: 1.4 });
    paper.inside(() => {
      // bald patches: the green plastic underneath shows through
      for (const [px, rx, a] of [[300, 46, 0.6], [520, 40, 1], [720, 34, 1.2], [180, 30, 1.6], [860, 26, 1.8]] as const) {
        const k = Math.min(1, Math.max(0, (bald - a + 1) * 1.2));
        if (k <= 0.02) continue;
        paper.piece(circlePoly({ x: px, y: snowTop(px) + 22 }, 9 * k + 4, 18, rx * k), '#6f8f7e', { seed: 560 + px, tear: 1.6 });
      }
      // pond
      paper.piece(circlePoly({ x: 400, y: 1262 }, 22, 26, 120), '#a9dcf5', { seed: 570, tear: 0.8 });
      paper.piece(circlePoly({ x: 380, y: 1258 }, 6, 14, 70), '#d9f2ff', { seed: 571, tear: 0.4 });
      // sandy footprints from the hole toward the left edge
      for (let i = 0; i < 7; i++) {
        const fx = 640 + i * 34, fy = snowTop(fx) + 18 + (i % 2) * 10;
        paper.piece(circlePoly({ x: fx, y: fy }, 4, 10, 9), 'rgba(205,160,90,0.85)', { seed: 580 + i, tear: 0.4 });
      }
      // the hole Bolo comes out of
      if (holeOpen > 0) paper.piece(circlePoly({ x: 610, y: 1256 }, 12 * holeOpen, 22, 62 * holeOpen), '#3a5a8a', { seed: 590, tear: 1 });
    });
  });
}

/** Glass of a globe: rim, big specular crescent, a window reflection. Drawn over the interior. */
export function drawGlass(ctx: CanvasRenderingContext2D, c: V, r: number, k = 1): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(220,240,255,0.45)';
  ctx.lineWidth = 7 * k;
  ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 22 * k;
  ctx.beginPath(); ctx.arc(c.x, c.y, r - 14 * k, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();
  // crescent
  ctx.globalCompositeOperation = 'screen';
  const g = ctx.createRadialGradient(c.x - r * 0.45, c.y - r * 0.5, 0, c.x - r * 0.45, c.y - r * 0.5, r * 0.55);
  g.addColorStop(0, 'rgba(255,255,255,0.32)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(c.x - r * 0.52, c.y - r * 0.52, r * 0.09, r * 0.035, -0.75, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath(); ctx.ellipse(c.x + r * 0.5, c.y - r * 0.2, r * 0.08, r * 0.3, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/** Wooden base of our globe with a brass plaque. */
export function drawBase(paper: Paper): void {
  paper.sheet({ shadow: 16, rim: { color: 'rgba(255,215,170,0.8)', width: 3 }, shade: { color: 'rgba(30,8,0,0.5)', width: 22 } }, () => {
    paper.piece([{ x: G.x - 300, y: BASE_TOP - 10 }, { x: G.x + 300, y: BASE_TOP - 10 }, { x: G.x + 380, y: SHELF }, { x: G.x - 380, y: SHELF }], '#6b2f1a', { seed: 600, tear: 1.2 });
    paper.inside(() => {
      paper.piece([{ x: G.x - 340, y: 1350 }, { x: G.x + 340, y: 1350 }, { x: G.x + 350, y: 1368 }, { x: G.x - 350, y: 1368 }], '#e0a93a', { seed: 601, tear: 0.8 });
      paper.piece([{ x: G.x - 400, y: SHELF - 22 }, { x: G.x + 400, y: SHELF - 22 }, { x: G.x + 400, y: SHELF }, { x: G.x - 400, y: SHELF }], '#4f2010', { seed: 602, tear: 0.8 });
    });
  });
  paper.sheet({ shadow: 5, rim: { color: '#fff3c4', width: 2 } }, () => {
    paper.piece([{ x: G.x - 150, y: 1388 }, { x: G.x + 150, y: 1388 }, { x: G.x + 150, y: 1446 }, { x: G.x - 150, y: 1446 }], '#e8b94a', { seed: 603, tear: 0.6 });
  });
  paper.text('VILLANIEVE', { x: G.x, y: 1430 }, { font: '800 36px Montserrat, sans-serif', color: '#5a2a0c', align: 'center', sheet: { shadow: 0 } });
}

/** The beach globe on the shelf: turquoise water, an island with a palm, Palmira, a heap of bought snow. */
export function drawBeachGlobe(paper: Paper, t: number, wave: number, snowHeap: number): void {
  const ctx = paper.context, c = { x: B.x, y: B.y }, r = B.r;
  // base
  paper.sheet({ shadow: 12, rim: { color: 'rgba(255,230,200,0.7)', width: 2.5 }, shade: { color: 'rgba(0,30,40,0.4)', width: 14 } }, () => {
    paper.piece([{ x: c.x - 120, y: c.y + 128 }, { x: c.x + 120, y: c.y + 128 }, { x: c.x + 150, y: SHELF }, { x: c.x - 150, y: SHELF }], '#2ec4b6', { seed: 610, tear: 1 });
    paper.inside(() => paper.piece([{ x: c.x - 140, y: c.y + 160 }, { x: c.x + 140, y: c.y + 160 }, { x: c.x + 140, y: c.y + 172 }, { x: c.x - 140, y: c.y + 172 }], '#ff5fa8', { seed: 611, tear: 0.6 }));
  });
  const inside = circlePoly(c, r - 3, 60);
  paper.clip(inside, () => {
    const g = ctx.createLinearGradient(0, c.y - r, 0, c.y + r);
    g.addColorStop(0, '#7fe3f0');
    g.addColorStop(0.55, '#2fb5d0');
    g.addColorStop(1, '#17839e');
    ctx.fillStyle = g;
    ctx.fillRect(c.x - r, c.y - r, r * 2, r * 2);
    // sun
    paper.piece(circlePoly({ x: c.x + 70, y: c.y - 90 }, 26, 18), '#ffe14d', { seed: 612, tear: 0.4, shadow: 0 });
    // sea
    const sea: V[] = [{ x: c.x - r, y: c.y + 40 }];
    for (let x = c.x - r; x <= c.x + r; x += 14) sea.push({ x, y: c.y + 30 + Math.sin(x * 0.08 + t * 2) * 4 });
    sea.push({ x: c.x + r, y: c.y + r }, { x: c.x - r, y: c.y + r });
    paper.piece(sea, '#1f8fb8', { seed: 613, tear: 0.6, shadow: 2 });
    // island
    paper.piece(circlePoly({ x: c.x, y: c.y + 120 }, 70, 26, 150), '#f3cf86', { seed: 614, tear: 1, shadow: 4, rim: { color: '#fff3c4', width: 2 } });
    // palm
    paper.tube([{ x: c.x - 70, y: c.y + 72 }, { x: c.x - 80, y: c.y - 10 }, { x: c.x - 62, y: c.y - 70 }], 12, 8, '#8a5a2a', { seed: 615, tear: 0.5, shadow: 3 });
    const top = { x: c.x - 62, y: c.y - 70 };
    for (let f = 0; f < 6; f++) {
      const a = -Math.PI + (f / 5) * Math.PI + Math.sin(t * 2 + f) * 0.06;
      const tip = { x: top.x + Math.cos(a) * 62, y: top.y + Math.sin(a) * 30 + 26 };
      paper.ribbon([top, { x: (top.x + tip.x) / 2, y: Math.min(top.y, tip.y) - 12 }, tip], u => 11 * Math.sin(Math.PI * Math.min(1, u * 1.1 + 0.05)), f % 2 ? '#ff5fa8' : '#ff83bd', { seed: 616 + f, tear: 0.8, shadow: 3 });
    }
    // the heap of snow Bolo sold them
    if (snowHeap > 0) {
      const hx = c.x + 62, hy = c.y + 82;
      paper.piece([{ x: hx - 44, y: hy }, { x: hx - 26, y: hy - 30 * snowHeap }, { x: hx, y: hy - 42 * snowHeap }, { x: hx + 24, y: hy - 28 * snowHeap }, { x: hx + 44, y: hy }], '#f4f9ff', { seed: 625, tear: 1.2, shadow: 4, rim: { color: '#ffffff', width: 2 } });
    }
    drawHula(paper, c.x + 2, c.y + 84, t, wave, 630);
  });
  drawGlass(ctx, c, r, 0.6);
}
