import { clamp, hash, lerp } from '../../src';
import { C, type Ink, type Pt } from './ink';

/** What a tattoo is doing this frame. */
export interface Act { t: number; open: number; shout: number; fear: number; look: [number, number]; blink: number; mood: number }

const B = '900 92px Bitter, serif';
const mir = (p: Pt[], s: number): Pt[] => p.map(([x, y]) => [x * s, y]);

function eye(k: Ink, x: number, y: number, rx: number, ry: number, a: Act, o: { seed: number; lid: string; lash?: number; iris?: string; low?: number; pupil?: number }): void {
  const c = k.ctx, big = 1 + a.shout * 0.16 + a.fear * 0.14; rx *= big; ry *= big;
  const p = k.oval(x, y, rx, ry, '#fffaf0', { seed: o.seed, w: 7 });
  c.save(); c.clip(p);
  const px = x + a.look[0] * rx * 0.42, py = y + a.look[1] * ry * 0.42, r = Math.min(rx, ry) * (o.pupil ?? 0.6) * (1 - a.fear * 0.35);
  if (o.iris) { c.fillStyle = o.iris; c.beginPath(); c.arc(px, py, r * 1.35, 0, 7); c.fill(); }
  c.fillStyle = C.ink; c.beginPath(); c.arc(px, py, r, 0, 7); c.fill();
  c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(px - r * 0.34, py - r * 0.38, r * 0.34, 0, 7); c.arc(px + r * 0.36, py + r * 0.34, r * 0.15, 0, 7); c.fill();
  const lid = Math.max(a.blink, (o.low ?? 0) * (1 - Math.max(a.shout, a.fear)));
  if (lid > 0.02) { c.fillStyle = o.lid; c.fillRect(x - rx - 5, y - ry - 8, rx * 2 + 10, (ry * 2 + 8) * lid + 3); c.fillStyle = C.ink; c.fillRect(x - rx - 5, y - ry - 8 + (ry * 2 + 8) * lid, rx * 2 + 10, 7); }
  if (a.blink > 0.5) k.line([[x - rx, y + ry * 0.05], [x, y + ry * 0.5], [x + rx, y + ry * 0.05]], C.ink, 9, o.seed);
  c.restore();
  if (o.lash) for (let i = 0; i < 4; i++) { const g = -Math.PI / 2 + o.lash * (0.25 + i * 0.33); k.line([[x + Math.cos(g) * rx, y + Math.sin(g) * ry], [x + Math.cos(g) * (rx + 20), y + Math.sin(g) * (ry + 22) - 4]], C.ink, 6, o.seed + i); }
}

function mouth(k: Ink, x: number, y: number, w: number, a: Act, o: { seed: number; lips?: string; teeth?: boolean; frown?: number }): void {
  const h = 4 + a.open * w * (0.5 + a.shout * 0.45), f = (o.frown ?? 0) * 14, c = k.ctx;
  if (a.open < 0.06) { k.line([[x - w / 2, y + f], [x, y + 8 - f], [x + w / 2, y + f]], o.lips ?? C.ink, o.lips ? 15 : 8, o.seed); if (o.lips) k.line([[x - w / 2, y + f], [x, y + 8 - f], [x + w / 2, y + f]], C.ink, 4, o.seed); return; }
  const pts: Pt[] = [[x - w / 2, y + f], [x - w * 0.22, y - 8], [x + w * 0.22, y - 8], [x + w / 2, y + f], [x + w * 0.3, y + h], [x, y + h * 1.2], [x - w * 0.3, y + h]];
  const p = k.shape(pts, '#5a0d18', { seed: o.seed, w: o.lips ? 20 : 8, line: o.lips ?? C.ink });
  c.save(); c.clip(p); c.fillStyle = C.tongue; c.beginPath(); c.ellipse(x, y + h * 1.15, w * 0.3, h * 0.5, 0, 0, 7); c.fill();
  if (o.teeth !== false) { c.fillStyle = '#fffaf0'; c.fillRect(x - w * 0.32, y - 12, w * 0.64, 10 + Math.min(14, h * 0.25)); } c.restore();
  if (o.lips) k.stroke(p, C.ink, 4);
}

/** Old-school rays popping around a tattoo that shouts. */
export function rays(k: Ink, r0: number, r1: number, u: number, seed: number, color = C.ink): void {
  if (u < 0.03) return;
  for (let i = 0; i < 22; i++) { const g = (i / 22) * Math.PI * 2 + 0.07 + (hash(seed + i + k.boil) - 0.5) * 0.05, long = i % 2 ? 0.55 : 1, a = r0 + (1 - u) * 60, b = a + (r1 - r0) * long * u, w = 0.028;
    const c = k.ctx; c.fillStyle = i % 2 ? C.red : color; c.beginPath(); c.moveTo(Math.cos(g - w) * a, Math.sin(g - w) * a); c.lineTo(Math.cos(g) * b, Math.sin(g) * b); c.lineTo(Math.cos(g + w) * a, Math.sin(g + w) * a); c.fill(); }
}

export function rose(k: Ink, x: number, y: number, r: number, seed: number, rot = 0): void {
  k.at(x, y, rot, r / 60, r / 60, () => {
    for (const s of [-1, 1]) k.shape([[s * 30, 22], [s * 78, 14], [s * 108, 46], [s * 70, 62]], C.green, { seed: seed + s + 3, shade: [-s, 0], w: 7 });
    const o: Pt[] = []; for (let i = 0; i < 10; i++) { const g = (i / 10) * 6.283, q = i % 2 ? 66 : 54; o.push([Math.cos(g) * q, Math.sin(g) * q]); }
    k.shape(o, C.red, { seed, shade: [0.4, 1], dens: 1.2, w: 8 });
    k.line([[-46, 4], [-24, 40], [16, 44], [46, 14]], C.ink, 6, seed + 11); k.line([[40, -22], [24, 18], [-12, 22], [-30, -8]], C.ink, 6, seed + 12);
    k.line([[-28, -30], [2, -46], [26, -24], [8, 2], [-12, -8], [0, -24]], C.ink, 6, seed + 13);
  });
}

export function swallow(k: Ink, a: Act): void {
  const flap = Math.sin(a.t * (7 + a.shout * 16)) * (0.1 + a.shout * 0.2) + a.shout * -0.12, sway = Math.sin(a.t * 2.6) * 0.06;
  k.at(0, 110, sway, 1, 1, () => { for (const s of [-1, 1]) k.shape(mir([[8, -10], [62, 60], [96, 190], [128, 268], [66, 218], [22, 130], [-8, 40]], s), C.navy, { seed: 20 + s, shade: [0, -1] }); });
  for (const s of [-1, 1]) k.at(s * 62, -6, s * flap, s, 1, () => {
    k.shape([[-20, -34], [70, -118], [180, -200], [292, -232], [330, -224], [304, -176], [318, -150], [270, -124], [272, -92], [216, -74], [210, -38], [150, -28], [130, 10], [66, 22], [0, 56]], C.navy, { seed: 30, shade: [-0.5, 1], dens: 0.9, w: 10 });
    k.line([[10, -20], [90, -82], [186, -140], [262, -168]], C.navyL, 13, 33); k.line([[24, 10], [90, -38], [160, -78]], C.navyL, 11, 34);
    for (const [x, y, u, v] of [[250, -176, 300, -176], [214, -132, 266, -122], [156, -86, 210, -72], [98, -42, 146, -28]]) k.line([[x, y], [u, v]], C.ink, 7, 35 + x);
  });
  k.shape([[0, -120], [78, -84], [92, 10], [58, 108], [0, 150], [-58, 108], [-92, 10], [-78, -84]], C.navy, { seed: 40, w: 10 });
  k.shape([[0, -30], [56, -10], [58, 60], [0, 132], [-58, 60], [-56, -10]], C.cream, { seed: 41, w: 5, shade: [0, 1], dens: 0.5 });
  k.at(0, -96 - a.open * 6, Math.sin(a.t * 3.1) * 0.05, 1, 1, () => {
    k.shape([[0, -112], [74, -92], [112, -20], [92, 54], [0, 92], [-92, 54], [-112, -20], [-74, -92]], C.navy, { seed: 42, shade: [0.6, 0.7], dens: 0.7, w: 10 });
    k.shape([[0, 4], [66, 10], [72, 50], [0, 86], [-72, 50], [-66, 10]], C.red, { seed: 43, w: 5, shade: [0, 1], dens: 0.7 });
    k.line([[-58, -82], [-18, -98]], C.navyL, 12, 48);
    for (const s of [-1, 1]) { eye(k, s * 45, -26, 35, 40, a, { seed: 44 + s, lid: C.navyL, lash: s }); k.line([[s * 22, -84 + a.mood * 10 - a.shout * 8], [s * 70, -86 - a.mood * 10 - a.shout * 8]], C.ink, 10, 46 + s); }
    const g = a.open * (24 + a.shout * 18);
    if (a.open > 0.05) k.shape([[-32, 12], [32, 12], [18, 22 + g], [0, 32 + g * 1.3], [-18, 22 + g]], '#5a0d18', { seed: 49, w: 7 });
    k.shape([[-24, 20 + g], [0, 24 + g], [24, 20 + g], [0, 46 + g * 1.25]], C.goldD, { seed: 50, w: 7, amp: 0.5 });
    k.shape([[-40, 10], [0, -14], [40, 10], [0, 36]], C.gold, { seed: 51, w: 8, amp: 0.6 });
  });
}

export function anchor(k: Ink, a: Act): void {
  const sw = Math.sin(a.t * 1.7) * 12;
  k.line([[-170, -150], [-210, -40 + sw], [-110, 60], [60, 120], [150, 190 + sw], [60, 262], [-60, 300 + sw]], C.ink, 36, 60); k.line([[-170, -150], [-210, -40 + sw], [-110, 60], [60, 120], [150, 190 + sw], [60, 262], [-60, 300 + sw]], '#d9ab62', 22, 60);
  k.shape([[-176, -176], [0, -186], [176, -176], [176, -138], [0, -146], [-176, -138]], C.goldD, { seed: 61, shade: [0, 1] });
  for (const s of [-1, 1]) k.oval(s * 186, -157, 27, 27, C.gold, { seed: 62 + s, shade: [0.5, 1] });
  // crown and flukes
  k.shape([[0, 170], [70, 178], [150, 130], [196, 56], [160, 52], [226, -22], [264, 78], [236, 74], [188, 178], [90, 246], [0, 284], [-90, 246], [-188, 178], [-236, 74], [-264, 78], [-226, -22], [-160, 52], [-196, 56], [-150, 130], [-70, 178]], C.steel, { seed: 64, shade: [0.2, 1], dens: 1.1, w: 10, amp: 0.7 });
  k.shape([[-50, -160], [50, -160], [112, -96], [118, -10], [88, 66], [46, 108], [42, 208], [-42, 208], [-46, 108], [-88, 66], [-118, -10], [-112, -96]], C.steel, { seed: 65, shade: [1, 0.3], dens: 0.9, w: 10 });
  k.line([[-88, -70], [-94, -10]], '#b9d0d6', 12, 66);
  k.line([[-50, 152], [50, 134]], C.ink, 34, 67); k.line([[-50, 152], [50, 134]], '#d9ab62', 20, 67); k.line([[-50, 186], [50, 168]], C.ink, 34, 68); k.line([[-50, 186], [50, 168]], '#d9ab62', 20, 68);
  for (const s of [-1, 1]) { eye(k, s * 46, -72, 33, 34, a, { seed: 70 + s, lid: '#5c7b88', low: 0.32 });
    k.shape([[s * 12, -116 + a.mood * 8], [s * 50, -136 - a.shout * 10 - a.open * 5], [s * 98, -112], [s * 54, -106 - a.open * 5]], '#fffaf0', { seed: 72 + s, w: 6 }); }
  mouth(k, 0, 28, 62, a, { seed: 74, teeth: false });
  for (const s of [-1, 1]) k.shape([[0, -20], [s * 46, -26], [s * 98, 8], [s * 128, 0 - a.open * 14], [s * 108, 38 - a.open * 8], [s * 54, 34], [0, 12]], '#fffaf0', { seed: 75 + s, w: 7, shade: [0, 1], dens: 0.5 });
  k.oval(0, -28, 23, 18, '#e39a86', { seed: 77, w: 7 });
  // sailor cap
  k.at(6, -178 - a.open * 5, -0.1 + a.open * 0.03, 1, 1, () => {
    k.shape([[-112, -12], [-128, -66], [-60, -106], [40, -110], [124, -72], [112, -12], [0, -4]], '#fffaf0', { seed: 78, w: 10, shade: [0.4, 1], dens: 0.6 });
    k.shape([[-112, -24], [0, -12], [112, -24], [106, 16], [0, 28], [-106, 16]], C.navy, { seed: 79, w: 9 });
    k.text('★', 0, 22, '40px DejaVu Sans', C.gold); k.line([[106, 0], [142, 24], [130, 66]], C.red, 13, 80);
  });
}

export function skull(k: Ink, a: Act): void {
  const j = a.open * (46 + a.shout * 20);
  k.shape([[-84, 86 + j], [-92, 150 + j], [-52, 202 + j], [0, 212 + j], [52, 202 + j], [92, 150 + j], [84, 86 + j]], C.cream, { seed: 90, w: 10, shade: [0, 1], dens: 0.9 });
  if (j > 2) { k.ctx.fillStyle = '#2a0d14'; k.ctx.fillRect(-70, 92, 140, 34 + j); }
  for (let i = -2; i <= 2; i++) k.poly([[i * 29 - 14, 106 + j], [i * 29 + 14, 106 + j], [i * 29 + 12, 142 + j], [i * 29 - 12, 142 + j]], '#fffaf0', { seed: 91 + i, w: 6 });
  k.shape([[0, -190], [104, -170], [168, -84], [164, 10], [124, 58], [106, 112], [56, 124], [0, 122], [-56, 124], [-106, 112], [-124, 58], [-164, 10], [-168, -84], [-104, -170]], C.cream, { seed: 96, w: 11, shade: [0.7, 0.7], dens: 0.9 });
  k.line([[46, -186], [34, -150], [58, -132], [44, -104]], C.ink, 6, 97);
  for (const s of [-1, 1]) {
    k.shape([[s * 22, -20], [s * 40, -62], [s * 92, -70], [s * 120, -26], [s * 98, 22], [s * 46, 26]], '#1c1220', { seed: 98 + s, w: 8 });
    const c = k.ctx, x = s * 71 + a.look[0] * 20, y = -22 + a.look[1] * 18, r = 20 + a.shout * 8 + a.fear * 5;
    if (a.blink > 0.5) k.line([[s * 46, -18], [s * 98, -18]], C.gold, 8, 99); else { c.fillStyle = C.gold; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = C.ink; c.beginPath(); c.arc(x, y, r * 0.45, 0, 7); c.fill(); c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(x - 7, y - 8, 5, 0, 7); c.fill(); }
    k.line([[s * 26, -84 + a.mood * 10], [s * 70, -100 - a.open * 8], [s * 122, -82 - a.mood * 6]], C.ink, 11, 102 + s);
    k.line([[s * 104, 48], [s * 80, 66], [s * 84, 88]], C.ink, 6, 104 + s);
  }
  k.shape([[0, 22], [20, 54], [8, 60], [0, 48], [-8, 60], [-20, 54]], '#1c1220', { seed: 106, w: 4 });
  for (let i = -3; i <= 3; i++) k.poly([[i * 25 - 12, 82], [i * 25 + 12, 82], [i * 25 + 11, 120], [i * 25 - 11, 120]], i === 1 ? C.gold : '#fffaf0', { seed: 107 + i, w: 6 });
  rose(k, -112, -158, 66, 115, -0.3); rose(k, -10, -204, 50, 125, 0.1);
}

export function tiger(k: Ink, a: Act, cute: number, name: number): void {
  for (const s of [-1, 1]) { k.oval(s * 142, -148, 58, 58, C.orange, { seed: 130 + s, w: 10, shade: [0, 1] }); k.oval(s * 142, -144, 28, 30, '#f6c9a0', { seed: 133 + s, w: 5 }); }
  const furry: Pt[] = []; for (let i = 0; i < 26; i++) { const g = (i / 26) * 6.283, q = i % 2 ? 1 : 1.09; furry.push([Math.cos(g) * 206 * q, Math.sin(g) * 188 * q]); }
  k.shape(furry, C.orange, { seed: 136, w: 11, shade: [0.5, 1], dens: 0.8 });
  const n = 'JENNIFER';
  k.text(n, 0, -84, '900 66px Bitter, serif', `rgba(27,60,86,${lerp(0.34, 1, name)})`, name > 0.1 ? { out: `rgba(255,243,214,${name})`, w: 14 } : {});
  const st = (p: Pt[], i: number): void => { k.ctx.save(); k.ctx.globalAlpha = 1 - name * 0.82; k.shape(p, C.ink, { seed: 140 + i, w: 3 }); k.ctx.restore(); };
  st([[0, -186], [16, -120], [0, -58], [-16, -120]], 0);
  for (const s of [-1, 1]) { st(mir([[44, -178], [68, -120], [46, -66], [34, -120]], s), 1); st(mir([[96, -158], [122, -108], [96, -62], [88, -110]], s), 2);
    k.shape(mir([[204, -26], [148, -18], [124, -2], [160, 6]], s), C.ink, { seed: 145, w: 3 }); k.shape(mir([[200, 34], [150, 30], [128, 44], [166, 54]], s), C.ink, { seed: 146, w: 3 }); k.shape(mir([[176, 92], [136, 78], [116, 90], [146, 108]], s), C.ink, { seed: 147, w: 3 }); }
  for (const s of [-1, 1]) { k.oval(s * 72, -22, 50, 42 + cute * 14, '#fff3dc', { seed: 148 + s, w: 0 }); eye(k, s * 70, -20, lerp(32, 46, cute), lerp(25, 50, cute), a, { seed: 150 + s, lid: C.orange, iris: cute > 0.5 ? '#5aa35c' : C.gold, pupil: lerp(0.38, 0.74, cute) });
    k.line([[s * 22, lerp(-42, -84, cute)], [s * 112, lerp(-76, -92, cute)]], C.ink, lerp(17, 9, cute), 152 + s); }
  for (const s of [-1, 1]) k.shape([[0, 34], [s * 52, 28], [s * 98, 70], [s * 64, 116], [0, 104]], '#fff3dc', { seed: 154 + s, w: 8, shade: [0, 1], dens: 0.4 });
  k.shape([[-34, 26], [0, 18], [34, 26], [0, 62]], '#d9606a', { seed: 156, w: 8 });
  if (cute < 0.5) {
    const p = k.shape([[-62, 96], [0, 78], [62, 96], [52, 152], [0, 172], [-52, 152]], '#5a0d18', { seed: 157, w: 9 });
    k.ctx.save(); k.ctx.clip(p); k.ctx.fillStyle = C.tongue; k.ctx.beginPath(); k.ctx.ellipse(0, 164, 34, 26, 0, 0, 7); k.ctx.fill(); k.ctx.restore();
    for (const s of [-1, 1]) { k.poly([[s * 50, 92], [s * 26, 88], [s * 36, 132]], '#fffaf0', { seed: 158, w: 6 }); k.poly([[s * 40, 160], [s * 22, 166], [s * 30, 134]], '#fffaf0', { seed: 159, w: 6 }); }
  } else mouth(k, 0, 88, 34, a, { seed: 160, teeth: false, frown: -0.5 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.line([[s * 76, 74 + i * 14], [s * 190, 58 + i * 28], [s * 238, 64 + i * 36 + Math.sin(a.t * 5 + i) * 4]], C.ink, 5, 162 + i);
}

/** 2 drawn stroke by stroke: points along the numeral. */
export const TWO: Pt[] = [[-30, -22], [-24, -42], [0, -52], [26, -42], [32, -18], [16, 6], [-12, 26], [-34, 44], [0, 42], [38, 42]];
export const R2 = { x: -118, y: 284 }, R3 = { x: 132, y: 284 };

export interface Vane { tears: number; ribbon: number; two: number; three: number }
export function vanesa(k: Ink, a: Act, o: Vane): void {
  const beat = 1 + Math.max(0, Math.sin(a.t * 6.2)) ** 6 * 0.025 + a.open * 0.02;
  for (let i = 0; i < 17; i++) { const g = -Math.PI * (0.06 + (i / 16) * 0.88), r = i % 2 ? 262 : 290; k.line([[Math.cos(g) * 232, Math.sin(g) * 214 + 10], [Math.cos(g) * r, Math.sin(g) * (r - 14) + 10]], i % 2 ? C.gold : C.ink, 12, 170 + i); }
  k.at(0, 0, 0, beat, beat, () => {
    k.shape([[0, -122], [34, -178], [108, -206], [188, -164], [212, -78], [186, 24], [112, 128], [0, 232], [-112, 128], [-186, 24], [-212, -78], [-188, -164], [-108, -206], [-34, -178]], C.red, { seed: 190, w: 12, shade: [0.5, 1], dens: 1 });
    k.line([[-174, -108], [-146, -158], [-104, -176]], '#f4a39b', 17, 191); k.line([[-182, -70], [-181, -62]], '#f4a39b', 15, 192);
    for (const s of [-1, 1]) {
      k.oval(s * 122, 6, 32, 21, '#e8606a', { seed: 193, w: 0 });
      eye(k, s * 70, -62, 46, 52, a, { seed: 194 + s, lid: '#7a3f8f', lash: s, iris: C.green, low: 0.16 });
      k.line([[s * 34, -136 - a.shout * 10 - a.fear * 16], [s * 78, -146 - a.shout * 12], [s * 120, -128 + a.fear * 14]], C.ink, 10, 196 + s);
    }
    k.oval(86, 34, 6, 6, C.ink, { seed: 198, w: 0 });
    mouth(k, 0, 36, 84, a, { seed: 199, lips: '#7e0f22', frown: a.fear * 0.9 });
    const c = k.ctx;
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const u = (a.t * 0.9 + i * 0.5 + (s > 0 ? 0.25 : 0)) % 1; if (o.tears < 0.1) continue;
      c.save(); c.globalAlpha = o.tears * (1 - u * u); k.shape([[s * 92, -18 + u * 130], [s * 92 + 14, 14 + u * 130], [s * 92, 28 + u * 130], [s * 92 - 14, 14 + u * 130]], '#6fb7d8', { seed: 200 + i, w: 5 }); c.restore(); }
  });
  const c = k.ctx;
  if (o.ribbon > 0.01) k.at(R2.x, R2.y, -0.03, 1, 1, () => { k.ctx.save(); k.ctx.globalAlpha = clamp(o.ribbon * 2); k.scroll(170, 112, 210, { u: clamp(o.ribbon), bend: 7 }); k.ctx.restore(); if (o.two > 0) partial(k, TWO, o.two, C.red, 21); });
  if (o.three > 0.01) k.at(R3.x, R3.y, 0.04, 1, 1, () => { c.save(); c.globalAlpha = clamp(o.three * 1.5); c.setLineDash([16, 11]); k.scroll(170, 112, 220, { u: clamp(o.three), bend: 7, line: C.stencil, fill: 'rgba(150,110,225,.28)', w: 7 }); c.setLineDash([]); k.text('?', 0, 34, '900 92px Bitter, serif', C.stencil); c.restore(); });
  k.at(0, 150, 0, 1, 1, () => { k.scroll(470, 122, 205, { bend: 15, w: 10 }); c.font = B; 'VANESA'.split('').forEach((ch, i) => { const x = (i - 2.5) * 70; k.text(ch, x, 40 - (x * x) / 3600 * 1.1, B, C.ink, { rot: -x * 0.00012 }); }); });
}

export function partial(k: Ink, pts: Pt[], u: number, color: string, w: number): Pt {
  const n = (pts.length - 1) * clamp(u), i = Math.min(pts.length - 2, Math.floor(n)), f = n - i, tip: Pt = [lerp(pts[i][0], pts[i + 1][0], f), lerp(pts[i][1], pts[i + 1][1], f)];
  const q = [...pts.slice(0, i + 1), tip]; k.line(q, C.ink, w + 9, 230, 0.4); k.line(q, color, w, 230, 0.4); return tip;
}

/** Black-gloved hand with a brass coil machine; the needle tip is at 0,0 and it points left. */
export function machine(k: Ink, t: number, on: number): void {
  const c = k.ctx, z = on * Math.sin(t * 190) * 3;
  k.line([[z, 0], [70, 0]], '#dfe8ec', 6, 240, 0);
  c.save(); c.translate(0, on * Math.sin(t * 150) * 1.2); c.shadowColor = 'rgba(40,10,10,.45)'; c.shadowBlur = 34; c.shadowOffsetX = -14; c.shadowOffsetY = 26;
  k.poly([[46, -10], [110, -20], [110, 20], [46, 10]], '#cfdade', { seed: 241, w: 7 });
  // sleeve + back of the hand
  k.shape([[300, 60], [430, 40], [760, 190], [1300, 420], [1200, 760], [640, 420], [400, 260], [300, 170]], '#23222b', { seed: 242, w: 10 }); c.shadowColor = 'transparent';
  k.line([[470, 110], [760, 240], [1100, 390]], '#4b4a59', 16, 243);
  k.poly([[104, -32], [330, -38], [330, 38], [104, 32]], '#8f2f2c', { seed: 244, w: 9 }); for (let i = 0; i < 8; i++) k.line([[126 + i * 26, -30], [126 + i * 26, 30]], '#5c1a1b', 7, 245 + i, 0);
  // frame and coils
  k.poly([[322, -30], [560, -46], [584, -220], [552, -226], [520, -92], [360, -80], [352, -190], [318, -188]], C.goldD, { seed: 255, w: 9, shade: [1, 0] });
  for (const x of [392, 466]) { k.poly([[x, -196], [x + 58, -198], [x + 60, -86], [x + 2, -84]], C.red, { seed: 256 + x, w: 8, shade: [1, 0] }); for (let i = 0; i < 5; i++) k.line([[x + 4, -178 + i * 19], [x + 56, -180 + i * 19]], C.redD, 5, 257 + i, 0); k.poly([[x - 6, -216], [x + 64, -218], [x + 64, -196], [x - 6, -194]], C.gold, { seed: 258 + x, w: 7 }); }
  k.line([[338, -206 + z], [570, -232 + z]], '#e8eef0', 13, 259, 0); k.line([[560, -130], [700, -190], [840, -60], [1100, 60]], C.ink, 13, 260);
  // fingers
  k.shape([[330, 30], [300, 90], [350, 190], [470, 230], [560, 150], [520, 40], [430, 0]], '#2b2a35', { seed: 261, w: 10 });
  [[176, 36, 250], [236, 58, 262], [300, 80, 270]].forEach(([x, y], i) => k.shape([[x - 6, -42 + i * 3], [x + 34, -56 + i * 3], [x + 66, -20], [x + 120, 70 + i * 22], [x + 70, 110 + i * 20], [x + 16, 46], [x - 10, 0]], i % 2 ? '#2b2a35' : '#32313e', { seed: 262 + i + y, w: 9 }));
  [[200, -34], [262, -30], [326, -26]].forEach(([x, y], i) => k.line([[x, y], [x + 24, y + 16], [x + 44, y + 48]], '#6d6c7e', 8, 270 + i));
  k.shape([[140, 24], [180, 8], [270, 46], [380, 104], [360, 170], [250, 120], [160, 66]], '#383746', { seed: 275, w: 9 }); k.line([[172, 28], [250, 62]], '#77768a', 8, 276);
  c.restore();
}
