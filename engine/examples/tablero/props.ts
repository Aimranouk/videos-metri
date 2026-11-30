import { type Paper, type V, blink, circlePoly, clamp, overshoot } from '../../src';

/** The bar owner's hand coming from above, pinching at `at` (fingertips), arm going up. */
export function drawHand(paper: Paper, at: V, pinch: number, lens: number): void {
  const P = (x: number, y: number): V => ({ x: at.x + x, y: at.y + y });
  const skin = '#e7ad86', skinDark = '#c98563';
  const open = 1 - pinch;
  paper.sheet({ shadow: 18, rim: { color: 'rgba(255, 225, 190, 0.85)', width: 3.5 * lens }, shade: { color: 'rgba(110, 40, 20, 0.3)', width: 22 * lens } }, () => {
    // knitted mustard sleeve
    paper.piece([P(-120, -1400), P(150, -1400), P(140, -330), P(-110, -330)], '#c9962e', { seed: 800, tear: 2 });
    // palm and back of the hand
    paper.blob([P(-100, -340), P(130, -340), P(140, -230), P(90, -120), P(10, -90), P(-70, -130), P(-110, -230)], skin, { seed: 801, tear: 1.4 });
    // index finger down to the pinch
    paper.tube([P(60, -140), P(40 + open * 30, -70), P(14 + open * 40, 0)], 46, 34, skin, { seed: 802, tear: 1 });
    // thumb from the other side
    paper.tube([P(-70, -170), P(-60 - open * 30, -80), P(-16 - open * 40, 0)], 50, 36, skin, { seed: 803, tear: 1 });
    // two curled fingers behind
    paper.tube([P(110, -160), P(120, -100), P(96, -70)], 40, 32, skin, { seed: 804, tear: 1 });
    paper.inside(() => {
      for (let y = -1380; y < -340; y += 26) paper.line([P(-130, y), P(160, y + 4)], 'rgba(120, 70, 10, 0.35)', 3 * lens);
      paper.piece([P(-120, -380), P(150, -380), P(150, -330), P(-120, -330)], '#a87a1e', { seed: 805, tear: 1.4 });
      for (let x = -110; x < 150; x += 18) paper.line([P(x, -380), P(x + 2, -332)], 'rgba(255, 220, 140, 0.35)', 3 * lens);
      paper.line([P(30, -200), P(60, -160), P(70, -110)], skinDark, 3 * lens);
      paper.line([P(-30, -200), P(-50, -150)], skinDark, 3 * lens);
      // nails
      paper.piece(circlePoly(P(14 + open * 40 + 2, -16), 11, 10, 8), '#f3cfb9', { seed: 806, tear: 0.4 });
      paper.piece(circlePoly(P(-16 - open * 40 - 2, -16), 11, 10, 8), '#f3cfb9', { seed: 807, tear: 0.4 });
    });
  });
}

/** A red crown cap seen a little from above, wobbling about its rim by `tilt` (rad), sitting at `at` (bottom center). */
export function drawChapa(paper: Paper, at: V, tilt: number, spin: number, lens: number): { top: V } {
  const w = 92, h = 46;
  const c = Math.cos(tilt), s = Math.sin(tilt);
  const R = (x: number, y: number): V => ({ x: at.x + x * c - y * s, y: at.y + x * s + y * c });
  const squash = 0.55 + 0.45 * Math.abs(Math.cos(spin));
  let top: V = R(0, -h);
  paper.sheet({ shadow: 9, rim: { color: 'rgba(255, 230, 200, 0.9)', width: 3 * lens }, shade: { color: 'rgba(60, 0, 0, 0.35)', width: 12 * lens } }, () => {
    // crimped skirt: a zigzag bottom edge
    const skirt: V[] = [R(-w * squash, -h + 4)];
    for (let i = 0; i <= 14; i++) {
      const u = i / 14, x = (-1 + 2 * u) * w * squash * 1.08;
      skirt.push(R(x, i % 2 ? -2 : 6));
    }
    skirt.push(R(w * squash, -h + 4));
    paper.piece(skirt, '#c4202c', { seed: 820, tear: 0.4 });
    const ellipse: V[] = [];
    for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2; ellipse.push(R(Math.cos(a) * w * squash, -h + Math.sin(a) * 18)); }
    paper.piece(ellipse, '#e23a3f', { seed: 821, tear: 0.4 });
    paper.inside(() => {
      const inner: V[] = [];
      for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; inner.push(R(Math.cos(a) * w * squash * 0.6, -h + Math.sin(a) * 11)); }
      paper.piece(inner, '#f0f0ea', { seed: 822, tear: 0.3 });
      for (let i = 0; i < 14; i++) { const x = (-1 + (2 * i + 1) / 14) * w * squash; paper.line([R(x, -h + 14), R(x * 1.05, 2)], 'rgba(80, 0, 0, 0.45)', 2.4 * lens); }
    });
  });
  top = R(0, -h - 4);
  return { top };
}

/** The little gold crown the king wears; `at` is its bottom center. */
export function drawCrown(paper: Paper, at: V, angle: number, lens: number): void {
  const c = Math.cos(angle), s = Math.sin(angle);
  const R = (x: number, y: number): V => ({ x: at.x + x * c - y * s, y: at.y + x * s + y * c });
  paper.sheet({ shadow: 7, rim: { color: 'rgba(255, 250, 210, 0.95)', width: 3 * lens }, shade: { color: 'rgba(90, 50, 0, 0.35)', width: 9 * lens } }, () => {
    paper.piece([R(-52, 0), R(52, 0), R(58, -52), R(34, -24), R(17, -64), R(0, -30), R(-17, -64), R(-34, -24), R(-58, -52)], '#e0b23e', { seed: 830, tear: 0.6 });
    for (const x of [-58, -17, 17, 58]) paper.piece(circlePoly(R(x, x === -58 || x === 58 ? -56 : -68), 9, 12), '#e0b23e', { seed: 831 + x, tear: 0.3 });
    paper.inside(() => {
      paper.piece([R(-60, -2), R(60, -2), R(60, -16), R(-60, -16)], '#b8862a', { seed: 840, tear: 0.4 });
      paper.piece(circlePoly(R(0, -10), 8, 12), '#c8323f', { seed: 841, tear: 0.3 });
      paper.piece(circlePoly(R(-32, -9), 6, 10), '#2b6bc8', { seed: 842, tear: 0.3 });
      paper.piece(circlePoly(R(32, -9), 6, 10), '#2f9a5a', { seed: 843, tear: 0.3 });
    });
  });
}

/**
 * The gossip panel: a paper "viñeta" pinned to the screen showing the double six of the dominoes,
 * with eyebrows and a wink. `u` is how open the panel is, `t` the time since it opened.
 */
export function drawPanel(paper: Paper, center: V, u: number, t: number): void {
  if (u <= 0.01) return;
  const ctx = paper.context;
  const k = overshoot(clamp(u), 1.9);
  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.rotate(0.05 - (1 - k) * 0.4);
  ctx.scale(k, k);
  const P = (x: number, y: number): V => ({ x, y });
  paper.piece([P(-230, -230), P(230, -230), P(230, 230), P(-230, 230)], '#f4e6c8', { seed: 850, tear: 2.2, shadow: 16 });
  paper.piece([P(-210, -210), P(210, -210), P(210, 210), P(-210, 210)], '#174d3a', { seed: 851, tear: 1.2, shadow: 0 });
  // felt of the domino table and a few face-down tiles
  for (const [x, y, a] of [[-150, 150, 0.3], [140, 160, -0.2], [-160, -140, 1.2]] as const) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    paper.piece([P(-24, -46), P(24, -46), P(24, 46), P(-24, 46)], '#2a1a12', { seed: 852 + x, tear: 0.6, shadow: 6 });
    ctx.restore();
  }
  // the double six, standing, with a cheeky face
  const sway = Math.sin(t * 3) * 0.06;
  ctx.save();
  ctx.translate(0, 20);
  ctx.rotate(sway);
  paper.sheet({ shadow: 12, rim: { color: 'rgba(255,255,240,0.95)', width: 3 }, shade: { color: 'rgba(80,60,30,0.3)', width: 12 } }, () => {
    paper.piece([P(-80, -150), P(80, -150), P(80, 150), P(-80, 150)], '#f8f2e4', { seed: 860, tear: 0.8 });
    paper.inside(() => {
      paper.line([P(-70, 0), P(70, 0)], '#2a2018', 5);
      ctx.fillStyle = '#1b1510';
      for (const sy of [-1, 1]) for (const [x, y] of [[-38, 40], [38, 40], [-38, 75], [38, 75], [-38, 110], [38, 110]] as const) {
        ctx.beginPath(); ctx.arc(x, sy * y, 11, 0, Math.PI * 2); ctx.fill();
      }
    });
  });
  // eyes over the top pips: one winks
  const wink = clamp((t - 0.9) / 0.15) * (1 - clamp((t - 1.5) / 0.15));
  for (const sx of [-1, 1]) {
    const c = P(sx * 38, -75);
    const closed = sx > 0 ? wink : 1 - blink(t, [2.2], 0.1);
    if (closed > 0.6) { paper.line([P(c.x - 16, c.y), P(c.x, c.y - 7), P(c.x + 16, c.y)], '#1b1510', 6); continue; }
    ctx.fillStyle = '#fffdf6'; ctx.beginPath(); ctx.ellipse(c.x, c.y, 17, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1b1510'; ctx.beginPath(); ctx.arc(c.x + 5, c.y + 3, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(c.x + 8, c.y - 1, 3, 0, Math.PI * 2); ctx.fill();
    paper.line([P(c.x - 18, c.y - 30 + (sx > 0 ? 6 : -4)), P(c.x + 18, c.y - 28)], '#1b1510', 7);
  }
  paper.line([P(-30, -28), P(0, -18), P(34, -34)], '#1b1510', 6);
  // gold chain
  paper.line([P(-60, 60), P(0, 100), P(60, 60)], '#e0b23e', 7);
  ctx.restore();
  ctx.font = '46px "Anton", sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 10; ctx.strokeStyle = '#1a0d08'; ctx.lineJoin = 'round';
  ctx.strokeText('EL SEIS DOBLE', 0, -170);
  ctx.fillStyle = '#ffbd3a';
  ctx.fillText('EL SEIS DOBLE', 0, -170);
  ctx.restore();
}
