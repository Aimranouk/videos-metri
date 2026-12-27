import { Paper, clamp, overshoot, ramp, screenSpace, type V } from '../../src';
import T from './timings.json';

const COLORS: Record<string, string> = { chispi: '#ff3b4a', traca: '#e04bd0', ruben: '#19d3f0', estela: '#ff7ac8', fosfi: '#ffab3d', narrador: '#ffd34d' };
const NAMES: Record<string, string> = { chispi: 'CHISPI · EL PETARDO', traca: 'DOÑA TRACA', ruben: 'RUBÉN · EL COHETE', estela: 'ESTELA · LA BENGALA', fosfi: 'FOSFI · LA CERILLA' };

interface Word { text: string; at: number; end: number }
interface Chunk { words: Word[]; at: number; end: number; who: string }

const chunks: Chunk[] = [];
for (const l of T.lines) {
  const raw = l.text.split(/\s+/).filter(Boolean);
  const weight = raw.map(w => w.replace(/[¡!¿?.,:…]/g, '').length + 2);
  const total = weight.reduce((a, b) => a + b, 0);
  let acc = 0;
  const words: Word[] = raw.map((w, i) => { const a = l.at + (acc / total) * l.dur; acc += weight[i]; return { text: w.toUpperCase(), at: a, end: l.at + (acc / total) * l.dur }; });
  let cur: Word[] = [];
  const flush = () => { if (cur.length) chunks.push({ words: cur, at: cur[0].at, end: cur[cur.length - 1].end, who: l.who }); cur = []; };
  for (const w of words) {
    const len = cur.reduce((a, q) => a + q.text.length + 1, 0) + w.text.length;
    if (cur.length >= 3 || (cur.length && len > 17)) flush();
    cur.push(w);
  }
  flush();
}
for (let i = 0; i < chunks.length; i++) {
  const next = chunks[i + 1];
  chunks[i].end = next && next.at - chunks[i].end < 0.35 ? next.at : chunks[i].end + 0.25;
}

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

function subtitles(c: CanvasRenderingContext2D, t: number): void {
  const ch = chunks.find(q => t >= q.at && t < q.end);
  if (!ch) return;
  const col = COLORS[ch.who] ?? '#ffd34d';
  let size = 96;
  const font = (s: number) => `400 ${s}px "Archivo Black", "Anton", sans-serif`;
  c.font = font(size);
  const gap = 26;
  let widths = ch.words.map(w => c.measureText(w.text).width);
  let total = widths.reduce((a, b) => a + b, 0) + gap * (ch.words.length - 1);
  if (total > 980) { size = Math.floor(size * 980 / total); c.font = font(size); widths = ch.words.map(w => c.measureText(w.text).width); total = widths.reduce((a, b) => a + b, 0) + gap * (ch.words.length - 1); }
  const pop = overshoot(clamp((t - ch.at) / 0.18));
  const y = 1560;
  c.save();
  c.translate(540, y); c.scale(0.85 + 0.15 * pop, 0.85 + 0.15 * pop); c.translate(-540, -y);
  // speaker tag
  const name = NAMES[ch.who];
  if (name) {
    c.font = '400 40px "Archivo Black", sans-serif';
    const nw = c.measureText(name).width + 44;
    c.fillStyle = 'rgba(10,5,30,0.85)'; rr(c, 540 - nw / 2, y - size - 74, nw, 58, 29); c.fill();
    c.fillStyle = col; c.textAlign = 'center'; c.fillText(name, 540, y - size - 31);
  }
  c.font = font(size);
  let x = 540 - total / 2;
  ch.words.forEach((w, i) => {
    const active = t >= w.at && t < w.end + 0.02;
    c.textAlign = 'left';
    if (active) {
      const s = 1 + 0.08 * Math.sin(clamp((t - w.at) / 0.15) * Math.PI);
      c.save(); c.translate(x + widths[i] / 2, y - size * 0.35); c.scale(s, s); c.rotate(-0.02); c.translate(-(x + widths[i] / 2), -(y - size * 0.35));
      c.fillStyle = col; rr(c, x - 14, y - size * 0.86, widths[i] + 28, size * 1.08, 18); c.fill();
      c.lineWidth = 8; c.strokeStyle = '#0d0724'; c.stroke();
      c.fillStyle = '#0d0724'; c.fillText(w.text, x, y);
      c.restore();
    } else {
      c.lineJoin = 'round'; c.lineWidth = 16; c.strokeStyle = '#0d0724'; c.strokeText(w.text, x, y);
      c.fillStyle = '#ffffff'; c.fillText(w.text, x, y);
    }
    x += widths[i] + gap;
  });
  c.restore();
}

function fuseBar(c: CanvasRenderingContext2D, t: number, duration: number): void {
  const u = clamp(t / duration), x0 = 34, x1 = 1046, y = 30, xh = x0 + (x1 - x0) * u;
  c.save(); c.lineCap = 'round';
  c.strokeStyle = 'rgba(10,5,30,0.7)'; c.lineWidth = 16; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke();
  c.strokeStyle = '#c99a4a'; c.lineWidth = 9; c.beginPath(); c.moveTo(xh, y); c.lineTo(x1, y); c.stroke();
  c.setLineDash([6, 8]); c.strokeStyle = '#7a5a2a'; c.lineWidth = 3; c.beginPath(); c.moveTo(xh, y); c.lineTo(x1, y); c.stroke(); c.setLineDash([]);
  c.strokeStyle = '#3a3340'; c.lineWidth = 7; c.beginPath(); c.moveTo(x0, y); c.lineTo(xh, y); c.stroke();
  c.globalCompositeOperation = 'lighter';
  const g = c.createRadialGradient(xh, y, 0, xh, y, 46);
  g.addColorStop(0, 'rgba(255,250,220,1)'); g.addColorStop(0.3, 'rgba(255,190,80,0.8)'); g.addColorStop(1, 'rgba(255,90,30,0)');
  c.fillStyle = g; c.beginPath(); c.arc(xh, y, 46, 0, Math.PI * 2); c.fill();
  for (let j = 0; j < 7; j++) { const a = t * 13 + j * 2.3, r = 14 + ((t * 90 + j * 13) % 26); c.fillStyle = 'rgba(255,230,150,0.9)'; c.fillRect(xh + Math.cos(a) * r, y + Math.sin(a) * r, 3, 3); }
  c.restore();
}

function ribbon(c: CanvasRenderingContext2D, paper: Paper, t: number): void {
  const drop = overshoot(clamp(t / 0.35));
  const cy = -150 + 206 * drop, w = 1000, h = 168, x0 = 540 - w / 2;
  const sway = Math.sin(t * 1.6) * 3;
  const pts: V[] = [];
  for (let j = 0; j <= 10; j++) pts.push({ x: x0 + 40 + (w - 80) * j / 10, y: cy + sway * Math.sin(j) - 6 * Math.sin(j / 10 * Math.PI) });
  const top = pts, bottom = pts.map(p => ({ x: p.x, y: p.y + h })).reverse();
  paper.sheet({ shadow: 14, rim: { color: 'rgba(255,220,240,0.8)', width: 3 }, shade: { color: 'rgba(60,0,40,0.35)', width: 14 } }, () => {
    paper.piece([{ x: x0, y: cy + 30 }, { x: x0 + 60, y: cy + 30 }, { x: x0 + 60, y: cy + h + 22 }, { x: x0, y: cy + h + 22 }, { x: x0 + 26, y: cy + h / 2 + 26 }], '#a0124f', { seed: 801, tear: 0.6 });
    paper.piece([{ x: x0 + w, y: cy + 30 }, { x: x0 + w - 60, y: cy + 30 }, { x: x0 + w - 60, y: cy + h + 22 }, { x: x0 + w, y: cy + h + 22 }, { x: x0 + w - 26, y: cy + h / 2 + 26 }], '#a0124f', { seed: 802, tear: 0.6 });
    paper.piece([...top, ...bottom], '#ff2e88', { seed: 803, tear: 0.8 });
    paper.inside(() => {
      paper.piece([...top, ...top.map(p => ({ x: p.x, y: p.y + 14 })).reverse()], '#ff7ab6', { seed: 804, tear: 0.4 });
    });
  });
  c.save();
  c.textAlign = 'center'; c.lineJoin = 'round';
  const l1 = '¡LA BENGALA SE HA LIADO', l2a = 'CON UNA ', l2b = 'CERILLA!';
  c.font = '400 70px "Anton", sans-serif';
  c.lineWidth = 10; c.strokeStyle = '#3a0626';
  c.strokeText(l1, 540, cy + 78); c.fillStyle = '#ffffff'; c.fillText(l1, 540, cy + 78);
  const wa = c.measureText(l2a).width, wb = c.measureText(l2b).width, sx = 540 - (wa + wb) / 2;
  c.textAlign = 'left';
  c.strokeText(l2a, sx, cy + 152); c.fillText(l2a, sx, cy + 152);
  c.strokeText(l2b, sx + wa, cy + 152); c.fillStyle = '#ffe14d'; c.fillText(l2b, sx + wa, cy + 152);
  c.restore();
}

function stamp(c: CanvasRenderingContext2D, t: number, text: string, t0: number, dur: number, x: number, y: number, rot: number, fill: string, size = 120): void {
  if (t < t0 || t > t0 + dur) return;
  const a = t - t0, s = overshoot(clamp(a / 0.2)) * (1 + a * 0.08), fade = 1 - ramp(a, dur - 0.2, dur);
  c.save(); c.globalAlpha = fade; c.translate(x, y); c.rotate(rot); c.scale(s, s);
  c.font = `400 ${size}px "Anton", sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round';
  c.lineWidth = size * 0.22; c.strokeStyle = '#0d0724'; c.strokeText(text, 0, 0);
  c.lineWidth = size * 0.08; c.strokeStyle = '#ffffff'; c.strokeText(text, 0, 0);
  c.fillStyle = fill; c.fillText(text, 0, 0);
  c.restore();
}

function loveNote(c: CanvasRenderingContext2D, paper: Paper, t: number): void {
  const t0 = 13.75, t1 = 15.95;
  if (t < t0 || t > t1) return;
  const a = t - t0, s = overshoot(clamp(a / 0.3)) * (1 - ramp(t, t1 - 0.2, t1)), rot = -0.07 + Math.sin(a * 2) * 0.02;
  const cx = 540, cy = 560, w = 680, h = 250;
  c.save(); c.translate(cx, cy); c.rotate(rot); c.scale(s, s); c.translate(-cx, -cy);
  paper.sheet({ shadow: 16, rim: { color: 'rgba(255,255,255,0.8)', width: 3 }, shade: { color: 'rgba(120,20,60,0.25)', width: 12 } }, () => {
    paper.piece([{ x: cx - w / 2, y: cy - h / 2 }, { x: cx + w / 2, y: cy - h / 2 }, { x: cx + w / 2, y: cy + h / 2 }, { x: cx - w / 2, y: cy + h / 2 }], '#ffe3ee', { seed: 820, tear: 1.6 });
    paper.inside(() => { for (let j = 0; j < 4; j++) paper.line([{ x: cx - w / 2, y: cy - 60 + j * 52 }, { x: cx + w / 2, y: cy - 60 + j * 52 }], 'rgba(220,120,160,0.4)', 2); });
  });
  c.textAlign = 'center'; c.fillStyle = '#8a0f4f';
  c.font = 'italic 700 68px "Lora", serif'; c.fillText('Contigo me consumo', cx, cy + 6);
  c.font = 'italic 400 44px "Lora", serif'; c.fillText('— F.', cx + 200, cy + 86);
  // heart
  c.fillStyle = '#ff2e6e'; c.beginPath();
  const hx = cx - 230, hy = cy + 70, r = 24;
  c.moveTo(hx, hy + r); c.bezierCurveTo(hx - r * 2, hy - r * 0.4, hx - r * 0.9, hy - r * 1.8, hx, hy - r * 0.6); c.bezierCurveTo(hx + r * 0.9, hy - r * 1.8, hx + r * 2, hy - r * 0.4, hx, hy + r); c.fill();
  c.restore();
}

function happyNewYear(c: CanvasRenderingContext2D, t: number): void {
  const t0 = 27.6;
  if (t < t0 || t > 29.45) return;
  const txt = '¡FELIZ 2027!';
  c.save(); c.font = '400 150px "Anton", sans-serif'; c.textAlign = 'left'; c.lineJoin = 'round';
  const widths = [...txt].map(ch => c.measureText(ch).width), total = widths.reduce((a, b) => a + b, 0);
  let x = 540 - total / 2;
  const fade = 1 - ramp(t, 29.2, 29.45);
  [...txt].forEach((ch, i) => {
    const a = t - t0 - i * 0.06;
    if (a > 0) {
      const s = overshoot(clamp(a / 0.25)), y = 620 + Math.sin(t * 4 + i) * 6;
      c.save(); c.globalAlpha = fade; c.translate(x + widths[i] / 2, y); c.scale(s, s); c.rotate(Math.sin(i * 1.7) * 0.06);
      c.shadowColor = 'rgba(255,200,80,0.9)'; c.shadowBlur = 30;
      c.lineWidth = 16; c.strokeStyle = '#2a0a40'; c.strokeText(ch, -widths[i] / 2, 0);
      c.fillStyle = i % 2 ? '#ffe14d' : '#ffffff'; c.fillText(ch, -widths[i] / 2, 0);
      c.restore();
    }
    x += widths[i];
  });
  c.restore();
}

export function drawHud(ctx: CanvasRenderingContext2D, paper: Paper, t: number, duration: number): void {
  ctx.save();
  screenSpace(ctx);
  ribbon(ctx, paper, t);
  fuseBar(ctx, t, duration);
  loveNote(ctx, paper, t);
  happyNewYear(ctx, t);
  stamp(ctx, t, '¡FRISSS!', 22.42, 0.75, 820, 640, 0.12, '#ffab3d');
  stamp(ctx, t, '¡PATAPUM!', 25.9, 0.7, 330, 760, -0.14, '#ff3b4a', 130);
  stamp(ctx, t, '¿PFF?', 34.42, 0.9, 330, 860, -0.1, '#bfb8c8', 110);
  const g = ctx.createLinearGradient(0, 1300, 0, 1920);
  g.addColorStop(0, 'rgba(8,4,26,0)'); g.addColorStop(0.35, 'rgba(8,4,26,0.55)'); g.addColorStop(1, 'rgba(8,4,26,0.8)');
  ctx.fillStyle = g; ctx.fillRect(0, 1300, 1080, 620);
  subtitles(ctx, t);
  ctx.restore();
}
