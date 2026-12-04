import { type Camera, type Paper, type V, hash, noise1 } from '../../src';
import { C, RIM, SHADE, contour, ellipse } from './look';

export const FLOOR = 1380;
export const BENCH = { x0: 300, x1: 780, top: 900 };
export const JAR = { x: 470, w: 230, h: 290 };

/** A hedge, a picket fence and a low sun, far behind the court. */
export function drawFar(paper: Paper, cam: Camera, t: number): void {
  cam.layer(paper, 0.08, () => {
    const s = { x: cam.toLayer(820, 0.08), y: 520 };
    paper.layer(0.9, () => {
      const g = paper.context, gr = g.createRadialGradient(s.x, s.y, 20, s.x, s.y, 330);
      gr.addColorStop(0, 'rgba(255, 236, 180, 0.9)'); gr.addColorStop(0.35, 'rgba(255, 220, 160, 0.35)'); gr.addColorStop(1, 'rgba(255, 220, 160, 0)');
      g.fillStyle = gr; g.fillRect(s.x - 340, s.y - 340, 680, 680);
    }, 'screen');
    paper.piece(ellipse(s, 92, 92, 28), '#fde7b0', { seed: 1, tear: 2, shadow: 0, edge: false });
  });
  cam.layer(paper, 0.25, v => {
    paper.edgeColor = 'rgba(255,246,232,0.12)';
    for (let x = Math.floor(v.from / 70) * 70; x < v.to; x += 70) {
      const h = hash(x * 0.13);
      paper.piece(ellipse({ x, y: 1040 - h * 40 }, 70 + h * 20, 60 + h * 30, 14), h > 0.5 ? '#6f8a6a' : '#7c9774', { seed: 10 + Math.round(x), tear: 3, shadow: 0, texture: 0.2 });
    }
    paper.piece([{ x: v.from, y: 1040 }, { x: v.to, y: 1040 }, { x: v.to, y: 1500 }, { x: v.from, y: 1500 }], '#6e8668', { seed: 9, tear: 2, shadow: 0 });
  });
  cam.layer(paper, 0.38, v => {
    paper.edgeColor = 'rgba(255,246,232,0.18)';
    for (let x = Math.floor(v.from / 64) * 64; x < v.to; x += 64) {
      const lean = noise1(x * 0.01, 3) * 0.04, top = 960 + hash(x) * 14;
      paper.piece([{ x: x - 20, y: 1260 }, { x: x - 20 + lean * 200, y: top + 20 }, { x: x + lean * 200, y: top }, { x: x + 20 + lean * 200, y: top + 20 }, { x: x + 20, y: 1260 }], '#e4d8bf', { seed: 30 + Math.round(x), tear: 1.4, shadow: 4, texture: 0.3 });
    }
    paper.piece([{ x: v.from, y: 1030 }, { x: v.to, y: 1030 }, { x: v.to, y: 1052 }, { x: v.from, y: 1052 }], '#d9ccb0', { seed: 28, tear: 1.2, shadow: 4 });
    paper.piece([{ x: v.from, y: 1170 }, { x: v.to, y: 1170 }, { x: v.to, y: 1192 }, { x: v.from, y: 1192 }], '#d9ccb0', { seed: 29, tear: 1.2, shadow: 4 });
  });
  void t;
}

/** Sunflowers leaning in to watch, chard and the purple cabbage ("la col"). */
export function drawMid(paper: Paper, cam: Camera, t: number, lens: number): void {
  cam.layer(paper, 0.55, () => {
    paper.edgeColor = 'rgba(255,246,232,0.22)';
    const flowers: [number, number, number][] = [[-60, 380, 0.18], [1130, 330, -0.2], [1010, 470, -0.12]];
    for (const [wx, y, lean] of flowers) {
      const x = cam.toLayer(wx, 0.55), sway = noise1(t * 0.4 + wx, 4) * 0.03;
      const top = { x: x + Math.sin(lean + sway) * 160, y };
      paper.sheet({ shadow: 6, rim: { color: RIM, width: 2 }, anchor: top }, () => {
        paper.tube([{ x, y: 1300 }, { x: x + (top.x - x) * 0.5, y: (1300 + y) / 2 }, top], 22, 14, '#5d8a4a', { seed: 100 + wx, tear: 1 });
        for (let i = 0; i < 3; i++) {
          const ly = 1150 - i * 220, side = i % 2 ? 1 : -1, base = { x: x + (top.x - x) * ((1300 - ly) / (1300 - y)), y: ly };
          paper.ribbon([base, { x: base.x + side * 70, y: base.y - 40 }, { x: base.x + side * 140, y: base.y - 10 }], u => 40 * Math.sin(Math.PI * u), '#6c9c52', { seed: 110 + i + wx, tear: 1.2 });
        }
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2 + lean;
          paper.ribbon([top, { x: top.x + Math.cos(a) * 110, y: top.y + Math.sin(a) * 100 }], u => 26 * Math.sin(Math.PI * (0.1 + u * 0.9)), '#f2c23a', { seed: 120 + i + wx, tear: 1 });
        }
        paper.blob(ellipse(top, 62, 58, 18), '#6a4026', { seed: 140 + wx, tear: 1.2 });
        paper.inside(() => {
          const g = paper.context; g.fillStyle = 'rgba(30,18,10,0.45)';
          for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 8 * Math.sqrt(i); g.beginPath(); g.arc(top.x + Math.cos(a) * r, top.y + Math.sin(a) * r, 3.5, 0, Math.PI * 2); g.fill(); }
        });
      });
    }
    // chard on the left
    const cx = cam.toLayer(60, 0.55);
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.28 + noise1(t * 0.5 + i, 6) * 0.02, L = 360 + (i % 2) * 60;
      const tip = { x: cx + Math.cos(a) * L, y: 1250 + Math.sin(a) * L };
      paper.sheet({ shadow: 5, rim: { color: RIM, width: 2 }, anchor: tip }, () => {
        paper.ribbon([{ x: cx, y: 1250 }, { x: (cx + tip.x) / 2, y: (1250 + tip.y) / 2 }, tip], u => 70 * Math.sin(Math.PI * Math.min(1, u * 1.1)), '#3f7d4a', { seed: 160 + i, tear: 2 });
        paper.inside(() => paper.line([{ x: cx, y: 1250 }, { x: (cx + tip.x) / 2, y: (1250 + tip.y) / 2 }, tip], ['#e0443a', '#f2c23a', '#e86fa0'][i % 3], 10));
      });
    }
  });
  cam.layer(paper, 0.7, () => {
    const c = { x: cam.toLayer(1010, 0.7), y: 1150 };
    paper.sheet({ shadow: 9, rim: { color: RIM, width: 3 }, shade: { color: SHADE, width: 12 }, anchor: c }, () => {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2, o = { x: c.x + Math.cos(a) * 60, y: c.y + Math.sin(a) * 45 };
        paper.blob(ellipse(o, 110, 95, 18, a), i % 2 ? C.cabbage : '#8f62a8', { seed: 180 + i, tear: 2.2 });
      }
      paper.blob(ellipse(c, 95, 85, 18), '#a57cbe', { seed: 188, tear: 1.6 });
      paper.inside(() => {
        const g = paper.context; g.strokeStyle = 'rgba(240,220,250,0.55)'; g.lineWidth = 3;
        for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; g.beginPath(); g.moveTo(c.x, c.y); g.quadraticCurveTo(c.x + Math.cos(a + 0.3) * 80, c.y + Math.sin(a + 0.3) * 60, c.x + Math.cos(a) * 170, c.y + Math.sin(a) * 140); g.stroke(); }
      });
    });
    contour(paper, ellipse(c, 168, 140, 22), 189, lens, { alpha: 0.4 });
  });
}

/** The public gallery: five peas in an open pod, hanging from a cane. */
export function drawPeas(paper: Paper, cam: Camera, t: number, bounce: number[], gasp: number, lens: number): void {
  cam.layer(paper, 0.85, () => {
    const base = { x: cam.toLayer(150, 0.85), y: 720 };
    paper.line([{ x: base.x + 40, y: 0 }, { x: base.x + 30, y: base.y - 40 }], '#c8b07a', 12);
    paper.sheet({ shadow: 8, rim: { color: RIM, width: 3 }, anchor: base }, () => {
      paper.ribbon([{ x: base.x - 170, y: base.y + 10 }, { x: base.x, y: base.y + 34 }, { x: base.x + 170, y: base.y - 6 }], u => 64 * Math.sin(Math.PI * u), '#5e9c46', { seed: 200, tear: 1.5 });
    });
    for (let i = 0; i < 5; i++) {
      const p = { x: base.x - 120 + i * 60, y: base.y + 4 - (i === 2 ? 6 : 0) - bounce[i] };
      paper.sheet({ shadow: 5, rim: { color: RIM, width: 2.4 }, anchor: p }, () => {
        paper.blob(ellipse(p, 30, 29, 14), C.pea, { seed: 210 + i, tear: 0.8 });
      });
      const g = paper.context, look = { x: Math.sin(t * 0.7 + i) * 0.3 + 0.4, y: 0.2 };
      for (const side of [-1, 1]) {
        g.fillStyle = '#fff'; g.beginPath(); g.arc(p.x + side * 9, p.y - 6, 7.5 + gasp * 2, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#1b1a20'; g.beginPath(); g.arc(p.x + side * 9 + look.x * 3, p.y - 6 + look.y * 3, 3.6 - gasp, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = '#3a1520';
      g.beginPath(); g.ellipse(p.x, p.y + 12, 4 + gasp * 5, 2 + gasp * 8, 0, 0, Math.PI * 2); g.fill();
    }
    paper.sheet({ shadow: 4, anchor: base }, () => {
      paper.ribbon([{ x: base.x - 170, y: base.y + 24 }, { x: base.x, y: base.y + 52 }, { x: base.x + 170, y: base.y + 14 }], u => 40 * Math.sin(Math.PI * u), '#4d8a3a', { seed: 220, tear: 1.5 });
    });
  });
  void lens;
}

/** The judge's bench: an old fruit crate, stencilled. */
export function drawBench(paper: Paper, lens: number, shake: number): void {
  const { x0, x1, top } = BENCH, dy = shake;
  const plank = (y0: number, y1: number, seed: number, tone: string) => paper.piece(
    [{ x: x0, y: y0 + dy }, { x: x1, y: y0 + dy }, { x: x1, y: y1 + dy }, { x: x0, y: y1 + dy }], tone, { seed, tear: 1.6, shadow: 0 });
  paper.sheet({ shadow: 12, rim: { color: RIM, width: 3 * lens }, shade: { color: SHADE, width: 14 * lens }, anchor: { x: x0, y: top } }, () => {
    plank(top, top + 120, 600, C.crate);
    plank(top + 140, top + 270, 601, '#d49a55');
    plank(top + 290, top + 420, 602, C.crate);
    plank(top + 440, FLOOR, 603, '#cf9550');
    for (const x of [x0, x1 - 46]) paper.piece([{ x, y: top - 14 + dy }, { x: x + 46, y: top - 14 + dy }, { x: x + 46, y: FLOOR }, { x, y: FLOOR }], C.crateDark, { seed: 610 + x, tear: 1.4, shadow: 0 });
    paper.inside(() => {
      const g = paper.context;
      g.strokeStyle = 'rgba(110,70,30,0.35)'; g.lineWidth = 2 * lens;
      for (let i = 0; i < 26; i++) {
        const y = top + 12 + i * 18 + (hash(i) - 0.5) * 6;
        g.beginPath(); g.moveTo(x0 + 50, y + dy);
        for (let x = x0 + 50; x < x1 - 50; x += 30) g.lineTo(x, y + dy + noise1(x * 0.02 + i, 7) * 4);
        g.stroke();
      }
      g.save();
      g.font = '900 78px "DM Sans", sans-serif';
      g.textAlign = 'center';
      g.fillStyle = 'rgba(38, 56, 110, 0.82)';
      g.fillText('TRIBUNAL', (x0 + x1) / 2, top + 236 + dy);
      g.font = '700 36px "Anonymous Pro", monospace';
      g.fillText('DEL HUERTO · FRÁGIL', (x0 + x1) / 2, top + 380 + dy);
      g.restore();
      // nails
      g.fillStyle = '#5a4a3a';
      for (const y of [top + 60, top + 205, top + 355, top + 500]) for (const x of [x0 + 23, x1 - 23]) { g.beginPath(); g.arc(x, y + dy, 4, 0, Math.PI * 2); g.fill(); }
    });
  });
  contour(paper, [{ x: x0, y: top - 14 + dy }, { x: x1, y: top - 14 + dy }, { x: x1, y: FLOOR }, { x: x0, y: FLOOR }], 620, lens, { alpha: 0.6 });
}

/** Soil of the bed: the courtroom floor, with pebbles and roots. */
export function drawFloor(paper: Paper, v: { from: number; to: number; bottom: number }): void {
  const top = (x: number) => FLOOR + noise1(x * 0.01, 8) * 5;
  const pts: V[] = [];
  for (let x = v.from - 20; x <= v.to + 20; x += 40) pts.push({ x, y: top(x) });
  paper.sheet({ shadow: 0, anchor: { x: 0, y: FLOOR } }, () => {
    paper.piece([...pts, { x: v.to + 20, y: v.bottom + 400 }, { x: v.from - 20, y: v.bottom + 400 }], C.soil, { seed: 700, tear: 2 });
    paper.inside(() => {
      const g = paper.context;
      for (let x = Math.floor(v.from / 60) * 60; x < v.to; x += 60) {
        for (let k = 0; k < 4; k++) {
          const h = hash(x * 0.37 + k * 17), y = FLOOR + 30 + h * 560, r = 5 + hash(h * 9) * 12;
          g.fillStyle = h > 0.6 ? '#8a6a52' : C.soilDark;
          g.beginPath(); g.ellipse(x + hash(h * 3) * 60, y, r * 1.3, r, h * 3, 0, Math.PI * 2); g.fill();
        }
      }
      g.strokeStyle = 'rgba(230, 200, 160, 0.35)'; g.lineWidth = 3;
      for (let x = Math.floor(v.from / 260) * 260; x < v.to; x += 260) {
        g.beginPath(); g.moveTo(x, FLOOR + 40);
        for (let k = 1; k < 6; k++) g.lineTo(x + noise1(k + x, 9) * 50, FLOOR + 40 + k * 60);
        g.stroke();
      }
      g.fillStyle = 'rgba(255,230,190,0.22)';
      g.fillRect(v.from - 20, FLOOR - 4, v.to - v.from + 40, 12);
    });
  });
}

/** The evidence: the prize lettuce under a glass jar, bitten (two square teeth). */
export function drawJar(paper: Paper, lens: number, t: number, glow: number): void {
  const { x, w, h } = JAR, y0 = FLOOR - h;
  const lc = { x, y: FLOOR - 105 };
  paper.sheet({ shadow: 8, rim: { color: RIM, width: 3 * lens }, shade: { color: SHADE, width: 12 * lens }, anchor: lc }, () => {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, o = { x: lc.x + Math.cos(a) * 38, y: lc.y + Math.sin(a) * 30 };
      paper.blob(ellipse(o, 72, 64, 16, a), i % 2 ? C.lettuce : '#a4dc7c', { seed: 800 + i, tear: 4.5 });
    }
    paper.blob(ellipse(lc, 60, 54, 16), C.lettuceLight, { seed: 810, tear: 3.5 });
    paper.inside(() => {
      const g = paper.context; g.strokeStyle = 'rgba(70,140,50,0.6)'; g.lineWidth = 2.4 * lens;
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; g.beginPath(); g.moveTo(lc.x, lc.y); g.quadraticCurveTo(lc.x + Math.cos(a + 0.4) * 50, lc.y + Math.sin(a + 0.4) * 40, lc.x + Math.cos(a) * 110, lc.y + Math.sin(a) * 90); g.stroke(); }
      // the bite: two square teeth, cut out of the top right
      g.globalCompositeOperation = 'destination-out';
      const bx = lc.x + 52, by = lc.y - 78;
      g.fillRect(bx - 26, by - 30, 24, 46); g.fillRect(bx + 1, by - 30, 24, 46);
      g.beginPath(); g.ellipse(bx, by - 26, 34, 14, 0, 0, Math.PI * 2); g.fill();
      g.globalCompositeOperation = 'source-atop';
    });
  });
  // prize rosette
  const ro = { x: lc.x - 70, y: lc.y + 30 };
  paper.sheet({ shadow: 5, rim: { color: RIM, width: 2 * lens }, anchor: ro }, () => {
    paper.piece([{ x: ro.x - 12, y: ro.y }, { x: ro.x - 26, y: ro.y + 56 }, { x: ro.x - 10, y: ro.y + 48 }, { x: ro.x, y: ro.y + 60 }], '#2f5bb5', { seed: 820, tear: 1 });
    paper.piece([{ x: ro.x + 12, y: ro.y }, { x: ro.x + 26, y: ro.y + 56 }, { x: ro.x + 10, y: ro.y + 48 }, { x: ro.x, y: ro.y + 60 }], '#2f5bb5', { seed: 821, tear: 1 });
    paper.blob(ellipse(ro, 28, 28, 18), C.gold, { seed: 822, tear: 3 });
    paper.inside(() => {
      const g = paper.context; g.fillStyle = '#2f5bb5'; g.font = '900 22px "DM Sans", sans-serif'; g.textAlign = 'center'; g.fillText('1º', ro.x, ro.y + 8);
    });
  });
  // glass
  paper.layer(1, () => {
    const g = paper.context;
    g.save();
    const path = new Path2D();
    path.moveTo(x - w / 2, FLOOR); path.lineTo(x - w / 2, y0 + 60); path.quadraticCurveTo(x - w / 2, y0 + 20, x - w / 2 + 40, y0 + 20);
    path.lineTo(x + w / 2 - 40, y0 + 20); path.quadraticCurveTo(x + w / 2, y0 + 20, x + w / 2, y0 + 60); path.lineTo(x + w / 2, FLOOR); path.closePath();
    g.fillStyle = 'rgba(200, 230, 235, 0.16)'; g.fill(path);
    g.strokeStyle = 'rgba(240, 252, 255, 0.75)'; g.lineWidth = 5 * lens; g.stroke(path);
    g.fillStyle = `rgba(255,255,255,${0.35 + glow * 0.4})`;
    g.fillRect(x - w / 2 + 22, y0 + 60, 14, h - 100);
    g.fillRect(x + w / 2 - 44, y0 + 80, 7, h - 160);
    // lid band
    g.fillStyle = '#c9c2b4'; g.fillRect(x - w / 2 + 26, y0, w - 52, 26);
    g.strokeStyle = 'rgba(60,60,70,0.5)'; g.lineWidth = 2; g.strokeRect(x - w / 2 + 26, y0, w - 52, 26);
    g.restore();
  });
  // evidence tag on a string
  const sw = Math.sin(t * 1.3) * 0.05, tag = { x: x + w / 2 - 10, y: y0 + 70 };
  paper.line([{ x: x + w / 2 - 40, y: y0 + 13 }, tag], '#efe3c6', 3 * lens);
  paper.sheet({ shadow: 6, rim: { color: RIM, width: 2 * lens }, anchor: tag }, () => {
    const c = Math.cos(sw), s = Math.sin(sw), R = (p: V) => ({ x: tag.x + p.x * c - p.y * s, y: tag.y + p.x * s + p.y * c });
    paper.piece([R({ x: -6, y: 0 }), R({ x: 120, y: 0 }), R({ x: 132, y: 22 }), R({ x: 120, y: 44 }), R({ x: -6, y: 44 })], '#f6ecd2', { seed: 830, tear: 1 });
    paper.inside(() => {
      const g = paper.context; g.save(); g.translate(tag.x, tag.y); g.rotate(sw);
      g.fillStyle = C.charcoal; g.font = '700 22px "Anonymous Pro", monospace'; g.fillText('PRUEBA 1', 6, 30); g.restore();
    });
  });
}
