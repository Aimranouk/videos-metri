import { hash, overshoot, clamp } from '../../src';

/** Fonts for the "ransom note" letters: every letter cut from a different magazine. */
const FONTS = [
  '900 {s}px "Roboto"',
  '700 {s}px "Lora"',
  'italic 700 {s}px "Gelasio"',
  '700 {s}px "Poppins"',
  '700 {s}px "TeX Gyre Heros Cn"',
  '800 {s}px "Open Sans"',
  '700 {s}px "Courier New", "Liberation Mono"',
  '900 {s}px "Roboto Condensed", "Roboto"',
];
const CHIPS: [string, string][] = [
  ['#ffe14d', '#1d1830'], ['#ff4f8b', '#ffffff'], ['#1d1830', '#ffffff'], ['#ffffff', '#d61f3c'],
  ['#5fd3c6', '#1d1830'], ['#ff8a3d', '#1d1830'], ['#b8a4ff', '#1d1830'], ['#ffffff', '#1d1830'],
];

/**
 * Text as a ransom note: each letter on its own chip, own font, own tilt. `center` is the middle of the
 * baseline; `appear` 0…1 drops the letters in one after another.
 */
export function ransom(g: CanvasRenderingContext2D, text: string, cx: number, cy: number, size: number, seed: number, appear = 1): number {
  const chars = [...text];
  const metrics = chars.map((ch, i) => {
    const font = FONTS[Math.floor(hash(seed + i * 13.1) * FONTS.length)].replace('{s}', String(Math.round(size * (0.92 + hash(seed + i * 3.3) * 0.22))));
    g.font = font;
    const w = ch === ' ' ? size * 0.32 : g.measureText(ch).width + size * 0.22;
    return { ch, font, w };
  });
  const total = metrics.reduce((a, m) => a + m.w + size * 0.04, 0);
  let x = cx - total / 2;
  g.save();
  g.textBaseline = 'middle'; g.textAlign = 'center';
  metrics.forEach((m, i) => {
    const u = clamp((appear * (chars.length + 6) - i) / 6);
    if (m.ch !== ' ' && u > 0) {
      const k = overshoot(u, 2.2), [bg, fg] = CHIPS[Math.floor(hash(seed + i * 7.9) * CHIPS.length)];
      const rot = (hash(seed + i * 5.1) - 0.5) * 0.24, dy = (hash(seed + i * 2.7) - 0.5) * size * 0.14;
      g.save();
      g.translate(x + m.w / 2, cy + dy); g.rotate(rot); g.scale(k, k);
      g.shadowColor = 'rgba(10,5,30,0.45)'; g.shadowBlur = 8; g.shadowOffsetY = 4;
      g.fillStyle = bg;
      const h = size * 1.12, w = m.w;
      g.beginPath();
      const j = (n: number) => (hash(seed + i * 9.3 + n) - 0.5) * size * 0.08;
      g.moveTo(-w / 2 + j(1), -h / 2 + j(2)); g.lineTo(w / 2 + j(3), -h / 2 + j(4)); g.lineTo(w / 2 + j(5), h / 2 + j(6)); g.lineTo(-w / 2 + j(7), h / 2 + j(8));
      g.closePath(); g.fill();
      g.shadowColor = 'transparent';
      g.fillStyle = fg; g.font = m.font; g.fillText(m.ch, 0, size * 0.04);
      g.restore();
    }
    x += m.w + size * 0.04;
  });
  g.restore();
  return total;
}

export interface Line { who: string; text: string; at: number; dur: number; mode?: string }

/** Which word is being said: words share the line's time by their length. */
function wordTimes(l: Line): { word: string; from: number }[] {
  const words = l.text.split(/\s+/).filter(Boolean);
  const weights = words.map(w => w.replace(/[¡!¿?.,…]/g, '').length + 1.5);
  const total = weights.reduce((a, b) => a + b, 0);
  let acc = 0;
  return words.map((word, i) => { const from = l.at + (acc / total) * l.dur * 0.94; acc += weights[i]; return { word, from }; });
}

/** Big two-to-three line captions with the active word on a yellow paper chip. */
export function subtitles(g: CanvasRenderingContext2D, l: Line, t: number, y: number, W: number): void {
  const words = wordTimes(l);
  const shout = l.mode === 'shout';
  const size = shout ? 78 : 72, font = `700 ${size}px Poppins`, max = W - 120;
  g.save();
  g.font = font;
  const space = size * 0.3;
  const rows: { word: string; from: number; w: number; i: number }[][] = [[]];
  let rw = 0;
  words.forEach((wd, i) => {
    const text = shout ? wd.word.toUpperCase() : wd.word;
    const w = g.measureText(text).width;
    if (rw + w > max && rows[rows.length - 1].length) { rows.push([]); rw = 0; }
    rows[rows.length - 1].push({ word: text, from: wd.from, w, i });
    rw += w + space;
  });
  let active = 0;
  words.forEach((wd, i) => { if (t >= wd.from) active = i; });
  const lh = size * 1.18, top = y - ((rows.length - 1) * lh) / 2;
  const intro = clamp((t - l.at + 0.05) / 0.18);
  g.textBaseline = 'middle'; g.lineJoin = 'round';
  rows.forEach((row, r) => {
    const rowW = row.reduce((a, w) => a + w.w, 0) + space * (row.length - 1);
    let x = W / 2 - rowW / 2;
    const yy = top + r * lh + (1 - overshoot(intro)) * 30;
    for (const w of row) {
      const on = w.i === active && t < l.at + l.dur + 0.1;
      const pop = on ? overshoot(clamp((t - w.from) / 0.16), 3) : 1;
      g.save();
      g.translate(x + w.w / 2, yy);
      if (on) {
        g.rotate((hash(w.i * 3.7 + l.at) - 0.5) * 0.08);
        g.scale(0.9 + 0.16 * pop, 0.9 + 0.16 * pop);
        g.fillStyle = shout ? '#ff4f8b' : '#ffe14d';
        g.shadowColor = 'rgba(10,5,30,0.5)'; g.shadowBlur = 10; g.shadowOffsetY = 5;
        g.fillRect(-w.w / 2 - 12, -size * 0.6, w.w + 24, size * 1.16);
        g.shadowColor = 'transparent';
      }
      g.font = font; g.textAlign = 'center';
      if (!on) { g.strokeStyle = '#1d1830'; g.lineWidth = 14; g.strokeText(w.word, 0, 2); g.fillStyle = '#ffffff'; }
      else g.fillStyle = shout ? '#ffffff' : '#1d1830';
      if (on && shout) { g.strokeStyle = '#1d1830'; g.lineWidth = 8; g.strokeText(w.word, 0, 2); }
      g.fillText(w.word, 0, 2);
      g.restore();
      x += w.w + space;
    }
  });
  g.restore();
}

/** The speaker's name tag: a strip of masking tape with marker writing. */
export function tag(g: CanvasRenderingContext2D, name: string, color: string, x: number, y: number, appear: number): void {
  if (appear <= 0) return;
  g.save();
  g.font = '800 34px "Open Sans"';
  const w = g.measureText(name).width + 44;
  g.translate(x, y); g.rotate(-0.035); g.scale(overshoot(clamp(appear), 2), overshoot(clamp(appear), 2));
  g.shadowColor = 'rgba(10,5,30,0.4)'; g.shadowBlur = 8; g.shadowOffsetY = 4;
  g.fillStyle = color;
  g.beginPath(); g.moveTo(-w / 2, -26); for (let i = 0; i <= 6; i++) g.lineTo(-w / 2 + (w * i) / 6, -26 + (i % 2 ? 3 : -2)); g.lineTo(w / 2, 26); for (let i = 6; i >= 0; i--) g.lineTo(-w / 2 + (w * i) / 6, 26 + (i % 2 ? -3 : 2)); g.closePath(); g.fill();
  g.shadowColor = 'transparent';
  g.fillStyle = '#1d1830'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 0, 2);
  g.restore();
}

/** A rubber stamp slammed on screen. */
export function stamp(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, age: number, rot: number): void {
  if (age < 0 || age > 2.4) return;
  const k = age < 0.12 ? 2.2 - (age / 0.12) * 1.2 : 1;
  const a = 1 - clamp((age - 1.9) / 0.5);
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(k, k); g.globalAlpha = a;
  g.font = `900 ${size}px "Roboto"`; const w = g.measureText(text).width + size * 0.6;
  g.strokeStyle = color; g.lineWidth = size * 0.11; g.strokeRect(-w / 2, -size * 0.75, w, size * 1.5);
  g.lineWidth = size * 0.04; g.strokeRect(-w / 2 + size * 0.12, -size * 0.63, w - size * 0.24, size * 1.26);
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 0, size * 0.04);
  g.restore();
}
