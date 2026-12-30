import { hash } from '../../src';
import { Grid, pixelText } from './pixel';

/** Ground line of the level (art px). */
export const GROUND = 150;
/** Floor of the tower room (art px), and its x offset in the world. */
export const FLOOR = 160;
export const TX = 1000;

const h2 = (x: number, y: number, s = 0): number => hash(x * 7919 + y * 104729 + s * 15485863);

/** The far sky, drawn fixed to the screen: banded blue with dithered seams. */
export function skyGrid(): Grid {
  const g = new Grid(108, 200), bands = ['#2f8fe6', '#46a6f2', '#64bdf8', '#8ad2fb', '#b4e4fd'];
  for (let y = 0; y < 200; y++) for (let x = 0; x < 108; x++) {
    const f = y / 34, i = Math.min(4, Math.floor(f)), frac = f - i;
    const dither = frac > 0.7 && (x + y) % 2 === 0 && i < 4;
    g.set(x, y, bands[dither ? i + 1 : i]);
  }
  return g;
}

/** Hills on a parallax layer (drawn at half speed). */
export function hillsGrid(): Grid {
  const W = 260, g = new Grid(W, 260);
  for (let x = 0; x < W; x++) {
    const far = 112 + Math.round(Math.sin(x * 0.045) * 10 + Math.sin(x * 0.11 + 1) * 4);
    const near = 128 + Math.round(Math.sin(x * 0.07 + 2) * 7 + Math.sin(x * 0.023) * 6);
    for (let y = far; y < 260; y++) g.set(x, y, y < far + 2 ? '#a9e6b8' : (x + y) % 2 === 0 && y < far + 5 ? '#a9e6b8' : '#82cf9a');
    for (let y = near; y < 260; y++) g.set(x, y, y < near + 2 ? '#76d07a' : '#4fae62');
  }
  return g;
}

function tree(g: Grid, x: number, y: number): void {
  g.rect(x - 1, y - 12, 3, 12, 'B'); g.set(x, y - 11, 'b'); g.set(x, y - 7, 'b');
  g.ellipse(x, y - 20, 9, 9, 'g');
  g.ellipse(x - 3, y - 23, 4, 3, 'l', (a, b) => g.get(a, b) === 'g');
  g.edge('g', 'G', 1, 1, 2);
}

function castle(g: Grid, x0: number): void {
  const stone = '#a3acc2', dark = '#727b95', line = '#8a93ab';
  // keep walls
  g.rect(x0, 96, 64, GROUND - 96, stone);
  for (let y = 98; y < GROUND; y += 5) for (let x = x0; x < x0 + 64; x++) if ((x + (Math.floor(y / 5) % 2) * 4) % 8 === 0 || y % 5 === 3) g.set(x, y, line);
  for (let i = 0; i < 8; i++) g.rect(x0 + i * 8, 92, 5, 4, stone);
  // tall tower
  g.rect(x0 + 20, 40, 24, 56, stone);
  for (let y = 42; y < 96; y += 5) for (let x = x0 + 20; x < x0 + 44; x++) if ((x + (Math.floor(y / 5) % 2) * 4) % 8 === 0 || y % 5 === 3) g.set(x, y, line);
  for (let j = 0; j < 18; j++) g.rect(x0 + 32 - Math.floor(j * 0.75) - 1, 22 + j, Math.floor(j * 1.5) + 2, 1, j % 3 === 0 ? 'R' : 'r');
  g.rect(x0 + 31, 14, 1, 8, 'B'); g.rect(x0 + 32, 14, 6, 4, 'p');
  // lit window with a tiny princess
  g.rect(x0 + 28, 52, 8, 10, '#ffe27a'); g.rect(x0 + 28, 52, 8, 1, dark);
  g.rect(x0 + 31, 55, 2, 2, 'h'); g.rect(x0 + 30, 54, 4, 1, 'y'); g.rect(x0 + 30, 57, 4, 5, 'p');
  // side turrets
  for (const tx of [x0 - 6, x0 + 58]) {
    g.rect(tx, 80, 12, GROUND - 80, stone);
    for (let j = 0; j < 10; j++) g.rect(tx + 6 - Math.floor(j * 0.7) - 1, 70 + j, Math.floor(j * 1.4) + 2, 1, 'r');
    g.rect(tx + 4, 92, 4, 6, '#3b2d4f');
  }
  // gate
  g.ellipse(x0 + 32, 128, 9, 10, '#2a1d38', (_x, y) => y < GROUND);
  g.rect(x0 + 23, 128, 18, GROUND - 128, '#2a1d38');
  for (let x = x0 + 24; x < x0 + 41; x += 3) g.rect(x, 120, 1, 30, '#5a4a6e');
  g.edge(stone, dark, 1, 0, 1);
}

/** The level: ground of grass and bricks, trees, a signpost, floating blocks and the castle. */
export function levelGrid(): Grid {
  const W = 340, g = new Grid(W, 260);
  tree(g, 14, GROUND); tree(g, 150, GROUND); tree(g, 196, GROUND);
  // floating stone platform with a gem
  for (let i = 0; i < 4; i++) {
    const x = 118 + i * 9;
    g.rect(x, 104, 8, 8, '#c1885a'); g.rect(x, 104, 8, 1, '#e8b483'); g.rect(x + 7, 104, 1, 8, '#7a4a28'); g.rect(x, 111, 8, 1, '#7a4a28');
    g.set(x + 2, 106, '#e8b483');
  }
  g.stamp(133, 94, ['..c..', '.cCc.', 'cCcCc', '.cCc.', '..c..']);
  castle(g, 248);
  // signpost
  g.rect(112, 128, 2, 22, 'B'); g.rect(100, 124, 26, 11, 'n'); g.rect(100, 134, 26, 1, 'B'); g.rect(100, 124, 26, 1, 'o');
  // ground
  for (let x = 0; x < W; x++) {
    const tuft = h2(x, 0, 3) > 0.8 ? 1 : 0;
    for (let y = GROUND - tuft; y < 260; y++) {
      let c: string;
      if (y < GROUND + 1) c = 'l';
      else if (y < GROUND + 5) c = (x + y) % 2 === 0 && y === GROUND + 4 ? '#8b5a2b' : 'g';
      else {
        const row = Math.floor((y - GROUND - 5) / 6), bx = (x + (row % 2) * 6) % 12;
        c = (y - GROUND - 5) % 6 === 5 || bx === 0 ? '#5d3a1e' : h2(x, y, 9) > 0.93 ? '#a06a3a' : '#8b5a2b';
      }
      g.set(x, y, c);
    }
    if (h2(x, 1, 4) > 0.9) { g.set(x, GROUND - 2, h2(x, 2, 4) > 0.5 ? 'p' : 'y'); g.set(x, GROUND - 1, 'G'); }
  }
  return g;
}

/** The tower room where the princess has Sunday lunch. */
export function towerGrid(): Grid {
  const W = 150, g = new Grid(W, 230);
  for (let y = 0; y < 230; y++) for (let x = 0; x < W; x++) {
    const row = Math.floor(y / 7), bx = (x + (row % 2) * 7) % 14;
    let c = y % 7 === 6 || bx === 0 ? '#3e3652' : h2(Math.floor((x + (row % 2) * 7) / 14), row, 5) > 0.7 ? '#6f6890' : '#5e5779';
    if (y % 7 === 0 && bx !== 0) c = '#776f99';
    g.set(x, y, c);
  }
  // window with night sky and moon
  g.ellipse(70, 62, 14, 14, '#9a93b8', (_x, y) => y < 62);
  g.rect(56, 62, 28, 40, '#9a93b8');
  g.ellipse(70, 62, 11, 11, '#1c2150', (_x, y) => y < 62);
  g.rect(59, 62, 22, 37, '#1c2150');
  for (let i = 0; i < 14; i++) g.set(60 + Math.floor(h2(i, 1, 7) * 20), 52 + Math.floor(h2(i, 2, 7) * 44), i % 3 ? '#8f96d8' : 'w');
  g.ellipse(75, 60, 4, 4, '#fff3b8');
  g.ellipse(77, 58, 3, 3, '#1c2150');
  g.rect(59, 99, 22, 3, '#bdb6d8'); g.rect(69, 52, 2, 47, '#9a93b8'); g.rect(59, 78, 22, 2, '#9a93b8');
  // cross-stitch frame "HOGAR"
  g.rect(100, 38, 38, 26, 'b'); g.rect(102, 40, 34, 22, '#f6ecd2');
  g.rect(100, 63, 38, 1, 'B'); g.rect(137, 38, 1, 26, 'B');
  // torch holder
  g.rect(18, 70, 6, 3, 'B'); g.rect(20, 73, 2, 8, 'B'); g.rect(17, 66, 8, 4, '#4a4a5a');
  // door arch
  g.ellipse(24, 112, 17, 14, '#2c2638', (_x, y) => y < 112);
  g.rect(7, 112, 34, FLOOR - 112, '#2c2638');
  g.ellipse(24, 112, 14, 11, '#120b1a', (_x, y) => y < 112);
  g.rect(10, 112, 28, FLOOR - 112, '#120b1a');
  // floor
  for (let y = FLOOR; y < 230; y++) for (let x = 0; x < W; x++) {
    const plank = Math.floor((x + Math.floor((y - FLOOR) / 6) * 11) / 22);
    g.set(x, y, (y - FLOOR) % 6 === 5 || (x + Math.floor((y - FLOOR) / 6) * 11) % 22 === 0 ? '#4e2d16' : plank % 2 ? '#8a5a32' : '#7c4f2b');
  }
  g.rect(0, FLOOR, W, 1, '#b07a48');
  // rug
  g.rect(44, FLOOR + 3, 90, 10, '#a8283a'); g.rect(46, FLOOR + 5, 86, 6, '#c8404e');
  for (let x = 48; x < 130; x += 4) g.set(x, FLOOR + 7, 'y');
  return g;
}

/** Draws the cross-stitch text on the tower canvas (after it becomes a canvas). */
export function stitchTower(ctx: CanvasRenderingContext2D): void {
  pixelText(ctx, 'HOGAR', 105, 43, 1, '#c9283c');
  ctx.fillStyle = '#c9283c';
  for (const [x, y] of [[117, 53], [119, 53], [116, 54], [117, 54], [118, 54], [119, 54], [120, 54], [117, 55], [118, 55], [119, 55], [118, 56]]) ctx.fillRect(x, y, 1, 1);
  ctx.fillStyle = '#3f8f55';
  for (let x = 104; x < 135; x += 2) { ctx.fillRect(x, 59, 1, 1); }
}

export function signText(ctx: CanvasRenderingContext2D): void {
  pixelText(ctx, 'NIVEL 7', 101, 126, 1, '#5a2f14');
}

/** The dining table (front, so it hides laps), with a checked cloth. */
export function tableGrid(): Grid {
  const g = new Grid(56, 34);
  g.rect(0, 0, 56, 3, '#e9e2f2');
  for (let y = 3; y < 16; y++) for (let x = 1; x < 55; x++) g.set(x, y, (Math.floor(x / 4) + Math.floor((y - 3) / 4)) % 2 ? 'r' : 'w');
  for (let x = 1; x < 55; x += 4) { g.set(x + 1, 16, 'r'); g.set(x + 2, 16, 'r'); }
  g.rect(4, 16, 3, 18, 'B'); g.rect(49, 16, 3, 18, 'B');
  g.outline();
  return g;
}
