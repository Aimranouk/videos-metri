import { type Paper, type V, type World, Spring, Strand, blink, circlePoly, clamp, noise1 } from '../../src';

/** Shared life of a toy in the globe: a squash spring, a tilt spring, a hop, eyes that look, a mouth. */
export class Toy {
  readonly squash = new Spring({ x: 0, y: 0 }, 260, 11);
  readonly tilt = new Spring({ x: 0, y: 0 }, 90, 7);
  readonly eye = new Spring({ x: 0, y: 0 }, 70, 13);
  hopY = 0;
  private hopV = 0;
  /** Intents, reset every step by the scene. */
  intent = { look: 0, lookY: 0, lean: 0, talk: 0, shout: 0, fear: 0 };
  /** Mouth opening 0…1 (from talk). */
  mouth = 0;
  lens = 1;
  constructor(public x: number, public y: number, readonly seed: number) {}

  hop(v: number): void { if (this.hopY >= -1) { this.hopV = -v; this.squash.vel.x += 5; } }
  kick(s: number): void { this.squash.vel.x += s; }

  update(dt: number, t: number): void {
    const i = this.intent;
    this.eye.step({ x: i.look, y: i.lookY }, dt);
    this.tilt.step({ x: i.lean, y: 0 }, dt);
    this.squash.step({ x: 0, y: 0 }, dt);
    if (this.hopY < 0 || this.hopV < 0) {
      this.hopV += 2600 * dt;
      this.hopY += this.hopV * dt;
      if (this.hopY >= 0) { this.hopY = 0; this.hopV = 0; this.squash.vel.x += 6; }
    }
    const chatter = i.talk > 0 ? clamp(0.35 + 0.75 * Math.abs(noise1(t * 9, this.seed)) + 0.25 * Math.sin(t * 23 + this.seed)) : 0;
    this.mouth += ((i.talk * chatter + i.shout * 0.4) - this.mouth) * Math.min(1, dt * 30);
  }

  /** Local → world: around the floor point, with squash, tilt and hop. */
  map(): (p: V) => V {
    const sq = clamp(this.squash.pos.x, -0.35, 0.35), a = this.tilt.pos.x;
    const sx = 1 + sq * 0.6, sy = 1 - sq, c = Math.cos(a), s = Math.sin(a);
    return p => {
      const x = p.x * sx, y = p.y * sy;
      return { x: this.x + x * c - y * s, y: this.y + this.hopY + x * s + y * c };
    };
  }
}

const poly = (m: (p: V) => V, pts: V[]) => pts.map(m);
const circ = (m: (p: V) => V, c: V, r: number, n = 22, rx = r) => circlePoly(c, r, n, rx).map(m);

/** Two cartoon eyes: white, iris, pupil, catchlight, a lid that blinks. */
function eyes(paper: Paper, m: (p: V) => V, toy: Toy, at: V[], r: number, iris: string, t: number, blinks: number[], o: { lid?: string; wide?: number } = {}): void {
  const b = 1 - blink(t, blinks, 0.1), wide = 1 + (o.wide ?? 0);
  for (let k = 0; k < at.length; k++) {
    const c = at[k];
    paper.piece(circ(m, c, r * wide, 20, r * 0.92 * wide), '#fffaf2', { seed: toy.seed + 10 + k, tear: 0.6 });
    const ix = c.x + toy.eye.pos.x * r * 0.38, iy = c.y + toy.eye.pos.y * r * 0.3 + r * 0.06;
    paper.piece(circ(m, { x: ix, y: iy }, r * 0.62, 18), iris, { seed: toy.seed + 20 + k, tear: 0.4 });
    paper.piece(circ(m, { x: ix, y: iy + r * 0.12 }, r * 0.42, 14), '#140b1c', { seed: toy.seed + 30 + k, tear: 0.3 });
    paper.piece(circ(m, { x: ix - r * 0.2, y: iy - r * 0.24 }, r * 0.17, 10), '#ffffff', { seed: toy.seed + 40 + k, tear: 0.2 });
    if (b > 0.02) paper.piece(poly(m, [{ x: c.x - r * 1.15, y: c.y - r * 1.2 }, { x: c.x + r * 1.15, y: c.y - r * 1.2 }, { x: c.x + r * 1.15, y: c.y - r * 1.2 + b * r * 2.3 }, { x: c.x - r * 1.15, y: c.y - r * 1.2 + b * r * 2.3 }]), o.lid ?? '#f1d1c0', { seed: toy.seed + 50 + k, tear: 0.4 });
  }
}

// ───────────────────────────── Nieves: porcelain skater ─────────────────────────────
export class Skater extends Toy {
  update(dt: number, t: number): void { super.update(dt, t); }

  draw(paper: Paper, t: number): void {
    const m = this.map(), k = this.lens, i = this.intent;
    const arms = i.shout > 0 ? -1 : 0.15 + Math.sin(t * 1.7) * 0.1;
    paper.sheet({ shadow: 7, rim: { color: 'rgba(255,240,250,0.9)', width: 3 * k }, shade: { color: 'rgba(60,10,40,0.35)', width: 10 * k }, anchor: { x: this.x, y: this.y } }, () => {
      // legs & skates
      for (const s of [-1, 1]) {
        paper.tube(poly(m, [{ x: s * 14, y: -70 }, { x: s * 16, y: -20 }]), 11, 9, '#f6e2dc', { seed: this.seed + 60 + s, tear: 0.6 });
        paper.blob(poly(m, [{ x: s * 16 - 12, y: -26 }, { x: s * 16 + 14, y: -26 }, { x: s * 16 + 20, y: -8 }, { x: s * 16 - 14, y: -8 }]), '#ffffff', { seed: this.seed + 64 + s, tear: 0.6 });
      }
      // dress (bell) with fur hem
      paper.blob(poly(m, [{ x: -18, y: -150 }, { x: 18, y: -150 }, { x: 34, y: -110 }, { x: 62, y: -66 }, { x: 0, y: -58 }, { x: -62, y: -66 }, { x: -34, y: -110 }]), '#d7263d', { seed: this.seed + 70, tear: 1 });
      // arms
      for (const s of [-1, 1]) {
        const a = -Math.PI / 2 + s * (Math.PI / 2 + arms * 1.1);
        const sh = { x: s * 18, y: -142 }, hand = { x: sh.x + Math.cos(a) * 58, y: sh.y - Math.sin(a) * 58 * -1 };
        paper.tube(poly(m, [sh, { x: (sh.x + hand.x) / 2 + s * 4, y: (sh.y + hand.y) / 2 }, hand]), 11, 8, '#d7263d', { seed: this.seed + 80 + s, tear: 0.6 });
        paper.piece(circ(m, hand, 8, 12), '#f6e2dc', { seed: this.seed + 84 + s, tear: 0.4 });
      }
      // neck + head + bun
      paper.piece(circ(m, { x: 0, y: -232 }, 22, 16), '#1c1424', { seed: this.seed + 90, tear: 0.8 });
      paper.piece(circ(m, { x: 0, y: -192 }, 40, 24, 37), '#fbeee8', { seed: this.seed + 91, tear: 0.6 });
      paper.inside(() => {
        paper.piece(poly(m, [{ x: -64, y: -70 }, { x: 64, y: -70 }, { x: 64, y: -54 }, { x: -64, y: -54 }]), '#fff8f2', { seed: this.seed + 72, tear: 1.2 });
        paper.piece(poly(m, [{ x: -40, y: -156 }, { x: 40, y: -156 }, { x: 40, y: -146 }, { x: -40, y: -146 }]), '#fff8f2', { seed: this.seed + 73, tear: 1 });
        // hair cap
        paper.blob(poly(m, [{ x: -40, y: -196 }, { x: -30, y: -226 }, { x: 0, y: -236 }, { x: 30, y: -226 }, { x: 40, y: -196 }, { x: 20, y: -214 }, { x: -18, y: -212 }]), '#1c1424', { seed: this.seed + 92, tear: 0.6 });
        // bow
        paper.blob(poly(m, [{ x: 14, y: -246 }, { x: 40, y: -258 }, { x: 38, y: -236 }]), '#ff4d6d', { seed: this.seed + 93, tear: 0.5 });
        paper.blob(poly(m, [{ x: 14, y: -246 }, { x: -12, y: -260 }, { x: -10, y: -236 }]), '#ff4d6d', { seed: this.seed + 94, tear: 0.5 });
        // cheeks
        paper.piece(circ(m, { x: -24, y: -178 }, 8, 12), 'rgba(255,110,130,0.55)', { seed: this.seed + 95, tear: 0.2 });
        paper.piece(circ(m, { x: 24, y: -178 }, 8, 12), 'rgba(255,110,130,0.55)', { seed: this.seed + 96, tear: 0.2 });
        eyes(paper, m, this, [{ x: -15, y: -194 }, { x: 15, y: -194 }], 11, '#3a6fd8', t, [1.9, 5.2, 9.4, 12.1, 17.6, 22.8, 27.3, 34.4], { lid: '#fbeee8', wide: i.shout * 0.25 + i.fear * 0.2 });
        // mouth
        const o = this.mouth;
        paper.blob(poly(m, [{ x: -8 - o * 4, y: -172 }, { x: 8 + o * 4, y: -172 }, { x: 0, y: -168 + o * 16 }]), '#8a1030', { seed: this.seed + 97, tear: 0.3 });
      });
    });
  }
}

// ───────────────────────────── Doña Pina: the pine ─────────────────────────────
export class Pine extends Toy {
  draw(paper: Paper, t: number): void {
    const m = this.map(), k = this.lens;
    paper.sheet({ shadow: 8, rim: { color: 'rgba(210,255,220,0.7)', width: 3 * k }, shade: { color: 'rgba(0,30,20,0.4)', width: 14 * k }, anchor: { x: this.x, y: this.y } }, () => {
      paper.piece(poly(m, [{ x: -16, y: -40 }, { x: 16, y: -40 }, { x: 18, y: 0 }, { x: -18, y: 0 }]), '#6b3d1f', { seed: this.seed + 1, tear: 0.8 });
      const tiers: [number, number, number, string][] = [[-40, 120, 120, '#1f6b4a'], [-140, 96, 110, '#26815a'], [-230, 72, 100, '#30996a']];
      tiers.forEach(([y, w, h, c], n) => {
        const pts: V[] = [{ x: 0, y: y - h }];
        for (let s = 0; s <= 6; s++) { const u = s / 6; pts.push({ x: w - u * 2 * w, y: y + (s % 2 ? 10 : 0) }); }
        paper.piece(poly(m, pts), c, { seed: this.seed + 2 + n, tear: 1.1 });
      });
      paper.inside(() => {
        // tinsel garland
        for (const [y0, w] of [[-80, 100], [-178, 76]] as const) {
          const pts: V[] = [];
          for (let s = 0; s <= 14; s++) { const u = s / 14; pts.push({ x: -w + u * 2 * w, y: y0 + Math.sin(u * Math.PI) * 18 + u * 14 }); }
          paper.ribbon(pts.map(m), () => 7, '#f2c14e', { seed: this.seed + 8, tear: 0.5 });
        }
        for (const [bx, by, c] of [[-70, -58, '#d7263d'], [64, -62, '#5cc8ff'], [-46, -150, '#ffb347'], [52, -134, '#d7263d'], [-10, -40, '#ff4d6d']] as const)
          paper.piece(circ(m, { x: bx, y: by }, 10, 14), c, { seed: this.seed + 12 + bx, tear: 0.4 });
        // face on the middle tier
        paper.piece(circ(m, { x: -22, y: -112 }, 9, 12), 'rgba(255,120,140,0.5)', { seed: this.seed + 20, tear: 0.2 });
        paper.piece(circ(m, { x: 26, y: -112 }, 9, 12), 'rgba(255,120,140,0.5)', { seed: this.seed + 21, tear: 0.2 });
        eyes(paper, m, this, [{ x: -16, y: -132 }, { x: 18, y: -132 }], 11, '#5a3a1a', t, [2.6, 6.8, 11.9, 16.9, 21.3, 26.4, 31.8, 36.2], { lid: '#26815a', wide: this.intent.fear * 0.3 });
        // gold glasses
        for (const ex of [-16, 18]) paper.line(circ(m, { x: ex, y: -132 }, 16, 20), '#f2c14e', 3.5 * k);
        paper.line(poly(m, [{ x: -1, y: -134 }, { x: 3, y: -134 }]), '#f2c14e', 3 * k);
        const o = this.mouth;
        paper.blob(poly(m, [{ x: -10 - o * 3, y: -104 }, { x: 12 + o * 3, y: -104 }, { x: 1, y: -100 + o * 14 }]), '#3b0f1a', { seed: this.seed + 22, tear: 0.3 });
      });
    });
    // the star on top wobbles on its own
    const tip = m({ x: 0, y: -330 }), wob = Math.sin(t * 3) * 0.08 + this.tilt.pos.x * 1.5;
    const star: V[] = [];
    for (let s = 0; s < 10; s++) { const a = -Math.PI / 2 + (s * Math.PI) / 5 + wob, r = s % 2 ? 11 : 26; star.push({ x: tip.x + Math.cos(a) * r, y: tip.y - 6 + Math.sin(a) * r }); }
    paper.piece(star, '#ffd84d', { seed: this.seed + 30, tear: 0.4, shadow: 5, rim: { color: '#fff7c2', width: 2 * k } });
  }
}

// ───────────────────────────── Don Casito: the gingerbread house ─────────────────────────────
export class House extends Toy {
  draw(paper: Paper, t: number): void {
    const m = this.map(), k = this.lens;
    paper.sheet({ shadow: 8, rim: { color: 'rgba(255,230,200,0.8)', width: 3 * k }, shade: { color: 'rgba(60,20,0,0.4)', width: 12 * k }, anchor: { x: this.x, y: this.y } }, () => {
      // chimney
      paper.piece(poly(m, [{ x: 34, y: -186 }, { x: 58, y: -186 }, { x: 58, y: -140 }, { x: 34, y: -124 }]), '#a8552a', { seed: this.seed + 1, tear: 0.8 });
      // walls
      paper.piece(poly(m, [{ x: -82, y: -112 }, { x: 82, y: -112 }, { x: 84, y: 0 }, { x: -84, y: 0 }]), '#b9652f', { seed: this.seed + 2, tear: 1 });
      // roof
      paper.piece(poly(m, [{ x: -104, y: -104 }, { x: 0, y: -196 }, { x: 104, y: -104 }]), '#8c4520', { seed: this.seed + 3, tear: 1.1 });
      paper.inside(() => {
        // icing on the roof edge
        const ice: V[] = [];
        for (let s = 0; s <= 12; s++) { const u = s / 12, x = -108 + u * 216; ice.push({ x, y: -100 - (1 - Math.abs(x) / 104) * 92 + (s % 2 ? 12 : 0) }); }
        paper.ribbon(ice.map(m), () => 14, '#fffaf4', { seed: this.seed + 4, tear: 0.6 });
        paper.ribbon(poly(m, [{ x: 30, y: -190 }, { x: 62, y: -190 }]), () => 10, '#fffaf4', { seed: this.seed + 5, tear: 0.5 });
        // gumdrops
        for (const [gx, c] of [[-60, '#3ddc84'], [-20, '#ff4d6d'], [22, '#ffd84d'], [62, '#5cc8ff']] as const)
          paper.piece(circ(m, { x: gx, y: -100 }, 8, 12), c, { seed: this.seed + 6 + gx, tear: 0.3 });
        // windows = eyes (lit)
        for (const [wx, n] of [[-42, 0], [42, 1]] as const) {
          paper.piece(poly(m, [{ x: wx - 22, y: -84 }, { x: wx + 22, y: -84 }, { x: wx + 22, y: -46 }, { x: wx - 22, y: -46 }]), '#ffcf5a', { seed: this.seed + 20 + n, tear: 0.4 });
          paper.ribbon(poly(m, [{ x: wx - 25, y: -86 }, { x: wx + 25, y: -86 }]), () => 6, '#fffaf4', { seed: this.seed + 24 + n, tear: 0.4 });
        }
        eyes(paper, m, this, [{ x: -42, y: -64 }, { x: 42, y: -64 }], 13, '#6b2a0c', t, [3.4, 8.2, 14.2, 19.1, 23.3, 29.6, 33.1], { lid: '#b9652f', wide: this.intent.fear * 0.2 });
        // icing moustache
        paper.blob(poly(m, [{ x: -40, y: -36 }, { x: -10, y: -44 }, { x: 0, y: -38 }, { x: 10, y: -44 }, { x: 40, y: -36 }, { x: 22, y: -30 }, { x: 0, y: -34 }, { x: -22, y: -30 }]), '#fffaf4', { seed: this.seed + 30, tear: 0.5 });
        // door = mouth
        const o = this.mouth;
        paper.blob(poly(m, [{ x: -20, y: -28 + 6 - o * 6 }, { x: 20, y: -28 + 6 - o * 6 }, { x: 22, y: 0 }, { x: -22, y: 0 }]), o > 0.1 ? '#3a1205' : '#6b2a0c', { seed: this.seed + 31, tear: 0.4 });
        paper.piece(circ(m, { x: 12, y: -10 }, 3, 8), '#ffd84d', { seed: this.seed + 32, tear: 0.1 });
      });
    });
  }
  chimney(): V { return this.map()({ x: 46, y: -196 }); }
}

// ───────────────────────────── Bolo: the snowman ─────────────────────────────
export class Snowman extends Toy {
  /** 0 hidden under the snow … 1 fully up. */
  rise = 0;
  /** Sunglasses: 0 on the hat … 1 on the eyes. */
  shades = 0;
  coins = 0;
  scarf!: Strand;
  bucketSwing = new Spring({ x: 0, y: 0 }, 40, 3);

  attach(world: World): void {
    const frame = () => {
      const m = this.map();
      return (p: V) => m({ x: p.x, y: p.y + (1 - this.rise) * 240 });
    };
    this.scarf = new Strand(world, frame, [{ x: -26, y: -128 }, { x: -40, y: -116 }, { x: -50, y: -96 }, { x: -56, y: -76 }, { x: -58, y: -56 }], { hold: 160, drag: 0.03, bend: 0.4, gravity: 0.8 });
  }

  update(dt: number, t: number): void {
    super.update(dt, t);
    this.bucketSwing.step({ x: -this.tilt.pos.x * 2 - this.squash.vel.x * 0.02, y: 0 }, dt);
  }

  draw(paper: Paper, t: number): void {
    const base = this.map(), lift = (1 - this.rise) * 240, k = this.lens;
    const m = (p: V) => base({ x: p.x, y: p.y + lift });
    const anchor = { x: this.x, y: this.y };
    // bucket arm (far side of the action: drawn first)
    const hand = m({ x: 76, y: -106 }), sw = this.bucketSwing.pos.x;
    paper.sheet({ shadow: 6, rim: { color: 'rgba(255,200,200,0.7)', width: 2 * k }, anchor }, () => {
      paper.line([m({ x: 40, y: -118 }), hand], '#4a2c17', 6 * k);
      const bc = { x: hand.x + Math.sin(sw) * 30, y: hand.y + Math.cos(sw) * 30 };
      paper.line([hand, { x: bc.x - 20, y: bc.y - 4 }], '#2a2a2a', 2.5 * k);
      paper.line([hand, { x: bc.x + 20, y: bc.y - 4 }], '#2a2a2a', 2.5 * k);
      paper.piece([{ x: bc.x - 24, y: bc.y - 6 }, { x: bc.x + 24, y: bc.y - 6 }, { x: bc.x + 18, y: bc.y + 30 }, { x: bc.x - 18, y: bc.y + 30 }], '#e23a3a', { seed: this.seed + 1, tear: 0.6 });
      if (this.coins > 0) paper.inside(() => {
        for (let c = 0; c < 6; c++) paper.piece(circlePoly({ x: bc.x - 18 + c * 7.5, y: bc.y - 6 + Math.sin(c * 2.1) * 3 }, 7, 10, 7), c % 2 ? '#ffd84d' : '#f2b234', { seed: this.seed + 2 + c, tear: 0.2 });
      });
    });
    if (this.coins > 0) {
      const bc = { x: hand.x + Math.sin(sw) * 30, y: hand.y + Math.cos(sw) * 30 };
      for (let c = 0; c < 5; c++) paper.piece(circlePoly({ x: bc.x - 16 + c * 8, y: bc.y - 12 - (c % 2) * 6 - this.coins * 4 }, 7, 10, 7), c % 2 ? '#ffd84d' : '#f2b234', { seed: this.seed + 9 + c, tear: 0.2, shadow: 3, rim: { color: '#fff7c2', width: 1.5 * k } });
    }
    paper.sheet({ shadow: 8, rim: { color: 'rgba(255,255,255,0.95)', width: 3 * k }, shade: { color: 'rgba(40,70,130,0.35)', width: 16 * k }, anchor }, () => {
      paper.piece(circlePoly(m({ x: 0, y: -64 }), 66, 30, 64), '#f4f9ff', { seed: this.seed + 20, tear: 1.3 });
      paper.piece(circlePoly(m({ x: 0, y: -160 }), 46, 26, 45), '#f4f9ff', { seed: this.seed + 21, tear: 1.2 });
      // left twig arm
      paper.line([m({ x: -42, y: -112 }), m({ x: -84, y: -142 + Math.sin(t * 2) * 6 })], '#4a2c17', 6 * k);
      // hat
      paper.piece([m({ x: -40, y: -196 }), m({ x: 40, y: -196 }), m({ x: 40, y: -186 }), m({ x: -40, y: -186 })], '#1b1626', { seed: this.seed + 22, tear: 0.6 });
      paper.piece([m({ x: -26, y: -252 }), m({ x: 26, y: -252 }), m({ x: 28, y: -194 }), m({ x: -28, y: -194 })], '#1b1626', { seed: this.seed + 23, tear: 0.6 });
      paper.inside(() => {
        paper.piece([m({ x: -28, y: -212 }), m({ x: 28, y: -212 }), m({ x: 28, y: -200 }), m({ x: -28, y: -200 })], '#d7263d', { seed: this.seed + 24, tear: 0.5 });
        // sand on the belly: he has been to the beach
        for (let s = 0; s < 14; s++) {
          const a = s * 2.4, r = 18 + (s * 13) % 40;
          paper.piece(circlePoly(m({ x: Math.cos(a) * r, y: -40 + Math.sin(a) * r * 0.6 }), 2.6, 6), 'rgba(214,168,92,0.9)', { seed: this.seed + 30 + s, tear: 0.1 });
        }
        // coal buttons
        for (const by of [-96, -70, -44]) paper.piece(circlePoly(m({ x: 4, y: by }), 6, 10), '#231a28', { seed: this.seed + 40 + by, tear: 0.3 });
        // face
        eyes(paper, m, this, [{ x: -16, y: -172 }, { x: 16, y: -172 }], 10, '#231a28', t, [21.6, 24.2, 27.4, 32.6, 36.6], { lid: '#e4eefb', wide: this.intent.fear * 0.3 });
        // carrot
        paper.piece([m({ x: -2, y: -160 }), m({ x: 44 + this.eye.pos.x * 4, y: -152 }), m({ x: -2, y: -146 })], '#ff8a1e', { seed: this.seed + 50, tear: 0.4 });
        // coal smile / mouth
        const o = this.mouth;
        for (let s = 0; s < 5; s++) {
          const u = s / 4 - 0.5;
          paper.piece(circlePoly(m({ x: u * 34, y: -136 + (0.25 - u * u) * 14 + (s === 2 ? o * 10 : o * 4) }), 3.4, 8), '#231a28', { seed: this.seed + 60 + s, tear: 0.2 });
        }
        // sunglasses (from the hat brim down onto the eyes)
        const sy = -204 + this.shades * 34;
        for (const ex of [-15, 15]) paper.piece(circlePoly(m({ x: ex, y: sy }), 12, 14, 14), '#14101c', { seed: this.seed + 70 + ex, tear: 0.3 });
        paper.line([m({ x: -3, y: sy - 2 }), m({ x: 3, y: sy - 2 })], '#14101c', 3 * k);
        paper.piece(circlePoly(m({ x: -19, y: sy - 4 }), 3, 6), 'rgba(255,255,255,0.8)', { seed: this.seed + 75, tear: 0.1 });
      });
    });
    // scarf: wraps the neck, tail on a strand
    paper.sheet({ shadow: 6, rim: { color: 'rgba(200,240,255,0.8)', width: 2 * k }, anchor }, () => {
      paper.ribbon([m({ x: -42, y: -126 }), m({ x: 0, y: -116 }), m({ x: 42, y: -126 })], () => 16, '#2f7fd6', { seed: this.seed + 80, tear: 0.6 });
      paper.ribbon(this.scarf.pts.map(p => ({ x: p.x, y: p.y })), u => 14 - u * 3, '#2f7fd6', { seed: this.seed + 81, tear: 0.6 });
      paper.inside(() => {
        for (let s = 0; s < 4; s++) {
          const p = this.scarf.pts[1 + s];
          paper.line([{ x: p.x - 8, y: p.y - 2 }, { x: p.x + 8, y: p.y + 2 }], '#ffffff', 3 * k);
        }
      });
    });
  }
}

// ───────────────────────────── Palmira: the girl in the beach globe ─────────────────────────────
export function drawHula(paper: Paper, x: number, y: number, t: number, wave: number, seed: number): void {
  const sway = Math.sin(t * 4) * 6;
  paper.sheet({ shadow: 4, rim: { color: 'rgba(255,230,200,0.8)', width: 1.6 } }, () => {
    paper.tube([{ x: x - 5, y: y - 36 }, { x: x - 6, y: y }], 6, 5, '#b07040', { seed, tear: 0.4 });
    paper.tube([{ x: x + 5, y: y - 36 }, { x: x + 6, y: y }], 6, 5, '#b07040', { seed: seed + 1, tear: 0.4 });
    paper.blob([{ x: x - 12 + sway * 0.3, y: y - 70 }, { x: x + 12 + sway * 0.3, y: y - 70 }, { x: x + 16, y: y - 36 }, { x: x - 16, y: y - 36 }], '#b07040', { seed: seed + 2, tear: 0.4 });
    // grass skirt
    paper.piece([{ x: x - 18, y: y - 44 }, { x: x + 18, y: y - 44 }, { x: x + 24 + sway, y: y - 16 }, { x: x - 22 + sway, y: y - 16 }], '#7cc35a', { seed: seed + 3, tear: 1.4 });
    // arms: one waving
    paper.tube([{ x: x - 10, y: y - 66 }, { x: x - 22, y: y - 50 }], 5, 4, '#b07040', { seed: seed + 4, tear: 0.3 });
    const wa = -1.2 + Math.sin(t * 9) * 0.5 * wave;
    paper.tube([{ x: x + 10, y: y - 66 }, { x: x + 10 + Math.cos(wa) * 24, y: y - 66 + Math.sin(wa) * 24 }], 5, 4, '#b07040', { seed: seed + 5, tear: 0.3 });
    paper.piece(circlePoly({ x: x + sway * 0.4, y: y - 84 }, 14, 16), '#b07040', { seed: seed + 6, tear: 0.4 });
    paper.inside(() => {
      // glitter bikini top
      paper.piece([{ x: x - 12, y: y - 66 }, { x: x + 12, y: y - 66 }, { x: x + 12, y: y - 58 }, { x: x - 12, y: y - 58 }], '#ff5fa8', { seed: seed + 7, tear: 0.3 });
      for (let s = 0; s < 4; s++) paper.piece(circlePoly({ x: x - 9 + s * 6, y: y - 62 }, 1.6, 5), '#fff3fb', { seed: seed + 8 + s, tear: 0 });
      paper.blob([{ x: x - 16 + sway * 0.4, y: y - 86 }, { x: x + sway * 0.4, y: y - 102 }, { x: x + 16 + sway * 0.4, y: y - 86 }, { x: x + 20 + sway, y: y - 60 }, { x: x - 18 + sway, y: y - 62 }], '#2a1410', { seed: seed + 12, tear: 0.6 });
      paper.piece(circlePoly({ x: x + sway * 0.4, y: y - 82 }, 10, 12), '#b07040', { seed: seed + 13, tear: 0.3 });
      paper.piece(circlePoly({ x: x - 4 + sway * 0.4, y: y - 84 }, 1.8, 6), '#140b1c', { seed: seed + 14, tear: 0 });
      paper.piece(circlePoly({ x: x + 4 + sway * 0.4, y: y - 84 }, 1.8, 6), '#140b1c', { seed: seed + 15, tear: 0 });
      paper.piece(circlePoly({ x: x + 12 + sway * 0.4, y: y - 96 }, 5, 8), '#ff5fa8', { seed: seed + 16, tear: 0.2 });
    });
  });
}


