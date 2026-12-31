import { type Paper, type V, clamp, overshoot, screenSpace } from '../../src';

export interface Line { who: string; mode?: string; text: string; at: number; dur: number }

export const COLORS: Record<string, string> = {
  gotita: '#4aa3ff', copo: '#b9a6ec', rayo: '#ffd23f', nubarron: '#9aa6ba', sol: '#ff9a1f', narrador: '#e8327c',
};
export const NAMES: Record<string, string> = {
  gotita: 'GOTITA', copo: 'DOÑA COPO', rayo: 'RAYITO', nubarron: 'DON NUBARRÓN', sol: 'LA SOL', narrador: 'EL HOMBRE DEL TIEMPO',
};

interface Word { w: string; a: number; b: number }
interface Chunk { words: Word[]; a: number; b: number; line: number }

/** Splits every line into chunks of up to three words, each word timed by its length. */
export function chunks(lines: Line[]): Chunk[] {
  const out: Chunk[] = [];
  lines.forEach((l, li) => {
    const ws = l.text.replace(/\s+/g, ' ').trim().split(' ');
    const weight = ws.map(w => w.replace(/[¡!¿?.,…]/g, '').length + 2);
    const total = weight.reduce((s, x) => s + x, 0);
    let acc = 0;
    const timed: Word[] = ws.map((w, i) => {
      const a = l.at + (acc / total) * l.dur; acc += weight[i];
      return { w: w.toUpperCase(), a, b: l.at + (acc / total) * l.dur };
    });
    let cur: Word[] = [];
    const flush = () => { if (cur.length) out.push({ words: cur, a: cur[0].a, b: cur[cur.length - 1].b, line: li }); cur = []; };
    for (const w of timed) {
      const len = cur.reduce((s, x) => s + x.w.length + 1, 0) + w.w.length;
      if (cur.length >= 3 || (cur.length && len > 17)) flush();
      cur.push(w);
      if (/[.!?…]$/.test(w.w) && cur.length >= 2) flush();
    }
    flush();
  });
  return out;
}

/** Big karaoke subtitles: the active word pops in yellow; a name tag in the speaker's color. */
export function drawSubtitles(g: CanvasRenderingContext2D, lines: Line[], cs: Chunk[], t: number, y: number): void {
  let c: Chunk | null = null;
  for (const k of cs) if (t >= k.a - 0.05) c = k;
  if (!c) return;
  const l = lines[c.line];
  const next = cs[cs.indexOf(c) + 1];
  const end = next ? Math.min(next.a, c.b + 0.6) : c.b + 1.2;
  if (t > end) return;
  const appear = overshoot(clamp((t - c.a + 0.05) / 0.18));
  screenSpace(g);
  g.save();
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  const size = 104;
  g.font = `800 ${size}px Montserrat`;
  const space = g.measureText(' ').width * 1.7;
  const widths = c.words.map(w => g.measureText(w.w).width);
  let total = widths.reduce((s, x) => s + x, 0) + space * (c.words.length - 1);
  const fit = Math.min(1, 980 / total);
  total *= fit;
  g.translate(540, y);
  g.scale(appear * fit, appear * fit);
  let x = -total / fit / 2;
  g.lineJoin = 'round';
  c.words.forEach((w, i) => {
    const active = t >= w.a && t < w.b + 0.04;
    const done = t >= w.b;
    g.save();
    g.translate(x + widths[i] / 2, 0);
    if (active) g.scale(1.12, 1.12);
    g.strokeStyle = '#120a2a';
    g.lineWidth = 22;
    g.strokeText(w.w, -widths[i] / 2, 6);
    g.fillStyle = active ? '#ffd23f' : done ? '#ffffff' : 'rgba(255,255,255,0.92)';
    g.fillText(w.w, -widths[i] / 2, 6);
    g.restore();
    x += widths[i] + space;
  });
  g.restore();

  // speaker tag
  const name = NAMES[l.who] ?? l.who.toUpperCase();
  screenSpace(g);
  g.save();
  g.font = '800 38px Montserrat';
  const tw = g.measureText(name).width + 48;
  g.translate(540, y - 112);
  g.rotate(-0.02);
  g.fillStyle = '#120a2a';
  g.beginPath(); g.roundRect(-tw / 2 + 5, -27 + 6, tw, 56, 28); g.fill();
  g.fillStyle = COLORS[l.who] ?? '#fff';
  g.beginPath(); g.roundRect(-tw / 2, -27, tw, 56, 28); g.fill();
  g.fillStyle = l.who === 'rayo' || l.who === 'sol' ? '#120a2a' : '#ffffff';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(name, 0, 3);
  g.restore();
}

/** Progress bar on the very top edge. */
export function drawProgress(g: CanvasRenderingContext2D, u: number): void {
  screenSpace(g);
  g.fillStyle = 'rgba(10, 6, 30, 0.55)';
  g.fillRect(0, 0, 1080, 16);
  g.fillStyle = '#ffd23f';
  g.fillRect(0, 0, 1080 * clamp(u), 16);
  g.fillStyle = '#e8327c';
  g.fillRect(1080 * clamp(u) - 8, 0, 8, 16);
}

/** The title ribbon (a strip of magenta paper) and the broadcast chips under it. */
export function drawTitle(paper: Paper, t: number): void {
  const g = paper.context;
  screenSpace(g);
  const wob = Math.sin(t * 1.3) * 0.006;
  g.save();
  g.translate(540, 172);
  g.rotate(-0.025 + wob);
  paper.sheet({ shadow: 16, rim: { color: 'rgba(255,200,230,0.9)', width: 3 }, shade: { color: 'rgba(80,0,40,0.3)', width: 10 } }, () => {
    paper.piece([{ x: -530, y: -98 }, { x: 530, y: -108 }, { x: 545, y: 96 }, { x: -540, y: 104 }], '#e8327c', { seed: 900, tear: 2.5 });
    paper.inside(() => {
      paper.piece([{ x: -560, y: 60 }, { x: 560, y: 52 }, { x: 560, y: 130 }, { x: -560, y: 130 }], 'rgba(120,0,60,0.25)', { seed: 901, tear: 2 });
    });
  });
  g.font = '800 62px Montserrat';
  g.textAlign = 'center';
  g.lineJoin = 'round';
  g.strokeStyle = '#5a0a32'; g.lineWidth = 10;
  g.strokeText('¡EL SOL LLEVA 3 DÍAS', 0, -22);
  g.fillStyle = '#ffffff';
  g.fillText('¡EL SOL LLEVA 3 DÍAS', 0, -22);
  g.font = '800 84px Montserrat';
  g.strokeText('SIN SALIR!', 0, 66);
  g.fillStyle = '#ffd23f';
  g.fillText('SIN SALIR!', 0, 66);
  g.restore();

  // broadcast chips
  screenSpace(g);
  g.save();
  g.translate(40, 312);
  const live = Math.sin(t * 6) > -0.3;
  g.fillStyle = '#d7263d';
  g.beginPath(); g.roundRect(0, -26, 196, 52, 12); g.fill();
  g.fillStyle = live ? '#ffffff' : 'rgba(255,255,255,0.35)';
  g.beginPath(); g.arc(28, 0, 10, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff';
  g.font = '800 30px Montserrat'; g.textBaseline = 'middle';
  g.fillText('DIRECTO', 48, 2);
  g.fillStyle = 'rgba(10, 20, 60, 0.85)';
  g.beginPath(); g.roundRect(206, -26, 360, 52, 12); g.fill();
  g.fillStyle = '#ffd23f';
  g.fillText('EL TIEMPO', 226, 2);
  g.fillStyle = '#ffffff';
  g.font = '500 30px Montserrat';
  g.fillText('· 31 DIC', 410, 2);
  g.restore();
}

/** The New Year forecast card that drops in at the end. */
export function drawCard(paper: Paper, u: number, t: number): void {
  if (u <= 0) return;
  const g = paper.context;
  screenSpace(g);
  const k = overshoot(clamp(u));
  g.save();
  g.translate(540, 520 - (1 - k) * 500);
  g.rotate(0.02 + Math.sin(t * 1.7) * 0.008);
  paper.sheet({ shadow: 22, rim: { color: 'rgba(255,255,255,0.9)', width: 3 }, shade: { color: 'rgba(10,20,60,0.25)', width: 12 } }, () => {
    paper.piece([{ x: -440, y: -150 }, { x: 440, y: -158 }, { x: 446, y: 150 }, { x: -446, y: 158 }], '#fbf7ec', { seed: 950, tear: 2 });
    paper.inside(() => {
      paper.piece([{ x: -460, y: -170 }, { x: 460, y: -170 }, { x: 460, y: -66 }, { x: -460, y: -62 }], '#123067', { seed: 951, tear: 2 });
    });
  });
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '800 50px Montserrat';
  g.fillStyle = '#ffd23f';
  g.fillText('PREVISIÓN AÑO NUEVO', 0, -110);
  g.font = '800 58px Montserrat';
  g.fillStyle = '#123067';
  g.fillText('NUBLADO', 40, -10);
  g.fillStyle = '#8d97a8';
  for (const [x, y, r] of [[-200, -6, 26], [-172, -24, 30], [-142, -6, 24], [-172, 4, 22]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#e8327c';
  g.fillText('NEVADAS DE AMOR', 46, 88);
  heartPath(g, { x: -290, y: 88 }, 28);
  g.fill();
  g.restore();
}

function heartPath(g: CanvasRenderingContext2D, c: V, r: number): void {
  g.beginPath();
  g.moveTo(c.x, c.y + r * 0.9);
  g.bezierCurveTo(c.x - r * 1.4, c.y - r * 0.1, c.x - r * 0.7, c.y - r * 1.2, c.x, c.y - r * 0.45);
  g.bezierCurveTo(c.x + r * 0.7, c.y - r * 1.2, c.x + r * 1.4, c.y - r * 0.1, c.x, c.y + r * 0.9);
}

/** A comic bubble on the board: rounded for talk, a jagged burst for shouts. */
export function drawBubble(paper: Paper, text: string, at: V, from: V, u: number, burst: boolean, seed: number, lens: number): void {
  if (u <= 0) return;
  const g = paper.context;
  g.save();
  g.font = '800 46px Montserrat';
  const w = g.measureText(text).width + 60, h = 84;
  g.restore();
  const k = overshoot(clamp(u), 2.2);
  g.save();
  g.translate(at.x, at.y);
  g.scale(k, k);
  g.rotate((seed % 3 - 1) * 0.05);
  paper.sheet({ shadow: 10, rim: { color: 'rgba(255,255,255,0.9)', width: 2.5 * lens }, shade: { color: 'rgba(20,20,60,0.18)', width: 7 * lens } }, () => {
    if (burst) {
      const pts: V[] = [];
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2, r = i % 2 ? 1 : 1.28;
        pts.push({ x: Math.cos(a) * (w / 2 + 18) * r, y: Math.sin(a) * (h / 2 + 16) * r });
      }
      paper.piece(pts, '#ffe14a', { seed, tear: 1 });
    } else {
      const pts: V[] = [];
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        pts.push({ x: Math.cos(a) * (w / 2 + 14), y: Math.sin(a) * (h / 2 + 8) });
      }
      paper.piece(pts, '#ffffff', { seed, tear: 1 });
    }
    const d = { x: from.x - at.x, y: from.y - at.y }, L = Math.hypot(d.x, d.y) || 1;
    const dir = { x: d.x / L, y: d.y / L }, n = { x: -dir.y, y: dir.x };
    const base = { x: dir.x * h * 0.3, y: dir.y * h * 0.3 };
    const tip = { x: dir.x * Math.min(L * 0.75 / k, h * 1.25), y: dir.y * Math.min(L * 0.75 / k, h * 1.25) };
    paper.piece([{ x: base.x + n.x * 22, y: base.y + n.y * 22 }, tip, { x: base.x - n.x * 22, y: base.y - n.y * 22 }], burst ? '#ffe14a' : '#ffffff', { seed: seed + 1, tear: 0.6 });
  });
  g.font = '800 46px Montserrat';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = burst ? '#c4102f' : '#123067';
  g.fillText(text, 0, 4);
  g.restore();
}
