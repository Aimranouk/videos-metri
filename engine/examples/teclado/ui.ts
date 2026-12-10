import { overshoot, clamp, noise1, screenSpace } from '../../src';

/** Retro-OS overlays in screen space (1080 × 1920): loading bar, window title, dialogs, subtitles. */

export const W = 1080;
export const H = 1920;
const FONT = 'Unifont';

export interface Line { who: string; text: string; mode?: string; at: number; dur: number }

export interface Speaker { name: string; color: string; ink: string }

function hue(u: number, t: number): string {
  return `hsl(${((u * 300 + t * 70) % 360 + 360) % 360}, 100%, 60%)`;
}

export function progressBar(ctx: CanvasRenderingContext2D, u: number, t: number): void {
  ctx.save();
  screenSpace(ctx);
  ctx.fillStyle = '#0b0718';
  ctx.fillRect(0, 0, W, 26);
  const n = 36, cw = W / n;
  const lit = Math.floor(clamp(u) * n + 0.0001);
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i < lit ? hue(i / n, t) : '#241b3d';
    ctx.fillRect(i * cw + 3, 5, cw - 6, 16);
  }
  ctx.restore();
}

export function titleBar(ctx: CanvasRenderingContext2D, text: string, t: number, alarm: number): void {
  const u = clamp((t - 0.15) / 0.55);
  if (u <= 0) return;
  ctx.save();
  screenSpace(ctx);
  const y = 50 + (1 - overshoot(u)) * -160, x0 = 34, x1 = W - 34, h = 92;
  ctx.translate(0, y);
  ctx.rotate(-0.012);
  ctx.fillStyle = 'rgba(5,2,14,0.55)';
  ctx.fillRect(x0 + 10, 12, x1 - x0, h);
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, alarm > 0.5 ? '#c3123b' : '#3b1d8f');
  g.addColorStop(1, alarm > 0.5 ? '#ff4f7a' : '#d12fd6');
  ctx.fillStyle = g;
  ctx.fillRect(x0, 0, x1 - x0, h);
  ctx.strokeStyle = '#f5ecff';
  ctx.lineWidth = 4;
  ctx.strokeRect(x0, 0, x1 - x0, h);
  // icon: a tiny keycap
  ctx.fillStyle = '#ff5fa8';
  ctx.fillRect(x0 + 20, 20, 52, 52);
  ctx.fillStyle = '#fff';
  ctx.font = `44px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('Ñ', x0 + 30, 48);
  ctx.font = `54px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowOffsetY = 4;
  ctx.fillText(text, x0 + 92, 49);
  ctx.shadowColor = 'transparent';
  // window buttons
  const bx = x1 - 3 * 62 - 8;
  ['_', '□', '✕'].forEach((s, i) => {
    ctx.fillStyle = i === 2 ? '#ff3b5c' : '#e8e0f5';
    ctx.fillRect(bx + i * 62, 18, 54, 54);
    ctx.fillStyle = i === 2 ? '#fff' : '#2a1c49';
    ctx.font = `40px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(s, bx + i * 62 + 27, 46);
    ctx.textAlign = 'left';
  });
  ctx.restore();
}

export interface DialogSpec { at: number; end: number; y: number; kind: 'error' | 'info' | 'ok' | 'ask'; title: string; lines: string[]; buttons: string[]; tilt?: number }

const KIND = {
  error: { bar: '#e0213f', icon: '⚠', iconBg: '#ffd23f' },
  info: { bar: '#2f5fe0', icon: 'i', iconBg: '#8fd6ff' },
  ok: { bar: '#13a36b', icon: '✔', iconBg: '#b6ff3b' },
  ask: { bar: '#b02fd6', icon: '?', iconBg: '#ffd23f' },
};

export function dialog(ctx: CanvasRenderingContext2D, d: DialogSpec, t: number): void {
  if (t < d.at || t > d.end + 0.25) return;
  const ui = clamp((t - d.at) / 0.32), uo = clamp((t - d.end) / 0.25);
  const sc = overshoot(ui) * (1 - uo * 0.4), alpha = 1 - uo;
  if (sc <= 0.01) return;
  const k = KIND[d.kind];
  const w = 800, lh = 60, h = 96 + d.lines.length * lh + 96;
  ctx.save();
  screenSpace(ctx);
  ctx.globalAlpha = alpha;
  ctx.translate(W / 2, d.y + h / 2);
  ctx.rotate(d.tilt ?? 0);
  ctx.scale(sc, sc);
  ctx.translate(-w / 2, -h / 2);
  ctx.fillStyle = 'rgba(5,2,14,0.6)';
  ctx.fillRect(14, 14, w, h);
  ctx.fillStyle = '#efe9f7';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#120a24';
  ctx.lineWidth = 6;
  ctx.strokeRect(0, 0, w, h);
  ctx.fillStyle = k.bar;
  ctx.fillRect(3, 3, w - 6, 66);
  ctx.textBaseline = 'middle';
  ctx.font = `46px ${FONT}`;
  ctx.fillStyle = '#fff';
  ctx.fillText(d.title, 24, 37);
  ctx.fillStyle = '#fff';
  ctx.fillRect(w - 64, 13, 46, 46);
  ctx.fillStyle = k.bar;
  ctx.textAlign = 'center';
  ctx.fillText('✕', w - 41, 37);
  // icon
  ctx.fillStyle = k.iconBg;
  ctx.fillRect(28, 96, 86, 86);
  ctx.strokeStyle = '#120a24';
  ctx.lineWidth = 5;
  ctx.strokeRect(28, 96, 86, 86);
  ctx.fillStyle = '#120a24';
  ctx.font = `70px ${FONT}`;
  ctx.fillText(k.icon, 71, 140);
  ctx.textAlign = 'left';
  ctx.font = `50px ${FONT}`;
  d.lines.forEach((s, i) => {
    ctx.fillStyle = '#120a24';
    ctx.fillText(s, 140, 116 + i * lh + 6);
  });
  // buttons
  const by = h - 76, bw = 220;
  d.buttons.forEach((b, i) => {
    const bx = w - 40 - (d.buttons.length - i) * (bw + 20) + 20;
    const blink = i === 0 && Math.floor(t * 4) % 2 === 0;
    ctx.fillStyle = blink ? '#120a24' : '#d9d0ea';
    ctx.fillRect(bx, by, bw, 56);
    ctx.strokeStyle = '#120a24';
    ctx.lineWidth = 4;
    ctx.strokeRect(bx, by, bw, 56);
    ctx.fillStyle = blink ? '#fff' : '#120a24';
    ctx.textAlign = 'center';
    ctx.font = `42px ${FONT}`;
    ctx.fillText(b, bx + bw / 2, by + 30);
    ctx.textAlign = 'left';
  });
  ctx.restore();
}

/** Text shown on screen for a spoken line (what TTS needed spelled out reads normal again). */
export function display(text: string): string {
  return text
    .replace(/Alt Ge Erre/g, 'Alt Gr')
    .replace(/Suprimir,/g, 'Supr,')
    .replace(/\beñe\b/g, 'Ñ')
    .replace(/a\.\.\. ene\.\.\. o\.\.\./, 'A... N... O...')
    .replace(/escrito ano/, 'escrito ANO')
    .toUpperCase();
}

interface Word { text: string; at: number; end: number }
interface Page { lines: Word[][]; at: number; end: number }

function words(l: Line): Word[] {
  const ws = display(l.text).split(/\s+/).filter(Boolean);
  const wt = ws.map(w => w.replace(/[^\p{L}\p{N}]/gu, '').length + 1.5 + (/\.\.\.$/.test(w) ? 5 : /[.,!?:]$/.test(w) ? 2.5 : 0));
  const total = wt.reduce((a, b) => a + b, 0), span = l.dur * 0.96;
  let acc = 0;
  return ws.map((w, i) => {
    const at = l.at + (acc / total) * span;
    acc += wt[i];
    return { text: w, at, end: l.at + (acc / total) * span };
  });
}

export function paginate(l: Line, max = 15): Page[] {
  const ws = words(l), pages: Page[] = [];
  let lines: Word[][] = [[]], len = 0;
  const flush = () => {
    const all = lines.flat();
    if (all.length) pages.push({ lines, at: all[0].at, end: all[all.length - 1].end });
    lines = [[]];
    len = 0;
  };
  for (const w of ws) {
    const cur = lines[lines.length - 1];
    if (cur.length && len + 1 + w.text.length > max) {
      if (lines.length === 2) flush();
      else { lines.push([]); len = 0; }
    }
    lines[lines.length - 1].push(w);
    len += (len ? 1 : 0) + w.text.length;
  }
  flush();
  return pages;
}

export function subtitles(ctx: CanvasRenderingContext2D, pages: { page: Page; line: Line }[], t: number, sp: Record<string, Speaker>, y0: number): void {
  const cur = pages.find(p => t >= p.page.at - 0.05 && t < p.page.end + 0.18) ?? null;
  if (!cur) return;
  const { page, line } = cur;
  const shout = line.mode === 'shout', whisper = line.mode === 'whisper';
  const s = sp[line.who];
  ctx.save();
  screenSpace(ctx);
  const fs = 98;
  ctx.font = `${fs}px ${FONT}`;
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  const pop = overshoot(clamp((t - page.at + 0.05) / 0.16));
  // speaker chip (a keycap)
  if (s) {
    ctx.save();
    ctx.font = `48px ${FONT}`;
    const tw = ctx.measureText(s.name).width + 44;
    const cx = W / 2 - tw / 2, cy = y0 - 150;
    ctx.fillStyle = 'rgba(5,2,14,0.6)';
    ctx.fillRect(cx + 8, cy + 10, tw, 66);
    ctx.fillStyle = s.color;
    ctx.fillRect(cx, cy, tw, 66);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(cx, cy + 54, tw, 12);
    ctx.strokeStyle = '#120a24';
    ctx.lineWidth = 5;
    ctx.strokeRect(cx, cy, tw, 66);
    ctx.fillStyle = s.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.name, W / 2, cy + 31);
    ctx.restore();
  }
  page.lines.forEach((ln, li) => {
    const space = ctx.measureText(' ').width;
    const widths = ln.map(w => ctx.measureText(w.text).width);
    const total = widths.reduce((a, b) => a + b, 0) + space * (ln.length - 1);
    let x = W / 2 - total / 2;
    const y = y0 + li * (fs + 18);
    ln.forEach((w, i) => {
      const active = t >= w.at && t < w.end + 0.08;
      const said = t >= w.at;
      const jx = shout ? noise1(t * 30 + i * 3, li + 5) * 5 : 0, jy = shout ? noise1(t * 27 + i * 5, li + 9) * 5 : 0;
      ctx.save();
      ctx.translate(x + widths[i] / 2 + jx, y + jy);
      const sc = (active ? 1.1 : 1) * (0.7 + 0.3 * pop);
      ctx.scale(sc, sc);
      if (active) {
        ctx.save();
        ctx.rotate(((i % 2) * 2 - 1) * 0.03);
        ctx.fillStyle = '#120a24';
        ctx.fillRect(-widths[i] / 2 - 14 + 8, -fs * 0.8 + 8, widths[i] + 28, fs * 1.02);
        ctx.fillStyle = shout ? '#ff3df0' : whisper ? '#3ef0ff' : '#b6ff3b';
        ctx.fillRect(-widths[i] / 2 - 14, -fs * 0.8, widths[i] + 28, fs * 1.02);
        ctx.restore();
        ctx.fillStyle = shout ? '#ffffff' : '#120a24';
        ctx.fillText(w.text, -widths[i] / 2, 0);
      } else {
        ctx.strokeStyle = '#120a24';
        ctx.lineWidth = 16;
        ctx.strokeText(w.text, -widths[i] / 2, 0);
        ctx.fillStyle = said ? '#ffffff' : 'rgba(255,255,255,0.82)';
        ctx.fillText(w.text, -widths[i] / 2, 0);
      }
      ctx.restore();
      x += widths[i] + space;
    });
  });
  ctx.restore();
}
