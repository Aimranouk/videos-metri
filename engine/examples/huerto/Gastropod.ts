import { type Paper, Spring, Strand, type V, type World, blink, noise1 } from '../../src';
import { C, type Perf, RIM, SHADE, contour, drawEye, drawMouth, ellipse, restPerf, toWorld } from './look';

export interface GastropodSpec {
  shell: boolean;
  skin: string;
  skinDark: string;
  skinLight: string;
  iris: string;
  /** Body outline, facing right, root at the floor under the middle. Head points are the ones with x > 90. */
  body: V[];
  stalks: [V[], V[]];
  eye: number;
  lashes: number;
  lips?: string;
  bow?: boolean;
  pearls?: boolean;
  seed: number;
  blinks: number[];
}

/** A snail (with shell) or a slug (without): a sliding foot, a neck that pulls in, eyes on stalks. */
export class Gastropod {
  perf: Perf = restPerf();
  /** Sliding speed (px/s, + = forward). */
  speed = 0;
  /** 0…1: pull the head in (whisper, shame). */
  retract = 0;
  private readonly squash = new Spring({ x: 0, y: 0 }, 220, 11);
  private readonly neck = new Spring({ x: 0, y: 0 }, 90, 10);
  private readonly stalks: Strand[];
  private phase = 0;
  private t = 0;
  private wasShout = 0;

  constructor(world: World, public root: V, public facing: number, private readonly s: GastropodSpec) {
    this.stalks = s.stalks.map(rest => new Strand(world, () => this.frame(), rest, { hold: 180, drag: 0.05, bend: 0.6, gravity: 0.3, falloff: 0.45 }));
  }

  /** Local (facing right) → world, with the neck pulled in by `retract`. */
  frame(): (p: V) => V {
    const base = toWorld(this.root, this.facing, 1);
    const rt = this.neck.pos.x, sq = this.squash.pos.x;
    return p => {
      const head = Math.max(0, Math.min(1, (p.x - 80) / 60));
      const y = p.y * (1 - sq * 0.1) * (1 - head * rt * 0.45);
      const x = p.x - head * rt * 40 + (p.x / 200) * sq * 10;
      return base({ x, y });
    };
  }

  headWorld(): V { return this.frame()({ x: 170, y: this.s.shell ? -150 : -170 }); }
  topWorld(): V { return this.frame()({ x: 0, y: this.s.shell ? -230 : -130 }); }

  update(dt: number, t: number): void {
    this.t = t;
    const p = this.perf;
    if (p.shout > 0.5 && this.wasShout <= 0.5) { this.squash.vel.x -= 3; }
    this.wasShout = p.shout;
    this.root = { x: this.root.x + this.speed * this.facing * dt, y: this.root.y };
    this.phase += Math.abs(this.speed) * dt / 30;
    this.squash.step({ x: p.mouth * 0.05 * Math.sin(t * 20) - p.shout * 0.08, y: 0 }, dt);
    this.neck.step({ x: Math.max(this.retract, p.whisper * 0.6), y: 0 }, dt);
    // stalks stand up stiff when shouting or shocked, droop when ashamed
    const stiff = 1 + p.shout * 0.8 + p.shock * 0.6 - this.retract * 0.5;
    for (const st of this.stalks) st.strength = Math.max(0.3, stiff);
  }

  private outline(): V[] {
    const f = this.frame(), wave = Math.abs(this.speed) > 1 ? 1 : 0;
    return this.s.body.map((p, i) => {
      const w = wave * (p.y > -30 ? Math.sin(this.phase * 2 + i * 0.9) * 3 : 0);
      return f({ x: p.x, y: p.y + w });
    });
  }

  private lookDir(from: V): V {
    const l = this.perf.look;
    if (!l) return { x: this.facing * 0.6, y: 0.1 };
    const d = { x: l.x - from.x, y: l.y - from.y }, n = Math.hypot(d.x, d.y) || 1;
    return { x: d.x / n, y: d.y / n };
  }

  draw(paper: Paper, lens: number): void {
    const s = this.s, f = this.frame(), g = () => paper.context, p = this.perf;
    const bl = blink(this.t, s.blinks);
    const drawStalk = (st: Strand, near: boolean) => {
      const pts = st.pts.map(q => ({ x: q.x, y: q.y }));
      paper.sheet({ shadow: 5, rim: { color: RIM, width: 2 * lens }, anchor: this.root }, () => {
        paper.ribbon(pts, u => (13 - u * 4), near ? s.skin : s.skinDark, { seed: s.seed + (near ? 1 : 2), tear: 0.8 });
      });
      const tip = pts[pts.length - 1];
      const r = s.eye * (1 + p.shock * 0.15);
      drawEye(g(), tip, r, { look: this.lookDir(tip), lid: Math.max(bl, p.whisper * 0.5, this.retract * 0.4), iris: s.iris, shock: p.shock, lashes: s.lashes, dir: this.facing, lens, white: near ? '#fffaf0' : '#e9e2d4' });
    };
    drawStalk(this.stalks[1], false);
    const body = this.outline();
    paper.sheet({ shadow: 10, rim: { color: RIM, width: 3.5 * lens }, shade: { color: SHADE, width: 12 * lens }, anchor: this.root }, () => {
      paper.blob(body, s.skin, { seed: s.seed, tear: 1.6 });
      paper.inside(() => {
        const c = g();
        // underside and a lighter back
        c.fillStyle = s.skinDark;
        c.beginPath();
        const a = f({ x: -260, y: -14 }), b = f({ x: 260, y: -14 }), d = f({ x: 260, y: 10 }), e = f({ x: -260, y: 10 });
        c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(d.x, d.y); c.lineTo(e.x, e.y); c.fill();
        c.fillStyle = s.skinLight;
        c.globalAlpha = 0.55;
        const back = s.shell ? ellipse(f({ x: 140, y: -150 }), 24, 34, 12) : ellipse(f({ x: -30, y: -85 }), 110, 22, 16, -0.15 * this.facing);
        c.beginPath(); back.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.fill();
        c.globalAlpha = 1;
        // mottling / skin grooves
        c.fillStyle = s.skinDark;
        c.globalAlpha = 0.5;
        for (let i = 0; i < 9; i++) {
          const q = f({ x: -170 + i * 38 + noise1(i, s.seed) * 10, y: -24 - (i % 3) * 14 - (s.shell ? 0 : 20 * Math.sin(i / 8 * Math.PI)) });
          c.beginPath(); c.ellipse(q.x, q.y, 9, 5, 0.3, 0, Math.PI * 2); c.fill();
        }
        c.globalAlpha = 1;
        // cheeks
        const blush = Math.max(p.blush, p.shout * 0.5);
        if (blush > 0.02) {
          c.fillStyle = `rgba(255, 95, 110, ${0.55 * blush})`;
          const q = f({ x: 172, y: -112 });
          c.beginPath(); c.ellipse(q.x, q.y, 18, 10, 0, 0, Math.PI * 2); c.fill();
        }
        // beauty mark
        if (s.lips) {
          const q = f({ x: 200, y: -142 });
          c.fillStyle = '#3a2228'; c.beginPath(); c.arc(q.x, q.y, 3.5 * lens, 0, Math.PI * 2); c.fill();
        }
      });
    });
    contour(paper, body, s.seed + 5, lens);
    // mouth
    const m = f({ x: 196, y: -112 });
    drawMouth(paper.context, m, s.lips ? 28 : 24, p.mouth, { lens, lip: s.lips, smile: s.lips && p.mouth < 0.1 ? 0.3 : 0 });
    if (s.bow) this.drawBow(paper, f({ x: 168, y: -64 }), lens);
    if (s.pearls) this.drawPearls(paper, f, lens);
    if (s.shell) this.drawShell(paper, f, lens);
    drawStalk(this.stalks[0], true);
  }

  private drawShell(paper: Paper, f: (p: V) => V, lens: number): void {
    const c0 = f({ x: -25, y: -122 }), R = 100;
    const pts = ellipse(c0, R, R * 0.96, 30);
    paper.sheet({ shadow: 12, rim: { color: RIM, width: 4 * lens }, shade: { color: SHADE, width: 16 * lens }, anchor: this.root }, () => {
      paper.blob(pts, C.shell, { seed: this.s.seed + 20, tear: 1.6 });
      paper.inside(() => {
        const g = paper.context;
        g.save();
        g.lineCap = 'round';
        const spiral = (w: number, color: string, offset: number) => {
          g.strokeStyle = color; g.lineWidth = w * lens;
          g.beginPath();
          for (let i = 0; i <= 140; i++) {
            const th = i / 140 * Math.PI * 5.2, r = R * 0.95 * Math.exp(-0.2 * th) + offset;
            const x = c0.x + 12 * this.facing + Math.cos(th + Math.PI) * r * this.facing, y = c0.y + 6 + Math.sin(th + Math.PI) * r;
            if (i) g.lineTo(x, y); else g.moveTo(x, y);
          }
          g.stroke();
        };
        spiral(16, C.shellDark, -10);
        spiral(6, C.shellLight, 4);
        g.fillStyle = 'rgba(255,255,255,0.25)';
        g.beginPath(); g.ellipse(c0.x - 35 * this.facing, c0.y - 50, 26, 12, -0.5 * this.facing, 0, Math.PI * 2); g.fill();
        g.restore();
      });
    });
    contour(paper, pts, this.s.seed + 21, lens);
  }

  private drawBow(paper: Paper, at: V, lens: number): void {
    paper.sheet({ shadow: 5, rim: { color: RIM, width: 2 * lens }, anchor: at }, () => {
      paper.piece([{ x: at.x, y: at.y }, { x: at.x - 30, y: at.y - 18 }, { x: at.x - 30, y: at.y + 18 }], C.redChalk, { seed: 300, tear: 1 });
      paper.piece([{ x: at.x, y: at.y }, { x: at.x + 30, y: at.y - 18 }, { x: at.x + 30, y: at.y + 18 }], C.redChalk, { seed: 301, tear: 1 });
      paper.blob(ellipse(at, 9, 9, 10), '#a8261c', { seed: 302, tear: 0.6 });
      paper.inside(() => {
        const g = paper.context; g.fillStyle = '#fff3e0';
        for (const [dx, dy] of [[-20, -6], [-14, 8], [18, -5], [22, 9]]) { g.beginPath(); g.arc(at.x + dx, at.y + dy, 3.4, 0, Math.PI * 2); g.fill(); }
      });
    });
  }

  private drawPearls(paper: Paper, f: (p: V) => V, lens: number): void {
    const g = paper.context;
    for (let i = 0; i < 7; i++) {
      const u = i / 6, q = f({ x: 150 + u * 50, y: -58 - Math.sin(u * Math.PI) * -10 - u * 10 });
      g.fillStyle = '#fbf6ea'; g.beginPath(); g.arc(q.x, q.y, 7 * Math.max(0.8, lens), 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(160,150,140,0.6)'; g.beginPath(); g.arc(q.x + 2, q.y + 2, 3, 0, Math.PI * 2); g.fill();
    }
  }
}

export const SNAIL: Omit<GastropodSpec, 'seed' | 'blinks'> = {
  shell: true, skin: C.snailSkin, skinDark: C.snailSkinDark, skinLight: '#ddd3ad', iris: '#6b4a2a', eye: 19, lashes: 0, bow: true,
  body: [
    { x: -165, y: -4 }, { x: -150, y: -24 }, { x: -90, y: -38 }, { x: -10, y: -46 }, { x: 70, y: -56 }, { x: 108, y: -100 },
    { x: 118, y: -158 }, { x: 146, y: -186 }, { x: 184, y: -178 }, { x: 206, y: -144 }, { x: 206, y: -102 }, { x: 190, y: -62 },
    { x: 200, y: -22 }, { x: 178, y: -2 }, { x: 0, y: 2 },
  ],
  stalks: [
    [{ x: 176, y: -176 }, { x: 186, y: -206 }, { x: 194, y: -236 }, { x: 198, y: -264 }],
    [{ x: 150, y: -180 }, { x: 146, y: -210 }, { x: 140, y: -238 }, { x: 132, y: -262 }],
  ],
};

export const SLUG: Omit<GastropodSpec, 'seed' | 'blinks'> = {
  shell: false, skin: C.slug, skinDark: C.slugDark, skinLight: C.slugLight, iris: '#3e6e8a', eye: 19, lashes: 4, lips: '#c8243c', pearls: true,
  body: [
    { x: -215, y: -4 }, { x: -205, y: -26 }, { x: -150, y: -62 }, { x: -70, y: -96 }, { x: 20, y: -112 }, { x: 88, y: -124 },
    { x: 122, y: -170 }, { x: 150, y: -198 }, { x: 192, y: -196 }, { x: 214, y: -160 }, { x: 212, y: -112 }, { x: 198, y: -70 },
    { x: 208, y: -22 }, { x: 186, y: -2 }, { x: 0, y: 2 },
  ],
  stalks: [
    [{ x: 184, y: -194 }, { x: 196, y: -230 }, { x: 204, y: -266 }, { x: 208, y: -300 }],
    [{ x: 156, y: -196 }, { x: 150, y: -232 }, { x: 142, y: -266 }, { x: 132, y: -296 }],
  ],
};
