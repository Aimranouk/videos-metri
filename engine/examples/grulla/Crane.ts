import { Paper, Spring, World, clamp, hash, noise1, rot, type Pt, type V } from '../../src';

/** Colours of one sheet of origami paper: front, the darker half of each fold, light crease, rim. */
export interface Kami { base: string; dark: string; light: string; rim: string; back?: string }

/** A thread hanging from the rod: a rope of Verlet points that the cranes ride on. */
export class Thread {
  readonly pts: Pt[];
  constructor(world: World, readonly x: number, readonly top: number, length: number, segments: number) {
    const anchor = world.point(x, top, { mass: Infinity });
    this.pts = world.chain(anchor, segments, length / segments, { x: 0, y: 1 }, { mass: 1, drag: 0.035 }, 1, true);
    const end = this.pts[this.pts.length - 1] as Pt & { invMass: number };
    end.invMass = 1 / 4;
  }

  /** A sideways shove (px/s), strongest at the bottom: someone shouts and the thread swings. */
  kick(v: number, dt: number): void {
    const n = this.pts.length - 1;
    this.pts.forEach((p, i) => { if (i) p.px -= v * dt * (i / n); });
  }

  /** Position and the thread's angle from vertical at a fraction `u` along it. */
  at(u: number): { p: V; ang: number } {
    const n = this.pts.length - 1, f = clamp(u) * n, i = Math.min(n - 1, Math.floor(f)), k = f - i;
    const a = this.pts[i], b = this.pts[i + 1];
    return { p: { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }, ang: Math.atan2(b.x - a.x, b.y - a.y) };
  }

  draw(paper: Paper, lens: number): void {
    paper.line(this.pts.map(p => ({ x: p.x, y: p.y })), 'rgba(250,244,230,0.85)', 2.2 * lens);
  }
}

// Side view of a folded crane, facing +x, in units where the body is ~86 wide. (0, -14) is the
// point where the thread goes through the back.
const BODY: V[] = [{ x: -42, y: 6 }, { x: 0, y: -16 }, { x: 44, y: 6 }, { x: 0, y: 36 }];
const BODY_LOW: V[] = [{ x: -42, y: 6 }, { x: 44, y: 6 }, { x: 0, y: 36 }];
const NECK: V[] = [{ x: 26, y: -4 }, { x: 44, y: 6 }, { x: 90, y: -80 }];
const NECK_DARK: V[] = [{ x: 35, y: 1 }, { x: 44, y: 6 }, { x: 90, y: -80 }];
const HEAD: V[] = [{ x: 84, y: -70 }, { x: 92, y: -84 }, { x: 118, y: -58 }];
const TAIL: V[] = [{ x: -26, y: -4 }, { x: -42, y: 6 }, { x: -96, y: -78 }];
const TAIL_DARK: V[] = [{ x: -34, y: 1 }, { x: -42, y: 6 }, { x: -96, y: -78 }];

export interface CraneLook {
  kami: Kami;
  size: number;
  face?: boolean;
  glasses?: boolean;
  lashes?: boolean;
  sweat?: boolean;
  /** Letter paper: blue ruled lines and handwriting show through. */
  letter?: boolean;
  seed: number;
}

/** An origami crane: one sheet of folded paper with big eyes on its body. */
export class Crane {
  facing = 1;
  /** 0…1, how much it is talking now (wings flap, beak opens). */
  talk = 0;
  /** −1 scared … 1 delighted. */
  mood = 0;
  /** 0…1: collapses into nothing (it is being unfolded into a letter). */
  collapse = 0;
  look: V = { x: 0, y: 0 };
  pos: V = { x: 0, y: 0 };
  ang = 0;
  private readonly flap = new Spring({ x: 0, y: 0 }, 90, 9);
  private readonly tilt = new Spring({ x: 0, y: 0 }, 60, 7);
  private readonly eye = new Spring({ x: 0, y: 0 }, 70, 12);
  private clock = 0;

  constructor(readonly look0: CraneLook, readonly ride?: { thread: Thread; u: number }) {}

  update(dt: number, t: number, restAt?: V): void {
    this.clock = t;
    if (this.ride) {
      const r = this.ride.thread.at(this.ride.u);
      this.pos = r.p;
      this.tilt.step({ x: -r.ang * 0.9, y: 0 }, dt);
    } else if (restAt) {
      this.pos = restAt;
      this.tilt.step({ x: noise1(t * 0.7, this.look0.seed) * 0.04, y: 0 }, dt);
    }
    this.ang = this.tilt.pos.x;
    const s = this.look0.seed;
    const target = this.talk > 0.05 ? (0.5 + 0.5 * Math.sin(t * 16 + s)) * 0.5 * this.talk : noise1(t * 0.6, s + 3) * 0.08;
    this.flap.step({ x: target, y: 0 }, dt);
    this.eye.step(this.look, dt);
  }

  private map(l: V, s: number): V {
    const q = rot({ x: l.x * this.facing * s, y: (l.y + 14) * s }, this.ang);
    return { x: this.pos.x + q.x, y: this.pos.y + q.y };
  }

  draw(paper: Paper, lens: number): void {
    const L = this.look0, K = L.kami, c = clamp(this.collapse);
    if (c >= 1) return;
    const s = L.size * (1 - c * c), spin = c * 2.2;
    const save = this.ang; this.ang += spin;
    const m = (pts: V[]) => pts.map(p => this.map(p, s));
    const f = this.flap.pos.x;
    const wing = (side: number, lift: number): V[] => {
      const base0 = { x: -20, y: -8 }, base1 = { x: 24, y: -8 };
      const a = -Math.PI / 2 + side * 0.32 - lift;
      const apex = { x: 2 + Math.cos(a) * 98, y: -8 + Math.sin(a) * 98 };
      return [base0, apex, base1];
    };
    const seed = L.seed * 31;
    const far = wing(-1, -f * 0.6), near = wing(1, f);

    // far wing: its own darker sheet, behind the body
    paper.sheet({ shadow: 6, rim: { color: K.rim, width: 1.5 * lens }, edge: true, texture: 0.2 }, () => {
      paper.piece(m(far), K.dark, { seed: seed + 1, tear: 0.35 });
    });
    paper.sheet({
      shadow: L.face ? 12 : 6, rim: { color: K.rim, width: 2.6 * lens }, shade: { color: 'rgba(20,10,30,0.28)', width: 7 * lens },
      anchor: this.pos, texture: 0.24,
    }, () => {
      paper.piece(m(TAIL), K.base, { seed: seed + 2, tear: 0.3 });
      paper.piece(m(NECK), K.base, { seed: seed + 3, tear: 0.3 });
      paper.piece(m(HEAD), K.base, { seed: seed + 4, tear: 0.3 });
      paper.piece(m(BODY), K.base, { seed: seed + 5, tear: 0.3 });
      paper.piece(m(near), K.base, { seed: seed + 6, tear: 0.3 });
      paper.inside(() => {
        // the darker half of every fold: origami reads as facets, not as a flat cut-out
        paper.piece(m(BODY_LOW), K.dark, { seed: seed + 7, tear: 0, edge: false, texture: 0, shadow: 0 });
        paper.piece(m(TAIL_DARK), K.dark, { seed: seed + 8, tear: 0, edge: false, texture: 0, shadow: 0 });
        paper.piece(m(NECK_DARK), K.dark, { seed: seed + 9, tear: 0, edge: false, texture: 0, shadow: 0 });
        const mid = { x: (near[0].x + near[2].x) / 2, y: (near[0].y + near[2].y) / 2 };
        paper.piece(m([near[1], near[2], mid]), K.light, { seed: seed + 10, tear: 0, edge: false, texture: 0, shadow: 0 });
        const hd = HEAD;
        paper.piece(m([hd[1], hd[2], { x: 95, y: -68 }]), K.dark, { seed: seed + 11, tear: 0, edge: false, texture: 0, shadow: 0 });
        if (L.letter) this.drawLetter(paper, s, lens, near);
        const crease = 'rgba(255,255,255,0.55)';
        paper.line(m([{ x: -42, y: 6 }, { x: 44, y: 6 }]), crease, 1.6 * lens);
        paper.line(m([{ x: 0, y: -16 }, { x: 0, y: 36 }]), 'rgba(0,0,0,0.12)', 1.3 * lens);
        paper.line(m([mid, near[1]]), crease, 1.4 * lens);
        if (L.face && c < 0.3) this.drawFace(paper, s, lens);
      });
    });
    this.ang = save;
  }

  /** Blue ruled lines and bits of handwriting: it was folded from a letter. */
  private drawLetter(paper: Paper, s: number, lens: number, near: V[]): void {
    const ctx = paper.context, ink = 'rgba(40,70,170,0.55)';
    for (let y = -90; y <= 40; y += 11) paper.line([this.map({ x: -110, y }, s), this.map({ x: 120, y }, s)], 'rgba(90,130,200,0.35)', 1.2 * lens);
    paper.line([this.map({ x: -30, y: -100 }, s), this.map({ x: -30, y: 40 }, s)], 'rgba(220,80,90,0.35)', 1.2 * lens);
    const word = (txt: string, at: V, ang: number, size: number) => {
      const p = this.map(at, s);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(this.ang + ang * this.facing);
      ctx.scale(this.facing, 1);
      ctx.font = `700 ${size * s}px "Comic Relief"`;
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      ctx.fillText(txt, 0, 0);
      ctx.restore();
    };
    const w = { x: (near[0].x + near[1].x + near[2].x) / 3, y: (near[0].y + near[1].y + near[2].y) / 3 };
    word('nunca', { x: w.x - 4, y: w.y + 6 }, -1.2, 17);
    word('vuelv', { x: -6, y: 28 }, 0, 14);
    word('Dani', { x: -62, y: -30 }, -0.9, 12);
  }

  private drawFace(paper: Paper, s: number, lens: number): void {
    const ctx = paper.context, L = this.look0, t = this.clock;
    const blinkOn = ((t + hash(L.seed) * 3) % 3.4) < 0.12;
    const surprise = clamp(-this.mood), joy = clamp(this.mood);
    const er = 10 * (1 + surprise * 0.25);
    const lx = clamp(this.eye.pos.x, -1, 1) * 2.2 * this.facing, ly = clamp(this.eye.pos.y, -1, 1) * 2;
    for (const ex of [0, 25]) {
      const c = this.map({ x: ex, y: 8 }, s);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(this.ang);
      ctx.scale(s, s);
      if (blinkOn || joy > 0.6) {
        ctx.strokeStyle = '#1b1320'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
        ctx.beginPath();
        if (joy > 0.6 && !blinkOn) ctx.arc(0, 2, er * 0.8, Math.PI * 1.1, Math.PI * 1.9);
        else { ctx.moveTo(-er, 1); ctx.quadraticCurveTo(0, er * 0.5, er, 1); }
        ctx.stroke();
      } else {
        ctx.fillStyle = '#fffdf6';
        ctx.beginPath(); ctx.ellipse(0, 0, er, er * 1.12, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1b1320';
        ctx.beginPath(); ctx.ellipse(lx, ly + 1, er * 0.62, er * 0.7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4a3a66';
        ctx.beginPath(); ctx.ellipse(lx, ly + 3.2, er * 0.42, er * 0.36, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(lx - 2.6, ly - 2.6, er * 0.24, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(lx + 2.2, ly + 3, er * 0.1, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#1b1320'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(0, 0, er, er * 1.12, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
        if (L.lashes) {
          ctx.lineWidth = 1.8;
          for (const a of [-2.3, -1.9, -1.5]) { ctx.beginPath(); ctx.moveTo(Math.cos(a) * er, Math.sin(a) * er * 1.1); ctx.lineTo(Math.cos(a) * er * 1.45, Math.sin(a) * er * 1.5); ctx.stroke(); }
        }
      }
      if (L.glasses) {
        ctx.strokeStyle = '#3b2a1c'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(0, 0, er * 1.45, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
    if (L.glasses) paper.line([this.map({ x: 0 + 14.5, y: 8 }, s), this.map({ x: 25 - 14.5, y: 8 }, s)], '#3b2a1c', 2.2 * s);
    // cheeks
    for (const ex of [-6, 33]) {
      const c = this.map({ x: ex, y: 19 }, s);
      const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, 8 * s);
      g.addColorStop(0, 'rgba(255,90,110,0.45)'); g.addColorStop(1, 'rgba(255,90,110,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y, 8 * s, 0, Math.PI * 2); ctx.fill();
    }
    // mouth
    const open = clamp(this.talk * (0.35 + 0.65 * Math.abs(Math.sin(t * 19 + L.seed))) + surprise * 0.5);
    const mc = this.map({ x: 13, y: 22 }, s);
    ctx.save(); ctx.translate(mc.x, mc.y); ctx.rotate(this.ang); ctx.scale(s, s);
    ctx.fillStyle = '#5a1826'; ctx.strokeStyle = '#1b1320'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    if (open > 0.12) {
      ctx.beginPath(); ctx.ellipse(0, 1, 5.5, 1.5 + open * 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff8597'; ctx.beginPath(); ctx.ellipse(0, 2 + open * 3, 3.2, open * 2.4, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(-5, 0); ctx.quadraticCurveTo(0, 4 + joy * 3 - surprise * 3, 5, 0); ctx.stroke();
    }
    ctx.restore();
    if (L.sweat && this.talk + surprise > 0.2) {
      const d = this.map({ x: 40, y: -6 + ((t * 30) % 14) }, s);
      ctx.fillStyle = 'rgba(160,220,255,0.9)';
      ctx.beginPath(); ctx.moveTo(d.x, d.y - 7 * s); ctx.quadraticCurveTo(d.x + 5 * s, d.y, d.x, d.y + 3 * s); ctx.quadraticCurveTo(d.x - 5 * s, d.y, d.x, d.y - 7 * s); ctx.fill();
    }
    void lens;
  }
}
