import { type Paper, Spring, Strand, type V, type World, clamp, noise1 } from '../../src';
import { buttonEye, crossStitches, ellipsePts, feltMouth, stitch } from './felt';

/** What every toy can be asked to do this step; the scene resets it, then the timeline sets it. */
export interface Face {
  /** Mouth open 0…1 (talking). */
  talk: number;
  /** Lids 0 open … 1 shut. */
  shut: number;
  /** Shock: white felt rings around the buttons. */
  wide: number;
  look: V;
  /** Cheeks glow (love). */
  blush: number;
}
const face = (): Face => ({ talk: 0, shut: 0, wide: 0, look: { x: 0, y: 0 }, blush: 0 });

const rot = (p: V, a: number): V => ({ x: p.x * Math.cos(a) - p.y * Math.sin(a), y: p.x * Math.sin(a) + p.y * Math.cos(a) });

// ───────────────────────────── Pulpi: the felt octopus who tells everything ─────────────────────────────

const PULPI = { base: '#ff5f8f', dark: '#c93268', light: '#ffb3c9', rim: '#ffe0ea', sucker: '#ffd3df', clip: '#ffd23f' };

export class Pulpi {
  pos: V;
  home: V;
  mode: 'sit' | 'held' | 'fall' = 'sit';
  intent = { face: face(), hop: 0, lean: 0, flail: 0, held: null as V | null };
  readonly squash = new Spring({ x: 0, y: 0 }, 240, 11);
  private readonly tilt = new Spring({ x: 0, y: 0 }, 90, 9);
  private readonly follow: Spring;
  private vy = 0;
  private landed = false;
  readonly tentacles: Strand[] = [];

  constructor(world: World, home: V) {
    this.home = { ...home };
    this.pos = { ...home };
    this.follow = new Spring({ ...home }, 260, 18);
    const frame = () => {
      const sx = 1 + this.squash.pos.x * 0.35, sy = 1 - this.squash.pos.x * 0.35, a = this.tilt.pos.x, c = this.pos;
      return (p: V) => { const r = rot({ x: p.x * sx, y: p.y * sy }, a); return { x: c.x + r.x, y: c.y + r.y }; };
    };
    for (let k = 0; k < 6; k++) {
      const x0 = -55 + k * 22, side = x0 < 0 ? -1 : 1, out = Math.abs(x0) / 55;
      const rest: V[] = [];
      for (let i = 0; i < 7; i++) {
        const u = i / 6;
        rest.push({ x: x0 + side * (i * (6 + 16 * out)) + side * Math.sin(u * 3.2) * 6, y: 48 + i * (15 - 8 * out) - (u > 0.7 ? (u - 0.7) * 60 * out : 0) });
      }
      this.tentacles.push(new Strand(world, frame, rest, { hold: 260, drag: 0.02, bend: 0.5, gravity: 0.7, falloff: 0.55, mass: 0.05 }));
    }
  }

  consumeLanding(): boolean { const l = this.landed; this.landed = false; return l; }
  release(): void { this.mode = 'fall'; this.vy = (this.follow.vel.y || 0) * 0.3; }

  update(dt: number, t: number): void {
    const i = this.intent;
    if (this.mode === 'held' && i.held) {
      this.follow.step(i.held, dt);
      this.pos = { ...this.follow.pos };
    } else if (this.mode === 'fall') {
      this.vy += 2200 * dt;
      this.pos = { x: this.pos.x + (this.home.x - this.pos.x) * Math.min(1, dt * 3), y: this.pos.y + this.vy * dt };
      if (this.pos.y >= this.home.y) {
        this.pos.y = this.home.y;
        this.mode = 'sit';
        this.squash.vel.x += Math.min(9, this.vy / 140);
        this.follow.pos = { ...this.pos }; this.follow.vel = { x: 0, y: 0 };
        this.landed = true;
      }
    } else {
      const hop = i.hop > 0 ? Math.abs(Math.sin(t * 13)) * 26 * i.hop : 0;
      this.follow.step({ x: this.home.x + i.lean * 14, y: this.home.y - hop }, dt);
      this.pos = { ...this.follow.pos };
    }
    const sway = this.mode === 'held' ? clamp(this.follow.vel.x / 900, -0.5, 0.5) : 0;
    this.tilt.step({ x: i.lean * 0.18 + sway + Math.sin(t * 17) * 0.09 * i.flail, y: 0 }, dt);
    this.squash.step({ x: i.hop > 0 ? -0.05 : 0, y: 0 }, dt);
    if (i.flail > 0) for (const s of this.tentacles) s.strength = 1 - 0.6 * i.flail;
    else for (const s of this.tentacles) s.strength = this.mode === 'sit' ? 1 : 0.35;
  }

  private local(p: V): V {
    const sx = 1 + this.squash.pos.x * 0.35, sy = 1 - this.squash.pos.x * 0.35;
    const r = rot({ x: p.x * sx, y: p.y * sy }, this.tilt.pos.x);
    return { x: this.pos.x + r.x, y: this.pos.y + r.y };
  }

  draw(paper: Paper, _t: number, lens = 1): void {
    const L = (x: number, y: number) => this.local({ x, y });
    const f = this.intent.face;
    paper.sheet({ shadow: 10, rim: { color: PULPI.rim, width: 4 * lens }, shade: { color: 'rgba(90,10,50,0.35)', width: 12 * lens }, anchor: this.pos, texture: 0.4 }, () => {
      this.tentacles.forEach((s, k) => paper.ribbon(s.pts.map(p => ({ x: p.x, y: p.y })), u => 15 - 10 * u, k % 2 ? PULPI.base : PULPI.dark, { seed: 300 + k, tear: 1 }));
      const head = [L(0, -82), L(48, -70), L(76, -30), L(78, 14), L(62, 50), L(0, 60), L(-62, 50), L(-78, 14), L(-76, -30), L(-48, -70)];
      paper.blob(head, PULPI.base, { seed: 310, tear: 1.2 });
      // hair clip: a felt flower
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + 0.3, c = L(38 + Math.cos(a) * 15, -64 + Math.sin(a) * 15);
        paper.blob(ellipsePts(c, 12, 12, 8).slice(0, 8), PULPI.clip, { seed: 320 + k, tear: 0.6 });
      }
      paper.inside(() => {
        const ctx = paper.context;
        // top sheen and spots
        ctx.fillStyle = 'rgba(255,220,235,0.35)';
        ctx.beginPath(); const s = L(-20, -50); ctx.ellipse(s.x, s.y, 36, 18, -0.4 + this.tilt.pos.x, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = PULPI.light;
        for (const [x, y, r] of [[-50, -20, 8], [52, -10, 6], [-30, -66, 5], [58, 24, 5]]) { const c = L(x, y); ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.fill(); }
        // suckers along the tentacles
        ctx.fillStyle = PULPI.sucker;
        this.tentacles.forEach(s => s.pts.slice(2).forEach((p, j) => { ctx.beginPath(); ctx.arc(p.x, p.y + 4, 4.5 - j * 0.5, 0, Math.PI * 2); ctx.fill(); }));
        stitch(ctx, [L(-64, 38), L(-74, 0), L(-66, -40), L(-36, -70), L(0, -76), L(36, -70), L(66, -40), L(74, 0), L(64, 38)], '#ffe3ec', 2.6 * lens, 9);
        // the clip's center button
        const cc = L(38, -64);
        ctx.fillStyle = '#ff7a2f'; ctx.beginPath(); ctx.arc(cc.x, cc.y, 8, 0, Math.PI * 2); ctx.fill();
        // cheeks
        ctx.fillStyle = `rgba(255,60,110,${0.35 + 0.4 * f.blush})`;
        for (const x of [-46, 46]) { const c = L(x, 18); ctx.beginPath(); ctx.ellipse(c.x, c.y, 14, 8, 0, 0, Math.PI * 2); ctx.fill(); }
        const eye = { color: '#38d6e8', rim: '#0b6f86', lid: PULPI.base, shut: f.shut, look: f.look, thread: '#fff0f5', wide: f.wide, lashes: true };
        buttonEye(ctx, L(-26, -14), 17, eye);
        buttonEye(ctx, L(26, -14), 17, eye);
        feltMouth(ctx, L(0, 22), 30 + 8 * f.talk, f.talk, { line: '#7a1240', inside: '#4a0a28', tongue: '#ff8fae', smile: 0.6 });
      });
    });
  }
}

// ───────────────────────────── Teo: the patched-up teddy ─────────────────────────────

const TEO = { base: '#c98a4b', dark: '#8f5a2b', light: '#eec493', muzzle: '#f5dfb8', nose: '#3a2218', bow: '#35b4e8', rim: '#ffe1b8' };

export class Teo {
  readonly home: V;
  pos: V;
  intent = { face: face(), hop: 0, lean: 0, armL: 0.5, armR: 0.5 };
  private readonly squash = new Spring({ x: 0, y: 0 }, 240, 12);
  private readonly lean = new Spring({ x: 0, y: 0 }, 70, 10);
  private readonly arms = new Spring({ x: 0.5, y: 0.5 }, 110, 12);
  private readonly ears = new Spring({ x: 0, y: 0 }, 160, 6);

  constructor(home: V) { this.home = { ...home }; this.pos = { ...home }; }

  update(dt: number, t: number): void {
    const i = this.intent;
    const hop = i.hop > 0 ? Math.abs(Math.sin(t * 12)) * 22 * i.hop : 0;
    const prevY = this.pos.y;
    this.pos = { x: this.home.x, y: this.home.y - hop };
    this.ears.step({ x: 0, y: 0 }, dt);
    this.ears.vel.x += (this.pos.y - prevY) * 0.6;
    this.lean.step({ x: i.lean, y: 0 }, dt);
    this.arms.step({ x: i.armL, y: i.armR }, dt);
    this.squash.step({ x: 0, y: 0 }, dt);
  }

  kick(): void { this.squash.vel.x += 5; }

  draw(paper: Paper, lens = 1): void {
    const f = this.intent.face, a = this.lean.pos.x * 0.25, sq = this.squash.pos.x;
    const P = (x: number, y: number, head = false): V => {
      const p = head ? rot({ x, y: y + 60 }, a) : { x, y };
      return { x: this.pos.x + p.x * (1 + sq * 0.2), y: this.pos.y + (head ? p.y - 60 : p.y) * (1 - sq * 0.2) };
    };
    const arm = (side: number, raise: number): V[] => {
      // raise 0 = resting on the belly, 1 = paw at the cheek, 1.6 = both up in the air
      const sh = P(side * 52, 4);
      const ang = Math.PI / 2 + side * (0.5 - raise * 1.9);
      const len = 70 - Math.max(0, raise - 0.6) * 10;
      const el = { x: sh.x + Math.cos(ang) * len * 0.55, y: sh.y + Math.sin(ang) * len * 0.55 };
      const tipA = ang - side * Math.min(1, raise) * 0.9;
      return [sh, el, { x: el.x + Math.cos(tipA) * len * 0.5, y: el.y + Math.sin(tipA) * len * 0.5 }];
    };
    const armL = arm(-1, this.arms.pos.x), armR = arm(1, this.arms.pos.y);
    paper.sheet({ shadow: 10, rim: { color: TEO.rim, width: 4 * lens }, shade: { color: 'rgba(60,25,5,0.38)', width: 12 * lens }, anchor: this.home, texture: 0.45 }, () => {
      paper.blob(ellipsePts(P(0, 52), 74, 70, 10).slice(0, 10), TEO.base, { seed: 400, tear: 1.3 });
      for (const s of [-1, 1]) paper.blob(ellipsePts(P(s * 44, 112), 30, 22, 8).slice(0, 8), TEO.base, { seed: 401 + s, tear: 1 });
      for (const s of [-1, 1]) paper.blob(ellipsePts(P(s * 50, -116 + this.ears.pos.x * s * 0.2, true), 26, 25, 8).slice(0, 8), TEO.base, { seed: 404 + s, tear: 1 });
      paper.blob(ellipsePts(P(0, -60, true), 72, 64, 10).slice(0, 10), TEO.base, { seed: 407, tear: 1.3 });
      paper.tube(armL, 22, 20, TEO.base, { seed: 410, tear: 1 });
      paper.tube(armR, 22, 20, TEO.base, { seed: 411, tear: 1 });
      // bow tie
      const b = P(0, -6);
      paper.piece([{ x: b.x, y: b.y }, { x: b.x - 34, y: b.y - 18 }, { x: b.x - 38, y: b.y + 16 }], TEO.bow, { seed: 412, tear: 0.8 });
      paper.piece([{ x: b.x, y: b.y }, { x: b.x + 34, y: b.y - 18 }, { x: b.x + 38, y: b.y + 16 }], TEO.bow, { seed: 413, tear: 0.8 });
      paper.inside(() => {
        const ctx = paper.context;
        ctx.fillStyle = TEO.light;
        ctx.beginPath(); const bl = P(0, 62); ctx.ellipse(bl.x, bl.y, 44, 40, 0, 0, Math.PI * 2); ctx.fill();
        // a heart-shaped patch, stitched on
        const hp = P(20, 66);
        ctx.fillStyle = '#e84a6a';
        ctx.beginPath(); ctx.moveTo(hp.x, hp.y + 16); ctx.bezierCurveTo(hp.x - 26, hp.y, hp.x - 14, hp.y - 20, hp.x, hp.y - 8); ctx.bezierCurveTo(hp.x + 14, hp.y - 20, hp.x + 26, hp.y, hp.x, hp.y + 16); ctx.fill();
        stitch(ctx, [{ x: hp.x - 18, y: hp.y - 4 }, { x: hp.x, y: hp.y + 12 }, { x: hp.x + 18, y: hp.y - 4 }], '#fff2c9', 2.2 * lens, 6);
        for (const s of [-1, 1]) {
          const e = P(s * 50, -116 + this.ears.pos.x * s * 0.2, true);
          ctx.fillStyle = '#f0a0a0'; ctx.beginPath(); ctx.ellipse(e.x, e.y + 3, 13, 12, 0, 0, Math.PI * 2); ctx.fill();
          const ft = P(s * 44, 116);
          ctx.fillStyle = TEO.muzzle; ctx.beginPath(); ctx.ellipse(ft.x, ft.y, 17, 13, 0, 0, Math.PI * 2); ctx.fill();
        }
        stitch(ctx, [P(0, -122, true), P(0, -8, true)], TEO.dark, 2.4 * lens, 8);
        stitch(ctx, [P(0, 10), P(0, 118)], TEO.dark, 2.4 * lens, 8);
        const m = P(0, -36, true);
        ctx.fillStyle = TEO.muzzle; ctx.beginPath(); ctx.ellipse(m.x, m.y, 36, 27, a, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = TEO.nose; ctx.beginPath(); ctx.ellipse(m.x, m.y - 11, 13, 9, a, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.ellipse(m.x - 4, m.y - 14, 4, 2.5, 0, 0, Math.PI * 2); ctx.fill();
        feltMouth(ctx, P(0, -20, true), 24 + 8 * f.talk, f.talk, { line: TEO.nose, inside: '#3a1408', tongue: '#e86d6d', smile: 0.4 });
        ctx.fillStyle = `rgba(230,90,80,${0.2 + 0.4 * f.blush})`;
        for (const s of [-1, 1]) { const c = P(s * 48, -40, true); ctx.beginPath(); ctx.ellipse(c.x, c.y, 12, 7, 0, 0, Math.PI * 2); ctx.fill(); }
        const eye = { color: '#2d2a33', rim: '#08070c', lid: TEO.base, shut: f.shut, look: f.look, thread: '#d9c9a8', wide: f.wide };
        buttonEye(ctx, P(-26, -72, true), 14, eye);
        buttonEye(ctx, P(26, -72, true), 14, eye);
        // bow tie dots and knot
        ctx.fillStyle = '#fff'; for (const [x, y] of [[-24, -10], [-28, 4], [24, -10], [28, 4]]) { ctx.beginPath(); ctx.arc(b.x + x, b.y + y, 3.2, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = '#1e86b8'; ctx.beginPath(); ctx.arc(b.x, b.y, 9, 0, Math.PI * 2); ctx.fill();
        // paw pads at the arm tips
        for (const arm2 of [armL, armR]) { const p = arm2[2]; ctx.fillStyle = TEO.muzzle; ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, Math.PI * 2); ctx.fill(); }
      });
    });
  }
}

// ───────────────────────────── Margarita: the veteran giraffe, sewn to the floor ─────────────────────────────

const MAR = { base: '#f4c04a', dark: '#c98d22', light: '#ffe39a', spot: '#b0612b', hoof: '#5a3420', gold: '#d9a93b', rim: '#fff0c2' };

export class Margarita {
  readonly base: V;
  intent = { face: face(), head: { x: 0, y: 0 }, tug: 0, tilt: 0 };
  private readonly headS: Spring;
  private readonly tiltS = new Spring({ x: 0, y: 0 }, 60, 9);
  private readonly tug = new Spring({ x: 0, y: 0 }, 300, 10);
  readonly rest: V;

  constructor(base: V) {
    this.base = { ...base };
    this.rest = { x: base.x - 70, y: base.y - 420 };
    this.headS = new Spring({ ...this.rest }, 50, 11);
  }

  get head(): V { return this.headS.pos; }

  update(dt: number, t: number): void {
    const i = this.intent;
    this.headS.step({ x: this.rest.x + i.head.x + Math.sin(t * 0.9) * 4, y: this.rest.y + i.head.y + Math.sin(t * 1.3) * 3 }, dt);
    this.tiltS.step({ x: i.tilt, y: 0 }, dt);
    this.tug.step({ x: i.tug, y: 0 }, dt);
  }

  draw(paper: Paper, _t: number, lens = 1): void {
    const f = this.intent.face, H = this.headS.pos, a = this.tiltS.pos.x;
    const lift = this.tug.pos.x * 14;
    const B = { x: this.base.x, y: this.base.y - lift };
    const n0 = { x: B.x - 26, y: B.y - 60 };
    const ctrl = { x: (n0.x + H.x) / 2 + 40, y: (n0.y + H.y) / 2 + 30 };
    const neck: V[] = [];
    for (let k = 0; k <= 8; k++) { const u = k / 8; neck.push({ x: (1 - u) ** 2 * n0.x + 2 * (1 - u) * u * ctrl.x + u * u * H.x, y: (1 - u) ** 2 * n0.y + 2 * (1 - u) * u * ctrl.y + u * u * (H.y + 20) }); }
    const Hd = (x: number, y: number): V => { const r = rot({ x, y }, a); return { x: H.x + r.x, y: H.y + r.y }; };
    paper.sheet({ shadow: 11, rim: { color: MAR.rim, width: 4 * lens }, shade: { color: 'rgba(110,60,0,0.35)', width: 13 * lens }, anchor: this.base, texture: 0.42 }, () => {
      // mane behind the neck
      paper.ribbon(neck.slice(1, 8).map(p => ({ x: p.x + 26, y: p.y + 4 })), u => 12 + 4 * Math.sin(u * 9), MAR.spot, { seed: 500, tear: 1.4 });
      paper.blob([{ x: B.x - 92, y: B.y + 50 }, { x: B.x - 96, y: B.y - 10 }, { x: B.x - 50, y: B.y - 62 }, { x: B.x + 30, y: B.y - 64 }, { x: B.x + 88, y: B.y - 30 }, { x: B.x + 96, y: B.y + 50 }], MAR.base, { seed: 501, tear: 1.3 });
      paper.ribbon(neck, u => 34 - 12 * u, MAR.base, { seed: 502, tear: 1.2 });
      // tail
      paper.ribbon([{ x: B.x + 88, y: B.y + 10 }, { x: B.x + 112, y: B.y + 22 }, { x: B.x + 124, y: B.y + 46 }], u => 6 - 2 * u, MAR.base, { seed: 503, tear: 0.8 });
      paper.blob(ellipsePts({ x: B.x + 126, y: B.y + 52 }, 10, 12, 8).slice(0, 8), MAR.spot, { seed: 504, tear: 1.5 });
      // folded front legs with hooves
      for (const [dx, s] of [[-58, 505], [-8, 506]] as const) {
        paper.tube([{ x: B.x + dx, y: B.y + 10 }, { x: B.x + dx - 6, y: B.y + 38 }, { x: B.x + dx + 10, y: B.y + 52 }], 18, 16, MAR.base, { seed: s, tear: 1 });
        paper.blob(ellipsePts({ x: B.x + dx + 16, y: B.y + 54 }, 15, 10, 8).slice(0, 8), MAR.hoof, { seed: s + 10, tear: 0.8 });
      }
      // ears, ossicones, head
      paper.ribbon([Hd(30, -22), Hd(58, -38), Hd(74, -32)], u => 12 * Math.sin(Math.PI * (0.15 + 0.85 * u)) + 2, MAR.base, { seed: 507, tear: 0.8 });
      paper.ribbon([Hd(-30, -20), Hd(-52, -40), Hd(-64, -36)], u => 11 * Math.sin(Math.PI * (0.15 + 0.85 * u)) + 2, MAR.base, { seed: 508, tear: 0.8 });
      for (const [x, s] of [[-12, 509], [14, 510]] as const) {
        paper.tube([Hd(x, -30), Hd(x + 2, -62)], 9, 7, MAR.base, { seed: s, tear: 0.6 });
        paper.blob(ellipsePts(Hd(x + 2, -66), 11, 10, 8).slice(0, 8), MAR.spot, { seed: s + 10, tear: 0.8 });
      }
      paper.blob([Hd(-46, -26), Hd(0, -40), Hd(44, -24), Hd(48, 12), Hd(28, 38), Hd(-6, 64), Hd(-34, 66), Hd(-52, 40)], MAR.base, { seed: 511, tear: 1.2 });
      paper.inside(() => {
        const ctx = paper.context;
        ctx.fillStyle = MAR.spot;
        const spots: V[] = [];
        for (let k = 1; k < 8; k++) spots.push({ x: neck[k].x + (k % 2 ? -10 : 9), y: neck[k].y + 2 });
        spots.push({ x: B.x - 50, y: B.y - 20 }, { x: B.x + 6, y: B.y - 36 }, { x: B.x + 56, y: B.y - 8 }, { x: B.x - 10, y: B.y + 22 }, { x: B.x + 52, y: B.y + 34 }, { x: B.x - 70, y: B.y + 26 });
        spots.forEach((s, k) => {
          ctx.beginPath();
          for (let j = 0; j < 6; j++) {
            const aa = (j / 6) * Math.PI * 2, r = (k < 7 ? 11 : 17) * (0.75 + 0.35 * noise1(k * 7 + j, 3));
            const p = { x: s.x + Math.cos(aa) * r, y: s.y + Math.sin(aa) * r * 0.8 };
            j ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
          }
          ctx.closePath(); ctx.fill();
        });
        // muzzle
        const mz = Hd(-20, 46);
        ctx.fillStyle = MAR.light; ctx.beginPath(); ctx.ellipse(mz.x, mz.y, 34, 22, a - 0.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#7a4a1c';
        for (const x of [-34, -8]) { const c = Hd(x, 40); ctx.beginPath(); ctx.ellipse(c.x, c.y, 4, 2.6, a, 0, Math.PI * 2); ctx.fill(); }
        // inner ears
        ctx.fillStyle = '#f19c8a';
        for (const [x, y] of [[58, -34], [-50, -34]]) { const c = Hd(x, y); ctx.beginPath(); ctx.ellipse(c.x, c.y, 8, 4, a + (x > 0 ? -0.4 : 0.4), 0, Math.PI * 2); ctx.fill(); }
        stitch(ctx, neck.slice(1, 8).map(p => ({ x: p.x - 16, y: p.y })), '#fff3cf', 2.4 * lens, 8);
        stitch(ctx, ellipsePts({ x: B.x, y: B.y }, 82, 44, 20, Math.PI * 1.05, Math.PI * 1.95), '#fff3cf', 2.4 * lens, 8);
        ctx.fillStyle = `rgba(255,80,110,${0.25 + 0.55 * f.blush})`;
        for (const x of [-42, 30]) { const c = Hd(x, 18); ctx.beginPath(); ctx.ellipse(c.x, c.y, 12, 7, a, 0, Math.PI * 2); ctx.fill(); }
        const eye = { color: '#7a4a2a', rim: '#2e1608', lid: MAR.base, shut: f.shut, look: f.look, thread: '#ffe9b0', wide: f.wide, lashes: true };
        const e1 = Hd(-26, -2), e2 = Hd(16, -4);
        buttonEye(ctx, e1, 12, eye);
        buttonEye(ctx, e2, 12, eye);
        feltMouth(ctx, Hd(-20, 58), 22 + 6 * f.talk, f.talk * 0.8, { line: '#6a3a14', inside: '#3a1408', tongue: '#e8798a', smile: 0.5 });
        // reading glasses
        ctx.strokeStyle = MAR.gold; ctx.lineWidth = 3.2 * lens;
        for (const e of [e1, e2]) { ctx.beginPath(); ctx.arc(e.x, e.y, 19, 0, Math.PI * 2); ctx.stroke(); }
        ctx.beginPath(); ctx.moveTo(e1.x + 19, e1.y); ctx.lineTo(e2.x - 19, e2.y); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.18)'; for (const e of [e1, e2]) { ctx.beginPath(); ctx.arc(e.x, e.y, 18, 0, Math.PI * 2); ctx.fill(); }
      });
    });
    // the thread that sews her down: big red X stitches across her base onto the floor
    crossStitches(paper.context, { x: B.x - 86, y: this.base.y + 58 }, { x: B.x + 96, y: this.base.y + 58 }, 6, 22, '#e8213f');
    const ctx = paper.context;
    ctx.save();
    ctx.strokeStyle = '#e8213f'; ctx.lineWidth = 2.5;
    for (let k = 0; k < 6; k++) {
      const x = B.x - 86 + (k + 0.5) * (182 / 6);
      ctx.beginPath(); ctx.moveTo(x, this.base.y + 60); ctx.lineTo(x, B.y + 50); ctx.stroke();
    }
    ctx.restore();
  }
}

// ───────────────────────────── Gustavo: the claw ─────────────────────────────

const CHROME = { base: '#c7d1de', dark: '#6b7890', light: '#f4f8ff', rim: '#ffffff' };

export class Claw {
  readonly railY: number;
  carriage: number;
  length: number;
  private readonly car: Spring;
  private readonly len: Spring;
  private angle = 0;
  private omega = 0;
  private readonly openS = new Spring({ x: 0.15, y: 0 }, 160, 14);
  intent = { x: 0, length: 0, open: 0.15, eyes: 0, blink: 0, wobble: 0 };
  /** World point under the claw where something held hangs. */
  holdPoint: V = { x: 0, y: 0 };

  constructor(x: number, railY: number, length: number) {
    this.railY = railY;
    this.carriage = x;
    this.length = length;
    this.car = new Spring({ x, y: 0 }, 70, 14);
    this.len = new Spring({ x: length, y: 0 }, 60, 13);
    this.intent.x = x; this.intent.length = length;
  }

  get hub(): V { return { x: this.carriage + Math.sin(this.angle) * this.length, y: this.railY + 30 + Math.cos(this.angle) * this.length }; }
  get open(): number { return this.openS.pos.x; }
  get speed(): number { return Math.abs(this.car.vel.x) + Math.abs(this.len.vel.x); }

  update(dt: number, t: number): void {
    const prevV = this.car.vel.x;
    this.car.step({ x: this.intent.x, y: 0 }, dt);
    this.len.step({ x: this.intent.length, y: 0 }, dt);
    const acc = (this.car.vel.x - prevV) / dt;
    this.carriage = this.car.pos.x;
    this.length = this.len.pos.x;
    // a pendulum: the hub swings behind the carriage's acceleration
    const g = 1400, L = Math.max(60, this.length);
    const alpha = -(g / L) * Math.sin(this.angle) - 0.35 * (acc / L) * Math.cos(this.angle) - 1.6 * this.omega + this.intent.wobble * Math.sin(t * 2.1) * 0.6;
    this.omega += alpha * dt;
    this.angle += this.omega * dt;
    this.openS.step({ x: this.intent.open, y: 0 }, dt);
    const h = this.hub;
    this.holdPoint = { x: h.x - Math.sin(this.angle) * 0, y: h.y + 108 };
  }

  private fingers(): { left: V[]; right: V[]; mid: V[] } {
    const h = this.hub, a = this.angle, o = this.openS.pos.x;
    const R = (x: number, y: number): V => { const r = rot({ x, y }, -a); return { x: h.x + r.x, y: h.y + r.y }; };
    const side = (s: number): V[] => {
      const d1 = Math.PI / 2 - s * (0.35 + 0.75 * o);
      const p0 = { x: s * 18, y: 26 };
      const p1 = { x: p0.x + Math.cos(d1) * 62, y: p0.y + Math.sin(d1) * 62 };
      const d2 = d1 + s * (1.05 - 0.45 * o);
      const p2 = { x: p1.x + Math.cos(d2) * 56, y: p1.y + Math.sin(d2) * 56 };
      const d3 = d2 + s * 0.8;
      const p3 = { x: p2.x + Math.cos(d3) * 14, y: p2.y + Math.sin(d3) * 14 };
      return [R(p0.x, p0.y), R(p1.x, p1.y), R(p2.x, p2.y), R(p3.x, p3.y)];
    };
    const mid = [R(0, 30), R(0, 30 + 52 + 10 * o), R(-4, 30 + 92 + 6 * o)];
    return { left: side(-1), right: side(1), mid };
  }

  /** The rail, carriage and cable: behind the toys. */
  drawRig(paper: Paper, x0: number, x1: number): void {
    const ctx = paper.context, h = this.hub, y = this.railY;
    paper.sheet({ shadow: 6, rim: { color: '#fff', width: 2 }, texture: 0.1 }, () => {
      paper.piece([{ x: x0, y: y - 9 }, { x: x1, y: y - 9 }, { x: x1, y: y + 9 }, { x: x0, y: y + 9 }], CHROME.dark, { seed: 600, tear: 0.4 });
      paper.piece([{ x: this.carriage - 48, y: y - 22 }, { x: this.carriage + 48, y: y - 22 }, { x: this.carriage + 42, y: y + 30 }, { x: this.carriage - 42, y: y + 30 }], '#2a2f45', { seed: 601, tear: 0.5 });
      paper.inside(() => {
        const g = ctx.createLinearGradient(0, y - 9, 0, y + 9);
        g.addColorStop(0, '#f4f8ff'); g.addColorStop(0.5, '#8a96ad'); g.addColorStop(1, '#3c4458');
        ctx.fillStyle = g; ctx.fillRect(x0, y - 8, x1 - x0, 16);
        ctx.fillStyle = '#ffd23f';
        ctx.fillRect(this.carriage - 40, y + 6, 80, 6);
        for (const dx of [-30, 30]) { ctx.fillStyle = '#11131c'; ctx.beginPath(); ctx.arc(this.carriage + dx, y - 12, 7, 0, Math.PI * 2); ctx.fill(); }
      });
    });
    ctx.save();
    ctx.strokeStyle = '#1c2030'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(this.carriage, y + 30); ctx.lineTo(h.x, h.y - 20); ctx.stroke();
    ctx.strokeStyle = 'rgba(220,230,255,0.6)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(this.carriage - 1.5, y + 30); ctx.lineTo(h.x - 1.5, h.y - 20); ctx.stroke();
    ctx.restore();
  }

  /** The back finger (behind whatever is held). */
  drawBack(paper: Paper, lens = 1): void {
    const { mid } = this.fingers();
    paper.sheet({ shadow: 5, rim: { color: CHROME.rim, width: 2 * lens }, shade: { color: 'rgba(20,25,50,0.45)', width: 6 * lens }, texture: 0.08 }, () => {
      paper.tube(mid, 11, 8, '#8995ab', { seed: 610, tear: 0.4 });
    });
  }

  /** Hub and the two side fingers (in front of whatever is held). */
  drawFront(paper: Paper, _t: number, lens = 1): void {
    const { left, right } = this.fingers(), h = this.hub, a = this.angle;
    const R = (x: number, y: number): V => { const r = rot({ x, y }, -a); return { x: h.x + r.x, y: h.y + r.y }; };
    paper.sheet({ shadow: 9, rim: { color: CHROME.rim, width: 3 * lens }, shade: { color: 'rgba(20,25,50,0.5)', width: 9 * lens }, texture: 0.08 }, () => {
      paper.tube(left, 13, 9, CHROME.base, { seed: 611, tear: 0.4 });
      paper.tube(right, 13, 9, CHROME.base, { seed: 612, tear: 0.4 });
      paper.blob([R(-40, 26), R(-38, -6), R(-22, -30), R(0, -38), R(22, -30), R(38, -6), R(40, 26), R(0, 34)], CHROME.base, { seed: 613, tear: 0.5 });
      paper.inside(() => {
        const ctx = paper.context;
        const g = ctx.createLinearGradient(h.x - 40, h.y - 38, h.x + 40, h.y + 30);
        g.addColorStop(0, 'rgba(255,255,255,0.7)'); g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(30,40,70,0.35)');
        ctx.fillStyle = g; ctx.fillRect(h.x - 70, h.y - 60, 140, 200);
        // the band where his eyes live
        const b0 = R(-40, 2), b1 = R(40, 2);
        ctx.strokeStyle = '#2a2f45'; ctx.lineWidth = 20; ctx.lineCap = 'butt';
        ctx.beginPath(); ctx.moveTo(b0.x, b0.y); ctx.lineTo(b1.x, b1.y); ctx.stroke();
        const on = this.intent.eyes, open = 1 - this.intent.blink;
        for (const s of [-1, 1]) {
          const e = R(s * 15, 2);
          if (on > 0.02) {
            const gl = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, 22);
            gl.addColorStop(0, `rgba(255,220,120,${0.8 * on})`); gl.addColorStop(1, 'rgba(255,160,60,0)');
            ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(e.x, e.y, 22, 0, Math.PI * 2); ctx.fill();
          }
          ctx.fillStyle = on > 0.02 ? `rgb(${Math.round(90 + 165 * on)},${Math.round(40 + 180 * on)},${Math.round(30 + 60 * on)})` : '#40121a';
          ctx.beginPath(); ctx.ellipse(e.x, e.y, 6.5, 6.5 * Math.max(0.12, open), -a, 0, Math.PI * 2); ctx.fill();
        }
        // rivets
        ctx.fillStyle = '#5b667d';
        for (const x of [-30, 30]) { const r = R(x, 20); ctx.beginPath(); ctx.arc(r.x, r.y, 3, 0, Math.PI * 2); ctx.fill(); }
      });
    });
  }
}
