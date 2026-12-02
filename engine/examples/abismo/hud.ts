import { type V, clamp, hash, overshoot, smoothstep } from '../../src';
import type { Line } from './kit';

const SUB = (px: number) => `italic 900 ${px}px Montserrat, sans-serif`;
const SLAB = (px: number) => `900 ${px}px Bitter, serif`;
const MONO = (px: number) => `700 ${px}px "Anonymous Pro", monospace`;

export const PEOPLE: Record<string, { name: string; role: string; color: string }> = {
  gelia: { name: 'GELIA MEDUSA', role: 'presentadora', color: '#9b63ff' },
  quique: { name: 'QUIQUE GAMBA', role: 'enviado especial · la fosa', color: '#ff5a3a' },
  ocho: { name: 'DON OCHO', role: 'vecino de toda la vida', color: '#8b47cc' },
  lumi: { name: 'LUMI', role: 'la del farolillo', color: '#ff3d9a' },
  tito: { name: 'TITO', role: '¿¿el novio??', color: '#c48a52' },
  narrador: { name: 'DATO REAL', role: 'esto pasa de verdad', color: '#17b897' },
};

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** The words of a line with their start times, weighted by length. */
function words(l: Line): { w: string; at: number; end: number }[] {
  const ws = l.text.split(/\s+/).filter(Boolean);
  const weight = ws.map(w => w.replace(/[^\p{L}\p{N}]/gu, '').length + 1.6);
  const total = weight.reduce((a, b) => a + b, 0);
  let acc = l.at;
  return ws.map((w, i) => { const d = (weight[i] / total) * l.dur; const o = { w, at: acc, end: acc + d }; acc += d; return o; });
}

/** Group words into short chunks for big captions. */
function chunks(ws: { w: string; at: number; end: number }[]): { w: string; at: number; end: number }[][] {
  const out: { w: string; at: number; end: number }[][] = [];
  let cur: typeof ws = [], len = 0;
  for (const w of ws) {
    if (cur.length && (len + w.w.length > 15 || cur.length >= 3)) { out.push(cur); cur = []; len = 0; }
    cur.push(w); len += w.w.length + 1;
    if (/[.!?…,:]$/.test(w.w) && len > 6) { out.push(cur); cur = []; len = 0; }
  }
  if (cur.length) out.push(cur);
  return out;
}

export function subtitles(ctx: CanvasRenderingContext2D, lines: Line[], t: number): void {
  const l = lines.find((x, i) => t >= x.at - 0.05 && t < (lines[i + 1]?.at ?? x.at + x.dur + 0.6) - 0.02 && t < x.at + x.dur + 0.5);
  if (!l) return;
  const ws = words(l), cs = chunks(ws);
  const ci = Math.max(0, cs.findIndex(c => t < c[c.length - 1].end));
  const c = cs[ci === -1 ? cs.length - 1 : ci];
  const shout = l.mode === 'shout';
  let px = shout ? 104 : 92;
  const txt = c.map(w => w.w.toUpperCase());
  ctx.save();
  ctx.font = SUB(px);
  const space = ctx.measureText(' ').width + px * 0.22;
  let widths = txt.map(w => ctx.measureText(w).width);
  let total = widths.reduce((a, b) => a + b, 0) + space * (txt.length - 1);
  if (total > 980) { px = Math.floor(px * 980 / total); ctx.font = SUB(px); widths = txt.map(w => ctx.measureText(w).width); total = widths.reduce((a, b) => a + b, 0) + space * (txt.length - 1); }
  const pop = overshoot(clamp((t - c[0].at) / 0.16), 2.2);
  const y = 1380;
  let x = 540 - total / 2;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  txt.forEach((w, i) => {
    const active = t >= c[i].at && t < c[i].end + 0.02;
    const past = t >= c[i].end;
    const k = active ? 1.12 : 1;
    const jx = shout && active ? (hash(Math.floor(t * 30) + i) - 0.5) * 8 : 0, jy = shout && active ? (hash(Math.floor(t * 30) * 3 + i) - 0.5) * 8 : 0;
    ctx.save();
    ctx.translate(x + widths[i] / 2 + jx, y + jy);
    ctx.scale(k * (0.6 + pop * 0.4), k * (0.6 + pop * 0.4));
    ctx.rotate(-0.035);
    ctx.font = SUB(px);
    ctx.textAlign = 'center';
    ctx.lineWidth = px * 0.2;
    ctx.strokeStyle = '#0a0418';
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
    ctx.strokeText(w, 0, 0);
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = active ? (shout ? '#ff4fa8' : '#ffe14d') : past ? '#ffffff' : '#e8e4f4';
    ctx.fillText(w, 0, 0);
    ctx.restore();
    x += widths[i] + space;
  });
  ctx.restore();
}

/** Lower third: who is talking (slides in when the speaker changes). */
export function lowerThird(ctx: CanvasRenderingContext2D, lines: Line[], t: number, last: number): void {
  const i = lines.findIndex((x, k) => t >= x.at - 0.1 && t < (lines[k + 1]?.at ?? 99) - 0.1);
  if (i < 0 || i >= last) return;
  const l = lines[i], p = PEOPLE[l.who];
  if (!p) return;
  // when the same person continues, keep it in place
  let start = l.at - 0.1;
  for (let k = i - 1; k >= 0 && lines[k].who === l.who; k--) start = lines[k].at - 0.1;
  const u = overshoot(clamp((t - start) / 0.35), 1.4);
  ctx.save();
  ctx.translate(-560 * (1 - u), 0);
  ctx.font = SLAB(46);
  const nw = ctx.measureText(p.name).width;
  ctx.font = MONO(28);
  const rw = ctx.measureText(p.role).width;
  const w = Math.max(nw + 60, rw + 60);
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
  ctx.fillStyle = p.color;
  rr(ctx, 40, 1170, w, 70, 8); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#0c0f22';
  rr(ctx, 40, 1240, rw + 40, 44, 6); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = SLAB(46);
  ctx.textBaseline = 'middle';
  ctx.fillText(p.name, 66, 1207);
  ctx.font = MONO(28);
  ctx.fillStyle = '#9ff3ff';
  ctx.fillText(p.role, 60, 1263);
  ctx.restore();
}

export function topBar(ctx: CanvasRenderingContext2D, t: number, duration: number): void {
  ctx.save();
  // progress
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 0, 1080, 14);
  const g = ctx.createLinearGradient(0, 0, 1080, 0);
  g.addColorStop(0, '#3ef0ff'); g.addColorStop(1, '#ff4fa8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1080 * clamp(t / duration), 14);
  // logo
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 14;
  ctx.fillStyle = '#0c0f22';
  rr(ctx, 36, 44, 318, 84, 14); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#3ef0ff'; ctx.lineWidth = 4;
  rr(ctx, 36, 44, 318, 84, 14); ctx.stroke();
  ctx.font = SLAB(46); ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff'; ctx.fillText('ABISMO', 54, 88);
  ctx.fillStyle = '#3ef0ff'; ctx.fillText('24H', 248, 88);
  // live pill
  ctx.fillStyle = '#e8213f';
  rr(ctx, 370, 58, 224, 56, 28); ctx.fill();
  ctx.fillStyle = `rgba(255,255,255,${0.55 + 0.45 * Math.sin(t * 6.5)})`;
  ctx.beginPath(); ctx.arc(398, 86, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = MONO(30);
  ctx.fillText('EN DIRECTO', 420, 87);
  // depth
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(12,15,34,0.85)';
  rr(ctx, 806, 58, 238, 56, 10); ctx.fill();
  ctx.fillStyle = '#9ff3ff';
  ctx.fillText(`-4.0${String(Math.floor(t * 3) % 10)}${String(Math.floor(t * 7) % 10)} m`, 1026, 87);
  ctx.restore();
}

/** The headline ribbon under the logo; it flips to the scoop when the truth comes out. */
export function headline(ctx: CanvasRenderingContext2D, t: number, flipAt: number): void {
  const flip = smoothstep(flipAt, flipAt + 0.35, t);
  const sy = Math.abs(Math.cos(flip * Math.PI));
  const text = flip < 0.5 ? '¿LUMI TIENE NOVIO SECRETO?' : '¡EXCLUSIVA: LO LLEVA PEGADO!';
  const color = flip < 0.5 ? '#ff3d9a' : '#ffd23a';
  const intro = overshoot(clamp(t / 0.45), 1.6);
  ctx.save();
  ctx.translate(540, 196);
  ctx.rotate(-0.025);
  ctx.scale(intro, sy * intro);
  ctx.font = SLAB(56);
  const w = ctx.measureText(text).width + 70;
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-w / 2 - 20, -40); ctx.lineTo(w / 2 + 20, -40); ctx.lineTo(w / 2, 0); ctx.lineTo(w / 2 + 20, 40); ctx.lineTo(-w / 2 - 20, 40); ctx.lineTo(-w / 2, 0); ctx.closePath();
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.setLineDash([10, 8]); ctx.lineWidth = 3;
  ctx.strokeRect(-w / 2 + 6, -30, w - 12, 60);
  ctx.setLineDash([]);
  ctx.fillStyle = flip < 0.5 ? '#ffffff' : '#1a0a20';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 3);
  ctx.restore();
}

export function ticker(ctx: CanvasRenderingContext2D, t: number): void {
  const msg = 'LA FOSA, EN SHOCK  ✦  EL FAROLILLO DE LUMI LLEVA UN MES EN ROSA  ✦  DON OCHO: «ESO ES AMOR»  ✦  EL TIEMPO: OSCURO, COMO SIEMPRE  ✦  ';
  ctx.save();
  ctx.fillStyle = 'rgba(8,10,28,0.88)';
  ctx.fillRect(0, 1560, 1080, 58);
  ctx.font = MONO(32);
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(msg).width;
  ctx.fillStyle = '#ffffff';
  const off = (t * 150) % w;
  ctx.beginPath(); ctx.rect(250, 1560, 830, 58); ctx.clip();
  ctx.fillText(msg + msg, 260 - off, 1590);
  ctx.restore();
  ctx.save();
  ctx.fillStyle = '#e8213f';
  ctx.fillRect(0, 1560, 250, 58);
  ctx.font = SLAB(30); ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle';
  ctx.fillText('ÚLTIMA HORA', 18, 1591);
  ctx.restore();
}

/** A big slanted stamp: "ÚLTIMA HORA" at the start, "DATO REAL" for the science bit. */
export function stamp(ctx: CanvasRenderingContext2D, text: string, sub: string, color: string, at: V, t: number, from: number, to: number, ang = -0.06): void {
  if (t < from || t > to) return;
  const u = overshoot(clamp((t - from) / 0.22), 2.6), out = 1 - smoothstep(to - 0.25, to, t);
  ctx.save();
  ctx.globalAlpha = out;
  ctx.translate(at.x, at.y);
  ctx.rotate(ang);
  ctx.scale(2.2 - u * 1.2, 2.2 - u * 1.2);
  ctx.font = SLAB(88);
  const w = ctx.measureText(text).width + 60;
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 10;
  ctx.fillStyle = color;
  rr(ctx, -w / 2, -64, w, 128, 12); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6;
  rr(ctx, -w / 2 + 10, -54, w - 20, 108, 8); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 4);
  if (sub) {
    ctx.font = MONO(34);
    ctx.fillStyle = '#0c0f22';
    const sw = ctx.measureText(sub).width + 30;
    rr(ctx, -sw / 2, 72, sw, 50, 6); ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.fillStyle = '#0c0f22'; ctx.fillText(sub, 0, 98);
  }
  ctx.restore();
}

/** A label with an arrow pointing at something on screen. */
export function pointer(ctx: CanvasRenderingContext2D, text: string, color: string, label: V, target: V, a: number): void {
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 10;
  const mid = { x: (label.x + target.x) / 2 + 40, y: (label.y + target.y) / 2 };
  ctx.beginPath(); ctx.moveTo(label.x, label.y); ctx.quadraticCurveTo(mid.x, mid.y, target.x, target.y); ctx.stroke();
  const ang = Math.atan2(target.y - mid.y, target.x - mid.x);
  ctx.beginPath();
  ctx.moveTo(target.x, target.y);
  ctx.lineTo(target.x - Math.cos(ang - 0.5) * 30, target.y - Math.sin(ang - 0.5) * 30);
  ctx.moveTo(target.x, target.y);
  ctx.lineTo(target.x - Math.cos(ang + 0.5) * 30, target.y - Math.sin(ang + 0.5) * 30);
  ctx.stroke();
  ctx.font = SLAB(50);
  const w = ctx.measureText(text).width + 36;
  ctx.fillStyle = color;
  rr(ctx, label.x - w / 2, label.y - 40, w, 74, 10); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, label.x, label.y - 2);
  ctx.restore();
}

/** End card: the question to comment on. */
export function endCard(ctx: CanvasRenderingContext2D, t: number, from: number): void {
  const u = smoothstep(from, from + 0.5, t);
  if (u <= 0) return;
  ctx.save();
  ctx.fillStyle = `rgba(6,4,20,${0.55 * u})`;
  ctx.fillRect(0, 280, 1080, 1260);
  const p = overshoot(clamp((t - from) / 0.4), 1.8);
  ctx.translate(540, 640);
  ctx.scale(p, p);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (const [s, y, c] of [['¿TÚ TE HABRÍAS', -70, '#ffffff'], ['DADO CUENTA?', 50, '#ffe14d']] as const) {
    ctx.font = SUB(112);
    ctx.lineWidth = 22; ctx.strokeStyle = '#0a0418';
    ctx.strokeText(s, 0, y);
    ctx.fillStyle = c; ctx.fillText(s, 0, y);
  }
  const b = 0.5 + 0.5 * Math.sin(t * 7);
  ctx.font = SLAB(54);
  ctx.fillStyle = '#ff3d9a';
  rr(ctx, -260, 160, 520, 96, 48); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText('COMÉNTALO ↓', 0, 210 + b * 6);
  ctx.restore();
}

/** A short TV glitch over the whole frame around a cut between the studio and the trench. */
export function glitch(ctx: CanvasRenderingContext2D, t: number, cuts: number[], scale: number): void {
  const c = cuts.find(x => t >= x - 0.04 && t < x + 0.2);
  if (c === undefined) return;
  const u = 1 - (t - c + 0.04) / 0.24, f = Math.floor(t * 30);
  const cv = ctx.canvas;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < 9; i++) {
    const y = hash(f * 13 + i) * cv.height, h = (20 + hash(f * 7 + i) * 120) * scale, dx = (hash(f * 3 + i) - 0.5) * 140 * u * scale;
    ctx.drawImage(cv, 0, y, cv.width, h, dx, y, cv.width, h);
  }
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = `rgba(255,40,140,${0.25 * u})`;
  ctx.fillRect(0, hash(f) * cv.height, cv.width, 30 * scale);
  ctx.fillStyle = `rgba(40,240,255,${0.25 * u})`;
  ctx.fillRect(0, hash(f + 5) * cv.height, cv.width, 50 * scale);
  ctx.restore();
}
