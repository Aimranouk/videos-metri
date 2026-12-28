import { type Paper, type V, Spring, hash, noise1, smoothClosed, tubePoly, smooth } from '../../src';
import { LEAD, darken, ellipse, glass, lead, lighten, mottle, pathOf } from './glass';

export type Kind = 'abeja' | 'mosca' | 'reina' | 'zangano';
export type Pose = 'idle' | 'talk' | 'shout' | 'whisper' | 'point' | 'shock' | 'smug' | 'count' | 'sad' | 'cower' | 'proud';
export type Brow = 'flat' | 'angry' | 'worried' | 'up';

export interface BichoSpec {
  name: string;
  kind: Kind;
  x: number;
  ground: number;
  scale: number;
  seed: number;
  body: string;
  band: string;
  head: string;
  limb: string;
  iris: string;
}

/** What the scene asks of the character this step. */
export interface Intent {
  pose: Pose;
  /** −1 / +1: which side to whisper, point or lean toward. */
  dir: number;
  talking: boolean;
  shouting: boolean;
  /** World point to look at; null looks at the camera. */
  look: V | null;
  brow: Brow;
  /** Upper lid (0 open … 1 closed). */
  lid: number;
  /** Wing buzz 0…1. */
  buzz: number;
  /** Turn the head to look over a shoulder (−1 … 1). */
  turn: number;
}

const REST: Intent = { pose: 'idle', dir: 1, talking: false, shouting: false, look: null, brow: 'flat', lid: 0, buzz: 0, turn: 0 };

/**
 * A stained-glass insect seen from the front: one leaded sheet for legs, body and head, glass wings
 * behind, arms in front. Life comes from springs: lean, squash, head tilt, hands and antenna tips.
 */
export class Bicho {
  readonly intent: Intent = { ...REST };
  private readonly lean = new Spring({ x: 0, y: 0 }, 60, 9);
  private readonly squash = new Spring({ x: 0, y: 0 }, 220, 11);
  private readonly tilt = new Spring({ x: 0, y: 0 }, 90, 10);
  private readonly turnS = new Spring({ x: 0, y: 0 }, 80, 12);
  private readonly hands: Spring[];
  private readonly tips: Spring[];
  private readonly lookS = new Spring({ x: 0, y: 0 }, 160, 18);
  private wasTalking = false;
  private t = 0;
  /** Reina only: 0 painted bee … 1 wasp revealed; honey on the head from this time. */
  reveal = 0;
  honeyAt = Infinity;
  shake = 0;

  constructor(readonly s: BichoSpec) {
    this.hands = [-1, 1].map(side => new Spring(this.handTarget(side), 90, 11));
    this.tips = [-1, 1].map(side => new Spring(this.tipRest(side), 70, 7));
  }

  rest(): void { Object.assign(this.intent, REST); }

  // ---------- geometry (local: origin at the feet, +y down, facing camera) ----------

  private get headR(): number { return this.s.kind === 'reina' ? 70 : this.s.kind === 'zangano' ? 90 : this.s.kind === 'mosca' ? 80 : 80; }
  private get headY(): number { return this.s.kind === 'reina' ? -455 : this.s.kind === 'zangano' ? -365 : -360; }
  private get neckY(): number { return this.s.kind === 'reina' ? -390 : -290; }
  private get shoulder(): V { return this.s.kind === 'reina' ? { x: 58, y: -345 } : { x: 78, y: -250 }; }
  private get mouth(): V { return { x: 0, y: this.headY + this.headR * 0.46 }; }

  private handTarget(side: number): V {
    const i = this.intent, sh = this.shoulder, t = this.t, d = i.dir, m = this.mouth;
    const k = this.s.kind === 'reina' ? 0.9 : 1;
    switch (i.pose) {
      case 'talk': return { x: side * (sh.x + 70), y: sh.y + 40 + Math.sin(t * 6 + side + this.s.seed) * 26 };
      case 'shout': return { x: side * (sh.x + 80), y: sh.y - 120 * k + Math.sin(t * 15 + side) * 14 };
      case 'whisper': return side === d ? { x: d * 52, y: m.y + 8 } : { x: side * (sh.x + 22), y: sh.y + 125 };
      case 'point': return side === d ? { x: d * (sh.x + 170), y: sh.y - 30 } : { x: side * (sh.x + 30), y: sh.y + 95 };
      case 'shock': return { x: side * 62, y: m.y - 8 };
      case 'smug': return side === d ? { x: d * 34, y: m.y + 18 } : { x: side * (sh.x + 38), y: sh.y + 105 };
      case 'count': return { x: side * 58 + Math.sin(t * 5) * 4, y: sh.y - 18 };
      case 'sad': return { x: side * (sh.x + 4), y: sh.y + 150 };
      case 'cower': return { x: side * 46, y: this.headY - this.headR * 0.7 };
      case 'proud': return { x: side * (sh.x + 34), y: sh.y + 100 };
      default: return { x: side * (sh.x + 24), y: sh.y + 128 + Math.sin(t * 2 + side) * 4 };
    }
  }

  private tipRest(side: number): V {
    const hy = this.headY - this.headR * 0.8;
    if (this.s.kind === 'mosca') return { x: side * 34, y: hy - 38 };
    if (this.s.kind === 'reina') return { x: side * 62, y: hy - 120 };
    return { x: side * 58, y: hy - 92 };
  }

  update(dt: number, t: number): void {
    this.t = t;
    const i = this.intent;
    if (i.talking && !this.wasTalking) this.squash.vel.x -= i.shouting ? 4.5 : 2;
    this.wasTalking = i.talking;
    const leanT = i.pose === 'whisper' ? i.dir * 0.11 : i.pose === 'point' ? i.dir * 0.05 : i.pose === 'cower' ? 0 : i.pose === 'proud' ? -0.02 : 0;
    this.lean.step({ x: leanT + Math.sin(t * 1.7 + this.s.seed) * 0.012, y: 0 }, dt);
    const sqT = (i.pose === 'cower' ? 0.1 : i.pose === 'sad' ? 0.05 : i.shouting ? -0.05 : 0) + Math.sin(t * 2.3 + this.s.seed) * 0.012;
    this.squash.step({ x: sqT, y: 0 }, dt);
    const tiltT = i.pose === 'whisper' ? i.dir * 0.16 : i.pose === 'smug' ? -i.dir * 0.12 : i.pose === 'sad' ? 0.1 : i.talking ? Math.sin(t * 3.1 + this.s.seed) * 0.06 : 0;
    this.tilt.step({ x: tiltT, y: 0 }, dt);
    this.turnS.step({ x: i.turn, y: 0 }, dt);
    this.hands.forEach((h, k) => h.step(this.handTarget(k ? 1 : -1), dt));
    this.tips.forEach((h, k) => {
      const side = k ? 1 : -1, r = this.tipRest(side), droop = i.pose === 'sad' ? 1 : 0;
      h.step({ x: r.x + side * droop * 30 - this.lean.pos.x * 160, y: r.y + droop * 70 }, dt);
    });
    // where the pupils point, in head space (−1…1)
    let lx = 0, ly = 0;
    if (i.look) {
      const head = this.world({ x: 0, y: this.headY });
      const dx = i.look.x - head.x, dy = i.look.y - head.y, d = Math.hypot(dx, dy) || 1;
      lx = dx / d; ly = (dy / d) * 0.6;
    }
    if (Math.abs(i.turn) > 0.05) lx = i.turn;
    this.lookS.step({ x: lx, y: ly }, dt);
    this.shake = i.shouting ? 1 : Math.max(0, this.shake - dt * 4);
  }

  /** Body space → world. */
  world(p: V): V {
    const s = this.s.scale, a = this.lean.pos.x, sq = this.squash.pos.x;
    const sx = s * (1 + sq * 0.5), sy = s * (1 - sq);
    const jx = this.shake * noise1(this.t * 40, this.s.seed) * 5, jy = this.shake * noise1(this.t * 37, this.s.seed + 9) * 3;
    const x = p.x * sx, y = p.y * sy, c = Math.cos(a), n = Math.sin(a);
    return { x: this.s.x + x * c - y * n + jx, y: this.s.ground + x * n + y * c + jy };
  }

  /** Head space (same as body, but tilted around the neck) → world. */
  private head(p: V): V {
    const a = this.tilt.pos.x, n = this.neckY, c = Math.cos(a), sn = Math.sin(a);
    const dx = p.x, dy = p.y - n;
    return this.world({ x: dx * c - dy * sn, y: n + dx * sn + dy * c });
  }

  headCenter(): V { return this.head({ x: 0, y: this.headY }); }
  wingTip(side: number): V { return this.world(this.wingShape(side, this.t)[0].tip); }

  private W(pts: V[]): V[] { return pts.map(p => this.world(p)); }
  private Hd(pts: V[]): V[] { return pts.map(p => this.head(p)); }

  // ---------- drawing ----------

  private wingShape(side: number, t: number): { pts: V[]; tip: V; base: V; veins: V[][] }[] {
    const i = this.intent, sh = this.shoulder;
    const buzzing = i.buzz > 0.5;
    const rate = buzzing ? 46 : 7, amp = buzzing ? 0.22 : 0.07;
    const base = { x: side * (sh.x * 0.6), y: sh.y - 12 };
    const specs = this.s.kind === 'mosca' ? [{ len: 190, w: 72, a: 0.82 }] : this.s.kind === 'reina' ? [{ len: 175, w: 54, a: 0.5 }, { len: 125, w: 40, a: 1.05 }] : [{ len: 160, w: 64, a: 0.55 }, { len: 112, w: 46, a: 1.15 }];
    return specs.map((sp, k) => {
      const a = sp.a + Math.sin(t * rate + k * 0.7 + (side > 0 ? 0 : 0.4)) * amp;
      const dir = { x: side * Math.sin(a), y: -Math.cos(a) };
      const c = { x: base.x + dir.x * sp.len * 0.5, y: base.y + dir.y * sp.len * 0.5 };
      const rot = Math.atan2(dir.y, dir.x);
      const raw = ellipse(c, sp.len * 0.52, sp.w * 0.5, 24, rot).map((p, j) => {
        // teardrop: narrower at the base
        const u = Math.cos((j / 24) * Math.PI * 2);
        const pinch = u < 0 ? 1 + u * 0.35 : 1;
        return { x: c.x + (p.x - c.x) * (u < 0 ? 1 : 1), y: c.y + (p.y - c.y) * pinch };
      });
      const tip = { x: base.x + dir.x * sp.len, y: base.y + dir.y * sp.len };
      const nrm = { x: -dir.y, y: dir.x };
      const veins = [0.35, 0.65].map(u => [base, { x: base.x + dir.x * sp.len * (0.3 + u * 0.4) + nrm.x * sp.w * (u - 0.5) * 0.6, y: base.y + dir.y * sp.len * (0.3 + u * 0.4) + nrm.y * sp.w * (u - 0.5) * 0.6 }, { x: base.x + dir.x * sp.len * 0.92 + nrm.x * sp.w * (u - 0.5) * 0.7, y: base.y + dir.y * sp.len * 0.92 + nrm.y * sp.w * (u - 0.5) * 0.7 }]);
      return { pts: raw, tip, base, veins };
    });
  }

  private drawWings(paper: Paper, t: number, lw: number): void {
    const ctx = paper.context;
    for (const side of [-1, 1]) {
      for (const w of this.wingShape(side, t)) {
        const pts = this.W(w.pts), c = this.world({ x: (w.base.x + w.tip.x) / 2, y: (w.base.y + w.tip.y) / 2 });
        ctx.save();
        ctx.globalAlpha = this.intent.buzz > 0.5 ? 0.55 : 0.78;
        const g = ctx.createLinearGradient(c.x - 80, c.y - 80, c.x + 80, c.y + 80);
        g.addColorStop(0, '#eafcff'); g.addColorStop(0.5, '#a9e3f2'); g.addColorStop(1, '#b9a6ea');
        ctx.fillStyle = g;
        ctx.fill(pathOf(smoothClosed(pts, 4)));
        ctx.restore();
        for (const v of w.veins) lead(ctx, smooth(this.W(v), 4), lw * 0.45, false, false);
        lead(ctx, pts, lw * 0.8);
      }
      if (this.s.kind === 'mosca') { // halteres: the fly's tiny knobs where hind wings should be
        const b = this.world({ x: side * 40, y: this.shoulder.y + 40 }), e = this.world({ x: side * 70, y: this.shoulder.y + 62 });
        lead(ctx, [b, e], lw * 0.5, false, false);
        ctx.fillStyle = '#d9c0ff'; ctx.beginPath(); ctx.arc(e.x, e.y, 9 * this.s.scale, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = LEAD; ctx.lineWidth = lw * 0.45; ctx.stroke();
      }
    }
  }

  private torsoParts(): V[][] {
    if (this.s.kind === 'reina') {
      return [
        ellipse({ x: 0, y: -335 }, 64, 58, 26),
        [{ x: -14, y: -282 }, { x: 14, y: -282 }, { x: 10, y: -250 }, { x: -10, y: -250 }],
        [{ x: 0, y: -262 }, { x: 52, y: -248 }, { x: 74, y: -190 }, { x: 64, y: -120 }, { x: 34, y: -72 }, { x: 0, y: -46 }, { x: -34, y: -72 }, { x: -64, y: -120 }, { x: -74, y: -190 }, { x: -52, y: -248 }],
      ];
    }
    const z = this.s.kind === 'zangano' ? 1.12 : this.s.kind === 'mosca' ? 0.9 : 1;
    return [[{ x: 0, y: -292 }, { x: 70 * z, y: -270 }, { x: 104 * z, y: -200 }, { x: 108 * z, y: -130 }, { x: 84 * z, y: -78 }, { x: 0, y: -58 }, { x: -84 * z, y: -78 }, { x: -108 * z, y: -130 }, { x: -104 * z, y: -200 }, { x: -70 * z, y: -270 }]];
  }

  private legs(): V[][] {
    const r = this.s.kind === 'reina';
    return [-1, 1].map(side => r
      ? [{ x: side * 30, y: -95 }, { x: side * 50, y: -45 }, { x: side * 48, y: 0 }]
      : [{ x: side * 42, y: -90 }, { x: side * 50, y: -40 }, { x: side * 46, y: 0 }]);
  }

  private bodySheet(paper: Paper, body: string, band: string, head: string, wasp: boolean, lw: number): void {
    const ctx = () => paper.context;
    const parts = this.torsoParts();
    const hc = { x: 0, y: this.headY }, R = this.headR;
    paper.sheet({ shadow: 14, texture: 0.22, edge: false, rim: { color: 'rgba(255,244,200,0.55)', width: 5 }, shade: { color: 'rgba(40,12,0,0.28)', width: 16 } }, () => {
      for (const [k, l] of this.legs().entries()) paper.piece(tubePoly(smooth(this.W(l), 5), u => (15 - u * 4) * this.s.scale), this.s.limb, { seed: this.s.seed * 10 + k, tear: 0.5 });
      for (const side of [-1, 1]) paper.piece(this.W(ellipse({ x: side * 54, y: -4 }, 26, 11, 16)), this.s.limb, { seed: this.s.seed * 10 + 5 + side, tear: 0.5 });
      parts.forEach((p, k) => {
        const w = this.W(p), c = this.world({ x: 0, y: k === 0 && parts.length > 1 ? -335 : -175 });
        paper.piece(smoothClosed(w, 5), glass(ctx(), c, 130 * this.s.scale, body, 0.4), { seed: this.s.seed * 10 + 20 + k, tear: 0.6 });
      });
      // neck fuzz collar (bees) or smooth neck (wasp)
      const collar = this.s.kind === 'reina' ? 46 : 66;
      if (!wasp) for (let k = 0; k < 9; k++) {
        const a = Math.PI * (0.1 + (k / 8) * 0.8);
        paper.piece(this.W(ellipse({ x: Math.cos(a) * collar, y: this.neckY + 10 - Math.sin(a) * 14 }, 20, 16, 12)), lighten(body, 0.35), { seed: this.s.seed * 10 + 40 + k, tear: 1.2 });
      }
      const hp = this.Hd(ellipse(hc, R * (this.s.kind === 'mosca' ? 1.08 : 1), R * 0.94, 30));
      paper.piece(smoothClosed(hp, 5), glass(ctx(), this.head(hc), R * this.s.scale, head, 0.5), { seed: this.s.seed * 10 + 60, tear: 0.6 });

      paper.inside(() => {
        const g = ctx();
        // stripes
        const bands = this.s.kind === 'reina' ? [-235, -180, -125] : this.s.kind === 'zangano' ? [-215, -150, -95] : [-220, -160, -100];
        for (const [k, y] of bands.entries()) {
          const th = this.s.kind === 'reina' ? 26 : 30;
          const top: V[] = [], bot: V[] = [];
          for (let x = -130; x <= 130; x += 10) {
            const curve = 16 * (1 - (x / 130) ** 2);
            const chev = wasp ? Math.max(0, 22 - Math.abs(x) * 0.6) : 0;
            top.push({ x, y: y + curve - th / 2 }); bot.unshift({ x, y: y + curve + th / 2 + chev });
          }
          const pts = this.W([...top, ...bot]);
          g.fillStyle = band;
          g.fill(pathOf(pts));
          if (!wasp) mottle(g, this.world({ x: 0, y }), 90 * this.s.scale, this.s.seed + k, 3);
        }
        if (wasp) { // wasp thorax spots and face mark
          for (const side of [-1, 1]) { g.fillStyle = '#ffe11a'; g.fill(pathOf(this.W(ellipse({ x: side * 30, y: -330 }, 12, 20, 12)))); }
          g.fillStyle = band;
          g.fill(pathOf(this.Hd([{ x: -10, y: hc.y - R * 0.95 }, { x: 10, y: hc.y - R * 0.95 }, { x: 18, y: hc.y - 10 }, { x: 0, y: hc.y + 14 }, { x: -18, y: hc.y - 10 }])));
        } else {
          mottle(g, this.world({ x: 0, y: -175 }), 110 * this.s.scale, this.s.seed + 9, 6);
          // blush
          for (const side of [-1, 1]) {
            const c = this.head({ x: side * R * 0.55, y: hc.y + R * 0.3 });
            const rg = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, 22 * this.s.scale);
            rg.addColorStop(0, 'rgba(255,90,110,0.45)'); rg.addColorStop(1, 'rgba(255,90,110,0)');
            g.fillStyle = rg; g.fillRect(c.x - 30 * this.s.scale, c.y - 30 * this.s.scale, 60 * this.s.scale, 60 * this.s.scale);
          }
        }
        mottle(g, this.head(hc), R * this.s.scale, this.s.seed + 77, 4);
      });
    });
    // lead
    const g = paper.context;
    parts.forEach(p => lead(g, this.W(p), lw));
    const torso = pathOf(smoothClosed(this.W(parts[parts.length - 1]), 5));
    const bands = this.s.kind === 'reina' ? [-235, -180, -125] : this.s.kind === 'zangano' ? [-215, -150, -95] : [-220, -160, -100];
    g.save(); g.clip(torso);
    for (const y of bands) for (const e of [-1, 1]) {
      const th = this.s.kind === 'reina' ? 26 : 30, pts: V[] = [];
      for (let x = -130; x <= 130; x += 10) pts.push({ x, y: y + 16 * (1 - (x / 130) ** 2) + e * th / 2 + (wasp && e > 0 ? Math.max(0, 22 - Math.abs(x) * 0.6) : 0) });
      lead(g, this.W(pts), lw * 0.55, false, false);
    }
    g.restore();
    lead(g, this.Hd(ellipse(hc, R * (this.s.kind === 'mosca' ? 1.08 : 1), R * 0.94, 30)), lw);
    for (const l of this.legs()) lead(g, this.W(l), lw * 0.4, false, false);
  }

  draw(paper: Paper, t: number, zoom: number): void {
    const ctx = paper.context, lw = 7 * this.s.scale * Math.pow(zoom, -0.3);
    const hc = { x: 0, y: this.headY }, R = this.headR;
    this.drawWings(paper, t, lw);
    if (this.s.kind === 'reina') this.drawCape(ctx, lw);

    if (this.s.kind === 'reina') {
      this.bodySheet(paper, '#ffd51c', '#17120c', '#ffd51c', true, lw);
      if (this.reveal < 1) {
        // the pollen paint, sliding down from the head
        const line = -560 + this.reveal * 600;
        const top: V[] = [];
        for (let x = -220; x <= 220; x += 12) {
          const drip = Math.max(0, Math.sin(x * 0.09 + 1.3)) ** 6 * 70 * Math.min(1, this.reveal * 4) + noise1(x * 0.05, 4) * 8;
          top.push({ x, y: line + drip });
        }
        const region = this.W([...top, { x: 220, y: 60 }, { x: -220, y: 60 }]);
        paper.clip(region, () => this.bodySheet(paper, '#d7902c', '#5a3214', '#c98530', false, lw));
      }
    } else {
      this.bodySheet(paper, this.s.body, this.s.band, this.s.head, false, lw);
    }

    if (this.s.kind === 'zangano') this.drawPlasters(ctx, lw);
    if (this.s.kind === 'reina' && this.reveal > 0) this.drawPuddle(ctx, lw);
    this.drawFace(ctx, t, hc, R, lw);
    this.drawAntennae(ctx, lw);
    if (this.s.kind === 'abeja') this.drawGlasses(ctx, hc, R, lw);
    if (this.s.kind === 'reina') { this.drawHoney(ctx, t, hc, R, lw); this.drawCrown(ctx, t, hc, R, lw); }
    this.drawArms(paper, lw);
  }

  private drawCape(ctx: CanvasRenderingContext2D, lw: number): void {
    const sway = Math.sin(this.t * 1.3) * 6;
    const pts = this.W([{ x: -60, y: -390 }, { x: 60, y: -390 }, { x: 150 + sway, y: -150 }, { x: 175 + sway, y: 6 }, { x: 60, y: 14 }, { x: -60, y: 14 }, { x: -175 + sway, y: 6 }, { x: -150 + sway, y: -150 }]);
    const c = this.world({ x: 0, y: -200 });
    ctx.fillStyle = glass(ctx, c, 220 * this.s.scale, '#7b1f8f', 0.35);
    ctx.fill(pathOf(smoothClosed(pts, 4)));
    lead(ctx, pts, lw);
    // ermine trim
    const trim = this.W([{ x: -175 + sway, y: 6 }, { x: 175 + sway, y: 6 }]);
    ctx.save(); ctx.strokeStyle = '#fff6e6'; ctx.lineWidth = 26 * this.s.scale; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(trim[0].x, trim[0].y - 8); ctx.lineTo(trim[1].x, trim[1].y - 8); ctx.stroke();
    ctx.fillStyle = LEAD;
    for (let k = -3; k <= 3; k++) { const p = this.world({ x: k * 48 + sway, y: -2 }); ctx.fillRect(p.x - 3, p.y - 7, 6, 12); }
    ctx.restore();
  }

  private drawPuddle(ctx: CanvasRenderingContext2D, lw: number): void {
    const u = Math.min(1, this.reveal * 1.3);
    const c = { x: this.s.x, y: this.s.ground + 6 }, rx = 40 + 120 * u, ry = 8 + 12 * u;
    const pts = ellipse(c, rx * this.s.scale, ry * this.s.scale, 24);
    ctx.fillStyle = glass(ctx, c, rx * this.s.scale, '#c98530', 0.4);
    ctx.fill(pathOf(pts));
    lead(ctx, pts, lw * 0.6);
  }

  private drawPlasters(ctx: CanvasRenderingContext2D, lw: number): void {
    for (const [k, p] of ([[-50, -200, 0.5], [30, -150, -0.4], [60, -235, 0.9]] as const).entries()) {
      for (const r of [p[2], p[2] + Math.PI / 2]) {
        const pts = this.W(ellipse({ x: p[0], y: p[1] }, 26, 9, 4, r).map((q, j) => ({ x: q.x + (j % 2 ? 0 : 0), y: q.y })));
        const box = this.W([[-26, -9], [26, -9], [26, 9], [-26, 9]].map(([x, y]) => ({ x: p[0] + x * Math.cos(r) - y * Math.sin(r), y: p[1] + x * Math.sin(r) + y * Math.cos(r) })));
        void pts;
        ctx.fillStyle = '#f6d6b4'; ctx.fill(pathOf(box));
        lead(ctx, box, lw * 0.4, true, false);
      }
      const c = this.world({ x: p[0], y: p[1] });
      ctx.fillStyle = '#e8a37f'; ctx.fillRect(c.x - 5, c.y - 5, 10, 10);
      void k;
    }
  }

  private drawFace(ctx: CanvasRenderingContext2D, t: number, hc: V, R: number, lw: number): void {
    const i = this.intent, kind = this.s.kind, s = this.s.scale;
    const L = this.lookS.pos;
    void R;
    const blinkCycle = (t + hash(this.s.seed) * 4) % 3.7;
    const blink = blinkCycle < 0.12 ? 1 : 0;
    const wasp = kind === 'reina' && this.reveal > 0.55;
    const eyes = kind === 'mosca' ? { dx: 38, rx: 36, ry: 44, dy: -10 } : kind === 'reina' ? { dx: 28, rx: 20, ry: 25, dy: -4 } : kind === 'zangano' ? { dx: 36, rx: 30, ry: 36, dy: -10 } : { dx: 30, rx: 23, ry: 28, dy: -6 };
    const turnShift = this.turnS.pos.x * 14;
    for (const side of [-1, 1]) {
      const ec = { x: hc.x + side * eyes.dx + turnShift, y: hc.y + eyes.dy };
      const pts = this.Hd(ellipse(ec, eyes.rx, eyes.ry, 22));
      const wc = this.head(ec);
      if (kind === 'mosca') ctx.fillStyle = glass(ctx, wc, eyes.rx * s, '#d2332b', 0.5);
      else ctx.fillStyle = glass(ctx, wc, eyes.rx * s, wasp ? '#fff3a8' : '#fffbe8', 0.2);
      ctx.fill(pathOf(smoothClosed(pts, 4)));
      if (kind === 'mosca') { // facets
        ctx.save(); ctx.clip(pathOf(pts)); ctx.strokeStyle = 'rgba(80,8,8,0.35)'; ctx.lineWidth = 1.5;
        for (let gx = -3; gx <= 3; gx++) for (let gy = -3; gy <= 3; gy++) {
          const q = this.head({ x: ec.x + gx * 13 + (gy % 2) * 6.5, y: ec.y + gy * 11 });
          ctx.beginPath(); ctx.arc(q.x, q.y, 6 * s, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      }
      // iris + pupil
      const pr = kind === 'mosca' ? 15 : eyes.rx * 0.62;
      const pc = this.head({ x: ec.x + L.x * eyes.rx * 0.42, y: ec.y + L.y * eyes.ry * 0.4 + 3 });
      if (kind !== 'mosca') {
        ctx.fillStyle = glass(ctx, pc, pr * s, wasp ? '#3c3a08' : this.s.iris, 0.5);
        ctx.beginPath(); ctx.ellipse(pc.x, pc.y, pr * s, (wasp ? pr * 0.45 : pr) * s * 1.05, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#120a06';
      ctx.beginPath(); ctx.ellipse(pc.x, pc.y, (kind === 'mosca' ? 13 : pr * 0.55) * s, (wasp ? pr * 0.25 : kind === 'mosca' ? 15 : pr * 0.6) * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(pc.x - 4 * s, pc.y - 5 * s, (kind === 'mosca' ? 5 : 4) * s, 0, Math.PI * 2); ctx.fill();
      // lid
      const lid = Math.max(blink, i.lid, kind === 'reina' && !wasp ? 0.38 : 0, kind === 'abeja' ? 0.18 : 0);
      if (lid > 0.01) {
        ctx.save(); ctx.clip(pathOf(pts));
        const top = ec.y - eyes.ry - 2, yl = top + (eyes.ry * 2 + 4) * lid;
        ctx.fillStyle = darken(kind === 'reina' ? (wasp ? '#ffd51c' : '#c98530') : this.s.head, 0.15);
        ctx.fill(pathOf(this.Hd([{ x: ec.x - eyes.rx - 4, y: top }, { x: ec.x + eyes.rx + 4, y: top }, { x: ec.x + eyes.rx + 4, y: yl }, { x: ec.x - eyes.rx - 4, y: yl }])));
        ctx.restore();
        lead(ctx, this.Hd([{ x: ec.x - eyes.rx, y: top + (eyes.ry * 2 + 4) * lid }, { x: ec.x + eyes.rx, y: top + (eyes.ry * 2 + 4) * lid }]), lw * 0.45, false, false);
      }
      lead(ctx, pts, lw * 0.7);
      if (kind === 'reina' && !wasp) for (let k = 0; k < 3; k++) { // lashes
        const a = -Math.PI / 2 + side * (0.5 + k * 0.35);
        const p0 = { x: ec.x + Math.cos(a) * eyes.rx, y: ec.y + Math.sin(a) * eyes.ry * 0.7 };
        lead(ctx, this.Hd([p0, { x: p0.x + Math.cos(a) * 12, y: p0.y + Math.sin(a) * 12 }]), lw * 0.35, false, false);
      }
      // brow
      const b = wasp ? 'angry' : i.brow;
      const by = ec.y - eyes.ry - 14, inner = b === 'angry' ? 12 : b === 'worried' ? -12 : b === 'up' ? -14 : 0, outer = b === 'up' ? -14 : b === 'worried' ? 6 : 0;
      lead(ctx, this.Hd([{ x: ec.x - side * eyes.rx * 0.9, y: by + inner }, { x: ec.x + side * eyes.rx * 0.9, y: by + outer }]), lw * 0.75, false, false);
    }
    // mouth
    const m = { x: this.mouth.x + turnShift * 0.6, y: this.mouth.y };
    const open = i.talking ? (i.shouting ? 0.7 : 0.35) + Math.abs(Math.sin(t * 17 + this.s.seed)) * (i.shouting ? 0.5 : 0.5) * (0.5 + 0.5 * noise1(t * 6, this.s.seed)) : 0;
    if (open > 0.05) {
      const w = i.shouting ? 34 : 22, h = 6 + open * (i.shouting ? 36 : 22);
      const pts = this.Hd(ellipse({ x: m.x, y: m.y + h * 0.3 }, w, h, 18));
      ctx.fillStyle = '#4a0f14'; ctx.fill(pathOf(pts));
      ctx.save(); ctx.clip(pathOf(pts)); ctx.fillStyle = '#e2566a';
      ctx.fill(pathOf(this.Hd(ellipse({ x: m.x, y: m.y + h * 1.05 }, w * 0.7, h * 0.5, 14)))); ctx.restore();
      lead(ctx, pts, lw * 0.55);
    } else {
      const smile = i.pose === 'sad' ? -10 : i.pose === 'shock' || i.pose === 'cower' ? -2 : i.pose === 'smug' || wasp ? 12 : 8;
      const pts = this.Hd([{ x: m.x - 18, y: m.y }, { x: m.x, y: m.y + smile }, { x: m.x + 18, y: m.y - (i.pose === 'smug' || wasp ? 6 : 0) }]);
      lead(ctx, smooth(pts, 5), lw * 0.6, false, false);
      if (wasp) for (const side of [-1, 1]) { // mandibles
        const p = this.head({ x: m.x + side * 14, y: m.y + 6 });
        ctx.fillStyle = '#17120c';
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + side * 6 * s, p.y + 14 * s); ctx.lineTo(p.x - side * 4 * s, p.y + 4 * s); ctx.fill();
      }
    }
  }

  private drawAntennae(ctx: CanvasRenderingContext2D, lw: number): void {
    const R = this.headR, hy = this.headY;
    this.tips.forEach((tip, k) => {
      const side = k ? 1 : -1;
      const b = { x: side * R * 0.32, y: hy - R * 0.86 };
      const tp = tip.pos;
      const ctrl = this.s.kind === 'mosca' ? { x: b.x + side * 4, y: b.y - 26 } : { x: b.x + side * 6, y: tp.y + 20 };
      const pts = this.Hd(smooth([b, ctrl, tp], 6));
      lead(ctx, pts, lw * (this.s.kind === 'mosca' ? 1 : 0.75), false, false);
      const end = this.head(tp), r = (this.s.kind === 'mosca' ? 9 : 10) * this.s.scale;
      ctx.fillStyle = glass(ctx, end, r, this.s.kind === 'reina' && this.reveal > 0.5 ? '#17120c' : this.s.limb, 0.5);
      ctx.beginPath(); ctx.arc(end.x, end.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = LEAD; ctx.lineWidth = lw * 0.4; ctx.stroke();
      if (this.s.kind === 'mosca') lead(ctx, this.Hd([tp, { x: tp.x + side * 26, y: tp.y - 10 }]), lw * 0.25, false, false);
    });
  }

  private drawGlasses(ctx: CanvasRenderingContext2D, hc: V, R: number, lw: number): void {
    for (const side of [-1, 1]) {
      const pts = this.Hd(ellipse({ x: hc.x + side * 30, y: hc.y - 6 }, 30, 30, 20));
      ctx.fillStyle = 'rgba(200,240,255,0.18)'; ctx.fill(pathOf(pts));
      lead(ctx, pts, lw * 0.6);
    }
    lead(ctx, this.Hd([{ x: -2, y: hc.y - 10 }, { x: 2, y: hc.y - 10 }]), lw * 0.5, false, false);
    // pearls
    for (let k = 0; k < 9; k++) {
      const a = Math.PI * (0.15 + (k / 8) * 0.7);
      const p = this.world({ x: Math.cos(a) * 62, y: this.neckY + 26 + Math.sin(a) * 18 });
      ctx.fillStyle = glass(ctx, p, 9, '#f4eee6', 0.5);
      ctx.beginPath(); ctx.arc(p.x, p.y, 9 * this.s.scale, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = LEAD; ctx.lineWidth = lw * 0.3; ctx.stroke();
    }
    void R;
  }

  private drawHoney(ctx: CanvasRenderingContext2D, t: number, hc: V, R: number, lw: number): void {
    if (!Number.isFinite(this.honeyAt) || t < this.honeyAt) return;
    const u = Math.min(1, (t - this.honeyAt) / 0.35), drip = Math.min(1, (t - this.honeyAt) / 2.5);
    const top: V[] = [];
    for (let k = 0; k <= 16; k++) {
      const a = Math.PI + (k / 16) * Math.PI;
      top.push({ x: hc.x + Math.cos(a) * R * 1.05, y: hc.y + Math.sin(a) * R * 1.0 - 6 });
    }
    const bottom: V[] = [];
    for (let k = 16; k >= 0; k--) {
      const x = hc.x + (k / 16 - 0.5) * 2 * R * 1.05;
      const tongue = (k === 3 ? 70 : k === 12 ? 95 : k === 8 ? 30 : 0) * drip;
      bottom.push({ x, y: hc.y - R * 0.35 * u + tongue + (Math.abs(k - 8) / 8) * 40 });
    }
    const pts = this.Hd([...top, ...bottom]);
    const c = this.head({ x: hc.x, y: hc.y - R * 0.5 });
    ctx.save(); ctx.globalAlpha = 0.9;
    ctx.fillStyle = glass(ctx, c, R * this.s.scale, '#e8a21c', 0.55);
    ctx.fill(pathOf(smoothClosed(pts, 3)));
    ctx.restore();
    lead(ctx, pts, lw * 0.6);
  }

  private drawCrown(ctx: CanvasRenderingContext2D, t: number, hc: V, R: number, lw: number): void {
    const knocked = Number.isFinite(this.honeyAt) && t > this.honeyAt ? Math.min(1, (t - this.honeyAt) / 0.3) : 0;
    const off = { x: 18 * knocked, y: 14 * knocked }, rot = 0.38 * knocked;
    const base = { x: hc.x + off.x, y: hc.y - R * 0.82 + off.y };
    const raw = [{ x: -48, y: 0 }, { x: -54, y: -58 }, { x: -26, y: -26 }, { x: 0, y: -72 }, { x: 26, y: -26 }, { x: 54, y: -58 }, { x: 48, y: 0 }];
    const pts = this.Hd(raw.map(p => ({ x: base.x + p.x * Math.cos(rot) - p.y * Math.sin(rot), y: base.y + p.x * Math.sin(rot) + p.y * Math.cos(rot) })));
    const c = this.head({ x: base.x, y: base.y - 30 });
    ctx.fillStyle = glass(ctx, c, 60 * this.s.scale, '#f0b32e', 0.6);
    ctx.fill(pathOf(pts));
    lead(ctx, pts, lw * 0.7, true, false);
    for (const [k, gx] of [-28, 0, 28].entries()) {
      const p = this.head({ x: base.x + gx * Math.cos(rot) - (-16) * Math.sin(rot), y: base.y + gx * Math.sin(rot) - 16 * Math.cos(rot) });
      ctx.fillStyle = glass(ctx, p, 10, k === 1 ? '#1f4fd0' : '#d0182e', 0.6);
      ctx.beginPath(); ctx.arc(p.x, p.y, 9 * this.s.scale, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = LEAD; ctx.lineWidth = lw * 0.35; ctx.stroke();
    }
  }

  private drawArms(paper: Paper, lw: number): void {
    const ctx = paper.context, sh = this.shoulder;
    const color = this.s.kind === 'reina' && this.reveal > 0.5 ? '#17120c' : this.s.limb;
    this.hands.forEach((h, k) => {
      const side = k ? 1 : -1, s0 = { x: side * sh.x, y: sh.y }, e = h.pos;
      const elbow = { x: (s0.x + e.x) / 2 + side * 22, y: (s0.y + e.y) / 2 + 14 };
      const pts = smooth(this.W([s0, elbow, e]), 6);
      paper.sheet({ shadow: 8, texture: 0.15, edge: false }, () => {
        paper.piece(tubePoly(pts, u => (17 - u * 4) * this.s.scale), color, { seed: this.s.seed * 10 + 80 + k, tear: 0.4 });
        const hw = this.world(e);
        paper.piece(ellipse(hw, 16 * this.s.scale, 15 * this.s.scale, 14), color, { seed: this.s.seed * 10 + 90 + k, tear: 0.4 });
      });
      lead(ctx, tubePoly(pts, u => (17 - u * 4) * this.s.scale), lw * 0.45, true, false);
      const hw = this.world(e);
      ctx.strokeStyle = LEAD; ctx.lineWidth = lw * 0.45; ctx.beginPath(); ctx.arc(hw.x, hw.y, 16 * this.s.scale, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,200,0.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(hw.x - 3, hw.y - 3, 9 * this.s.scale, Math.PI, Math.PI * 1.6); ctx.stroke();
      if (this.intent.pose === 'point' && side === this.intent.dir) { // pointing finger
        const f = this.world({ x: e.x + side * 30, y: e.y - 4 });
        lead(ctx, [hw, f], 12 * this.s.scale, false, false);
        ctx.strokeStyle = color; ctx.lineWidth = 7 * this.s.scale; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(hw.x, hw.y); ctx.lineTo(f.x, f.y); ctx.stroke();
      }
    });
  }
}
