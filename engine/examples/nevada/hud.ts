import { type Paper, clamp, overshoot, smoothstep } from '../../src';
import timings from './timings.json';

export interface Line { who: string; mode?: string; text: string; at: number; dur: number; gap?: number }
export const LINES = timings.lines as Line[];
export const DUR = timings.duration;

/** Index of the line being said (or the last one said) at time t; −1 before the first. */
export function lineAt(t: number): number {
  let k = -1;
  for (let i = 0; i < LINES.length; i++) if (t >= LINES[i].at - 0.08) k = i;
  return k;
}

/** 0…1 how much `who` is speaking right now (with a soft edge). */
export function speaking(who: string, t: number): number {
  let s = 0;
  for (const l of LINES) if (l.who === who) s = Math.max(s, smoothstep(l.at - 0.05, l.at + 0.05, t) * (1 - smoothstep(l.at + l.dur - 0.08, l.at + l.dur + 0.05, t)));
  return s;
}

export const COLORS: Record<string, string> = {
  nieves: '#ff4d6d', pina: '#3ddc84', casita: '#ffb347', bolo: '#5cc8ff', narrador: '#d9d2ff',
};
export const NAMES: Record<string, string> = {
  nieves: 'NIEVES', pina: 'DOÑA PINA', casita: 'DON CASITO', bolo: 'BOLO', narrador: '',
};

interface Word { text: string; from: number; to: number }
interface Page { words: Word[]; rows: Word[][] }

const FONT = (px: number) => `800 ${px}px Montserrat, sans-serif`;
const pageCache = new Map<number, Page[]>();

/** Splits a line into pages of a few words, each word timed by its length within the line. */
function pages(ctx: CanvasRenderingContext2D, i: number): Page[] {
  const hit = pageCache.get(i);
  if (hit) return hit;
  const l = LINES[i];
  const raw = l.text.toUpperCase().split(/\s+/).filter(Boolean);
  const weight = raw.map(w => w.replace(/[^\p{L}\p{N}]/gu, '').length + 1.5);
  const total = weight.reduce((a, b) => a + b, 0);
  let acc = 0;
  const words: Word[] = raw.map((w, k) => {
    const from = l.at + (acc / total) * l.dur;
    acc += weight[k];
    return { text: w, from, to: l.at + (acc / total) * l.dur };
  });
  const out: Page[] = [];
  ctx.save();
  ctx.font = FONT(96);
  let cur: Word[] = [];
  const flush = () => { if (cur.length) out.push({ words: cur, rows: [] }); cur = []; };
  for (const w of words) {
    const chars = cur.map(c => c.text).join(' ').length + w.text.length;
    if (cur.length >= 4 || chars > 25 || (cur.length && /[.!?…]$/.test(cur[cur.length - 1].text) && cur.length >= 2)) flush();
    cur.push(w);
  }
  flush();
  for (const p of out) {
    let row: Word[] = [];
    for (const w of p.words) {
      const width = ctx.measureText([...row, w].map(r => r.text).join(' ')).width;
      if (row.length && width > 940) { p.rows.push(row); row = []; }
      row.push(w);
    }
    if (row.length) p.rows.push(row);
  }
  ctx.restore();
  pageCache.set(i, out);
  return out;
}

/** Big subtitles with the active word lit, and the speaker's name tag above them. */
export function subtitles(ctx: CanvasRenderingContext2D, t: number, y: number): void {
  const i = lineAt(t);
  if (i < 0) return;
  const l = LINES[i];
  const end = l.at + l.dur + Math.min(0.5, l.gap ?? 0.4);
  if (t > end && i < LINES.length - 1) return;
  const ps = pages(ctx, i);
  let pi = 0;
  for (let k = 0; k < ps.length; k++) if (t >= ps[k].words[0].from - 0.05) pi = k;
  const page = ps[pi];
  const pageStart = Math.max(0, page.words[0].from - 0.05);
  const pop = overshoot(clamp((t - pageStart) / 0.16), 2.2);
  const shout = l.mode === 'shout';
  const px = shout ? 104 : 92;
  const color = COLORS[l.who] ?? '#fff';
  ctx.save();
  ctx.translate(540, y);
  ctx.scale(0.82 + 0.18 * pop, 0.82 + 0.18 * pop);
  if (shout) ctx.rotate(Math.sin(t * 40) * 0.012);
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const rowH = px * 1.08;
  const top = -((page.rows.length - 1) * rowH) / 2;
  // name tag
  const name = NAMES[l.who];
  if (name) {
    ctx.font = FONT(40);
    const w = ctx.measureText(name).width + 44, ty = top - rowH * 0.5 - 44;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-w / 2, ty - 28, w, 56, 28);
    ctx.fill();
    ctx.fillStyle = '#1a1030';
    ctx.textAlign = 'center';
    ctx.fillText(name, 0, ty + 2);
  }
  ctx.font = FONT(px);
  page.rows.forEach((row, r) => {
    const yy = top + r * rowH;
    const widths = row.map(w => ctx.measureText(w.text).width), space = px * 0.4;
    const full = widths.reduce((a, b) => a + b, 0) + space * (row.length - 1);
    let x = -full / 2;
    row.forEach((w, k) => {
      const on = t >= w.from - 0.03 && (t < w.to || (k === row.length - 1 && r === page.rows.length - 1));
      const lit = t >= w.from - 0.03;
      ctx.save();
      ctx.translate(x + widths[k] / 2, yy);
      if (on) ctx.scale(1.05, 1.05);
      ctx.textAlign = 'center';
      ctx.lineWidth = 16;
      ctx.strokeStyle = '#140a24';
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 6;
      ctx.strokeText(w.text, 0, 0);
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = on ? '#ffe14d' : lit ? '#ffffff' : 'rgba(255,255,255,0.82)';
      ctx.fillText(w.text, 0, 0);
      ctx.restore();
      x += widths[k] + space;
    });
  });
  ctx.restore();
}

/** Progress bar along the very top. */
export function progress(ctx: CanvasRenderingContext2D, t: number): void {
  const u = clamp(t / DUR);
  ctx.save();
  ctx.fillStyle = 'rgba(10, 6, 24, 0.55)';
  ctx.fillRect(0, 0, 1080, 16);
  const g = ctx.createLinearGradient(0, 0, 1080, 0);
  g.addColorStop(0, '#5cc8ff');
  g.addColorStop(0.5, '#ffe14d');
  g.addColorStop(1, '#ff4d6d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1080 * u, 16);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(1080 * u, 8, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The title on a paper ribbon with folded tails, swaying a little. */
export function titleRibbon(paper: Paper, t: number): void {
  const cy = 196, sway = Math.sin(t * 1.3) * 0.008, drop = overshoot(clamp(t / 0.45), 1.4);
  const y = cy - (1 - drop) * 260;
  const ctx = paper.context;
  ctx.save();
  ctx.translate(540, y);
  ctx.rotate(sway - 0.015);
  ctx.translate(-540, -y);
  const tail = (s: number) => [
    { x: 540 + s * 430, y: y - 40 }, { x: 540 + s * 530, y: y - 30 }, { x: 540 + s * 490, y: y + 20 }, { x: 540 + s * 530, y: y + 74 }, { x: 540 + s * 430, y: y + 64 },
  ];
  paper.piece(tail(-1), '#9e1530', { seed: 801, tear: 1.6, shadow: 8 });
  paper.piece(tail(1), '#9e1530', { seed: 802, tear: 1.6, shadow: 8 });
  paper.sheet({ shadow: 12, rim: { color: 'rgba(255,220,200,0.7)', width: 3 }, shade: { color: 'rgba(60,0,20,0.35)', width: 10 } }, () => {
    paper.piece([{ x: 70, y: y - 78 }, { x: 1010, y: y - 86 }, { x: 1000, y: y + 70 }, { x: 80, y: y + 78 }], '#d7263d', { seed: 803, tear: 1.8 });
    paper.inside(() => {
      paper.piece([{ x: 70, y: y - 78 }, { x: 1010, y: y - 86 }, { x: 1010, y: y - 70 }, { x: 70, y: y - 62 }], '#f2c14e', { seed: 804, tear: 1 });
      paper.piece([{ x: 70, y: y + 62 }, { x: 1010, y: y + 56 }, { x: 1010, y: y + 72 }, { x: 70, y: y + 80 }], '#f2c14e', { seed: 805, tear: 1 });
    });
  });
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = FONT(50);
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#5a0718';
  ctx.lineJoin = 'round';
  ctx.strokeText('¿EL MUÑECO DE NIEVE', 540, y - 28);
  ctx.strokeText('SE ESCAPA CADA NOCHE?', 540, y + 30);
  ctx.fillStyle = '#fff8ec';
  ctx.fillText('¿EL MUÑECO DE NIEVE', 540, y - 28);
  ctx.fillStyle = '#ffe14d';
  ctx.fillText('SE ESCAPA CADA NOCHE?', 540, y + 30);
  ctx.restore();
  ctx.restore();
}
