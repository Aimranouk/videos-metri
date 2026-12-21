/** Personas como retratos de billete: Manolo, Conchi y los niños que cantan. */
import { type Paper, type V, hash } from '../../src';
import { type Gesto, boca, ojo } from './bolas';
import { type C, GRANA, ORO, TINTA, rayado, trama } from './grabado';

export type Persona = 'manolo' | 'conchi' | 'nina' | 'nino';
const E = (c: C, x: number, y: number, a: number, b: number, col: string, g = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, g, 0, 7); c.fill(); };
const masa = (c: C, bs: [number, number, number][], col: string, e = 5) => { for (const [d, k] of [[e, TINTA], [0, col]] as const) { c.fillStyle = k; c.beginPath(); for (const [x, y, r] of bs) { c.moveTo(x + r + d, y); c.arc(x, y, r + d, 0, 7); } c.fill(); } };

export function manoGrande(c: C, x: number, y: number, s: number, giro: number, piel: string, manga: string, hasta: V, unas?: string): void {
  c.save(); c.lineCap = 'round';
  for (const [w, k] of [[66, TINTA], [56, manga]] as const) { c.strokeStyle = k; c.lineWidth = w * s; c.beginPath(); c.moveTo(hasta.x, hasta.y); c.lineTo(x, y); c.stroke(); }
  c.translate(x, y); c.rotate(giro); c.scale(s, s);
  for (const [e, k] of [[5, TINTA], [0, piel]] as const) { c.fillStyle = k; c.beginPath(); c.ellipse(0, -18, 34 + e, 36 + e, 0, 0, 7); for (let i = 0; i < 4; i++) { c.moveTo(-26 + i * 17, -50); c.ellipse(-26 + i * 17, -52, 9.5 + e, 22 + e, (i - 1.5) * 0.1, 0, 7); } c.fill(); }
  if (unas) for (let i = 0; i < 4; i++) E(c, -26 + i * 17 + (i - 1.5) * 1.5, -64, 6, 8, unas);
  c.restore();
}

export function persona(p: Paper, q: Persona, x: number, y: number, s: number, g: Gesto, o: { giro?: number; gafas?: number; t?: number } = {}): void {
  const c = p.context as C, t = o.t ?? 0;
  c.save(); c.translate(x, y); c.scale(s, s);
  const piel = { manolo: '#f0b48c', conchi: '#f6c39f', nina: '#e9ae84', nino: '#f8cfae' }[q], osc = '#a4532f';
  // hombros
  const ropa = { manolo: '#3f6f5b', conchi: '#d9963f', nina: '#22407a', nino: '#22407a' }[q], anc = q === 'nina' || q === 'nino' ? 150 : 205;
  p.sheet({ shadow: 14, texture: 0.25, edge: false }, () => {
    p.blob([{ x: -anc, y: 900 }, { x: -anc, y: 520 }, { x: -anc, y: 220 }, { x: -anc * 0.6, y: 140 }, { x: 0, y: 118 }, { x: anc * 0.6, y: 140 }, { x: anc, y: 220 }, { x: anc, y: 520 }, { x: anc, y: 900 }], ropa, { seed: 3, tear: 1, shadow: 0, edge: false });
    p.inside(() => {
      const k = p.context as C;
      if (q === 'conchi') { for (let i = 0; i < 200; i++) { const px = -200 + hash(i * 1.7) * 400, py = 130 + hash(i * 3.3) * 700; E(k, px, py, 13, 9, '#5b2c12', hash(i) * 3); E(k, px + 1, py, 6, 4, '#b8682a', hash(i) * 3); } }
      else trama(k, -220, 130, 440, 800, 'rgba(10,30,40,.35)', 9, 3, 4);
      k.fillStyle = q === 'manolo' ? '#f6ead0' : q === 'conchi' ? '#1c1c2c' : '#fffdf4'; k.beginPath(); k.moveTo(-62, 120); k.lineTo(0, q === 'conchi' ? 300 : 260); k.lineTo(62, 120); k.fill();
      if (q === 'manolo') { k.strokeStyle = '#b8412f'; k.lineWidth = 4; for (let i = -3; i < 4; i++) { k.beginPath(); k.moveTo(i * 18, 110); k.lineTo(i * 18, 280); k.moveTo(-70, 190 + i * 18); k.lineTo(70, 190 + i * 18); k.stroke(); } }
      if (q === 'nina' || q === 'nino') { k.fillStyle = GRANA; k.beginPath(); k.moveTo(-13, 132); k.lineTo(13, 132); k.lineTo(20, 230); k.lineTo(0, 252); k.lineTo(-20, 230); k.fill(); }
    });
  });
  c.rotate(o.giro ?? 0);
  // pelo de detrás
  if (q === 'conchi') masa(c, [[-96, -70, 52], [-118, 0, 48], [-108, 68, 42], [96, -70, 52], [118, 0, 48], [108, 68, 42], [-50, -122, 54], [10, -138, 56], [62, -118, 52]], '#b5371f');
  if (q === 'nina') { const w = Math.sin(t * 6) * 5; masa(c, [[-112, 10, 24], [-122 + w, 54, 22], [-124 + w * 1.6, 96, 19], [112, 10, 24], [122 + w, 54, 22], [124 + w * 1.6, 96, 19]], '#4a2614'); E(c, -124 + w * 1.6, 118, 14, 9, GRANA); E(c, 124 + w * 1.6, 118, 14, 9, GRANA); masa(c, [[0, -44, 96]], '#4a2614'); }
  if (q === 'nino') masa(c, [[0, -40, 96]], '#c98a35');
  // cuello, orejas, cabeza
  E(c, 0, 118, 42, 40, TINTA); E(c, 0, 116, 37, 38, piel);
  for (const l of [-1, 1]) { E(c, l * 92, 6, 21, 27, TINTA); E(c, l * 92, 6, 16, 22, piel); E(c, l * 93, 8, 8, 12, osc); }
  E(c, 0, 0, 97, 116, TINTA);
  p.sheet({ shadow: 0, texture: 0.2, edge: false }, () => {
    const gr = (p.context as C).createRadialGradient(-30, -44, 10, 0, 0, 125); gr.addColorStop(0, '#ffe6cd'); gr.addColorStop(0.55, piel); gr.addColorStop(1, '#d98a62');
    const pts: V[] = []; for (let i = 0; i < 44; i++) { const a = (i / 44) * 6.2832; pts.push({ x: Math.cos(a) * 92, y: Math.sin(a) * 111 }); }
    p.piece(pts, gr, { seed: 9, tear: 0.4, shadow: 0, edge: false, texture: 0 });
    p.inside(() => { const k = p.context as C; k.save(); k.globalAlpha = 0.6; rayado(k, 92, { ry: 111, n: 26, color: osc, grosor: 0.45, desde: -0.02 }); k.restore(); });
  });
  for (const l of [-1, 1]) { c.save(); c.globalAlpha = 0.5; E(c, l * 56, 36, 20, 13, '#ee5b5b'); c.restore(); }
  for (const l of [-1, 1]) ojo(c, l * 36, -8, 24, 27, g, q === 'conchi' ? '#2f8f5b' : '#6a4a2a', piel, q === 'conchi' || q === 'nina', l);
  c.lineCap = 'round'; c.strokeStyle = { manolo: '#6b6f78', conchi: '#7a2412', nina: '#3a1d0e', nino: '#8a5a1c' }[q]; c.lineWidth = q === 'manolo' ? 14 : 8;
  for (const l of [-1, 1]) { const b = g.ceja; c.beginPath(); c.moveTo(l * 15, -44 - Math.max(0, b) * 10 + (b < 0 ? 8 : 0)); c.quadraticCurveTo(l * 36, -58 - Math.max(0, b) * 10, l * 60, -44 - (b < 0 ? 6 : 0)); c.stroke(); }
  boca(c, 0, q === 'manolo' ? 72 : 60, 28, g, q === 'conchi' ? '#d41f3f' : TINTA, q === 'conchi');
  // nariz
  const nx = q === 'manolo' ? 21 : 11; E(c, 0, 24, nx + 3, nx * 0.85 + 3, TINTA); E(c, 0, 22.5, nx, nx * 0.85, q === 'manolo' ? '#f09a7c' : '#eda27c'); E(c, -nx * 0.35, 18, nx * 0.25, nx * 0.2, 'rgba(255,255,255,.7)');
  if (q === 'manolo') {
    for (const l of [-1, 1]) for (const [e, k] of [[4, TINTA], [0, '#d5d8dc']] as const) { c.fillStyle = k; c.beginPath(); c.moveTo(-l * e, 36 - e); c.bezierCurveTo(l * 34, 26 - e, l * 58, 44, l * (66 + e), 66 + e); c.bezierCurveTo(l * 40, 70 + e, l * 16, 66 + e, -l * e, 54 + e); c.fill(); }
    masa(c, [[-90, -30, 20], [-94, -4, 15], [90, -30, 20], [94, -4, 15]], '#d5d8dc', 4);
    c.strokeStyle = '#b06a48'; c.lineWidth = 3; c.beginPath(); c.moveTo(-30, -78); c.quadraticCurveTo(0, -86, 30, -78); c.stroke(); E(c, -28, -92, 22, 8, 'rgba(255,255,255,.65)', -0.35);
  }
  if (q === 'conchi') {
    masa(c, [[-66, -86, 30], [-30, -104, 32], [12, -106, 32], [52, -96, 30], [80, -66, 22]], '#cf4a2a', 4);
    for (const l of [-1, 1]) { E(c, l * 100, 48, 17, 17, TINTA); E(c, l * 100, 48, 12, 12, ORO); }
    const f = o.gafas ?? 0; if (f > 0) { const yy = -92 + 84 * f; c.save(); c.translate(0, yy); c.fillStyle = TINTA; for (const l of [-1, 1]) { c.beginPath(); c.moveTo(l * 4, -20); c.lineTo(l * 86, -34); c.quadraticCurveTo(l * 80, 32, l * 40, 32); c.quadraticCurveTo(l * 6, 30, l * 4, -20); c.fill(); } c.fillStyle = 'rgba(255,255,255,.8)'; for (const l of [-1, 1]) { c.beginPath(); c.moveTo(l * 40 - 18, -16); c.lineTo(l * 40 - 4, -18); c.lineTo(l * 40 - 16, 16); c.lineTo(l * 40 - 24, 10); c.fill(); } c.restore(); }
  }
  if (q === 'nina') { c.fillStyle = TINTA; c.beginPath(); c.ellipse(0, -80, 93, 52, 0, Math.PI, 0); c.fill(); c.fillStyle = '#5b3018'; c.beginPath(); c.ellipse(0, -80, 88, 47, 0, Math.PI, 0); c.quadraticCurveTo(0, -64, -88, -80); c.fill(); c.strokeStyle = '#2e1508'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, -126); c.lineTo(0, -74); c.stroke(); }
  if (q === 'nino') masa(c, [[-60, -84, 26], [-22, -100, 28], [20, -102, 28], [58, -88, 24]], '#dba047', 4);
  c.restore();
}
