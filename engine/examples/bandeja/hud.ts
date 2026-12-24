import { frameSize, screenSpace } from '../../src';

export interface Line { who: string; text: string; mode?: string; at: number; dur: number }

const NAMES: Record<string, [string, string]> = {
  peli: ['PELI', 'peladilla, óleo sobre azúcar'],
  duro: ['DON DURO', 'turrón duro, c. 1987'],
  yema: ['DOÑA YEMA', 'turrón de yema tostada'],
  polvo: ['EL POLVORÓN', 'escuela desconocida, 2019'],
  cunado: ['EL CUÑADO', 'fuera de cuadro'],
  narrador: ['', ''],
};

function words(text: string): string[] { return text.split(/\s+/).filter(Boolean); }

/** Word-by-word karaoke: each word gets time in proportion to its length. */
function activeWord(l: Line, t: number): number {
  const ws = words(l.text), total = ws.reduce((s, w) => s + w.length + 2, 0);
  const u = (t - l.at) / l.dur * total;
  let acc = 0;
  for (let i = 0; i < ws.length; i++) { acc += ws[i].length + 2; if (u < acc) return i; }
  return ws.length - 1;
}

function wrap(g: CanvasRenderingContext2D, ws: string[], max: number): number[][] {
  const rows: number[][] = [[]];
  let width = 0;
  const space = g.measureText(' ').width;
  ws.forEach((w, i) => {
    const ww = g.measureText(w).width;
    if (rows[rows.length - 1].length && width + space + ww > max) { rows.push([]); width = 0; }
    width += (rows[rows.length - 1].length ? space : 0) + ww;
    rows[rows.length - 1].push(i);
  });
  return rows;
}

/** Big subtitles with the active word in gold leaf, and a brass museum label for who speaks. */
export function subtitles(ctx: CanvasRenderingContext2D, lines: Line[], t: number, y0: number): void {
  const l = lines.find(k => t >= k.at - 0.05 && t < k.at + k.dur + 0.25);
  if (!l) return;
  const { width: W } = frameSize(ctx);
  ctx.save();
  screenSpace(ctx);
  const whisper = l.mode === 'whisper', shout = l.mode === 'shout';
  const size = shout ? 98 : 90;
  const font = `${whisper ? 'italic ' : ''}700 ${size}px "Crimson Text", Cardo, serif`;
  ctx.font = font;
  const ws = words(l.text), rows = wrap(ctx, ws, W - 230), active = activeWord(l, t);
  const pop = Math.min(1, (t - l.at + 0.05) / 0.18);
  const lh = size * 1.02;
  const top = y0 - ((rows.length - 1) * lh) / 2;
  const space = ctx.measureText(' ').width + size * 0.14;
  // speaker plaque
  const name = NAMES[l.who] ?? [l.who.toUpperCase(), ''];
  if (name[0]) {
    const py = top - size * 1.05;
    ctx.font = '700 42px Cardo, serif';
    const nw = ctx.measureText(name[0]).width;
    ctx.font = 'italic 26px Cardo, serif';
    const sw = ctx.measureText(name[1]).width;
    const bw = Math.max(nw, sw) + 64, bh = 86, bx = W / 2 - bw / 2;
    const gr = ctx.createLinearGradient(0, py - bh / 2, 0, py + bh / 2);
    gr.addColorStop(0, '#f3d98a'); gr.addColorStop(0.45, '#c9a046'); gr.addColorStop(1, '#8a6420');
    ctx.globalAlpha = pop;
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
    ctx.fillStyle = gr; ctx.fillRect(bx, py - bh / 2, bw, bh);
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(70, 40, 5, 0.8)'; ctx.lineWidth = 2; ctx.strokeRect(bx + 6, py - bh / 2 + 6, bw - 12, bh - 12);
    for (const sx of [bx + 14, bx + bw - 14]) { ctx.fillStyle = '#6a4a12'; ctx.beginPath(); ctx.arc(sx, py, 4, 0, Math.PI * 2); ctx.fill(); }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#3a2204'; ctx.font = '700 42px Cardo, serif'; ctx.fillText(name[0], W / 2, py + 4);
    ctx.font = 'italic 24px Cardo, serif'; ctx.fillStyle = '#4a3008'; ctx.fillText(name[1], W / 2, py + 32);
    ctx.globalAlpha = 1;
  }
  ctx.font = font;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  rows.forEach((row, r) => {
    const rw = row.reduce((s, i, k) => s + ctx.measureText(ws[i]).width + (k ? space : 0), 0);
    let x = W / 2 - rw / 2;
    const y = top + r * lh;
    for (const i of row) {
      const w = ctx.measureText(ws[i]).width, on = i === active, past = i < active;
      const sc = on ? 1.07 : 1;
      const jx = shout ? Math.sin(t * 47 + i) * 3 : 0, jy = shout ? Math.cos(t * 41 + i * 2) * 3 : 0;
      ctx.save();
      ctx.translate(x + w / 2 + jx, y + jy);
      ctx.scale(sc * (0.8 + 0.2 * pop), sc * (0.8 + 0.2 * pop));
      ctx.lineJoin = 'round';
      ctx.lineWidth = 15; ctx.strokeStyle = '#1a0d05';
      ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 5;
      ctx.strokeText(ws[i], -w / 2, 0);
      ctx.shadowColor = 'transparent';
      if (on) {
        const gg = ctx.createLinearGradient(0, -size / 2, 0, size / 2);
        gg.addColorStop(0, '#fff2b0'); gg.addColorStop(0.5, '#f2c043'); gg.addColorStop(1, '#c4861c');
        ctx.fillStyle = gg;
      } else ctx.fillStyle = past ? '#fff4dc' : '#e9dcc0';
      ctx.fillText(ws[i], -w / 2, 0);
      ctx.restore();
      x += w + space;
    }
  });
  ctx.restore();
}

/**
 * The title on a painted banderole (a Baroque filacteria) that unfurls from the center.
 * `u` 0…1 is how far it has unrolled.
 */
export function banderole(ctx: CanvasRenderingContext2D, title: string, u: number, t: number): void {
  if (u <= 0) return;
  const { width: W } = frameSize(ctx);
  ctx.save();
  screenSpace(ctx);
  const cy = 205, half = (W / 2 - 70) * Math.min(1, u), h = 168;
  const wave = (x: number): number => Math.sin(x * 0.012 + t * 1.3) * 6;
  // folded tails
  for (const side of [-1, 1]) {
    const ex = W / 2 + side * half;
    ctx.fillStyle = '#7a1418';
    ctx.beginPath();
    ctx.moveTo(ex - side * 10, cy - h * 0.32 + wave(ex) + 26);
    ctx.lineTo(ex + side * 46, cy - h * 0.32 + wave(ex) + 30);
    ctx.lineTo(ex + side * 26, cy + 4 + wave(ex) + 30);
    ctx.lineTo(ex + side * 46, cy + h * 0.38 + wave(ex) + 30);
    ctx.lineTo(ex - side * 10, cy + h * 0.38 + wave(ex) + 26);
    ctx.closePath(); ctx.fill();
  }
  // band
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 8;
  ctx.beginPath();
  const n = 24;
  for (let i = 0; i <= n; i++) { const x = W / 2 - half + (i / n) * half * 2; ctx.lineTo(x, cy - h / 2 + wave(x)); }
  for (let i = n; i >= 0; i--) { const x = W / 2 - half + (i / n) * half * 2; ctx.lineTo(x, cy + h / 2 + wave(x)); }
  ctx.closePath();
  const gr = ctx.createLinearGradient(0, cy - h / 2, 0, cy + h / 2);
  gr.addColorStop(0, '#f5e6c4'); gr.addColorStop(0.5, '#e9d4a6'); gr.addColorStop(1, '#bfa070');
  ctx.fillStyle = gr; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.save(); ctx.clip();
  ctx.strokeStyle = 'rgba(140, 26, 26, 0.85)'; ctx.lineWidth = 3;
  for (const off of [-h / 2 + 12, h / 2 - 12]) {
    ctx.beginPath();
    for (let i = 0; i <= n; i++) { const x = W / 2 - half + (i / n) * half * 2; ctx.lineTo(x, cy + off + wave(x)); }
    ctx.stroke();
  }
  ctx.globalAlpha = Math.min(1, Math.max(0, (u - 0.7) / 0.3));
  ctx.fillStyle = '#5e0f12';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '700 56px Cardo, serif';
  const ws = title.split(' '), rows = wrap(ctx, ws, half * 2 - 70);
  rows.forEach((row, r) => {
    const s = row.map(i => ws[i]).join(' ');
    const y = cy + (r - (rows.length - 1) / 2) * 62;
    ctx.fillText(s, W / 2, y + wave(W / 2));
  });
  ctx.restore();
  ctx.restore();
}

/** Progress as a gilded rod with a burning wick at its tip. */
export function progress(ctx: CanvasRenderingContext2D, u: number, t: number): void {
  const { width: W } = frameSize(ctx);
  ctx.save();
  screenSpace(ctx);
  const x0 = 70, x1 = W - 70, y = 58, x = x0 + (x1 - x0) * Math.min(1, u);
  ctx.fillStyle = 'rgba(20, 10, 4, 0.7)'; ctx.fillRect(x0, y - 7, x1 - x0, 14);
  const gr = ctx.createLinearGradient(0, y - 7, 0, y + 7);
  gr.addColorStop(0, '#fff0b0'); gr.addColorStop(0.5, '#d8a53a'); gr.addColorStop(1, '#7a5212');
  ctx.fillStyle = gr; ctx.fillRect(x0, y - 7, x - x0, 14);
  const fl = 1 + Math.sin(t * 23) * 0.12 + Math.sin(t * 37) * 0.08;
  const glow = ctx.createRadialGradient(x, y - 12, 2, x, y - 12, 46);
  glow.addColorStop(0, 'rgba(255, 210, 120, 0.8)'); glow.addColorStop(1, 'rgba(255, 150, 40, 0)');
  ctx.fillStyle = glow; ctx.fillRect(x - 50, y - 60, 100, 100);
  ctx.fillStyle = '#ffd36a';
  ctx.beginPath(); ctx.moveTo(x, y - 40 * fl); ctx.quadraticCurveTo(x + 12, y - 12, x, y - 2); ctx.quadraticCurveTo(x - 12, y - 12, x, y - 40 * fl); ctx.fill();
  ctx.fillStyle = '#fff7df';
  ctx.beginPath(); ctx.ellipse(x, y - 12, 4, 9 * fl, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/** A carved, gilded picture frame around the whole film. */
export function frame(ctx: CanvasRenderingContext2D): void {
  const { width: W, height: H } = frameSize(ctx);
  ctx.save();
  screenSpace(ctx);
  const b = 26;
  const gr = (x0: number, y0: number, x1: number, y1: number): CanvasGradient => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, '#5a3a0c'); g.addColorStop(0.35, '#e8c56a'); g.addColorStop(0.55, '#fff0b8'); g.addColorStop(0.75, '#b8862e'); g.addColorStop(1, '#4a2e08');
    return g;
  };
  ctx.fillStyle = gr(0, 0, b, 0); ctx.fillRect(0, 0, b, H);
  ctx.fillStyle = gr(W, 0, W - b, 0); ctx.fillRect(W - b, 0, b, H);
  ctx.fillStyle = gr(0, 0, 0, b); ctx.fillRect(0, 0, W, b);
  ctx.fillStyle = gr(0, H, 0, H - b); ctx.fillRect(0, H - b, W, b);
  ctx.strokeStyle = 'rgba(40, 20, 2, 0.8)'; ctx.lineWidth = 3; ctx.strokeRect(b, b, W - 2 * b, H - 2 * b);
  // beads
  ctx.fillStyle = 'rgba(255, 236, 170, 0.55)';
  for (let x = 20; x < W; x += 22) { ctx.beginPath(); ctx.arc(x, b - 7, 3, 0, Math.PI * 2); ctx.arc(x, H - b + 7, 3, 0, Math.PI * 2); ctx.fill(); }
  for (let y = 20; y < H; y += 22) { ctx.beginPath(); ctx.arc(b - 7, y, 3, 0, Math.PI * 2); ctx.arc(W - b + 7, y, 3, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

/** The closing question on a museum card. */
export function question(ctx: CanvasRenderingContext2D, text: string, u: number): void {
  if (u <= 0) return;
  const { width: W } = frameSize(ctx);
  ctx.save();
  screenSpace(ctx);
  ctx.globalAlpha = Math.min(1, u);
  const y = 1130 - (1 - Math.min(1, u)) * 40;
  ctx.font = '700 70px "Crimson Text", serif';
  const ws = text.split(' '), rows = wrap(ctx, ws, W - 260);
  const bh = rows.length * 78 + 80, bw = W - 180;
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#f3e7cc'; ctx.fillRect(W / 2 - bw / 2, y - bh / 2, bw, bh);
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#8a1a1e'; ctx.lineWidth = 4; ctx.strokeRect(W / 2 - bw / 2 + 14, y - bh / 2 + 14, bw - 28, bh - 28);
  ctx.fillStyle = '#3a1406'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  rows.forEach((row, r) => ctx.fillText(row.map(i => ws[i]).join(' '), W / 2, y + (r - (rows.length - 1) / 2) * 78));
  ctx.restore();
}
