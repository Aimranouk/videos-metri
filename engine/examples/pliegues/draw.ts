import { type Paper, type V, circlePoly, clamp, noise1 } from '../../src';

/** Salón de noche: wallpaper, window, wedding portrait, parquet and rug. Characters live here too. */

export const P = (x: number, y: number): V => ({ x, y });
export const oval = (c: V, rx: number, ry: number, n = 30): V[] => circlePoly(c, ry, n, rx);
export const rect = (x: number, y: number, w: number, h: number): V[] => [P(x, y), P(x + w, y), P(x + w, y + h), P(x, y + h)];
const rot = (p: V, c: V, a: number): V => {
  const s = Math.sin(a), k = Math.cos(a), dx = p.x - c.x, dy = p.y - c.y;
  return P(c.x + dx * k - dy * s, c.y + dx * s + dy * k);
};
export const rotPoly = (pts: V[], c: V, a: number): V[] => pts.map(p => rot(p, c, a));

export const COL = {
  wall: '#5b2433', wall2: '#6c2d3f', damask: '#7a3649', zocalo: '#3d1c16', zocaloTop: '#6b3b26',
  floor: '#7a4a2c', floor2: '#8d5934', rug: '#7d2335', rugBorder: '#e0a526',
  pana: '#2f6b4f', pana2: '#24553f', panaDark: '#183d2c', panaLight: '#4f8f6c',
  mustard: '#e0a526', mustard2: '#c78a17', cream: '#f5ead2', ink: '#1c0f14',
  shade: '#ea9b8f', shade2: '#d77f74', brass: '#c9973b', brass2: '#8f6624',
  leather: '#8b5a3c', leather2: '#6c4129', remote: '#2a2c33', remote2: '#3e414b',
  skin: '#efc19f', skin2: '#d9a07c', robe: '#f2a7c3', robe2: '#e27fa9', nail: '#d7263d',
  gold: '#f3c44a', gold2: '#b8861d',
};

export interface EyeOpts { look: V; lid: number; iris: string; lidColor: string; seed: number; lens: number; lash?: boolean; lower?: number }

/** One cartoon eye: white, iris in two tones, pupil, catchlights and an upper lid that closes. */
export function eye(p: Paper, c: V, rx: number, ry: number, o: EyeOpts): void {
  const white = oval(c, rx, ry);
  p.piece(white, '#fbf6ea', { seed: o.seed, tear: 0.8 });
  p.clip(white, () => {
    const ic = P(c.x + o.look.x * rx * 0.38, c.y + o.look.y * ry * 0.3), ir = Math.min(rx, ry) * 0.62;
    p.piece(oval(ic, ir, ir), o.iris, { seed: o.seed + 1, tear: 0.5 });
    p.piece(oval(P(ic.x, ic.y + ir * 0.25), ir * 0.72, ir * 0.6), 'rgba(255,255,255,0.18)', { seed: o.seed + 2, tear: 0.4 });
    p.piece(oval(ic, ir * 0.48, ir * 0.48), '#120a0c', { seed: o.seed + 3, tear: 0.3 });
    p.piece(oval(P(ic.x - ir * 0.3, ic.y - ir * 0.32), ir * 0.2, ir * 0.2), '#ffffff', { seed: o.seed + 4, tear: 0.2 });
    p.piece(oval(P(ic.x + ir * 0.28, ic.y + ir * 0.25), ir * 0.09, ir * 0.09), '#ffffff', { seed: o.seed + 5, tear: 0.2 });
    const lid = clamp(o.lid), ly = c.y - ry + ry * 2 * lid;
    if (lid > 0.02) p.piece([P(c.x - rx - 4, c.y - ry - 6), P(c.x + rx + 4, c.y - ry - 6), P(c.x + rx + 4, ly), P(c.x, ly + ry * 0.12), P(c.x - rx - 4, ly)], o.lidColor, { seed: o.seed + 6, tear: 0.6 });
    if ((o.lower ?? 0) > 0.02) { const by = c.y + ry - ry * 2 * (o.lower ?? 0); p.piece([P(c.x - rx - 4, c.y + ry + 6), P(c.x + rx + 4, c.y + ry + 6), P(c.x + rx + 4, by), P(c.x - rx - 4, by)], o.lidColor, { seed: o.seed + 7, tear: 0.6 }); }
  });
  const lid = clamp(o.lid), ly = c.y - ry + ry * 2 * lid, w = 3.2 * o.lens;
  const arc: V[] = [];
  for (let i = 0; i <= 12; i++) { const a = Math.PI + (i / 12) * Math.PI; arc.push(P(c.x + Math.cos(a) * rx, lid > 0.05 ? ly + Math.sin((i / 12) * Math.PI) * ry * 0.12 : c.y + Math.sin(a) * ry)); }
  p.line(arc, o.lash ? '#1c0f14' : 'rgba(28,15,20,0.85)', w * (o.lash ? 1.6 : 1));
  if (o.lash) for (let i = 0; i < 3; i++) {
    const a = arc[3 + i * 3], d = P(a.x - c.x, a.y - c.y), l = Math.hypot(d.x, d.y) || 1;
    p.line([a, P(a.x + (d.x / l) * rx * 0.42 + (i - 1) * 3, a.y + (d.y / l) * rx * 0.42 - 4)], '#1c0f14', w * 1.3);
  }
}

/** A mouth that opens with `open` (0…1): dark inside, tongue, lips line. */
export function mouth(p: Paper, c: V, w: number, open: number, o: { seed: number; lens: number; lip?: string; smile?: number }): void {
  const h = 4 + open * w * 0.55, sm = (o.smile ?? 0.2) * w * 0.3;
  const pts = [P(c.x - w / 2, c.y - sm), P(c.x - w * 0.25, c.y - h * 0.35), P(c.x + w * 0.25, c.y - h * 0.35), P(c.x + w / 2, c.y - sm), P(c.x + w * 0.2, c.y + h * 0.8), P(c.x - w * 0.2, c.y + h * 0.8)];
  if (open > 0.06) {
    p.blob(pts, '#3a0d16', { seed: o.seed, tear: 0.6 });
    p.clip(pts, () => p.piece(oval(P(c.x, c.y + h * 0.75), w * 0.28, h * 0.4), '#d9546a', { seed: o.seed + 1, tear: 0.5 }));
  }
  const lip = o.lip ?? '#1c0f14';
  p.line([P(c.x - w / 2, c.y - sm), P(c.x - w * 0.2, c.y - h * 0.3 + (open > 0.06 ? 0 : sm * 0.6)), P(c.x + w * 0.2, c.y - h * 0.3 + (open > 0.06 ? 0 : sm * 0.6)), P(c.x + w / 2, c.y - sm)], lip, (o.lip ? 6 : 3.5) * o.lens);
  if (open > 0.06) p.line([P(c.x - w * 0.42, c.y - sm * 0.6), P(c.x - w * 0.15, c.y + h * 0.82), P(c.x + w * 0.15, c.y + h * 0.82), P(c.x + w * 0.42, c.y - sm * 0.6)], lip, (o.lip ? 5 : 3) * o.lens);
}

/* ------------------------------------------------------------------ set */

export function drawWall(p: Paper, t: number): void {
  p.piece(rect(-400, -600, 1880, 1800), COL.wall, { seed: 11, tear: 0, shadow: 0, texture: 0.35 });
  // damask: a diamond lattice of little fleurs
  for (let gy = -1; gy < 14; gy++) for (let gx = -4; gx < 11; gx++) {
    const x = gx * 150 + (gy % 2 ? 75 : 0), y = gy * 120 - 40;
    const f: V[] = [P(x, y - 34), P(x + 14, y - 8), P(x + 30, y), P(x + 14, y + 8), P(x, y + 34), P(x - 14, y + 8), P(x - 30, y), P(x - 14, y - 8)];
    p.piece(f, COL.damask, { seed: 200 + gx * 31 + gy * 7, tear: 1.2, shadow: 0, edge: false, texture: 0 });
    p.piece(oval(P(x, y), 7, 7, 10), COL.wall2, { seed: 400 + gx * 31 + gy * 7, tear: 0.5, shadow: 0, edge: false, texture: 0 });
  }
  // zócalo de madera
  p.piece(rect(-400, 1085, 1880, 130), COL.zocalo, { seed: 12, tear: 1, shadow: 6 });
  p.piece(rect(-400, 1078, 1880, 18), COL.zocaloTop, { seed: 13, tear: 1, shadow: 3 });
  // window with the night outside
  const wx = 760, wy = 230, ww = 250, wh = 400;
  p.piece(rect(wx - 18, wy - 18, ww + 36, wh + 36), '#3a1f15', { seed: 14, tear: 1.2, shadow: 10 });
  p.piece(rect(wx, wy, ww, wh), '#1b2350', { seed: 15, tear: 0.8, shadow: 0, texture: 0.2 });
  p.layer(0.8, () => p.piece(oval(P(wx + 170, wy + 110), 80, 80), 'rgba(250,236,190,0.25)', { seed: 16, tear: 0, shadow: 0, edge: false }), 'screen');
  p.piece(oval(P(wx + 170, wy + 110), 38, 38), '#f6ecc7', { seed: 17, tear: 1, shadow: 0 });
  p.piece(oval(P(wx + 184, wy + 102), 30, 32), '#1b2350', { seed: 18, tear: 0.8, shadow: 0, edge: false });
  for (let i = 0; i < 9; i++) { // rooftops and lit windows
    const bx = wx + i * 30 - 10, bh = 60 + ((i * 37) % 70);
    p.piece(rect(bx, wy + wh - bh, 30, bh), i % 2 ? '#141a3c' : '#10152f', { seed: 30 + i, tear: 0.5, shadow: 0, edge: false });
    if (i % 3 !== 1) p.piece(rect(bx + 10, wy + wh - bh + 16, 8, 10), '#f2c65a', { seed: 50 + i, tear: 0.2, shadow: 0, edge: false });
  }
  for (let i = 0; i < 7; i++) p.piece(oval(P(wx + 20 + ((i * 71) % 220), wy + 30 + ((i * 53) % 150)), 2.4, 2.4, 6), '#e9e4ff', { seed: 60 + i, tear: 0, shadow: 0, edge: false });
  p.piece(rect(wx + ww / 2 - 6, wy, 12, wh), '#3a1f15', { seed: 19, tear: 0.6, shadow: 3 });
  p.piece(rect(wx, wy + wh * 0.45, ww, 12), '#3a1f15', { seed: 20, tear: 0.6, shadow: 3 });
  // lace curtains, swaying a little
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? wx - 30 : wx + ww + 30, sw = noise1(t * 0.4, side + 5) * 6;
    const pts: V[] = [P(x0, wy - 30), P(x0 - side * 95, wy - 30), P(x0 - side * (70 + sw), wy + 200), P(x0 - side * (40 + sw), wy + 330), P(x0 - side * 60, wy + wh + 40), P(x0, wy + wh + 40)];
    p.sheet({ shadow: 8, alpha: 0.9, texture: 0.2 }, () => {
      p.blob(pts, '#efe3cc', { seed: 70 + side, tear: 2 });
      p.inside(() => { for (let k = 0; k < 9; k++) p.piece(oval(P(x0 - side * 35, wy + k * 52), 12, 9, 10), 'rgba(160,120,110,0.35)', { seed: 80 + k + side * 20, tear: 1, shadow: 0, edge: false }); });
    });
  }
  // the wedding portrait (the owners, years ago)
  const fx = 400, fy = 330;
  p.sheet({ shadow: 12, rim: { color: 'rgba(255,230,160,0.5)', width: 3 } }, () => {
    p.piece(rect(fx - 140, fy - 115, 280, 230), COL.gold2, { seed: 90, tear: 1.2 });
    p.inside(() => {
      p.piece(rect(fx - 125, fy - 100, 250, 200), COL.gold, { seed: 91, tear: 1 });
      p.piece(rect(fx - 108, fy - 84, 216, 168), '#d9c09a', { seed: 92, tear: 0.8 });
      p.piece(oval(P(fx - 38, fy - 18), 24, 28), '#8a6a4c', { seed: 93, tear: 0.8 });
      p.piece([P(fx - 80, fy + 84), P(fx - 64, fy + 12), P(fx - 12, fy + 12), P(fx + 4, fy + 84)], '#f4ece0', { seed: 94, tear: 1 });
      p.piece([P(fx - 66, fy - 46), P(fx - 10, fy - 46), P(fx + 6, fy + 60), P(fx - 84, fy + 60)], 'rgba(255,255,255,0.55)', { seed: 95, tear: 1.5 });
      p.piece(oval(P(fx + 40, fy - 26), 23, 27), '#6e5038', { seed: 96, tear: 0.8 });
      p.piece([P(fx + 2, fy + 84), P(fx + 14, fy + 8), P(fx + 66, fy + 8), P(fx + 80, fy + 84)], '#3b3436', { seed: 97, tear: 1 });
      p.piece(oval(P(fx - 4, fy + 34), 10, 10, 10), COL.gold, { seed: 98, tear: 0.5 });
    });
  });
}

export function drawFloor(p: Paper): void {
  p.piece(rect(-400, 1200, 1880, 1200), COL.floor, { seed: 120, tear: 0, shadow: 0, texture: 0.3 });
  for (let i = -6; i < 30; i++) p.line([P(i * 70, 1200), P(i * 70 - 160, 2300)], 'rgba(40,20,10,0.35)', 3);
  for (let j = 0; j < 14; j++) p.line([P(-400, 1240 + j * 70 + j * j * 2), P(1500, 1240 + j * 70 + j * j * 2)], 'rgba(255,210,160,0.08)', 4);
  p.sheet({ shadow: 4, texture: 0.4 }, () => {
    p.piece(oval(P(540, 1450), 560, 190, 48), COL.rugBorder, { seed: 121, tear: 2 });
    p.inside(() => {
      p.piece(oval(P(540, 1450), 525, 162, 48), COL.rug, { seed: 122, tear: 2 });
      p.piece(oval(P(540, 1450), 300, 88, 36), '#5e1726', { seed: 123, tear: 1.5 });
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; p.piece(oval(P(540 + Math.cos(a) * 410, 1450 + Math.sin(a) * 125), 18, 10, 10), COL.mustard2, { seed: 124 + i, tear: 0.6 }); }
    });
  });
}

/* ------------------------------------------------------------------ cast */

export interface SofaPose { breath: number; mouth: number; look: V; lid: number; gulp: number; wink: number; lens: number; tag: number; tagFall: number; t: number }

/** Don Tapizón: an old corduroy sofa with button eyes, fringe eyebrows and a fringe moustache. */
export function drawSofa(p: Paper, o: SofaPose): void {
  const b = o.breath, lens = o.lens;
  const sx = (x: number) => 540 + (x - 540) * (1 + b * 0.006);
  const sy = (y: number) => 1290 - (1290 - y) * (1 + b * 0.012);
  // legs
  for (const x of [150, 930]) p.sheet({ shadow: 6 }, () => p.piece([P(x - 22, 1268), P(x + 22, 1268), P(x + 12, 1325), P(x - 12, 1325)], '#4a2614', { seed: 300 + x, tear: 1 }));
  const back: V[] = [P(sx(110), sy(1090)), P(sx(104), sy(920)), P(sx(150), sy(860)), P(sx(300), sy(838)), P(sx(540), sy(826)), P(sx(780), sy(838)), P(sx(930), sy(860)), P(sx(976), sy(920)), P(sx(970), sy(1090))];
  p.sheet({ shadow: 16, rim: { color: 'rgba(255,214,150,0.55)', width: 5 * lens }, shade: { color: 'rgba(8,24,16,0.45)', width: 26 * lens }, texture: 0.4 }, () => {
    p.blob(back, COL.pana, { seed: 310, tear: 2.5 });
    p.piece([P(sx(96), sy(1110)), P(sx(984), sy(1110)), P(sx(990), sy(1275)), P(sx(90), sy(1275))], COL.pana2, { seed: 311, tear: 2 });
    p.inside(() => {
      // corduroy wales
      for (let x = 92; x < 990; x += 11) p.line([P(sx(x), sy(810)), P(sx(x), sy(1280))], 'rgba(10,30,20,0.22)', 3);
      for (let x = 97; x < 990; x += 11) p.line([P(sx(x), sy(810)), P(sx(x), sy(1280))], 'rgba(140,200,160,0.10)', 2);
      // piping along the backrest's top, and the front skirt with fringe
      p.line([P(sx(130), sy(880)), P(sx(300), sy(852)), P(sx(540), sy(842)), P(sx(780), sy(852)), P(sx(950), sy(880))], 'rgba(15,40,28,0.6)', 5);
      p.piece([P(sx(90), sy(1236)), P(sx(990), sy(1236)), P(sx(990), sy(1280)), P(sx(90), sy(1280))], COL.panaDark, { seed: 312, tear: 1 });
      // tufting buttons, away from the face
      for (const [x, y] of [[200, 930], [300, 990], [790, 990], [880, 930], [200, 1040], [880, 1040]]) {
        p.piece(oval(P(sx(x), sy(y)), 16, 10, 12), 'rgba(10,30,20,0.35)', { seed: 320 + x + y, tear: 1 });
        p.piece(oval(P(sx(x), sy(y - 2)), 8, 8, 10), COL.panaDark, { seed: 330 + x + y, tear: 0.5 });
      }
      // a split seam on the backrest with stuffing showing
      p.piece([P(sx(250), sy(870)), P(sx(282), sy(864)), P(sx(276), sy(906)), P(sx(256), sy(912))], '#f3efe4', { seed: 340, tear: 3 });
      // the face
      const ey = sy(892), sq = o.gulp;
      for (const [i, ex] of [[0, sx(478)], [1, sx(602)]] as const) {
        const lid = i === 1 ? Math.max(o.lid, o.wink) : o.lid;
        eye(p, P(ex, ey), 40, 36 * (1 - sq * 0.3), { look: o.look, lid: 0.45 + lid * 0.55, iris: '#6b4a2a', lidColor: COL.pana2, seed: 350 + i * 20, lens });
        // fringe eyebrow
        for (let k = 0; k < 9; k++) {
          const x0 = ex - 44 + k * 11, y0 = ey - 46 - Math.sin((k / 8) * Math.PI) * 10 + (i ? -o.wink * 8 : 0);
          p.line([P(x0, y0), P(x0 + (i ? 4 : -4), y0 + 24)], k % 2 ? COL.mustard : COL.mustard2, 7 * lens);
        }
      }
      // moustache of fringe with the mouth under it
      const my = sy(965) + sq * 10, open = o.mouth;
      mouth(p, P(sx(540), my + 22), 70, open, { seed: 380, lens, smile: 0.1 });
      for (let k = 0; k < 18; k++) {
        const u = k / 17, x0 = sx(462) + u * 156, y0 = my - 16 + Math.abs(u - 0.5) * 18;
        const len = 34 - Math.abs(u - 0.5) * 26 + Math.sin(o.t * 22 + k) * open * 4;
        p.line([P(x0, y0), P(x0 + (u - 0.5) * 18, y0 + len)], k % 2 ? COL.mustard : '#f0bd45', 8 * lens);
      }
    });
  });
  // arms (scroll arms with buttons)
  for (const side of [-1, 1]) {
    const cx = side < 0 ? sx(130) : sx(950);
    const arm: V[] = [P(cx - 62, sy(1275)), P(cx - 68, sy(1010)), P(cx - 50, sy(965)), P(cx, sy(950)), P(cx + 50, sy(965)), P(cx + 68, sy(1010)), P(cx + 62, sy(1275))];
    p.sheet({ shadow: 12, rim: { color: 'rgba(255,214,150,0.5)', width: 5 * lens }, shade: { color: 'rgba(8,24,16,0.4)', width: 20 * lens }, texture: 0.4 }, () => {
      p.blob(arm, COL.pana, { seed: 360 + side, tear: 2 });
      p.inside(() => {
        for (let x = cx - 70; x < cx + 70; x += 11) p.line([P(x, sy(940)), P(x, sy(1280))], 'rgba(10,30,20,0.22)', 3);
        p.piece(oval(P(cx, sy(990)), 34, 30), COL.pana2, { seed: 362 + side, tear: 1.4 });
        p.piece(oval(P(cx, sy(990)), 14, 13), COL.panaLight, { seed: 364 + side, tear: 0.8 });
        if (side < 0) { // a broken spring poking out
          const s: V[] = [];
          for (let i = 0; i < 26; i++) s.push(P(cx + 30 + Math.sin(i * 1.1) * 9, sy(1130) - i * 2.2));
          p.piece(oval(P(cx + 30, sy(1132)), 22, 12), '#f3efe4', { seed: 366, tear: 3 });
          p.line(s, '#b9b3a6', 4);
        }
      });
    });
  }
  // the "PARA TIRAR" cardboard tag hanging off the right arm
  if (o.tag > 0) {
    const pin = P(sx(985), sy(1000)), fall = o.tagFall;
    const sw = Math.sin(o.t * 2.1) * 0.08 + fall * 2.4;
    const c = P(pin.x + 30 + fall * 60, pin.y + 70 + fall * 260);
    const card = rotPoly([P(c.x - 70, c.y - 34), P(c.x + 58, c.y - 34), P(c.x + 74, c.y), P(c.x + 58, c.y + 34), P(c.x - 70, c.y + 34)], c, -0.25 + sw);
    if (fall < 0.05) p.line([pin, rot(P(c.x + 52, c.y), c, -0.25 + sw)], '#ddd2b8', 3);
    p.sheet({ shadow: 8, alpha: o.tag }, () => {
      p.piece(card, '#c89a62', { seed: 370, tear: 1.5 });
      p.inside(() => {
        p.text('PARA', rot(P(c.x - 4, c.y - 4), c, -0.25 + sw), { font: '900 27px "DM Sans"', color: COL.nail, angle: -0.25 + sw });
        p.text('TIRAR', rot(P(c.x - 4, c.y + 24), c, -0.25 + sw), { font: '900 27px "DM Sans"', color: COL.nail, angle: -0.25 + sw });
      });
    });
  }
}

/** The three seat cushions, drawn over whatever is sinking between them. */
export function drawSeat(p: Paper, o: { gulp: number; breath: number; lens: number; press: number }): void {
  const xs = [[118, 400], [400, 680], [680, 962]];
  xs.forEach(([a, b], i) => {
    const bulge = i === 0 ? o.gulp * 16 : 0, dip = i === 2 ? o.press * 10 : 0;
    const top = 1040 - bulge + dip;
    const pts: V[] = [P(a + 6, top + 18), P((a + b) / 2, top - 6), P(b - 6, top + 18), P(b + 2, top + 64), P(b - 4, 1150), P((a + b) / 2, 1158), P(a + 4, 1150), P(a - 2, top + 64)];
    p.sheet({ shadow: 10, rim: { color: 'rgba(255,214,150,0.55)', width: 5 * o.lens }, shade: { color: 'rgba(8,24,16,0.45)', width: 18 * o.lens }, texture: 0.4 }, () => {
      p.blob(pts, COL.pana, { seed: 390 + i, tear: 2 });
      p.inside(() => {
        for (let x = a; x < b; x += 11) p.line([P(x, top - 10), P(x, 1160)], 'rgba(10,30,20,0.22)', 3);
        p.piece([P(a - 10, top + 44), P(b + 10, top + 44), P(b + 10, top + 60), P(a - 10, top + 60)], 'rgba(10,30,20,0.25)', { seed: 395 + i, tear: 1.5 });
        p.line([P(a + 8, top + 50), P(b - 8, top + 50)], 'rgba(15,40,28,0.7)', 4);
      });
    });
  });
}

export interface BorlaPose { c: V; squash: number; tilt: number; mouth: number; look: V; lid: number; brow: number; lens: number; t: number; tassel: number }

/** Borla: a mustard cushion with tassels, the gossip. */
export function drawBorla(p: Paper, o: BorlaPose): void {
  const { c } = o, w = 112 * (1 + o.squash * 0.18), h = 96 * (1 - o.squash * 0.22), a = o.tilt;
  const R = (x: number, y: number) => rot(P(c.x + x * w, c.y + y * h), c, a);
  const shape: V[] = [R(-1, -1), R(0, -0.84), R(1, -1), R(0.88, 0), R(1, 1), R(0, 0.86), R(-1, 1), R(-0.88, 0)];
  // tassels behind the corners
  for (const [i, k] of [[-1, -1], [1, -1], [-1, 1], [1, 1]].entries()) {
    const base = R(k[0] * 1.02, k[1] * 1.02), sw = Math.sin(o.t * 3 + i) * 0.15 + o.tassel * (i % 2 ? 1 : -1);
    const dir = Math.atan2(k[1], k[0]) * 0.4 + Math.PI / 2 + sw + a;
    const tip = P(base.x + Math.cos(dir) * 46, base.y + Math.sin(dir) * 46);
    p.sheet({ shadow: 5 }, () => {
      p.piece(oval(base, 11, 11, 10), COL.nail, { seed: 500 + i, tear: 0.8 });
      for (let s = -3; s <= 3; s++) p.line([base, P(tip.x + s * 4, tip.y)], s % 2 ? '#b81f33' : COL.nail, 6);
    });
  }
  p.sheet({ shadow: 12, rim: { color: 'rgba(255,236,180,0.7)', width: 5 * o.lens }, shade: { color: 'rgba(90,50,0,0.35)', width: 20 * o.lens }, texture: 0.35 }, () => {
    p.blob(shape, COL.mustard, { seed: 510, tear: 2 });
    p.inside(() => {
      // embroidered diamonds
      for (let gy = -2; gy <= 2; gy++) for (let gx = -3; gx <= 3; gx++) {
        const q = R(gx * 0.3, gy * 0.42 + (gx % 2 ? 0.21 : 0));
        if (Math.abs(gx) < 2 && Math.abs(gy) < 2) continue;
        p.piece(rotPoly([P(q.x, q.y - 11), P(q.x + 8, q.y), P(q.x, q.y + 11), P(q.x - 8, q.y)], q, a), COL.mustard2, { seed: 520 + gx * 9 + gy, tear: 0.6 });
      }
      const ey = R(0, -0.18);
      for (const s of [-1, 1]) {
        const ec = rot(P(ey.x + s * 42, ey.y), c, 0);
        eye(p, ec, 28, 32 * (1 + o.squash * 0.1), { look: o.look, lid: o.lid, iris: '#2f7b6a', lidColor: COL.mustard2, seed: 530 + s * 10, lens: o.lens, lash: true });
        p.line([P(ec.x - 24, ec.y - 44 - o.brow * 10 + s * o.brow * -4), P(ec.x + 24, ec.y - 48 - o.brow * 10 - s * o.brow * 4)], '#6b3d06', 6 * o.lens);
        p.piece(oval(P(ec.x + s * 14, ec.y + 42), 16, 9, 12), 'rgba(230,90,90,0.45)', { seed: 560 + s, tear: 0.5 });
      }
      mouth(p, R(0, 0.5), 54, o.mouth, { seed: 570, lens: o.lens, lip: '#c0182e', smile: 0.25 });
    });
  });
}

export interface LampPose { mouth: number; look: V; lid: number; lens: number; t: number; scroll: number; lean: number; glasses: number }

/** Doña Lámpara: a standing lamp with a fringed pink shade and reading glasses; she reads the will. */
export function drawLamp(p: Paper, o: LampPose): void {
  const base = P(110, 1318), top = P(120 + o.lean * 10, 735), sc = P(128 + o.lean * 14, 640);
  p.sheet({ shadow: 10, rim: { color: 'rgba(255,236,180,0.6)', width: 3 * o.lens } }, () => {
    p.piece(oval(base, 70, 16), COL.brass2, { seed: 600, tear: 1 });
    p.tube([P(base.x, base.y - 6), P((base.x + top.x) / 2, (base.y + top.y) / 2), top], 12, 9, COL.brass, { seed: 601, tear: 0.6 });
    p.piece(oval(P(base.x, base.y - 270), 20, 12), COL.brass2, { seed: 602, tear: 0.6 });
  });
  // wire arms holding the scroll
  const hand = P(250, 790 + Math.sin(o.t * 1.3) * 3);
  if (o.scroll > 0.01) {
    p.sheet({ shadow: 5 }, () => {
      p.tube([P(top.x, top.y + 20), P(180, 760), hand], 7, 6, COL.brass2, { seed: 603, tear: 0.4 });
    });
    const L = 30 + o.scroll * 260, x0 = hand.x - 10, x1 = hand.x + 160;
    p.sheet({ shadow: 12, rim: { color: 'rgba(255,240,200,0.8)', width: 3 * o.lens } }, () => {
      p.piece([P(x0, hand.y), P(x1, hand.y), P(x1 + 4, hand.y + L), P(x0 - 4, hand.y + L)], '#f1e2bb', { seed: 610, tear: 1.6 });
      p.piece(oval(P((x0 + x1) / 2, hand.y + L), 90, 14), '#e1cb98', { seed: 611, tear: 1 });
      p.piece(oval(P((x0 + x1) / 2, hand.y), 92, 13), '#e1cb98', { seed: 612, tear: 1 });
      p.inside(() => {
        p.text('TESTAMENTO', P((x0 + x1) / 2, hand.y + 40), { font: 'italic 900 22px "DM Sans"', color: COL.ink, align: 'center' });
        for (let i = 0; i < 9; i++) { const y = hand.y + 62 + i * 22; if (y > hand.y + L - 20) break; p.line([P(x0 + 18, y), P(x1 - 18 - ((i * 37) % 50), y)], 'rgba(40,25,20,0.55)', 3); }
        if (L > 240) p.piece(oval(P(x1 - 40, hand.y + L - 40), 18, 18, 14), '#b3172c', { seed: 613, tear: 1.5 });
      });
    });
    p.sheet({ shadow: 4 }, () => p.tube([P(top.x + 4, top.y + 40), P(170, 820), P(hand.x + 10, hand.y + 30)], 6, 6, COL.brass2, { seed: 604, tear: 0.4 }));
  }
  // the shade, with a face, and its fringe
  const sh: V[] = [P(sc.x - 82, sc.y - 78), P(sc.x + 82, sc.y - 78), P(sc.x + 124, sc.y + 82), P(sc.x - 124, sc.y + 82)];
  p.sheet({ shadow: 12, rim: { color: 'rgba(255,240,210,0.8)', width: 5 * o.lens }, shade: { color: 'rgba(120,40,40,0.3)', width: 20 * o.lens }, texture: 0.3 }, () => {
    p.piece(sh, COL.shade, { seed: 620, tear: 1.8 });
    p.inside(() => {
      p.piece([P(sc.x - 82, sc.y - 78), P(sc.x + 82, sc.y - 78), P(sc.x + 86, sc.y - 64), P(sc.x - 86, sc.y - 64)], COL.shade2, { seed: 621, tear: 0.8 });
      p.piece([P(sc.x - 124, sc.y + 66), P(sc.x + 124, sc.y + 66), P(sc.x + 124, sc.y + 82), P(sc.x - 124, sc.y + 82)], COL.shade2, { seed: 622, tear: 0.8 });
      for (const s of [-1, 1]) {
        const ec = P(sc.x + s * 36, sc.y - 6);
        eye(p, ec, 21, 22, { look: o.look, lid: o.lid, iris: '#5a3a7a', lidColor: COL.shade2, seed: 630 + s * 10, lens: o.lens, lash: true });
        p.line(oval(ec, 29, 27, 20).concat([oval(ec, 29, 27, 20)[0]]), COL.gold2, 5 * o.lens);
      }
      p.line([P(sc.x - 8, sc.y - 6), P(sc.x + 8, sc.y - 6)], COL.gold2, 4 * o.lens);
      p.piece(oval(P(sc.x + 58, sc.y + 30), 3.5, 3.5, 8), '#3a1a1a', { seed: 640, tear: 0.2 });
      mouth(p, P(sc.x, sc.y + 40), 36, o.mouth, { seed: 641, lens: o.lens, lip: '#b0243a', smile: 0.15 });
    });
  });
  for (let i = 0; i <= 24; i++) {
    const u = i / 24, x = sc.x - 124 + u * 248, sw = Math.sin(o.t * 2.4 + i * 0.6) * 3 + o.lean * 6;
    p.line([P(x, sc.y + 80), P(x + sw, sc.y + 112)], i % 2 ? '#f6d17a' : COL.gold2, 5);
  }
}

export interface PufPose { lean: number; mouth: number; look: V; lid: number; lens: number; squash: number }

/** Don Puf: a leather pouffe, the one who whispers. */
export function drawPuf(p: Paper, o: PufPose): void {
  const c = P(200, 1450), w = 125, h = 120 * (1 - o.squash * 0.1), lean = o.lean;
  const L = (x: number, y: number) => P(c.x + x + lean * (h - y) * -0.25 * (y < 0 ? 1 : 0), c.y + y);
  p.sheet({ shadow: 14, rim: { color: 'rgba(255,214,160,0.55)', width: 5 * o.lens }, shade: { color: 'rgba(40,15,0,0.4)', width: 22 * o.lens }, texture: 0.45 }, () => {
    p.blob([L(-w, -h * 0.55), L(-w * 0.5, -h * 0.82), L(w * 0.5, -h * 0.82), L(w, -h * 0.55), L(w * 1.02, h * 0.3), L(w * 0.6, h * 0.62), L(-w * 0.6, h * 0.62), L(-w * 1.02, h * 0.3)], COL.leather, { seed: 700, tear: 2 });
    p.inside(() => {
      p.piece(oval(L(0, -h * 0.58), w * 0.98, h * 0.26, 30), '#a06c48', { seed: 701, tear: 1.5 });
      for (let i = 0; i < 5; i++) p.piece(oval(L((i - 2) * 42, -h * 0.58 + (i % 2) * 10), 7, 5, 10), COL.leather2, { seed: 702 + i, tear: 0.4 });
      for (let i = -3; i <= 3; i++) p.line([L(i * 36, -h * 0.3), L(i * 40, h * 0.6)], 'rgba(60,30,10,0.4)', 4);
      for (const s of [-1, 1]) eye(p, L(s * 34, -h * 0.05), 20, 19, { look: o.look, lid: o.lid, iris: '#4a7a3a', lidColor: COL.leather2, seed: 710 + s * 10, lens: o.lens });
      for (const s of [-1, 1]) p.line([L(s * 34 - 20, -h * 0.05 - 30 + s * 3), L(s * 34 + 20, -h * 0.05 - 30 - s * 3)], '#3b1d0c', 6 * o.lens);
      mouth(p, L(6, h * 0.25), 40, o.mouth, { seed: 730, lens: o.lens, smile: -0.1 });
    });
  });
}

export interface RemotePose { c: V; angle: number; mouth: number; look: V; lid: number; lens: number; scaleY: number; eyes: number }

/** El Mando: a lost TV remote, the secret son. */
export function drawRemote(p: Paper, o: RemotePose): void {
  const { c } = o, w = 36, h = 92 * o.scaleY, a = o.angle;
  const R = (x: number, y: number) => rot(P(c.x + x, c.y + y), c, a);
  p.sheet({ shadow: 10, rim: { color: 'rgba(200,220,255,0.7)', width: 4 * o.lens }, shade: { color: 'rgba(0,0,0,0.35)', width: 10 * o.lens }, texture: 0.15 }, () => {
    p.blob([R(-w, -h + 14), R(-w + 10, -h), R(w - 10, -h), R(w, -h + 14), R(w + 2, h - 14), R(w - 10, h), R(-w + 10, h), R(-w - 2, h - 14)], COL.remote, { seed: 800, tear: 1 });
    p.inside(() => {
      p.piece(oval(R(0, -h + 22), 11, 11, 12), '#e0283c', { seed: 801, tear: 0.4 });
      const ey = -h + 58;
      for (const s of [-1, 1]) eye(p, R(s * 16, ey), 13, 15, { look: o.look, lid: o.lid, iris: '#3a7bd5', lidColor: COL.remote2, seed: 810 + s * 10, lens: o.lens * 0.8 });
      mouth(p, R(0, ey + 30), 24, o.mouth, { seed: 830, lens: o.lens * 0.8, lip: '#0c0c10', smile: 0.3 });
      for (let r = 0; r < 4; r++) for (let k = -1; k <= 1; k++) p.piece(oval(R(k * 20, ey + 64 + r * 22), 7, 6, 10), r === 0 && k === 0 ? '#3fae6a' : '#6d717c', { seed: 840 + r * 3 + k, tear: 0.3 });
      p.piece(rotPoly(rect(c.x - w, c.y - h, 9, h * 2), c, a), 'rgba(255,255,255,0.08)', { seed: 860, tear: 0.4 });
    });
  });
}

export interface HandPose { at: V; curl: number; lens: number }

/** The owner's hand coming down from above: a pink spotted dressing-gown sleeve and red nails. */
export function drawHand(p: Paper, o: HandPose): void {
  const { at } = o, cu = clamp(o.curl);
  p.sheet({ shadow: 18, rim: { color: 'rgba(255,240,230,0.7)', width: 5 * o.lens }, shade: { color: 'rgba(120,40,60,0.3)', width: 22 * o.lens }, texture: 0.3 }, () => {
    p.piece([P(at.x - 95, at.y - 900), P(at.x + 95, at.y - 900), P(at.x + 88, at.y - 120), P(at.x - 88, at.y - 120)], COL.robe, { seed: 900, tear: 2 });
    p.inside(() => {
      for (let k = 0; k < 14; k++) p.piece(oval(P(at.x - 70 + ((k * 53) % 140), at.y - 160 - k * 55), 11, 11, 10), '#fff0f5', { seed: 901 + k, tear: 0.6 });
      p.piece([P(at.x - 96, at.y - 160), P(at.x + 96, at.y - 160), P(at.x + 96, at.y - 116), P(at.x - 96, at.y - 116)], COL.robe2, { seed: 920, tear: 2.5 });
    });
  });
  p.sheet({ shadow: 14, rim: { color: 'rgba(255,240,220,0.8)', width: 5 * o.lens }, shade: { color: 'rgba(150,70,40,0.35)', width: 18 * o.lens }, texture: 0.25 }, () => {
    p.blob([P(at.x - 60, at.y - 130), P(at.x + 60, at.y - 130), P(at.x + 72, at.y - 20), P(at.x + 50, at.y + 20), P(at.x - 50, at.y + 20), P(at.x - 70, at.y - 20)], COL.skin, { seed: 930, tear: 1.2 });
    for (let f = 0; f < 4; f++) {
      const x = at.x - 45 + f * 30, len = (f === 1 || f === 2 ? 78 : 66) * (1 - cu * 0.45);
      const bend = cu * 0.9;
      const a0 = P(x, at.y + 6), a1 = P(x + Math.sin(bend) * 6, a0.y + len * 0.55), a2 = P(a1.x - Math.sin(bend) * len * 0.45, a1.y + Math.cos(bend * 1.4) * len * 0.45);
      p.tube([a0, a1, a2], 26, 20, COL.skin, { seed: 940 + f, tear: 0.8 });
    }
    p.tube([P(at.x + 58, at.y - 50), P(at.x + 82 - cu * 20, at.y + 0), P(at.x + 70 - cu * 40, at.y + 40)], 28, 22, COL.skin, { seed: 950, tear: 0.8 });
    p.inside(() => {
      for (let f = 0; f < 4; f++) {
        const x = at.x - 45 + f * 30, len = (f === 1 || f === 2 ? 78 : 66) * (1 - cu * 0.45), bend = cu * 0.9;
        const a1 = P(x + Math.sin(bend) * 6, at.y + 6 + len * 0.55), a2 = P(a1.x - Math.sin(bend) * len * 0.45, a1.y + Math.cos(bend * 1.4) * len * 0.45);
        p.piece(oval(P(a2.x, a2.y - 4), 9, 12, 12), COL.nail, { seed: 960 + f, tear: 0.4 });
        p.line([P(x - 8, at.y + 30), P(x + 8, at.y + 30)], 'rgba(150,80,50,0.4)', 3);
      }
      p.piece(oval(P(at.x + 70 - cu * 40, at.y + 36), 9, 11, 12), COL.nail, { seed: 970, tear: 0.4 });
    });
  });
}

/** The ring: gold band with a cut stone and a sparkle. */
export function drawRing(p: Paper, c: V, s: number, glint: number, t: number): void {
  p.sheet({ shadow: 8, rim: { color: 'rgba(255,255,220,0.9)', width: 3 } }, () => {
    const outer = oval(c, 26 * s, 22 * s, 30), inner = oval(c, 17 * s, 13 * s, 30).reverse();
    p.piece(outer, COL.gold, { seed: 980, tear: 0.6 });
    p.inside(() => p.piece(inner, '#3a2a10', { seed: 981, tear: 0.4 }));
    const g = P(c.x, c.y - 30 * s);
    p.piece([P(g.x - 16 * s, g.y), P(g.x, g.y - 18 * s), P(g.x + 16 * s, g.y), P(g.x, g.y + 14 * s)], '#cdeeff', { seed: 982, tear: 0.3 });
    p.inside(() => p.piece([P(g.x - 6 * s, g.y - 4 * s), P(g.x, g.y - 14 * s), P(g.x + 4 * s, g.y - 2 * s)], '#ffffff', { seed: 983, tear: 0.2 }));
  });
  if (glint > 0.01) p.layer(glint, () => {
    const g = P(c.x + 10 * s, c.y - 40 * s), r = (22 + 8 * Math.sin(t * 9)) * s;
    p.piece([P(g.x - r, g.y), P(g.x - r * 0.15, g.y - r * 0.15), P(g.x, g.y - r), P(g.x + r * 0.15, g.y - r * 0.15), P(g.x + r, g.y), P(g.x + r * 0.15, g.y + r * 0.15), P(g.x, g.y + r), P(g.x - r * 0.15, g.y + r * 0.15)], '#fffbe0', { seed: 984, tear: 0, shadow: 0, edge: false });
  }, 'screen');
}

/** Wicker waste-paper bin. */
export function drawBin(p: Paper, lens: number): void {
  const c = P(950, 1500);
  p.sheet({ shadow: 12, rim: { color: 'rgba(255,220,170,0.5)', width: 4 * lens }, shade: { color: 'rgba(40,20,0,0.4)', width: 16 * lens } }, () => {
    p.piece([P(c.x - 80, c.y - 130), P(c.x + 80, c.y - 130), P(c.x + 60, c.y + 40), P(c.x - 60, c.y + 40)], '#b88a4e', { seed: 990, tear: 1.6 });
    p.inside(() => {
      for (let i = 0; i < 8; i++) p.line([P(c.x - 80 + i * 4, c.y - 120 + i * 21), P(c.x + 80 - i * 4, c.y - 120 + i * 21)], 'rgba(80,50,20,0.55)', 4);
      for (let i = -4; i <= 4; i++) p.line([P(c.x + i * 20, c.y - 130), P(c.x + i * 15, c.y + 40)], 'rgba(255,230,180,0.25)', 3);
      p.piece(oval(P(c.x, c.y - 130), 80, 16), '#2a1a10', { seed: 991, tear: 0.8 });
    });
  });
}
