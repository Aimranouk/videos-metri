import { type Paper, clamp, overshoot, screenSpace } from '../../src';

export interface Line { who: string; text: string; at: number; dur: number; mode?: string }

interface Word { text: string; at: number; end: number }
interface Chunk { words: Word[]; at: number; end: number; who: string; mode: string }

const NAMES: Record<string, [string, string]> = {
  pincho: ['PINCHO', '#3f9a58'],
  rita: ['RITA', '#ff4f9a'],
  aloe: ['DOÑA ALOE', '#2458b3'],
  vera: ['LA NUEVA', '#7fb79a'],
};

/** Splits every line into short chunks with per-word times (weighted by letters). */
export function chunks(lines: readonly Line[]): Chunk[] {
  const out: Chunk[] = [];
  lines.forEach((l, li) => {
    const raw = l.text.split(/\s+/).filter(Boolean);
    const weight = raw.map(w => w.replace(/[^\p{L}\p{N}]/gu, '').length + 1.6);
    const total = weight.reduce((a, b) => a + b, 0);
    let t = l.at;
    const words = raw.map((w, i) => { const d = (weight[i] / total) * l.dur * 0.96; const o = { text: w.toUpperCase(), at: t, end: t + d }; t += d; return o; });
    let cur: Word[] = [];
    const flush = () => { if (cur.length) out.push({ words: cur, at: cur[0].at, end: cur[cur.length - 1].end, who: l.who, mode: l.mode ?? 'normal' }); cur = []; };
    for (const w of words) {
      const len = cur.reduce((a, x) => a + x.text.length + 1, 0);
      if (cur.length && (cur.length >= 3 || len + w.text.length > 15)) flush();
      cur.push(w);
    }
    flush();
    const next = lines[li + 1];
    const last = out[out.length - 1];
    last.end = Math.min(next ? next.at : l.at + l.dur + 2, l.at + l.dur + 0.7);
  });
  for (let i = 0; i < out.length - 1; i++) out[i].end = Math.max(out[i].end, Math.min(out[i + 1].at, out[i].end + 0.7));
  return out;
}

/** Big subtitles: the active word lights up yellow and pops. */
export function drawSubtitles(ctx: CanvasRenderingContext2D, cs: readonly Chunk[], t: number, W: number, y: number): void {
  const ch = cs.find(c => t >= c.at && t < c.end);
  if (!ch) return;
  screenSpace(ctx);
  const shout = ch.mode === 'shout', whisper = ch.mode === 'whisper';
  let size = shout ? 104 : 94;
  const font = (s: number) => `${s}px "Archivo Black"`;
  ctx.font = font(size);
  const space = size * 0.42;
  let width = ch.words.reduce((a, w) => a + ctx.measureText(w.text).width, 0) + space * (ch.words.length - 1);
  if (width > W - 90) { size *= (W - 90) / width; ctx.font = font(size); width = W - 90; }
  const pop = overshoot((t - ch.at) / 0.18);
  const shake = shout ? Math.sin(t * 70) * 5 : 0;
  ctx.save();
  ctx.translate(W / 2 + shake, y);
  ctx.scale(0.7 + 0.3 * pop, 0.7 + 0.3 * pop);
  ctx.rotate(shout ? -0.03 : 0);
  // speaker tag
  const name = NAMES[ch.who];
  if (name) {
    ctx.font = '44px "Archivo Black"';
    const nw = ctx.measureText(name[0]).width + 44;
    ctx.fillStyle = name[1];
    ctx.beginPath(); ctx.roundRect(-nw / 2, -size * 0.95 - 62, nw, 60, 30); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(name[0], 0, -size * 0.95 - 30);
  }
  ctx.font = font(size);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  let x = -width / 2;
  for (const w of ch.words) {
    const ww = ctx.measureText(w.text).width;
    const active = t >= w.at && t < w.end + 0.05, spoken = t >= w.at;
    const s = active ? 1 + 0.08 * (1 - clamp((t - w.at) / 0.2)) : 1;
    ctx.save();
    ctx.translate(x + ww / 2, 0);
    ctx.scale(s, s);
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.2; ctx.strokeStyle = '#120d18';
    ctx.strokeText(w.text, -ww / 2, 6);
    ctx.fillStyle = active ? '#ffd23f' : spoken ? '#ffffff' : 'rgba(255,255,255,0.92)';
    if (shout && active) ctx.fillStyle = '#ff5a3c';
    if (whisper && !active) ctx.fillStyle = '#d8e6ff';
    ctx.fillText(w.text, -ww / 2, 6);
    ctx.restore();
    x += ww + space;
  }
  ctx.restore();
}

/** Progress bar along the top edge. */
export function drawProgress(ctx: CanvasRenderingContext2D, u: number, W: number): void {
  screenSpace(ctx);
  ctx.fillStyle = 'rgba(10,8,20,0.55)';
  ctx.fillRect(0, 0, W, 16);
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(0, 0, W * clamp(u), 16);
}

/** The title on a torn red paper ribbon with notched ends. */
export function drawRibbon(p: Paper, ctx: CanvasRenderingContext2D, title: string, t: number, W: number): void {
  screenSpace(ctx);
  const y = 40 - 160 * (1 - overshoot(t / 0.4));
  ctx.font = '74px Anton';
  const tw = ctx.measureText(title).width, half = tw / 2 + 60;
  const cx = W / 2, top = y + 40, bot = y + 150;
  const band = [{ x: cx - half, y: top }, { x: cx + half, y: top }, { x: cx + half + 4, y: bot }, { x: cx - half - 4, y: bot }];
  const tailL = [{ x: cx - half + 10, y: top + 22 }, { x: cx - half - 80, y: top + 22 }, { x: cx - half - 50, y: (top + bot) / 2 + 11 }, { x: cx - half - 80, y: bot + 22 }, { x: cx - half + 10, y: bot + 22 }];
  const tailR = tailL.map(q => ({ x: 2 * cx - q.x, y: q.y }));
  p.piece(tailL, '#9e1f2a', { seed: 901, tear: 1.5, shadow: 10 });
  p.piece(tailR, '#9e1f2a', { seed: 902, tear: 1.5, shadow: 10 });
  p.piece(band, '#d8323c', { seed: 903, tear: 1.6, shadow: 14, rim: { color: 'rgba(255,220,200,0.6)', width: 4 } });
  ctx.fillStyle = '#fff4dc';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(title, cx, (top + bot) / 2 + 3);
}

/** A comic bubble with a word, popping in at `at` and out after `hold`. */
export function drawBubble(ctx: CanvasRenderingContext2D, text: string, at: { x: number; y: number }, t: number, start: number, hold: number, color: string, tail: 1 | -1, zoom: number): void {
  const u = t - start;
  if (u < 0 || u > hold + 0.2) return;
  const k = u < hold ? overshoot(u / 0.25) : 1 - clamp((u - hold) / 0.2);
  if (k <= 0.01) return;
  const s = k / Math.pow(zoom, 0.45);
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.scale(s, s);
  ctx.rotate(-0.06 * tail + Math.sin(u * 9) * 0.02);
  ctx.font = '64px "Archivo Black"';
  const w = ctx.measureText(text).width + 70, h = 110;
  ctx.fillStyle = 'rgba(20,10,20,0.35)';
  ctx.beginPath(); ctx.ellipse(8, 10, w / 2 + 10, h / 2 + 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, w / 2 + 10, h / 2 + 10, 0, 0, Math.PI * 2);
  ctx.moveTo(-tail * w * 0.15, h * 0.4); ctx.lineTo(-tail * w * 0.42, h * 1.05); ctx.lineTo(-tail * w * 0.02, h * 0.5);
  ctx.fill();
  ctx.strokeStyle = '#120d18'; ctx.lineWidth = 7; ctx.stroke();
  ctx.fillStyle = '#120d18'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 4);
  ctx.restore();
}
