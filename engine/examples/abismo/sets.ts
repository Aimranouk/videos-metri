import { type Camera, type Paper, type V, circlePoly, hash, noise1 } from '../../src';
import { glow } from './kit';

export const W = 1080, H = 1920;
/** Field origin (the trench) and its sea floor. */
export const XF = 4000, G = 1300;
export const floorY = (x: number): number => G + Math.sin(x * 0.0045) * 14 + noise1(x * 0.01, 7) * 8;

/** Where a world y lands on a layer at depth d (layers scroll and lift with depth). */
const ly = (y: number, d: number): number => H / 2 + (y - H / 2) * d;

function ridge(paper: Paper, from: number, to: number, base: number, amp: number, seed: number, fill: string, freq = 0.004): void {
  const pts: V[] = [];
  const x0 = Math.floor(from / 40) * 40;
  for (let x = x0; x <= to + 40; x += 40) pts.push({ x, y: base - Math.abs(noise1(x * freq, seed)) * amp - noise1(x * freq * 3, seed + 1) * amp * 0.25 });
  pts.push({ x: to + 40, y: base + 3000 }, { x: x0, y: base + 3000 });
  paper.piece(pts, fill, { seed, tear: 1.5, shadow: 0, edge: false, texture: 0.12 });
}

// ───────────────────────────── the trench ─────────────────────────────

export function drawTrenchBack(paper: Paper, cam: Camera, t: number): void {
  const ctx = paper.context;
  paper.edgeColor = 'rgba(140,220,255,0.06)';
  // far specks of bioluminescence
  cam.layer(paper, 0.08, v => {
    for (let i = 0; i < 60; i++) {
      const x = v.from + hash(i * 3.1) * (v.to - v.from), y = v.top + hash(i * 7.7) * (v.bottom - v.top);
      const a = 0.25 + 0.25 * Math.sin(t * (0.6 + hash(i) * 1.5) + i);
      ctx.fillStyle = i % 3 ? `rgba(90,240,255,${a})` : `rgba(160,120,255,${a})`;
      ctx.beginPath(); ctx.arc(x, y, 1.5 + hash(i * 2.3) * 2.5, 0, Math.PI * 2); ctx.fill();
    }
  });
  // far spires
  cam.layer(paper, 0.2, v => {
    ridge(paper, v.from, v.to, ly(G - 40, 0.2), 520, 71, '#0a2036', 0.0025);
  });
  cam.layer(paper, 0.32, v => {
    ridge(paper, v.from, v.to, ly(G + 10, 0.32), 330, 72, '#0b2840', 0.004);
  });
  // vents and tube worms
  cam.layer(paper, 0.5, v => {
    const base = ly(G + 40, 0.5);
    ridge(paper, v.from, v.to, base, 120, 73, '#0d3048', 0.006);
    const vents = [cam.toLayer(XF - 260, 0.5), cam.toLayer(XF + 420, 0.5), cam.toLayer(XF + 1100, 0.5)];
    vents.forEach((vx, i) => {
      const h = 260 + i * 70, top = base - 60 - h;
      // plume
      for (let k = 0; k < 9; k++) {
        const u = ((t * 0.25 + k / 9) % 1), y = top - u * 520, x = vx + noise1(u * 3 + i * 5 + t * 0.2, 80 + i) * 60 * u;
        ctx.fillStyle = `rgba(20,40,55,${0.55 * (1 - u)})`;
        ctx.beginPath(); ctx.arc(x, y, 30 + u * 90, 0, Math.PI * 2); ctx.fill();
      }
      paper.piece([{ x: vx - 70, y: base - 40 }, { x: vx - 40, y: top + 40 }, { x: vx - 22, y: top }, { x: vx + 26, y: top + 6 }, { x: vx + 44, y: top + 60 }, { x: vx + 80, y: base - 40 }], '#122c3e', { seed: 90 + i, tear: 3, shadow: 0, texture: 0.2 });
      glow(ctx, { x: vx, y: top + 10 }, 90, '255,140,60', 0.18);
      // tube worms
      for (let k = 0; k < 7; k++) {
        const wx = vx + 110 + k * 18 - i * 30, hh = 50 + hash(k + i * 9) * 70, sw = Math.sin(t * 1.5 + k) * 6;
        paper.line([{ x: wx, y: base - 30 }, { x: wx + sw * 0.5, y: base - 30 - hh * 0.6 }, { x: wx + sw, y: base - 30 - hh }], '#c9d6dc', 7);
        ctx.fillStyle = '#e83a55';
        ctx.beginPath(); ctx.ellipse(wx + sw, base - 36 - hh, 9, 13, 0, 0, Math.PI * 2); ctx.fill();
      }
    });
  });
  // a cool haze above the floor
  cam.layer(paper, 0.7, v => {
    const g = ctx.createLinearGradient(0, ly(G - 500, 0.7), 0, ly(G + 60, 0.7));
    g.addColorStop(0, 'rgba(30,120,150,0)');
    g.addColorStop(1, 'rgba(30,120,150,0.22)');
    ctx.fillStyle = g;
    ctx.fillRect(v.from, ly(G - 500, 0.7), v.to - v.from, 900);
  });
}

/** Sea floor, Ocho's boulder, the cave mound and Lumi's mailbox (action plane, before the cast). */
export function drawTrenchFloor(paper: Paper, v: { from: number; to: number }, t: number): void {
  const ctx = paper.context;
  // boulder behind Ocho
  paper.blob([{ x: XF + 120, y: G + 10 }, { x: XF + 130, y: G - 190 }, { x: XF + 230, y: G - 260 }, { x: XF + 350, y: G - 220 }, { x: XF + 400, y: G - 60 }, { x: XF + 390, y: G + 10 }], '#1d3a52', { seed: 31, tear: 3, shadow: 10, rim: { color: '#58c8e0', width: 3 }, shade: { color: 'rgba(0,0,0,0.35)', width: 16 } });
  // cave mound
  const mound: V[] = [{ x: XF + 600, y: G + 20 }, { x: XF + 640, y: G - 260 }, { x: XF + 760, y: G - 520 }, { x: XF + 960, y: G - 600 }, { x: XF + 1160, y: G - 470 }, { x: XF + 1260, y: G - 200 }, { x: XF + 1300, y: G + 20 }];
  paper.blob(mound, '#1a3349', { seed: 32, tear: 4, shadow: 14, rim: { color: '#5fd2ea', width: 4 }, shade: { color: 'rgba(0,0,0,0.4)', width: 26 } });
  paper.blob([{ x: XF + 720, y: G - 420 }, { x: XF + 900, y: G - 560 }, { x: XF + 1080, y: G - 500 }, { x: XF + 960, y: G - 470 }], '#24445e', { seed: 33, tear: 3, shadow: 0 });
  // mouth (dark)
  paper.piece(caveMouth(), '#05030c', { seed: 34, tear: 3, shadow: 0, edge: false });
  glow(ctx, { x: XF + 900, y: G - 200 }, 260, '255,70,160', 0.16 + 0.05 * Math.sin(t * 2.2));
  // floor
  const pts: V[] = [];
  const x0 = Math.floor(v.from / 30) * 30;
  for (let x = x0; x <= v.to + 30; x += 30) pts.push({ x, y: floorY(x) });
  pts.push({ x: v.to + 30, y: G + 1400 }, { x: x0, y: G + 1400 });
  const g = ctx.createLinearGradient(0, G - 20, 0, G + 500);
  g.addColorStop(0, '#2b5a72');
  g.addColorStop(0.2, '#173a50');
  g.addColorStop(1, '#071724');
  paper.piece(pts, g as unknown as string, { seed: 35, tear: 2, shadow: 0, texture: 0.3 });
  // pebbles and little shells
  for (let i = 0; i < 40; i++) {
    const x = x0 + ((i * 97.3) % (v.to - x0 + 200)), y = floorY(x) + 14 + hash(i * 1.7) * 160;
    ctx.fillStyle = i % 4 ? 'rgba(120,180,200,0.25)' : 'rgba(255,220,200,0.3)';
    ctx.beginPath(); ctx.ellipse(x, y, 6 + hash(i) * 10, 3 + hash(i) * 4, 0, 0, Math.PI * 2); ctx.fill();
  }
  // mailbox: a scallop shell on a stick with her name
  const mx = XF + 640, my = floorY(mx);
  paper.sheet({ shadow: 8, rim: { color: '#ffd6e8', width: 3 } }, () => {
    paper.tube([{ x: mx, y: my + 4 }, { x: mx + 2, y: my - 150 }], 9, 7, '#6b4b3a', { seed: 36, tear: 0.4 });
    const shell: V[] = [];
    for (let i = 0; i <= 12; i++) { const a = Math.PI + (i / 12) * Math.PI; shell.push({ x: mx + Math.cos(a) * 62, y: my - 160 + Math.sin(a) * 58 + (i % 2) * 5 }); }
    shell.push({ x: mx + 18, y: my - 140 }, { x: mx - 18, y: my - 140 });
    paper.piece(shell, '#ffb3c9', { seed: 37, tear: 0.6 });
    paper.inside(() => {
      for (let i = 1; i < 6; i++) paper.line([{ x: mx, y: my - 145 }, { x: mx + Math.cos(Math.PI + i / 6 * Math.PI) * 62, y: my - 160 + Math.sin(Math.PI + i / 6 * Math.PI) * 58 }], 'rgba(170,60,100,0.45)', 3);
    });
    paper.piece([{ x: mx - 50, y: my - 130 }, { x: mx + 50, y: my - 130 }, { x: mx + 46, y: my - 92 }, { x: mx - 46, y: my - 92 }], '#f4ead8', { seed: 38, tear: 0.5 });
    paper.text('LUMI', { x: mx, y: my - 101 }, { font: '900 30px Bitter, serif', color: '#c2185b', align: 'center' });
  });
}

export function caveMouth(): V[] {
  const out: V[] = [];
  for (let i = 0; i <= 18; i++) { const a = Math.PI + (i / 18) * Math.PI; out.push({ x: XF + 905 + Math.cos(a) * 175, y: G - 20 + Math.sin(a) * 330 }); }
  out.push({ x: XF + 1080, y: G + 10 }, { x: XF + 730, y: G + 10 });
  return out;
}

/** Foreground: dark sea pens, out of focus. */
export function drawTrenchFront(paper: Paper, cam: Camera, t: number): void {
  paper.layer(1, () => cam.layer(paper, 1.35, () => {
    for (let i = 0; i < 6; i++) {
      const x = cam.toLayer(XF - 600 + i * 420, 1.35) + hash(i) * 120, base = ly(G + 260, 1.35) + 300;
      const sw = Math.sin(t * 0.8 + i) * 14;
      paper.ribbon([{ x, y: base }, { x: x + sw * 0.5, y: base - 220 }, { x: x + sw, y: base - 420 - hash(i * 3) * 160 }], u => 26 * (1 - u * 0.7), '#04101a', { seed: 50 + i, tear: 2, shadow: 0, edge: false });
    }
  }), undefined, 'blur(7px)');
}

/** Marine snow drifting down, in screen space with a little parallax. */
export function marineSnow(ctx: CanvasRenderingContext2D, camX: number, t: number, n = 90): void {
  ctx.save();
  for (let i = 0; i < n; i++) {
    const d = 0.4 + hash(i * 5.1) * 0.9;
    const x = ((hash(i * 1.3) * 1300 - camX * 0.25 * d + noise1(t * 0.2 + i, 9) * 30) % 1300 + 1300) % 1300 - 110;
    const y = ((hash(i * 2.9) * 2100 + t * (14 + d * 22)) % 2100) - 90;
    ctx.fillStyle = `rgba(210,240,255,${0.18 + d * 0.22})`;
    ctx.beginPath(); ctx.arc(x, y, 1.2 + d * 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ───────────────────────────── the studio ─────────────────────────────

export function drawStudioBack(paper: Paper, cam: Camera, t: number, live: number): void {
  const ctx = paper.context;
  paper.edgeColor = 'rgba(200,240,255,0.1)';
  cam.layer(paper, 0.25, v => {
    // hexagon wall
    ctx.save();
    ctx.lineWidth = 3;
    for (let r = -6; r < 16; r++) {
      for (let c = -4; c < 9; c++) {
        const x = c * 150 + (r % 2 ? 75 : 0), y = ly(200, 0.25) + r * 130;
        if (x < v.from - 100 || x > v.to + 100 || y < v.top - 100 || y > v.bottom + 100) continue;
        const k = 0.5 + 0.5 * Math.sin(t * 1.2 + c * 0.7 + r * 1.1);
        ctx.strokeStyle = `rgba(60,220,255,${0.06 + k * 0.08})`;
        ctx.beginPath();
        for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; const px = x + Math.cos(a) * 70, py = y + Math.sin(a) * 70; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
        ctx.stroke();
      }
    }
    ctx.restore();
  });
  // neon sign + monitor
  cam.layer(paper, 0.55, () => {
    const cx = W / 2, top = ly(330, 0.55);
    // monitor
    const mw = 760, mh = 430, my = top;
    paper.piece([{ x: cx - mw / 2, y: my }, { x: cx + mw / 2, y: my }, { x: cx + mw / 2, y: my + mh }, { x: cx - mw / 2, y: my + mh }], '#101826', { seed: 61, tear: 1, shadow: 18, rim: { color: '#6fe6ff', width: 3 } });
    const sx = cx - mw / 2 + 22, sy = my + 22, sw = mw - 44, sh = mh - 44;
    const g = ctx.createLinearGradient(0, sy, 0, sy + sh);
    g.addColorStop(0, '#071a33'); g.addColorStop(1, '#0d3a52');
    ctx.fillStyle = g; ctx.fillRect(sx, sy, sw, sh);
    // a trench diagram with a pulsing pink dot
    ctx.save();
    ctx.beginPath(); ctx.rect(sx, sy, sw, sh); ctx.clip();
    ctx.fillStyle = '#05101c';
    ctx.beginPath(); ctx.moveTo(sx, sy + sh);
    for (let x = 0; x <= sw; x += 20) ctx.lineTo(sx + x, sy + sh * 0.55 + Math.sin(x * 0.012) * 30 + (Math.abs(x - sw * 0.6) < 120 ? (120 - Math.abs(x - sw * 0.6)) * 1.1 : 0));
    ctx.lineTo(sx + sw, sy + sh); ctx.fill();
    const dot = { x: sx + sw * 0.6, y: sy + sh * 0.55 + 110 };
    glow(ctx, dot, 90 + Math.sin(t * 5) * 20, '255,70,170', 0.9);
    ctx.fillStyle = '#ffb3dc'; ctx.beginPath(); ctx.arc(dot.x, dot.y, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,120,200,0.8)'; ctx.lineWidth = 3;
    const rr = 20 + ((t * 40) % 60);
    ctx.beginPath(); ctx.arc(dot.x, dot.y, rr, 0, Math.PI * 2); ctx.stroke();
    ctx.font = '700 34px "Anonymous Pro", monospace';
    ctx.fillStyle = '#7ff0ff';
    ctx.fillText('LA FOSA  ·  -4.000 m', sx + 26, sy + 52);
    if (live > 0) { ctx.fillStyle = `rgba(255,60,80,${0.6 + 0.4 * Math.sin(t * 6)})`; ctx.fillText('● CONECTANDO…', sx + 26, sy + 96); }
    // scanlines
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let y = sy; y < sy + sh; y += 6) ctx.fillRect(sx, y, sw, 2);
    ctx.restore();
    // hanging jelly lamps
    for (const lx of [cx - 470, cx + 470]) {
      const lyy = top + 40 + Math.sin(t * 1.3 + lx) * 10;
      paper.line([{ x: lx, y: top - 600 }, { x: lx, y: lyy - 40 }], '#3a4a5a', 3);
      glow(ctx, { x: lx, y: lyy }, 170, '120,255,230', 0.35);
      paper.blob(circlePoly({ x: lx, y: lyy }, 44, 18).map((p, i) => ({ x: p.x, y: p.y > lyy ? lyy + 12 + (i % 2) * 6 : p.y })), '#9ffff0', { seed: 62 + lx, tear: 0.6, shadow: 0, rim: { color: '#ffffff', width: 3 } });
    }
  });
}

/** The news desk: a giant scallop with a neon edge and the channel's badge. */
export function drawDesk(paper: Paper, t: number): void {
  const ctx = paper.context, cx = W / 2, top = 1060;
  const shell: V[] = [];
  for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI; shell.push({ x: cx - Math.cos(a) * 470, y: top + 10 - Math.sin(a) * 26 + (i % 2) * 8 }); }
  shell.push({ x: cx + 420, y: top + 380 }, { x: cx - 420, y: top + 380 });
  paper.sheet({ shadow: 20, rim: { color: '#ffe8da', width: 4 }, shade: { color: 'rgba(80,20,20,0.35)', width: 22 } }, () => {
    paper.piece(shell, '#f0a383', { seed: 70, tear: 1.5 });
    paper.inside(() => {
      for (let i = 0; i < 11; i++) {
        const x = cx - 430 + i * 86;
        paper.ribbon([{ x, y: top + 20 }, { x: cx + (x - cx) * 0.9, y: top + 380 }], () => 14, i % 2 ? '#e48b6c' : '#f8b99c', { seed: 71 + i, tear: 0.8 });
      }
      paper.piece([{ x: cx - 480, y: top - 30 }, { x: cx + 480, y: top - 30 }, { x: cx + 480, y: top + 30 }, { x: cx - 480, y: top + 30 }], '#ffd4c0', { seed: 85, tear: 1 });
    });
  });
  // neon strip and badge
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.strokeStyle = `rgba(255,90,180,${0.75 + 0.2 * Math.sin(t * 4)})`;
  ctx.lineWidth = 8;
  ctx.shadowColor = '#ff4fa8'; ctx.shadowBlur = 24;
  ctx.beginPath(); ctx.moveTo(cx - 430, top + 48); ctx.lineTo(cx + 430, top + 48); ctx.stroke();
  ctx.restore();
  // notes on the desk: two kelp leaves
  paper.piece([{ x: cx - 330, y: top - 8 }, { x: cx - 170, y: top - 22 }, { x: cx - 160, y: top + 2 }, { x: cx - 320, y: top + 12 }], '#7fcf8a', { seed: 87, tear: 1, shadow: 6 });
  paper.piece([{ x: cx + 200, y: top - 14 }, { x: cx + 330, y: top - 4 }, { x: cx + 320, y: top + 14 }, { x: cx + 196, y: top + 6 }], '#a7e29a', { seed: 88, tear: 1, shadow: 6 });
}
