import { hash, ramp } from '../../src';
import { C, type Ink, type Pt } from './ink';

/** Cutaways drawn as full sheets of aged tattoo flash, in screen space. */
function sheet(k: Ink, t: number): void {
  const c = k.ctx, g = c.createRadialGradient(540, 800, 200, 540, 900, 1200); g.addColorStop(0, '#f6e3b8'); g.addColorStop(0.7, '#ecd097'); g.addColorStop(1, '#b98445'); c.fillStyle = g; c.fillRect(0, 0, 1080, 1920);
  for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(140,84,36,${0.05 + hash(i) * 0.12})`; c.beginPath(); c.arc(hash(i * 3.3) * 1080, hash(i * 7.1) * 1920, 2 + hash(i + 4) * 7, 0, 7); c.fill(); }
  c.strokeStyle = C.redD; c.lineWidth = 9; c.strokeRect(34, 34, 1012, 1852); c.lineWidth = 3; c.strokeRect(52, 52, 976, 1816); void t;
}

export function audioCard(k: Ink, t: number, u: number): void {
  sheet(k, t); const pop = 1 + Math.exp(-u * 9) * 0.25;
  k.at(540, 830, -0.05 + Math.sin(t * 22) * 0.008, pop * 0.94, pop * 0.94, () => {
    const body = new Path2D(), scr = new Path2D(); body.roundRect(-244, -420, 488, 840, 56); scr.roundRect(-214, -350, 428, 706, 14);
    k.paint(body, '#2b3340', { seed: 400, w: 13, shade: [0.4, 1] }, [[-244, -420], [244, 420]]); k.paint(scr, '#dff0e4', { seed: 401, w: 7 }, [[-212, -340], [212, 350]]); k.line([[-40, 388], [40, 388]], '#8b98a6', 10, 399);
    k.text('VANESA ♥', 0, -282, '900 46px Bitter, DejaVu Sans', C.ink);
    k.line([[-200, -258], [200, -258]], C.ink, 5, 402);
    const c = k.ctx, p = new Path2D(); p.roundRect(-186, -220, 372, 190, 28); k.paint(p, '#fffaf0', { seed: 403, w: 9 }, [[-186, -220], [186, -30]]);
    k.poly([[-160, -158], [-160, -92], [-106, -125]], C.red, { seed: 404, w: 7 });
    for (let i = 0; i < 19; i++) { const h = 12 + hash(i * 3.7) * 58 * (0.7 + 0.3 * Math.sin(t * 14 + i)); c.fillStyle = i / 19 < u * 0.3 ? C.red : C.navy; c.fillRect(-84 + i * 13.4, -125 - h / 2, 8, h); }
    k.text(`${Math.min(7, Math.floor(ramp(u, 0, 0.75) * 7.01))}:00`, 118, -48, '900 40px Bitter, serif', C.red);
    k.text('«Vane, tía…', -10, 46, 'italic 700 46px Bitter, serif', C.ink); k.text('no eres tú…»', -10, 106, 'italic 700 46px Bitter, serif', C.ink);
    k.shape([[0, 190], [34, 156], [82, 176], [78, 232], [0, 312], [-78, 232], [-82, 176], [-34, 156]], C.red, { seed: 410, w: 10, shade: [0.5, 1] });
    k.line([[4, 178], [-18, 216], [20, 244], [-8, 300]], C.ink, 11, 411);
  });
  if (u > 0.6) k.at(730, 385, 0.1, 1, 1, () => { k.scroll(370, 130, 420, { u: ramp(u, 0.6, 0.8), fill: C.gold, w: 10 }); k.text('¡7 MINUTOS!', 0, 22, '900 58px Bitter, serif', C.ink); });
}

export function carCard(k: Ink, t: number, u: number): void {
  sheet(k, t); const b = Math.abs(Math.sin(t * 9)) * 12, pop = 1 + Math.exp(-u * 9) * 0.2, c = k.ctx;
  // sunburst
  c.save(); c.globalAlpha = 0.5; c.fillStyle = '#e79a4a'; for (let i = 0; i < 14; i++) { const g = Math.PI + (i / 14) * Math.PI + t * 0.05, w = 0.11; c.beginPath(); c.moveTo(540, 1010); c.lineTo(540 + Math.cos(g) * 1100, 1010 + Math.sin(g) * 1100); c.lineTo(540 + Math.cos(g + w) * 1100, 1010 + Math.sin(g + w) * 1100); c.fill(); } c.restore();
  k.at(540, 850 - b, Math.sin(t * 9) * 0.012, pop, pop, () => {
    // windscreen and the other one, singing
    k.shape([[-270, -20], [-216, -230], [0, -262], [216, -230], [270, -20]], '#bfe0e2', { seed: 430, w: 12 });
    const s = Math.sin(t * 9) * 0.08;
    k.at(96, -40, s, 1, 1, () => { k.shape([[-92, 20], [-104, -110], [-40, -186], [44, -186], [106, -110], [94, 20]], '#1d1a24', { seed: 431, w: 8 }); k.shape([[-56, -20], [-62, -100], [0, -146], [62, -100], [56, -20], [0, 16]], '#e9b48e', { seed: 432, w: 8 }); for (const q of [-1, 1]) k.line([[q * 12, -86], [q * 26, -96], [q * 42, -84]], C.ink, 8, 433 + q); const o = 12 + Math.abs(Math.sin(t * 11)) * 24; k.oval(0, -34, 20, o, '#7e0f22', { seed: 436, w: 7 }); k.line([[60, 10], [34, -14]], C.ink, 14, 437); k.oval(26, -22, 15, 18, '#777', { seed: 438, w: 6 }); });
    k.at(-104, -40, -s, 1, 1, () => { k.shape([[-60, 20], [-64, -90], [0, -140], [64, -90], [60, 20]], '#dfa37c', { seed: 440, w: 8 }); k.shape([[-70, -80], [-40, -152], [40, -152], [70, -80], [0, -104]], '#3b2418', { seed: 441, w: 8 }); for (const q of [-1, 1]) { const h = new Path2D('M0 10 C-26 -10 -14 -28 0 -14 C14 -28 26 -10 0 10Z'); c.save(); c.translate(q * 26, -58); c.scale(1.25, 1.25); c.fillStyle = C.red; c.fill(h); c.restore(); } k.line([[-30, -18], [0, -2], [30, -18]], C.ink, 9, 443); });
    k.shape([[-330, 0], [-270, -42], [0, -54], [270, -42], [330, 0], [350, 130], [300, 190], [-300, 190], [-350, 130]], C.red, { seed: 445, w: 13, shade: [0, 1] });
    k.shape([[-150, 50], [0, 40], [150, 50], [130, 132], [0, 142], [-130, 132]], '#dfe8ea', { seed: 446, w: 9 }); for (let i = -4; i <= 4; i++) k.line([[i * 29, 52], [i * 27, 130]], C.ink, 6, 447 + i);
    for (const q of [-1, 1]) { k.oval(q * 238, 72, 56, 56, C.gold, { seed: 456 + q, w: 11 }); k.oval(q * 238, 72, 30, 30, '#fffaf0', { seed: 459 + q, w: 5 }); k.poly([[q * 190, 190], [q * 300, 190], [q * 296, 262], [q * 196, 262]], '#25222c', { seed: 461 + q, w: 8 }); }
    k.poly([[-345, 160], [345, 160], [345, 200], [-345, 200]], '#cfdade', { seed: 464, w: 9 }); k.poly([[-92, 152], [92, 152], [92, 212], [-92, 212]], '#fffaf0', { seed: 465, w: 7 }); k.text('R♥BER', 0, 198, '900 42px Bitter, DejaVu Sans', C.navy);
  });
  const note = (x: number, y: number, s: number, col: string): void => k.at(x, y, Math.sin(t * 5 + x) * 0.25, s, s, () => { k.line([[22, 0], [22, -86], [62, -70]], C.ink, 12, 470); k.oval(0, 2, 25, 18, col, { seed: 471, w: 8 }, -0.4); });
  ([[760, 470, C.red], [880, 560, C.navy], [560, 400, C.gold], [300, 470, C.navy], [930, 400, C.gold]] as [number, number, string][]).forEach(([x, y, col], i) => { const q = ramp(u, i * 0.12, i * 0.12 + 0.2); if (q > 0) note(x, y - Math.sin(t * 3 + i) * 14, q * (1 + (i % 2) * 0.3), col); });
}
export type { Pt };
