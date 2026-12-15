import { type V, clamp, hash, lerp } from '../../src';
import { C, type FaceOpts, type Kit, arm, face, oval, pop, rr } from './kit';

export interface Pose extends Partial<FaceOpts> {
  t: number; x: number; y: number; s?: number; rot?: number; squash?: number; armL?: V; armR?: V; handL?: 'open' | 'fist' | 'point'; handR?: 'open' | 'fist' | 'point';
  bendL?: number; bendR?: number; tears?: number; roll?: number; handle?: number;
}
const GILL = '"Gillius ADF", "Gill Sans", sans-serif';

function wheels(k: Kit, roll: number, xs: number[]): void {
  for (const x of xs) {
    k.s(rr(x - 20, -44, 40, 22, 5), C.rib);
    k.s(oval(x, -19, 20), C.ink);
    k.s(oval(x, -19, 9), C.sheen);
    k.line([{ x: x - Math.cos(roll) * 15, y: -19 - Math.sin(roll) * 15 }, { x: x + Math.cos(roll) * 15, y: -19 + Math.sin(roll) * 15 }], C.sheen, 4);
  }
}

/** Petra (and "la otra", her double): black four-wheeled cabin case, 300×410. */
export function petra(k: Kit, o: Pose & { other?: boolean; star?: boolean; bow?: boolean }): void {
  const s = o.s ?? 1, q = o.squash ?? 0;
  k.seed(o.other ? 900 : 100);
  k.at(o.x, o.y, o.rot ?? 0, s * (1 + q), s * (1 - q), () => {
    const hh = o.handle ?? 100;
    k.sheet(() => {
      for (const x of [-62, 62]) k.s(rr(x - 8, -440 - hh, 16, hh + 30, 4), '#b9bccb');
      k.s(rr(-84, -470 - hh, 168, 38, 18), C.ink);
      wheels(k, o.roll ?? 0, [-108, 108]);
      k.s(rr(-152, -450, 304, 412, 46), C.black);
      k.p.inside(() => {
        for (let i = -3; i <= 3; i++) k.s(rr(i * 42 - 6, -470, 12, 440, 6), C.rib, 0.4);
        k.s(rr(-152, -76, 304, 60, 0), '#201d2b');
        k.brush(-150, -440, 300, 400, C.sheen, 26, 11, 0.16);
        k.at(-128, -300, 0.04, 1, 1, () => k.s(rr(-8, -100, 16, 190, 8), 'rgba(255,255,255,0.14)'));
        if (!o.other) { // fifteen years of stickers
          k.at(-100, -118, -0.2, 1, 1, () => { k.s(oval(0, 0, 36), C.mustard); k.s(oval(0, 0, 27), C.coral); k.text('SOL', 0, 1, `bold 25px ${GILL}`, C.cream); });
          k.at(102, -110, 0.16, 1, 1, () => { k.s(rr(-40, -24, 80, 48, 6), C.aqua); k.text('1999', 0, 1, `bold 30px ${GILL}`, C.night); });
          k.line([{ x: 92, y: -420 }, { x: 116, y: -398 }, { x: 108, y: -378 }, { x: 130, y: -352 }], C.sheen, 4); // a scratch
        } else {
          k.at(104, -112, 0, 1, 1, () => { k.s(rr(-34, -20, 68, 40, 6), C.mustard); k.text('NUEVA', 0, 1, `bold 20px ${GILL}`, C.ink); });
        }
      });
      k.at(0, -318, 0, 1, 1, () => {
        for (const x of [-104, 104]) { k.c.fillStyle = 'rgba(240,96,58,0.5)'; k.c.beginPath(); k.c.ellipse(x, 56, 26, 17, 0, 0, 7); k.c.fill(); }
        face(k, { lidColor: o.other ? '#7a3b8c' : C.rib, browColor: C.cream, iris: o.other ? '#3c9c8a' : '#a4552a', lash: true, lip: o.other ? C.red : C.coral, seed: o.other ? 5 : 2, ...o });
      });
    }, { rim: 'rgba(255,190,130,0.85)', rimW: 5, shade: 16 });
    if (!o.other && o.bow !== false) bow(k, -2, -452 - hh, o.t);
    if (o.star) { // the flamenco makeover: carnation and polka-dot ruffle
      k.sheet(() => {
        const pts: V[] = [];
        for (let i = 0; i <= 44; i++) pts.push({ x: lerp(-176, 176, i / 44), y: -88 + Math.sin(i * 0.9 + o.t * 5) * 9 });
        for (let i = 44; i >= 0; i--) pts.push({ x: lerp(-196, 196, i / 44), y: -14 + Math.abs(Math.sin(i * 0.55 + o.t * 5)) * 20 });
        k.s(pts, C.red);
        k.p.inside(() => { for (let i = 0; i < 9; i++) k.s(oval(-168 + i * 42, -58 + (i % 2) * 28, 10), C.cream); k.s(rr(-190, -94, 380, 12, 5), C.deep); });
      }, { shadow: 6 });
      k.sheet(() => { for (let i = 0; i < 9; i++) { const a = i * 0.7; k.s(oval(118 + Math.cos(a) * 25, -448 + Math.sin(a) * 25, 22, 18), i % 2 ? C.red : '#ee4a4a', 2); } k.s(oval(118, -448, 15), C.deep); }, { shadow: 6 });
    }
    if (o.armL) arm(k, { x: -146, y: -210 }, o.armL, o.bendL ?? 30, o.other ? C.sheen : C.rib, o.handL);
    if (o.armR) arm(k, { x: 146, y: -210 }, o.armR, o.bendR ?? -30, o.other ? C.sheen : C.rib, o.handR);
    if (o.tears) tears(k, o.t, o.tears);
  });
}

function bow(k: Kit, x: number, y: number, t: number): void {
  const w = Math.sin(t * 5) * 0.05;
  k.sheet(() => {
    k.at(x, y, 0, 1, 1, () => {
      k.blob([{ x: -6, y: 6 }, { x: -26, y: 70 + w * 100 }, { x: -62, y: 104 }, { x: -44, y: 60 }, { x: -18, y: 0 }], C.deep);
      k.blob([{ x: 6, y: 6 }, { x: 30, y: 66 - w * 100 }, { x: 62, y: 98 }, { x: 50, y: 56 }, { x: 18, y: 0 }], C.deep);
      for (const s of [-1, 1]) k.at(0, 0, s * w, s, 1, () => {
        k.blob([{ x: 6, y: 0 }, { x: 52, y: -50 }, { x: 108, y: -46 }, { x: 112, y: 14 }, { x: 66, y: 36 }], C.red);
        k.blob([{ x: 26, y: -2 }, { x: 62, y: -26 }, { x: 90, y: -14 }, { x: 70, y: 12 }], C.deep);
      });
      k.s(rr(-20, -24, 40, 46, 13), '#ee4a4a');
    });
  }, { shadow: 7, rim: 'rgba(255,200,160,0.8)', rimW: 4 });
}

function tears(k: Kit, t: number, amount: number): void {
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const u = (t * 1.5 + i / 7 + (s > 0 ? 0.07 : 0)) % 1, vx = 130 + hash(i + 20) * 130;
    const x = s * (92 + vx * u), y = -318 - 160 * u + 560 * u * u;
    const r = (12 + hash(i) * 9) * amount * (1 - u * 0.35);
    k.at(x, y, -s * (0.9 - u * 1.2), 1, 1, () => { k.s(oval(0, 0, r, r * 1.35, 12), '#bfeeee'); k.s(oval(-r * 0.25, -r * 0.3, r * 0.3, r * 0.4, 8), '#ffffff'); });
  }
}

/** Doña Baúl: an old steamer trunk with brass corners, spectacles and a lace doily. */
export function baul(k: Kit, o: Pose): void {
  const s = o.s ?? 1, q = o.squash ?? 0;
  k.seed(1900);
  k.at(o.x, o.y, o.rot ?? 0, s * (1 + q), s * (1 - q), () => {
    k.sheet(() => {
      for (const x of [-140, 140]) k.s(rr(x - 24, -26, 48, 28, 8), C.ink);
      k.s(rr(-186, -350, 372, 334, 52), C.brown);
      k.p.inside(() => {
        k.brush(-186, -350, 372, 334, '#5a2a14', 60, 41, 0.35);
        k.brush(-186, -350, 372, 334, '#d08a50', 30, 47, 0.3);
        k.s(rr(-186, -118, 372, 16, 0), '#4d2413');
        for (const x of [-142, 142]) { k.s(rr(x - 17, -350, 34, 340, 0), C.tan); for (let i = 0; i < 6; i++) k.s(oval(x, -326 + i * 58, 6), '#6b3517'); }
        for (const [x, y] of [[-186, -18], [186, -18], [-186, -350], [186, -350]]) k.s(oval(x, y, 58), C.mustard);
        k.at(-62, -62, -0.08, 1, 1, () => { k.s(rr(-44, -24, 88, 48, 4), C.paper); k.text('LA HABANA', 0, -7, `bold 14px ${GILL}`, C.deep); k.text('1951', 0, 11, `bold 19px ${GILL}`, C.deep); });
        k.at(70, -60, 0.12, 1, 1, () => { k.s(oval(0, 0, 30), C.teal); k.text('ORIENT', 0, 1, `bold 14px ${GILL}`, C.cream); });
      });
      k.at(0, -258, 0, 1, 1, () => {
        for (const x of [-100, 100]) { k.c.fillStyle = 'rgba(240,96,58,0.45)'; k.c.beginPath(); k.c.ellipse(x, 60, 25, 17, 0, 0, 7); k.c.fill(); }
        for (const d of [-1, 1]) k.line([{ x: d * 112, y: -16 }, { x: d * 124, y: -8 }, { x: d * 128, y: 4 }], '#5a2a14', 5);
        face(k, { lidColor: '#a65f34', browColor: '#f4ead8', iris: '#3f7f8a', r: 42, gap: 54, glasses: C.mustard, lip: '#c33650', seed: 8, lid: 0.3, ...o });
      });
    }, { rim: 'rgba(255,215,150,0.8)', rimW: 5, shade: 18 });
    k.sheet(() => { // lace doily
      const pts: V[] = [{ x: -130, y: -356 }, { x: 130, y: -356 }];
      for (let i = 0; i <= 48; i++) { const u = i / 48; pts.push({ x: lerp(130, -130, u), y: -330 + Math.sin(u * Math.PI) * 8 + Math.abs(Math.sin(u * Math.PI * 8)) * 12 }); }
      k.s(pts, '#fffaf0');
      for (let i = 0; i < 8; i++) k.s(oval(-112 + i * 32, -335 + Math.sin((i + 0.5) / 8 * Math.PI) * 6, 4), '#c9a27c');
    }, { shadow: 5 });
    k.sheet(() => { k.tube([{ x: -52, y: -352 }, { x: -42, y: -384 }, { x: 42, y: -384 }, { x: 52, y: -352 }], 11, 11, '#4d2413'); }, { shadow: 5 });
    if (o.armL) arm(k, { x: -180, y: -170 }, o.armL, o.bendL ?? 30, C.tan, o.handL, '#fffaf0');
    if (o.armR) arm(k, { x: 180, y: -170 }, o.armR, o.bendR ?? -30, C.tan, o.handR, '#fffaf0');
  });
}

/** Kike: a backpacker's rucksack with a rolled mat and a festival wristband. */
export function kike(k: Kit, o: Pose): void {
  const s = o.s ?? 1, q = o.squash ?? 0;
  k.seed(2900);
  k.at(o.x, o.y, o.rot ?? 0, s * (1 + q), s * (1 - q), () => {
    k.sheet(() => {
      k.s(rr(-158, -490, 316, 78, 38), C.coral);
      k.p.inside(() => { for (const x of [-80, 80]) k.s(rr(x - 12, -500, 24, 100, 0), C.ink); k.brush(-158, -490, 316, 78, '#ffb08a', 18, 60, 0.4); });
      for (const x of [-158, 158]) { k.s(oval(x, -451, 26, 39), '#c8452a'); k.s(oval(x, -451, 13, 20), '#ffb08a'); }
    }, { shadow: 7 });
    k.sheet(() => {
      k.s(rr(-190, -220, 70, 170, 28), '#178a7d'); k.s(rr(120, -220, 70, 170, 28), '#178a7d');
      k.blob([{ x: -120, y: -430 }, { x: 0, y: -446 }, { x: 120, y: -430 }, { x: 152, y: -250 }, { x: 156, y: -40 }, { x: 90, y: -2 }, { x: -90, y: -2 }, { x: -156, y: -40 }, { x: -152, y: -250 }], '#23a896');
      k.p.inside(() => {
        k.brush(-160, -440, 320, 440, '#7fe0c8', 40, 71, 0.22);
        k.s(rr(-100, -142, 200, 160, 24), '#178a7d');
        k.line([{ x: -84, y: -118 }, { x: 84, y: -118 }], C.mustard, 8); k.s(rr(60, -118, 12, 34, 5), C.mustard);
        k.at(-34, -62, -0.12, 1, 1, () => { k.s(oval(0, 0, 33), C.cream); k.text('INTER', 0, -8, `bold 18px ${GILL}`, C.deep); k.text('RAIL', 0, 10, `bold 18px ${GILL}`, C.deep); });
        k.at(54, -50, 0.2, 1, 1, () => { k.s(rr(-26, -19, 52, 38, 4), C.pink); k.text('PEACE', 0, 1, `bold 15px ${GILL}`, C.ink); });
      });
      k.at(0, -308, 0, 1, 1, () => {
        for (const x of [-98, 98]) { k.c.fillStyle = 'rgba(255,120,90,0.45)'; k.c.beginPath(); k.c.ellipse(x, 58, 23, 15, 0, 0, 7); k.c.fill(); }
        face(k, { lidColor: '#178a7d', browColor: C.ink, iris: '#5a7a2a', r: 43, gap: 52, seed: 14, lid: 0.36, lip: C.ink, ...o });
      });
    }, { rim: 'rgba(255,240,190,0.8)', rimW: 5, shade: 16 });
    if (o.armL) arm(k, { x: -150, y: -230 }, o.armL, o.bendL ?? 30, C.ink, o.handL, C.mustard);
    if (o.armR) arm(k, { x: 150, y: -230 }, o.armR, o.bendR ?? -30, C.ink, o.handR, C.mustard);
  });
}

function shirtDots(k: Kit, x: number, y: number, w: number, h: number): void {
  for (let i = 0; i < 12; i++) {
    const px = x + ((i * 0.37 + 0.1) % 1) * w, py = y + ((i * 0.61 + 0.08) % 1) * h;
    k.at(px, py, i, 1, 1, () => { for (let j = 0; j < 5; j++) k.s(oval(Math.cos(j * 1.257) * 15, Math.sin(j * 1.257) * 15, 11, 11, 10), i % 2 ? C.mustard : C.cream, 0.3); k.s(oval(0, 0, 6, 6, 8), C.deep, 0.2); });
  }
}

/** Manolo facing us, waist up. Origin at the base of the neck. */
export function manolo(k: Kit, o: Pose & { hat?: number; dress?: number }): void {
  const s = o.s ?? 1;
  k.seed(3900);
  k.at(o.x, o.y, o.rot ?? 0, s, s * (1 - (o.squash ?? 0)), () => {
    k.sheet(() => {
      k.blob([{ x: -70, y: 0 }, { x: -210, y: 46 }, { x: -262, y: 220 }, { x: -262, y: 760 }, { x: 262, y: 760 }, { x: 262, y: 220 }, { x: 210, y: 46 }, { x: 70, y: 0 }], C.coral);
      k.p.inside(() => { shirtDots(k, -250, 60, 500, 420); k.line([{ x: 0, y: 70 }, { x: 0, y: 760 }], '#c8452a', 6); });
      k.s([{ x: -64, y: -40 }, { x: 64, y: -40 }, { x: 70, y: 14 }, { x: 0, y: 100 }, { x: -70, y: 14 }], C.skinDark);
      for (const d of [-1, 1]) k.s([{ x: d * 58, y: -8 }, { x: d * 130, y: 40 }, { x: d * 64, y: 112 }, { x: d * 4, y: 92 }], '#ff7d56');
    }, { rim: 'rgba(255,220,160,0.8)', rimW: 6, shade: 18 });
    k.at(0, -20, (o.rot ?? 0) * 0.5 + Math.sin(o.t * 2.1) * 0.02, 1, 1, () => {
      k.sheet(() => {
        for (const d of [-1, 1]) k.s(oval(d * 142, -150, 28, 40), C.skinDark);
        k.blob([{ x: 0, y: -318 }, { x: 110, y: -286 }, { x: 142, y: -170 }, { x: 122, y: -40 }, { x: 0, y: 22 }, { x: -122, y: -40 }, { x: -142, y: -170 }, { x: -110, y: -286 }], C.skin);
        k.p.inside(() => { k.brush(-140, -300, 280, 320, '#ffd2a8', 22, 91, 0.3); k.c.fillStyle = 'rgba(217,43,52,0.28)'; for (const d of [-1, 1]) { k.c.beginPath(); k.c.ellipse(d * 92, -104, 32, 22, 0, 0, 7); k.c.fill(); } });
        k.at(0, -186, 0, 1, 1, () => face(k, { lidColor: C.skinDark, browColor: '#3a2118', iris: '#5b3a1e', r: 38, gap: 54, seed: 21, lip: '#b84a3a', ...o, open: (o.open ?? 0) * 0.95 + 0.02 }));
      }, { rim: 'rgba(255,235,200,0.85)', rimW: 6, shade: 14 });
      k.sheet(() => k.s(oval(0, -132, 30, 25), '#dd8f61'), { shadow: 4, rim: '#ffd2a8', rimW: 4 });
      const m = -8 * clamp(o.open ?? 0);
      k.sheet(() => { for (const d of [-1, 1]) k.blob([{ x: 0, y: -112 + m }, { x: d * 46, y: -126 + m }, { x: d * 92, y: -102 + m }, { x: d * 116, y: -124 + m }, { x: d * 94, y: -80 + m }, { x: d * 40, y: -84 + m }, { x: 0, y: -94 + m }], '#3a2118'); }, { shadow: 4 });
      if ((o.hat ?? 1) > 0) k.at(0, -(1 - (o.hat ?? 1)) * 320, (1 - (o.hat ?? 1)) * 0.8, 1, 1, () => k.sheet(() => {
        k.s(rr(-118, -408, 236, 150, 54), '#f0cf86'); k.s(oval(0, -268, 208, 34), '#e3b866');
        k.p.inside(() => { k.s(rr(-120, -312, 240, 34, 0), C.teal); k.brush(-200, -400, 400, 160, '#a87830', 26, 97, 0.4); });
      }, { shadow: 8, rim: '#fff0c0', rimW: 5 }));
      if (o.dress) k.at(0, -300, 0.12, pop(o.dress) * 1.1, pop(o.dress) * 1.1, () => dress(k, o.t));
    });
    if (o.armL) human(k, { x: -226, y: 150 }, o.armL, o.bendL ?? 50);
    if (o.armR) human(k, { x: 226, y: 150 }, o.armR, o.bendR ?? -50);
  });
}
/** A short-sleeved human arm with a simple hand. */
function human(k: Kit, a: V, b: V, bend: number): void {
  const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, m = { x: (a.x + b.x) / 2 - (dy / l) * bend, y: (a.y + b.y) / 2 + (dx / l) * bend };
  const ang = Math.atan2(b.y - m.y, b.x - m.x);
  k.sheet(() => {
    k.tube([a, m, b], 46, 28, C.skin);
    k.tube([{ x: a.x, y: a.y }, { x: lerp(a.x, m.x, 0.72), y: lerp(a.y, m.y, 0.72) }], 66, 58, C.coral);
    k.at(b.x, b.y, ang, 1, 1, () => { k.s(oval(20, 0, 42, 38), C.skin); for (let i = 0; i < 4; i++) k.tube([{ x: 40, y: -27 + i * 18 }, { x: 88 - Math.abs(i - 1.4) * 8, y: -44 + i * 29 }], 13, 11, C.skin); k.tube([{ x: 6, y: 26 }, { x: 34, y: 66 }], 13, 11, C.skin); });
  }, { rim: 'rgba(255,235,200,0.8)', rimW: 5, shade: 10 });
}

/** A crumpled polka-dot flamenco dress, draped over whatever is at the origin. */
export function dress(k: Kit, t: number): void {
  k.sheet(() => {
    for (let r = 2; r >= 0; r--) {
      const pts: V[] = [], w = 150 + r * 52, y = -70 + r * 58;
      for (let i = 0; i <= 12; i++) pts.push({ x: lerp(-w, w, i / 12), y: y - 60 * Math.sin((i / 12) * Math.PI) });
      for (let i = 30; i >= 0; i--) pts.push({ x: lerp(-w - 14, w + 14, i / 30), y: y + 58 + Math.abs(Math.sin(i * 0.62 + r + t * 3)) * 22 - 34 * Math.sin((i / 30) * Math.PI) });
      k.s(pts, r % 2 ? '#ee4a4a' : C.red);
      for (let i = 0; i < 9; i++) k.s(oval(lerp(-w + 18, w - 18, i / 8), y + 10 + (i % 2) * 22 - 34 * Math.sin((i / 8) * Math.PI), 11), C.cream);
    }
  }, { shadow: 8, shade: 12 });
}

/** Manolo in profile, walking or running to the right. Origin on the floor. `run` 0…1. */
export function manoloSide(k: Kit, o: { t: number; x: number; y: number; s?: number; phase: number; run?: number; open?: number; flip?: number; hold?: V; happy?: boolean }): void {
  const s = o.s ?? 1, run = o.run ?? 0, p = o.phase, sw = lerp(0.5, 1.05, run), hip = { x: 0, y: -430 - Math.abs(Math.cos(p)) * lerp(10, 36, run) };
  const lean = lerp(0.03, 0.3, run);
  k.seed(4900);
  const leg = (ph: number, color: string): void => {
    const a = Math.sin(ph) * sw, bend = Math.max(0, Math.cos(ph)) * lerp(0.6, 1.7, run);
    const kn = { x: hip.x + Math.sin(a) * 210, y: hip.y + Math.cos(a) * 210 }, b = a - bend, f = { x: kn.x + Math.sin(b) * 205, y: kn.y + Math.cos(b) * 205 };
    k.sheet(() => {
      k.tube([hip, { x: lerp(hip.x, kn.x, 0.5), y: lerp(hip.y, kn.y, 0.5) }, kn], 62, 46, color); k.tube([kn, f], 46, 32, color);
      k.at(f.x, f.y, -b * 0.6, 1, 1, () => { k.blob([{ x: -26, y: -14 }, { x: 20, y: -18 }, { x: 78, y: 6 }, { x: 80, y: 26 }, { x: -28, y: 26 }], C.ink); });
    }, { shadow: 5 });
  };
  k.at(o.x, o.y, 0, s * (o.flip ?? 1), s, () => {
    const sh = { x: hip.x + Math.sin(lean) * 300, y: hip.y - Math.cos(lean) * 300 };
    const swing = (ph: number): V => ({ x: sh.x + Math.sin(ph) * lerp(90, 170, run) + run * 50, y: sh.y + lerp(230, 130, run) - Math.max(0, Math.sin(ph)) * run * 130 });
    const limb = (b: V): void => k.sheet(() => { const m = { x: (sh.x + b.x) / 2 - lerp(10, 70, run), y: (sh.y + b.y) / 2 + run * 50 }; k.tube([sh, m, b], 34, 24, C.skin); k.tube([sh, { x: lerp(sh.x, m.x, 0.8), y: lerp(sh.y, m.y, 0.8) }], 50, 46, '#d94f2c'); k.s(oval(b.x, b.y, 32), C.skin); }, { shadow: 4 });
    limb(swing(p + Math.PI));
    leg(p + Math.PI, '#caa46a');
    leg(p, '#e6c88e');
    k.sheet(() => {
      k.at(hip.x, hip.y, lean, 1, 1, () => {
        k.blob([{ x: -86, y: 30 }, { x: -104, y: -150 }, { x: -86, y: -300 }, { x: 0, y: -340 }, { x: 76, y: -300 }, { x: 124, y: -120 }, { x: 96, y: 34 }], C.coral);
        k.p.inside(() => shirtDots(k, -100, -310, 220, 330));
        k.s(rr(-34, -380, 74, 70, 10), C.skinDark);
      });
    }, { shadow: 6, rim: 'rgba(255,220,160,0.8)', rimW: 5, shade: 14 });
    const hd = { x: hip.x + Math.sin(lean) * 440 + 12, y: hip.y - Math.cos(lean) * 440 };
    k.at(hd.x, hd.y, lean * 0.35, 1, 1, () => {
      k.sheet(() => {
        k.blob([{ x: -92, y: -60 }, { x: 10, y: -106 }, { x: 96, y: -60 }, { x: 104, y: 20 }, { x: 70, y: 88 }, { x: -20, y: 98 }, { x: -86, y: 50 }], C.skin);
        k.s(oval(112, 0, 33, 25), '#dd8f61'); k.s(oval(-34, 8, 20, 28), C.skinDark);
        if ((o.open ?? 0) > 0.12) k.s(oval(66, 66, 24, 12 + 22 * (o.open ?? 0)), '#5a0f22');
      }, { shadow: 6, rim: 'rgba(255,235,200,0.8)', rimW: 5 });
      k.c.fillStyle = C.cream; k.c.beginPath(); k.c.ellipse(58, -24, 22, 27, 0, 0, 7); k.c.fill(); k.c.fillStyle = C.ink; k.c.beginPath(); k.c.arc(66, -22, 11, 0, 7); k.c.fill();
      if (o.happy) k.line([{ x: 36, y: -26 }, { x: 58, y: -40 }, { x: 82, y: -26 }], C.skinDark, 14);
      k.sheet(() => k.blob([{ x: 108, y: 26 }, { x: 60, y: 24 }, { x: 6, y: 50 }, { x: -8, y: 36 }, { x: 14, y: 66 }, { x: 70, y: 58 }, { x: 110, y: 44 }], '#3a2118'), { shadow: 3 });
      k.at(0, -run * 14 - Math.abs(Math.sin(p)) * run * 16, -run * 0.1, 1, 1, () => k.sheet(() => { k.s(rr(-84, -158, 164, 100, 40), '#f0cf86'); k.s(oval(0, -60, 148, 22), '#e3b866'); k.p.inside(() => k.s(rr(-90, -94, 180, 26, 0), C.teal)); }, { shadow: 5 }));
    });
    limb(o.hold ?? swing(p));
  });
}

/** The owner of the other suitcase: a bailaora with her bata de cola. Origin on the floor. */
export function bailaora(k: Kit, o: { t: number; x: number; y: number; s?: number }): void {
  const s = o.s ?? 1, sway = Math.sin(o.t * 4.2);
  k.seed(5900);
  k.at(o.x, o.y, sway * 0.025, s, s, () => {
    const armUp = (d: number, far: boolean): void => k.sheet(() => {
      const w = Math.sin(o.t * 4.2 + d) * 18;
      k.tube([{ x: d * 80, y: -640 }, { x: d * 190, y: -760 + w }, { x: d * 120, y: -930 + w }], 32, 20, far ? C.skinDark : C.skin);
      k.s(oval(d * 112, -944 + w, 24, 28), far ? C.skinDark : C.skin);
      k.s(oval(d * 92, -966 + w, 20, 15), C.ink); k.s(oval(d * 98, -946 + w, 20, 13), '#4a2a1a');
      k.blob([{ x: d * 60, y: -660 }, { x: d * 130, y: -712 }, { x: d * 166, y: -650 }, { x: d * 104, y: -590 }], C.red);
    }, { shadow: 6 });
    armUp(-1, true);
    k.sheet(() => {
      for (let r = 3; r >= 0; r--) {
        const top = -330 + r * 72, w0 = 120 + r * 52, w1 = w0 + 46, pts: V[] = [{ x: -w0, y: top }, { x: w0, y: top }];
        for (let i = 40; i >= 0; i--) pts.push({ x: lerp(-w1 - (r === 3 ? 120 : 0), w1, i / 40) + sway * r * 6, y: top + 94 + Math.abs(Math.sin(i * 0.5 + o.t * 4 + r)) * 22 });
        k.s(pts, r % 2 ? '#ee4a4a' : C.red);
        for (let i = 0; i < 8 + r; i++) k.s(oval(lerp(-w0, w0, i / (7 + r)) + sway * r * 6, top + 34 + (i % 2) * 26, 11), C.cream);
      }
      k.blob([{ x: -104, y: -660 }, { x: 0, y: -630 }, { x: 104, y: -660 }, { x: 84, y: -480 }, { x: 136, y: -300 }, { x: -136, y: -300 }, { x: -84, y: -480 }], C.red);
      for (let i = 0; i < 12; i++) k.s(oval(-72 + (i % 4) * 48, -580 + Math.floor(i / 4) * 92 + (i % 2) * 34, 11), C.cream);
    }, { rim: 'rgba(255,210,150,0.85)', rimW: 6, shade: 18 });
    k.sheet(() => {
      k.tube([{ x: 0, y: -650 }, { x: 0, y: -730 }], 30, 28, C.skinDark);
      k.s(oval(-2, -862, 60, 54), C.ink);
      k.blob([{ x: -82, y: -800 }, { x: -60, y: -866 }, { x: 60, y: -866 }, { x: 82, y: -800 }, { x: 52, y: -712 }, { x: 0, y: -690 }, { x: -52, y: -712 }], C.skin);
      k.p.inside(() => { k.blob([{ x: -100, y: -880 }, { x: 100, y: -880 }, { x: 92, y: -800 }, { x: 40, y: -846 }, { x: -30, y: -850 }, { x: -92, y: -790 }], C.ink); });
      k.s(oval(-84, -770, 11, 18), C.mustard); k.s(oval(84, -770, 11, 18), C.mustard);
    }, { shadow: 7, rim: 'rgba(255,235,200,0.8)', rimW: 5 });
    for (const d of [-1, 1]) { k.line([{ x: d * 18, y: -786 }, { x: d * 36, y: -776 }, { x: d * 56, y: -790 }], C.ink, 7); k.line([{ x: d * 16, y: -814 }, { x: d * 38, y: -824 }, { x: d * 58, y: -814 }], C.ink, 6); }
    k.s(oval(0, -733, 22, 11), C.deep);
    k.sheet(() => { for (let i = 0; i < 8; i++) k.s(oval(50 + Math.cos(i * 0.8) * 20, -880 + Math.sin(i * 0.8) * 20, 18, 15), i % 2 ? C.mustard : '#ffd25a', 2); k.s(oval(50, -880, 11), C.coral); }, { shadow: 5 });
    armUp(1, false);
  });
}

/** A wheel of manchego (or a wedge) tumbling through the air. */
export function cheese(k: Kit, x: number, y: number, rot: number, s: number, i: number): void {
  k.seed(6900 + i * 20);
  k.at(x, y, rot, s, s, () => k.sheet(() => {
    if (i % 3 === 1) { k.s([{ x: -52, y: 28 }, { x: 54, y: 34 }, { x: 46, y: -32 }], C.cheese); k.p.inside(() => { k.s([{ x: 40, y: 40 }, { x: 60, y: 40 }, { x: 56, y: -40 }, { x: 36, y: -32 }], C.rind); k.s(oval(12, 12, 9), '#eba93a'); k.s(oval(-14, 18, 6), '#eba93a'); }); }
    else { k.s(oval(0, 0, 60), C.rind); k.s(oval(0, 0, 49), C.cheese); k.s([{ x: 0, y: 0 }, { x: 66, y: -30 }, { x: 70, y: 22 }], '#b96d1c'); for (const [a, b, r] of [[-22, -16, 9], [-10, 22, 7], [16, 30, 5], [-30, 10, 5], [8, -28, 7]]) k.s(oval(a, b, r, r, 10), '#eba93a'); }
  }, { shadow: 6, rim: '#fff0b0', rimW: 4 }));
}
