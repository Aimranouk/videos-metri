import { type Paper, clamp, overshoot, screenSpace } from '../../src';

export interface Line { who: string; text: string; mode?: string; at: number; dur: number }

const W = 1080;
const SUB = '"Anton", "Archivo Black", sans-serif';

export const TAGS: Record<string, { name: string; color: string; ink: string }> = {
  pili: { name: 'PILI · PEÓN', color: '#c8323f', ink: '#fff3e0' },
  torre: { name: 'DOÑA TORRE', color: '#8e2a36', ink: '#fff3e0' },
  caballo: { name: 'EL CABALLO', color: '#c98a2e', ink: '#24130a' },
  rey: { name: 'EL REY', color: '#d8a93c', ink: '#24130a' },
  reina: { name: 'LA REINA', color: '#f4e6c8', ink: '#5a1420' },
  narrador: { name: 'NARRADOR', color: '#1f5a40', ink: '#fff3e0' },
};

interface Chunk { words: { w: string; a: number; b: number }[]; a: number; b: number }

/** Split each line into chunks of a few words, with a time per word proportional to its length. */
export function chunkLines(lines: readonly Line[]): Chunk[][] {
  return lines.map(l => {
    const words = l.text.split(/\s+/).filter(Boolean);
    const weight = words.map(w => w.replace(/[¡!¿?.,…]/g, '').length + 2);
    const total = weight.reduce((s, x) => s + x, 0);
    let t = l.at;
    const timed = words.map((w, i) => { const d = (weight[i] / total) * l.dur; const o = { w, a: t, b: t + d }; t += d; return o; });
    const chunks: Chunk[] = [];
    let cur: typeof timed = [], len = 0;
    for (const w of timed) {
      if (cur.length && (len + w.w.length > 15 || cur.length >= 3)) { chunks.push({ words: cur, a: cur[0].a, b: cur[cur.length - 1].b }); cur = []; len = 0; }
      cur.push(w); len += w.w.length + 1;
    }
    if (cur.length) chunks.push({ words: cur, a: cur[0].a, b: cur[cur.length - 1].b });
    return chunks;
  });
}

/** Big subtitles with the active word highlighted, a speaker tag, the title ribbon and the progress bar. */
export function drawHud(paper: Paper, t: number, lines: readonly Line[], chunks: Chunk[][], duration: number, title: string[]): void {
  const ctx = paper.context;
  screenSpace(ctx);
  // progress bar
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, W, 16);
  ctx.fillStyle = '#ffbd3a';
  ctx.fillRect(0, 0, W * clamp(t / duration), 16);

  // title ribbon, cut paper, slightly tilted
  const drop = overshoot(clamp(t / 0.45));
  ctx.save();
  ctx.translate(W / 2, 40 + 108 * drop - 108 + 80);
  ctx.rotate(-0.025);
  paper.piece([{ x: -470, y: -66 }, { x: 470, y: -66 }, { x: 448, y: 0 }, { x: 470, y: 66 }, { x: -470, y: 66 }, { x: -448, y: 0 }], '#8e2430', { seed: 700, tear: 1.6, shadow: 10, rim: { color: 'rgba(255,220,180,0.5)', width: 3 } });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `58px ${SUB}`;
  ctx.fillStyle = '#ffe9c2';
  ctx.fillText(title[0], 0, -24);
  ctx.fillStyle = '#ffbd3a';
  ctx.fillText(title[1], 0, 32);
  ctx.restore();

  // current chunk
  let li = -1;
  for (let i = 0; i < lines.length; i++) if (t >= lines[i].at - 0.05 && t <= lines[i].at + lines[i].dur + (lines[i + 1] ? Math.min(0.25, lines[i + 1].at - lines[i].at - lines[i].dur) : 1.6)) li = i;
  if (li < 0) return;
  const line = lines[li], cs = chunks[li];
  let ci = 0;
  for (let j = 0; j < cs.length; j++) if (t >= cs[j].a - 0.02) ci = j;
  const chunk = cs[ci];
  const pop = overshoot(clamp((t - chunk.a + 0.04) / 0.18), 2.2);
  const shout = line.mode === 'shout', whisper = line.mode === 'whisper';
  const baseY = 1560;
  const size = shout ? 118 : 108;
  ctx.save();
  ctx.font = `${size}px ${SUB}`;
  ctx.textBaseline = 'alphabetic';
  const words = chunk.words.map(w => w.w.toUpperCase());
  const space = size * 0.24;
  const widths = words.map(w => ctx.measureText(w).width);
  // wrap into up to two rows within 980 px
  const rows: number[][] = [[]];
  let rw = 0;
  words.forEach((_, i) => {
    if (rows[rows.length - 1].length && rw + widths[i] > 980) { rows.push([]); rw = 0; }
    rows[rows.length - 1].push(i); rw += widths[i] + space;
  });
  const rowH = size * 1.02;
  const y0 = baseY - ((rows.length - 1) * rowH) / 2;
  // speaker tag
  const tag = TAGS[line.who] ?? TAGS.narrador;
  ctx.save();
  ctx.font = `40px ${SUB}`;
  const tw = ctx.measureText(tag.name).width + 44;
  const ty = y0 - size * 0.9 - 34;
  ctx.translate(W / 2, ty);
  ctx.rotate(0.02);
  paper.piece([{ x: -tw / 2, y: -30 }, { x: tw / 2, y: -30 }, { x: tw / 2 + 10, y: 30 }, { x: -tw / 2 - 6, y: 30 }], tag.color, { seed: 710 + li, tear: 1.2, shadow: 8 });
  ctx.fillStyle = tag.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tag.name, 0, 2);
  ctx.restore();

  rows.forEach((row, r) => {
    const total = row.reduce((s, i) => s + widths[i], 0) + space * (row.length - 1);
    let x = W / 2 - total / 2;
    const y = y0 + r * rowH;
    for (const i of row) {
      const w = chunk.words[i];
      const active = t >= w.a - 0.03 && t < w.b + 0.02;
      const s = (active ? 1.1 : 1) * (0.7 + 0.3 * pop);
      const cx = x + widths[i] / 2;
      ctx.save();
      ctx.translate(cx, y + (shout ? Math.sin(t * 60 + i) * 3 : 0));
      ctx.scale(s, s);
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 16;
      ctx.strokeStyle = '#1a0d08';
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowOffsetY = 8;
      ctx.shadowBlur = 0;
      ctx.strokeText(words[i], 0, 0);
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = active ? '#ffbd3a' : whisper ? '#e8dcc6' : '#ffffff';
      ctx.fillText(words[i], 0, 0);
      ctx.restore();
      x += widths[i] + space;
    }
  });
  ctx.restore();
}
