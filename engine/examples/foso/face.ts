import { type Paper, type V } from '../../src';

/** Ellipse polygon. */
export function ell(c: V, rx: number, ry: number, n = 28, rot = 0): V[] {
  const out: V[] = [];
  const cr = Math.cos(rot), sr = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    out.push({ x: c.x + x * cr - y * sr, y: c.y + x * sr + y * cr });
  }
  return out;
}

export interface Expr {
  /** Where the eyes look: a unit-ish offset (−1…1). */
  look: V;
  /** 1 open … 0 closed. */
  open: number;
  /** Mouth opening 0…1. */
  mouth: number;
  /** −1 knitted … 1 raised. */
  brow: number;
  /** 0…1 eyes grow and pupils shrink. */
  surprise: number;
  /** 0…1 cheeks blush. */
  blush: number;
  /** 0…1 smile curve when closed. */
  smile: number;
}

export const NEUTRAL: Expr = { look: { x: 0, y: 0 }, open: 1, mouth: 0, brow: 0, surprise: 0, blush: 0, smile: 0.3 };

export interface FaceStyle {
  ink: string;
  white: string;
  skin: string;
  lid: string;
  tongue: string;
  cheek: string;
  /** Distance between eye centers / 2. */
  gap: number;
  eye: number;
  mouthY: number;
  mouthW: number;
  lashes?: boolean;
  glasses?: boolean;
  moustache?: boolean;
}

/**
 * A big-eyed poster face, drawn inside a sheet (call within `paper.inside`). `c` is the point between
 * the eyes, `s` the scale.
 */
export function drawFace(paper: Paper, c: V, s: number, e: Expr, st: FaceStyle, seed: number): void {
  const eye = st.eye * s * (1 + e.surprise * 0.18), gap = st.gap * s;
  // blush
  if (e.blush > 0.01) {
    paper.layer(0.55 * e.blush, () => {
      for (const side of [-1, 1]) paper.blob(ell({ x: c.x + side * (gap + eye * 0.5), y: c.y + eye * 1.35 }, eye * 0.85, eye * 0.42, 14), st.cheek, { seed: seed + 40 + side, tear: 0.6 });
    });
  }
  for (const side of [-1, 1]) {
    const ec = { x: c.x + side * gap, y: c.y };
    const ew = eye, eh = eye * 1.12;
    paper.blob(ell(ec, ew, eh, 26), st.white, { seed: seed + side * 3, tear: 0.5 });
    const ir = eye * (0.62 - e.surprise * 0.16);
    const ic = { x: ec.x + e.look.x * (ew - ir) * 0.85, y: ec.y + e.look.y * (eh - ir) * 0.75 + ir * 0.08 };
    paper.blob(ell(ic, ir, ir * 1.05, 20), st.ink, { seed: seed + side * 5 + 1, tear: 0.3 });
    paper.blob(ell({ x: ic.x - ir * 0.32, y: ic.y - ir * 0.38 }, ir * 0.26, ir * 0.26, 12), st.white, { seed: seed + side * 7 + 2, tear: 0.2 });
    paper.blob(ell({ x: ic.x + ir * 0.35, y: ic.y + ir * 0.3 }, ir * 0.1, ir * 0.1, 8), st.white, { seed: seed + side * 7 + 3, tear: 0.1 });
    // upper lid closes from the top
    const close = 1 - e.open;
    if (close > 0.02) {
      const lidY = ec.y - eh + eh * 2 * close;
      paper.clip(ell(ec, ew + 1, eh + 1, 26), () => {
        paper.piece([{ x: ec.x - ew - 4, y: ec.y - eh - 6 }, { x: ec.x + ew + 4, y: ec.y - eh - 6 }, { x: ec.x + ew + 4, y: lidY }, { x: ec.x - ew - 4, y: lidY }], st.lid, { seed: seed + 60 + side, tear: 0.3 });
      });
    }
    // lid line
    const lw = Math.max(3, 5 * s);
    const arc: V[] = [];
    const ly = ec.y - eh + eh * 2 * Math.max(0, close - 0.02);
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI + (i / 8) * Math.PI;
      arc.push({ x: ec.x + Math.cos(a) * (ew + 2), y: close > 0.05 ? ly + Math.sin(a) * -eh * 0.0 : ec.y + Math.sin(a) * (eh + 2) });
    }
    if (close <= 0.05) paper.line(arc, st.ink, lw);
    else paper.line([{ x: ec.x - ew, y: ly }, { x: ec.x + ew, y: ly }], st.ink, lw);
    if (st.lashes) {
      for (let k = 0; k < 3; k++) {
        const a = Math.PI * (side > 0 ? 1.62 + k * 0.14 : 1.38 - k * 0.14);
        const p = { x: ec.x + Math.cos(a) * ew, y: (close > 0.05 ? ly : ec.y + Math.sin(a) * eh) };
        paper.line([p, { x: p.x + Math.cos(a) * eye * 0.45, y: p.y + Math.sin(a) * eye * 0.45 - eye * 0.1 }], st.ink, lw * 0.8);
      }
    }
    // brow
    const by = ec.y - eh - eye * 0.45 - e.brow * eye * 0.3 - e.surprise * eye * 0.25;
    const tilt = -e.brow * 0.25 * side + (e.brow < 0 ? 0.35 * side : 0);
    paper.tube([{ x: ec.x - ew * 0.8, y: by + tilt * ew * 0.6 }, { x: ec.x, y: by - eye * 0.08 }, { x: ec.x + ew * 0.8, y: by - tilt * ew * 0.6 }], eye * 0.16, eye * 0.16, st.ink, { seed: seed + 80 + side, tear: 0.4 });
    if (st.glasses) {
      const ring: V[] = ell(ec, ew * 1.35, eh * 1.25, 30);
      paper.line([...ring, ring[0]], st.ink, Math.max(4, 6 * s));
    }
  }
  if (st.glasses) paper.line([{ x: c.x - gap + eye * 1.3, y: c.y - eye * 0.2 }, { x: c.x + gap - eye * 1.3, y: c.y - eye * 0.2 }], st.ink, Math.max(4, 6 * s));

  // mouth
  const m = { x: c.x, y: c.y + st.mouthY * s }, mw = st.mouthW * s;
  if (st.moustache) {
    for (const side of [-1, 1]) paper.blob([{ x: m.x, y: m.y - mw * 0.32 }, { x: m.x + side * mw * 0.7, y: m.y - mw * 0.42 }, { x: m.x + side * mw * 1.15, y: m.y - mw * 0.05 }, { x: m.x + side * mw * 0.55, y: m.y - mw * 0.12 }], st.ink, { seed: seed + 90 + side, tear: 0.6 });
  }
  if (e.mouth > 0.06) {
    const h = mw * (0.12 + e.mouth * 0.62), w = mw * (0.55 + e.mouth * 0.15 - e.surprise * 0.15);
    const mouth = ell({ x: m.x, y: m.y + h * 0.3 }, w, h, 22);
    paper.blob(mouth, st.ink, { seed: seed + 100, tear: 0.4 });
    paper.clip(mouth, () => paper.blob(ell({ x: m.x, y: m.y + h * 1.05 }, w * 0.6, h * 0.55, 16), st.tongue, { seed: seed + 101, tear: 0.3 }));
  } else {
    const pts: V[] = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8 - 0.5;
      pts.push({ x: m.x + u * mw * 1.1, y: m.y - (0.25 - u * u) * mw * 0.6 * (e.smile * 2 - 0.4) });
    }
    paper.line(pts, st.ink, Math.max(4, 7 * s));
  }
}
