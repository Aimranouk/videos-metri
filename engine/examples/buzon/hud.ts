import { clamp, overshoot } from '../../src';
import { postmarkLines } from './cast';
import { C } from './props';

export interface Line { who: string; text: string; mode?: string; at: number; dur: number }

export const NAMES: Record<string, string> = {
  postal: 'POSTAL', certificada: 'DOÑA CERTIFICADA', multa: 'LA MULTA', buzon: 'EL BUZÓN', papelera: 'LA PAPELERA', narrador: '',
};
const TAG: Record<string, string> = { postal: '#2aa7c9', certificada: C.green, multa: C.kraftDark, buzon: '#e0a400', papelera: '#e2487a', narrador: C.ink };

interface Word { text: string; from: number; to: number }

function words(l: Line): Word[] {
  const ws = l.text.split(/\s+/).filter(Boolean), weight = ws.map(w => w.replace(/[^\p{L}\p{N}]/gu, '').length + 1.5);
  const total = weight.reduce((a, b) => a + b, 0);
  let t = l.at;
  return ws.map((w, i) => { const d = (weight[i] / total) * l.dur; const r = { text: w, from: t, to: t + d }; t += d; return r; });
}

/** Big captions with the spoken word highlighted, a speaker tag and a pop-in. */
export function drawCaptions(ctx: CanvasRenderingContext2D, lines: Line[], t: number, y0: number): void {
  let idx = -1;
  for (let i = 0; i < lines.length; i++) if (t >= lines[i].at - 0.04) idx = i;
  if (idx < 0) return;
  const l = lines[idx], next = lines[idx + 1];
  const end = next ? next.at - 0.04 : l.at + l.dur + 1.4;
  if (t > end) return;
  const ws = words(l), shout = l.mode === 'shout';
  const size = shout ? 92 : 80, font = `${size}px "Archivo Black"`, maxW = 940, gapW = size * 0.28;
  ctx.save();
  ctx.font = font;
  const rows: { w: Word; width: number }[][] = [[]];
  let rowW = 0;
  for (const w of ws) {
    const width = ctx.measureText(w.text.toUpperCase()).width;
    if (rowW + width > maxW && rows[rows.length - 1].length) { rows.push([]); rowW = 0; }
    rows[rows.length - 1].push({ w, width }); rowW += width + gapW;
  }
  const pop = overshoot(clamp((t - l.at + 0.04) / 0.22));
  const lh = size * 1.12, top = y0 - (rows.length - 1) * lh / 2;
  ctx.translate(540, top); ctx.scale(0.85 + 0.15 * pop, 0.85 + 0.15 * pop); ctx.translate(-540, -top);
  // speaker tag
  const name = NAMES[l.who] ?? '';
  if (name) {
    ctx.font = '38px "Archivo Black"';
    const tw = ctx.measureText(name).width + 44, tx = 540 - tw / 2, ty = top - size * 0.95 - 34;
    ctx.save(); ctx.translate(540, ty + 26); ctx.rotate(-0.03); ctx.translate(-540, -(ty + 26));
    ctx.fillStyle = TAG[l.who] ?? C.ink; ctx.beginPath(); ctx.roundRect(tx, ty, tw, 52, 8); ctx.fill();
    ctx.strokeStyle = C.cream; ctx.lineWidth = 3; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.roundRect(tx + 6, ty + 6, tw - 12, 40, 5); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(name, 540, ty + 28);
    ctx.restore();
  }
  ctx.font = font; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.lineJoin = 'round';
  rows.forEach((row, r) => {
    const width = row.reduce((a, b) => a + b.width, 0) + gapW * (row.length - 1);
    let x = 540 - width / 2;
    const y = top + r * lh;
    for (const { w, width: ww } of row) {
      const active = t >= w.from && t < w.to + 0.02, said = t >= w.from;
      const txt = w.text.toUpperCase();
      if (active) {
        const k = overshoot(clamp((t - w.from) / 0.12));
        ctx.save(); ctx.translate(x + ww / 2, y); ctx.rotate(-0.04); ctx.scale(0.9 + 0.12 * k, 0.9 + 0.12 * k);
        ctx.fillStyle = C.yellow; ctx.beginPath(); ctx.roundRect(-ww / 2 - 14, -size * 0.58, ww + 28, size * 1.12, 10); ctx.fill();
        ctx.fillStyle = C.inkDark; ctx.textAlign = 'center'; ctx.fillText(txt, 0, size * 0.04);
        ctx.restore();
      } else {
        ctx.strokeStyle = C.inkDark; ctx.lineWidth = size * 0.2; ctx.strokeText(txt, x, y);
        ctx.fillStyle = said ? '#ffffff' : 'rgba(255,255,255,0.82)'; ctx.fillText(txt, x, y);
      }
      x += ww + gapW;
    }
  });
  ctx.restore();
}

/** Title ribbon: an airmail-striped band with the title, swinging in at the start. */
export function drawRibbon(ctx: CanvasRenderingContext2D, t: number, title: string): void {
  const k = overshoot(clamp((t - 0.05) / 0.45)), y = 150, h = 92;
  ctx.save();
  ctx.translate(540, y); ctx.rotate(-0.035 + Math.sin(t * 1.3) * 0.006); ctx.scale(k, k);
  ctx.font = '50px "Archivo Black"';
  const w = Math.min(1000, ctx.measureText(title).width + 90);
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#fff'; ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.shadowColor = 'transparent';
  ctx.save(); ctx.beginPath(); ctx.rect(-w / 2, -h / 2, w, h); ctx.clip();
  for (let i = -20; i < 40; i++) { ctx.fillStyle = i % 2 ? C.red : C.ink; ctx.beginPath(); const x = -w / 2 + i * 34; ctx.moveTo(x, -h / 2); ctx.lineTo(x + 17, -h / 2); ctx.lineTo(x + 17 - h, h / 2); ctx.lineTo(x - h, h / 2); ctx.fill(); }
  ctx.restore();
  ctx.fillStyle = C.cream; ctx.fillRect(-w / 2 + 12, -h / 2 + 12, w - 24, h - 24);
  ctx.fillStyle = C.red; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(title, 0, 3);
  ctx.restore();
}

/** Progress: a strip of stamps along the top; each one gets franked as the story passes it. */
export function drawProgress(ctx: CanvasRenderingContext2D, u: number): void {
  const n = 14, x0 = 52, w = (1080 - 104) / n, y = 44, h = 34;
  for (let i = 0; i < n; i++) {
    const x = x0 + i * w, f = clamp(u * n - i);
    ctx.fillStyle = f > 0 ? C.yellow : 'rgba(243,231,207,0.35)';
    ctx.fillRect(x + 3, y, w - 6, h);
    if (f > 0 && f < 1) { ctx.fillStyle = 'rgba(243,231,207,0.35)'; ctx.fillRect(x + 3 + (w - 6) * f, y, (w - 6) * (1 - f), h); }
    ctx.fillStyle = C.night;
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(x + 3 + (k + 0.5) * (w - 6) / 4, y, 3.5, 0, Math.PI * 2); ctx.arc(x + 3 + (k + 0.5) * (w - 6) / 4, y + h, 3.5, 0, Math.PI * 2); ctx.fill(); }
    if (f >= 1) { ctx.save(); ctx.beginPath(); ctx.rect(x + 3, y, w - 6, h); ctx.clip(); postmarkLines(ctx, x - 6, y + 9, w + 12, 3, 8, 2.5, 'rgba(29,59,143,0.7)', 2, i); ctx.restore(); }
  }
}

/** The whole frame is a postage stamp: a perforated cream border. */
export function drawStampFrame(ctx: CanvasRenderingContext2D): void {
  const b = 20, W = 1080, H = 1920, r = 9, step = 30;
  ctx.fillStyle = C.cream;
  ctx.fillRect(0, 0, W, b); ctx.fillRect(0, H - b, W, b); ctx.fillRect(0, 0, b, H); ctx.fillRect(W - b, 0, b, H);
  ctx.fillStyle = '#0b0e1c';
  for (let x = step / 2; x < W; x += step) { ctx.beginPath(); ctx.arc(x, 0, r, 0, Math.PI * 2); ctx.arc(x, H, r, 0, Math.PI * 2); ctx.fill(); }
  for (let y = step / 2; y < H; y += step) { ctx.beginPath(); ctx.arc(0, y, r, 0, Math.PI * 2); ctx.arc(W, y, r, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = 'rgba(29,59,143,0.35)'; ctx.lineWidth = 2; ctx.strokeRect(b + 6, b + 6, W - 2 * b - 12, H - 2 * b - 12);
}

/** A comic shout burst behind a word ("¡¿?!") at a point. */
export function drawBurst(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, k: number, text: string, color = C.red): void {
  if (k <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.rotate(-0.12);
  ctx.fillStyle = color; ctx.beginPath();
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, rr = i % 2 ? r * 0.72 : r; ctx.lineTo(Math.cos(a) * rr * 1.25, Math.sin(a) * rr); }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = `${Math.round(r * 0.6)}px "Archivo Black"`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 4);
  ctx.restore();
}
