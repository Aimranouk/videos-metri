import { type Paper, type V, clamp, overshoot, screenSpace } from '../../src';
import { COL, P, rotPoly } from './draw';

/** Screen-space graphics: measuring-tape progress bar, will-envelope title, fabric speaker tags, karaoke subtitles, stickers. */

export interface Line { who: string; text: string; mode?: string; at: number; dur: number }

const NAMES: Record<string, [string, string, string]> = { // label, role, swatch color
  borla: ['BORLA', 'el cojín', COL.mustard],
  lampara: ['DOÑA LÁMPARA', 'la notaria', COL.shade],
  puf: ['DON PUF', 'el puf', '#a06c48'],
  mando: ['EL MANDO', '¿el hijo?', '#5b6070'],
  sofa: ['DON TAPIZÓN', 'el sofá', COL.panaLight],
  duena: ['LA DUEÑA', 'la de la casa', COL.robe],
};

/** Words of a line with the time each one starts (by length, as the voice reads). */
function words(l: Line): { w: string; at: number }[] {
  const ws = l.text.split(/\s+/).filter(Boolean), weight = ws.map(w => w.replace(/[^\p{L}\p{N}]/gu, '').length + 1.5);
  const total = weight.reduce((a, b) => a + b, 0);
  let acc = 0;
  return ws.map((w, i) => { const at = l.at + (acc / total) * l.dur * 0.94; acc += weight[i]; return { w, at }; });
}

export function drawSubtitles(ctx: CanvasRenderingContext2D, paper: Paper, lines: Line[], t: number): void {
  const i = lines.findIndex((l, k) => t >= l.at - 0.05 && t < (lines[k + 1]?.at ?? l.at + l.dur + 1.2) - 0.02 && t < l.at + l.dur + 0.6);
  if (i < 0) return;
  const l = lines[i], ws = words(l), shout = l.mode === 'shout';
  const age = t - l.at, pop = overshoot(clamp(age / 0.22)), size = shout ? 82 : 72;
  ctx.save();
  screenSpace(ctx);
  ctx.font = `900 ${size}px "DM Sans"`;
  // wrap into lines of max width
  const maxW = 960, rows: { w: string; at: number; x: number; width: number }[][] = [[]];
  let x = 0;
  const space = ctx.measureText(' ').width;
  for (const w of ws) {
    const width = ctx.measureText(w.w).width;
    if (x > 0 && x + width > maxW) { rows.push([]); x = 0; }
    rows[rows.length - 1].push({ ...w, x, width }); x += width + space;
  }
  const lh = size * 1.12, y0 = 1655 - ((rows.length - 1) * lh) / 2;
  const active = ws.reduce((k, w, j) => (t >= w.at ? j : k), 0);
  let n = 0;
  // speaker tag: a fabric label with stitching
  const name = NAMES[l.who];
  if (name) {
    const ty = y0 - size * 0.9 - 58, label = name[0], role = name[1];
    ctx.font = '900 34px "DM Sans"';
    const lw = ctx.measureText(label).width; ctx.font = 'italic 600 26px "DM Sans"';
    const rw = ctx.measureText(role).width, W = lw + rw + 70, x0 = 540 - W / 2;
    const tilt = -0.025;
    paper.sheet({ shadow: 8, alpha: clamp(age / 0.15) }, () => {
      paper.piece(rotPoly([P(x0, ty), P(x0 + W, ty), P(x0 + W, ty + 56), P(x0, ty + 56)], P(540, ty + 28), tilt), name[2], { seed: 1200 + i, tear: 1.2 });
    });
    ctx.save();
    ctx.translate(540, ty + 28); ctx.rotate(tilt); ctx.translate(-540, -(ty + 28));
    ctx.setLineDash([9, 7]); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(28,15,20,0.55)';
    ctx.strokeRect(x0 + 7, ty + 7, W - 14, 42); ctx.setLineDash([]);
    ctx.fillStyle = COL.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = '900 34px "DM Sans"'; ctx.fillText(label, x0 + 24, ty + 30);
    ctx.font = 'italic 600 26px "DM Sans"'; ctx.fillStyle = 'rgba(28,15,20,0.8)'; ctx.fillText(role, x0 + 46 + lw, ty + 31);
    ctx.restore();
  }
  ctx.font = `900 ${size}px "DM Sans"`;
  ctx.textBaseline = 'alphabetic';
  rows.forEach((row, r) => {
    const rw = row.length ? row[row.length - 1].x + row[row.length - 1].width : 0, left = 540 - rw / 2, y = y0 + r * lh;
    for (const w of row) {
      const on = n === active, cx = left + w.x + w.width / 2, s = (0.86 + 0.14 * pop) * (on ? 1.06 : 1);
      ctx.save();
      ctx.translate(cx, y - size * 0.32); ctx.scale(s, s); ctx.translate(-cx, -(y - size * 0.32));
      if (on) {
        ctx.fillStyle = shout ? COL.nail : COL.mustard;
        ctx.beginPath(); ctx.roundRect(left + w.x - 12, y - size * 0.86, w.width + 24, size * 1.06, 16); ctx.fill();
      }
      ctx.lineJoin = 'round'; ctx.lineWidth = 13; ctx.strokeStyle = COL.ink; if (!on || shout) ctx.strokeText(w.w, left + w.x, y);
      ctx.fillStyle = on ? (shout ? '#fff6e8' : COL.ink) : '#fff6e8';
      if (on) { ctx.lineWidth = 0; }
      ctx.fillText(w.w, left + w.x, y);
      ctx.restore();
      n++;
    }
  });
  ctx.restore();
}

/** Progress bar: a tailor's tape measure pulled across the top, its case riding the tip. */
export function drawProgress(ctx: CanvasRenderingContext2D, u: number): void {
  ctx.save();
  screenSpace(ctx);
  ctx.fillStyle = 'rgba(20,10,14,0.55)'; ctx.fillRect(0, 0, 1080, 30);
  const x = 1080 * clamp(u);
  ctx.fillStyle = '#f2d24b'; ctx.fillRect(0, 2, x, 26);
  ctx.fillStyle = COL.ink; ctx.font = '700 13px "DM Sans"'; ctx.textAlign = 'center';
  for (let k = 0; k * 10 < x; k++) {
    const px = k * 10, big = k % 10 === 0;
    ctx.fillRect(px, 2, 2, big ? 14 : k % 5 === 0 ? 10 : 6);
    if (big && k > 0 && px < x - 14) ctx.fillText(String(k / 10), px, 27);
  }
  ctx.fillStyle = '#c0182e';
  ctx.beginPath(); ctx.roundRect(Math.min(x, 1080) - 6, -6, 46, 44, 10); ctx.fill();
  ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(Math.min(x, 1080) + 17, 16, 8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/** Title: a will envelope with a wax seal, pinned at the top. */
export function drawTitle(ctx: CanvasRenderingContext2D, paper: Paper, t: number): void {
  const drop = overshoot(clamp(t / 0.45)), y = -160 + drop * 205, a = -0.022;
  const c = P(540, y + 75);
  ctx.save();
  screenSpace(ctx);
  const env: V[] = [];
  for (let i = 0; i <= 24; i++) env.push(P(70 + i * 39.2, y + (i % 2 ? 6 : 0)));
  env.push(P(1010, y + 150));
  for (let i = 24; i >= 0; i--) env.push(P(70 + i * 39.2, y + 150 + (i % 2 ? -6 : 0)));
  paper.sheet({ shadow: 14 }, () => {
    paper.piece(rotPoly(env, c, a), COL.cream, { seed: 1300, tear: 1 });
    paper.inside(() => {
      paper.piece(rotPoly([P(70, y), P(1010, y), P(540, y + 70)], c, a), 'rgba(160,120,80,0.16)', { seed: 1301, tear: 0.6 });
    });
  });
  paper.sheet({ shadow: 8 }, () => {
    const s = P(130, y + 118);
    const blob: V[] = [];
    for (let i = 0; i < 14; i++) { const ang = (i / 14) * Math.PI * 2, r = 44 + (i % 2 ? 6 : -2); blob.push(P(s.x + Math.cos(ang) * r, s.y + Math.sin(ang) * r)); }
    paper.blob(blob, '#a8142a', { seed: 1302, tear: 2 });
    paper.inside(() => paper.piece(rotPoly(blob.map(p => P(s.x + (p.x - s.x) * 0.66, s.y + (p.y - s.y) * 0.66)), s, 0.3), '#c62238', { seed: 1303, tear: 1 }));
  });
  ctx.translate(c.x, c.y); ctx.rotate(a); ctx.translate(-c.x, -c.y);
  ctx.fillStyle = '#f7d6b0'; ctx.font = 'italic 900 40px "DM Sans"'; ctx.textAlign = 'center'; ctx.fillText('T', 130, y + 133);
  ctx.textAlign = 'left';
  ctx.fillStyle = COL.ink; ctx.font = '900 50px "DM Sans"';
  ctx.fillText('¡El sofá se muere…', 196, y + 66);
  ctx.font = '900 50px "DM Sans"'; ctx.fillText('y tiene un', 196, y + 126);
  const w = ctx.measureText('y tiene un ').width;
  ctx.fillStyle = '#a8142a'; ctx.fillText('HIJO SECRETO!', 196 + w, y + 126);
  ctx.restore();
}

/** A cut-paper sticker that slaps onto the screen. */
export function sticker(ctx: CanvasRenderingContext2D, paper: Paper, text: string, at: V, t: number, from: number, o: { angle?: number; color?: string; ink?: string; size?: number; dur?: number }): void {
  const age = t - from, dur = o.dur ?? 1.6;
  if (age < 0 || age > dur) return;
  const s = overshoot(clamp(age / 0.2), 2.6) * (1 - clamp((age - dur + 0.2) / 0.2)), size = o.size ?? 80, a = o.angle ?? -0.1;
  if (s <= 0.01) return;
  ctx.save();
  screenSpace(ctx);
  ctx.translate(at.x, at.y); ctx.scale(s, s); ctx.translate(-at.x, -at.y);
  ctx.font = `900 ${size}px "DM Sans"`;
  const w = ctx.measureText(text).width + size * 0.7, h = size * 1.25;
  paper.sheet({ shadow: 12 }, () => paper.piece(rotPoly([P(at.x - w / 2, at.y - h / 2), P(at.x + w / 2, at.y - h / 2 + 6), P(at.x + w / 2 - 4, at.y + h / 2), P(at.x - w / 2 + 6, at.y + h / 2 - 4)], at, a), o.color ?? '#fff6e8', { seed: 1400 + Math.round(from * 10), tear: 2 }));
  ctx.translate(at.x, at.y); ctx.rotate(a);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = o.ink ?? COL.nail;
  ctx.fillText(text, 0, size * 0.04);
  ctx.restore();
}
