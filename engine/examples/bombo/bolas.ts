/** Las bolas del bombo: madera torneada con número, cara grande y complementos. */
import { type Paper, type V, circlePoly, clamp } from '../../src';
import { type C, CREMA, GRANA, ORO, TINTA, letra, rayado } from './grabado';

export type Bola = 'pili' | 'quince' | 'cero' | 'trece' | 'gordo' | 'rubia';
export interface Gesto { boca: number; ceja: number; parpado: number; sonrisa: number; mira: V; manos?: [V | null, V | null]; rubor?: number; ojos?: number }
export const NEUTRO: Gesto = { boca: 0, ceja: 0, parpado: 0, sonrisa: 0.3, mira: { x: 0, y: 0 } };

const LOOK: Record<Bola, { num: string; luz: string; base: string; sombra: string; tinta: string; numero: string; labio: string; iris: string }> = {
  pili: { num: '33.333', luz: '#ffd0a8', base: '#ff8f6b', sombra: '#d9543f', tinta: '#8c1f2c', numero: GRANA, labio: '#d41f55', iris: '#2f8f5b' },
  quince: { num: '15.015', luz: '#f2dcf5', base: '#c9a3d8', sombra: '#8d62a8', tinta: '#4b2a66', numero: '#5a2a7a', labio: '#b03a6e', iris: '#4f7fb5' },
  cero: { num: '00.000', luz: '#e4f6ff', base: '#9fd6ee', sombra: '#4f9cc4', tinta: '#1d5878', numero: '#1d5878', labio: '#3c6f8c', iris: '#6a4a2a' },
  trece: { num: '13.013', luz: '#6b7fd0', base: '#34408f', sombra: '#1a1f55', tinta: '#0b0e30', numero: '#8a6410', labio: '#ff5d8f', iris: '#e0a020' },
  gordo: { num: 'EL GORDO', luz: '#fff3b0', base: '#f2bd3a', sombra: '#b8741a', tinta: '#7a4208', numero: GRANA, labio: '#b8412f', iris: '#5b3413' },
  rubia: { num: '40.000', luz: '#fff', base: '#f7c9d6', sombra: '#d1849b', tinta: '#8a3b57', numero: '#8a3b57', labio: '#e02060', iris: '#3b78c9' },
};
export const NOMBRE: Record<string, string> = { pili: 'PILI · 33.333', quince: 'DOÑA QUINCE', cero: 'EL CERO', trece: 'TRECE · 13.013', gordo: 'EL GORDO', nina: 'LOS NIÑOS', manolo: 'MANOLO', conchi: 'CONCHI', narrador: '' };

const elipse = (c: C, x: number, y: number, a: number, b: number, color: string, g = 0) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, a, b, g, 0, 7); c.fill(); };

export function ojo(c: C, x: number, y: number, a: number, b: number, g: Gesto, iris: string, piel: string, pest: boolean, lado: number): void {
  const k = g.ojos ?? 1; a *= 0.6 + 0.4 * k; b *= k;
  if (g.parpado > 0.8) { c.save(); c.strokeStyle = TINTA; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - a, y - 2); c.quadraticCurveTo(x, y + 20, x + a, y - 2); for (const q of [-0.6, 0, 0.6]) if (pest) { c.moveTo(x + q * a, y + 8 - q * q * 9); c.lineTo(x + q * a * 1.4, y + 21 - q * q * 9); } c.stroke(); c.restore(); return; }
  c.save(); c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fillStyle = '#fffdf4'; c.fill(); c.save(); c.clip();
  const ix = x + g.mira.x * a * 0.42, iy = y + g.mira.y * b * 0.4, ir = Math.min(a, 23) * 0.62;
  elipse(c, ix, iy, ir, ir, TINTA); elipse(c, ix, iy + 1.5, ir * 0.82, ir * 0.82, iris); elipse(c, ix, iy, ir * 0.48, ir * 0.48, '#0b1216');
  elipse(c, ix - ir * 0.32, iy - ir * 0.4, ir * 0.27, ir * 0.27, '#fff'); elipse(c, ix + ir * 0.35, iy + ir * 0.35, ir * 0.13, ir * 0.13, '#fff');
  if (g.parpado > 0.01) { c.fillStyle = piel; c.fillRect(x - a - 2, y - b - 2, a * 2 + 4, (b * 2 + 2) * clamp(g.parpado)); c.fillStyle = TINTA; c.fillRect(x - a, y - b - 2 + (b * 2 + 2) * clamp(g.parpado), a * 2, 4); }
  c.restore();
  c.strokeStyle = TINTA; c.lineWidth = 3.5; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.stroke();
  c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.ellipse(x, y, a, b, 0, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
  if (pest) { c.lineWidth = 4.5; c.beginPath(); for (const q of [0, 0.32, 0.64]) { const an = -0.25 - q, px = x + lado * Math.cos(an) * a, py = y + Math.sin(an) * b; c.moveTo(px, py); c.lineTo(px + lado * 11, py - 8 - q * 5); } c.stroke(); }
  c.restore();
}

export function boca(c: C, x: number, y: number, w: number, g: Gesto, labio: string, pintada: boolean): void {
  c.save(); c.lineCap = 'round';
  if (g.boca < 0.08) {
    c.strokeStyle = pintada ? labio : TINTA; c.lineWidth = pintada ? 8 : 6; c.beginPath(); c.moveTo(x - w * 0.8, y - g.sonrisa * 7); c.quadraticCurveTo(x, y + g.sonrisa * 24, x + w * 0.8, y - g.sonrisa * 7); c.stroke();
  } else {
    const h = 8 + g.boca * 30, ww = w * (0.85 + g.boca * 0.22);
    const forma = () => { c.beginPath(); c.moveTo(x - ww, y - 4 - g.sonrisa * 4); c.bezierCurveTo(x - ww * 0.6, y - h * 0.55, x + ww * 0.6, y - h * 0.55, x + ww, y - 4 - g.sonrisa * 4); c.bezierCurveTo(x + ww * 0.9, y + h * 1.25, x - ww * 0.9, y + h * 1.25, x - ww, y - 4 - g.sonrisa * 4); c.closePath(); };
    forma(); c.fillStyle = '#57101f'; c.fill(); c.save(); c.clip(); c.fillStyle = '#fffdf4'; c.fillRect(x - ww, y - h, ww * 2, h * 0.62 + 4); elipse(c, x, y + h * 0.95, ww * 0.62, h * 0.5, '#ec6a7c'); c.restore();
    forma(); c.strokeStyle = pintada ? labio : TINTA; c.lineWidth = pintada ? 8 : 5; c.lineJoin = 'round'; c.stroke();
  }
  c.restore();
}

function mano(c: C, desde: V, a: V, color: string): void {
  c.save(); c.lineCap = 'round';
  const mx = (desde.x + a.x) / 2 + Math.sign(desde.x) * 22, my = Math.max(desde.y, a.y) * 0.6 + Math.min(desde.y, a.y) * 0.4 + 22;
  for (const [w, col] of [[17, TINTA], [10, color]] as const) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(desde.x, desde.y); c.quadraticCurveTo(mx, my, a.x, a.y); c.stroke(); }
  const an = Math.atan2(a.y - my, a.x - mx); c.translate(a.x, a.y); c.rotate(an);
  for (const [e, col] of [[4, TINTA], [0, '#fffaf0']] as const) { c.fillStyle = col; c.beginPath(); c.ellipse(4, 0, 18 + e, 16 + e, 0, 0, 7); for (const q of [-10, 0, 10]) { c.moveTo(20, q); c.ellipse(20, q, 13 + e, 5.5 + e, q * 0.03, 0, 7); } c.moveTo(2, -16); c.ellipse(4, -17, 6 + e, 10 + e, 0.5, 0, 7); c.fill(); }
  c.restore();
}

/** Dibuja una bola con vida. Unidades locales: radio 100. */
export function bola(p: Paper, q: Bola, x: number, y: number, r: number, g: Gesto, o: { giro?: number; aplasta?: number; t?: number } = {}): void {
  const L = LOOK[q], c = p.context as C, t = o.t ?? 0, s = r / 100, a = o.aplasta ?? 0;
  c.save(); c.translate(x, y); c.rotate(o.giro ?? 0); c.scale(s * (1 + a), s * (1 - a));
  // detrás
  if (q === 'quince') { elipse(c, 0, -112, 44, 38, TINTA); elipse(c, 0, -112, 39, 33, '#e9e6ee'); c.strokeStyle = '#8f8aa3'; c.lineWidth = 3; for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(0, -112, 34 - i * 9, 28 - i * 7, 0.5, 0, 5); c.stroke(); } }
  if (q === 'pili') { for (const l of [-1, 1]) { c.strokeStyle = TINTA; c.lineWidth = 13; c.beginPath(); c.arc(l * 101, 46 + Math.sin(t * 7) * 2, 25, 0, 7); c.stroke(); c.strokeStyle = ORO; c.lineWidth = 8; c.stroke(); } }
  if (q === 'rubia') { for (const l of [-1, 1]) for (let i = 0; i < 3; i++) { elipse(c, l * (84 + i * 9), -40 + i * 38, 32, 30, TINTA); elipse(c, l * (84 + i * 9), -40 + i * 38, 27, 25, '#ffd65c'); } }
  if (q === 'gordo') { elipse(c, 0, 4, 102, 102, '#7a4208'); }
  p.sheet({ shadow: 12, texture: 0.22, anchor: { x: 0, y: 0 }, edge: false }, () => {
    const k = p.context as C, gr = k.createRadialGradient(-34, -42, 8, 0, 0, 108);
    gr.addColorStop(0, L.luz); gr.addColorStop(0.5, L.base); gr.addColorStop(1, L.sombra);
    p.piece(circlePoly({ x: 0, y: 0 }, 100, 60), gr, { seed: q.length * 7, tear: 0.6, shadow: 0, edge: false, texture: 0 });
    p.inside(() => {
      const h = p.context as C;
      h.save(); h.globalAlpha = 0.7; rayado(h, 100, { color: L.tinta, n: 24, grosor: 0.55, desde: 0.0 }); h.restore();
      elipse(h, -46, -62, 20, 9, 'rgba(255,255,255,.75)', -0.7);
    });
  });
  c.strokeStyle = TINTA; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 99, 0, 7); c.stroke();
  // número en cartela
  const cn = q === 'gordo' ? 66 : 58;
  c.fillStyle = TINTA; c.beginPath(); c.roundRect(-cn - 4, -87, cn * 2 + 8, 40, 20); c.fill();
  c.fillStyle = CREMA; c.beginPath(); c.roundRect(-cn, -83, cn * 2, 32, 16); c.fill();
  c.fillStyle = L.numero; c.font = letra(q === 'gordo' ? 23 : 30); c.textAlign = 'center'; c.fillText(L.num, 0, q === 'gordo' ? -58.5 : -56);
  // cara
  const piel = q === 'trece' ? '#4a58b0' : L.base, pest = q === 'pili' || q === 'trece' || q === 'rubia', ey = -8;
  const m = (g.rubor ?? 0.5);
  for (const l of [-1, 1]) { c.save(); c.globalAlpha = 0.35 + m * 0.5; elipse(c, l * 58, 30, 19, 12, q === 'trece' ? '#ff6fa3' : '#f0506a'); c.restore(); }
  for (const l of [-1, 1]) ojo(c, l * 32, ey, 25, 28, { ...g, parpado: Math.max(g.parpado, q === 'gordo' ? 0.2 : 0) }, L.iris, piel, pest, l);
  c.lineCap = 'round'; c.strokeStyle = q === 'quince' ? '#8f8aa3' : TINTA; c.lineWidth = q === 'gordo' ? 11 : 7;
  for (const l of [-1, 1]) { const b = g.ceja; c.beginPath(); c.moveTo(l * 12, ey - 33 - b * (b < 0 ? -6 : 9) + (b < 0 ? 10 : 0)); c.quadraticCurveTo(l * 32, ey - 42 - Math.max(0, b) * 9, l * 54, ey - 31 - Math.max(0, b) * 3 + (b < 0 ? -4 : 0)); c.stroke(); }
  boca(c, 0, 46, q === 'gordo' ? 24 : 27, g, L.labio, pest);
  // complementos delante
  if (q === 'gordo') {
    for (const l of [-1, 1]) for (const [e, col] of [[4, TINTA], [0, '#5b3413']] as const) { c.fillStyle = col; c.beginPath(); c.moveTo(-l * e, 24 - e); c.bezierCurveTo(l * 26, 14 - e, l * 44, 40, l * (72 + e), 18 - e); c.bezierCurveTo(l * (70 + e), 52 + e, l * 26, 50 + e, -l * e, 34 + e); c.fill(); }
    c.fillStyle = TINTA; c.beginPath(); c.roundRect(-84, -112, 168, 20, 10); c.fill(); c.beginPath(); c.moveTo(-56, -106); c.lineTo(-62, -200); c.lineTo(62, -200); c.lineTo(56, -106); c.fill();
    c.fillStyle = GRANA; c.fillRect(-57, -132, 114, 20); c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(-44, -194, 14, 60);
    for (const [e, col] of [[5, TINTA], [0, GRANA]] as const) { c.fillStyle = col; c.beginPath(); c.moveTo(0, 100); c.lineTo(-46 - e, 76 - e); c.lineTo(-46 - e, 126 + e); c.lineTo(0, 104); c.lineTo(46 + e, 126 + e); c.lineTo(46 + e, 76 - e); c.fill(); elipse(c, 0, 101, 13 + e, 13 + e, col); }
  }
  if (q === 'quince') {
    c.lineWidth = 7; for (const col of [ORO]) { c.strokeStyle = TINTA; c.lineWidth = 11; for (const l of [-1, 1]) { c.beginPath(); c.arc(l * 33, ey + 1, 35, 0, 7); c.stroke(); } c.strokeStyle = col; c.lineWidth = 6; for (const l of [-1, 1]) { c.beginPath(); c.arc(l * 33, ey + 1, 35, 0, 7); c.stroke(); } }
    for (let i = 0; i < 11; i++) { const an = Math.PI * (0.18 + 0.64 * (i / 10)); elipse(c, Math.cos(an) * 97, Math.sin(an) * 97 + 6, 11, 11, TINTA); elipse(c, Math.cos(an) * 97, Math.sin(an) * 97 + 6, 8.5, 8.5, '#fffaf0'); }
  }
  if (q === 'pili' || q === 'rubia') { const col = q === 'pili' ? '#ffd23f' : '#e02060'; c.save(); c.translate(q === 'pili' ? 52 : -50, -96); c.rotate(q === 'pili' ? 0.4 : -0.4); for (const [e, k] of [[5, TINTA], [0, col]] as const) { c.fillStyle = k; for (const l of [-1, 1]) { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(l * 20, -34 - e, l * (50 + e), -30 - e, l * (46 + e), 0); c.bezierCurveTo(l * (50 + e), 26 + e, l * 20, 28 + e, 0, 0); c.fill(); } elipse(c, 0, 0, 12 + e, 13 + e, k); } c.restore(); }
  if (q === 'cero') { c.strokeStyle = TINTA; c.lineWidth = 8; c.beginPath(); c.moveTo(0, -97); c.quadraticCurveTo(-4, -124, 14, -134 + Math.sin(t * 5) * 4); c.moveTo(2, -97); c.quadraticCurveTo(-14, -112, -20, -126); c.stroke(); for (const [a1, b1] of [[-64, 14], [-54, 20], [64, 14], [54, 20]]) elipse(c, a1, b1, 3, 3, '#2f7ba3'); }
  if (q === 'trece') { c.save(); c.translate(-52, 74); c.rotate(0.7); c.scale(0.8, 0.8); for (const [e, k] of [[4, TINTA], [0, '#f3c79a']] as const) { c.fillStyle = k; c.beginPath(); c.roundRect(-34 - e, -12 - e, 68 + e * 2, 24 + e * 2, 12); c.fill(); } c.fillStyle = '#dca06c'; c.fillRect(-12, -12, 24, 24); c.restore(); c.fillStyle = '#ffe9a0'; for (const [a1, b1] of [[-74, -30], [-80, 6], [78, 34], [-66, 56]]) { c.beginPath(); for (let i = 0; i < 8; i++) { const rr2 = i % 2 ? 2 : 6, an = (i / 8) * 6.283; c.lineTo(a1 + Math.cos(an) * rr2, b1 + Math.sin(an) * rr2); } c.fill(); } }
  g.manos?.forEach((h, i) => { if (h) mano(c, { x: (i ? 1 : -1) * 92, y: 34 }, h, L.base); });
  c.restore();
}
