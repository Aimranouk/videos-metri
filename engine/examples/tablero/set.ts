import { type Paper, type V, type View, circlePoly, hash, noise1 } from '../../src';

/** Palette: walnut bar, bottle-green wall, tungsten amber, oxblood, brass. */
export const C = {
  wallTop: '#173a2e', wall: '#1f4a3a', wallLow: '#143128', panel: '#4a2a1a', panelDark: '#341c11',
  counter: '#5c3420', counterTop: '#a9b4b8', zinc: '#d5dde0',
  maple: '#e6c894', walnut: '#6a3c22', edge: '#3a2013', brass: '#d0a540',
  table: '#4b2816', tableLight: '#6b3c22', amber: '#ffbd5c', oxblood: '#8e2430', cream: '#f4e6c8',
};

/** Board in perspective: back edge, front edge (world y), and the x of column lines on each. */
export const BOARD = { back: 1130, front: 1430, cols: 9, backW: 150, frontW: 200, cx: 540 };
export const FEET = 1360;

const boardX = (col: number, y: number): number => {
  const u = (y - BOARD.back) / (BOARD.front - BOARD.back);
  const w = BOARD.backW + (BOARD.frontW - BOARD.backW) * u;
  return BOARD.cx + (col - BOARD.cols / 2) * w;
};

/** The far wall, shelves, bottles, clock, ham and the zinc counter (depth ~0.5). */
export function drawWall(paper: Paper, v: View, t: number, clockTick: number): void {
  const L = v.from - 200, R = v.to + 200;
  // wall: green plaster above, walnut wainscot below
  paper.piece([{ x: L, y: v.top - 400 }, { x: R, y: v.top - 400 }, { x: R, y: 900 }, { x: L, y: 900 }], C.wall, { seed: 1, tear: 0, shadow: 0, texture: 0.6 });
  paper.layer(0.45, () => {
    for (let x = Math.floor(L / 140) * 140; x < R; x += 140) paper.line([{ x, y: v.top - 400 }, { x, y: 900 }], 'rgba(10, 30, 22, 0.5)', 3);
  });
  paper.piece([{ x: L, y: 880 }, { x: R, y: 880 }, { x: R, y: 1500 }, { x: L, y: 1500 }], C.panel, { seed: 2, tear: 1, shadow: 6 });
  for (let x = Math.floor(L / 180) * 180; x < R; x += 180) {
    paper.piece([{ x: x + 16, y: 912 }, { x: x + 164, y: 912 }, { x: x + 164, y: 1060 }, { x: x + 16, y: 1060 }], C.panelDark, { seed: 3 + Math.round(x / 180), tear: 1, shadow: 2 });
  }
  // shelves with bottles (generic glass, no labels)
  for (const sy of [520, 760]) {
    paper.piece([{ x: -260, y: sy }, { x: 1340, y: sy }, { x: 1340, y: sy + 22 }, { x: -260, y: sy + 22 }], '#5a3320', { seed: 10 + sy, tear: 1, shadow: 8 });
    for (let i = 0; i < 22; i++) {
      const x = -230 + i * 72 + hash(i + sy) * 20;
      const h = 120 + hash(i * 3 + sy) * 90, w = 26 + hash(i * 7 + sy) * 16;
      const glass = ['#2f6b3f', '#7a4a1c', '#2b4f6b', '#8a2c2a', '#c79a3a', '#3d3d36'][Math.floor(hash(i * 11 + sy) * 6)];
      const neck = h * 0.38;
      const pts: V[] = [
        { x: x - w, y: sy }, { x: x - w, y: sy - h + neck }, { x: x - w * 0.35, y: sy - h + neck * 0.55 }, { x: x - w * 0.3, y: sy - h },
        { x: x + w * 0.3, y: sy - h }, { x: x + w * 0.35, y: sy - h + neck * 0.55 }, { x: x + w, y: sy - h + neck }, { x: x + w, y: sy },
      ];
      paper.piece(pts, glass, { seed: 100 + i + sy, tear: 0.8, shadow: 4 });
      paper.layer(0.35, () => paper.piece([{ x: x - w * 0.7, y: sy - 10 }, { x: x - w * 0.7, y: sy - h + neck + 6 }, { x: x - w * 0.45, y: sy - h + neck }, { x: x - w * 0.45, y: sy - 10 }], '#ffffff', { seed: 300 + i + sy, tear: 0.3, shadow: 0, edge: false }));
    }
  }
  // round clock at two o'clock
  const cc = { x: 120, y: 300 };
  paper.piece(circlePoly(cc, 78, 48), '#2a1a10', { seed: 40, tear: 0.8, shadow: 10 });
  paper.piece(circlePoly(cc, 66, 48), '#f1e3c2', { seed: 41, tear: 0.6, shadow: 0 });
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * Math.PI * 2;
    paper.line([{ x: cc.x + Math.sin(a) * 52, y: cc.y - Math.cos(a) * 52 }, { x: cc.x + Math.sin(a) * 60, y: cc.y - Math.cos(a) * 60 }], '#2a1a10', 4);
  }
  const hand = (a: number, l: number, w: number): void => paper.line([cc, { x: cc.x + Math.sin(a) * l, y: cc.y - Math.cos(a) * l }], '#2a1a10', w);
  hand((2 / 12) * Math.PI * 2, 34, 8);
  hand(clockTick * 0.02, 52, 5);
  hand((Math.floor(t) / 60) * Math.PI * 2, 56, 2);
  // a cured ham hanging on the right, on a string
  const hx = 980, hy = 360 + Math.sin(t * 1.1) * 2;
  paper.line([{ x: hx, y: v.top - 300 }, { x: hx, y: hy - 150 }], '#d9c7a0', 3);
  const ham: V[] = [{ x: hx - 8, y: hy - 160 }, { x: hx + 10, y: hy - 158 }, { x: hx + 30, y: hy - 60 }, { x: hx + 80, y: hy + 40 }, { x: hx + 70, y: hy + 150 }, { x: hx, y: hy + 190 }, { x: hx - 70, y: hy + 140 }, { x: hx - 60, y: hy + 30 }, { x: hx - 18, y: hy - 60 }];
  paper.blob(ham, '#8a3a22', { seed: 50, tear: 2, shadow: 10, rim: { color: 'rgba(255,190,120,0.5)', width: 3 } });
  paper.layer(0.5, () => paper.blob([{ x: hx - 40, y: hy + 40 }, { x: hx + 10, y: hy + 10 }, { x: hx + 50, y: hy + 80 }, { x: hx, y: hy + 150 }, { x: hx - 50, y: hy + 120 }], '#c8a070', { seed: 51, tear: 1.5, shadow: 0 }));
  // chalk board: today's tapas (generic)
  paper.piece([{ x: 330, y: 150 }, { x: 640, y: 150 }, { x: 640, y: 420 }, { x: 330, y: 420 }], '#3b2414', { seed: 60, tear: 1, shadow: 10 });
  paper.piece([{ x: 345, y: 165 }, { x: 625, y: 165 }, { x: 625, y: 405 }, { x: 345, y: 405 }], '#1d2420', { seed: 61, tear: 0.6, shadow: 0 });
  const ctx = paper.context;
  ctx.save();
  ctx.fillStyle = 'rgba(240, 240, 230, 0.85)';
  ctx.font = '42px "Comic Relief", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOY', 485, 215);
  ctx.font = '30px "Comic Relief", sans-serif';
  ctx.fillText('Tortilla ..... 2,50', 485, 268);
  ctx.fillText('Croquetas ... 3,00', 485, 312);
  ctx.fillText('Dominó: 22 h', 485, 366);
  ctx.restore();
  // the zinc counter
  paper.piece([{ x: L, y: 1000 }, { x: R, y: 1000 }, { x: R, y: 1600 }, { x: L, y: 1600 }], C.counter, { seed: 70, tear: 0.8, shadow: 14 });
  paper.piece([{ x: L, y: 982 }, { x: R, y: 982 }, { x: R, y: 1012 }, { x: L, y: 1012 }], C.counterTop, { seed: 71, tear: 0.6, shadow: 6, rim: { color: 'rgba(255,255,255,0.6)', width: 3 } });
  for (let x = Math.floor(L / 120) * 120; x < R; x += 120) paper.line([{ x, y: 1030 }, { x, y: 1600 }], 'rgba(30, 14, 6, 0.4)', 3);
}

/** The board on the bar table, in perspective, with its brass-inlaid edge and the table under it. */
export function drawBoard(paper: Paper, v: View, glowAt: number, glowAmt: number): void {
  // table top
  paper.piece([{ x: v.from - 100, y: BOARD.back - 30 }, { x: v.to + 100, y: BOARD.back - 30 }, { x: v.to + 100, y: v.bottom + 200 }, { x: v.from - 100, y: v.bottom + 200 }], C.table, { seed: 200, tear: 0.6, shadow: 16 });
  paper.layer(0.5, () => {
    for (let i = 0; i < 9; i++) {
      const y = 1490 + i * 60 + hash(i) * 20, pts: V[] = [];
      for (let x = v.from - 100; x < v.to + 100; x += 80) pts.push({ x, y: y + noise1(x * 0.004, i) * 18 });
      paper.line(pts, 'rgba(20, 8, 2, 0.35)', 2.5);
    }
  });
  // squares
  const rows = [BOARD.back, 1215, 1310, BOARD.front];
  for (let r = 0; r < 3; r++) {
    for (let c = -2; c < BOARD.cols + 2; c++) {
      const y0 = rows[r], y1 = rows[r + 1];
      const dark = (r + c) % 2 === 0;
      const quad = [{ x: boardX(c, y0), y: y0 }, { x: boardX(c + 1, y0), y: y0 }, { x: boardX(c + 1, y1), y: y1 }, { x: boardX(c, y1), y: y1 }];
      paper.piece(quad, dark ? C.walnut : C.maple, { seed: 220 + r * 20 + c, tear: 0.5, shadow: 0, texture: 0.7 });
    }
  }
  // the empty square where the queen sleeps glows faintly
  if (glowAmt > 0.01) {
    paper.layer(glowAmt, () => {
      const ctx = paper.context, g = ctx.createRadialGradient(glowAt, 1365, 10, glowAt, 1365, 130);
      g.addColorStop(0, 'rgba(255, 220, 140, 0.8)'); g.addColorStop(1, 'rgba(255, 220, 140, 0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(glowAt, 1365, 130, 40, 0, 0, Math.PI * 2); ctx.fill();
    }, 'screen');
  }
  // front edge with brass inlay and file letters
  const fl = boardX(-2, BOARD.front), fr = boardX(BOARD.cols + 2, BOARD.front);
  paper.piece([{ x: fl, y: BOARD.front }, { x: fr, y: BOARD.front }, { x: fr, y: BOARD.front + 56 }, { x: fl, y: BOARD.front + 56 }], C.edge, { seed: 260, tear: 0.6, shadow: 12, rim: { color: 'rgba(255,200,130,0.6)', width: 3 } });
  paper.line([{ x: fl, y: BOARD.front + 10 }, { x: fr, y: BOARD.front + 10 }], C.brass, 3);
  const ctx = paper.context;
  ctx.save();
  ctx.fillStyle = 'rgba(232, 200, 120, 0.8)';
  ctx.font = '30px "Bitter", serif';
  ctx.textAlign = 'center';
  'abcdefgh'.split('').forEach((ch, i) => ctx.fillText(ch, boardX(i + 0.5, BOARD.front), BOARD.front + 44));
  ctx.restore();
}

/** Green enamel lamp hanging over the board, swinging by `swing` (rad). */
export function drawLamp(paper: Paper, at: V, swing: number, on: number): V {
  const L = 900, pivot = { x: at.x, y: at.y - L };
  const bulb = { x: pivot.x + Math.sin(swing) * L, y: pivot.y + Math.cos(swing) * L };
  paper.line([pivot, bulb], '#1a1210', 4);
  const c = Math.cos(-swing), s = Math.sin(-swing);
  const R = (x: number, y: number): V => ({ x: bulb.x + x * c - y * s, y: bulb.y + x * s + y * c });
  paper.sheet({ shadow: 12, rim: { color: 'rgba(255, 230, 170, 0.7)', width: 3 } }, () => {
    paper.piece([R(-14, -30), R(14, -30), R(18, 0), R(-18, 0)], '#2b2b28', { seed: 300, tear: 0.5 });
    paper.blob([R(-24, -4), R(24, -4), R(80, 50), R(130, 92), R(-130, 92), R(-80, 50)], '#1f5a40', { seed: 301, tear: 1 });
    paper.inside(() => paper.piece([R(-140, 78), R(140, 78), R(140, 96), R(-140, 96)], '#e9e2cf', { seed: 302, tear: 0.6 }));
  });
  paper.layer(on, () => paper.piece(circlePoly(R(0, 96), 26, 20, 14), '#fff4cf', { seed: 303, tear: 0.4, shadow: 0, edge: false }));
  return R(0, 100);
}

/** The cone of tungsten light under the lamp (screen blend). */
export function drawCone(paper: Paper, from: V, swing: number, strength: number): void {
  paper.layer(strength, () => {
    const ctx = paper.context, dir = { x: Math.sin(swing) * 0.6, y: 1 };
    const to = { x: from.x + dir.x * 1100, y: from.y + 1100 };
    const g = ctx.createLinearGradient(from.x, from.y, to.x, to.y);
    g.addColorStop(0, 'rgba(255, 200, 110, 0.55)'); g.addColorStop(0.7, 'rgba(255, 170, 80, 0.16)'); g.addColorStop(1, 'rgba(255, 170, 80, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(from.x - 110, from.y); ctx.lineTo(from.x + 110, from.y);
    ctx.lineTo(to.x + 620, to.y); ctx.lineTo(to.x - 620, to.y);
    ctx.closePath(); ctx.fill();
  }, 'screen');
}

/** Dust drifting in the lamp light (stateless). */
export function drawDust(paper: Paper, from: V, t: number): void {
  paper.layer(0.7, () => {
    const ctx = paper.context;
    for (let i = 0; i < 60; i++) {
      const y = from.y + 60 + ((hash(i) * 900 + t * (8 + hash(i + 9) * 14)) % 900);
      const spread = 100 + (y - from.y) * 0.5;
      const x = from.x + (hash(i + 3) - 0.5) * 2 * spread + noise1(t * 0.3 + i, 7) * 30;
      ctx.fillStyle = `rgba(255, 230, 180, ${0.25 + hash(i + 5) * 0.4})`;
      ctx.beginPath(); ctx.arc(x, y, 1.5 + hash(i + 2) * 2.5, 0, Math.PI * 2); ctx.fill();
    }
  }, 'screen');
}
