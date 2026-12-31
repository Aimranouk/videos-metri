import { type Paper, type V, circlePoly, fbm1, hash, noise1 } from '../../src';

/** The invented peninsula of the TV weather map, in world px (the board is 1080 × 1920). */
export const CENTER: V = { x: 545, y: 900 };

export function coast(grow = 0): V[] {
  const pts: V[] = [];
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2;
    const n = fbm1(i * 0.21, 17) * 0.13 + noise1(i * 0.9, 5) * 0.035;
    // a lumpy square-ish landmass, a cape to the south-west, a gulf on the east
    const squarish = 1 + 0.12 * Math.cos(4 * a) ** 2;
    const cape = Math.exp(-((a - 2.25) ** 2) / 0.05) * 0.2;
    const gulf = -Math.exp(-((a - 0.25) ** 2) / 0.03) * 0.14;
    const r = (1 + n + cape + gulf) * squarish;
    pts.push({ x: CENTER.x + Math.cos(a) * 420 * r + Math.cos(a) * grow, y: CENTER.y + Math.sin(a) * 440 * r + Math.sin(a) * grow });
  }
  return pts;
}

const CITIES: { name: string; at: V; align: CanvasTextAlign }[] = [
  { name: 'Villachisme', at: { x: 205, y: 905 }, align: 'center' },
  { name: 'San Rumor', at: { x: 745, y: 1065 }, align: 'center' },
  { name: 'Puerto Cotilla', at: { x: 420, y: 1270 }, align: 'center' },
  { name: 'Cuchichea', at: { x: 885, y: 840 }, align: 'center' },
];

const TEMPS: { v: string; at: V; c: string }[] = [
  { v: '12°', at: { x: 420, y: 560 }, c: '#ff8a3d' },
  { v: '-2°', at: { x: 905, y: 545 }, c: '#5ab0ff' },
  { v: '9°', at: { x: 250, y: 1150 }, c: '#ffb13d' },
  { v: '7°', at: { x: 640, y: 1200 }, c: '#ffb13d' },
];

/** Sea, grid, peninsula, mountains, isobars, cities and temperatures: the static board. */
export function drawBoard(paper: Paper, t: number, lens: number, lowAt: V): void {
  const g = paper.context;
  // the sea: a deep studio blue with a lighter shelf around the coast
  const sea = g.createLinearGradient(0, -400, 0, 2300);
  sea.addColorStop(0, '#0a2f7a'); sea.addColorStop(0.45, '#1660c8'); sea.addColorStop(1, '#0b3a8e');
  g.fillStyle = sea;
  g.fillRect(-1200, -1200, 3500, 4400);

  // graticule
  g.save();
  g.strokeStyle = 'rgba(190, 225, 255, 0.13)';
  g.lineWidth = 2 * lens;
  for (let x = -1200; x <= 2300; x += 135) { g.beginPath(); g.moveTo(x, -1200); g.quadraticCurveTo(x + (x - 540) * 0.08, 900, x, 3200); g.stroke(); }
  for (let y = -1200; y <= 3200; y += 135) { g.beginPath(); g.moveTo(-1200, y); g.quadraticCurveTo(540, y - 40, 2300, y); g.stroke(); }
  // little waves
  g.strokeStyle = 'rgba(160, 210, 255, 0.35)';
  g.lineWidth = 3 * lens;
  for (let i = 0; i < 140; i++) {
    const x = -500 + hash(i * 3.1) * 2100, y = -300 + hash(i * 7.7) * 2600;
    const dx = x - CENTER.x, dy = y - CENTER.y;
    if ((dx / 500) ** 2 + (dy / 520) ** 2 < 1.15) continue;
    const ph = Math.sin(t * 1.4 + i) * 4;
    g.beginPath();
    g.moveTo(x - 22, y + ph * 0.3);
    g.quadraticCurveTo(x - 11, y - 9 + ph * 0.3, x, y + ph * 0.3);
    g.quadraticCurveTo(x + 11, y + 9 + ph * 0.3, x + 22, y + ph * 0.3);
    g.stroke();
  }
  g.restore();

  // map name stamped in the sea
  paper.text('PENÍNSULA DEL CHISME', { x: 540, y: 395 }, { font: '800 40px Montserrat', color: 'rgba(210,235,255,0.55)', align: 'center', sheet: { shadow: 0, edge: false, texture: 0.2 } });

  // shelf, land, plateau
  paper.piece(coast(34), '#3d97e0', { seed: 1, tear: 3, shadow: 0, edge: false });
  paper.piece(coast(14), '#7fc4f2', { seed: 2, tear: 2.5, shadow: 0 });
  paper.sheet({ shadow: 12, rim: { color: 'rgba(255,255,230,0.8)', width: 4 * lens }, shade: { color: 'rgba(30,70,30,0.3)', width: 14 * lens } }, () => {
    paper.piece(coast(), '#79c766', { seed: 3, tear: 2 });
    paper.inside(() => {
      paper.blob([{ x: 330, y: 760 }, { x: 560, y: 700 }, { x: 760, y: 800 }, { x: 720, y: 1020 }, { x: 480, y: 1080 }, { x: 330, y: 960 }], '#a6d36e', { seed: 4, tear: 3 });
      paper.blob([{ x: 430, y: 840 }, { x: 600, y: 820 }, { x: 650, y: 930 }, { x: 520, y: 990 }, { x: 420, y: 940 }], '#d9c57a', { seed: 5, tear: 3 });
      paper.blob([{ x: 160, y: 1080 }, { x: 330, y: 1150 }, { x: 420, y: 1300 }, { x: 260, y: 1320 }], '#5fae55', { seed: 6, tear: 3 });
    });
  });
  // a few islands
  for (let i = 0; i < 3; i++) {
    const at = [{ x: 1010, y: 1180 }, { x: 975, y: 1250 }, { x: 95, y: 560 }][i];
    paper.piece(circlePoly(at, [34, 22, 28][i], 18, [24, 16, 40][i]), '#79c766', { seed: 30 + i, tear: 2, shadow: 6 });
  }

  // mountains with snow caps in the north-east, where the snowflake lives
  const peaks: [number, number, number][] = [[700, 610, 70], [790, 560, 92], [880, 620, 66], [610, 660, 52]];
  peaks.forEach(([x, y, h], i) => {
    paper.sheet({ shadow: 6, rim: { color: 'rgba(255,240,210,0.8)', width: 2.5 * lens }, shade: { color: 'rgba(60,30,10,0.3)', width: 10 * lens } }, () => {
      paper.piece([{ x: x - h, y: y + h * 0.55 }, { x: x - h * 0.1, y: y - h * 0.6 }, { x: x + h * 0.08, y: y - h * 0.55 }, { x: x + h, y: y + h * 0.55 }], '#b58a5a', { seed: 40 + i, tear: 1.5 });
      paper.inside(() => {
        paper.piece([{ x: x - h * 0.45, y: y - h * 0.05 }, { x: x - h * 0.1, y: y - h * 0.7 }, { x: x + h * 0.1, y: y - h * 0.7 }, { x: x + h * 0.48, y: y }, { x: x + h * 0.2, y: y - h * 0.12 }, { x: x, y: y + h * 0.02 }, { x: -h * 0.2 + x, y: y - h * 0.1 }], '#ffffff', { seed: 50 + i, tear: 1 });
        paper.piece([{ x: x + h * 0.05, y: y - h * 0.6 }, { x: x + h, y: y + h * 0.6 }, { x: x + h * 0.3, y: y + h * 0.6 }], 'rgba(90,50,20,0.25)', { seed: 60 + i, tear: 1 });
      });
    });
  });

  // isobars around the low (where the big cloud sits) and pressure labels
  g.save();
  g.strokeStyle = 'rgba(255,255,255,0.55)';
  g.lineWidth = 3.5 * lens;
  g.setLineDash([]);
  [150, 245, 345].forEach((R, k) => {
    g.beginPath();
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2, r = R * (1 + noise1(i * 0.35 + k * 9, 70 + k) * 0.08) * (1 + 0.04 * Math.sin(t * 0.8 + k));
      const p = { x: lowAt.x + Math.cos(a) * r * 1.15, y: lowAt.y + Math.sin(a) * r };
      if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y);
    }
    g.stroke();
  });
  g.restore();
  ['1004', '1008', '1012'].forEach((v, k) => {
    const r = [150, 245, 345][k], a = -2.4 + k * 0.15;
    paper.text(v, { x: lowAt.x + Math.cos(a) * r * 1.15, y: lowAt.y + Math.sin(a) * r + 10 }, { font: '800 26px Montserrat', color: '#ffffff', align: 'center', sheet: { shadow: 3 } });
  });

  // the anticyclone, out at sea
  paper.sheet({ shadow: 6, rim: { color: 'rgba(255,255,255,0.9)', width: 2 * lens } }, () => {
    paper.piece(circlePoly({ x: 150, y: 1430 }, 44), '#ffffff', { seed: 80, tear: 1 });
    paper.inside(() => paper.text('A', { x: 150, y: 1446 }, { font: '800 50px Montserrat', color: '#1660c8', align: 'center' }));
  });

  // cities
  for (const [i, c] of CITIES.entries()) {
    paper.piece(circlePoly(c.at, 9), '#ffffff', { seed: 90 + i, tear: 0.5, shadow: 3 });
    paper.text(c.name, { x: c.at.x, y: c.at.y + 38 }, { font: '800 27px Montserrat', color: '#123067', align: c.align, sheet: { shadow: 0, edge: false, texture: 0 } });
  }
  // temperature tags
  for (const [i, tp] of TEMPS.entries()) {
    paper.sheet({ shadow: 5, rim: { color: 'rgba(255,255,255,0.8)', width: 2 * lens } }, () => {
      paper.piece([{ x: tp.at.x - 46, y: tp.at.y - 30 }, { x: tp.at.x + 46, y: tp.at.y - 30 }, { x: tp.at.x + 46, y: tp.at.y + 30 }, { x: tp.at.x - 46, y: tp.at.y + 30 }], tp.c, { seed: 100 + i, tear: 1 });
      paper.inside(() => paper.text(tp.v, { x: tp.at.x, y: tp.at.y + 14 }, { font: '800 40px Montserrat', color: '#ffffff', align: 'center' }));
    });
  }
  // wind arrows at sea
  const arrows: [number, number, number][] = [[120, 700, 0.4], [990, 960, 2.6], [860, 1420, 3.4], [300, 1520, -0.3]];
  arrows.forEach(([x, y, a], i) => {
    const wob = Math.sin(t * 2 + i) * 0.05, d = { x: Math.cos(a + wob), y: Math.sin(a + wob) }, n = { x: -d.y, y: d.x };
    const L = 70, w = 12;
    paper.piece([
      { x: x - d.x * L + n.x * w, y: y - d.y * L + n.y * w }, { x: x + n.x * w, y: y + n.y * w }, { x: x + n.x * w * 2.4, y: y + n.y * w * 2.4 },
      { x: x + d.x * L * 0.8, y: y + d.y * L * 0.8 },
      { x: x - n.x * w * 2.4, y: y - n.y * w * 2.4 }, { x: x - n.x * w, y: y - n.y * w }, { x: x - d.x * L - n.x * w, y: y - d.y * L - n.y * w },
    ], '#ffe36a', { seed: 120 + i, tear: 1, shadow: 5 });
  });
}
