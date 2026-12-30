import { Grid, heart } from './pixel';

export type Mouth = 'closed' | 'open' | 'shout';

/** Babosín: a green slime, the loudest gossip of the level. */
export function slime(mouth: Mouth, blink: boolean, look: number, squash: boolean): Grid {
  const g = new Grid(26, 20), cx = 13, base = 18, rx = squash ? 11.5 : 10, ry = squash ? 13 : 14;
  g.ellipse(cx, base, rx, ry, 'g', (_x, y) => y < base);
  g.rect(Math.round(cx - rx + 1), base - 1, Math.round(rx * 2 - 2), 1, 'g');
  g.edge('g', 'G', 1, 1, 2);
  const top = Math.round(base - ry);
  g.ellipse(cx - 4, top + 4, 3, 2, 'l', (x, y) => g.get(x, y) === 'g');
  g.set(cx - 5, top + 3, 'w'); g.set(cx - 4, top + 3, 'w'); g.set(cx - 6, top + 4, 'w');
  const ey = top + 4, lx = Math.round(look);
  for (const ex of [cx - 5, cx + 2]) {
    if (blink) g.rect(ex, ey + 2, 3, 1, 'k');
    else { g.rect(ex, ey, 3, 4, 'w'); g.rect(ex + (lx > 0 ? 1 : 0), ey + 2, 2, 2, 'k'); g.set(ex + (lx > 0 ? 1 : 0), ey + 2, 'x'); }
  }
  const my = ey + 6;
  if (mouth === 'closed') { g.rect(cx - 2, my, 5, 1, 'k'); g.set(cx - 3, my - 1, 'k'); g.set(cx + 3, my - 1, 'k'); }
  else if (mouth === 'open') { g.rect(cx - 2, my - 1, 4, 3, 'k'); g.rect(cx - 1, my + 1, 2, 1, 'r'); }
  else { g.rect(cx - 3, my - 2, 7, 5, 'k'); g.rect(cx - 2, my - 2, 5, 1, 'w'); g.rect(cx - 2, my + 1, 5, 2, 'r'); }
  g.outline();
  return g;
}

/** Doña Moneda: a gold coin with lashes and red lips; `spin` 1 = facing, 0 = edge-on. */
export function coin(spin: number, mouth: Mouth, blink: boolean): Grid {
  const g = new Grid(20, 22), cx = 10, cy = 11, rx = Math.max(1, 7.5 * spin), ry = 9;
  g.ellipse(cx, cy, rx, ry, 'y');
  if (rx > 3) g.ellipse(cx, cy, rx - 1.6, ry - 1.6, 'Y', (x, y) => {
    const dx = (x + 0.5 - cx) / (rx - 2.6), dy = (y + 0.5 - cy) / (ry - 2.6);
    return dx * dx + dy * dy > 1;
  });
  g.edge('y', 'Y', 1, 1, 1);
  if (rx > 3) { g.set(cx - 3, cy - 6, 'o'); g.set(cx - 4, cy - 5, 'o'); g.set(cx - 5, cy - 4, 'o'); g.set(cx - 5, cy - 3, 'o'); }
  if (spin > 0.85) {
    const ey = cy - 2;
    for (const ex of [cx - 3, cx + 2]) {
      if (blink) g.rect(ex, ey + 1, 2, 1, 'k');
      else { g.rect(ex, ey, 1, 3, 'k'); g.rect(ex + 1, ey, 1, 3, 'k'); g.set(ex + 1, ey, 'w'); }
    }
    g.set(cx - 4, ey - 1, 'k'); g.set(cx + 4, ey - 1, 'k'); g.set(cx - 4, ey - 2, 'k'); g.set(cx + 4, ey - 2, 'k');
    g.set(cx - 5, ey + 3, 'p'); g.set(cx + 4, ey + 3, 'p');
    const my = cy + 4;
    if (mouth === 'closed') { g.rect(cx - 1, my, 3, 1, 'r'); g.set(cx - 2, my - 1, 'R'); g.set(cx + 2, my - 1, 'R'); }
    else if (mouth === 'open') { g.rect(cx - 1, my - 1, 3, 3, 'r'); g.set(cx, my, 'k'); }
    else { g.rect(cx - 2, my - 1, 5, 4, 'r'); g.rect(cx - 1, my, 3, 2, 'k'); }
  }
  g.outline();
  return g;
}

/** Don Cofre: a treasure chest whose lid is its mouth. */
export function chest(lid: number, blink: boolean, look: number): Grid {
  const g = new Grid(26, 26), L = Math.round(lid);
  g.rect(2, 13, 22, 11, 'b');
  g.rect(2, 22, 22, 2, 'B');
  g.rect(2, 17, 22, 1, 'B');
  g.rect(3, 13, 2, 11, 'y'); g.rect(21, 13, 2, 11, 'y');
  g.edge('y', 'Y', 1, 0, 1);
  // lid
  const ly = 5 - L;
  g.rect(3, ly, 20, 1, 'n'); g.rect(2, ly + 1, 22, 6, 'n');
  g.rect(2, ly + 4, 22, 1, 'b');
  g.rect(2, ly + 6, 22, 1, 'y'); g.rect(3, ly, 2, 7, 'y'); g.rect(21, ly, 2, 7, 'y');
  g.set(4, ly + 1, 'o'); g.set(6, ly + 2, 'o');
  if (L > 0) {
    g.rect(3, ly + 7, 20, L + 1, 'k');
    for (let i = 5; i < 21; i += 3) g.set(i, ly + 7 + (i % 2), 'y');
    g.set(8, 12, 'o'); g.set(16, 12, 'o');
  }
  // eyes and lock
  for (const ex of [7, 15]) {
    if (blink) g.rect(ex, 16, 4, 1, 'k');
    else { g.rect(ex, 14, 4, 3, 'w'); g.rect(ex + (look > 0 ? 2 : 1), 15, 2, 2, 'k'); }
    g.rect(ex, 13, 4, 1, 'B');
  }
  g.rect(11, 18, 4, 4, 'y'); g.set(12, 19, 'k'); g.set(13, 19, 'k'); g.set(12, 20, 'k');
  g.edge('b', 'B', 1, 1, 1);
  g.outline();
  return g;
}

export interface KnightPose { visor: 'down' | 'up'; eyes: 'normal' | 'heart'; mouth: Mouth; sword: boolean; step: number; drool?: boolean }

/** El Caballero: silver armour, red plume, red tabard with a little gold croqueta. */
export function knight(p: KnightPose): Grid {
  const g = new Grid(28, 36);
  // plume
  g.stamp(10, 0, ['..rrrr..', '.rrRRrr.', 'rr....rr', '.......r']);
  // helmet
  g.ellipse(12, 11, 6.5, 7, 's', (_x, y) => y <= 15 && y >= 3);
  g.edge('s', 'S', 1, 1, 1);
  g.set(8, 6, 'W'); g.set(9, 5, 'W'); g.set(7, 7, 'W');
  if (p.visor === 'down') {
    g.rect(7, 10, 11, 1, 'k'); g.rect(8, 12, 9, 1, 'S');
    for (let i = 9; i < 17; i += 2) g.set(i, 13, 'k');
  } else {
    g.rect(7, 9, 11, 6, 'h'); g.rect(6, 7, 13, 2, 'S');
    g.set(7, 14, 'H'); g.set(17, 14, 'H');
    if (p.eyes === 'heart') { heart(g, 7, 9, 'r'); heart(g, 13, 9, 'r'); }
    else { g.rect(9, 10, 1, 2, 'k'); g.rect(15, 10, 1, 2, 'k'); }
    if (p.mouth === 'closed') g.rect(11, 13, 3, 1, 'k');
    else if (p.mouth === 'open') { g.rect(11, 13, 3, 2, 'k'); g.set(12, 14, 'r'); }
    else { g.rect(10, 13, 5, 2, 'k'); g.rect(11, 14, 3, 1, 'r'); }
    if (p.drool) { g.set(14, 15, 'c'); g.set(14, 16, 'c'); }
  }
  // body
  g.rect(9, 16, 7, 1, 'S');
  g.rect(7, 17, 11, 9, 's');
  g.rect(9, 18, 7, 9, 'r'); g.rect(9, 26, 7, 1, 'R');
  g.rect(11, 20, 3, 2, 'y'); g.set(12, 20, 'o');
  g.rect(7, 24, 11, 1, 'B'); g.set(12, 24, 'y');
  g.rect(5, 17, 2, 7, 's'); g.rect(5, 24, 2, 2, 'S');
  g.rect(18, 17, 2, 7, 's'); g.rect(18, 24, 2, 2, 'S');
  // legs
  const a = p.step === 1 ? -1 : p.step === 2 ? 1 : 0;
  g.rect(8 + a, 27, 3, 6, 's'); g.rect(14 - a, 27, 3, 6, 's');
  g.rect(7 + a, 33, 5, 2, 'S'); g.rect(13 - a, 33, 5, 2, 'S');
  g.edge('s', 'S', 1, 0, 1);
  if (p.sword) {
    g.rect(20, 2, 2, 20, 'W'); g.rect(21, 2, 1, 20, 's'); g.set(20, 1, 'W');
    g.rect(18, 22, 6, 1, 'y'); g.rect(20, 23, 2, 3, 'B'); g.set(20, 26, 'y');
  }
  g.outline();
  return g;
}

/** La Princesa: crown, long blonde hair, pink dress. */
export function princess(mouth: Mouth, blink: boolean, mood: 'normal' | 'annoyed' | 'happy'): Grid {
  const g = new Grid(24, 34), cx = 12;
  g.stamp(cx - 4, 0, ['y..y..y.', 'yy.yy.yy', 'yyryycyy', 'yyyyyyyy']);
  g.ellipse(cx, 10, 6.5, 6.5, 'f');
  g.rect(cx - 7, 9, 3, 11, 'f'); g.rect(cx + 4, 9, 3, 11, 'f');
  g.ellipse(cx, 11, 4.6, 4.8, 'h');
  g.rect(cx - 4, 6, 8, 2, 'f'); g.set(cx - 1, 8, 'f'); g.set(cx + 2, 8, 'f');
  g.edge('f', 'F', 1, 1, 1);
  const ey = 10;
  for (const ex of [cx - 3, cx + 2]) {
    if (blink || mood === 'happy') { g.rect(ex, ey + 1, 2, 1, 'k'); if (mood === 'happy') { g.set(ex, ey, 'k'); g.set(ex + 1, ey, 'k'); g.set(ex, ey + 1, null); g.set(ex + 1, ey + 1, 'h'); g.set(ex - 0, ey + 1, 'k'); g.set(ex + 1, ey + 1, 'k'); } }
    else { g.rect(ex, ey, 2, 2, 'k'); g.set(ex, ey, 'w'); }
    if (mood === 'annoyed') { g.rect(ex, ey - 1, 2, 1, 'F'); g.set(ex + (ex < cx ? 1 : 0), ey - 2, 'F'); }
  }
  g.set(cx - 4, ey + 3, 'p'); g.set(cx + 3, ey + 3, 'p');
  const my = 14;
  if (mouth === 'closed') { if (mood === 'annoyed') g.rect(cx - 1, my, 3, 1, 'R'); else { g.rect(cx - 1, my, 2, 1, 'R'); g.set(cx - 2, my - 1, 'R'); g.set(cx + 1, my - 1, 'R'); } }
  else if (mouth === 'open') { g.rect(cx - 1, my - 1, 2, 2, 'k'); g.set(cx - 1, my, 'r'); }
  else { g.rect(cx - 2, my - 1, 4, 3, 'k'); g.rect(cx - 1, my + 1, 2, 1, 'r'); }
  // dress
  g.rect(cx - 1, 16, 2, 1, 'h');
  g.rect(cx - 4, 17, 8, 6, 'p');
  g.rect(cx - 6, 17, 2, 3, 'p'); g.rect(cx + 4, 17, 2, 3, 'p');
  g.rect(cx - 6, 20, 2, 4, 'h'); g.rect(cx + 4, 20, 2, 4, 'h');
  for (let j = 0; j < 9; j++) g.rect(cx - 4 - Math.floor(j / 2), 23 + j, 8 + Math.floor(j / 2) * 2, 1, 'p');
  g.rect(cx - 8, 31, 16, 1, 'P');
  g.rect(cx - 1, 18, 2, 2, 'w');
  g.edge('p', 'P', 1, 0, 1);
  g.outline();
  return g;
}

export interface YayaPose { mouth: Mouth; blink: boolean; point: boolean; pan?: boolean }

/** Yaya Dragona: lilac grandma dragon with pink curlers, round glasses and a heart apron. */
export function yaya(p: YayaPose): Grid {
  const g = new Grid(44, 42), cx = 22;
  // tail and wings behind
  g.stamp(33, 30, ['....vv.', '...v..v', '..vv..v', 'vvv...v', 'vv...vV']);
  g.stamp(4, 17, ['..VV', '.VVV', 'VVVV', '.VVV', '..VV']);
  g.stamp(36, 17, ['VV..', 'VVV.', 'VVVV', 'VVV.', 'VV..']);
  // body
  g.ellipse(cx, 28, 13, 12, 'v', (_x, y) => y <= 38);
  g.rect(cx - 11, 37, 7, 2, 'v'); g.rect(cx + 4, 37, 7, 2, 'v');
  // apron
  g.rect(cx - 7, 23, 14, 15, 'w'); g.rect(cx - 5, 21, 10, 2, 'w');
  heart(g, cx - 5, 27, 'p'); heart(g, cx + 1, 31, 'p'); g.set(cx + 3, 25, 'p');
  g.rect(cx - 7, 37, 14, 1, 'x');
  // head
  g.ellipse(cx, 12, 9.5, 8.5, 'v');
  g.ellipse(cx, 17, 6.5, 3.5, 'u');
  g.set(cx - 2, 16, 'V'); g.set(cx + 2, 16, 'V');
  g.stamp(cx - 9, 3, ['oo', '.o']); g.stamp(cx + 7, 3, ['oo', 'o.']);
  // curlers
  for (const k of [-6, -1, 4]) { g.rect(cx + k, 2, 3, 3, 'p'); g.rect(cx + k, 4, 3, 1, 'P'); g.set(cx + k + 1, 2, 'w'); }
  g.edge('v', 'V', 1, 1, 2);
  // glasses
  for (const ex of [cx - 5, cx + 4]) {
    g.ellipse(ex + 0.5, 11.5, 3.2, 3.2, 'k'); g.ellipse(ex + 0.5, 11.5, 2.2, 2.2, 'c');
    if (p.blink) g.rect(ex - 1, 12, 3, 1, 'k'); else { g.rect(ex, 11, 2, 2, 'k'); g.set(ex, 11, 'w'); }
  }
  g.rect(cx - 2, 11, 4, 1, 'k');
  g.set(cx - 8, 15, 'p'); g.set(cx + 7, 15, 'p');
  const my = 19;
  if (p.mouth === 'closed') { g.rect(cx - 3, my, 7, 1, 'V'); g.set(cx - 4, my - 1, 'V'); g.set(cx + 4, my - 1, 'V'); g.set(cx + 2, my + 1, 'w'); }
  else if (p.mouth === 'open') { g.rect(cx - 3, my - 1, 7, 3, 'k'); g.rect(cx - 2, my + 1, 5, 1, 'r'); g.set(cx + 2, my - 1, 'w'); }
  else { g.rect(cx - 4, my - 2, 9, 4, 'k'); g.rect(cx - 3, my + 1, 7, 1, 'r'); g.set(cx + 2, my - 2, 'w'); g.set(cx - 2, my - 2, 'w'); }
  // arms
  if (p.point) { g.rect(cx - 16, 23, 8, 3, 'v'); g.rect(cx - 19, 23, 3, 2, 'w'); g.set(cx - 20, 23, 'w'); }
  else g.rect(cx - 12, 24, 3, 6, 'v');
  if (p.pan) { g.rect(cx + 10, 25, 3, 3, 'v'); g.rect(cx + 13, 25, 7, 1, 'B'); g.rect(cx + 19, 23, 8, 3, 'k'); g.rect(cx + 20, 22, 2, 1, 'n'); g.rect(cx + 23, 22, 2, 1, 'b'); }
  else g.rect(cx + 10, 24, 3, 6, 'v');
  g.outline();
  return g;
}
