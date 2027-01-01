import { clamp, overshoot, screenSpace } from '../../src';

export interface Line { who: string; text: string; mode?: string; at: number; dur: number; gap?: number }

export const W = 1080, H = 1920;
const SUB = '"Inter Display"';

/** A strip of folded paper: a parallelogram with a darker triangular flap folded under each end. */
export function foldStrip(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, flap: string, skew = 14): void {
  ctx.save();
  ctx.shadowColor = 'rgba(30,15,10,0.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6;
  ctx.fillStyle = flap;
  ctx.beginPath(); ctx.moveTo(x - 26, y + h * 0.5); ctx.lineTo(x + 8, y + 6); ctx.lineTo(x + 8, y + h + 10); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + w + 26, y + h * 0.5); ctx.lineTo(x + w - 8, y + 6); ctx.lineTo(x + w - 8, y + h + 10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.moveTo(x + skew, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w - skew, y + h); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill();
  ctx.restore();
  // a valley fold down the middle, in diagram notation (dashes)
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,0.13)'; ctx.lineWidth = 2; ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.moveTo(x + w / 2 + 6, y + 4); ctx.lineTo(x + w / 2 - 6, y + h - 4); ctx.stroke();
  ctx.restore();
}

/** Progress along the top: a crease filled with coral, with a tiny crane riding its tip. */
export function progress(ctx: CanvasRenderingContext2D, u: number): void {
  screenSpace(ctx);
  const x0 = 40, x1 = W - 40, y = 34, h = 16, x = x0 + (x1 - x0) * clamp(u);
  ctx.fillStyle = 'rgba(255,248,232,0.35)';
  ctx.fillRect(x0, y, x1 - x0, h);
  ctx.fillStyle = '#ff5a6e';
  ctx.fillRect(x0, y, x - x0, h);
  ctx.fillStyle = '#c93448';
  ctx.beginPath(); ctx.moveTo(x0, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h * 0.55); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.setLineDash([6, 6]); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y + h / 2); ctx.lineTo(x1, y + h / 2); ctx.stroke(); ctx.restore();
  // mini crane silhouette
  ctx.save(); ctx.translate(x, y + 6); ctx.fillStyle = '#fff7e8';
  ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-24, -20); ctx.lineTo(-6, -2); ctx.lineTo(-2, -26); ctx.lineTo(6, -2); ctx.lineTo(22, -22); ctx.lineTo(26, -17); ctx.lineTo(14, 4); ctx.lineTo(0, 12); ctx.closePath(); ctx.fill();
  ctx.restore();
}

/** The title ribbon: kraft paper, folded ends, the hook in two lines. */
export function title(ctx: CanvasRenderingContext2D, t: number): void {
  screenSpace(ctx);
  const drop = overshoot(clamp(t / 0.45));
  ctx.save();
  ctx.translate(0, (1 - drop) * -220);
  ctx.translate(W / 2, 170); ctx.rotate(-0.018); ctx.translate(-W / 2, -170);
  foldStrip(ctx, 70, 88, W - 140, 164, '#f6ead0', '#c9a877', 18);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2a1b17';
  ctx.font = `900 54px ${SUB}`;
  ctx.fillText('¡La grulla 1.000 está hecha', W / 2, 158);
  ctx.font = `900 60px ${SUB}`;
  const a = 'con la carta de su ', b = 'EX!';
  const wa = ctx.measureText(a).width, wb = ctx.measureText(b).width, x0 = W / 2 - (wa + wb) / 2;
  ctx.textAlign = 'left';
  ctx.fillText(a, x0, 228);
  ctx.fillStyle = '#ff3d5a';
  ctx.fillText(b, x0 + wa, 228);
  ctx.restore();
}

const COLORS: Record<string, [string, string, string]> = {
  pico: ['#ff5a6e', '#b82c44', 'PICO'],
  dobla: ['#5b7fe0', '#2f4aa0', 'DOÑA DOBLA'],
  tito: ['#4cc27a', '#237a45', 'TITO'],
  mil: ['#f1e6c8', '#b89f63', 'LA GRULLA 1.000'],
  narrador: ['#ffd23f', '#b38a00', ''],
};

function words(line: Line): { w: string; a: number; b: number }[] {
  const ws = line.text.split(/\s+/).filter(Boolean);
  const weight = ws.map(w => w.replace(/[¡!¿?«»…,.:]/g, '').length + 2.5);
  const total = weight.reduce((s, x) => s + x, 0);
  let acc = 0;
  return ws.map((w, i) => { const a = acc / total; acc += weight[i]; return { w, a, b: acc / total }; });
}

/** Big captions: the active word sits on a strip of the speaker's paper; the rest in white. */
export function subtitles(ctx: CanvasRenderingContext2D, lines: Line[], t: number, y0 = 1545): void {
  screenSpace(ctx);
  let cur: Line | null = null;
  for (const l of lines) if (t >= l.at - 0.05 && t < l.at + l.dur + 0.35) cur = l;
  if (!cur) return;
  const u = clamp((t - cur.at) / cur.dur), pop = overshoot(clamp((t - cur.at + 0.05) / 0.22));
  const shout = cur.mode === 'shout';
  const size = shout ? 92 : 82;
  ctx.font = `900 ${size}px ${SUB}`;
  const ws = words(cur), space = ctx.measureText(' ').width, maxW = W - 110;
  const rows: { w: string; a: number; b: number; x: number; width: number }[][] = [[]];
  let rowW = 0;
  for (const w of ws) {
    const width = ctx.measureText(w.w.toUpperCase()).width;
    if (rowW + width > maxW && rows[rows.length - 1].length) { rows.push([]); rowW = 0; }
    rows[rows.length - 1].push({ ...w, x: rowW, width });
    rowW += width + space;
  }
  const lh = size * 1.12, total = rows.length * lh;
  const [col, dark, name] = COLORS[cur.who] ?? COLORS.narrador;
  ctx.save();
  ctx.translate(W / 2, y0);
  ctx.scale(0.86 + 0.14 * pop, 0.86 + 0.14 * pop);
  ctx.translate(-W / 2, -y0);
  const top = y0 - total / 2;
  if (name) {
    ctx.font = `900 34px ${SUB}`;
    const nw = ctx.measureText(name).width + 48;
    foldStrip(ctx, W / 2 - nw / 2, top - 74, nw, 50, col, dark, 10);
    ctx.fillStyle = cur.who === 'mil' ? '#3a2a12' : '#fffaf0';
    ctx.textAlign = 'center';
    ctx.fillText(name, W / 2, top - 37);
  }
  ctx.font = `900 ${size}px ${SUB}`;
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  rows.forEach((row, r) => {
    const rw = row.reduce((s, w) => s + w.width, 0) + space * (row.length - 1);
    const x0 = W / 2 - rw / 2, yb = top + lh * r + size * 0.86;
    for (const w of row) {
      const active = u >= w.a && u < w.b + 0.001, said = u >= w.b;
      const x = x0 + w.x, txt = w.w.toUpperCase();
      if (active) {
        ctx.save();
        ctx.translate(x + w.width / 2, yb - size * 0.34); ctx.rotate(-0.03); ctx.scale(1.08, 1.08);
        ctx.fillStyle = col;
        ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 5;
        ctx.beginPath(); ctx.moveTo(-w.width / 2 - 12, -size * 0.52); ctx.lineTo(w.width / 2 + 18, -size * 0.56); ctx.lineTo(w.width / 2 + 12, size * 0.5); ctx.lineTo(-w.width / 2 - 18, size * 0.54); ctx.closePath(); ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = dark; ctx.globalAlpha = 0.45;
        ctx.beginPath(); ctx.moveTo(w.width / 2 + 18, -size * 0.56); ctx.lineTo(w.width / 2 + 12, size * 0.5); ctx.lineTo(w.width / 2 - 14, size * 0.5); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = cur.who === 'mil' || cur.who === 'narrador' ? '#24160e' : '#ffffff';
        ctx.strokeStyle = 'rgba(0,0,0,0.0)';
        ctx.fillText(txt, -w.width / 2, size * 0.34);
        ctx.restore();
      } else {
        ctx.strokeStyle = '#1d1016'; ctx.lineWidth = 14;
        ctx.strokeText(txt, x, yb);
        ctx.fillStyle = said ? '#ffffff' : 'rgba(255,255,255,0.88)';
        ctx.fillText(txt, x, yb);
      }
    }
  });
  ctx.restore();
}

/** A red rubber stamp slammed on the screen (diagram callouts and shouts). */
export function stamp(ctx: CanvasRenderingContext2D, text: string, at: { x: number; y: number }, age: number, life: number, o: { color?: string; size?: number; angle?: number } = {}): void {
  if (age < 0 || age > life) return;
  screenSpace(ctx);
  const s = 1 + 1.4 * (1 - clamp(age / 0.14)) ** 2, fade = 1 - clamp((age - life + 0.25) / 0.25);
  const size = o.size ?? 74, color = o.color ?? '#e8283f';
  ctx.save();
  ctx.globalAlpha = fade * clamp(age / 0.05);
  ctx.translate(at.x, at.y); ctx.rotate(o.angle ?? -0.12); ctx.scale(s, s);
  ctx.font = `900 ${size}px ${SUB}`;
  ctx.textAlign = 'center';
  const w = ctx.measureText(text).width + 44, h = size * 1.2;
  ctx.fillStyle = 'rgba(255,250,240,0.92)';
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = color; ctx.lineWidth = 7;
  ctx.strokeRect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12);
  ctx.fillStyle = color;
  ctx.fillText(text, 0, size * 0.36);
  ctx.restore();
}

/** Origami-diagram callout: a numbered step circle and a curved dashed arrow. */
export function diagramStep(ctx: CanvasRenderingContext2D, n: string, label: string, at: { x: number; y: number }, age: number, life: number): void {
  if (age < 0 || age > life) return;
  screenSpace(ctx);
  const a = overshoot(clamp(age / 0.3)), fade = 1 - clamp((age - life + 0.3) / 0.3);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(at.x, at.y); ctx.scale(a, a);
  ctx.fillStyle = '#2a1b17';
  ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff6e2'; ctx.font = `900 42px ${SUB}`; ctx.textAlign = 'center';
  ctx.fillText(n, 0, 15);
  ctx.font = `900 40px ${SUB}`; ctx.textAlign = 'left';
  ctx.lineWidth = 10; ctx.strokeStyle = '#2a1b17'; ctx.lineJoin = 'round';
  ctx.strokeText(label, 84, 14);
  ctx.fillStyle = '#fff6e2'; ctx.fillText(label, 84, 14);
  // dashed arrow curling down
  ctx.strokeStyle = '#fff6e2'; ctx.lineWidth = 6; ctx.setLineDash([16, 10]);
  const k = clamp((age - 0.15) / 0.5);
  ctx.beginPath(); ctx.arc(150, 80, 110, Math.PI * 1.05, Math.PI * (1.05 + 0.6 * k)); ctx.stroke();
  ctx.restore();
}
