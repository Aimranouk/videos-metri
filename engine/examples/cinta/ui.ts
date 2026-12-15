import { clamp, hash } from '../../src';
import data from './timings.json';
import { C, type Kit, eo, oval, pop, rr } from './kit';
import { jet } from './set';

const GILL = '"Gillius ADF", "Gill Sans", sans-serif', FLAP = '"Liberation Sans Narrow", "Arial Narrow", sans-serif';
export const LINES = data.lines as { who: string; text: string; mode?: string; at: number; dur: number }[];
export const DURATION = data.duration;

/** Loudness of the voice track at `t`, 0…1 (drives the mouths). */
export function loud(t: number): number {
  const e = data.env as number[], i = Math.floor(t * 30), f = t * 30 - i;
  return clamp((e[i] ?? 0) * (1 - f) + (e[i + 1] ?? 0) * f);
}

interface Word { text: string; at: number; end: number }
interface Chunk { rows: Word[][]; at: number; end: number; who: string; shout: boolean }
const COLS = 16;
/** Split each line in boards of up to two rows; word times follow the length of the words and the pauses. */
const CHUNKS: Chunk[] = LINES.flatMap((l, li) => {
  const ws = l.text.split(/\s+/), cost = ws.map(w => w.replace(/[^\p{L}]/gu, '').length + 1.4 + (/\.\.\.$/.test(w) ? 5 : /[.!?]$/.test(w) ? 4 : /,$/.test(w) ? 2 : 0));
  cost[cost.length - 1] -= 3;
  const sum = cost.reduce((a, b) => a + b, 0);
  let t = l.at;
  const words: Word[] = ws.map((w, i) => { const at = t; t += (cost[i] / sum) * l.dur; return { text: w.toUpperCase(), at, end: t }; });
  const out: Chunk[] = [], len = (r: Word[]): number => r.reduce((a, b) => a + b.text.length + 1, -1);
  const wrap = (g: Word[]): Word[][] => g.reduce<Word[][]>((rows, w) => {
    const row = rows[rows.length - 1];
    if (row.length && len(row) + 1 + w.text.length > COLS) rows.push([w]); else row.push(w);
    return rows;
  }, [[]]);
  const sentences: Word[][] = [[]];
  words.forEach((w, i) => { sentences[sentences.length - 1].push(w); if (/[.!?]$/.test(w.text) && i < words.length - 1 && (sentences[sentences.length - 1].length > 1 || /!$/.test(w.text))) sentences.push([]); });
  for (const sent of sentences) { // too long for one board: cut it into even boards, never leaving an orphan word
    const n = Math.ceil(wrap(sent).length / 2), total = len(sent), groups: Word[][] = [[]];
    let acc = 0;
    for (const w of sent) {
      if (groups.length < n && acc + w.text.length / 2 > (total * groups.length) / n) groups.push([]);
      groups[groups.length - 1].push(w); acc += w.text.length + 1;
    }
    for (const g of groups) out.push({ rows: wrap(g), at: g[0].at, end: 0, who: l.who, shout: l.mode === 'shout' });
  }
  out.forEach((c, i) => { c.end = out[i + 1]?.at ?? Math.min(l.at + l.dur + 0.35, LINES[li + 1]?.at ?? 99); });
  if (li === LINES.length - 1) out[out.length - 1].end = DURATION + 1; // the question stays on screen
  return out;
});

const NAMES: Record<string, [string, string, string]> = {
  petra: ['PETRA', C.red, C.cream], baul: ['DOÑA BAÚL', C.brown, C.cream], kike: ['KIKE', '#178a7d', C.cream], manolo: ['EL DUEÑO', C.coral, C.ink], narrador: ['MEGAFONÍA', C.mustard, C.ink],
};

/** Subtitles on a split-flap departures board. */
export function board(k: Kit, t: number): void {
  const ch = CHUNKS.find(c => t >= c.at - 0.04 && t < c.end); if (!ch) return;
  const c = k.c, cw = 61, h = 102, y0 = ch.rows.length === 2 ? 1300 : 1350, age = t - ch.at + 0.04;
  const cols = Math.max(...ch.rows.map(r => r.reduce((a, w) => a + w.text.length + 1, -1)));
  const W = cols * cw + 34, H = ch.rows.length * (h + 8) + 26, kick = ch.shout ? Math.exp(-age * 12) * 0.07 : 0;
  c.save(); c.translate(540, y0 + H / 2); c.scale(1 + kick, 1 + kick); c.translate(-540, -y0 - H / 2);
  k.seed(9300);
  const [name, bg, fg] = NAMES[ch.who];
  c.font = `bold 44px ${GILL}`;
  const tw = c.measureText(name).width + 92;
  k.sheet(() => { // speaker's luggage tag
    const x = 540 - W / 2 + 6, y = y0 - 56;
    k.s([{ x: x + 24, y }, { x: x + tw, y }, { x: x + tw, y: y + 74 }, { x: x + 24, y: y + 74 }, { x, y: y + 48 }, { x, y: y + 24 }], bg);
    k.s(oval(x + 30, y + 35, 9), C.ink);
    k.text(name, x + 54, y + 34, `bold 44px ${GILL}`, fg, 'left');
  }, { shadow: 6, texture: 0.2 });
  k.sheet(() => k.s(rr(540 - W / 2, y0, W, H, 18), '#12131c'), { shadow: 14, rim: '#5a6270', rimW: 4, texture: 0.15 });
  ch.rows.forEach((row, r) => {
    const n = row.reduce((a, w) => a + w.text.length + 1, -1);
    let x = 540 - (n * cw) / 2, i = 0;
    const y = y0 + 14 + r * (h + 8);
    for (const w of row) {
      const on = t >= w.at - 0.03 && t < w.end, past = t >= w.end;
      for (const g of w.text) {
        const u = clamp((age - i * 0.003) / 0.1), flip = u < 1 ? Math.abs(Math.cos(u * Math.PI)) : 1;
        c.fillStyle = on ? '#f2b134' : '#262a38'; c.beginPath(); c.roundRect(x + 2, y, cw - 4, h, 8); c.fill();
        c.fillStyle = on ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.06)'; c.fillRect(x + 2, y + 6, cw - 4, h / 2 - 7);
        c.save(); c.translate(x + cw / 2, y + h / 2); c.scale(1, flip); c.font = `bold 92px ${FLAP}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = on ? '#16141f' : past ? '#fff1d6' : '#fff1d6'; c.fillText(u < 0.5 ? 'ABEORSNT'[Math.floor(hash(i + Math.floor(age * 30)) * 8)] : g, 0, 5, cw - 6); c.restore();
        c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(x + 2, y + h / 2 - 1.5, cw - 4, 3);
        x += cw; i++;
      }
      x += cw; i++;
    }
  });
  c.restore();
}

/** Title on a big luggage label hanging from the top, and the flight path as progress bar. */
export function header(k: Kit, t: number, out: number): void {
  const c = k.c, u = t / DURATION, x0 = 70, x1 = 1010, arc = (v: number): number => 96 - Math.sin(v * Math.PI) * 26;
  c.save(); c.lineWidth = 7; c.lineCap = 'round';
  for (let i = 0; i < 46; i++) { const a = i / 46, b = a + 0.011; c.strokeStyle = a < u ? C.mustard : 'rgba(255,241,214,0.55)'; c.beginPath(); c.moveTo(x0 + (x1 - x0) * a, arc(a)); c.lineTo(x0 + (x1 - x0) * b, arc(b)); c.stroke(); }
  c.restore();
  k.seed(9500);
  k.s(oval(x0, arc(0), 13), C.coral); k.s(oval(x1, arc(1), 15), C.red); k.s(oval(x1, arc(1), 6), C.cream);
  jet(k, x0 + (x1 - x0) * u, arc(u) - 4, 0.17, (u - 0.5) * 0.2);
  if (out >= 1) return;
  const sw = Math.sin(t * 1.7) * 0.012, dy = -320 * eo(out);
  k.at(540, 132 + dy, sw, 1, 1, () => {
    k.sheet(() => {
      k.s([{ x: -400, y: 10 }, { x: 420, y: 10 }, { x: 420, y: 156 }, { x: -400, y: 156 }, { x: -446, y: 116 }, { x: -446, y: 50 }], C.cream);
      k.p.inside(() => { for (let i = 0; i < 24; i++) k.s([{ x: -440 + i * 40, y: 138 }, { x: -420 + i * 40, y: 138 }, { x: -430 + i * 40, y: 160 }, { x: -450 + i * 40, y: 160 }], i % 2 ? C.red : C.teal); k.s(rr(318, 0, 120, 138, 0), C.mustard); });
      k.s(oval(-412, 83, 14), C.ink);
    }, { shadow: 12 });
    k.text('¡Se ha ido con otra!', -38, 76, `bold 75px ${GILL}`, C.red, 'center');
    k.text('CINTA', 369, 40, `bold 29px ${GILL}`, C.ink); k.text('3', 369, 92, `bold 78px ${GILL}`, C.ink);
  });
}

/** A round or slanted rubber-stamp sticker that slams in. */
export function stamp(k: Kit, text: string[], x: number, y: number, age: number, rot: number, bg: string, fg: string, size = 64): void {
  if (age < 0) return;
  const s = age < 0.1 ? 2.2 - 12 * age : 1 + Math.exp(-(age - 0.1) * 10) * 0.06 * Math.cos(age * 50), c = k.c;
  c.font = `bold ${size}px ${GILL}`;
  const w = Math.max(...text.map(l => c.measureText(l).width)) + 62, h = text.length * size * 1.02 + 38;
  k.seed(9700);
  k.at(x, y, rot, s, s, () => {
    k.sheet(() => { k.s(rr(-w / 2 - 9, -h / 2 - 9, w + 18, h + 18, 22), C.cream); k.s(rr(-w / 2, -h / 2, w, h, 15), bg); }, { shadow: 12 });
    text.forEach((l, i) => k.text(l, 0, (i - (text.length - 1) / 2) * size * 1.02 + 2, `bold ${size}px ${GILL}`, fg));
  });
}
/** Flashbacks are seen through an aeroplane window. `draw` works with the origin at the window's centre. */
export function porthole(k: Kit, x: number, y: number, w: number, h: number, age: number, draw: () => void): void {
  if (age < 0) return;
  const s = pop(age / 0.45), win = rr(-w / 2, -h / 2, w, h, w * 0.36, 9), c = k.c;
  k.seed(9800);
  k.at(x, y, 0.03, s, s, () => {
    k.sheet(() => { k.s(rr(-w / 2 - 46, -h / 2 - 46, w + 92, h + 92, w * 0.42, 9), '#efe2c6'); k.s(rr(-w / 2 - 20, -h / 2 - 20, w + 40, h + 40, w * 0.39, 9), '#b8a988'); }, { shadow: 18, rim: '#ffffff', rimW: 6, shade: 12 });
    c.save(); c.beginPath(); win.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.closePath(); c.clip();
    draw();
    c.restore();
    c.save(); c.strokeStyle = 'rgba(30,20,40,0.45)'; c.lineWidth = 12; c.beginPath(); win.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.closePath(); c.stroke(); c.restore();
  });
}
export { GILL };
