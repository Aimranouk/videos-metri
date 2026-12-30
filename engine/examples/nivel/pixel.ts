/** Pixel-art helpers for this short: sprite grids, a palette and a 5×7 bitmap font, all drawn by code. */

export const PAL: Record<string, string> = {
  k: '#1a1028', w: '#ffffff', x: '#d9dcef',
  g: '#46c84a', G: '#1f7f3a', l: '#a8f07a',
  y: '#ffcf3a', Y: '#c27a16', o: '#fff1a6',
  b: '#9a5a2a', B: '#5a2f14', n: '#c98c4c',
  r: '#e8343c', R: '#951a2c',
  p: '#ff8ac8', P: '#c9488e',
  s: '#c6cfdd', S: '#717b93', W: '#f2f6fc',
  h: '#ffcf9e', H: '#e49a68',
  f: '#ffd86b', F: '#d39424',
  v: '#9b72de', V: '#5b3a9c', u: '#cdb0f4',
  c: '#bdf0ff', C: '#5fb6d8',
  m: '#3a2a50', d: '#24304f',
};

/** A sprite under construction: a grid of palette keys (or empty). */
export class Grid {
  readonly data: (string | null)[];
  constructor(readonly w: number, readonly h: number) { this.data = new Array(w * h).fill(null); }
  get(x: number, y: number): string | null {
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.data[y * this.w + x];
  }
  set(x: number, y: number, c: string | null): void {
    x = Math.round(x); y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.data[y * this.w + x] = c;
  }
  rect(x: number, y: number, w: number, h: number, c: string): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, c: string, keep?: (x: number, y: number) => boolean): void {
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++)
      for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1 && (!keep || keep(x, y))) this.set(x, y, c);
      }
  }
  /** Rows of characters drawn at (x, y); '.' is skipped. */
  stamp(x: number, y: number, rows: string[]): void {
    rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.' && ch !== ' ') this.set(x + i, y + j, ch); }));
  }
  /** Recolor `from` pixels that sit `depth` px from the silhouette edge in direction (dx, dy). */
  edge(from: string, to: string, dx: number, dy: number, depth = 1): void {
    const hits: number[] = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.get(x, y) !== from) continue;
      for (let d = 1; d <= depth; d++) {
        const c = this.get(x + dx * d, y + dy * d);
        if (c === null || c === 'k') { hits.push(y * this.w + x); break; }
      }
    }
    for (const i of hits) this.data[i] = to;
  }
  /** A 1-px outline around everything drawn. */
  outline(c = 'k'): void {
    const hits: number[] = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.get(x, y) !== null) continue;
      if (this.get(x + 1, y) || this.get(x - 1, y) || this.get(x, y + 1) || this.get(x, y - 1)) hits.push(y * this.w + x);
    }
    for (const i of hits) this.data[i] = c;
  }
  canvas(): HTMLCanvasElement {
    const cv = document.createElement('canvas');
    cv.width = this.w; cv.height = this.h;
    const g = cv.getContext('2d')!;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const c = this.get(x, y);
      if (c) { g.fillStyle = PAL[c] ?? c; g.fillRect(x, y, 1, 1); }
    }
    return cv;
  }
}

/** Builds sprites once per distinct state. */
export class SpriteCache {
  private readonly map = new Map<string, HTMLCanvasElement>();
  get(key: string, make: () => Grid): HTMLCanvasElement {
    let c = this.map.get(key);
    if (!c) { c = make().canvas(); this.map.set(key, c); }
    return c;
  }
}

/** A tiny pixel heart (5×4) at (x, y). */
export function heart(g: Grid, x: number, y: number, c = 'r'): void {
  g.stamp(x, y, ['.' + c + '.' + c + '.', c + c + c + c + c, '.' + c + c + c + '.', '..' + c + '..']);
}

// ---------- 5×7 bitmap font ----------

const F: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  J: ['..###', '...#.', '...#.', '...#.', '#..#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '#.#.#', '.#.#.'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '¡': ['..#..', '.....', '..#..', '..#..', '..#..', '..#..', '..#..'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  '¿': ['..#..', '.....', '..#..', '.#...', '#....', '#...#', '.###.'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.....', '..#..'],
  ',': ['.....', '.....', '.....', '.....', '.....', '..#..', '.#...'],
  ':': ['.....', '..#..', '.....', '.....', '.....', '..#..', '.....'],
  '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
  '×': ['.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '.....'],
  '♥': ['.....', '.#.#.', '#####', '#####', '.###.', '..#..', '.....'],
  '▶': ['#....', '##...', '###..', '####.', '###..', '##...', '#....'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
};
const ACUTE: Record<string, string> = { 'Á': 'A', 'É': 'E', 'Í': 'I', 'Ó': 'O', 'Ú': 'U' };

/** Width in font pixels (6 per glyph including spacing, minus the last gap). */
export function pixelTextWidth(s: string): number { return Math.max(0, [...s].length * 6 - 1); }

/**
 * Draws `s` with the bitmap font. `x, y` is the top-left of the cap height; each font pixel is `size` px.
 * `shadow` draws a hard offset copy first; `outline` a 1-pixel ring.
 */
export function pixelText(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number,
  color: string, o: { shadow?: string; outline?: string; align?: 'left' | 'center' } = {}): void {
  const chars = [...s.toUpperCase()];
  if (o.align === 'center') x -= (pixelTextWidth(s) * size) / 2;
  const pass = (dx: number, dy: number, col: string): void => {
    ctx.fillStyle = col;
    chars.forEach((ch, i) => {
      const gx = x + i * 6 * size + dx, gy = y + dy;
      let base = ch, extra: [number, number][] = [];
      if (ACUTE[ch]) { base = ACUTE[ch]; extra = [[2, -2], [3, -3]]; }
      if (ch === 'Ñ') { base = 'N'; extra = [[0, -2], [1, -3], [2, -2], [3, -3]]; }
      const rows = F[base] ?? F['?'];
      rows.forEach((row, j) => { for (let k = 0; k < 5; k++) if (row[k] === '#') ctx.fillRect(gx + k * size, gy + j * size, size, size); });
      for (const [ex, ey] of extra) ctx.fillRect(gx + ex * size, gy + ey * size, size, size);
    });
  };
  if (o.outline) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) pass(dx * size, dy * size, o.outline);
  if (o.shadow) pass(size, size, o.shadow);
  pass(0, 0, color);
}
