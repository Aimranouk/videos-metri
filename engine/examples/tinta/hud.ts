import { clamp, overshoot, ramp } from '../../src';
import { C, type Ink } from './ink';
import timings from './timings.json';

export interface Line { who: string; mode?: string; text: string; at: number; dur: number }
export const LINES = timings.lines as Line[], DUR = timings.duration;
const NAME: Record<string, [string, string]> = { golondrina: ['LA GOLONDRINA', C.navy], ancla: ['DON ANCLA', '#3f6472'], calavera: ['LA CALAVERA', '#2a2430'], vanesa: ['VANESA', C.red], tigre: ['EL TIGRE', '#c65b12'], narrador: ['', ''] };
interface Word { s: string; a: number; b: number }
interface Chunk { words: Word[]; a: number; b: number; line: Line }

/** Words get time by length; pauses at punctuation. Chunks of at most ~17 letters. */
const CHUNKS: Chunk[] = LINES.flatMap(line => {
  const ws = line.text.split(' '), cost = ws.map(w => w.replace(/[^\wáéíóúñü]/gi, '').length + 1.6 + (/\.\.\.$/.test(w) ? 5 : /[.,!?]$/.test(w) ? 2.5 : 0)), sum = cost.reduce((a, b) => a + b, 0);
  let t = line.at; const words = ws.map((s, i) => { const a = t; t += (cost[i] / sum) * line.dur; return { s: s.toUpperCase().replace('...', '…'), a, b: t }; });
  const out: Chunk[] = []; let cur: Word[] = [];
  const flush = (): void => { if (cur.length) out.push({ words: cur, a: cur[0].a, b: cur[cur.length - 1].b, line }); cur = []; };
  for (const w of words) { if (cur.length && cur.reduce((n, q) => n + q.s.length + 1, 0) + w.s.length > 21) flush(); cur.push(w); if (/[.!?…]$/.test(w.s)) flush(); }
  flush(); return out;
}).map((c, i, all) => ({ ...c, b: Math.min(all[i + 1]?.a ?? DUR, c.b + 0.5) }));

export function hud(k: Ink, t: number): void {
  const c = k.ctx;
  // progress: a line of ink being tattooed
  const u = t / DUR, x = 70 + u * 940; c.lineCap = 'round';
  c.strokeStyle = 'rgba(20,14,22,.55)'; c.lineWidth = 20; c.beginPath(); c.moveTo(70, 74); c.lineTo(1010, 74); c.stroke();
  c.strokeStyle = C.red; c.lineWidth = 12; c.beginPath(); c.moveTo(70, 74); c.lineTo(x, 74); c.stroke();
  k.at(x, 74 + Math.sin(t * 160) * 1.5, -0.7, 1, 1, () => { k.poly([[0, 0], [16, -5], [16, 5]], '#e6eef0', { seed: 500, w: 3 }); k.poly([[14, -9], [52, -11], [52, 11], [14, 9]], C.gold, { seed: 501, w: 5 }); });
  // title scroll
  const q = overshoot(clamp((t + 0.12) / 0.4), 1.2);
  c.save(); c.shadowColor = 'rgba(40,10,10,.5)'; c.shadowBlur = 18; c.shadowOffsetY = 10;
  k.at(540, 178, Math.sin(t * 1.7) * 0.006, 1, 1, () => { k.scroll(850, 112, 510, { u: q, w: 9, bend: 10 }); c.shadowColor = 'transparent'; k.text('¡VAN A BORRAR A VANESA!', 0, 24, '900 55px Bitter, serif', C.redD); }); c.restore();
  // subtitles
  const ch = CHUNKS.find(q => t >= q.a && t < q.b); if (!ch) return;
  const shout = ch.line.mode === 'shout', soft = ch.line.mode === 'whisper', size = shout ? 104 : 92, f = `${soft ? 'italic ' : ''}900 ${size}px Bitter, serif`;
  c.font = f; const sp = size * 0.24, rows: Word[][] = [[]]; let w = 0;
  for (const word of ch.words) { const m = c.measureText(word.s).width; if (w + m > 900 && rows[rows.length - 1].length) { rows.push([]); w = 0; } rows[rows.length - 1].push(word); w += m + sp; }
  const pop = 0.86 + 0.14 * overshoot(clamp((t - ch.a) / 0.13)), jx = shout ? Math.sin(t * 70) * 4 : 0, lh = size * 1.12, y0 = 1420 - ((rows.length - 1) * lh) / 2;
  const [nm, col] = NAME[ch.line.who];
  if (nm) k.at(540, y0 - size * 0.95 - 42, -0.02, 1, 1, () => { c.font = '900 38px Bitter, serif'; const nw = c.measureText(nm).width; k.scroll(nw + 60, 62, 520, { fill: col, w: 6, bend: 4, line: C.cream }); k.text(nm, 0, 13, '900 38px Bitter, serif', C.cream); });
  k.at(540 + jx, y0, 0, pop, pop, () => rows.forEach((r, i) => {
    c.font = f; const ms = r.map(g => c.measureText(g.s).width), tot = ms.reduce((a, b) => a + b, 0) + sp * (r.length - 1), fit = Math.min(1, 940 / tot);
    c.save(); c.translate(0, i * lh); c.scale(fit, fit); let px = -tot / 2;
    r.forEach((g, j) => { k.text(g.s, px, 0, f, t >= g.a ? C.cream : '#e7cfa6', { out: C.ink, w: 24, align: 'left' }); px += ms[j] + sp; });
    px = -tot / 2; r.forEach((g, j) => { if (t >= g.a && t < g.b + 0.04) { const e = ramp(t, g.a, g.a + 0.06); c.save(); c.translate(px + ms[j] / 2, -size * 0.34); c.rotate(-0.025); c.scale(0.9 + e * 0.14, 0.9 + e * 0.14); c.fillStyle = shout ? C.red : soft ? C.stencil : C.gold; c.strokeStyle = C.ink; c.lineWidth = 8; c.beginPath(); c.roundRect(-ms[j] / 2 - 15, -size * 0.52, ms[j] + 30, size * 1.04, 14); c.fill(); c.stroke(); k.text(g.s, 0, size * 0.34, f, shout || soft ? '#fff6e0' : C.ink); c.restore(); } px += ms[j] + sp; });
    c.restore();
  }));
}
