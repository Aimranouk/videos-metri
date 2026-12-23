import { type Paper, type V, clamp, lerp, lerpV, noise1 } from '../../src';
import { C, type Face, cheeks, ellipse, eye, heart, keyline, mouth, path } from './ink';

/** Pose shared by everyone: where it stands, squash and lean, and line weight for close-ups. */
export interface Pose {
  at: V;
  /** + flattens, − stretches. */
  squash: number;
  /** Lean around the base (rad). */
  lean: number;
  /** Line weight factor (zoom^-0.55). */
  lens: number;
}

const SHADE = 'rgba(40, 20, 50, 0.32)';

function begin(paper: Paper, p: Pose): CanvasRenderingContext2D {
  const ctx = paper.context;
  ctx.save();
  ctx.translate(p.at.x, p.at.y);
  ctx.rotate(p.lean);
  ctx.scale(1 + p.squash * 0.5, 1 - p.squash);
  return ctx;
}

/** A soft cast shadow on the sand, flat and blurred. */
export function sandShadow(ctx: CanvasRenderingContext2D, c: V, rx: number, ry: number, alpha = 0.28): void {
  ctx.save();
  const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, rx);
  g.addColorStop(0, `rgba(110, 60, 40, ${alpha})`);
  g.addColorStop(1, 'rgba(110, 60, 40, 0)');
  ctx.fillStyle = g;
  ctx.translate(c.x, c.y); ctx.scale(1, ry / rx); ctx.translate(-c.x, -c.y);
  ctx.fillRect(c.x - rx, c.y - rx, rx * 2, rx * 2);
  ctx.restore();
}

// ─── Concha: the striped beach umbrella ─────────────────────────────────────────────────────────

export function drawConcha(paper: Paper, p: Pose, f: Face, t: number, blush: number): void {
  sandShadow(paper.context, { x: p.at.x + 20, y: p.at.y + 4 }, 70, 16);
  const ctx = begin(paper, p), k = p.lens;
  const top: V = { x: -18, y: -400 };
  const sway = noise1(t * 0.7, 5) * 0.04;
  // canopy: a dome with scalloped hem, ribs fanning from the finial
  const R = 250, H = 190, ribs = 8;
  const dome: V[] = [];
  for (let i = 0; i <= 40; i++) {
    const a = Math.PI + (i / 40) * Math.PI;
    dome.push({ x: top.x + Math.cos(a) * R, y: top.y + 30 + Math.sin(a) * H });
  }
  const hem: V[] = [];
  for (let r = ribs; r >= 0; r--) {
    const x0 = top.x + R - (2 * R * r) / ribs;
    hem.push({ x: x0, y: top.y + 30 });
    if (r > 0) hem.push({ x: x0 - R / ribs, y: top.y + 58 });
  }
  const canopy = [...dome, ...hem.reverse()].map(q => rotAbout(q, top, sway));
  const pole: V[] = [{ x: -7, y: 0 }, { x: 7, y: 0 }, { x: top.x + 7, y: top.y + 30 }, { x: top.x - 7, y: top.y + 30 }];
  const red = lerpColor(C.verm, C.verm, 0), cream = lerpColor(C.cream, '#e2342a', blush);
  paper.sheet({ shadow: 10, rim: { color: 'rgba(255, 236, 200, 0.75)', width: 4 * k }, shade: { color: SHADE, width: 12 * k }, anchor: p.at }, () => {
    paper.piece(pole, C.washi, { seed: 301, tear: 0.6 });
    paper.piece(canopy, cream, { seed: 302, tear: 1.2 });
    paper.blob(ellipse(top.x, top.y - H + 22, 14, 18, 10).map(q => rotAbout(q, top, sway)), C.gold, { seed: 303, tear: 0.4 });
    paper.inside(() => {
      const g = paper.context;
      // stripes: alternate gores in vermilion
      for (let r = 0; r < ribs; r += 2) {
        const x0 = top.x - R + (2 * R * r) / ribs, x1 = top.x - R + (2 * R * (r + 1)) / ribs;
        const gore = [{ x: top.x, y: top.y - H - 40 }, { x: x0 - 20 * Math.sign(x0 - top.x || 1), y: top.y + 80 }, { x: x1, y: top.y + 80 }].map(q => rotAbout(q, top, sway));
        path(g, gore); g.fillStyle = red; g.fill();
      }
      // pole stripes
      g.fillStyle = C.verm;
      for (let i = 0; i < 6; i++) {
        const y0 = -40 - i * 62;
        path(g, [{ x: -12, y: y0 }, { x: 12, y: y0 - 12 }, { x: 12, y: y0 - 34 }, { x: -12, y: y0 - 22 }]); g.fill();
      }
      // bokashi: dome darker at the hem
      const grd = g.createLinearGradient(0, top.y - H, 0, top.y + 60);
      grd.addColorStop(0, 'rgba(255,240,210,0.25)'); grd.addColorStop(1, 'rgba(90,20,40,0.28)');
      g.fillStyle = grd; path(g, canopy); g.fill();
      keyline(g, canopy, 7 * k);
      for (let r = 1; r < ribs; r++) {
        const x0 = top.x - R + (2 * R * r) / ribs;
        keyline(g, [{ x: top.x, y: top.y - H + 30 }, { x: x0, y: top.y + 32 }].map(q => rotAbout(q, top, sway)), 2.5 * k, false, 'rgba(29,27,51,0.6)');
      }
      keyline(g, pole, 4 * k);
      // face on the front gores
      const fc = rotAbout({ x: top.x, y: top.y - 30 }, top, sway);
      eye(g, { x: fc.x - 62, y: fc.y - 18 }, 30, f, -1);
      eye(g, { x: fc.x + 62, y: fc.y - 18 }, 30, f, 1);
      cheeks(g, { x: fc.x - 110, y: fc.y + 26 }, { x: fc.x + 110, y: fc.y + 26 }, 34, Math.max(0.35, blush));
      mouth(g, { x: fc.x, y: fc.y + 34 }, 52, f);
    });
  });
  ctx.restore();
}

// ─── Tito: the blue sand bucket with a spade ────────────────────────────────────────────────────

export function drawTito(paper: Paper, p: Pose, f: Face, t: number): void {
  sandShadow(paper.context, { x: p.at.x + 14, y: p.at.y + 4 }, 100, 18);
  const ctx = begin(paper, p), k = p.lens;
  const body: V[] = [{ x: -70, y: 0 }, { x: 70, y: 0 }, { x: 92, y: -178 }, { x: -92, y: -178 }];
  const rim: V[] = [{ x: -100, y: -170 }, { x: 100, y: -170 }, { x: 100, y: -196 }, { x: -100, y: -196 }];
  const swing = Math.sin(t * 2.3) * 0.12 + noise1(t, 9) * 0.1;
  const handle: V[] = [];
  for (let i = 0; i <= 16; i++) {
    const a = Math.PI + (i / 16) * Math.PI;
    handle.push(rotAbout({ x: Math.cos(a) * 92, y: -190 + Math.sin(a) * 110 }, { x: 0, y: -190 }, swing));
  }
  // spade behind, stuck in the sand inside the bucket
  paper.sheet({ shadow: 4, rim: { color: 'rgba(255,230,200,0.6)', width: 3 * k }, anchor: p.at }, () => {
    paper.piece([{ x: 30, y: -190 }, { x: 44, y: -190 }, { x: 70, y: -330 }, { x: 58, y: -334 }], C.gold, { seed: 401, tear: 0.5 });
    paper.blob([{ x: 58, y: -320 }, { x: 96, y: -352 }, { x: 108, y: -410 }, { x: 70, y: -398 }, { x: 46, y: -350 }], C.verm, { seed: 402, tear: 0.8 });
    paper.inside(() => keyline(paper.context, [{ x: 58, y: -320 }, { x: 96, y: -352 }, { x: 108, y: -410 }, { x: 70, y: -398 }, { x: 46, y: -350 }], 5 * k));
  });
  paper.sheet({ shadow: 10, rim: { color: 'rgba(220, 235, 255, 0.7)', width: 4 * k }, shade: { color: SHADE, width: 14 * k }, anchor: p.at }, () => {
    paper.piece(body, C.sea, { seed: 403, tear: 0.8 });
    paper.piece(rim, C.seaLight, { seed: 404, tear: 0.6 });
    paper.blob([{ x: -92, y: -196 }, { x: -40, y: -214 }, { x: 30, y: -210 }, { x: 92, y: -196 }, { x: 0, y: -190 }], C.sand, { seed: 405, tear: 1.2 });
    paper.inside(() => {
      const g = paper.context;
      const grd = g.createLinearGradient(0, -190, 0, 0);
      grd.addColorStop(0, 'rgba(255,255,255,0.1)'); grd.addColorStop(1, 'rgba(10,20,60,0.3)');
      g.fillStyle = grd; path(g, body); g.fill();
      // starfish sticker
      g.fillStyle = C.gold;
      const sf: V[] = [];
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 9 : 22; sf.push({ x: 52 + Math.cos(a) * r, y: -40 + Math.sin(a) * r }); }
      path(g, sf); g.fill(); keyline(g, sf, 3 * k);
      keyline(g, body, 6 * k); keyline(g, rim, 5 * k);
      eye(g, { x: -36, y: -118 }, 27, f, -1);
      eye(g, { x: 36, y: -118 }, 27, f, 1);
      cheeks(g, { x: -66, y: -78 }, { x: 66, y: -78 }, 22, 0.4);
      mouth(g, { x: 0, y: -66 }, 40, f);
    });
  });
  paper.line(handle, C.ink, 5 * k);
  ctx.restore();
}

// ─── Pepa: the flip-flop stuck heel-down in the sand ────────────────────────────────────────────

export function drawPepa(paper: Paper, p: Pose, f: Face, t: number): void {
  sandShadow(paper.context, { x: p.at.x + 16, y: p.at.y + 4 }, 80, 16);
  const ctx = begin(paper, p), k = p.lens;
  const sole: V[] = [
    { x: -46, y: 0 }, { x: 46, y: 0 }, { x: 60, y: -90 }, { x: 52, y: -170 }, { x: 72, y: -250 }, { x: 58, y: -320 },
    { x: 0, y: -350 }, { x: -60, y: -320 }, { x: -74, y: -250 }, { x: -56, y: -170 }, { x: -62, y: -90 },
  ];
  const strapL: V[] = [{ x: 0, y: -250 }, { x: -64, y: -150 }, { x: -60, y: -138 }, { x: 4, y: -232 }];
  const strapR: V[] = [{ x: 0, y: -250 }, { x: 64, y: -150 }, { x: 60, y: -138 }, { x: -4, y: -232 }];
  const bob = Math.sin(t * 3.1) * 0.05;
  paper.sheet({ shadow: 10, rim: { color: 'rgba(230, 255, 245, 0.7)', width: 4 * k }, shade: { color: SHADE, width: 13 * k }, anchor: p.at }, () => {
    paper.blob(sole, C.teal, { seed: 501, tear: 1 });
    paper.inside(() => {
      const g = paper.context;
      // pink footbed inset
      g.fillStyle = C.pink;
      path(g, sole.map(q => ({ x: q.x * 0.82, y: q.y * 0.94 - 6 }))); g.fill();
      const grd = g.createLinearGradient(0, -350, 0, 0);
      grd.addColorStop(0, 'rgba(255,255,255,0.12)'); grd.addColorStop(1, 'rgba(60,10,40,0.25)');
      g.fillStyle = grd; path(g, sole); g.fill();
      // heel print, worn
      g.fillStyle = 'rgba(160, 60, 90, 0.25)';
      g.beginPath(); g.ellipse(0, -60, 30, 38, 0, 0, Math.PI * 2); g.fill();
      keyline(g, sole, 6 * k);
      eye(g, { x: -27, y: -268 }, 22, f, -1, C.tealDeep);
      eye(g, { x: 27, y: -268 }, 22, f, 1, C.tealDeep);
      cheeks(g, { x: -44, y: -228 }, { x: 44, y: -228 }, 18, 0.45);
    });
  });
  // the thong strap over the face like a headband; the mouth sits under it
  paper.sheet({ shadow: 5, rim: { color: 'rgba(255, 240, 200, 0.8)', width: 3 * k }, anchor: p.at }, () => {
    paper.piece(strapL, C.gold, { seed: 502, tear: 0.5 });
    paper.piece(strapR, C.gold, { seed: 503, tear: 0.5 });
    // hibiscus on the knot
    const fl: V[] = [];
    for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2 + bob; const r = 26 + Math.cos(a * 5) * 9; fl.push({ x: 30 + Math.cos(a) * r, y: -330 + Math.sin(a) * r }); }
    paper.blob(fl, C.verm, { seed: 504, tear: 0.6 });
    paper.inside(() => {
      const g = paper.context;
      keyline(g, strapL, 4 * k); keyline(g, strapR, 4 * k); keyline(g, fl, 4 * k);
      g.fillStyle = C.gold; g.beginPath(); g.arc(30, -330, 8, 0, Math.PI * 2); g.fill();
    });
  });
  const g = paper.context;
  mouth(g, { x: 0, y: -200 }, 34, f);
  ctx.restore();
}

// ─── Ramón: the crab ─────────────────────────────────────────────────────────────────────────────

export interface CrabState {
  /** 0 hidden under the sand/towel … 1 fully up. */
  rise: number;
  /** Facing: 1 right (toward Concha), −1 left. */
  face: number;
  /** 0 … 1 claws raised (greeting). */
  wave: number;
  /** Wink of the near eye, 0 … 1. */
  wink: number;
}

export function drawCrab(paper: Paper, p: Pose, f: Face, t: number, s: CrabState): void {
  if (s.rise <= 0.01) return;
  const ctx = begin(paper, p), k = p.lens;
  const lift = lerp(120, 0, s.rise);
  ctx.translate(0, lift);
  const body = ellipse(0, -80, 92, 58, 30);
  const clack = Math.max(0, Math.sin(t * 9)) * s.wave;
  // legs: three a side, scuttling
  paper.sheet({ shadow: 6, rim: { color: 'rgba(255,220,180,0.6)', width: 3 * k }, anchor: p.at }, () => {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const ph = t * 8 + i * 2 + (side > 0 ? 1 : 0), up = Math.max(0, Math.sin(ph)) * 8;
        const hip = { x: side * (52 + i * 16), y: -64 + i * 8 }, knee = { x: side * (98 + i * 18), y: -86 + i * 8 - up }, foot = { x: side * (112 + i * 20), y: -6 - up * 0.5 };
        paper.tube([hip, knee, foot], 13, 6, C.vermDeep, { seed: 600 + i + (side > 0 ? 10 : 0), tear: 0.4 });
      }
    }
  });
  // arms and claws
  const claw = (side: number): V[] => {
    const raise = s.wave * 0.9 + Math.sin(t * 2 + side) * 0.05;
    const base = { x: side * 70, y: -100 }, tip = { x: side * lerp(150, 120, raise), y: lerp(-110, -230, raise) };
    const pincer: V[] = [];
    const open = 0.25 + clack * 0.4;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const notch = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)) + Math.PI / 2) < open ? 0.35 : 1;
      pincer.push({ x: tip.x + Math.cos(a) * 44 * notch * (side > 0 ? 1 : 1), y: tip.y + Math.sin(a) * 34 * notch - 10 });
    }
    return [base, tip, ...pincer];
  };
  paper.sheet({ shadow: 10, rim: { color: 'rgba(255, 226, 190, 0.8)', width: 4 * k }, shade: { color: SHADE, width: 12 * k }, anchor: p.at }, () => {
    for (const side of [-1, 1]) {
      const c = claw(side);
      paper.tube([c[0], lerpV(c[0], c[1], 0.5), c[1]], 22, 16, C.verm, { seed: 620 + side, tear: 0.5 });
      paper.blob(c.slice(2), C.verm, { seed: 630 + side, tear: 0.6 });
    }
    // eye stalks
    for (const side of [-1, 1]) {
      paper.tube([{ x: side * 26, y: -120 }, { x: side * 32, y: -170 }, { x: side * 34, y: -200 }], 12, 10, C.verm, { seed: 640 + side, tear: 0.3 });
    }
    paper.blob(body, C.verm, { seed: 650, tear: 0.9 });
    paper.inside(() => {
      const g = paper.context;
      const grd = g.createLinearGradient(0, -140, 0, -20);
      grd.addColorStop(0, 'rgba(255,220,170,0.3)'); grd.addColorStop(1, 'rgba(90,10,20,0.35)');
      g.fillStyle = grd; path(g, body); g.fill();
      // shell spots
      g.fillStyle = 'rgba(255, 210, 150, 0.6)';
      for (const [x, y, r] of [[-40, -110, 9], [-12, -122, 6], [30, -112, 8], [52, -96, 5]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
      keyline(g, body, 6 * k);
      for (const side of [-1, 1]) keyline(g, claw(side).slice(2), 5 * k);
      // moustache
      g.strokeStyle = C.ink; g.lineWidth = 7 * k; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-4, -76); g.quadraticCurveTo(-30, -62, -50, -82); g.moveTo(4, -76); g.quadraticCurveTo(30, -62, 50, -82); g.stroke();
      cheeks(g, { x: -58, y: -60 }, { x: 58, y: -60 }, 22, f.blush);
      mouth(g, { x: 0, y: -56 }, 34, f);
    });
  });
  // eyeballs on the stalk tips (their own sheet so they read round)
  paper.sheet({ shadow: 4, anchor: p.at }, () => {
    for (const side of [-1, 1]) paper.blob(ellipse(side * 34 + s.face * 4, -214, 25, 27, 16), '#fffaf0', { seed: 660 + side, tear: 0.3 });
    paper.inside(() => {
      const g = paper.context;
      for (const side of [-1, 1] as const) {
        const wink = side === 1 ? s.wink : 0;
        eye(g, { x: side * 34 + s.face * 4, y: -214 }, 21, { ...f, blink: Math.max(f.blink, wink), look: { x: f.look.x + s.face * 0.4, y: f.look.y } }, side);
      }
    });
  });
  ctx.restore();
}

// ─── The flamingo towel ──────────────────────────────────────────────────────────────────────────

export type Map2 = (u: number, v: number) => V;

/** Flat towel lying on the sand: a trapezoid in perspective (v = 0 far edge, 1 near edge). */
export function flatTowel(c: V, wFar: number, wNear: number, depth: number, skew = 0): Map2 {
  return (u, v) => {
    const w = lerp(wFar, wNear, v);
    return { x: c.x + (u - 0.5) * w + skew * (v - 0.5), y: c.y + (v - 0.5) * depth + Math.sin(u * Math.PI) * 3 };
  };
}

/** The towel draped over something underneath: a ghost dome with a wavy hem. */
export function ghostTowel(c: V, w: number, h: number, t: number): Map2 {
  return (u, v) => {
    const spread = Math.sin(Math.min(1, v * 0.9 + 0.12) * Math.PI / 2);
    const x = c.x + (u - 0.5) * w * spread * (1 + v * 0.25);
    const crown = Math.cos((u - 0.5) * Math.PI) * (1 - v) * 40;
    const hem = v > 0.8 ? Math.sin(u * Math.PI * 6 + t * 7) * 10 * ((v - 0.8) / 0.2) : 0;
    return { x, y: c.y - h + v * h - crown + hem };
  };
}

export function blend(a: Map2, b: Map2, k: number, lift = 0): Map2 {
  return (u, v) => { const p = lerpV(a(u, v), b(u, v), k); return { x: p.x, y: p.y - lift }; };
}

function outline(m: Map2, n = 12): V[] {
  const pts: V[] = [];
  for (let i = 0; i < n; i++) pts.push(m(i / n, 0));
  for (let i = 0; i < n; i++) pts.push(m(1, i / n));
  for (let i = n; i > 0; i--) pts.push(m(i / n, 1));
  for (let i = n; i > 0; i--) pts.push(m(0, i / n));
  return pts;
}

function band(m: Map2, v0: number, v1: number, n = 12): V[] {
  const pts: V[] = [];
  for (let i = 0; i <= n; i++) pts.push(m(i / n, v0));
  for (let i = n; i >= 0; i--) pts.push(m(i / n, v1));
  return pts;
}

/** A flamingo motif mapped onto the towel at (u, v), size s (in uv). */
function flamingo(m: Map2, u: number, v: number, s: number, flip: number): { body: V[]; neck: V[]; leg: V[] } {
  const q = (du: number, dv: number) => m(u + du * s * flip, v + dv * s);
  return {
    body: [q(-0.5, 0), q(-0.1, -0.35), q(0.45, -0.2), q(0.4, 0.15), q(-0.2, 0.25)],
    neck: [q(0.35, -0.15), q(0.6, -0.6), q(0.35, -1.0), q(0.5, -1.25), q(0.75, -1.15)],
    leg: [q(0, 0.2), q(0, 1.1)],
  };
}

export function drawTowel(paper: Paper, m: Map2, k: number, ghostEyes: number, t: number): void {
  const shape = outline(m);
  paper.sheet({ shadow: 6, rim: { color: 'rgba(255, 250, 235, 0.8)', width: 3 * k }, shade: { color: SHADE, width: 10 * k } }, () => {
    paper.piece(shape, C.washi, { seed: 701, tear: 1.2 });
    paper.inside(() => {
      const g = paper.context;
      for (const [a, b] of [[0.06, 0.13], [0.87, 0.94]]) { path(g, band(m, a, b)); g.fillStyle = C.teal; g.fill(); }
      for (const [u, v, fl] of [[0.22, 0.45, 1], [0.5, 0.62, -1], [0.78, 0.44, 1], [0.36, 0.8, -1], [0.66, 0.28, -1]]) {
        const f = flamingo(m, u, v, 0.11, fl);
        path(g, f.body); g.fillStyle = C.pink; g.fill();
        g.strokeStyle = C.pink; g.lineWidth = 6 * k; g.lineCap = 'round';
        path(g, f.neck, false); g.stroke();
        g.strokeStyle = C.vermDeep; g.lineWidth = 3 * k; path(g, f.leg, false); g.stroke();
      }
      // folds: soft bokashi from one side
      const a = m(0, 0.5), b = m(1, 0.5);
      const grd = g.createLinearGradient(a.x, a.y, b.x, b.y);
      grd.addColorStop(0, 'rgba(255,255,255,0.15)'); grd.addColorStop(1, 'rgba(80,40,60,0.2)');
      g.fillStyle = grd; path(g, shape); g.fill();
      keyline(g, shape, 5 * k);
      if (ghostEyes > 0.02) {
        const e1 = m(0.38, 0.28), e2 = m(0.62, 0.28);
        g.globalAlpha = ghostEyes;
        for (const e of [e1, e2]) {
          g.fillStyle = C.ink; g.beginPath(); g.ellipse(e.x, e.y, 15, 21 + Math.sin(t * 5) * 2, 0, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#fff'; g.beginPath(); g.arc(e.x - 4, e.y - 7, 5, 0, Math.PI * 2); g.fill();
        }
        g.globalAlpha = 1;
      }
    });
  });
}

export function drawHearts(ctx: CanvasRenderingContext2D, origin: V, t: number, from: number, to: number): void {
  for (let i = 0; i < 7; i++) {
    const born = from + i * 0.55;
    const age = t - born;
    if (age < 0 || born > to) continue;
    const life = clamp(age / 2.4);
    if (life >= 1) continue;
    const x = origin.x + Math.sin(i * 2.4 + age * 2) * 60 + (i % 2 ? 40 : -40);
    const y = origin.y - age * 120;
    const s = 22 * Math.min(1, age * 4) * (1 - life * 0.3);
    ctx.save();
    ctx.globalAlpha = 1 - life;
    path(ctx, heart({ x, y }, s));
    ctx.fillStyle = C.verm; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = C.ink; ctx.stroke();
    ctx.restore();
  }
}

function rotAbout(p: V, c: V, a: number): V {
  const s = Math.sin(a), co = Math.cos(a), dx = p.x - c.x, dy = p.y - c.y;
  return { x: c.x + dx * co - dy * s, y: c.y + dx * s + dy * co };
}

function lerpColor(a: string, b: string, k: number): string {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (sh: number) => Math.round(lerp((pa >> sh) & 255, (pb >> sh) & 255, clamp(k)));
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
}
