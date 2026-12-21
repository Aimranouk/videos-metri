/** El teatro del sorteo, el bombo de alambre dorado, el salón de Manolo y el marco de billete. */
import { hash } from '../../src';
import { type C, CREMA, GRANA, ORO, TINTA, VERDE, decimo, letra, rayado, roseta, trama } from './grabado';

export const W = 1080, H = 1920;
export function lienzo(w: number, h: number, dibuja: (c: C) => void): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; dibuja(cv.getContext('2d')!); return cv;
}

export const teatro = (noche: boolean) => lienzo(W, H, c => {
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#5c0f22'); g.addColorStop(1, '#8e1f33'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 15; i++) { // pliegues del telón
    const x = i * 74 - 10, w = 74, k = c.createLinearGradient(x, 0, x + w, 0); k.addColorStop(0, '#4c0a1c'); k.addColorStop(0.45, '#c8344a'); k.addColorStop(1, '#4c0a1c'); c.fillStyle = k; c.fillRect(x, 0, w, 1330);
    c.strokeStyle = 'rgba(40,5,18,.5)'; c.lineWidth = 2; c.beginPath(); for (let y = 0; y < 1330; y += 10) { c.moveTo(x + 4, y); c.quadraticCurveTo(x + 14, y + 7, x + 24, y + 4); c.moveTo(x + w - 20, y + 4); c.lineTo(x + w - 2, y); } c.stroke();
  }
  for (let i = 0; i < 6; i++) { // bambalina con fleco
    const x = i * 216 - 108; c.fillStyle = '#7a1428'; c.strokeStyle = ORO; c.lineWidth = 10; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 330); c.quadraticCurveTo(x + 108, 520, x + 216, 330); c.lineTo(x + 216, 0); c.fill(); c.beginPath(); c.moveTo(x, 330); c.quadraticCurveTo(x + 108, 520, x + 216, 330); c.stroke();
    c.lineWidth = 4; c.beginPath(); for (let u = 0; u <= 1; u += 0.06) { const px = x + 216 * u, py = 330 + 190 * u * (1 - u) * 2; c.moveTo(px, py); c.lineTo(px, py + 34); } c.stroke();
  }
  c.fillStyle = '#c98a4b'; c.fillRect(0, 1320, W, 600);
  c.strokeStyle = '#6b3a1a'; c.lineWidth = 4; c.beginPath(); for (let i = -14; i < 15; i++) { c.moveTo(540 + i * 60, 1320); c.lineTo(540 + i * 190, 1920); } c.stroke();
  trama(c, 0, 1326, W, 594, 'rgba(90,45,15,.4)', 15, 3, 3); c.fillStyle = ORO; c.fillRect(0, 1308, W, 16); c.fillStyle = TINTA; c.fillRect(0, 1324, W, 5);
  if (noche) {
    c.globalCompositeOperation = 'multiply'; c.fillStyle = '#7d8fdc'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'screen';
    const m = c.createLinearGradient(900, 0, 420, 1500); m.addColorStop(0, 'rgba(170,205,255,.55)'); m.addColorStop(1, 'rgba(90,130,220,0)'); c.fillStyle = m; c.beginPath(); c.moveTo(820, 0); c.lineTo(1080, 0); c.lineTo(860, 1700); c.lineTo(180, 1700); c.fill();
  } else {
    c.globalCompositeOperation = 'screen'; for (const [x, d] of [[80, 1], [1000, -1]]) { const m = c.createLinearGradient(x, 0, 540, 1300); m.addColorStop(0, 'rgba(255,235,170,.6)'); m.addColorStop(1, 'rgba(255,220,140,.08)'); c.fillStyle = m; c.beginPath(); c.moveTo(x - 30, 0); c.lineTo(x + 30, 0); c.lineTo(540 + d * 460, 1500); c.lineTo(540 - d * 200, 1500); c.fill(); }
  }
  c.globalCompositeOperation = 'source-over';
});

const TONOS = [['#ffe9c0', '#e2b475', '#a06a34'], ['#ffdfb0', '#d49c58', '#8b5524'], ['#fff0d2', '#eac58e', '#ad7a45']];
/** Bolas de fondo (sprites): madera clara con el rayado fijo a la luz. */
export const fichas = () => TONOS.map(([a, b, s]) => lienzo(200, 200, c => {
  c.translate(100, 100); const g = c.createRadialGradient(-32, -40, 6, 0, 0, 98); g.addColorStop(0, a); g.addColorStop(0.55, b); g.addColorStop(1, s); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 92, 0, 7); c.fill();
  c.save(); c.globalAlpha = 0.65; rayado(c, 92, { color: '#5b3310', n: 20, grosor: 0.5, desde: 0 }); c.restore();
  c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(-42, -54, 18, 9, -0.7, 0, 7); c.fill(); c.strokeStyle = TINTA; c.lineWidth = 6; c.beginPath(); c.arc(0, 0, 91, 0, 7); c.stroke();
}));
export const numero = (i: number) => { const n = Math.floor(hash(i * 13.7 + 2) * 99999); return `${String(Math.floor(n / 1000)).padStart(2, '0')}.${String(n % 1000).padStart(3, '0')}`; };
export function ficha(c: C, f: HTMLCanvasElement[], i: number, x: number, y: number, r: number, giro: number): void {
  c.drawImage(f[i % 3], x - r * 1.087, y - r * 1.087, r * 2.174, r * 2.174);
  c.save(); c.translate(x, y); c.rotate(giro); c.fillStyle = CREMA; c.beginPath(); c.roundRect(-r * 0.68, -r * 0.24, r * 1.36, r * 0.48, r * 0.2); c.fill(); c.fillStyle = GRANA; c.font = letra(r * 0.4); c.textAlign = 'center'; c.fillText(numero(i), 0, r * 0.15); c.restore();
}

/** Media jaula esférica que gira sobre su eje horizontal. */
export function jaula(c: C, x: number, y: number, R: number, fase: number, delante: boolean, g = 1): void {
  c.save(); c.translate(x, y); c.lineCap = 'round';
  const N = 14, tonos: [number, string][] = delante ? [[9 * g, TINTA], [5.5 * g, ORO], [1.8 * g, '#fff2b8']] : [[6 * g, 'rgba(20,30,50,.8)'], [3.5 * g, '#9a6f24']];
  for (const [w, col] of tonos) {
    c.lineWidth = w; c.strokeStyle = col; c.beginPath();
    for (let k = 0; k < N; k++) { const a = fase + (k / N) * Math.PI * 2; if (Math.sin(a) > 0 !== delante) continue; const h = R * Math.cos(a); c.moveTo(-R, 0); c.ellipse(0, 0, R, Math.abs(h), 0, Math.PI, h < 0 ? 0 : Math.PI * 2, h >= 0 ? false : true); }
    for (const u of [-0.72, -0.4, 0, 0.4, 0.72]) { const h = R * Math.sqrt(1 - u * u), rx = h * 0.1; c.moveTo(u * R + (delante ? rx : -rx) * 0, -h); c.ellipse(u * R, 0, rx, h, 0, -Math.PI / 2, Math.PI / 2, !delante); }
    c.stroke();
  }
  if (delante) { c.lineWidth = 13 * g; c.strokeStyle = TINTA; c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke(); c.lineWidth = 8 * g; c.strokeStyle = ORO; c.stroke(); }
  c.restore();
}
export function pie(c: C, x: number, y: number, R: number, giro: number, rotulo: string): void {
  c.save(); c.translate(x, y); c.lineJoin = 'round'; c.lineCap = 'round';
  for (const [w, col] of [[34, TINTA], [22, '#b8812a']] as const) { c.strokeStyle = col; c.lineWidth = w * R / 330; c.beginPath(); for (const l of [-1, 1]) { c.moveTo(l * R * 1.07, 0); c.lineTo(l * R * 1.07, R * 1.18); c.lineTo(l * R * 1.25, R * 1.45); } c.moveTo(-R * 1.07, R * 1.2); c.lineTo(R * 1.07, R * 1.2); c.stroke(); }
  c.fillStyle = TINTA; c.beginPath(); c.roundRect(-R * 0.62, R * 1.07, R * 1.24, R * 0.3, 14); c.fill(); c.fillStyle = CREMA; c.beginPath(); c.roundRect(-R * 0.6, R * 1.09, R * 1.2, R * 0.26, 11); c.fill(); c.fillStyle = GRANA; c.font = letra(R * 0.17); c.textAlign = 'center'; c.fillText(rotulo, 0, R * 1.285);
  c.translate(R * 1.07, 0); c.rotate(giro); for (const [w, col] of [[22, TINTA], [13, ORO]] as const) { c.strokeStyle = col; c.lineWidth = w * R / 330; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -R * 0.3); c.stroke(); } c.fillStyle = GRANA; c.beginPath(); c.arc(0, -R * 0.34, R * 0.07, 0, 7); c.fill(); c.restore();
}

/** Interior del bombo: barrotes curvos enormes y montaña de bolas. */
export const interior = (f: HTMLCanvasElement[], t: HTMLCanvasElement) => lienzo(W, H, c => {
  c.filter = 'blur(7px)'; c.drawImage(t, -120, -100, W + 240, H + 260); c.filter = 'none';
  c.fillStyle = 'rgba(14,18,60,.35)'; c.fillRect(0, 0, W, H);
  jaula(c, 540, 760, 900, 0.32, false, 3.2); jaula(c, 540, 760, 900, 0.1, false, 2.4);
  const g = c.createRadialGradient(540, 700, 100, 540, 800, 1100); g.addColorStop(0, 'rgba(150,180,255,.28)'); g.addColorStop(1, 'rgba(10,12,50,.55)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  let n = 0; for (let fila = 0; fila < 9; fila++) for (let i = 0; i < 9; i++) { const r = 74 + fila * 3, u = (i - 4) / 4, x = 540 + (i - 4 + (fila % 2) * 0.5) * 142 + (hash(n) - 0.5) * 26, y = 985 + fila * 108 - u * u * -10 - Math.abs(u) ** 2 * 120 + (hash(n * 3) - 0.5) * 20; ficha(c, f, n, x, y, r, (hash(n * 7) - 0.5) * 2.2); n++; }
  c.globalCompositeOperation = 'multiply'; const k = c.createLinearGradient(0, 850, 0, H); k.addColorStop(0, 'rgba(150,165,235,1)'); k.addColorStop(1, 'rgba(70,75,150,1)'); c.fillStyle = k; c.fillRect(0, 850, W, H);
});

/** Salón de Manolo: papel pintado de damasco y veinte décimos enmarcados. */
export const salon = () => lienzo(W, H, c => {
  c.fillStyle = '#2f8a7a'; c.fillRect(0, 0, W, H);
  for (let j = 0; j < 12; j++) for (let i = 0; i < 7; i++) roseta(c, i * 180 + (j % 2) * 90, j * 165, 74, { color: 'rgba(230,240,200,.26)', petalos: 8, capas: 4, ancho: 3, amp: 0.25 });
  trama(c, 0, 0, W, H, 'rgba(10,50,50,.14)', 9, 2);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) { const x = 150 + i * 195, y = 395 + j * 150; c.save(); c.translate(x, y); c.rotate((hash(i + j * 9) - 0.5) * 0.09); c.fillStyle = 'rgba(5,30,35,.4)'; c.fillRect(-83, -52, 176, 116); c.fillStyle = '#7a4520'; c.fillRect(-88, -58, 176, 116); c.fillStyle = ORO; c.fillRect(-82, -52, 164, 104); c.fillStyle = '#234'; c.fillRect(-78, -48, 156, 96); decimo(c, 0, 0, 150, 0, '13.013', { sombra: false, pie: `AÑO ${j * 5 + i + 1}` }); c.restore(); }
  c.fillStyle = '#7a4520'; c.fillRect(0, 1290, W, 700); c.fillStyle = TINTA; c.fillRect(0, 1284, W, 8); trama(c, 0, 1300, W, 620, 'rgba(40,15,5,.4)', 13, 4, 4);
});

/** Marco de billete: guilloché en los bordes y taladro. */
export const marco = () => lienzo(W, H, c => {
  c.fillStyle = CREMA; c.beginPath(); c.rect(0, 0, W, H); c.roundRect(34, 34, W - 68, H - 68, 26); c.fill('evenodd');
  c.lineWidth = 2; for (const [col, f] of [[VERDE, 0], [GRANA, 2.1], ['#b8812a', 4.2]] as const) { c.strokeStyle = col; for (const [a, b, hor] of [[0, 17, true], [0, H - 17, true], [17, 0, false], [W - 17, 0, false]] as const) { c.beginPath(); for (let u = 0; u <= (hor ? W : H); u += 3) { const d = Math.sin(u * 0.11 + f) * 10; hor ? c.lineTo(a + u, b + d) : c.lineTo(a + d, b + u); } c.stroke(); } }
  c.strokeStyle = TINTA; c.lineWidth = 5; c.beginPath(); c.roundRect(35, 35, W - 70, H - 70, 26); c.stroke(); c.strokeStyle = ORO; c.lineWidth = 3; c.beginPath(); c.roundRect(41, 41, W - 82, H - 82, 21); c.stroke();
});
