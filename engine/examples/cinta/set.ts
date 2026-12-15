import { type V, hash, lerp } from '../../src';
import { C, type Kit, oval, rr } from './kit';

const GILL = '"Gillius ADF", "Gill Sans", sans-serif';

export function sky(k: Kit, w: number, h: number, stops: [number, string][]): void {
  const g = k.c.createLinearGradient(0, 0, 0, h);
  stops.forEach(([u, c]) => g.addColorStop(u, c));
  k.c.fillStyle = g; k.c.fillRect(0, 0, w, h);
}
export function rays(k: Kit, x: number, y: number, r: number, n: number, turn: number, color: string, alpha: number): void {
  const c = k.c; c.save(); c.globalAlpha = alpha; c.fillStyle = color; c.beginPath();
  for (let i = 0; i < n; i++) { const a = turn + (i / n) * Math.PI * 2, b = a + Math.PI / n; c.moveTo(x, y); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r); }
  c.fill(); c.restore();
}

/** Poster jet in profile, nose to the right, ~620 long. */
export function jet(k: Kit, x: number, y: number, s: number, rot: number): void {
  k.seed(7900);
  k.at(x, y, rot, s, s, () => k.sheet(() => {
    k.s([{ x: -250, y: -10 }, { x: -330, y: -160 }, { x: -262, y: -160 }, { x: -150, y: -30 }], C.red);
    k.s([{ x: -20, y: -18 }, { x: -150, y: -120 }, { x: -100, y: -120 }, { x: 90, y: -20 }], '#c9b48c');
    k.blob([{ x: -310, y: -24 }, { x: -120, y: -46 }, { x: 200, y: -46 }, { x: 300, y: -18 }, { x: 318, y: 6 }, { x: 250, y: 34 }, { x: -100, y: 36 }], C.cream);
    k.p.inside(() => { k.s(rr(-340, 12, 700, 14, 0), C.red); k.s(rr(-340, 30, 700, 30, 0), '#cdb58a'); k.s([{ x: 244, y: -40 }, { x: 290, y: -24 }, { x: 292, y: -10 }, { x: 240, y: -14 }], C.night); });
    for (let i = 0; i < 12; i++) k.s(oval(-190 + i * 34, -12, 7, 9, 10), C.night);
    k.s([{ x: 40, y: 14 }, { x: -170, y: 112 }, { x: -108, y: 112 }, { x: 130, y: 20 }], '#e3cda0');
    k.s(rr(-72, 66, 96, 30, 14), C.red);
  }, { shadow: 8, rim: '#ffffff', rimW: 4 }));
}

export interface View { from: number; to: number; t: number }
/** The window wall: sunset, jets, mullions. World y: 0 is the belt top. */
export function terminal(k: Kit, v: View, jetX: number, jetY: number, jetRot = -0.2): void {
  const c = k.c, top = -1500, sill = -210;
  const g = c.createLinearGradient(0, top, 0, sill);
  g.addColorStop(0, '#0f6b70'); g.addColorStop(0.35, '#58b7ab'); g.addColorStop(0.62, '#ffd27a'); g.addColorStop(0.86, '#f58a4b'); g.addColorStop(1, '#e2532f');
  c.fillStyle = g; c.fillRect(v.from, top, v.to - v.from, sill - top);
  const sx = (v.from + v.to) / 2 + 120;
  rays(k, sx, -330, 1500, 18, v.t * 0.05, '#fff1d6', 0.13);
  k.seed(8000);
  k.s(oval(sx, -330, 170), '#fff1c4');
  k.s(oval(sx, -330, 140), '#ffe08a');
  for (let i = -3; i < 4; i++) { const cx = Math.round(sx / 420) * 420 + i * 420 - ((v.t * 14) % 420), cy = -760 - hash(i + 50) * 420; k.s(rr(cx - 130, cy, 260, 34, 17), 'rgba(255,241,214,0.6)'); k.s(rr(cx - 60, cy - 26, 170, 34, 17), 'rgba(255,241,214,0.6)'); }
  // runway and control tower
  k.s([{ x: v.from, y: -262 }, { x: v.to, y: -262 }, { x: v.to, y: sill }, { x: v.from, y: sill }], '#7d2b33');
  const tx = sx - 420; k.s(rr(tx - 22, -520, 44, 270, 4), '#7d2b33'); k.s([{ x: tx - 66, y: -590 }, { x: tx + 66, y: -590 }, { x: tx + 46, y: -516 }, { x: tx - 46, y: -516 }], '#7d2b33'); k.s(rr(tx - 52, -574, 104, 26, 4), '#ffd27a');
  jet(k, jetX, jetY, 0.62, jetRot);
}
/** Mullions, floor strip and the hanging "3" sign, nearer than the sky. */
export function hall(k: Kit, v: View, signX: number): void {
  k.seed(8200);
  const step = 560, a = Math.floor(v.from / step) * step;
  k.sheet(() => {
    k.s([{ x: v.from - 20, y: -216 }, { x: v.to + 20, y: -216 }, { x: v.to + 20, y: 60 }, { x: v.from - 20, y: 60 }], C.teal);
    for (let x = a; x < v.to + step; x += step) k.s(rr(x - 17, -1560, 34, 1400, 4), C.night);
    k.s(rr(v.from - 20, -1010, v.to - v.from + 40, 24, 0), C.night);
    k.p.inside(() => { k.brush(v.from, -210, v.to - v.from, 200, '#8fd6c8', 60, 33, 0.2); k.s(rr(v.from - 20, -216, v.to - v.from + 40, 16, 0), C.mustard); });
  }, { shadow: 12 });
  sign(k, signX, -800, v.t);
}
export function sign(k: Kit, x: number, y: number, t: number): void {
  k.seed(8400);
  k.at(x, y, Math.sin(t * 1.3) * 0.015, 1, 1, () => {
    for (const d of [-150, 150]) k.line([{ x: d, y: -700 }, { x: d, y: -80 }], C.ink, 7);
    k.sheet(() => {
      k.s(rr(-226, -92, 452, 190, 18), C.mustard);
      k.s(rr(-214, -80, 428, 166, 12), C.ink);
      k.s(rr(60, -80, 154, 166, 12), C.mustard);
      k.text('CINTA', -76, -18, `bold 88px ${GILL}`, C.cream);
      k.text('EQUIPAJES', -76, 48, `bold 38px ${GILL}`, C.mustard);
      k.text('3', 137, 6, `bold 170px ${GILL}`, C.ink);
    }, { shadow: 14 });
  });
}
/** The carousel: overlapping rubber plates sliding by, and its steel skirt. `slide` moves the plates. */
export function belt(k: Kit, v: View, slide: number): void {
  k.seed(8600);
  k.sheet(() => {
    k.s([{ x: v.from - 40, y: -34 }, { x: v.to + 40, y: -34 }, { x: v.to + 40, y: 74 }, { x: v.from - 40, y: 74 }], '#2b3b48');
    k.p.inside(() => {
      const st = 150, a = Math.floor((v.from - slide) / st) - 1;
      for (let i = a; i * st + slide < v.to + st; i++) {
        const x = i * st + slide;
        k.s([{ x, y: -40 }, { x: x + 78, y: -40 }, { x: x + 30, y: 20 }, { x: x - 14, y: 80 }, { x: x - 92, y: 80 }, { x: x - 44, y: 20 }], i % 2 ? '#344957' : '#3d5564');
        k.line([{ x: x + 78, y: -38 }, { x: x + 30, y: 20 }, { x: x - 14, y: 78 }], '#17232d', 7);
        k.line([{ x: x + 68, y: -38 }, { x: x + 20, y: 20 }, { x: x - 24, y: 78 }], '#6f8d9c', 3);
      }
    });
  }, { shadow: 0, texture: 0.3 });
  k.sheet(() => {
    k.s([{ x: v.from - 40, y: 68 }, { x: v.to + 40, y: 68 }, { x: v.to + 40, y: 310 }, { x: v.from - 40, y: 310 }], '#c8bfae');
    k.p.inside(() => {
      k.s(rr(v.from - 40, 68, v.to - v.from + 80, 20, 0), '#fff6e2'); k.s(rr(v.from - 40, 128, v.to - v.from + 80, 46, 0), C.coral); k.s(rr(v.from - 40, 190, v.to - v.from + 80, 10, 0), C.teal);
      k.brush(v.from, 70, v.to - v.from, 240, '#8d8372', 50, 55, 0.3);
      for (let x = Math.floor(v.from / 460) * 460; x < v.to; x += 460) k.line([{ x, y: 70 }, { x, y: 310 }], '#8d8372', 4);
    });
  }, { shadow: 12 });
  k.s([{ x: v.from - 40, y: 308 }, { x: v.to + 40, y: 308 }, { x: v.to + 40, y: 1400 }, { x: v.from - 40, y: 1400 }], '#e0b678');
  k.s([{ x: v.from - 40, y: 308 }, { x: v.to + 40, y: 308 }, { x: v.to + 40, y: 356 }, { x: v.from - 40, y: 356 }], '#a5713d');
  for (let x = Math.floor(v.from / 300) * 300 - 300; x < v.to + 300; x += 300) k.line([{ x, y: 356 }, { x: x - 160, y: 1400 }], '#c99a5c', 6);
}
/** Taxi back seat seen from the front: rear window with the city sliding away. */
export function taxi(k: Kit, t: number): void {
  const c = k.c;
  sky(k, 1080, 1920, [[0, '#123a4a'], [1, '#0b2733']]);
  k.seed(8800);
  const win = rr(70, 330, 940, 520, 130, 8);
  c.save(); c.beginPath(); win.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.clip();
  const g = c.createLinearGradient(0, 330, 0, 850); g.addColorStop(0, '#2a2459'); g.addColorStop(0.6, '#c2456a'); g.addColorStop(1, '#ff9a4f'); c.fillStyle = g; c.fillRect(60, 320, 960, 540);
  for (let i = 0; i < 16; i++) { // buildings shrinking towards the vanishing point
    const u = ((i / 16 + t * 0.11) % 1), d = i % 2 ? 1 : -1, z = 1 - u, x = 540 + d * (60 + z * 640), w = 60 + z * 170, h = 90 + z * (220 + hash(i) * 330);
    k.s(rr(x - w / 2, 800 - h, w, h + 60, 4), `rgb(${40 + u * 70},${26 + u * 22},${72 + u * 10})`);
    for (let j = 0; j < 8; j++) if (hash(i * 9 + j) > 0.4) k.s(rr(x - w * 0.34 + (j % 2) * w * 0.4, 800 - h + 24 + Math.floor(j / 2) * 46 * (0.5 + z), w * 0.2, 22 * (0.5 + z), 2), '#ffd27a', 0.2);
  }
  k.s([{ x: 540 - 24, y: 770 }, { x: 540 + 24, y: 770 }, { x: 1040, y: 870 }, { x: 40, y: 870 }], '#3a2850');
  for (let i = 0; i < 5; i++) { const u = (i / 5 + 1 - (t * 1.3) % 1) % 1, y = 772 + u * u * 90; k.s(rr(540 - 4 - u * 8, y, 8 + u * 16, 6 + u * 16, 2), C.mustard, 0.2); }
  c.restore();
  k.sheet(() => { // window frame, parcel shelf and seat
    const outer = rr(36, 296, 1008, 588, 160, 8);
    k.s(outer, '#0a1d27'); c.save(); k.c.globalCompositeOperation = 'destination-out'; k.s(win, '#000'); c.restore(); k.c.globalCompositeOperation = 'source-over';
  }, { shadow: 10, rim: '#4f8c93', rimW: 5 });
  k.sheet(() => {
    k.blob([{ x: -60, y: 900 }, { x: 160, y: 800 }, { x: 540, y: 778 }, { x: 920, y: 800 }, { x: 1140, y: 900 }, { x: 1160, y: 2000 }, { x: -80, y: 2000 }], C.deep);
    k.p.inside(() => { for (let i = 0; i < 9; i++) k.line([{ x: i * 135, y: 780 }, { x: i * 135 + (i - 4) * 14, y: 2000 }], '#741022', 12); k.brush(0, 780, 1080, 700, '#e2677a', 60, 66, 0.2); });
  }, { shadow: 14, rim: '#e0657a', rimW: 8 });
  k.at(540, 296, Math.sin(t * 5) * 0.12, 1, 1, () => { k.line([{ x: 0, y: -4 }, { x: 0, y: 70 }], C.ink, 4); });
}
/** Suitcase lying on a lap, its lid falling open towards us. `u` 0 closed … 1 open. Origin: centre of its top edge. */
export function lapCase(k: Kit, x: number, y: number, u: number): void {
  k.seed(9100);
  k.at(x, y, 0, 1, 1, () => {
    if (u > 0.02) k.s(oval(0, 10, 300, 46 * u), '#7a1f3a');
    k.sheet(() => {
      k.s(rr(-330, 0, 660, 170, 34), C.black);
      k.p.inside(() => { for (let i = -7; i <= 7; i++) k.s(rr(i * 46 - 5, 0, 10, 180, 4), C.rib); k.brush(-330, 0, 660, 170, C.sheen, 30, 17, 0.3); });
      if (u < 0.5) k.s(rr(-330, -44 * (1 - u * 2), 660, 60, 26), '#383345');
      else { const h = 190 * (u - 0.5) * 2; k.s(rr(-336, 4, 672, h + 12, 30), C.rib); k.p.inside(() => { k.s(rr(-312, 8, 624, h - 12, 20), C.pink); for (let i = 0; i < 14; i++) k.s(oval(-280 + i * 43, 30 + (i % 2) * 60, 7), C.cream, 0.2); }); }
      k.s(rr(-50, u < 0.5 ? 18 : 190 * u, 100, 26, 13), C.ink);
    }, { shadow: 14, rim: 'rgba(255,190,130,0.9)', rimW: 6 });
  });
}
export type { V };
export { lerp };
