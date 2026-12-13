import { Paper, Spring, circlePoly, noise1, type V } from '../../src';

export type ToothKind = 'incisor' | 'canine' | 'molar' | 'permanent';
export type Mood = 'normal' | 'shock' | 'angry' | 'sad' | 'smug' | 'sly';

export interface ToothSpec {
  kind: ToothKind;
  w: number;
  h: number;
  seed: number;
  enamel: string;
  shade: string;
  iris: string;
  /** Accessories drawn on top. */
  extras?: (paper: Paper, t: ToothState) => void;
}

/** Per-step intents, reset by the scene before the beats set them. */
export interface ToothIntent {
  talk: number;       // 0…1 mouth activity
  shout: boolean;
  lean: number;       // rad
  look: V;            // local eye offset −1…1
  mood: Mood;
  lift: number;       // px up from its socket
  wobble: number;     // loose-tooth wobble amount
}

export interface ToothState { spec: ToothSpec; intent: ToothIntent; t: number }

/**
 * A clay-like tooth that stands in the gum: crown with a face, roots hidden under the gum line.
 * Tilt and squash run on springs driven by intents.
 */
export class Tooth {
  x: number;
  y: number;
  readonly spec: ToothSpec;
  intent: ToothIntent = Tooth.rest();
  tilt = new Spring({ x: 0, y: 0 }, 90, 9);
  squash = new Spring({ x: 1, y: 0 }, 160, 10);
  mouth = new Spring({ x: 0, y: 0 }, 260, 18);
  /** Free flight overrides the socket (set by the scene when the tooth falls out). */
  free: { x: number; y: number; vx: number; vy: number; a: number; va: number } | null = null;
  private t = 0;

  constructor(x: number, y: number, spec: ToothSpec) { this.x = x; this.y = y; this.spec = spec; }

  static rest(): ToothIntent { return { talk: 0, shout: false, lean: 0, look: { x: 0, y: 0 }, mood: 'normal', lift: 0, wobble: 0 }; }

  kick(amount: number): void { this.squash.vel.x -= amount; }

  update(dt: number, t: number): void {
    this.t = t;
    const i = this.intent;
    const wob = i.wobble * (Math.sin(t * 9.5) * 0.06 + noise1(t * 3, this.spec.seed) * 0.05);
    const shake = i.shout ? noise1(t * 40, this.spec.seed + 3) * 0.05 : 0;
    this.tilt.step({ x: i.lean + wob + shake, y: 0 }, dt);
    const breathe = 1 + Math.sin(t * 2.3 + this.spec.seed) * 0.012;
    this.squash.step({ x: (i.shout ? 1.06 : 1) * breathe, y: 0 }, dt);
    const open = i.talk > 0 ? i.talk * (0.35 + 0.65 * Math.abs(Math.sin(t * 15 + this.spec.seed) * 0.7 + noise1(t * 9, this.spec.seed + 9) * 0.5)) : 0;
    this.mouth.step({ x: Math.min(1, open), y: 0 }, dt);
    if (this.free) {
      const f = this.free;
      f.vy += 2600 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a += f.va * dt;
    }
  }

  /** Crown outline in local space (origin on the gum line, up = −y). */
  outline(): V[] {
    const { w, h, kind } = this.spec, hw = w / 2;
    const low = 70; // root below the gum line
    if (kind === 'canine') {
      return [
        { x: -hw * 0.7, y: low }, { x: -hw * 0.95, y: -h * 0.35 }, { x: -hw * 0.8, y: -h * 0.72 },
        { x: -hw * 0.25, y: -h * 0.95 }, { x: 0, y: -h }, { x: hw * 0.25, y: -h * 0.95 },
        { x: hw * 0.8, y: -h * 0.72 }, { x: hw * 0.95, y: -h * 0.35 }, { x: hw * 0.7, y: low },
      ];
    }
    if (kind === 'molar') {
      return [
        { x: -hw * 0.78, y: low }, { x: -hw * 0.98, y: -h * 0.45 }, { x: -hw * 0.9, y: -h * 0.92 },
        { x: -hw * 0.55, y: -h * 1.02 }, { x: -hw * 0.2, y: -h * 0.86 }, { x: hw * 0.2, y: -h * 0.88 },
        { x: hw * 0.55, y: -h * 1.03 }, { x: hw * 0.9, y: -h * 0.93 }, { x: hw * 0.98, y: -h * 0.45 }, { x: hw * 0.78, y: low },
      ];
    }
    if (kind === 'permanent') {
      return [
        { x: -hw * 0.72, y: low }, { x: -hw * 0.98, y: -h * 0.5 }, { x: -hw * 0.98, y: -h * 0.9 },
        { x: -hw * 0.72, y: -h * 1.0 }, { x: -hw * 0.4, y: -h * 0.95 }, { x: -hw * 0.12, y: -h * 1.03 },
        { x: hw * 0.15, y: -h * 0.96 }, { x: hw * 0.42, y: -h * 1.03 }, { x: hw * 0.72, y: -h * 0.98 },
        { x: hw * 0.98, y: -h * 0.88 }, { x: hw * 0.98, y: -h * 0.5 }, { x: hw * 0.72, y: low },
      ];
    }
    return [
      { x: -hw * 0.7, y: low }, { x: -hw * 0.95, y: -h * 0.45 }, { x: -hw * 0.98, y: -h * 0.88 },
      { x: -hw * 0.8, y: -h * 1.0 }, { x: 0, y: -h * 1.02 }, { x: hw * 0.8, y: -h * 1.0 },
      { x: hw * 0.98, y: -h * 0.88 }, { x: hw * 0.95, y: -h * 0.45 }, { x: hw * 0.7, y: low },
    ];
  }

  /** World position of the crown's face center. */
  face(): V {
    const f = this.free;
    if (f) return { x: f.x, y: f.y - this.spec.h * 0.55 };
    return { x: this.x, y: this.y - this.intent.lift - this.spec.h * 0.55 };
  }

  draw(paper: Paper, lens = 1): void {
    const ctx = paper.context, s = this.spec, i = this.intent;
    ctx.save();
    if (this.free) { ctx.translate(this.free.x, this.free.y); ctx.rotate(this.free.a); }
    else { ctx.translate(this.x, this.y - i.lift); ctx.rotate(this.tilt.pos.x); }
    const sq = this.squash.pos.x;
    ctx.scale(1 / Math.sqrt(sq), sq);
    const body = this.outline();
    const rimW = 7 * lens, shadeW = 26 * lens;
    paper.sheet({ shadow: 16, rim: { color: 'rgba(255,255,255,0.9)', width: rimW }, shade: { color: s.shade, width: shadeW }, texture: 0.12, anchor: { x: this.x, y: this.y } }, () => {
      paper.blob(body, s.enamel, { seed: s.seed, tear: 0.35 });
      paper.inside(() => this.drawFace(paper.context));
    });
    s.extras?.(paper, { spec: s, intent: i, t: this.t });
    ctx.restore();
  }

  private drawFace(ctx: CanvasRenderingContext2D): void {
    const s = this.spec, i = this.intent, { w, h } = s, t = this.t;
    // clay gloss + thumbprints
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-w * 0.26, -h * 0.78, w * 0.07, h * 0.14, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-w * 0.3, -h * 0.55, w * 0.03, h * 0.04, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(120,90,60,0.08)'; ctx.lineWidth = 2;
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(w * 0.22, -h * 0.2, 14 + k * 9, Math.PI * 1.1, Math.PI * 1.75); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,120,140,0.28)';
    ctx.beginPath(); ctx.ellipse(-w * 0.3, -h * 0.4, w * 0.1, h * 0.05, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(w * 0.3, -h * 0.4, w * 0.1, h * 0.05, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    const ey = -h * 0.6, ex = w * 0.2, er = Math.min(w * 0.15, 30);
    const shock = i.mood === 'shock', angry = i.mood === 'angry', sad = i.mood === 'sad';
    const blinkPhase = (t * 0.31 + s.seed * 0.137) % 1;
    const blinking = blinkPhase < 0.035 && !shock;
    for (const side of [-1, 1]) {
      const cx = side * ex, cy = ey;
      const rx = er * (shock ? 1.18 : 1), ry = er * (shock ? 1.3 : 1.12) * (blinking ? 0.12 : 1);
      ctx.fillStyle = '#fffdf7';
      ctx.strokeStyle = '#3a1a22'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (!blinking) {
        const px = cx + i.look.x * rx * 0.38, py = cy + i.look.y * ry * 0.3 + (sad ? ry * 0.15 : 0);
        const ir = rx * (shock ? 0.42 : 0.58);
        ctx.fillStyle = s.iris; ctx.beginPath(); ctx.arc(px, py, ir, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.arc(px, py + ir * 0.35, ir * 0.6, 0, Math.PI); ctx.fill();
        ctx.fillStyle = '#1a0a0e'; ctx.beginPath(); ctx.arc(px, py, ir * 0.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px - ir * 0.3, py - ir * 0.35, ir * 0.26, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(px + ir * 0.3, py + ir * 0.25, ir * 0.1, 0, Math.PI * 2); ctx.fill();
      }
      // lid / brow
      ctx.strokeStyle = '#3a1a22'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath();
      const by = cy - ry - 10 - (shock ? 14 : 0);
      if (angry) { ctx.moveTo(cx - side * rx * 1.0, by + 12); ctx.lineTo(cx + side * rx * 0.9, by - 10); }
      else if (sad) { ctx.moveTo(cx - side * rx * 0.9, by - 8); ctx.lineTo(cx + side * rx * 0.9, by + 10); }
      else if (i.mood === 'sly' || i.mood === 'smug') { ctx.moveTo(cx - rx, by + 4); ctx.lineTo(cx + rx, by + 4); }
      else { ctx.ellipse(cx, by + 8, rx * 0.9, 10, 0, Math.PI * 1.15, Math.PI * 1.85); }
      ctx.stroke();
      if (i.mood === 'sly' || i.mood === 'smug') {
        ctx.fillStyle = s.enamel; ctx.beginPath(); ctx.ellipse(cx, cy - ry * 0.55, rx * 1.1, ry * 0.55, 0, Math.PI, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#3a1a22'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx - rx, cy - ry * 0.1); ctx.lineTo(cx + rx, cy - ry * 0.1); ctx.stroke();
      }
    }
    // mouth
    const my = -h * 0.33, open = this.mouth.pos.x;
    const mw = w * (i.shout ? 0.36 : 0.26), mh = 6 + open * (i.shout ? 46 : 30);
    ctx.fillStyle = '#5a1024';
    ctx.strokeStyle = '#3a1a22'; ctx.lineWidth = 4;
    ctx.beginPath();
    if (open < 0.06 && !shock) {
      const curve = sad ? -14 : angry ? -6 : 14;
      ctx.moveTo(-mw / 2, my); ctx.quadraticCurveTo(0, my + curve, mw / 2, my - (i.mood === 'smug' ? 8 : 0));
      ctx.lineWidth = 6; ctx.stroke();
    } else {
      const hh = Math.max(mh, shock ? 30 : 0);
      ctx.ellipse(0, my + hh * 0.3, mw / 2, hh / 2 + 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff7a95';
      ctx.beginPath(); ctx.ellipse(0, my + hh * 0.3 + hh * 0.28, mw * 0.3, hh * 0.18 + 2, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}

/** A small coloured clay blob (accessories), drawn as its own sheet. */
export function clay(paper: Paper, poly: V[], fill: string, seed: number, shade = 'rgba(0,0,0,0.25)'): void {
  paper.sheet({ shadow: 8, rim: { color: 'rgba(255,255,255,0.7)', width: 4 }, shade: { color: shade, width: 10 }, texture: 0.1 }, () => {
    paper.blob(poly, fill, { seed, tear: 0.3 });
  });
}

export { circlePoly };
