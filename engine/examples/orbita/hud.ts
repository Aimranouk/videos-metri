import { clamp, overshoot } from '../../src';

export interface Line { who: string; mode?: string; text: string; at: number; dur: number }
interface Word { w: string; at: number; end: number }
interface Chunk { words: Word[]; at: number; end: number; who: string; shout: boolean }

export const INK = '#1a1446';
export const CREAM = '#fbf1dc';
export const PINK = '#ff4fa0';
export const YELLOW = '#ffe14a';

const SUB_FONT = (px: number) => `900 ${px}px "Inter Display", "Inter", sans-serif`;
const TAG_FONT = (px: number) => `italic 800 ${px}px "Bitter", serif`;

const NAMES: Record<string, [string, string]> = {
  luna: ['LUNA', '#cfcbe0'],
  marte: ['MARTE', '#f0603f'],
  venus: ['VENUS', '#f6c95a'],
  tierra: ['TIERRA', '#4d93e6'],
  saturno: ['SATURNO', '#e8be78'],
  narrador: ['LA VOZ DEL COSMOS', '#ff4fa0'],
};

/** Splits every line into short chunks of words with their own timing (karaoke style). */
export function chunks(lines: Line[]): Chunk[] {
  const out: Chunk[] = [];
  for (const l of lines) {
    const ws = l.text.split(/\s+/).filter(Boolean);
    const weights = ws.map(w => w.replace(/[¡!¿?.,…]/g, '').length + 2.5);
    const total = weights.reduce((a, b) => a + b, 0);
    let t = l.at;
    const words: Word[] = ws.map((w, i) => { const d = (weights[i] / total) * l.dur; const o = { w, at: t, end: t + d }; t += d; return o; });
    let cur: Word[] = [], chars = 0;
    const flush = () => { if (cur.length) out.push({ words: cur, at: cur[0].at, end: cur[cur.length - 1].end, who: l.who, shout: l.mode === 'shout' }); cur = []; chars = 0; };
    for (const w of words) {
      if (cur.length && (chars + w.w.length > 17 || cur.length >= 4)) flush();
      cur.push(w); chars += w.w.length + 1;
      if (/[.!?…]$/.test(w.w) && chars > 7) flush();
    }
    flush();
  }
  // each chunk stays until the next starts (or a short tail)
  for (let i = 0; i < out.length; i++) out[i].end = Math.min(out[i].end + 0.35, i + 1 < out.length ? out[i + 1].at : Infinity);
  return out;
}

export function drawSubtitles(ctx: CanvasRenderingContext2D, cs: Chunk[], t: number, W: number, y: number): void {
  const c = cs.find(k => t >= k.at && t < k.end);
  if (!c) return;
  const pop = overshoot(clamp((t - c.at) / 0.22), 2.2);
  let px = c.shout ? 104 : 92;
  ctx.save();
  ctx.font = SUB_FONT(px);
  const space = px * 0.28;
  const texts = c.words.map(w => w.w.toUpperCase());
  let widths = texts.map(s => ctx.measureText(s).width);
  let total = widths.reduce((a, b) => a + b, 0) + space * (texts.length - 1);
  const maxW = W - 110;
  if (total > maxW) { px *= maxW / total; ctx.font = SUB_FONT(px); widths = texts.map(s => ctx.measureText(s).width); total = widths.reduce((a, b) => a + b, 0) + space * (texts.length - 1) * (px / (c.shout ? 104 : 92)); }
  const sp = space * (px / (c.shout ? 104 : 92));
  ctx.translate(W / 2, y);
  const shake = c.shout ? Math.sin(t * 60) * 3 : 0;
  ctx.rotate(c.shout ? -0.035 : -0.012);
  ctx.scale(0.6 + 0.4 * pop, 0.6 + 0.4 * pop);
  // speaker tag
  const [name, col] = NAMES[c.who] ?? [c.who.toUpperCase(), PINK];
  ctx.font = TAG_FONT(38);
  const tw = ctx.measureText(name).width;
  const ty = -px * 0.95;
  ctx.fillStyle = CREAM;
  ctx.strokeStyle = INK; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.roundRect(-total / 2 - 6, ty - 40, tw + 62, 54, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(-total / 2 + 20, ty - 13, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.fillText(name, -total / 2 + 42, ty - 12);
  // words
  ctx.font = SUB_FONT(px);
  ctx.textBaseline = 'alphabetic';
  let x = -total / 2;
  c.words.forEach((w, i) => {
    const active = t >= w.at && t < w.end + 0.05;
    const said = t >= w.at;
    const lift = active ? -6 : 0;
    // riso misregistration: a pink copy offset
    ctx.fillStyle = PINK; ctx.globalAlpha = 0.9;
    ctx.fillText(texts[i], x + 6, px * 0.36 + 6 + lift + shake);
    ctx.globalAlpha = 1;
    ctx.lineJoin = 'round'; ctx.lineWidth = px * 0.17; ctx.strokeStyle = INK;
    ctx.strokeText(texts[i], x, px * 0.36 + lift + shake);
    ctx.fillStyle = active ? YELLOW : said ? CREAM : 'rgba(251,241,220,0.78)';
    ctx.fillText(texts[i], x, px * 0.36 + lift + shake);
    x += widths[i] + sp;
  });
  ctx.restore();
}

export function drawProgress(ctx: CanvasRenderingContext2D, u: number, W: number): void {
  ctx.fillStyle = 'rgba(26,20,70,0.85)';
  ctx.fillRect(22, 22, W - 44, 16);
  ctx.fillStyle = PINK;
  ctx.fillRect(22, 22, (W - 44) * clamp(u), 16);
  ctx.fillStyle = YELLOW;
  ctx.beginPath(); ctx.arc(22 + (W - 44) * clamp(u), 30, 13, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
}

/** Title ribbon: a cream paper strip with a pink riso stripe, slightly crooked. */
export function drawRibbon(ctx: CanvasRenderingContext2D, t: number, W: number, text: string, sub: string): void {
  const k = overshoot(clamp(t / 0.45), 1.8);
  ctx.save();
  ctx.translate(W / 2, 128);
  ctx.rotate(-0.025);
  ctx.scale(k, k);
  ctx.font = `italic 900 66px "Bitter", serif`;
  const w = Math.max(ctx.measureText(text).width + 90, 560);
  // tails
  ctx.fillStyle = '#c23a7c';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * (w / 2 - 20), -20); ctx.lineTo(s * (w / 2 + 50), -20); ctx.lineTo(s * (w / 2 + 28), 22); ctx.lineTo(s * (w / 2 + 50), 64); ctx.lineTo(s * (w / 2 - 20), 64);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = PINK; ctx.fillRect(-w / 2 + 7, -46 + 7, w, 98);
  ctx.fillStyle = CREAM; ctx.fillRect(-w / 2, -46, w, 98);
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.strokeRect(-w / 2, -46, w, 98);
  ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 4);
  ctx.font = `800 24px "Inter Display", sans-serif`;
  ctx.fillStyle = CREAM;
  ctx.fillText(sub, 0, 80);
  ctx.restore();
}

/** Encyclopedia label: a cream tag with a leader line to a point (screen space). */
export function drawLabel(ctx: CanvasRenderingContext2D, from: { x: number; y: number }, to: { x: number; y: number }, title: string, note: string, a: number): void {
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = clamp(a);
  ctx.strokeStyle = CREAM; ctx.lineWidth = 3; ctx.setLineDash([8, 7]);
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = CREAM; ctx.beginPath(); ctx.arc(from.x, from.y, 7, 0, Math.PI * 2); ctx.fill();
  ctx.font = `italic 900 34px "Bitter", serif`;
  const w1 = ctx.measureText(title).width;
  ctx.font = `italic 500 25px "Bitter", serif`;
  const w2 = ctx.measureText(note).width;
  const w = Math.max(w1, w2) + 30, s = 0.7 + 0.3 * overshoot(clamp(a), 2);
  ctx.translate(to.x, to.y); ctx.scale(s, s); ctx.rotate(-0.03);
  ctx.fillStyle = PINK; ctx.fillRect(-w / 2 + 5, -34 + 5, w, 74);
  ctx.fillStyle = CREAM; ctx.fillRect(-w / 2, -34, w, 74);
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(-w / 2, -34, w, 74);
  ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `italic 900 34px "Bitter", serif`; ctx.fillText(title, 0, -12);
  ctx.font = `italic 500 25px "Bitter", serif`; ctx.fillText(note, 0, 22);
  ctx.restore();
}
