import { type Paper, type Pt, type V, type World, Spring, Strand, circlePoly, clamp } from '../../src';
import { type Frame, ellipse, stroke, arc } from './dolls';

const PORCELAIN = '#f3efe6', COBALT = '#2747a0', COBALT_L = '#5d7fd0';

/** A glazed porcelain shepherd on a round base: the shelf's gossip. */
export class Shepherd {
  readonly tilt = new Spring({ x: 0, y: 0 }, 90, 9);
  readonly hop = new Spring({ x: 0, y: 0 }, 240, 13);
  mouth = 0;
  blink = 0;
  /** 0 … 1: hand raised to the mouth to whisper. */
  whisper = 0;
  look = 0;
  lens = 1;

  constructor(public x: number, public floor: number) {}

  update(dt: number, lean: number): void {
    this.tilt.step({ x: lean, y: 0 }, dt);
    this.hop.step({ x: 0, y: 0 }, dt);
    if (this.hop.pos.y > 0) { this.hop.pos.y = 0; this.hop.vel.y = Math.min(0, this.hop.vel.y); }
  }

  private frame(): Frame {
    const a = this.tilt.pos.x, c = Math.cos(a), s = Math.sin(a), ox = this.x, oy = this.floor + Math.min(0, this.hop.pos.y);
    return p => ({ x: ox + p.x * c - p.y * s, y: oy + p.x * s + p.y * c });
  }

  draw(paper: Paper): void {
    const f = this.frame(), k = this.lens;
    const rim = { color: 'rgba(255,255,255,0.95)', width: 4 * k }, shade = { color: 'rgba(40,50,90,0.35)', width: 16 * k };
    // crook behind the body
    paper.sheet({ shadow: 8, rim, shade: { color: 'rgba(40,30,10,0.4)', width: 5 * k } }, () => {
      paper.tube([{ x: 92, y: -14 }, { x: 96, y: -200 }, { x: 98, y: -380 }].map(f), 9, 8, '#c99a52', { seed: 401 });
      paper.ribbon([{ x: 98, y: -380 }, { x: 104, y: -420 }, { x: 132, y: -430 }, { x: 146, y: -404 }, { x: 134, y: -384 }].map(f), () => 8, '#c99a52', { seed: 402 });
    });
    paper.sheet({ shadow: 12, rim, shade, anchor: { x: this.x, y: this.floor } }, () => {
      // base
      paper.blob(circlePoly({ x: 0, y: -14 }, 26, 24, 105).map(f), PORCELAIN, { seed: 410, tear: 0.8 });
      // robe
      paper.blob([{ x: -82, y: -30 }, { x: -70, y: -120 }, { x: -50, y: -220 }, { x: -34, y: -250 }, { x: 34, y: -250 }, { x: 52, y: -220 }, { x: 72, y: -120 }, { x: 84, y: -30 }, { x: 0, y: -22 }].map(f), PORCELAIN, { seed: 411, tear: 0.8 });
      // head
      paper.blob(circlePoly({ x: 0, y: -296 }, 48, 26, 44).map(f), PORCELAIN, { seed: 412, tear: 0.6 });
      // hat
      paper.blob(circlePoly({ x: 0, y: -330 }, 14, 26, 88).map(f), PORCELAIN, { seed: 413, tear: 0.6 });
      paper.blob([{ x: -40, y: -334 }, { x: -34, y: -372 }, { x: 0, y: -386 }, { x: 34, y: -372 }, { x: 40, y: -334 }].map(f), PORCELAIN, { seed: 414, tear: 0.6 });
      // near arm holding the crook
      paper.tube([{ x: 30, y: -238 }, { x: 64, y: -190 }, { x: 92, y: -200 }].map(f), 26, 20, PORCELAIN, { seed: 415, tear: 0.5 });
      // whisper arm: hand to the mouth
      const w = clamp(this.whisper);
      const hand = { x: -40 + w * 30, y: -150 - w * 120 }, elbow = { x: -70 + w * 10, y: -190 + w * 10 };
      paper.tube([{ x: -30, y: -238 }, elbow, hand].map(f), 26, 20, PORCELAIN, { seed: 416, tear: 0.5 });
      paper.blob(circlePoly(hand, 15, 14).map(f), '#f7e3d2', { seed: 417, tear: 0.4 });
      paper.inside(() => { const ctx = paper.context;
        // cobalt glaze painting
        paper.piece([{ x: -120, y: -10 }, { x: 120, y: -10 }, { x: 120, y: -24 }, { x: -120, y: -24 }].map(f), COBALT, { seed: 420, tear: 0.6 });
        paper.piece([{ x: -100, y: -40 }, { x: 100, y: -40 }, { x: 100, y: -56 }, { x: -100, y: -56 }].map(f), COBALT, { seed: 421, tear: 0.8 });
        for (let i = 0; i < 6; i++) {
          const y = -80 - i * 26, half = 76 - i * 7;
          for (let j = -2; j <= 2; j++) {
            const c = { x: j * half * 0.4 + (i % 2) * 12, y };
            paper.blob(circlePoly(c, 6, 8).map(f), COBALT_L, { seed: 430 + i * 5 + j, tear: 0.2 });
          }
        }
        paper.piece([{ x: -40, y: -232 }, { x: 40, y: -232 }, { x: 36, y: -252 }, { x: -36, y: -252 }].map(f), COBALT, { seed: 422, tear: 0.5 });
        paper.piece([{ x: -40, y: -336 }, { x: 40, y: -336 }, { x: 38, y: -350 }, { x: -38, y: -350 }].map(f), COBALT, { seed: 423, tear: 0.5 });
        // face
        paper.blob(circlePoly({ x: 0, y: -292 }, 40, 24, 38).map(f), '#f9e6d8', { seed: 424, tear: 0.4 });
        paper.layer(0.5, () => { for (const sx of [-1, 1]) paper.blob(circlePoly({ x: sx * 22, y: -280 }, 8, 12).map(f), '#ef7d8a', { seed: 425 + sx, tear: 0.2, edge: false, texture: 0 }); });
        for (const sx of [-1, 1]) {
          const c = { x: sx * 15 + this.look * 4, y: -298 };
          const open = clamp(1 - this.blink, 0.1, 1);
          ellipse(ctx, f, c, 6.5, 7.5 * open, COBALT);
          if (open > 0.4) ellipse(ctx, f, { x: c.x - 2, y: c.y - 3 }, 2, 2, '#fff');
          stroke(ctx, [f({ x: sx * 9, y: -312 }), f({ x: sx * 21, y: -316 })], '#6a4a2a', 3 * k);
        }
        const m = clamp(this.mouth);
        if (m < 0.1) stroke(ctx, [f({ x: -9, y: -274 }), f({ x: 0, y: -270 }), f({ x: 9, y: -274 })], '#b0303a', 3 * k);
        else ellipse(ctx, f, { x: 0, y: -272 }, 7 + m * 2, 3 + m * 7, '#6a1420');
        // glaze highlight streaks
        paper.layer(0.7, () => { const ctx = paper.context;
          stroke(ctx, [f({ x: -50, y: -200 }), f({ x: -60, y: -120 }), f({ x: -66, y: -60 })], 'rgba(255,255,255,0.9)', 7 * k);
          stroke(ctx, [f({ x: -24, y: -322 }), f({ x: -32, y: -300 })], 'rgba(255,255,255,0.9)', 5 * k);
        }, 'screen');
      });
    });
  }
}

/** A sleeping house cat on the top shelf with its tail over the edge. */
export class Cat {
  readonly tail: Strand;
  readonly ear = new Spring({ x: 0, y: 0 }, 300, 8);
  /** 0 asleep … 1 eyes wide open. */
  awake = 0;
  breath = 0;

  constructor(world: World, readonly x: number, readonly floor: number, readonly edge: V) {
    const rest: V[] = [];
    for (let i = 0; i < 12; i++) rest.push({ x: edge.x - i * 2, y: edge.y + i * 22 });
    this.tail = new Strand(world, () => p => p, rest, { hold: 30, drag: 0.04, bend: 0.4, gravity: 0.6, falloff: 0.9 });
  }

  flick(power: number): void {
    this.ear.vel.x += 9 * power;
    this.tail.pts.forEach((p: Pt, i) => { p.px -= power * 1.4 * i; });
  }

  update(dt: number, t: number): void {
    this.ear.step({ x: 0, y: 0 }, dt);
    this.breath = Math.sin(t * 2.2);
  }

  draw(paper: Paper): void {
    const x = this.x, y = this.floor, b = this.breath * 3;
    const fur = '#3d3446', furL = '#5b5068';
    paper.sheet({ shadow: 10, rim: { color: 'rgba(255,214,140,0.8)', width: 3 }, shade: { color: 'rgba(5,0,10,0.4)', width: 12 } }, () => {
      paper.ribbon(this.tail.pts.map(p => ({ x: p.x, y: p.y })), u => 15 - u * 6, fur, { seed: 501, tear: 1 });
      paper.blob([{ x: x - 150, y: y - 4 }, { x: x - 140, y: y - 70 - b }, { x: x - 40, y: y - 108 - b }, { x: x + 60, y: y - 96 - b }, { x: x + 120, y: y - 50 }, { x: x + 112, y: y - 4 }].map(p => p), fur, { seed: 502, tear: 1.4 });
      // head resting on paws
      const hx = x + 118, hy = y - 46;
      paper.blob(circlePoly({ x: hx, y: hy }, 40, 22, 50), fur, { seed: 503, tear: 1 });
      const e = this.ear.pos.x;
      paper.blob([{ x: hx - 38, y: hy - 22 }, { x: hx - 30 - e * 4, y: hy - 70 + Math.abs(e) * 6 }, { x: hx - 6, y: hy - 36 }], fur, { seed: 504, tear: 0.6 });
      paper.blob([{ x: hx + 8, y: hy - 38 }, { x: hx + 32, y: hy - 72 }, { x: hx + 44, y: hy - 22 }], fur, { seed: 505, tear: 0.6 });
      paper.inside(() => { const ctx = paper.context;
        for (let i = 0; i < 4; i++) stroke(ctx, [{ x: x - 100 + i * 50, y: y - 90 - b }, { x: x - 92 + i * 50, y: y - 50 }], furL, 9);
        paper.blob([{ x: hx - 30, y: hy - 30 }, { x: hx - 26, y: hy - 60 }, { x: hx - 12, y: hy - 36 }], '#c98a9a', { seed: 506, tear: 0.3 });
        const a = this.awake;
        for (const sx of [-1, 1]) {
          const c = { x: hx + sx * 18, y: hy - 6 };
          if (a < 0.2) arc(ctx, p => p, c, 9, '#151018', 3, false);
          else {
            ellipse(ctx, p => p, c, 10, 10 * a, '#f2c230');
            ellipse(ctx, p => p, c, 2.4, 9 * a, '#120c08');
            ellipse(ctx, p => p, { x: c.x - 3, y: c.y - 3 }, 1.8, 1.8, '#fff');
          }
        }
        ellipse(ctx, p => p, { x: hx, y: hy + 10 }, 5, 3.5, '#d98898');
        for (const sx of [-1, 1]) for (let j = 0; j < 2; j++) stroke(ctx, [{ x: hx + sx * 14, y: hy + 14 + j * 5 }, { x: hx + sx * 44, y: hy + 10 + j * 9 }], 'rgba(230,220,240,0.6)', 1.5);
      });
    });
  }
}

/** The runaways: the smallest doll and a tin soldier, sliding down a strand of wool. */
export function drawRunaways(paper: Paper, at: V, angle: number, wave: number): void {
  const ctx = paper.context;
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(angle);
  ctx.scale(1.7, 1.7);
  // tiny doll (hanging below the grip, left)
  paper.sheet({ shadow: 8, rim: { color: 'rgba(255,230,170,0.9)', width: 2.5 } }, () => {
    paper.blob([{ x: -46, y: 20 }, { x: -62, y: 60 }, { x: -60, y: 100 }, { x: -20, y: 100 }, { x: -18, y: 60 }, { x: -32, y: 20 }], '#e0302a', { seed: 601, tear: 0.6 });
    paper.blob(circlePoly({ x: -40, y: 26 }, 18, 16, 17), '#e0302a', { seed: 602, tear: 0.5 });
    paper.tube([{ x: -36, y: 40 }, { x: -18, y: 14 }, { x: -6, y: -2 }], 7, 6, '#e0302a', { seed: 603 });
    paper.inside(() => { const ctx = paper.context;
      ellipse(ctx, f => f, { x: -40, y: 28 }, 10, 10, '#f8dcc4');
      ellipse(ctx, f => f, { x: -44, y: 27 }, 2, 2.3, '#201010');
      ellipse(ctx, f => f, { x: -36, y: 27 }, 2, 2.3, '#201010');
      ellipse(ctx, f => f, { x: -40, y: 33 }, 2.4, 1.6, '#b01030');
      ellipse(ctx, f => f, { x: -40, y: 75 }, 12, 12, '#f5cf4a');
    });
  });
  // tin soldier (right), one arm on the wool, the other waving
  paper.sheet({ shadow: 8, rim: { color: 'rgba(255,240,200,0.9)', width: 2.5 } }, () => {
    paper.piece([{ x: 14, y: 30 }, { x: 44, y: 30 }, { x: 46, y: 96 }, { x: 12, y: 96 }], '#c8202e', { seed: 610, tear: 0.4 });
    paper.piece([{ x: 14, y: 96 }, { x: 28, y: 96 }, { x: 28, y: 140 }, { x: 14, y: 140 }], '#22305a', { seed: 611, tear: 0.4 });
    paper.piece([{ x: 32, y: 96 }, { x: 46, y: 96 }, { x: 46, y: 140 }, { x: 32, y: 140 }], '#22305a', { seed: 612, tear: 0.4 });
    paper.blob(circlePoly({ x: 29, y: 18 }, 14, 16, 13), '#f2d2b6', { seed: 613, tear: 0.4 });
    paper.piece([{ x: 16, y: 10 }, { x: 42, y: 10 }, { x: 40, y: -30 }, { x: 18, y: -30 }], '#1a1a22', { seed: 614, tear: 0.4 });
    paper.tube([{ x: 18, y: 38 }, { x: 8, y: 16 }, { x: 2, y: -4 }], 8, 7, '#c8202e', { seed: 615 });
    paper.tube([{ x: 44, y: 38 }, { x: 62, y: 20 }, { x: 70 + wave * 8, y: -6 }], 8, 7, '#c8202e', { seed: 616 });
    paper.inside(() => { const ctx = paper.context;
      ellipse(ctx, p => p, { x: 25, y: 18 }, 1.8, 2.2, '#101010');
      ellipse(ctx, p => p, { x: 33, y: 18 }, 1.8, 2.2, '#101010');
      stroke(ctx, [{ x: 24, y: 25 }, { x: 29, y: 27 }, { x: 34, y: 25 }], '#7a1a1a', 1.6);
      stroke(ctx, [{ x: 14, y: 60 }, { x: 46, y: 60 }], '#f1c64a', 4);
      stroke(ctx, [{ x: 14, y: 40 }, { x: 44, y: 90 }], '#f6f0e6', 4);
    });
  });
  ctx.restore();
}
