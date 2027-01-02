import { hash, smooth, type V } from '../../src';

/** The board: COLS × ROWS pieces of S px, top-left corner at (BX, BY), in table coordinates. */
export const COLS = 5, ROWS = 4, S = 180, BX = 90, BY = 600;

/** The knob of a jigsaw edge as (along, out) pairs, out measured in piece sizes. */
const KNOB: [number, number][] = [
  [0, 0], [0.35, 0.0], [0.4, 0.045], [0.375, 0.115], [0.35, 0.185], [0.39, 0.255], [0.5, 0.29],
  [0.61, 0.255], [0.65, 0.185], [0.625, 0.115], [0.6, 0.045], [0.65, 0], [1, 0],
];

/** +1: the knob of the edge under row r / right of col c sticks down / right; −1: up / left. */
const hTab = (r: number, c: number) => (hash(r * 31 + c * 7 + 3) > 0.5 ? 1 : -1);
const vTab = (r: number, c: number) => (hash(r * 13 + c * 17 + 101) > 0.5 ? 1 : -1);

function edge(a: V, b: V, out: V, tab: number, seed: number): V[] {
  if (tab === 0) return [a, b];
  const shift = (hash(seed) - 0.5) * 0.08, size = 0.92 + hash(seed + 9) * 0.12;
  const pts = KNOB.map(([u, n], i) => {
    const uu = i === 0 || i === KNOB.length - 1 ? u : 0.5 + (u - 0.5) * size + shift;
    return { x: a.x + (b.x - a.x) * uu + out.x * n * S * tab * size, y: a.y + (b.y - a.y) * uu + out.y * n * S * tab * size };
  });
  return smooth(pts, 5);
}

/** The edge under row r at column c (left → right), or the edge right of col c at row r (top → bottom). */
function hEdge(r: number, c: number): V[] {
  const y = BY + S * (r + 1), x = BX + S * c;
  return edge({ x, y }, { x: x + S, y }, { x: 0, y: 1 }, r >= ROWS - 1 || r < 0 ? 0 : hTab(r, c), r * 50 + c);
}
function vEdge(r: number, c: number): V[] {
  const x = BX + S * (c + 1), y = BY + S * r;
  return edge({ x, y }, { x, y: y + S }, { x: 1, y: 0 }, c >= COLS - 1 || c < 0 ? 0 : vTab(r, c), 900 + r * 50 + c);
}

export function cellCenter(c: number, r: number): V {
  return { x: BX + S * (c + 0.5), y: BY + S * (r + 0.5) };
}

/** The outline of piece (c, r) in table coordinates, clockwise. */
export function outline(c: number, r: number): V[] {
  const top = r === 0 ? [{ x: BX + S * c, y: BY }, { x: BX + S * (c + 1), y: BY }] : hEdge(r - 1, c);
  const right = c === COLS - 1 ? [{ x: BX + S * COLS, y: BY + S * r }, { x: BX + S * COLS, y: BY + S * (r + 1) }] : vEdge(r, c);
  const bottom = (r === ROWS - 1 ? [{ x: BX + S * c, y: BY + S * ROWS }, { x: BX + S * (c + 1), y: BY + S * ROWS }] : hEdge(r, c)).slice().reverse();
  const left = (c === 0 ? [{ x: BX, y: BY + S * r }, { x: BX, y: BY + S * (r + 1) }] : vEdge(r, c - 1)).slice().reverse();
  const pts = [...top, ...right.slice(1), ...bottom.slice(1), ...left.slice(1, -1)];
  return pts;
}

/** The same outline around the piece's own center (for drawing it lifted, turned or flying). */
export function localOutline(c: number, r: number): V[] {
  const o = cellCenter(c, r);
  return outline(c, r).map(p => ({ x: p.x - o.x, y: p.y - o.y }));
}

/** Every inner cut line of the board, for drawing the seams. */
export function seams(): V[][] {
  const out: V[][] = [];
  for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < COLS; c++) out.push(hEdge(r, c));
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS - 1; c++) out.push(vEdge(r, c));
  return out;
}
