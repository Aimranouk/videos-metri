import { Spring, noise1, type Paper, type V } from '../../src';
import { drawFace, ell, type Expr, type FaceStyle } from './face';

export const C = {
  cream: '#efe3c8',
  paper: '#f7efdc',
  red: '#d62e26',
  redDark: '#9e1d1a',
  ink: '#17161b',
  coal: '#2b2a31',
  grey: '#8d8a86',
  yellow: '#f3c22b',
  yellowDark: '#c9911a',
  brass: '#c98a2a',
  brassLight: '#e9b34c',
  brassDark: '#8a5a17',
  copper: '#b8692a',
  copperLight: '#dc8f45',
  violin: '#a83a22',
  violinLight: '#cf5d32',
  cork: '#c79a5c',
  corkLight: '#e0b97e',
  shaft: '#f8f2e4',
  tongue: '#e25a5a',
  cheek: '#ff6f7d',
};

const rotP = (p: V, a: number, o: V = { x: 0, y: 0 }): V => {
  const c = Math.cos(a), s = Math.sin(a), x = p.x - o.x, y = p.y - o.y;
  return { x: o.x + x * c - y * s, y: o.y + x * s + y * c };
};
const T = (pts: V[], at: V, a = 0, sx = 1, sy = 1): V[] => pts.map(p => rotP({ x: at.x + p.x * sx, y: at.y + p.y * sy }, a, at));

const sheetOpts = (lens: number, anchor: V, rim = '#fff6e0') => ({
  shadow: 12, anchor,
  rim: { color: rim, width: 4 * lens },
  shade: { color: 'rgba(20,10,20,0.32)', width: 12 * lens },
});

/** Shared performance state: springs driven by intents. */
export class Actor {
  readonly squash = new Spring({ x: 0, y: 0 }, 260, 12);
  readonly sway = new Spring({ x: 0, y: 0 }, 60, 5);
  shake = 0;
  expr: Expr = { look: { x: 0, y: 0 }, open: 1, mouth: 0, brow: 0, surprise: 0, blush: 0, smile: 0.3 };
  lens = 1;
  constructor(public at: V) {}
  kick(squash: number, sway = 0) { this.squash.vel.x += squash; this.sway.vel.x += sway; }
  step(dt: number) { this.squash.step({ x: 0, y: 0 }, dt); this.sway.step({ x: 0, y: 0 }, dt); }
  jitter(t: number, seed: number): V {
    return { x: noise1(t * 30, seed) * this.shake * 14, y: noise1(t * 30, seed + 9) * this.shake * 10 };
  }
}

const FACE_BASE: Omit<FaceStyle, 'skin' | 'lid'> = {
  ink: C.ink, white: '#fffaf0', tongue: C.tongue, cheek: C.cheek, gap: 44, eye: 30, mouthY: 70, mouthW: 46,
};

/** Tina, the triangle: a solid signal-yellow triangle hanging from a stand by a string. */
export class Triangle extends Actor {
  readonly face: FaceStyle = { ...FACE_BASE, skin: C.yellow, lid: C.yellowDark, lashes: true, gap: 40, eye: 29, mouthY: 64, mouthW: 40 };
  /** Where the string hangs from. */
  hook: V;
  beat = 0; // beater swing 0…1 (1 = hitting)
  ring = 0; // vibration after a hit
  constructor(at: V) { super(at); this.hook = { x: at.x, y: at.y - 250 }; }

  faceAt(t: number): V { const j = this.jitter(t, 11); return { x: this.at.x + j.x, y: this.at.y + 20 + j.y }; }

  angle(t: number): number { return this.sway.pos.x * 0.06 + Math.sin(t * 1.3) * 0.02 + Math.sin(t * 70) * this.ring * 0.02; }

  draw(paper: Paper, t: number): void {
    const j = this.jitter(t, 11), a = this.angle(t);
    const top = { x: this.at.x + j.x, y: this.at.y - 170 + j.y };
    const sq = 1 + this.squash.pos.x * 0.04;
    const S = 300;
    const tri = T([{ x: 0, y: 0 }, { x: S * 0.58, y: S }, { x: -S * 0.58, y: S }], top, a, 1 / sq, sq);
    const center = rotP({ x: top.x, y: top.y + S * 0.62 * sq }, a, top);
    // string
    paper.line([this.hook, { x: (this.hook.x + top.x) / 2 + Math.sin(t * 2) * 2, y: (this.hook.y + top.y) / 2 }, top], C.ink, 4 * this.lens + 1);
    paper.sheet(sheetOpts(this.lens, center), () => {
      paper.piece(tri, C.yellow, { seed: 301, tear: 1.6 });
      paper.inside(() => {
        // the bar: a lighter inner band and a darker inner edge
        const inner = T([{ x: 0, y: 40 }, { x: S * 0.58 - 46, y: S - 26 }, { x: -S * 0.58 + 46, y: S - 26 }], top, a, 1 / sq, sq);
        paper.piece(tri.map((p, i) => ({ x: (p.x * 3 + inner[i].x) / 4 - 6, y: (p.y * 3 + inner[i].y) / 4 - 6 })), '#ffdd62', { seed: 302, tear: 0.6 });
        paper.piece(inner, '#e8ae1d', { seed: 303, tear: 0.6 });
        paper.piece(T([{ x: 0, y: 58 }, { x: S * 0.58 - 66, y: S - 36 }, { x: -S * 0.58 + 66, y: S - 36 }], top, a, 1 / sq, sq), C.yellow, { seed: 304, tear: 0.6 });
        drawFace(paper, { x: center.x, y: center.y + 4 }, 1, this.expr, this.face, 310);
      });
    });
    // beater: a steel rod in a little ink hand
    const hand = { x: this.at.x + 200 + j.x, y: this.at.y + 70 - this.beat * 40 + j.y };
    const rodA = -0.9 + this.beat * 0.75;
    const rodEnd = { x: hand.x + Math.cos(Math.PI + rodA) * 150, y: hand.y + Math.sin(Math.PI + rodA) * 150 };
    paper.sheet({ shadow: 8 }, () => {
      paper.tube([hand, rodEnd], 12, 8, '#c9ccd2', { seed: 320, tear: 0.4 });
      paper.blob(ell(hand, 20, 18, 14), C.ink, { seed: 321, tear: 0.6 });
    });
  }
}

/** Valeria, the first violin. */
export class Violin extends Actor {
  readonly face: FaceStyle = { ...FACE_BASE, skin: C.violin, lid: '#7e2a18', lashes: true, gap: 46, eye: 30, mouthY: 72, mouthW: 44 };
  bow = 0; // bow sawing phase amount

  faceAt(t: number): V { const j = this.jitter(t, 21); return { x: this.at.x + j.x, y: this.at.y - 110 + j.y }; }

  draw(paper: Paper, t: number): void {
    const j = this.jitter(t, 21), a = this.sway.pos.x * 0.05;
    const c = { x: this.at.x + j.x, y: this.at.y + j.y };
    const sq = 1 + this.squash.pos.x * 0.05;
    const half: V[] = [{ x: 0, y: -205 }, { x: 92, y: -195 }, { x: 120, y: -145 }, { x: 108, y: -82 }, { x: 74, y: -38 }, { x: 78, y: 12 }, { x: 124, y: 62 }, { x: 140, y: 132 }, { x: 116, y: 188 }, { x: 0, y: 208 }];
    const body = T([...half, ...half.slice(1, -1).reverse().map(p => ({ x: -p.x, y: p.y }))], c, a, 1 / sq, sq);
    const P = (x: number, y: number) => T([{ x, y }], c, a, 1 / sq, sq)[0];
    // bow arm behind
    const saw = Math.sin(t * 9) * this.bow;
    const hand = P(205 + saw * 40, -10 + saw * 20);
    paper.sheet({ shadow: 8 }, () => {
      paper.tube([P(108, -20), P(170, -40), hand], 12, 10, C.ink, { seed: 401, tear: 0.4 });
      const bowA = -2.2 + saw * 0.25 + a;
      const b0 = { x: hand.x + Math.cos(bowA) * -110, y: hand.y + Math.sin(bowA) * -110 };
      const b1 = { x: hand.x + Math.cos(bowA) * 330, y: hand.y + Math.sin(bowA) * 330 };
      paper.tube([b0, b1], 10, 6, '#5a2c14', { seed: 402, tear: 0.3 });
      paper.line([{ x: b0.x + 10, y: b0.y + 12 }, { x: b1.x + 6, y: b1.y + 10 }], '#f2ead6', 3);
      paper.blob(ell(hand, 18, 17, 14), C.ink, { seed: 403, tear: 0.5 });
    });
    paper.sheet(sheetOpts(this.lens, c), () => {
      // neck + scroll
      paper.tube([P(0, -200), P(0, -390)], 40, 34, '#7a2c18', { seed: 404, tear: 0.6 });
      paper.blob(ell(P(0, -410), 30, 34, 18), '#7a2c18', { seed: 405, tear: 0.6 });
      paper.piece(body, C.violin, { seed: 406, tear: 1.4 });
      paper.inside(() => {
        paper.blob(T([{ x: -60, y: -185 }, { x: 70, y: -180 }, { x: 96, y: -120 }, { x: -20, y: -150 }], c, a, 1 / sq, sq), C.violinLight, { seed: 407, tear: 0.8 });
        paper.blob(T([{ x: -110, y: 80 }, { x: -60, y: 70 }, { x: -40, y: 170 }, { x: -96, y: 160 }], c, a, 1 / sq, sq), C.violinLight, { seed: 408, tear: 0.8 });
        // f-holes
        for (const s of [-1, 1]) paper.line([P(s * 52, 6), P(s * 62, 30), P(s * 50, 60), P(s * 60, 88)], C.ink, 7);
        // bridge, strings, tailpiece
        paper.piece([P(-40, 70), P(40, 70), P(32, 88), P(-32, 88)], '#f0dcb0', { seed: 409, tear: 0.4 });
        paper.blob([P(-26, 120), P(26, 120), P(18, 200), P(-18, 200)], C.ink, { seed: 410, tear: 0.4 });
        for (let k = -1.5; k <= 1.5; k++) paper.line([P(k * 7, 20), P(k * 9, 125)], '#f6ecd2', 2.2);
        drawFace(paper, P(0, -112), 1, this.expr, this.face, 420);
      });
      // scroll curl and pegs
      paper.inside(() => paper.line([P(10, -410), P(-8, -420), P(-12, -402), P(4, -396)], '#e0a070', 4));
    });
    // a black bow tie on the scroll (lazo)
    paper.sheet({ shadow: 6 }, () => {
      const k = P(0, -372);
      paper.blob([k, P(-56, -400), P(-62, -350)], C.ink, { seed: 430, tear: 0.6 });
      paper.blob([k, P(56, -400), P(62, -350)], C.ink, { seed: 431, tear: 0.6 });
      paper.blob(ell(k, 14, 14, 12), C.red, { seed: 432, tear: 0.4 });
    });
  }
}

/** Doña Tuba: a big brass body with a bell up top and round glasses. */
export class Tuba extends Actor {
  readonly face: FaceStyle = { ...FACE_BASE, skin: C.brass, lid: C.brassDark, glasses: true, gap: 52, eye: 26, mouthY: 78, mouthW: 50 };
  draw(paper: Paper, t: number): void {
    const j = this.jitter(t, 31), sq = 1 + this.squash.pos.x * 0.05, a = this.sway.pos.x * 0.04;
    const c = { x: this.at.x + j.x, y: this.at.y + j.y };
    const P = (x: number, y: number) => T([{ x, y }], c, a, 1 / sq, sq)[0];
    paper.sheet(sheetOpts(this.lens, c), () => {
      // bell: flared cup up and to the left
      paper.blob([P(-60, -150), P(-20, -170), P(-40, -260), P(-90, -330), P(-210, -330), P(-170, -270), P(-120, -200), P(-100, -140)], C.brass, { seed: 501, tear: 1 });
      paper.blob(ell(P(-150, -330), 64, 20, 22, a), C.brassLight, { seed: 502, tear: 0.6 });
      paper.blob(ell(c, 170, 185, 34), C.brass, { seed: 503, tear: 1.3 });
      // valves
      for (let k = 0; k < 3; k++) {
        paper.piece([P(150 + k * 4, -90 + k * 46), P(215, -96 + k * 46), P(215, -66 + k * 46), P(150 + k * 4, -60 + k * 46)], C.brassLight, { seed: 504 + k, tear: 0.5 });
        paper.blob(ell(P(222, -81 + k * 46), 14, 14, 12), '#f2e6c4', { seed: 508 + k, tear: 0.4 });
      }
      paper.inside(() => {
        paper.blob(ell(P(-150, -330), 52, 13, 22, a), C.brassDark, { seed: 511, tear: 0.4 });
        paper.blob([P(-120, -120), P(40, -170), P(110, -110), P(-20, -90)], C.brassLight, { seed: 512, tear: 0.8 });
        // coiled tubing lines
        const ring: V[] = ell(c, 130, 140, 30);
        paper.line([...ring.slice(4, 26)], C.brassDark, 9);
        drawFace(paper, P(0, -10), 1, this.expr, this.face, 520);
      });
    });
  }
  faceAt(t: number): V { const j = this.jitter(t, 31); return { x: this.at.x + j.x, y: this.at.y - 10 + j.y }; }
}

/** Rufo, the trombone: his face lives in the bell; the slide pumps as he talks. */
export class Trombone extends Actor {
  readonly face: FaceStyle = { ...FACE_BASE, skin: C.copper, lid: '#7a4012', moustache: true, gap: 40, eye: 27, mouthY: 70, mouthW: 46 };
  slide = 0;
  draw(paper: Paper, t: number): void {
    const j = this.jitter(t, 41), sq = 1 + this.squash.pos.x * 0.05, a = this.sway.pos.x * 0.04;
    const c = { x: this.at.x + j.x, y: this.at.y + j.y };
    const P = (x: number, y: number) => T([{ x, y }], c, a, 1 / sq, sq)[0];
    const s = this.slide * 90;
    // slide: two tubes going down-left with a U at the end
    paper.sheet({ shadow: 9, rim: { color: '#ffe7b8', width: 3 * this.lens } }, () => {
      paper.tube([P(-40, 60), P(-150 - s * 0.6, 230 + s)], 18, 18, C.copperLight, { seed: 601, tear: 0.4 });
      paper.tube([P(10, 100), P(-110 - s * 0.6, 270 + s)], 18, 18, C.copperLight, { seed: 602, tear: 0.4 });
      paper.tube([P(-150 - s * 0.6, 230 + s), P(-150 - s * 0.6, 270 + s), P(-110 - s * 0.6, 270 + s)], 18, 18, C.copperLight, { seed: 603, tear: 0.4 });
      paper.tube([P(-30, 40), P(-60, -150), P(-20, -210)], 16, 14, C.copperLight, { seed: 604, tear: 0.4 });
    });
    paper.sheet(sheetOpts(this.lens, c), () => {
      paper.blob(ell(c, 150, 150, 36), C.copper, { seed: 605, tear: 1.3 });
      paper.inside(() => {
        paper.blob(ell(P(0, 6), 122, 122, 32), '#9c561e', { seed: 606, tear: 0.6 });
        paper.blob(ell(P(-4, 2), 112, 112, 32), C.copper, { seed: 607, tear: 0.6 });
        paper.blob([P(-110, -60), P(-40, -118), P(20, -112), P(-70, -40)], C.copperLight, { seed: 608, tear: 0.6 });
        drawFace(paper, P(0, -20), 1, this.expr, this.face, 620);
      });
    });
  }
  faceAt(t: number): V { const j = this.jitter(t, 41); return { x: this.at.x + j.x, y: this.at.y - 20 + j.y }; }
}

/** The baton: a cork handle with a face and a long white shaft that points (and trembles). */
export class Baton extends Actor {
  readonly face: FaceStyle = { ...FACE_BASE, skin: C.cork, lid: '#93683a', gap: 30, eye: 21, mouthY: 50, mouthW: 30 };
  readonly aim = new Spring({ x: 2.3, y: 0 }, 70, 11);
  readonly place: Spring;
  tremble = 0;
  angleTarget = 2.3;
  placeTarget: V;
  constructor(at: V) { super(at); this.place = new Spring({ ...at }, 40, 10); this.placeTarget = { ...at }; }
  step(dt: number) { super.step(dt); this.aim.step({ x: this.angleTarget, y: 0 }, dt); this.place.step(this.placeTarget, dt); this.at = { ...this.place.pos }; }
  angle(t: number): number { return this.aim.pos.x + Math.sin(t * 46) * 0.035 * this.tremble + noise1(t * 9, 5) * 0.015 * this.tremble; }
  tip(t: number): V { const a = this.angle(t); return { x: this.at.x + Math.cos(a) * 470, y: this.at.y + Math.sin(a) * 470 }; }

  draw(paper: Paper, t: number): void {
    const j = this.jitter(t, 51), a = this.angle(t);
    const c = { x: this.at.x + j.x, y: this.at.y + j.y };
    const d = { x: Math.cos(a), y: Math.sin(a) }, n = { x: -d.y, y: d.x };
    const along = (u: number, w: number): V => ({ x: c.x + d.x * u + n.x * w, y: c.y + d.y * u + n.y * w });
    const sq = 1 + this.squash.pos.x * 0.05;
    paper.sheet(sheetOpts(this.lens, c), () => {
      // shaft from the cork's front to the tip
      paper.ribbon([along(60, 0), along(250, 0), along(470, 0)], u => 16 - u * 11, C.shaft, { seed: 701, tear: 0.4 });
      // cork handle: a pear, upright-ish so the face reads
      paper.blob(ell(c, 78 / sq, 92 * sq, 30), C.cork, { seed: 702, tear: 1.1 });
      paper.blob(ell(along(58, 0), 22, 22, 14), '#2a2422', { seed: 703, tear: 0.5 });
      paper.inside(() => {
        paper.blob(ell({ x: c.x - 26, y: c.y - 46 }, 34, 24, 16, -0.5), C.corkLight, { seed: 704, tear: 0.5 });
        for (let k = 0; k < 9; k++) {
          const p = { x: c.x + noise1(k * 3.1, 7) * 60, y: c.y + noise1(k * 2.3, 8) * 70 };
          paper.blob(ell(p, 3, 2.4, 8), '#9d7040', { seed: 710 + k, tear: 0.2 });
        }
        drawFace(paper, { x: c.x, y: c.y - 22 }, 1, this.expr, this.face, 720);
      });
    });
  }
  faceAt(t: number): V { const j = this.jitter(t, 51); return { x: this.at.x + j.x, y: this.at.y - 22 + j.y }; }
}
