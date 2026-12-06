import { type V, clamp, overshoot, smoothstep } from '../../src';
import { C, ledFigure } from './cast';

export interface Line { who: string; mode?: string; text: string; at: number; dur: number }

export const NAMES: Record<string, { name: string; rgb: string }> = {
  ambar: { name: 'ÁMBAR · EL SEMÁFORO', rgb: '255,176,0' },
  narrador: { name: 'NARRADOR', rgb: '235,240,255' },
  fermin: { name: 'DON FERMÍN · LA FAROLA', rgb: '255,180,80' },
  cono: { name: 'JOSITO · EL CONO', rgb: '255,120,40' },
  roja: { name: 'ROJA · LA DEL POSTE', rgb: '255,60,70' },
  verdi: { name: 'VERDI · EL MUÑEQUITO', rgb: '61,255,138' },
  pua: { name: 'DOÑA PÚA', rgb: '205,160,255' },
};

// ── LED dot text (rasterised once per string) ──────────────────────────────────────────────────
const cache = new Map<string, { w: number; h: number; on: Uint8Array }>();
function raster(text: string): { w: number; h: number; on: Uint8Array } {
  let r = cache.get(text);
  if (r) return r;
  const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true })!;
  const font = 'bold 11px "DejaVu Sans"';
  g.font = font;
  const w = Math.ceil(g.measureText(text).width) + 2, h = 13;
  cv.width = w; cv.height = h;
  g.font = font; g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; g.fillText(text, 1, 10.5);
  const d = g.getImageData(0, 0, w, h).data, on = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) on[i] = d[i * 4 + 3] > 120 ? 1 : 0;
  r = { w, h, on };
  cache.set(text, r);
  return r;
}

/** Draw text as LEDs, centered at `c`; returns its width. */
export function ledText(ctx: CanvasRenderingContext2D, text: string, c: V, pitch: number, rgb: string, alpha = 1, dim = true): number {
  const r = raster(text), x0 = c.x - (r.w * pitch) / 2, y0 = c.y - (r.h * pitch) / 2, rad = pitch * 0.38;
  ctx.save();
  if (dim) {
    ctx.fillStyle = `rgba(${rgb},0.08)`; ctx.beginPath();
    for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) if (!r.on[j * r.w + i]) { const x = x0 + (i + 0.5) * pitch, y = y0 + (j + 0.5) * pitch; ctx.moveTo(x + rad, y); ctx.arc(x, y, rad, 0, Math.PI * 2); }
    ctx.fill();
  }
  ctx.globalAlpha = alpha;
  ctx.fillStyle = `rgba(${rgb},0.3)`; ctx.beginPath();
  for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) if (r.on[j * r.w + i]) { const x = x0 + (i + 0.5) * pitch, y = y0 + (j + 0.5) * pitch; ctx.moveTo(x + rad * 2, y); ctx.arc(x, y, rad * 2, 0, Math.PI * 2); }
  ctx.fill();
  ctx.fillStyle = `rgb(${rgb})`; ctx.beginPath();
  for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) if (r.on[j * r.w + i]) { const x = x0 + (i + 0.5) * pitch, y = y0 + (j + 0.5) * pitch; ctx.moveTo(x + rad, y); ctx.arc(x, y, rad, 0, Math.PI * 2); }
  ctx.fill();
  ctx.restore();
  return r.w * pitch;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
}

/** A black LED message board with a frame (variable-message sign). */
export function ledBoard(ctx: CanvasRenderingContext2D, c: V, lines: string[], pitch: number, rgb: string, u: number, t: number, blinkRate = 0): void {
  if (u <= 0.001) return;
  const widths = lines.map(l => raster(l).w * pitch), w = Math.max(...widths) + pitch * 6, h = lines.length * 14 * pitch + pitch * 4;
  const s = overshoot(clamp(u * 1.4));
  ctx.save();
  ctx.translate(c.x, c.y); ctx.scale(s, s); ctx.rotate((1 - clamp(u * 2)) * -0.2 + Math.sin(t * 2.1) * 0.012);
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
  roundRect(ctx, -w / 2 - 12, -h / 2 - 12, w + 24, h + 24, 14); ctx.fillStyle = '#c9ccd2'; ctx.fill();
  ctx.shadowColor = 'transparent';
  roundRect(ctx, -w / 2, -h / 2, w, h, 8); ctx.fillStyle = '#050506'; ctx.fill();
  const on = blinkRate > 0 ? (Math.sin(t * blinkRate * Math.PI * 2) > -0.3 ? 1 : 0.15) : 1;
  lines.forEach((l, i) => ledText(ctx, l, { x: 0, y: -h / 2 + pitch * 2 + (i + 0.5) * 14 * pitch }, pitch, rgb, on));
  for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * (w / 2 + 2), -h / 2 - 2, 4, 0, Math.PI * 2); ctx.fillStyle = '#6a6f78'; ctx.fill(); }
  ctx.restore();
}

// ── Road-sign stickers ─────────────────────────────────────────────────────────────────────────
export type SignKind = 'warn' | 'stop' | 'limit' | 'arrow';
export interface Sign { kind: SignKind; at: number; end: number; pos: V; text: string; glyph?: 'bang' | 'hedgehog'; size?: number; angle?: number }

export function drawSign(ctx: CanvasRenderingContext2D, s: Sign, t: number): void {
  const u = clamp((t - s.at) / 0.35), out = smoothstep(s.end - 0.2, s.end, t);
  if (u <= 0 || out >= 1) return;
  const k = overshoot(u) * (1 - out) * (s.size ?? 1), wob = Math.sin((t - s.at) * 9) * 0.06 * Math.exp(-(t - s.at) * 3);
  ctx.save();
  ctx.translate(s.pos.x, s.pos.y); ctx.rotate((s.angle ?? 0) + wob); ctx.scale(k, k);
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
  const R = 110;
  if (s.kind === 'warn') {
    tri(ctx, R + 14, '#ffffff'); ctx.shadowColor = 'transparent'; tri(ctx, R, '#e3262e'); tri(ctx, R - 26, '#ffffff');
    ctx.fillStyle = '#111';
    if (s.glyph === 'hedgehog') hedgehogGlyph(ctx); else { ctx.font = '900 120px Roboto'; ctx.textAlign = 'center'; ctx.fillText('!', 0, 48); }
  } else if (s.kind === 'stop') {
    oct(ctx, R + 10, '#ffffff'); ctx.shadowColor = 'transparent'; oct(ctx, R, '#d61f2c');
  } else if (s.kind === 'limit') {
    circ(ctx, R + 8, '#ffffff'); ctx.shadowColor = 'transparent'; circ(ctx, R, '#d61f2c'); circ(ctx, R - 22, '#ffffff');
  } else {
    ctx.fillStyle = '#fff'; ctx.beginPath();
    ctx.moveTo(-70, -26); ctx.lineTo(20, -26); ctx.lineTo(20, -60); ctx.lineTo(90, 0); ctx.lineTo(20, 60); ctx.lineTo(20, 26); ctx.lineTo(-70, 26); ctx.closePath(); ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.lineWidth = 6; ctx.strokeStyle = '#111'; ctx.stroke();
  }
  ctx.shadowColor = 'transparent';
  if (s.kind === 'stop' || s.kind === 'limit') {
    ctx.fillStyle = s.kind === 'stop' ? '#fff' : '#111'; ctx.textAlign = 'center';
    const lines = s.text.split('\n');
    ctx.font = `900 ${lines.length > 1 ? 44 : 46}px Roboto`; ctx.fontStretch = 'condensed';
    lines.forEach((l, i) => ctx.fillText(l, 0, 16 + (i - (lines.length - 1) / 2) * 46));
  } else if (s.text) {
    // the plate under the sign
    ctx.font = '900 46px Roboto'; ctx.fontStretch = 'condensed'; ctx.textAlign = 'center';
    const w = ctx.measureText(s.text).width + 40, y = s.kind === 'arrow' ? 78 : 92;
    ctx.fillStyle = '#fff'; roundRect(ctx, -w / 2 - 6, y - 6, w + 12, 70, 10); ctx.fill();
    ctx.fillStyle = '#111'; roundRect(ctx, -w / 2, y, w, 58, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(s.text, 0, y + 46);
  }
  ctx.restore();
}

function tri(ctx: CanvasRenderingContext2D, r: number, fill: string): void {
  ctx.beginPath(); ctx.lineJoin = 'round';
  for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i * Math.PI * 2) / 3; i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r + r * 0.15) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r + r * 0.15); }
  ctx.closePath(); ctx.fillStyle = fill; ctx.lineWidth = r * 0.12; ctx.strokeStyle = fill; ctx.stroke(); ctx.fill();
}
function oct(ctx: CanvasRenderingContext2D, r: number, fill: string): void {
  ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + (i * Math.PI) / 4; i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
function circ(ctx: CanvasRenderingContext2D, r: number, fill: string): void { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); }
function hedgehogGlyph(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath(); ctx.moveTo(-46, 40);
  for (let i = 0; i <= 10; i++) { const a = Math.PI * (1 + i * 0.075), r = i % 2 ? 34 : 46; ctx.lineTo(-6 + Math.cos(a) * r, 34 + Math.sin(a) * r * 0.85); }
  ctx.lineTo(28, 10); ctx.lineTo(50, 26); ctx.lineTo(30, 40); ctx.closePath(); ctx.fill();
  ctx.fillRect(-30, 38, 9, 10); ctx.fillRect(10, 38, 9, 10);
}

// ── Progress bar, title sign, subtitles ────────────────────────────────────────────────────────
export function progress(ctx: CanvasRenderingContext2D, W: number, u: number): void {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, W, 18);
  ctx.beginPath(); ctx.rect(0, 0, W * clamp(u), 18); ctx.clip();
  ctx.fillStyle = C.amber; ctx.fillRect(0, 0, W, 18);
  ctx.fillStyle = '#111';
  for (let x = -40; x < W; x += 36) { ctx.beginPath(); ctx.moveTo(x, 18); ctx.lineTo(x + 18, 18); ctx.lineTo(x + 36, 0); ctx.lineTo(x + 18, 0); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}

export function titleSign(ctx: CanvasRenderingContext2D, W: number, t: number): void {
  const drop = overshoot(clamp(t / 0.45)), y = -170 + drop * 200, sw = Math.sin(t * 1.3) * 0.008;
  ctx.save();
  ctx.translate(W / 2, y); ctx.rotate(sw);
  ctx.strokeStyle = '#555c66'; ctx.lineWidth = 5;
  for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 360, -40); ctx.lineTo(sx * 360, 10); ctx.stroke(); }
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 10;
  roundRect(ctx, -470, 0, 940, 150, 20); ctx.fillStyle = C.signBlue; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; roundRect(ctx, -458, 12, 916, 126, 14); ctx.stroke();
  // pictogram plate: a walking LED figure, missing
  ctx.fillStyle = '#050607'; roundRect(ctx, -440, 24, 102, 102, 10); ctx.fill();
  ledFigure(ctx, { x: -389, y: 75 }, 4.6, 19, 19, { armL: 0.5 * Math.sin(t * 6), armR: -0.5 * Math.sin(t * 6), legL: -0.45 * Math.sin(t * 6), legR: 0.45 * Math.sin(t * 6), mouth: 0, blink: false, look: 0.6 }, '61,255,138', '#0b2416', Math.sin(t * 4) > -0.2 ? 1 : 0.2);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fontStretch = 'condensed';
  ctx.font = '900 58px Roboto'; ctx.fillText('EL MUÑEQUITO VERDE', -318, 72);
  ctx.font = '900 50px Roboto'; ctx.fillStyle = C.amberHot; ctx.fillText('SE HA ESCAPADO  ➜', -318, 124);
  ctx.restore();
}

export function subtitles(ctx: CanvasRenderingContext2D, W: number, line: Line | null, t: number, until: number, yc: number): void {
  if (!line || t < line.at - 0.15 || t > until) return;
  const words = line.text.toUpperCase().split(/\s+/).filter(Boolean);
  const weights = words.map(w => w.length + 2), total = weights.reduce((a, b) => a + b, 0);
  const prog = clamp((t - line.at) / Math.max(0.3, line.dur * 0.94)) * total;
  let acc = 0, active = -1;
  weights.forEach((w, i) => { if (prog >= acc) active = i; acc += w; });
  if (t > line.at + line.dur) active = -1;
  const size = 86, font = `bold ${size}px "TeX Gyre Heros Cn"`;
  ctx.save();
  ctx.font = font; ctx.textBaseline = 'middle';
  const space = ctx.measureText(' ').width, maxW = W - 110;
  const rows: { words: number[]; w: number }[] = [{ words: [], w: 0 }];
  words.forEach((w, i) => {
    const ww = ctx.measureText(w).width, row = rows[rows.length - 1];
    if (row.words.length && row.w + space + ww > maxW) rows.push({ words: [i], w: ww });
    else { row.w += (row.words.length ? space : 0) + ww; row.words.push(i); }
  });
  const lh = size * 1.12, y0 = yc - ((rows.length - 1) * lh) / 2;
  const appear = overshoot(clamp((t - line.at + 0.15) / 0.25));
  const shout = line.mode === 'shout', whisper = line.mode === 'whisper';
  const chip = shout ? '#ff2b3a' : whisper ? '#b98ae6' : C.amber, chipInk = shout ? '#fff' : '#111';
  // speaker tag
  const who = NAMES[line.who] ?? { name: line.who.toUpperCase(), rgb: '255,255,255' };
  const tagY = y0 - lh * 0.5 - 58;
  ctx.save();
  ctx.translate(W / 2, tagY); ctx.scale(appear, appear);
  const tw = raster(who.name).w * 4.4;
  ctx.fillStyle = 'rgba(5,6,10,0.88)'; roundRect(ctx, -tw / 2 - 20, -36, tw + 40, 72, 12); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = `rgba(${who.rgb},0.6)`; ctx.stroke();
  ledText(ctx, who.name, { x: 0, y: 0 }, 4.4, who.rgb, 1, false);
  ctx.restore();
  rows.forEach((row, r) => {
    let x = W / 2 - row.w / 2;
    const y = y0 + r * lh;
    for (const i of row.words) {
      const w = words[i], ww = ctx.measureText(w).width, on = i === active;
      const pop = on ? 1 + 0.12 * Math.exp(-(t - line.at) * 0) * clamp(1 - Math.abs(prog - weights.slice(0, i).reduce((a, b) => a + b, 0)) / 6) : 1;
      ctx.save();
      ctx.translate(x + ww / 2, y); ctx.scale(appear * pop, appear * pop);
      if (shout) ctx.translate(Math.sin(t * 61 + i) * 3, Math.cos(t * 53 + i) * 3);
      if (on) { ctx.fillStyle = chip; roundRect(ctx, -ww / 2 - 12, -size * 0.52, ww + 24, size * 1.02, 12); ctx.fill(); }
      ctx.lineJoin = 'round'; ctx.textAlign = 'center';
      if (!on) { ctx.lineWidth = 14; ctx.strokeStyle = '#06070c'; ctx.strokeText(w, 0, 4); }
      ctx.fillStyle = on ? chipInk : '#ffffff'; ctx.fillText(w, 0, 4);
      ctx.restore();
      x += ww + space;
    }
  });
  ctx.restore();
}
