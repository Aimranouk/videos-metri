/** Lenguaje de billete: rayado de buril, rosetas de guilloché, sellos de tinta y décimos. */
import { type V, clamp, hash } from '../../src';

export type C = CanvasRenderingContext2D;
export const TINTA = '#14343a', CREMA = '#f6e8c6', GRANA = '#9c1f33', ORO = '#e3ab2f', VERDE = '#1f7a6d';
export const FUENTE = '"Noto Serif CJK JP"';
export const letra = (px: number) => `900 ${px}px ${FUENTE}`;

/** Sombra de una esfera hecha con líneas curvas que engordan en la parte oscura. */
export function rayado(c: C, r: number, o: { color?: string; n?: number; grosor?: number; desde?: number; ry?: number } = {}): void {
  const n = o.n ?? 22, ry = o.ry ?? r, max = (o.grosor ?? 0.62) * (2 * ry / n), desde = o.desde ?? 0.12;
  c.fillStyle = o.color ?? TINTA;
  c.beginPath();
  for (let k = 0; k <= n; k++) {
    const v = -1 + (2 * (k + 0.5)) / (n + 1), up: V[] = [], down: V[] = [];
    for (let i = 0; i <= 26; i++) {
      const u = -1 + (2 * i) / 26, x = u * r, y = v * ry + (1 - u * u) * ry * 0.16;
      const nx = x / r, ny = y / ry, d2 = nx * nx + ny * ny;
      if (d2 > 1) continue;
      const nz = Math.sqrt(1 - d2), luz = -0.52 * nx * -1 * -1 - 0.62 * ny + 0.58 * nz;
      const w = clamp(desde + 0.42 - luz, 0, 1) * max;
      up.push({ x, y: y - w / 2 }); down.push({ x, y: y + w / 2 });
    }
    if (up.length < 2) continue;
    c.moveTo(up[0].x, up[0].y);
    for (const p of up) c.lineTo(p.x, p.y);
    for (const p of down.reverse()) c.lineTo(p.x, p.y);
    c.closePath();
  }
  c.fill();
}

/** Roseta de billete: varias curvas onduladas entrelazadas. */
export function roseta(c: C, x: number, y: number, r: number, o: { color: string; petalos?: number; capas?: number; amp?: number; fase?: number; ancho?: number; dentro?: number }): void {
  const p = o.petalos ?? 12, capas = o.capas ?? 7, amp = o.amp ?? 0.16;
  c.strokeStyle = o.color; c.lineWidth = o.ancho ?? 2;
  for (let k = 0; k < capas; k++) {
    const base = r * ((o.dentro ?? 0.45) + (1 - (o.dentro ?? 0.45)) * (k / Math.max(1, capas - 1)));
    for (const s of [0, Math.PI]) {
      c.beginPath();
      const N = p * 14;
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2, rr = base * (1 + amp * Math.sin(a * p + s + k * 0.5));
        const px = x + Math.cos(a + (o.fase ?? 0)) * rr, py = y + Math.sin(a + (o.fase ?? 0)) * rr;
        i ? c.lineTo(px, py) : c.moveTo(px, py);
      }
      c.stroke();
    }
  }
}

/** Rayos de grabado que giran detrás de un grito. */
export function rayos(c: C, x: number, y: number, a0: number, colores: [string, string], n = 18): void {
  c.fillStyle = colores[0]; c.fillRect(-300, -300, 1680, 2520);
  c.fillStyle = colores[1]; c.beginPath();
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * Math.PI * 2, w = Math.PI / n / 1.0;
    c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 2400, y + Math.sin(a) * 2400); c.lineTo(x + Math.cos(a + w) * 2400, y + Math.sin(a + w) * 2400);
  }
  c.fill();
}

/** Trama horizontal de buril sobre un rectángulo. */
export function trama(c: C, x: number, y: number, w: number, h: number, color: string, paso = 9, grosor = 2, onda = 0): void {
  c.strokeStyle = color; c.lineWidth = grosor; c.beginPath();
  for (let yy = y; yy < y + h; yy += paso) {
    if (!onda) { c.moveTo(x, yy); c.lineTo(x + w, yy); continue; }
    for (let xx = 0; xx <= w; xx += 14) { const py = yy + Math.sin(xx * 0.035 + yy * 0.02) * onda; xx ? c.lineTo(x + xx, py) : c.moveTo(x, py); }
  }
  c.stroke();
}

export function rr(c: C, x: number, y: number, w: number, h: number, r: number): void { c.beginPath(); c.roundRect(x, y, w, h, r); }

/** Papel con dientes de sello por los cuatro lados. */
export function dentado(c: C, w: number, h: number, d = 11): void {
  c.beginPath();
  const lado = (n: number, f: (i: number) => [number, number], a0: number) => { for (let i = 0; i < n; i++) { const [x, y] = f(i + 0.5); c.arc(x, y, d * 0.5, a0, a0 + Math.PI, true); } };
  const nx = Math.round(w / d / 1.7), ny = Math.round(h / d / 1.7);
  c.moveTo(-w / 2, -h / 2);
  lado(nx, i => [-w / 2 + (i / nx) * w, -h / 2], Math.PI);
  c.lineTo(w / 2, -h / 2); lado(ny, i => [w / 2, -h / 2 + (i / ny) * h], -Math.PI / 2);
  c.lineTo(w / 2, h / 2); lado(nx, i => [w / 2 - (i / nx) * w, h / 2], 0);
  c.lineTo(-w / 2, h / 2); lado(ny, i => [-w / 2, h / 2 - (i / ny) * h], Math.PI / 2);
  c.closePath();
}

/** Un décimo inventado: papel de guilloché, número grande y dientes de sello. */
export function decimo(c: C, x: number, y: number, w: number, giro: number, num: string, o: { tinta?: string; papel?: string; sombra?: boolean; pie?: string } = {}): void {
  const h = w * 0.56, tinta = o.tinta ?? GRANA;
  c.save(); c.translate(x, y); c.rotate(giro);
  if (o.sombra !== false) { c.shadowColor = 'rgba(10,20,30,.45)'; c.shadowBlur = 16; c.shadowOffsetY = 8; }
  c.fillStyle = o.papel ?? CREMA; dentado(c, w, h, w * 0.03); c.fill();
  c.shadowColor = 'transparent';
  c.save(); dentado(c, w, h, w * 0.03); c.clip();
  c.globalAlpha = 0.35; roseta(c, w * 0.28, 0, h * 0.62, { color: VERDE, petalos: 9, capas: 7, ancho: w * 0.004 });
  roseta(c, -w * 0.3, 0, h * 0.5, { color: tinta, petalos: 14, capas: 6, ancho: w * 0.004 }); c.restore();
  c.strokeStyle = TINTA; c.lineWidth = w * 0.008; c.strokeRect(-w / 2 + w * 0.045, -h / 2 + w * 0.045, w * 0.91, h - w * 0.09);
  c.textAlign = 'center'; c.fillStyle = TINTA; c.font = letra(w * 0.062); c.fillText('LOTERÍA DEL BARRIO', 0, -h * 0.25);
  c.font = letra(w * 0.235); c.lineWidth = w * 0.03; c.strokeStyle = o.papel ?? CREMA; c.lineJoin = 'round'; c.strokeText(num, 0, h * 0.17); c.fillStyle = tinta; c.fillText(num, 0, h * 0.17);
  c.fillStyle = TINTA; c.font = letra(w * 0.055); c.fillText(o.pie ?? 'DÉCIMO · 22 DIC', 0, h * 0.35);
  c.restore();
}

/** Sello de caucho: doble marco y tinta desigual; `u` 0→1 es el golpe. */
export function sello(c: C, txt: string, x: number, y: number, px: number, giro: number, u: number, color = GRANA, papel?: string): void {
  if (u <= 0) return;
  const lineas = txt.split('\n'), k = u < 1 ? 1 + (1 - u) ** 2 * 1.4 : 1;
  c.save(); c.translate(x, y); c.rotate(giro); c.scale(k, k); c.globalAlpha *= Math.min(1, u * 2);
  c.font = letra(px); c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  const w = Math.max(...lineas.map(l => c.measureText(l).width)) + px * 0.9, h = lineas.length * px * 1.08 + px * 0.5;
  if (papel) { c.shadowColor = 'rgba(10,15,30,.5)'; c.shadowBlur = 18; c.shadowOffsetY = 8; c.fillStyle = papel; rr(c, -w / 2 - 14, -h / 2 - 14, w + 28, h + 28, 16); c.fill(); c.shadowColor = 'transparent'; }
  c.strokeStyle = color; c.lineWidth = px * 0.1; rr(c, -w / 2, -h / 2, w, h, 12); c.stroke();
  c.lineWidth = px * 0.03; rr(c, -w / 2 + px * 0.13, -h / 2 + px * 0.13, w - px * 0.26, h - px * 0.26, 6); c.stroke();
  c.fillStyle = color; lineas.forEach((l, i) => c.fillText(l, 0, -h / 2 + px * 1.15 + i * px * 1.08));
  if (papel) { c.fillStyle = papel; for (let i = 0; i < 46; i++) { c.globalAlpha = 0.55; c.beginPath(); c.arc((hash(i * 3.1 + px) - 0.5) * w, (hash(i * 7.7 + px) - 0.5) * h, 1 + hash(i) * 2.6, 0, 7); c.fill(); } }
  c.restore();
}

export function corazon(c: C, x: number, y: number, s: number, giro: number, color: string, borde = TINTA): void {
  c.save(); c.translate(x, y); c.rotate(giro); c.scale(s, s);
  c.beginPath(); c.moveTo(0, 0.9); c.bezierCurveTo(-1.5, -0.1, -0.95, -1.15, 0, -0.45); c.bezierCurveTo(0.95, -1.15, 1.5, -0.1, 0, 0.9); c.closePath();
  c.fillStyle = color; c.fill(); c.strokeStyle = borde; c.lineWidth = 0.12; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(-0.45, -0.4, 0.17, 0.11, -0.6, 0, 7); c.fill(); c.restore();
}

/** Nubecilla de gafe con lluvia y rayo. */
export function nube(c: C, x: number, y: number, s: number, t: number, rayo = 0, alfa = 1): void {
  c.save(); c.translate(x, y); c.scale(s, s); c.globalAlpha *= alfa;
  c.strokeStyle = '#7fc4e8'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath();
  for (let i = 0; i < 7; i++) { const u = (t * 1.9 + hash(i * 5.3)) % 1, px = -66 + i * 22; c.moveTo(px - u * 8, 30 + u * 70); c.lineTo(px - u * 8 - 4, 30 + u * 70 + 15); }
  c.stroke();
  if (rayo > 0) { c.fillStyle = '#ffe14d'; c.strokeStyle = TINTA; c.lineWidth = 5; c.beginPath(); c.moveTo(6, 22); c.lineTo(-24, 74); c.lineTo(0, 70); c.lineTo(-16, 122); c.lineTo(34, 58); c.lineTo(10, 60); c.lineTo(30, 22); c.closePath(); c.stroke(); c.fill(); }
  const b: [number, number, number][] = [[-62, 10, 34], [-26, -14, 46], [24, -20, 50], [66, 8, 36], [0, 16, 44]];
  c.fillStyle = TINTA; c.beginPath(); for (const [a, d, r] of b) { c.moveTo(a + r + 6, d); c.arc(a, d + Math.sin(t * 2 + a) * 2, r + 6, 0, 7); } c.fill();
  c.fillStyle = '#6d7f98'; c.beginPath(); for (const [a, d, r] of b) { c.moveTo(a + r, d); c.arc(a, d + Math.sin(t * 2 + a) * 2, r, 0, 7); } c.fill(); c.clip();
  c.fillStyle = '#a9b8ca'; c.beginPath(); for (const [a, d, r] of b) { c.moveTo(a, d); c.arc(a - 8, d - 18, r * 0.72, 0, 7); } c.fill();
  trama(c, -110, 16, 220, 50, 'rgba(20,40,60,.55)', 8, 3); c.restore();
}
