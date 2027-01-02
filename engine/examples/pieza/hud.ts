import { overshoot, screenSpace } from '../../src';

export interface Line { who: string; text: string; mode?: string; at: number; dur: number }

export const WHO: Record<string, { name: string; color: string }> = {
  celeste: { name: 'CELESTE', color: '#42d6f5' },
  rulo: { name: 'RULO', color: '#ff9d3d' },
  esquina: { name: 'DOÑA ESQUINA', color: '#c58cff' },
  pieza: { name: 'LA PIEZA', color: '#ff5c8a' },
  narrador: { name: '', color: '#ffe45c' },
};

interface Word { text: string; at: number; end: number }
interface Chunk { words: Word[]; at: number; end: number; line: number }

/** Splits every line into chunks of a few words, each word timed by its length (a pause after commas). */
export function chunks(lines: Line[]): Chunk[] {
  const out: Chunk[] = [];
  lines.forEach((l, li) => {
    const raw = l.text.replace(/«|»/g, '"').split(/\s+/).filter(Boolean);
    const weight = raw.map(w => w.replace(/[¡!¿?.,…:"]/g, '').length + 2 + (/[,.…:!?]$/.test(w) ? 3 : 0));
    const total = weight.reduce((a, b) => a + b, 0);
    let t = l.at;
    const words = raw.map((w, i) => { const d = (weight[i] / total) * l.dur; const word = { text: w, at: t, end: t + d }; t += d; return word; });
    let cur: Word[] = [];
    const flush = () => { if (cur.length) out.push({ words: cur, at: cur[0].at, end: cur[cur.length - 1].end, line: li }); cur = []; };
    for (const w of words) {
      const len = cur.reduce((a, x) => a + x.text.length + 1, 0) + w.text.length;
      if (cur.length >= 3 || len > 17) flush();
      cur.push(w);
      if (/[.…!?]$/.test(w.text) && cur.length >= 2) flush();
    }
    flush();
  });
  // hold each chunk until the next one starts (no flicker in gaps)
  for (let i = 0; i < out.length; i++) out[i].end = i + 1 < out.length ? Math.min(out[i + 1].at, out[i].end + 0.6) : out[i].end + 0.8;
  return out;
}

function puzzleChip(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, knob: number): Path2D {
  const p = new Path2D(), r = 14, k = h * 0.2;
  p.moveTo(x + r, y);
  p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r);
  p.lineTo(x + w, y + h / 2 - k); p.arc(x + w + k * 0.6 * knob, y + h / 2, k, -Math.PI / 2 - 0.6, Math.PI / 2 + 0.6, knob < 0);
  p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r);
  p.lineTo(x, y + h / 2 + k); p.arc(x - k * 0.6 * knob, y + h / 2, k, Math.PI / 2 - 0.6, -Math.PI / 2 + 0.6, knob > 0);
  p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y);
  void ctx;
  return p;
}

const SUB_FONT = '900 84px "Archivo Black"';

/** Big karaoke subtitles: the chunk being said, the current word on a puzzle-piece chip. */
export function subtitles(ctx: CanvasRenderingContext2D, all: Chunk[], lines: Line[], t: number, y: number): void {
  const c = all.find(ch => t >= ch.at - 0.02 && t < ch.end);
  if (!c) return;
  const line = lines[c.line], who = WHO[line.who] ?? WHO.narrador;
  ctx.save();
  screenSpace(ctx);
  ctx.font = SUB_FONT; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const space = 22, maxW = 980;
  // lay out in rows
  const rows: { w: Word; width: number }[][] = [[]];
  let rowW = 0;
  for (const w of c.words) {
    const width = ctx.measureText(w.text.toUpperCase()).width;
    if (rowW + width > maxW && rows[rows.length - 1].length) { rows.push([]); rowW = 0; }
    rows[rows.length - 1].push({ w, width }); rowW += width + space;
  }
  const pop = overshoot(Math.min(1, (t - c.at) / 0.18));
  const rowH = 104;
  rows.forEach((row, ri) => {
    const total = row.reduce((a, r) => a + r.width, 0) + space * (row.length - 1);
    let x = 540 - total / 2;
    const ry = y + ri * rowH - ((rows.length - 1) * rowH) / 2;
    for (const { w, width } of row) {
      const active = t >= w.at && t < w.end + 0.05;
      const cx = x + width / 2;
      ctx.save();
      ctx.translate(cx, ry);
      const s = (0.82 + 0.18 * pop) * (active ? 1.08 : 1);
      ctx.scale(s, s);
      if (active) {
        const chip = puzzleChip(ctx, -width / 2 - 18, -52, width + 36, 100, 1);
        ctx.fillStyle = 'rgba(20,8,26,0.55)'; ctx.translate(0, 8); ctx.fill(chip); ctx.translate(0, -8);
        ctx.fillStyle = who.color; ctx.fill(chip);
        ctx.strokeStyle = '#1a0c22'; ctx.lineWidth = 6; ctx.stroke(chip);
      }
      const txt = w.text.toUpperCase();
      ctx.textAlign = 'center';
      if (!active) { ctx.strokeStyle = '#1a0c22'; ctx.lineWidth = 18; ctx.strokeText(txt, 0, 4); }
      ctx.fillStyle = active ? '#1a0c22' : '#fffaf0';
      ctx.fillText(txt, 0, 4);
      ctx.restore();
      x += width + space;
    }
  });
  // speaker tag
  if (who.name) {
    ctx.font = '900 38px "Archivo Black"';
    const tw = ctx.measureText(who.name).width, top = y - ((rows.length - 1) * rowH) / 2 - 118;
    const chip = puzzleChip(ctx, 540 - tw / 2 - 22, top, tw + 44, 56, -1);
    ctx.fillStyle = '#1a0c22'; ctx.fill(chip);
    ctx.strokeStyle = who.color; ctx.lineWidth = 5; ctx.stroke(chip);
    ctx.fillStyle = who.color; ctx.textAlign = 'center'; ctx.fillText(who.name, 540, top + 30);
  }
  ctx.restore();
}

/** The title on a strip of puzzle box cardboard, with the last word in red. */
export function title(ctx: CanvasRenderingContext2D, t: number, lines: [string, string, string]): void {
  ctx.save();
  screenSpace(ctx);
  const drop = overshoot(Math.min(1, t / 0.45));
  ctx.translate(540, 228 - (1 - drop) * 300);
  ctx.rotate(-0.025 + Math.sin(t * 1.3) * 0.004);
  const w = 1000, h = 196;
  const p = puzzleChip(ctx, -w / 2, -h / 2, w, h, 1);
  ctx.fillStyle = 'rgba(15,5,20,0.45)'; ctx.translate(0, 12); ctx.fill(p); ctx.translate(0, -12);
  ctx.fillStyle = '#fff3dc'; ctx.fill(p);
  ctx.strokeStyle = '#1a0c22'; ctx.lineWidth = 7; ctx.stroke(p);
  ctx.strokeStyle = 'rgba(224,64,122,0.5)'; ctx.setLineDash([14, 10]); ctx.lineWidth = 4;
  ctx.strokeRect(-w / 2 + 22, -h / 2 + 18, w - 44, h - 36); ctx.setLineDash([]);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 56px "Archivo Black"'; ctx.fillStyle = '#1a0c22';
  ctx.fillText(lines[0], 0, -40, w - 80);
  ctx.font = '900 56px "Archivo Black"';
  const a = ctx.measureText(lines[1] + ' ').width, b = ctx.measureText(lines[2]).width, x0 = -(a + b) / 2;
  ctx.textAlign = 'left';
  ctx.fillText(lines[1] + ' ', x0, 38);
  const wob = 1 + Math.max(0, Math.sin(t * 6)) * 0.06;
  ctx.save(); ctx.translate(x0 + a + b / 2, 38); ctx.scale(wob, wob); ctx.rotate(-0.04);
  ctx.textAlign = 'center'; ctx.fillStyle = '#e8203e'; ctx.fillText(lines[2], 0, 0); ctx.restore();
  ctx.restore();
}

/** A row of little puzzle pieces that fill in as the video plays. */
export function progress(ctx: CanvasRenderingContext2D, u: number): void {
  ctx.save();
  screenSpace(ctx);
  const n = 20, x0 = 50, step = 49, y = 44, colors = ['#42d6f5', '#ff9d3d', '#c58cff', '#ff5c8a', '#ffe45c'];
  for (let i = 0; i < n; i++) {
    const f = Math.max(0, Math.min(1, u * n - i));
    const x = x0 + i * step;
    const p = puzzleChip(ctx, x, y - 13, 34, 26, i % 2 ? 1 : -1);
    ctx.fillStyle = 'rgba(20,8,26,0.55)'; ctx.fill(p);
    if (f > 0) {
      ctx.save(); ctx.globalAlpha = f; ctx.translate(x + 17, y); ctx.scale(0.6 + 0.4 * f, 0.6 + 0.4 * f); ctx.translate(-x - 17, -y);
      ctx.fillStyle = colors[i % colors.length]; ctx.fill(p); ctx.restore();
    }
    ctx.strokeStyle = '#1a0c22'; ctx.lineWidth = 3; ctx.stroke(p);
  }
  ctx.restore();
}

export { puzzleChip };
