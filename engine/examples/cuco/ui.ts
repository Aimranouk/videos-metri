import { type V, clamp, envelope, lerp, overshoot, ramp } from '../../src';
import type { CucoScene } from './main';
import { BURST, DURATION, HORNS_ON, LINES, NOON, SPIN, at, end, subtitleLine, words } from './story';

const W = 1080;
const INK = '#2a1206', CREAM = '#fff4dc', RED = '#c8102e', GOLD = '#f2b630', GREEN = '#4f8a35';

const NAMES: Record<string, [string, string]> = {
  cuqui: ['CUQUI · EL CUCO', '#8d5a32'],
  hora: ['DOÑA HORA', '#c8102e'],
  minutero: ['DON MINUTERO', '#2f6b3f'],
  seis: ['LA SEIS', '#7a3fa0'],
  doce: ['DON DOCE', '#2f5fa8'],
  narrador: ['EL RELOJ', '#5a3720'],
};

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y);
  c.closePath();
}

/** A plank of lime wood with grain, as tags and the title sign are cut from. */
function plank(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, seed: number, fill = '#e2b77c'): void {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 18; c.shadowOffsetY = 8;
  roundRect(c, x, y, w, h, r); c.fillStyle = fill; c.fill();
  c.restore();
  c.save();
  roundRect(c, x, y, w, h, r); c.clip();
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(255,240,200,0.35)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(90,40,0,0.25)');
  c.fillStyle = g; c.fillRect(x, y, w, h);
  c.strokeStyle = 'rgba(120,70,25,0.28)'; c.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const yy = y + ((i + 0.5) / 7) * h, k = Math.sin(seed * 3.1 + i * 1.7) * 6;
    c.beginPath(); c.moveTo(x, yy); c.bezierCurveTo(x + w * 0.3, yy + k, x + w * 0.6, yy - k, x + w, yy + k * 0.5); c.stroke();
  }
  c.restore();
  c.save(); roundRect(c, x + 1, y + 1, w - 2, h - 2, r); c.strokeStyle = 'rgba(255,245,220,0.55)'; c.lineWidth = 2; c.stroke(); c.restore();
}

function title(c: CanvasRenderingContext2D, t: number): void {
  const u = overshoot(clamp((t - 0.25) / 0.6), 1.4), sway = Math.sin(t * 1.7) * 0.012;
  if (u <= 0) return;
  const cx = W / 2, top = lerp(-220, 46, u), w = 800, h = 150;
  c.save();
  c.strokeStyle = '#3a2412'; c.lineWidth = 4;
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(cx + s * 300, -10); c.lineTo(cx + s * 300 - sway * 300, top + 12); c.stroke(); }
  c.translate(cx, top + h / 2); c.rotate(sway); c.translate(-cx, -(top + h / 2));
  plank(c, cx - w / 2, top, w, h, 22, 1);
  c.save(); roundRect(c, cx - w / 2 + 12, top + 12, w - 24, h - 24, 14); c.strokeStyle = RED; c.lineWidth = 5; c.stroke(); c.restore();
  for (const s of [-1, 1]) {
    c.fillStyle = '#6b4b2a'; c.beginPath(); c.arc(cx + s * 300, top + 14, 7, 0, Math.PI * 2); c.fill();
    // painted edelweiss at the ends
    const fx = cx + s * (w / 2 - 52), fy = top + h / 2;
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; c.fillStyle = '#fffaf0'; c.beginPath(); c.ellipse(fx + Math.cos(a) * 13, fy + Math.sin(a) * 13, 11, 6, a, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = GOLD; c.beginPath(); c.arc(fx, fy, 7, 0, Math.PI * 2); c.fill();
  }
  c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  c.font = 'italic 700 40px Gelasio'; c.fillStyle = '#4a2410';
  c.fillText('EL MINUTERO TIENE', cx, top + 62);
  c.font = 'italic 700 64px Gelasio'; c.fillStyle = RED;
  c.lineWidth = 3; c.strokeStyle = '#5a0a14'; c.strokeText('¡12 AMANTES!', cx, top + 124); c.fillText('¡12 AMANTES!', cx, top + 124);
  c.restore();
}

function progress(c: CanvasRenderingContext2D, t: number): void {
  const x0 = 24, x1 = W - 24, y = 14, h = 18, u = clamp(t / DURATION);
  c.save();
  roundRect(c, x0, y, x1 - x0, h, 9); c.fillStyle = '#2c180c'; c.fill();
  roundRect(c, x0, y, Math.max(18, (x1 - x0) * u), h, 9); c.fillStyle = RED; c.fill();
  c.save(); roundRect(c, x0, y, (x1 - x0) * u, h, 9); c.clip();
  c.fillStyle = 'rgba(255,250,240,0.85)';
  for (let x = x0 + 14; x < x1; x += 34) { c.beginPath(); c.arc(x, y + h / 2, 3, 0, Math.PI * 2); c.fill(); }
  c.restore();
  const mx = x0 + (x1 - x0) * u;
  c.fillStyle = GOLD; c.strokeStyle = '#6b4b1a'; c.lineWidth = 3;
  c.beginPath(); c.arc(mx, y + h / 2, 15, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = RED; c.beginPath(); c.arc(mx, y + h / 2, 6, 0, Math.PI * 2); c.fill();
  c.restore();
}

interface Sticker { a: number; b: number; text: string; at: (s: CucoScene) => V; rot: number; size: number; style: 'wood' | 'red' | 'stamp' }

function stickers(s: CucoScene): Sticker[] {
  const scr = (p: V, dx: number, dy: number) => () => { const q = s.cam.toScreen(p); return { x: q.x + dx, y: q.y + dy }; };
  const fix = (x: number, y: number) => () => ({ x, y });
  return [
    { a: HORNS_ON + 0.05, b: at(1) - 0.05, text: '¡CUERNOS!', at: () => { const q = s.cam.toScreen(s.pos.hora); return { x: q.x + 250, y: q.y - 250 }; }, rot: 0.12, size: 66, style: 'red' },
    { a: at(1) + 0.15, b: end(1) + 0.15, text: '23:55 h', at: fix(230, 640), rot: -0.1, size: 58, style: 'wood' },
    { a: at(3) + 0.45, b: end(3) + 0.2, text: '12 AMANTES', at: fix(540, 1170), rot: -0.05, size: 64, style: 'red' },
    { a: at(4) + LINES[4].dur * 0.72, b: end(4) + 0.15, text: '¡GUIÑO!', at: () => { const q = s.cam.toScreen(s.pos.seis); return { x: q.x + 250, y: q.y - 230 }; }, rot: 0.14, size: 58, style: 'wood' },
    { a: at(6) + 0.3, b: end(6) + 0.1, text: '¡CELOS!', at: () => { const q = s.cam.toScreen(s.pos.hora); return { x: q.x - 230, y: q.y + 170 }; }, rot: -0.12, size: 70, style: 'red' },
    { a: SPIN - 0.2, b: SPIN + 0.95, text: '360°', at: scr({ x: 540, y: 1130 }, 0, 0), rot: 0.08, size: 66, style: 'wood' },
    { a: at(8) + 1.0, b: end(8) + 0.35, text: '200 AÑOS\nPERSIGUIÉNDOTE', at: scr({ x: 540, y: 1030 }, 0, 0), rot: -0.05, size: 52, style: 'wood' },
    { a: NOON, b: at(10) - 0.06, text: '12:00', at: scr({ x: 540, y: 1100 }, 0, 0), rot: 0.04, size: 92, style: 'red' },
    { a: at(10) + 0.3, b: BURST, text: 'MUAC ♥', at: () => { const q = s.cam.toScreen(s.pos.hora); return { x: q.x + 280, y: q.y - 60 }; }, rot: 0.15, size: 62, style: 'red' },
    { a: BURST + 0.02, b: at(12) - 0.05, text: '¡¡CUCÚ!!', at: () => { const q = s.cam.toScreen(s.pos.cuqui); return { x: q.x, y: q.y - 260 }; }, rot: -0.08, size: 84, style: 'red' },
    { a: at(13) + 0.55, b: DURATION + 1, text: 'CULPABLE:\nEL CUCO', at: fix(780, 470), rot: 0.16, size: 60, style: 'stamp' },
  ];
}

function sticker(c: CanvasRenderingContext2D, st: Sticker, s: CucoScene, t: number): void {
  if (t < st.a || t > st.b + 0.25) return;
  const u = overshoot(clamp((t - st.a) / 0.32), 2.2), out = 1 - ramp(t, st.b, st.b + 0.25);
  const p = st.at(s), lines = st.text.split('\n');
  c.save();
  c.translate(p.x, p.y); c.rotate(st.rot + Math.sin(t * 3 + st.a) * 0.02); c.scale(u * out, u * out);
  c.font = `italic 700 ${st.size}px Gelasio`;
  const w = Math.max(...lines.map(l => c.measureText(l).width)) + st.size * 0.9, lh = st.size * 1.05, h = lh * lines.length + st.size * 0.5;
  if (st.style === 'stamp') {
    c.globalAlpha = 0.92;
    c.strokeStyle = RED; c.lineWidth = 9; roundRect(c, -w / 2, -h / 2, w, h, 10); c.stroke();
    c.lineWidth = 3; roundRect(c, -w / 2 + 12, -h / 2 + 12, w - 24, h - 24, 6); c.stroke();
    c.fillStyle = RED;
  } else {
    plank(c, -w / 2, -h / 2, w, h, 16, st.a, st.style === 'red' ? RED : '#e2b77c');
    c.fillStyle = '#5a3a1a'; c.beginPath(); c.arc(-w / 2 + 16, -h / 2 + 16, 5, 0, Math.PI * 2); c.fill();
    c.fillStyle = st.style === 'red' ? CREAM : '#3a1606';
  }
  c.textAlign = 'center'; c.textBaseline = 'middle';
  lines.forEach((l, i) => c.fillText(l, 0, -h / 2 + st.size * 0.25 + lh * (i + 0.5) + 3));
  c.restore();
}

/** Subtitles: the whole line, big, with the word being said on a painted chip. */
function subtitles(c: CanvasRenderingContext2D, t: number): void {
  const i = subtitleLine(t);
  if (i < 0) return;
  const l = LINES[i], mode = l.mode ?? 'normal', ws = words(i);
  const size = mode === 'shout' ? 80 : 74, lh = size * 1.2, maxW = 960;
  const pop = overshoot(clamp((t - l.at + 0.06) / 0.22), 1.6), gone = 1 - ramp(t, end(i) + 0.55, end(i) + 0.9);
  c.save();
  c.font = `${size}px "Archivo Black"`;
  c.textBaseline = 'alphabetic';
  const space = c.measureText(' ').width;
  const shown = ws.map(w => ({ ...w, w: mode === 'shout' ? w.w.toUpperCase() : w.w }));
  const rows: { w: typeof shown; width: number }[] = [];
  let row: typeof shown = [], width = 0;
  for (const w of shown) {
    const ww = c.measureText(w.w).width;
    if (row.length && width + space + ww > maxW) { rows.push({ w: row, width }); row = []; width = 0; }
    width += (row.length ? space : 0) + ww; row.push(w);
  }
  if (row.length) rows.push({ w: row, width });
  const top = 1395 - (rows.length - 1) * lh * 0.3;
  // speaker tag on an enamel plaque
  const [name, col] = NAMES[l.who] ?? ['', '#000'];
  c.globalAlpha = gone;
  if (name) {
    c.save();
    c.font = 'italic 900 36px Bitter';
    const tw = c.measureText(name).width + 56, ty = top - lh + 4 - 58;
    c.translate(W / 2, ty + 26); c.scale(pop, pop); c.rotate(-0.03);
    c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 12; c.shadowOffsetY = 5;
    roundRect(c, -tw / 2, -28, tw, 56, 28); c.fillStyle = col; c.fill();
    c.shadowColor = 'transparent';
    c.strokeStyle = 'rgba(255,240,210,0.85)'; c.lineWidth = 3; roundRect(c, -tw / 2 + 5, -23, tw - 10, 46, 23); c.stroke();
    c.fillStyle = CREAM; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name, 0, 2);
    c.restore();
  }
  c.translate(W / 2, top); c.scale(pop, pop); c.translate(-W / 2, -top);
  const chip = mode === 'shout' ? GOLD : mode === 'whisper' ? GREEN : RED;
  rows.forEach((r, k) => {
    let x = W / 2 - r.width / 2;
    const y = top + k * lh;
    for (const w of r.w) {
      const ww = c.measureText(w.w).width, active = t >= w.a - 0.03 && t < w.b + 0.02 && t < end(i) + 0.05;
      const said = t >= w.a;
      if (active) {
        const bump = 1 + 0.1 * envelope(t, w.a - 0.03, w.a + 0.05, w.a + 0.1, w.b);
        c.save();
        c.translate(x + ww / 2, y - size * 0.35); c.scale(bump, bump); c.rotate(-0.03);
        c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 10; c.shadowOffsetY = 5;
        roundRect(c, -ww / 2 - 14, -size * 0.62, ww + 28, size * 1.12, 16); c.fillStyle = chip; c.fill();
        c.shadowColor = 'transparent';
        c.fillStyle = mode === 'shout' ? INK : '#fffaf0';
        c.textAlign = 'center'; c.fillText(w.w, 0, size * 0.35);
        c.restore();
      } else {
        c.lineJoin = 'round'; c.lineWidth = 13; c.strokeStyle = INK; c.strokeText(w.w, x, y);
        c.fillStyle = said ? CREAM : 'rgba(255,244,220,0.72)'; c.fillText(w.w, x, y);
      }
      x += ww + space;
    }
  });
  c.restore();
}

export function drawUI(s: CucoScene, c: CanvasRenderingContext2D, t: number): void {
  for (const st of stickers(s)) sticker(c, st, s, t);
  title(c, t);
  progress(c, t);
  subtitles(c, t);
}
