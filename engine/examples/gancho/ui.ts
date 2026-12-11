import { clamp, overshoot, screenSpace } from '../../src';

/** Screen-space graphics of the short: arcade progress bar, pixel title strip, karaoke subtitles. */

export interface Line { who: string; text: string; at: number; dur: number; mode?: string }
interface Word { text: string; at: number; end: number; chunk: number }
interface Chunk { words: Word[]; at: number; end: number; who: string; shout: boolean }

const W = 1080;
const PIXEL = 'Unifont, monospace';
const SUB = 'italic 900 {S}px Montserrat, sans-serif';

export const WHO: Record<string, { name: string; color: string; ink: string }> = {
  pulpi: { name: 'PULPI', color: '#ff5f8f', ink: '#fff' },
  teo: { name: 'TEO', color: '#e09a52', ink: '#1a0c02' },
  margarita: { name: 'MARGARITA', color: '#f4c04a', ink: '#2a1600' },
  gancho: { name: 'EL GANCHO', color: '#b9c6da', ink: '#10131f' },
  narrador: { name: 'NARRADOR', color: '#7b5cff', ink: '#fff' },
};

/** Split each line into short chunks (≤ 3 words or ~17 letters); each word gets its slice of the line by length. */
export function buildChunks(lines: Line[]): Chunk[] {
  const chunks: Chunk[] = [];
  for (const l of lines) {
    const words = l.text.replace(/\.\.\./g, '…').split(/\s+/).filter(Boolean);
    const weight = words.map(w => w.replace(/[¡!¿?.,…]/g, '').length + 2);
    const total = weight.reduce((a, b) => a + b, 0);
    let t = l.at, cur: Word[] = [], chars = 0;
    const flush = () => {
      if (!cur.length) return;
      chunks.push({ words: cur, at: cur[0].at, end: cur[cur.length - 1].end, who: l.who, shout: l.mode === 'shout' });
      cur = []; chars = 0;
    };
    words.forEach((w, i) => {
      const d = (l.dur * weight[i]) / total;
      if (cur.length >= 3 || (chars + w.length > 17 && cur.length > 0)) flush();
      cur.push({ text: w, at: t, end: t + d, chunk: chunks.length });
      chars += w.length + 1;
      t += d;
      if (/[.?!…,]$/.test(w) && chars > 8) flush();
    });
    flush();
  }
  // hold each chunk until the next one starts (no blank flicker between words of a line)
  for (let i = 0; i < chunks.length - 1; i++) {
    const gap = chunks[i + 1].at - chunks[i].end;
    if (gap < 0.6) chunks[i].end = chunks[i + 1].at;
    else chunks[i].end += 0.25;
  }
  chunks[chunks.length - 1].end += 1.2;
  return chunks;
}

/** Karaoke subtitles: big italic black capitals, the word being said in neon yellow, and who says it. */
export function drawSubtitles(ctx: CanvasRenderingContext2D, chunks: Chunk[], t: number, y = 1590): void {
  const c = chunks.find(k => t >= k.at && t < k.end);
  if (!c) return;
  ctx.save();
  screenSpace(ctx);
  const pop = overshoot(clamp((t - c.at) / 0.16), 2.2);
  let size = c.shout ? 96 : 86;
  ctx.font = SUB.replace('{S}', String(size));
  const words = c.words.map(w => w.text.toUpperCase());
  const space = size * 0.28;
  let widths = words.map(w => ctx.measureText(w).width);
  let total = widths.reduce((a, b) => a + b, 0) + space * (words.length - 1);
  if (total > 980) {
    size *= 980 / total;
    ctx.font = SUB.replace('{S}', String(size));
    widths = words.map(w => ctx.measureText(w).width);
    total = widths.reduce((a, b) => a + b, 0) + space * (words.length - 1);
  }
  const who = WHO[c.who] ?? WHO.narrador;
  const band = ctx.createLinearGradient(0, y - size - 110, 0, y + 70);
  band.addColorStop(0, 'rgba(12,4,26,0)'); band.addColorStop(0.3, 'rgba(12,4,26,0.62)'); band.addColorStop(0.8, 'rgba(12,4,26,0.62)'); band.addColorStop(1, 'rgba(12,4,26,0)');
  ctx.fillStyle = band; ctx.fillRect(0, y - size - 110, W, size + 180);
  // speaker tag: a pixel sticker
  ctx.font = `700 44px ${PIXEL}`;
  const tw = ctx.measureText(who.name).width + 36;
  ctx.translate(W / 2, y - size - 34);
  ctx.rotate(-0.04);
  ctx.fillStyle = 'rgba(10,4,24,0.55)';
  ctx.fillRect(-tw / 2 + 5, -30 + 6, tw, 56);
  ctx.fillStyle = who.color;
  ctx.fillRect(-tw / 2, -30, tw, 56);
  ctx.fillStyle = who.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(who.name, 0, 1);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  screenSpace(ctx);
  // the words
  ctx.translate(W / 2, y);
  ctx.scale(0.86 + 0.14 * pop, 0.86 + 0.14 * pop);
  ctx.font = SUB.replace('{S}', String(size));
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  let x = -total / 2;
  c.words.forEach((w, i) => {
    const active = t >= w.at && t < w.end + 0.02, said = t >= w.end;
    const s = active ? 1 + 0.1 * Math.sin(clamp((t - w.at) / 0.18) * Math.PI) : 1;
    ctx.save();
    ctx.translate(x + widths[i] / 2, -size * 0.32);
    ctx.scale(s, s);
    ctx.translate(-widths[i] / 2, size * 0.32);
    ctx.strokeStyle = '#140626';
    ctx.lineWidth = size * 0.2;
    ctx.strokeText(words[i], 0, 0);
    ctx.fillStyle = active ? '#ffe14a' : said ? '#ffffff' : '#ffffff';
    if (active) { ctx.shadowColor = 'rgba(255,225,74,0.8)'; ctx.shadowBlur = 24; }
    ctx.fillText(words[i], 0, 0);
    ctx.restore();
    x += widths[i] + space;
  });
  ctx.restore();
}

/** Top strip: a progress bar of chasing arcade lights. */
export function drawProgress(ctx: CanvasRenderingContext2D, u: number, t: number): void {
  ctx.save();
  screenSpace(ctx);
  ctx.fillStyle = 'rgba(8,3,20,0.85)';
  ctx.fillRect(0, 0, W, 22);
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, '#ff3d9a'); g.addColorStop(0.5, '#ffb13d'); g.addColorStop(1, '#3ef0ff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W * clamp(u), 22);
  // little bulbs riding the bar
  for (let x = 12; x < W * clamp(u); x += 24) {
    const on = Math.floor(t * 12 + x / 24) % 3 === 0;
    ctx.fillStyle = on ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(x, 11, on ? 4 : 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/** The title: a pixel-font LED strip that types itself in like an arcade attract screen. */
export function drawTitle(ctx: CanvasRenderingContext2D, title: string, t: number): void {
  ctx.save();
  screenSpace(ctx);
  const drop = overshoot(clamp(t / 0.35), 1.6);
  const y = 50 + (1 - drop) * -140;
  const h = 104, w = 1000, x = (W - w) / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(x + 6, y + 8, w, h);
  ctx.fillStyle = '#12081f';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#ff3d9a';
  ctx.lineWidth = 5;
  ctx.shadowColor = '#ff3d9a'; ctx.shadowBlur = 18;
  ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
  ctx.shadowBlur = 0;
  // LED dot grid
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let gx = x + 16; gx < x + w - 10; gx += 8) for (let gy = y + 16; gy < y + h - 10; gy += 8) ctx.fillRect(gx, gy, 3, 3);
  const n = Math.floor(clamp((t - 0.05) / 0.7) * title.length);
  ctx.font = `700 60px ${PIXEL}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe14a';
  ctx.shadowColor = 'rgba(255,200,60,0.9)'; ctx.shadowBlur = 14;
  const shown = title.slice(0, Math.max(0, n));
  const full = ctx.measureText(title).width;
  ctx.textAlign = 'left';
  ctx.fillText(shown, W / 2 - full / 2, y + h / 2 + 2);
  if (n < title.length && Math.floor(t * 8) % 2 === 0) {
    const cw = ctx.measureText(shown).width;
    ctx.fillRect(W / 2 - full / 2 + cw + 2, y + h / 2 - 24, 26, 48);
  }
  ctx.restore();
}
