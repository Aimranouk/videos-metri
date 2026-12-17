import { clamp, hash, noise1 } from '../../src';
import { rose } from './cast';
import { C, type Ink } from './ink';

export const HALF = 800, TOP = -1500, BOT = 2100;
const edge = (y: number, s: number): number => s * (HALF + Math.sin(y * 0.0016 + 0.6) * 34 + noise1(y * 0.004, s + 4) * 10 - Math.max(0, y - 1200) * 0.06);

function outline(): Path2D {
  const p = new Path2D(); for (let y = TOP; y <= BOT; y += 60) (y === TOP ? p.moveTo.bind(p) : p.lineTo.bind(p))(edge(y, -1), y);
  for (let y = BOT; y >= TOP; y -= 60) p.lineTo(edge(y, 1), y); p.closePath(); return p;
}

/** Rober's right arm: skin with pores and freckles, hairs that stand on end, the sleeve above and the studio behind. */
export class Arm {
  private readonly skin: HTMLCanvasElement; private readonly bumps: HTMLCanvasElement; private readonly shape = outline();
  private readonly hairs: { x: number; y: number; l: number; a: number; s: number }[] = [];
  constructor(faces: [number, number][]) {
    const mk = (): [HTMLCanvasElement, CanvasRenderingContext2D] => { const e = document.createElement('canvas'); e.width = 1760; e.height = BOT - TOP; const c = e.getContext('2d')!; c.translate(880, -TOP); return [e, c]; };
    const [a, c] = mk(); this.skin = a;
    c.save(); c.clip(this.shape); c.fillStyle = '#eab48a'; c.fillRect(-880, TOP, 1760, BOT - TOP);
    for (let i = 0; i < 90; i++) { const x = (hash(i) - 0.5) * 1700, y = TOP + hash(i + 500) * 3600, r = 120 + hash(i + 900) * 260, g = c.createRadialGradient(x, y, 0, x, y, r); const col = i % 3 ? '214,120,86' : '255,214,170'; g.addColorStop(0, `rgba(${col},.2)`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
    for (let i = 0; i < 15000; i++) { const x = (hash(i * 1.3) - 0.5) * 1700, y = TOP + hash(i * 2.9 + 7) * 3600; c.fillStyle = i % 2 ? 'rgba(130,66,40,.17)' : 'rgba(255,232,204,.25)'; c.beginPath(); c.arc(x, y, 1.2 + hash(i + 3) * 1.7, 0, 7); c.fill(); }
    for (let i = 0; i < 130; i++) { const x = (hash(i * 5.1) - 0.5) * 1600, y = TOP + hash(i * 3.7 + 70) * 3600; c.fillStyle = `rgba(150,78,44,${0.16 + hash(i) * 0.24})`; c.beginPath(); c.ellipse(x, y, 3 + hash(i + 9) * 6, 3 + hash(i + 19) * 5, i, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(160,84,54,.1)'; c.lineWidth = 2; for (let i = 0; i < 260; i++) { const x = (hash(i * 7.1) - 0.5) * 1600, y = TOP + hash(i * 9.7 + 70) * 3600; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 24, y + 9, x + 60 * hash(i) + 20, y - 3); c.stroke(); }
    c.fillStyle = '#6a3626'; c.beginPath(); c.ellipse(-640, 40, 15, 13, 0.3, 0, 7); c.fill(); c.fillStyle = 'rgba(255,220,190,.5)'; c.beginPath(); c.arc(-645, 35, 4, 0, 7); c.fill(); c.restore();
    const [b, d] = mk(); this.bumps = b; d.save(); d.clip(this.shape);
    for (let i = 0; i < 3400; i++) { const x = (hash(i * 1.7 + 2) - 0.5) * 1640, y = -1150 + hash(i * 2.3 + 7) * 2700, r = 5 + hash(i) * 3; d.fillStyle = 'rgba(134,62,38,.42)'; d.beginPath(); d.arc(x + 2.5, y + 3, r, 0, 7); d.fill(); d.fillStyle = 'rgba(255,226,194,.95)'; d.beginPath(); d.arc(x, y, r * 0.72, 0, 7); d.fill(); } d.restore();
    for (let i = 0; i < 430; i++) { const x = (hash(i * 3.1 + 1) - 0.5) * 1540, y = -1060 + hash(i * 4.7 + 2) * 2700; if (faces.some(f => Math.hypot(x - f[0], y - f[1] + 45) < 185)) continue; this.hairs.push({ x, y, l: 26 + hash(i + 3) * 34, a: 1.1 + (hash(i + 8) - 0.5) * 1.1, s: i }); }
  }

  studio(c: CanvasRenderingContext2D, t: number): void {
    c.fillStyle = '#12252b'; c.fillRect(-2200, TOP - 800, 4400, BOT - TOP + 1600);
    for (const [x, y, r, col] of [[-950, -700, 420, '255,60,90'], [960, -300, 460, '60,220,220'], [-960, 500, 430, '60,220,220'], [960, 900, 460, '255,60,90']] as const) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col},${0.8 + 0.1 * Math.sin(t * 9 + x)})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  }

  base(c: CanvasRenderingContext2D, scare: number): void {
    c.drawImage(this.skin, -880, TOP);
    if (scare > 0.02) { c.save(); c.globalAlpha = scare * 0.75; c.drawImage(this.bumps, -880, TOP); c.restore(); }
  }

  /** Small old tattoos filling the gaps. */
  filler(k: Ink, t: number): void {
    const star = (x: number, y: number, r: number, s: number): void => k.at(x, y, Math.sin(t * 1.3 + s) * 0.08, 1, 1, () => { for (let i = 0; i < 5; i++) { const g = -Math.PI / 2 + i * 1.2566, p = (a: number, q: number): [number, number] => [Math.cos(a) * q, Math.sin(a) * q]; k.poly([[0, 0], p(g, r), p(g + 0.628, r * 0.45)], s % 2 ? C.red : C.navy, { seed: 300 + i, w: 5 }); k.poly([[0, 0], p(g, r), p(g - 0.628, r * 0.45)], C.cream, { seed: 310 + i, w: 5 }); } });
    star(40, -560, 62, 1); star(-690, -240, 46, 2); star(690, 130, 54, 3); star(-40, 800, 58, 4); star(-700, 980, 44, 5); star(60, -960, 42, 6);
    rose(k, -560, 170, 60, 330, 0.5); rose(k, 610, -250, 46, 340, -0.4);
    for (const [x, y] of [[-420, -150], [-470, -90], [430, -250], [350, 190], [-140, 470], [20, 520], [60, 660], [-60, 980], [140, -760], [-640, 340], [720, 420]]) { k.ctx.fillStyle = C.ink; for (let i = 0; i < 3; i++) { k.ctx.beginPath(); k.ctx.arc(x + Math.cos(i * 2.09) * 15, y + Math.sin(i * 2.09) * 15, 6, 0, 7); k.ctx.fill(); } }
    k.at(20, 1300, -0.03, 1, 1, () => { k.scroll(620, 120, 350, { w: 10 }); k.text('AMOR DE MADRE', 0, 24, '900 62px Bitter, serif', C.ink); });
  }

  /** Light on the cylinder of the arm, hairs, sleeve: everything that sits over the ink. */
  over(k: Ink, t: number, scare: number): void {
    const c = k.ctx; c.save(); c.clip(this.shape);
    const g = c.createLinearGradient(-HALF - 20, 0, HALF + 20, 0); for (const [u, a] of [[0, 0.62], [0.1, 0.26], [0.26, 0.04], [0.55, 0], [0.8, 0.14], [0.94, 0.4], [1, 0.7]]) g.addColorStop(u, `rgba(120,40,48,${a})`);
    c.globalCompositeOperation = 'multiply'; c.fillStyle = g; c.fillRect(-880, TOP, 1760, BOT - TOP);
    c.globalCompositeOperation = 'screen'; const h = c.createLinearGradient(-560, 0, 60, 0); h.addColorStop(0, 'rgba(255,220,190,0)'); h.addColorStop(0.5, 'rgba(255,220,190,.17)'); h.addColorStop(1, 'rgba(255,220,190,0)'); c.fillStyle = h; c.fillRect(-880, TOP, 1760, BOT - TOP);
    c.globalCompositeOperation = 'source-over'; c.restore();
    c.lineCap = 'round'; c.strokeStyle = 'rgba(58,28,20,.62)'; c.lineWidth = 2.7; c.beginPath();
    for (const q of this.hairs) { const a = q.a * (1 - scare) + (-1.57 + (hash(q.s) - 0.5) * 0.5) * scare + Math.sin(t * 1.4 + q.x * 0.01) * 0.07, l = q.l * (1 + scare * 0.3); c.moveTo(q.x, q.y); c.quadraticCurveTo(q.x + Math.cos(a - 0.3) * l * 0.55, q.y + Math.sin(a - 0.3) * l * 0.55, q.x + Math.cos(a) * l, q.y + Math.sin(a) * l); }
    c.stroke();
    // rolled T-shirt sleeve
    c.save(); c.shadowColor = 'rgba(70,20,20,.5)'; c.shadowBlur = 40; c.shadowOffsetY = 26; c.fillStyle = '#f3efe6'; c.beginPath(); c.moveTo(-1000, -2300); c.lineTo(1000, -2300); c.lineTo(930, -1130); c.quadraticCurveTo(0, -1010 + Math.sin(t * 1.5) * 4, -930, -1130); c.closePath(); c.fill(); c.restore();
    c.strokeStyle = 'rgba(90,90,120,.35)'; c.lineWidth = 8; for (const o of [120, 138]) { c.beginPath(); c.moveTo(-950, -1130 - o); c.quadraticCurveTo(0, -1010 - o, 950, -1130 - o); c.stroke(); }
    c.lineWidth = 3; for (let i = -22; i < 23; i++) { const x = i * 41, y = -1070 - (x / 900) ** 2 * 60; c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x * 1.01, y - 104); c.stroke(); }
  }

  /** Skin irritated by the needle. */
  sore(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number): void {
    if (a < 0.01) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(226,52,50,${0.55 * clamp(a)})`); g.addColorStop(1, 'rgba(226,52,50,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
