import { clamp, hash, overshoot, screenSpace } from '../../src';

export interface Line { who: string; text: string; at: number; dur: number; mode?: string; gap?: number }

export const SPEAKERS: Record<string, { name: string; color: string; ink: string }> = {
  yema: { name: 'YEMA · CERA AMARILLA', color: '#ffd23a', ink: '#3a2a00' },
  carmin: { name: 'CARMÍN · CERA ROJA', color: '#ff4d5a', ink: '#ffffff' },
  saca: { name: 'DON SACA · SACAPUNTAS', color: '#33c9bb', ink: '#04302c' },
  blas: { name: 'BLAS · CERA BLANCA', color: '#f4f8ff', ink: '#1d2a4a' },
  narrador: { name: '', color: '#b9ff5c', ink: '#1d2a00' },
};

const FONT = '"Archivo Black", "Anton", sans-serif';

/** Word timings inside a line: each word gets time by its letters, plus a pause after punctuation. */
function words(l: Line): { w: string; a: number; b: number }[] {
  const ws = l.text.toUpperCase().split(/\s+/).filter(Boolean);
  const weight = ws.map(w => w.replace(/[^\p{L}\p{N}]/gu, '').length + 1.5 + (/[.,!?…]$/.test(w) ? 2.5 : 0));
  const total = weight.reduce((a, b) => a + b, 0);
  let acc = 0;
  return ws.map((w, i) => { const a = l.at + (acc / total) * l.dur; acc += weight[i]; return { w, a, b: l.at + (acc / total) * l.dur }; });
}

/** Big subtitles: the current line in up to three lines of heavy type, the spoken word highlighted. */
export function drawSubs(ctx: CanvasRenderingContext2D, lines: Line[], t: number, y: number): void {
  const i = lines.findIndex((l, k) => t >= l.at - 0.08 && t < (k + 1 < lines.length ? Math.min(lines[k + 1].at - 0.08, l.at + l.dur + 0.6) : l.at + l.dur + 1.2));
  if (i < 0) return;
  const l = lines[i], sp = SPEAKERS[l.who] ?? SPEAKERS.narrador, ws = words(l);
  ctx.save();
  screenSpace(ctx);
  const size = l.text.length > 46 ? 70 : 80;
  ctx.font = `${size}px ${FONT}`;
  ctx.textBaseline = 'middle';
  const maxW = 930, space = ctx.measureText(' ').width * 1.5;
  const rows: { w: string; a: number; b: number; x: number; width: number }[][] = [[]];
  let rowW = 0;
  for (const w of ws) {
    const width = ctx.measureText(w.w).width;
    if (rowW > 0 && rowW + space + width > maxW) { rows.push([]); rowW = 0; }
    const row = rows[rows.length - 1];
    row.push({ ...w, x: rowW + (rowW > 0 ? space : 0), width });
    rowW += (rowW > 0 ? space : 0) + width;
  }
  const lh = size * 1.12, appear = overshoot(clamp((t - l.at + 0.08) / 0.22));
  const top = y - ((rows.length - 1) * lh) / 2;
  // speaker tag
  if (sp.name) {
    ctx.font = `34px ${FONT}`;
    const tw = ctx.measureText(sp.name).width + 40, ty = top - lh / 2 - 38;
    ctx.save(); ctx.translate(540, ty); ctx.rotate(-0.03 + (hash(i) - 0.5) * 0.04); ctx.scale(appear, appear);
    ctx.fillStyle = '#121018'; roundRect(ctx, -tw / 2 + 5, -27, tw, 54, 14); ctx.fill();
    ctx.fillStyle = sp.color; roundRect(ctx, -tw / 2, -32, tw, 54, 14); ctx.fill();
    ctx.fillStyle = sp.ink; ctx.textAlign = 'center'; ctx.fillText(sp.name, 0, -4);
    ctx.restore();
    ctx.font = `${size}px ${FONT}`;
  }
  rows.forEach((row, r) => {
    const rw = row.length ? row[row.length - 1].x + row[row.length - 1].width : 0;
    const x0 = 540 - rw / 2, ry = top + r * lh;
    for (const w of row) {
      const active = t >= w.a && t < w.b, said = t >= w.b;
      const pop = active ? 1 + 0.06 * overshoot(clamp((t - w.a) / 0.12)) : 1;
      const cx = x0 + w.x + w.width / 2;
      ctx.save();
      ctx.translate(cx, ry); ctx.scale(pop * appear, pop * appear);
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#100c14'; ctx.lineWidth = 15;
      ctx.strokeText(w.w, 0, 4);
      ctx.fillStyle = active ? sp.color : said ? '#ffffff' : 'rgba(255,255,255,0.88)';
      if (active && l.who === 'blas') ctx.fillStyle = '#9fe3ff';
      ctx.fillText(w.w, 0, 0);
      ctx.restore();
    }
  });
  ctx.restore();
}

/** Progress bar along the top, drawn like a crayon line. */
export function drawProgress(ctx: CanvasRenderingContext2D, u: number): void {
  ctx.save(); screenSpace(ctx);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, 1080, 16);
  const g = ctx.createLinearGradient(0, 0, 1080, 0);
  ['#e63946', '#f4a51c', '#ffd23a', '#3fb950', '#2f7de1', '#8f4bd6'].forEach((c, k) => g.addColorStop(k / 5, c));
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1080 * clamp(u), 16);
  ctx.restore();
}

/** Title ribbon: a strip of torn yellow paper with the question of the episode. */
export function drawRibbon(ctx: CanvasRenderingContext2D, t: number, text: string): void {
  ctx.save(); screenSpace(ctx);
  const drop = overshoot(clamp(t / 0.45)), y = 150 - (1 - drop) * 200;
  ctx.translate(540, y); ctx.rotate(-0.025);
  ctx.font = `50px ${FONT}`;
  const w = Math.min(1040, ctx.measureText(text).width + 70);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ribbonPath(ctx, w, 8); ctx.fill();
  ctx.fillStyle = '#ffe14a';
  ribbonPath(ctx, w, 0); ctx.fill();
  ctx.fillStyle = '#16110a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 2);
  ctx.restore();
}

function ribbonPath(ctx: CanvasRenderingContext2D, w: number, off: number): void {
  ctx.beginPath();
  const h = 44;
  ctx.moveTo(-w / 2 - 30 + off, -h + off);
  for (let k = 0; k <= 20; k++) ctx.lineTo(-w / 2 + (k / 20) * w + off, -h - (k % 2) * 4 + off);
  ctx.lineTo(w / 2 + 30 + off, -h + off); ctx.lineTo(w / 2 + 10 + off, off); ctx.lineTo(w / 2 + 30 + off, h + off);
  for (let k = 20; k >= 0; k--) ctx.lineTo(-w / 2 + (k / 20) * w + off, h + (k % 2) * 4 + off);
  ctx.lineTo(-w / 2 - 30 + off, h + off); ctx.lineTo(-w / 2 - 10 + off, off);
  ctx.closePath();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
}
