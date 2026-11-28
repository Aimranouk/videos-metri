import { type Paper, type V, circlePoly, overshoot, smoothClosed, smoothstep } from '../../src';
import { drawFish } from './Cat';

export type BubbleKind = 'fish' | 'shark' | 'eaten';

const INK = '#2a1e2e';

/** A cat's head icon, facing right. */
function catHead(paper: Paper, c: V, r: number, mood: 'happy' | 'stuffed' | 'scared', seed: number): void {
  paper.sheet({ shadow: 3, rim: { color: '#ffe2a6', width: r * 0.05 } }, () => {
    const cheek = mood === 'stuffed' ? 1.25 : 1;
    paper.piece(circlePoly(c, r * cheek, 24, r), '#e8893a', { seed, tear: 0.6 });
    paper.piece([{ x: c.x - r * 0.9, y: c.y - r * 0.3 }, { x: c.x - r * 0.75, y: c.y - r * 1.35 }, { x: c.x - r * 0.15, y: c.y - r * 0.85 }], '#e8893a', { seed: seed + 1, tear: 0.4 });
    paper.piece([{ x: c.x + r * 0.15, y: c.y - r * 0.85 }, { x: c.x + r * 0.75, y: c.y - r * 1.35 }, { x: c.x + r * 0.9, y: c.y - r * 0.3 }], '#e8893a', { seed: seed + 2, tear: 0.4 });
    paper.inside(() => {
      paper.piece(circlePoly({ x: c.x, y: c.y + r * 0.42 }, r * 0.55 * cheek, 18, r * 0.42), '#fbe2bf', { seed: seed + 3, tear: 0.4, shadow: 0 });
      for (const s of [-1, 1]) {
        const e = { x: c.x + s * r * 0.38, y: c.y - r * 0.12 };
        if (mood === 'happy' || mood === 'stuffed') {
          paper.line([{ x: e.x - r * 0.18, y: e.y + r * 0.04 }, { x: e.x, y: e.y - r * 0.12 }, { x: e.x + r * 0.18, y: e.y + r * 0.04 }], INK, r * 0.08);
        } else {
          paper.piece(circlePoly(e, r * 0.2, 14), '#ffffff', { seed: seed + 5 + s, tear: 0.1, shadow: 0 });
          paper.piece(circlePoly(e, r * 0.08, 10), INK, { seed: seed + 8 + s, tear: 0, shadow: 0 });
        }
      }
      paper.piece([{ x: c.x - r * 0.1, y: c.y + r * 0.15 }, { x: c.x + r * 0.1, y: c.y + r * 0.15 }, { x: c.x, y: c.y + r * 0.27 }], '#e07a86', { seed: seed + 11, tear: 0, shadow: 0 });
      for (const n of [0, 1, 2]) paper.line([{ x: c.x - r * 0.25 + n * r * 0.25, y: c.y - r * 0.95 }, { x: c.x - r * 0.25 + n * r * 0.25, y: c.y - r * 0.6 }], '#b9561f', r * 0.09);
    });
  });
}

function shark(paper: Paper, c: V, len: number, open: number, seed: number): void {
  // facing left; mouth at the left
  const P = (x: number, y: number): V => ({ x: c.x + x * len, y: c.y + y * len });
  paper.sheet({ shadow: 4, rim: { color: '#e6f2ff', width: len * 0.012 } }, () => {
    paper.blob([P(-0.5, -0.02 - open * 0.12), P(-0.2, -0.2), P(0.25, -0.17), P(0.48, -0.04), P(0.48, 0.04), P(0.2, 0.17), P(-0.25, 0.16), P(-0.5, 0.06 + open * 0.12)], '#7d8ea3', { seed, tear: 0.8 });
    paper.piece([P(-0.05, -0.17), P(0.1, -0.42), P(0.2, -0.16)], '#7d8ea3', { seed: seed + 1, tear: 0.5 });
    paper.piece([P(0.44, 0), P(0.66, -0.3), P(0.58, 0), P(0.66, 0.24)], '#7d8ea3', { seed: seed + 2, tear: 0.5 });
    paper.inside(() => {
      paper.blob([P(-0.45, 0.06), P(-0.1, 0.18), P(0.35, 0.06), P(0, 0.08)], '#e9eef3', { seed: seed + 3, tear: 0.5, shadow: 0 });
      paper.piece(circlePoly(P(-0.3, -0.08), len * 0.03, 10), INK, { seed: seed + 4, tear: 0, shadow: 0 });
      for (const n of [0, 1, 2]) paper.line([P(-0.02 + n * 0.05, -0.04), P(-0.04 + n * 0.05, 0.06)], '#5b6a7d', len * 0.01);
      if (open > 0.05) {
        paper.piece([P(-0.52, -0.02 - open * 0.1), P(-0.2, 0.01), P(-0.52, 0.04 + open * 0.1)], '#5a2030', { seed: seed + 5, tear: 0.2, shadow: 0 });
        for (let n = 0; n < 4; n++) {
          const x = -0.48 + n * 0.07;
          paper.piece([P(x, -0.02 - open * 0.08 + n * 0.02), P(x + 0.03, 0.02 + n * 0.005), P(x + 0.06, -0.01 - open * 0.07 + n * 0.02)], '#ffffff', { seed: seed + 10 + n, tear: 0, shadow: 0 });
          paper.piece([P(x, 0.04 + open * 0.08 - n * 0.02), P(x + 0.03, 0.01), P(x + 0.06, 0.03 + open * 0.07 - n * 0.02)], '#ffffff', { seed: seed + 20 + n, tear: 0, shadow: 0 });
        }
      }
    });
  });
}

/**
 * A speech bubble cut from white paper with its tail pointing at `from`, popping in with overshoot
 * at `at` and folding away at `until`. What's inside is the rumour, in pictures.
 */
export function drawBubble(paper: Paper, kind: BubbleKind, c: V, r: number, from: V, t: number, at: number, until: number, seed: number): void {
  if (t < at || t > until + 0.3) return;
  const s = Math.max(0, overshoot(Math.min(1, (t - at) / 0.32), 2.2)) * (1 - smoothstep(until, until + 0.3, t));
  if (s < 0.01) return;
  const S = (p: V): V => ({ x: c.x + (p.x - c.x) * s, y: c.y + (p.y - c.y) * s });
  const wob = (a: number) => 1 + 0.08 * Math.sin(a * 7 + seed);
  const ring: V[] = [];
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; ring.push({ x: c.x + Math.cos(a) * r * 1.18 * wob(a), y: c.y + Math.sin(a) * r * 0.92 * wob(a) }); }
  paper.sheet({ shadow: 10, rim: { color: '#ffffff', width: 3 }, shade: { color: 'rgba(80,40,90,0.18)', width: 10 } }, () => {
    paper.piece(smoothClosed(ring, 6).map(S), '#fffaf0', { seed, tear: 1.6 });
    // tail: shrinking dots toward the speaker
    for (let n = 0; n < 3; n++) {
      const u = 0.25 + n * 0.25;
      const p = { x: c.x + (from.x - c.x) * (0.62 + u * 0.38), y: c.y + (from.y - c.y) * (0.62 + u * 0.38) };
      paper.piece(circlePoly(S(p), r * (0.13 - n * 0.035) * s, 14), '#fffaf0', { seed: seed + 1 + n, tear: 0.6 });
    }
    paper.inside(() => {
      const k = r * s;
      const P = (x: number, y: number): V => ({ x: c.x + x * k, y: c.y + y * k });
      if (kind === 'fish') {
        catHead(paper, P(-0.3, 0.12), k * 0.5, 'happy', seed + 30);
        drawFish(paper, P(0.12, 0.38), k * 0.42, 0.5, '#3fa7c9', seed + 50);
        paper.line([P(0.55, -0.55), P(0.72, -0.7)], '#e05a3c', k * 0.05);
        paper.line([P(0.62, -0.42), P(0.86, -0.46)], '#e05a3c', k * 0.05);
      } else if (kind === 'shark') {
        catHead(paper, P(-0.35, 0.1), k * 0.52, 'stuffed', seed + 30);
        // the shark's tail fin sticking out of the cat's mouth
        paper.sheet({ shadow: 3 }, () => {
          paper.piece([P(-0.15, 0.4), P(0.4, 0.28), P(0.75, -0.25), P(0.62, 0.32), P(0.9, 0.7), P(0.38, 0.5), P(-0.15, 0.55)], '#7d8ea3', { seed: seed + 60, tear: 0.6 });
        });
        for (const [x, y] of [[0.55, -0.62], [0.78, -0.45]] as const) paper.piece(circlePoly(P(x, y), k * 0.07, 10), '#e05a3c', { seed: seed + 70 + x * 10, tear: 0.2 });
      } else {
        shark(paper, P(0.08, 0.05), k * 1.75, 0.9, seed + 80);
        catHead(paper, P(-0.62, 0.08), k * 0.32, 'scared', seed + 30);
        // redraw the lower jaw over the cat so it sits inside the mouth
        paper.piece([P(-0.95, 0.12), P(-0.3, 0.22), P(-0.1, 0.3), P(-0.95, 0.4)], '#7d8ea3', { seed: seed + 90, tear: 0.5, shadow: 0 });
        for (let n = 0; n < 4; n++) {
          const x = -0.86 + n * 0.12;
          paper.piece([P(x, 0.2), P(x + 0.05, 0.1), P(x + 0.1, 0.2)], '#ffffff', { seed: seed + 95 + n, tear: 0, shadow: 0 });
        }
      }
    });
  });
}

/** A loose feather drifting down, spinning. */
export function drawFeather(paper: Paper, p: V, size: number, angle: number, color: string, seed: number, alpha: number): void {
  const ca = Math.cos(angle), sa = Math.sin(angle);
  const T = (x: number, y: number): V => ({ x: p.x + (x * ca - y * sa) * size, y: p.y + (x * sa + y * ca) * size });
  paper.layer(alpha, () => {
    paper.piece([T(-1, 0), T(-0.4, -0.3), T(0.6, -0.25), T(1, 0), T(0.6, 0.22), T(-0.4, 0.28)], color, { seed, tear: 0.4, shadow: 3 });
  });
}
