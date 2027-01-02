import { BX, BY, COLS, ROWS, S } from './jigsaw';

export const PIC = {
  top: '#4a2378', magenta: '#e0407a', orange: '#ff8a3d', sun: '#ffd45a', sea: '#1f8fa0', deep: '#135a78',
  sand: '#f2c98a', sandDark: '#d9a867', ink: '#3a1240', white: '#fff7ea',
};
const W = COLS * S, H = ROWS * S, HORIZON = BY + 420;
export const NAME_AT = { x: BX + S * 2.5, y: BY + S * 2.5 + 40 };
export const NAME_FONT = '900 38px "Archivo Black"';
export const LINE_FONT = '900 64px "Archivo Black"';

/**
 * The picture printed on the puzzle, in table coordinates: a sunset on the beach with the proposal
 * written across it. `name` draws the last piece's letters; `lit` (0…5, fractional) lights them one by one.
 */
export function drawPicture(ctx: CanvasRenderingContext2D, t: number, o: { name: boolean; lit?: number; wave?: number }): void {
  ctx.save();
  const sky = ctx.createLinearGradient(0, BY, 0, HORIZON);
  sky.addColorStop(0, PIC.top); sky.addColorStop(0.5, PIC.magenta); sky.addColorStop(1, PIC.orange);
  ctx.fillStyle = sky; ctx.fillRect(BX - 40, BY - 40, W + 80, HORIZON - BY + 40);
  // sun, half set
  const sx = BX + 700, sy = HORIZON + 10;
  const glow = ctx.createRadialGradient(sx, sy, 40, sx, sy, 300);
  glow.addColorStop(0, 'rgba(255,230,140,0.75)'); glow.addColorStop(1, 'rgba(255,140,80,0)');
  ctx.fillStyle = glow; ctx.fillRect(BX - 40, BY - 40, W + 80, HORIZON - BY + 40);
  ctx.beginPath(); ctx.arc(sx, sy, 118, Math.PI, 0); ctx.fillStyle = PIC.sun; ctx.fill();
  // sun bands (retro stripes)
  ctx.fillStyle = PIC.orange;
  for (let i = 0; i < 3; i++) ctx.fillRect(sx - 130, sy - 30 - i * 26, 260, 7 - i * 1.5);
  // birds
  ctx.strokeStyle = PIC.ink; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (const [bx, by, s] of [[BX + 250, BY + 110, 1], [BX + 310, BY + 80, 0.7], [BX + 560, BY + 300, 0.8]] as const) {
    const f = Math.sin(t * 5 + bx) * 4;
    ctx.beginPath(); ctx.moveTo(bx - 20 * s, by - 6 * s + f); ctx.quadraticCurveTo(bx - 8 * s, by - 14 * s, bx, by);
    ctx.quadraticCurveTo(bx + 8 * s, by - 14 * s, bx + 20 * s, by - 6 * s + f); ctx.stroke();
  }
  // sea
  const sea = ctx.createLinearGradient(0, HORIZON, 0, BY + H);
  sea.addColorStop(0, PIC.sea); sea.addColorStop(1, PIC.deep);
  ctx.fillStyle = sea; ctx.fillRect(BX - 40, HORIZON, W + 80, BY + H - HORIZON + 40);
  ctx.fillStyle = 'rgba(255,190,110,0.8)';
  for (let i = 0; i < 7; i++) {
    const y = HORIZON + 18 + i * 22, w = 220 - i * 22 + Math.sin(t * 2 + i) * 10;
    ctx.fillRect(sx - w / 2, y, w, 6);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 9; i++) {
    const x = BX + 40 + ((i * 113) % (W - 80)), y = HORIZON + 40 + ((i * 57) % 150);
    ctx.fillRect(x, y, 46, 4);
  }
  // sand, with a wavy shore
  ctx.beginPath();
  ctx.moveTo(BX - 40, BY + H + 40);
  for (let x = BX - 40; x <= BX + W + 40; x += 20) ctx.lineTo(x, BY + H - 95 + Math.sin(x * 0.02) * 16 + Math.sin(x * 0.007) * 20);
  ctx.lineTo(BX + W + 40, BY + H + 40); ctx.closePath();
  ctx.fillStyle = PIC.sand; ctx.fill();
  ctx.strokeStyle = PIC.white; ctx.lineWidth = 7; ctx.stroke();
  // a heart drawn in the sand
  ctx.save(); ctx.translate(BX + 150, BY + H - 40); ctx.scale(0.9, 0.55);
  ctx.strokeStyle = PIC.sandDark; ctx.lineWidth = 9; heart(ctx, 0, 0, 40); ctx.stroke(); ctx.restore();
  // palm silhouette on the right
  ctx.fillStyle = PIC.ink;
  ctx.beginPath(); ctx.moveTo(BX + W - 70, BY + H); ctx.quadraticCurveTo(BX + W - 110, BY + 480, BX + W - 60, BY + 330);
  ctx.lineTo(BX + W - 46, BY + 334); ctx.quadraticCurveTo(BX + W - 92, BY + 480, BX + W - 50, BY + H); ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI * 0.95 + i * 0.5 + Math.sin(t * 1.5 + i) * 0.05;
    ctx.save(); ctx.translate(BX + W - 56, BY + 332); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(50, -26, 110, 10); ctx.quadraticCurveTo(50, -6, 0, 6); ctx.fill(); ctx.restore();
  }
  // the proposal
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.font = LINE_FONT; ctx.lineJoin = 'round';
  ctx.strokeStyle = PIC.ink; ctx.lineWidth = 16; ctx.strokeText('¿TE CASAS CONMIGO,', BX + W / 2, BY + S * 1.5 + 24);
  ctx.fillStyle = PIC.white; ctx.fillText('¿TE CASAS CONMIGO,', BX + W / 2, BY + S * 1.5 + 24);
  if (o.name) drawName(ctx, o.lit ?? 5, o.wave ?? 0);
  ctx.restore();
}

/** The letters on the last piece: S A R A ?  — `lit` lights them up one after another. */
export function drawName(ctx: CanvasRenderingContext2D, lit: number, wave: number): void {
  const letters = ['S', 'A', 'R', 'A', '?'];
  ctx.save();
  ctx.font = NAME_FONT; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  const widths = letters.map(l => ctx.measureText(l).width + 2);
  const total = widths.reduce((a, b) => a + b, 0);
  let x = NAME_AT.x - total / 2;
  letters.forEach((l, i) => {
    const on = Math.max(0, Math.min(1, lit - i)), pop = on > 0 && on < 1 ? Math.sin(on * Math.PI) : 0;
    const cx = x + widths[i] / 2, cy = NAME_AT.y - Math.sin(wave * 8 - i) * 4 * (wave > 0 ? 1 : 0);
    ctx.save(); ctx.translate(cx, cy); ctx.scale(1 + pop * 0.35, 1 + pop * 0.35);
    ctx.strokeStyle = PIC.ink; ctx.lineWidth = 11; ctx.strokeText(l, 0, 0);
    ctx.fillStyle = on >= 1 || pop > 0 ? (i === 4 ? '#ffe45c' : '#ff5c8a') : PIC.white;
    if (lit >= 5 && i === 4) ctx.fillStyle = '#ffe45c';
    ctx.fillText(l, 0, 0); ctx.restore();
    x += widths[i];
  });
  ctx.restore();
}

export function heart(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.7, y - s * 1.1, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.7, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.9);
  ctx.closePath();
}
