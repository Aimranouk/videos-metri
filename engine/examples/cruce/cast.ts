import { type Paper, type V, circlePoly, clamp } from '../../src';

/** Palette: wet asphalt night, signal lights and road paint. */
export const C = {
  ink: '#0b0f1c',
  amber: '#ffb000',
  amberHot: '#ffd36a',
  red: '#ff2b3a',
  green: '#3dff8a',
  sodium: '#ffb347',
  paint: '#f3f1ea',
  signBlue: '#1d58b8',
  cone: '#ff6a1a',
  tartan: '#b3263a',
  lilac: '#b98ae6',
  quill: '#6b4a33',
};

/** Rounded rectangle as a polygon (center x, top y, width, height, radius). */
export function rrect(cx: number, top: number, w: number, h: number, r: number): V[] {
  const pts: V[] = [], x0 = cx - w / 2, x1 = cx + w / 2, y0 = top, y1 = top + h;
  const corner = (x: number, y: number, a0: number) => {
    for (let i = 0; i <= 5; i++) { const a = a0 + (i / 5) * (Math.PI / 2); pts.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r }); }
  };
  corner(x1 - r, y0 + r, -Math.PI / 2); corner(x1 - r, y1 - r, 0); corner(x0 + r, y1 - r, Math.PI / 2); corner(x0 + r, y0 + r, Math.PI);
  return pts;
}

const ring = (ctx: CanvasRenderingContext2D, c: V, r: number) => { ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); };

function glow(ctx: CanvasRenderingContext2D, c: V, r: number, rgb: string, a: number): void {
  if (a <= 0.01) return;
  const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, r);
  g.addColorStop(0, `rgba(${rgb},${0.55 * a})`); g.addColorStop(0.25, `rgba(${rgb},${0.22 * a})`); g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(c.x - r, c.y - r, r * 2, r * 2); ctx.restore();
}

/** A cartoon face painted on a glowing lens or panel. */
export interface Face { talk: number; blink: number; look: number; brow: number; happy?: number; lashes?: boolean }

function eyes(ctx: CanvasRenderingContext2D, c: V, sep: number, rx: number, ry: number, f: Face, browColor: string): void {
  for (const s of [-1, 1]) {
    const e = { x: c.x + s * sep, y: c.y };
    const open = 1 - clamp(f.blink);
    ctx.save();
    ctx.beginPath(); ctx.ellipse(e.x, e.y, rx, Math.max(1.5, ry * open), 0, 0, Math.PI * 2);
    ctx.fillStyle = '#fffaf0'; ctx.fill();
    ctx.lineWidth = rx * 0.18; ctx.strokeStyle = 'rgba(40,15,5,0.85)'; ctx.stroke();
    ctx.clip();
    const p = { x: e.x + f.look * rx * 0.35, y: e.y + ry * 0.12 };
    ring(ctx, p, rx * 0.56); ctx.fillStyle = '#5a3312'; ctx.fill();
    ring(ctx, p, rx * 0.34); ctx.fillStyle = '#140904'; ctx.fill();
    ring(ctx, { x: p.x - rx * 0.2, y: p.y - ry * 0.25 }, rx * 0.17); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.restore();
    // brow
    ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = browColor; ctx.lineWidth = rx * 0.32;
    const by = e.y - ry - rx * 0.55 - f.brow * rx * 0.35, tilt = f.brow < 0 ? -f.brow * rx * 0.45 * s : -f.brow * rx * 0.12 * s;
    ctx.beginPath(); ctx.moveTo(e.x - rx * 0.8, by + tilt); ctx.quadraticCurveTo(e.x, by - rx * 0.3, e.x + rx * 0.8, by - tilt); ctx.stroke();
    if (f.lashes && open > 0.3) {
      ctx.lineWidth = rx * 0.16; ctx.strokeStyle = '#1a0a04';
      for (let k = 0; k < 3; k++) {
        const a = -Math.PI / 2 + s * (0.5 + k * 0.32);
        const q = { x: e.x + Math.cos(a) * rx, y: e.y + Math.sin(a) * ry * open };
        ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x + Math.cos(a) * rx * 0.45, q.y + Math.sin(a) * rx * 0.45); ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function mouth(ctx: CanvasRenderingContext2D, c: V, w: number, f: Face): void {
  ctx.save(); ctx.lineCap = 'round';
  if (f.talk > 0.06) {
    ctx.beginPath(); ctx.ellipse(c.x, c.y, w * (0.55 + 0.2 * f.talk), w * (0.12 + 0.5 * f.talk), 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3a0c08'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(c.x, c.y + w * 0.3 * f.talk, w * 0.32, w * 0.18 * f.talk, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#e8606a'; ctx.fill();
  } else {
    ctx.strokeStyle = '#3a0c08'; ctx.lineWidth = w * 0.16;
    const smile = 0.25 + (f.happy ?? 0.3) * 0.35;
    ctx.beginPath(); ctx.moveTo(c.x - w * 0.5, c.y); ctx.quadraticCurveTo(c.x, c.y + w * smile, c.x + w * 0.5, c.y); ctx.stroke();
  }
  ctx.restore();
}

// ── Ámbar: the car traffic light ────────────────────────────────────────────────────────────────
export interface AmbarState { tilt: number; squash: number; flash: number; red: number; face: Face; lens: number }
export const AMBAR = { x: 300, pivot: 880, lamps: [410, 590, 770], r: 66 };

export function drawAmbar(p: Paper, s: AmbarState): void {
  const ctx = p.context, { x, pivot } = AMBAR, k = s.lens;
  p.sheet({ shadow: 6, rim: { color: 'rgba(255,200,120,0.5)', width: 2.5 * k }, shade: { color: 'rgba(0,0,0,0.45)', width: 7 * k } }, () => {
    p.piece([{ x: x - 13, y: pivot - 10 }, { x: x + 13, y: pivot - 10 }, { x: x + 15, y: 1310 }, { x: x - 15, y: 1310 }], '#3c4350', { seed: 101, tear: 1 });
    p.piece(rrect(x, 1290, 56, 22, 6), '#2a3039', { seed: 102, tear: 1 });
    p.inside(() => { p.piece([{ x: x - 15, y: 1180 }, { x: x + 15, y: 1180 }, { x: x + 15, y: 1215 }, { x: x - 15, y: 1215 }], '#f2f2f0', { seed: 103, tear: 0.6 }); });
  });
  ctx.save();
  ctx.translate(x, pivot); ctx.rotate(s.tilt); ctx.scale(1 + s.squash * 0.07, 1 - s.squash * 0.07); ctx.translate(-x, -pivot);
  p.sheet({ shadow: 12, rim: { color: 'rgba(255,214,140,0.55)', width: 3 * k }, shade: { color: 'rgba(0,0,0,0.5)', width: 10 * k } }, () => {
    p.piece(rrect(x, 300, 246, 594, 34), '#f4f1e6', { seed: 110, tear: 1.6 });
    p.inside(() => {
      p.piece(rrect(x, 312, 222, 570, 26), '#14161b', { seed: 111, tear: 1.2 });
      p.piece(rrect(x, 326, 164, 542, 22), '#2f343d', { seed: 112, tear: 1.2 });
      p.piece(rrect(x - 40, 326, 50, 542, 18), 'rgba(255,255,255,0.06)', { seed: 113, tear: 1 });
    });
    for (const [i, ly] of AMBAR.lamps.entries()) {
      p.piece([...circlePoly({ x, y: ly - 4 }, 86, 22).filter(q => q.y < ly - 18)].concat([{ x: x + 70, y: ly - 18 }, { x: x - 70, y: ly - 18 }]), '#1d2128', { seed: 120 + i, tear: 1.4 });
    }
  });
  // lenses
  const lamps = AMBAR.lamps.map(y => ({ x, y }));
  lens(ctx, lamps[0], AMBAR.r, [255, 43, 58], s.red, '#3a0c10');
  lens(ctx, lamps[1], AMBAR.r, [255, 176, 0], s.flash, '#4a2c06');
  lens(ctx, lamps[2], AMBAR.r, [61, 255, 138], 0, '#0b2a1a');
  // face on the amber lens
  const c = lamps[1];
  ctx.save(); ring(ctx, c, AMBAR.r - 3); ctx.clip();
  ctx.fillStyle = 'rgba(255,120,120,0.35)';
  for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(c.x + sx * 40, c.y + 18, 13, 7, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  eyes(ctx, { x: c.x, y: c.y - 8 }, 23, 15, 19, s.face, '#3a1a06');
  mouth(ctx, { x: c.x, y: c.y + 32 }, 22, s.face);
  ctx.restore();
}

function lens(ctx: CanvasRenderingContext2D, c: V, r: number, rgb: number[], on: number, off: string): void {
  const [R, G, B] = rgb, lit = clamp(on);
  const g = ctx.createRadialGradient(c.x - r * 0.25, c.y - r * 0.3, r * 0.1, c.x, c.y, r);
  const mix = (a: number) => `rgb(${Math.round(R * a + 30 * (1 - a))},${Math.round(G * a + 20 * (1 - a))},${Math.round(B * a + 20 * (1 - a))})`;
  if (lit > 0.02) {
    g.addColorStop(0, `rgb(${Math.min(255, R + 90 * lit)},${Math.min(255, G + 120 * lit)},${Math.min(255, B + 120 * lit)})`);
    g.addColorStop(0.55, mix(0.35 + 0.65 * lit)); g.addColorStop(1, mix(0.2 + 0.5 * lit));
  } else { g.addColorStop(0, '#3b3f48'); g.addColorStop(0.5, off); g.addColorStop(1, '#07080b'); }
  ctx.save();
  ring(ctx, c, r); ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = '#0a0b0e'; ctx.stroke();
  // fresnel rings
  ctx.globalAlpha = 0.16; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
  for (let i = 1; i < 4; i++) { ring(ctx, c, (r * i) / 4); ctx.stroke(); }
  ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.ellipse(c.x - r * 0.38, c.y - r * 0.42, r * 0.28, r * 0.12, -0.6, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.restore();
  glow(ctx, c, r * 4.2, `${R},${G},${B}`, lit);
}

// ── LED pictograms ─────────────────────────────────────────────────────────────────────────────
export interface Picto {
  armL: number; armR: number; legL: number; legR: number;
  dress?: boolean; bun?: boolean; mouth: number; blink: boolean; look: number; slump?: number;
}

const segD = (u: number, v: number, a: V, b: V) => {
  const dx = b.x - a.x, dy = b.y - a.y, t = clamp(((u - a.x) * dx + (v - a.y) * dy) / (dx * dx + dy * dy || 1));
  return Math.hypot(u - a.x - dx * t, v - a.y - dy * t);
};
const limb = (o: V, ang: number, l: number): V => ({ x: o.x + Math.sin(ang) * l, y: o.y + Math.cos(ang) * l });

/** Inside test of a walking-figure pictogram (height 1, origin at the head top, x centered). */
function pictoMask(f: Picto): (u: number, v: number) => boolean {
  const head = { x: 0.012 * (f.slump ?? 0), y: 0.12 + 0.05 * (f.slump ?? 0) }, sh = { x: 0, y: 0.28 }, hip = { x: 0, y: 0.56 };
  const aL = limb(sh, f.armL, 0.33), aR = limb(sh, f.armR, 0.33), lL = limb(hip, f.legL, 0.42), lR = limb(hip, f.legR, 0.42);
  return (u, v) => {
    if (Math.hypot(u - head.x, v - head.y) < 0.1) return true;
    if (f.bun && Math.hypot(u + 0.02, v + 0.0) < 0.06) return true;
    if (segD(u, v, { x: 0, y: 0.26 }, hip) < 0.085) return true;
    if (segD(u, v, sh, aL) < 0.048 || segD(u, v, sh, aR) < 0.048) return true;
    if (segD(u, v, hip, lL) < 0.058 || segD(u, v, hip, lR) < 0.058) return true;
    if (f.dress && v > 0.3 && v < 0.7) { const hw = 0.07 + (v - 0.3) * 0.33; if (Math.abs(u) < hw) return true; }
    return false;
  };
}

/**
 * Draw a pictogram as a grid of LEDs: `cell` px apart, `cols`×`rows` around `c`, figure `rows - 2` cells tall.
 * `dim` draws the unlit LEDs too (inside a window); eyes and mouth are dark LEDs inside the head.
 */
export function ledFigure(ctx: CanvasRenderingContext2D, c: V, cell: number, cols: number, rows: number, f: Picto, rgb: string, dim: string | null, power = 1): void {
  const H = (rows - 2) * cell, top = c.y - H / 2, mask = pictoMask(f);
  const lit: boolean[] = [];
  const cx = (i: number) => c.x + (i - (cols - 1) / 2) * cell, cy = (j: number) => c.y + (j - (rows - 1) / 2) * cell;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) lit.push(mask((cx(i) - c.x) / H, (cy(j) - top) / H));
  // dark features: eyes and mouth snapped to cells
  const cellOf = (u: number, v: number) => ({ i: Math.round((u * H) / cell + (cols - 1) / 2), j: Math.round((top + v * H - c.y) / cell + (rows - 1) / 2) });
  const dark = new Set<number>();
  const hy = 0.12 + 0.05 * (f.slump ?? 0);
  const eL = cellOf(-0.042 + f.look * 0.02, hy - 0.005), eR = cellOf(0.042 + f.look * 0.02, hy - 0.005);
  if (!f.blink) { dark.add(eL.j * cols + eL.i); dark.add(eR.j * cols + eR.i); }
  if (f.mouth > 0.1) { const m = cellOf(f.look * 0.02, hy + 0.06); dark.add(m.j * cols + m.i); if (f.mouth > 0.55) dark.add(m.j * cols + m.i + (f.look >= 0 ? 1 : -1)); }
  const rad = cell * 0.36;
  ctx.save();
  if (dim) {
    ctx.fillStyle = dim; ctx.beginPath();
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (!lit[j * cols + i] || dark.has(j * cols + i)) { ctx.moveTo(cx(i) + rad, cy(j)); ctx.arc(cx(i), cy(j), rad, 0, Math.PI * 2); }
    ctx.fill();
  }
  if (!dim) {
    ctx.fillStyle = 'rgba(2,14,8,0.82)'; ctx.beginPath();
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (lit[j * cols + i]) { ctx.moveTo(cx(i) + rad * 2.6, cy(j)); ctx.arc(cx(i), cy(j), rad * 2.6, 0, Math.PI * 2); }
    ctx.fill();
  }
  if (power > 0.01) {
    ctx.globalAlpha = power;
    ctx.fillStyle = `rgba(${rgb},0.28)`; ctx.beginPath();
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (lit[j * cols + i] && !dark.has(j * cols + i)) { ctx.moveTo(cx(i) + rad * 2.1, cy(j)); ctx.arc(cx(i), cy(j), rad * 2.1, 0, Math.PI * 2); }
    ctx.fill();
    ctx.fillStyle = `rgb(${rgb})`; ctx.beginPath();
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (lit[j * cols + i] && !dark.has(j * cols + i)) { ctx.moveTo(cx(i) + rad, cy(j)); ctx.arc(cx(i), cy(j), rad, 0, Math.PI * 2); }
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath();
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (lit[j * cols + i] && !dark.has(j * cols + i)) { ctx.moveTo(cx(i) - rad * 0.3 + rad * 0.35, cy(j) - rad * 0.3); ctx.arc(cx(i) - rad * 0.3, cy(j) - rad * 0.3, rad * 0.35, 0, Math.PI * 2); }
    ctx.fill();
  }
  ctx.restore();
}

// ── The pedestrian light: Roja upstairs, an empty window downstairs ────────────────────────────
export const PEATON = { x: 800, pivot: 910, red: { x: 800, y: 655 }, green: { x: 800, y: 822 } };
export interface PeatonState { tilt: number; roja: Picto; rojaPower: number; lens: number; t: number }

export function drawPeaton(p: Paper, s: PeatonState): void {
  const ctx = p.context, { x, pivot } = PEATON, k = s.lens;
  p.sheet({ shadow: 6, rim: { color: 'rgba(255,200,140,0.45)', width: 2.5 * k }, shade: { color: 'rgba(0,0,0,0.45)', width: 7 * k } }, () => {
    p.piece([{ x: x - 11, y: pivot - 8 }, { x: x + 11, y: pivot - 8 }, { x: x + 13, y: 1310 }, { x: x - 13, y: 1310 }], '#3c4350', { seed: 201, tear: 1 });
    p.piece(rrect(x, 1290, 50, 22, 6), '#2a3039', { seed: 202, tear: 1 });
    p.piece(rrect(x, 1000, 84, 104, 12), '#f2c230', { seed: 203, tear: 1.4 });
    p.inside(() => {
      p.piece(rrect(x, 1012, 64, 30, 6), '#191b20', { seed: 204, tear: 0.8 });
      p.piece(circlePoly({ x, y: 1072 }, 15, 18), '#c9ccd2', { seed: 205, tear: 0.8 });
    });
  });
  ctx.save();
  ctx.font = 'bold 15px "TeX Gyre Heros Cn"'; ctx.textAlign = 'center'; ctx.fillStyle = '#1b1b1b';
  ctx.fillText('PEATÓN', x, 1056);
  ctx.fillStyle = `rgba(255,90,60,${0.55 + 0.45 * Math.max(0, Math.sin(s.t * 5))})`; ctx.font = 'bold 13px "TeX Gyre Heros Cn"'; ctx.fillText('ESPERE', x, 1032);
  ctx.restore();
  ctx.save();
  ctx.translate(x, pivot); ctx.rotate(s.tilt); ctx.translate(-x, -pivot);
  p.sheet({ shadow: 12, rim: { color: 'rgba(255,200,140,0.5)', width: 3 * k }, shade: { color: 'rgba(0,0,0,0.5)', width: 10 * k } }, () => {
    p.piece(rrect(x, 560, 172, 352, 18), '#26332f', { seed: 210, tear: 1.6 });
    p.inside(() => {
      p.piece(rrect(x - 50, 560, 40, 352, 12), 'rgba(255,255,255,0.05)', { seed: 211, tear: 1 });
      p.piece(rrect(x, 588, 138, 136, 10), '#060708', { seed: 212, tear: 0.8 });
      p.piece(rrect(x, 755, 138, 136, 10), '#060708', { seed: 213, tear: 0.8 });
    });
    for (const [i, wy] of [583, 750].entries()) p.piece([{ x: x - 84, y: wy }, { x: x + 84, y: wy }, { x: x + 74, y: wy - 22 }, { x: x - 74, y: wy - 22 }], '#1a2421', { seed: 220 + i, tear: 1.2 });
  });
  ledFigure(ctx, PEATON.red, 6, 21, 21, s.roja, '255,48,60', '#2a0b0d', s.rojaPower);
  ledFigure(ctx, PEATON.green, 6, 21, 21, { armL: 0, armR: 0, legL: 0, legR: 0, mouth: 0, blink: true, look: 0 }, '61,255,138', '#0b2416', 0);
  glow(ctx, PEATON.red, 300, '255,40,50', 0.75 * s.rojaPower);
  ctx.restore();
}

// ── Fermín: the old iron street lamp ───────────────────────────────────────────────────────────
export const FERMIN = { x: 560, lamp: 305 };
export interface FerminState { sway: number; face: Face; glow: number; lens: number }

export function drawFermin(p: Paper, s: FerminState): void {
  const ctx = p.context, x = FERMIN.x, k = s.lens, iron = '#1c2724';
  p.sheet({ shadow: 7, rim: { color: 'rgba(255,190,110,0.55)', width: 2.5 * k }, shade: { color: 'rgba(0,0,0,0.5)', width: 8 * k } }, () => {
    p.piece([{ x: x - 12, y: 420 }, { x: x + 12, y: 420 }, { x: x + 20, y: 1180 }, { x: x - 20, y: 1180 }], iron, { seed: 301, tear: 1 });
    p.piece([{ x: x - 30, y: 1180 }, { x: x + 30, y: 1180 }, { x: x + 46, y: 1308 }, { x: x - 46, y: 1308 }], iron, { seed: 302, tear: 1.2 });
    for (const [i, y] of [600, 880, 1100, 1180, 1240].entries()) p.piece(rrect(x, y - 8, 52 + i * 6, 16, 6), '#26332f', { seed: 303 + i, tear: 1 });
    p.inside(() => { for (let i = -1; i <= 1; i++) p.piece([{ x: x + i * 7 - 1.5, y: 440 }, { x: x + i * 7 + 1.5, y: 440 }, { x: x + i * 9 + 1.5, y: 1170 }, { x: x + i * 9 - 1.5, y: 1170 }], 'rgba(255,255,255,0.07)', { seed: 310 + i, tear: 0.5 }); });
  });
  ctx.save();
  ctx.translate(x, 430); ctx.rotate(s.sway); ctx.translate(-x, -430);
  const L = FERMIN.lamp;
  // glass and light inside
  const glass: V[] = [{ x: x - 78, y: L - 75 }, { x: x + 78, y: L - 75 }, { x: x + 46, y: L + 85 }, { x: x - 46, y: L + 85 }];
  const g = ctx.createLinearGradient(0, L - 80, 0, L + 90);
  g.addColorStop(0, '#fff1c4'); g.addColorStop(0.5, '#ffc46a'); g.addColorStop(1, '#f08a2a');
  ctx.save(); ctx.beginPath(); glass.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath();
  ctx.globalAlpha = 0.5 + 0.5 * s.glow; ctx.fillStyle = g; ctx.fill(); ctx.restore();
  // face
  eyes(ctx, { x, y: L - 22 }, 22, 13, 15, s.face, '#f4f1ea');
  const m = s.face.talk;
  ctx.save(); ctx.fillStyle = '#3a1406';
  ctx.beginPath(); ctx.ellipse(x, L + 30, 14 + m * 4, 3 + m * 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  p.sheet({ shadow: 4, rim: { color: 'rgba(255,255,255,0.6)', width: 2 * k } }, () => {
    for (const sx of [-1, 1]) {
      const pts: V[] = [{ x: x, y: L + 12 - m * 2 }, { x: x + sx * 22, y: L + 6 - m * 3 }, { x: x + sx * 44, y: L + 14 - m * 4 }, { x: x + sx * 56, y: L + 2 - m * 5 }, { x: x + sx * 50, y: L - 6 }, { x: x + sx * 60, y: L + 4 - m * 4 }, { x: x + sx * 46, y: L + 26 - m * 2 }, { x: x + sx * 18, y: L + 24 - m * 2 }];
      p.blob(pts, '#f1eee6', { seed: 330 + sx, tear: 1.6 });
    }
  });
  // iron frame over the glass
  p.sheet({ shadow: 6, rim: { color: 'rgba(255,190,110,0.6)', width: 2.5 * k }, shade: { color: 'rgba(0,0,0,0.5)', width: 6 * k } }, () => {
    const bar = (a: V, b: V, w: number, seed: number) => p.piece([{ x: a.x - w, y: a.y }, { x: a.x + w, y: a.y }, { x: b.x + w, y: b.y }, { x: b.x - w, y: b.y }], iron, { seed, tear: 0.6 });
    bar(glass[0], glass[3], 5, 340); bar(glass[1], glass[2], 5, 341);
    p.piece(rrect(x, L - 92, 186, 20, 6), iron, { seed: 342, tear: 1 });
    p.piece(rrect(x, L + 82, 104, 16, 6), iron, { seed: 343, tear: 1 });
    p.piece([{ x: x - 96, y: L - 88 }, { x: x + 96, y: L - 88 }, { x: x + 30, y: L - 150 }, { x: x - 30, y: L - 150 }], iron, { seed: 344, tear: 1.4 });
    p.piece(circlePoly({ x, y: L - 162 }, 16, 16), iron, { seed: 345, tear: 1 });
    p.piece([{ x: x - 4, y: L - 172 }, { x: x + 4, y: L - 172 }, { x, y: L - 210 }], iron, { seed: 346, tear: 0.6 });
    p.piece([{ x: x - 30, y: L + 96 }, { x: x + 30, y: L + 96 }, { x: x + 14, y: L + 126 }, { x: x - 14, y: L + 126 }], iron, { seed: 347, tear: 1 });
    for (const sx of [-1, 1]) p.ribbon([{ x: x + sx * 94, y: L - 86 }, { x: x + sx * 112, y: L - 100 }, { x: x + sx * 120, y: L - 84 }, { x: x + sx * 108, y: L - 74 }], () => 4, iron, { seed: 348 + sx, tear: 0.5 });
  });
  glow(ctx, { x, y: L }, 520, '255,170,70', 0.8 * s.glow);
  ctx.restore();
}

// ── Josito: the traffic cone ───────────────────────────────────────────────────────────────────
export const CONO = { x: 440, base: 1308 };
export interface ConoState { squash: number; hop: number; face: Face; lens: number }

export function drawCono(p: Paper, s: ConoState): void {
  const ctx = p.context, { x, base } = CONO, k = s.lens;
  ctx.save();
  ctx.translate(x, base - s.hop); ctx.scale(1 + s.squash * 0.12, 1 - s.squash * 0.12); ctx.translate(-x, -base);
  p.sheet({ shadow: 8, rim: { color: 'rgba(255,220,170,0.6)', width: 3 * k }, shade: { color: 'rgba(60,10,0,0.45)', width: 10 * k } }, () => {
    p.piece(rrect(x, base - 20, 140, 22, 6), '#1e1e22', { seed: 401, tear: 1.2 });
    p.piece([{ x: x - 56, y: base - 18 }, { x: x + 56, y: base - 18 }, { x: x + 15, y: base - 196 }, { x: x - 15, y: base - 196 }], C.cone, { seed: 402, tear: 1.6 });
    p.inside(() => {
      p.piece([{ x: x - 60, y: base - 72 }, { x: x + 60, y: base - 72 }, { x: x + 60, y: base - 48 }, { x: x - 60, y: base - 48 }], '#f4f4f0', { seed: 403, tear: 0.8 });
      p.piece([{ x: x - 60, y: base - 160 }, { x: x + 60, y: base - 160 }, { x: x + 60, y: base - 144 }, { x: x - 60, y: base - 144 }], '#f4f4f0', { seed: 404, tear: 0.8 });
      p.piece([{ x: x + 8, y: base - 196 }, { x: x + 15, y: base - 196 }, { x: x + 56, y: base - 18 }, { x: x + 30, y: base - 18 }], 'rgba(120,20,0,0.25)', { seed: 405, tear: 0.6 });
    });
  });
  eyes(ctx, { x: x - 2, y: base - 112 }, 15, 11, 14, s.face, '#5a1a02');
  mouth(ctx, { x, y: base - 86 }, 16, s.face);
  ctx.restore();
}

// ── Doña Púa: the hedgehog grandma and her shopping trolley ────────────────────────────────────
export interface PuaState { x: number; y: number; facing: number; phase: number; face: Face; lens: number; hand: V }

export function drawPua(p: Paper, s: PuaState): void {
  const ctx = p.context, k = s.lens;
  ctx.save();
  ctx.translate(s.x, s.y); ctx.scale(s.facing, 1);
  const bob = Math.abs(Math.sin(s.phase)) * 2.5;
  // trolley (behind her)
  const roll = s.phase * 0.6;
  p.sheet({ shadow: 5, rim: { color: 'rgba(255,210,150,0.5)', width: 2 * k }, shade: { color: 'rgba(0,0,0,0.4)', width: 5 * k } }, () => {
    p.piece([{ x: -86, y: -92 }, { x: -40, y: -100 }, { x: -34, y: -18 }, { x: -78, y: -12 }], C.tartan, { seed: 501, tear: 1.4 });
    p.inside(() => {
      for (let i = 0; i < 5; i++) p.piece([{ x: -90 + i * 11, y: -110 }, { x: -85 + i * 11, y: -110 }, { x: -79 + i * 11, y: 0 }, { x: -84 + i * 11, y: 0 }], i % 2 ? 'rgba(20,60,40,0.7)' : 'rgba(255,214,90,0.6)', { seed: 502 + i, tear: 0.4 });
      for (let j = 0; j < 4; j++) p.piece([{ x: -100, y: -88 + j * 20 }, { x: -20, y: -94 + j * 20 }, { x: -20, y: -88 + j * 20 }, { x: -100, y: -82 + j * 20 }], 'rgba(20,60,40,0.6)', { seed: 510 + j, tear: 0.4 });
      p.piece([{ x: -90, y: -100 }, { x: -36, y: -106 }, { x: -36, y: -92 }, { x: -90, y: -86 }], '#7a1424', { seed: 515, tear: 0.6 });
    });
    p.tube([{ x: -40, y: -96 }, { x: -24, y: -60 }, { x: -8, y: -44 }], 3, 3, '#9aa0a8', { seed: 516, tear: 0.4 });
  });
  for (const wx of [-74, -42]) {
    ctx.save(); ctx.translate(wx, -9); ctx.rotate(roll);
    ctx.fillStyle = '#16181c'; ring(ctx, { x: 0, y: 0 }, 10); ctx.fill();
    ctx.strokeStyle = '#8a9099'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.moveTo(0, -6); ctx.lineTo(0, 6); ctx.stroke();
    ctx.restore();
  }
  // body
  const step = (i: number) => Math.max(0, Math.sin(s.phase + i * Math.PI)) * 5;
  p.sheet({ shadow: 7, rim: { color: 'rgba(255,220,170,0.65)', width: 2.5 * k }, shade: { color: 'rgba(30,10,0,0.45)', width: 7 * k } }, () => {
    for (const [i, fx] of [-18, 14].entries()) p.piece(rrect(fx, -10 - step(i), 16, 10, 4), '#4a3020', { seed: 520 + i, tear: 0.6 });
    // quills: zigzag crown along the back
    const spikes: V[] = [];
    for (let i = 0; i <= 16; i++) {
      const a = Math.PI * (0.98 + i * 0.044), r = i % 2 ? 50 : 66;
      spikes.push({ x: -4 + Math.cos(a) * r * 1.05, y: -40 - bob + Math.sin(a) * r * 0.86 });
    }
    spikes.push({ x: 18, y: -50 - bob }, { x: 10, y: -16 }, { x: -46, y: -16 });
    p.piece(spikes, C.quill, { seed: 530, tear: 1.2 });
    p.blob([{ x: -46, y: -22 - bob }, { x: -30, y: -60 - bob }, { x: 10, y: -64 - bob }, { x: 34, y: -48 - bob }, { x: 58, y: -36 - bob }, { x: 46, y: -24 - bob }, { x: 22, y: -12 }, { x: -30, y: -12 }], '#d9b88c', { seed: 531, tear: 1.4 });
    p.inside(() => {
      p.piece(spikes, C.quill, { seed: 530, tear: 1.2 });
      p.blob([{ x: 6, y: -60 - bob }, { x: 34, y: -48 - bob }, { x: 58, y: -36 - bob }, { x: 46, y: -24 - bob }, { x: 22, y: -16 }, { x: 6, y: -30 }], '#ebcfa6', { seed: 532, tear: 1 });
      // headscarf
      p.piece([{ x: -6, y: -74 - bob }, { x: 30, y: -66 - bob }, { x: 40, y: -50 - bob }, { x: 22, y: -44 - bob }, { x: 0, y: -50 - bob }], C.lilac, { seed: 533, tear: 1 });
    });
    p.piece(circlePoly({ x: 60, y: -36 - bob }, 6, 12), '#1a0e08', { seed: 534, tear: 0.3 });
    // arm reaching up to Verdi's hand
    const hand = { x: (s.hand.x - s.x) * s.facing, y: s.hand.y - s.y };
    p.tube([{ x: 20, y: -32 - bob }, { x: (20 + hand.x) / 2, y: (-32 - bob + hand.y) / 2 + 4 }, hand], 7, 5, '#c9a77c', { seed: 535, tear: 0.6 });
    p.tube([{ x: -10, y: -30 - bob }, { x: -10, y: -40 }, { x: -8, y: -44 }], 6, 5, '#c9a77c', { seed: 536, tear: 0.6 });
  });
  // dots on the scarf, glasses, eye
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (const d of [[6, -66], [18, -62], [28, -56], [12, -54]]) { ring(ctx, { x: d[0], y: d[1] - bob }, 2.2); ctx.fill(); }
  const e = { x: 34, y: -46 - bob };
  ctx.save();
  ring(ctx, e, 4.5 * (1 - clamp(s.face.blink) * 0.85)); ctx.fillStyle = '#1a0e08'; ctx.fill();
  ring(ctx, { x: e.x + 1.2, y: e.y - 1.5 }, 1.3); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#2a2a30'; ring(ctx, e, 10); ctx.stroke();
  ctx.fillStyle = 'rgba(200,230,255,0.18)'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(e.x - 10, e.y); ctx.lineTo(e.x - 22, e.y - 3); ctx.stroke();
  ctx.strokeStyle = '#1a0e08'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(e.x - 3, e.y - 5); ctx.lineTo(e.x - 6, e.y - 9); ctx.moveTo(e.x + 1, e.y - 5.5); ctx.lineTo(e.x + 1, e.y - 10); ctx.stroke();
  // mouth
  ctx.strokeStyle = '#4a2410'; ctx.lineWidth = 2; ctx.beginPath();
  if (s.face.talk > 0.06) { ctx.fillStyle = '#4a1408'; ctx.ellipse(48, -27 - bob, 4, 1 + s.face.talk * 4, 0, 0, Math.PI * 2); ctx.fill(); }
  else { ctx.moveTo(44, -28 - bob); ctx.quadraticCurveTo(48, -25 - bob, 52, -29 - bob); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,120,120,0.4)'; ctx.beginPath(); ctx.ellipse(30, -34 - bob, 6, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.restore();
}

export { glow };
