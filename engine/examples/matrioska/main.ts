import {
  Camera, type Framing, Particles, type Pt, Stage, type Stereo, type V, World, blink, circlePoly, clamp, envelope, fillGradient,
  grade, grain, hash, keys, lerp, noise1, overshoot, ramp, rng, screenSpace, vignette,
} from '../../src';
import { Doll, type DollLook, ellipse, stroke } from './dolls';
import { Cat, Shepherd, drawRunaways } from './figures';
import { DURATION, KNOCKS, LINES, NAMES, T_FINAL, T_FUGA, T_LOLA_OPEN, T_OPEN, T_YAYA, WORDS, lineAt, speaking } from './script';
import { score } from './sound';

const W = 1080, H = 1920, FLOOR = 1250, TOP_SHELF = 330, SHELF_END = 1040;
const PETRA_X = 500, LOLA_X = 830, PASTOR_X = 172;

const PETRA: DollLook = {
  body: '#c8241c', bodyDark: '#8e1410', kerchief: '#f0b42a', kerchiefDark: '#c98612', dots: '#c8241c',
  apron: '#f7e6c6', petal: '#d92a2a', petalDark: '#a81616', leaf: '#2f7a3a', skin: '#f8dcc6', iris: '#3a5fa8', hair: '#5a2c14',
};
const LOLA: DollLook = {
  body: '#1f6f78', bodyDark: '#124a52', kerchief: '#d8304a', kerchiefDark: '#a31c34', dots: '#ffe2a6',
  apron: '#fbeed2', petal: '#ef7a2a', petalDark: '#c65114', leaf: '#3a8a3a', skin: '#fadfca', iris: '#2f7a3a', hair: '#3a1c0c',
};
const YAYA: DollLook = {
  body: '#7a5aa8', bodyDark: '#523a7a', kerchief: '#f2ece2', kerchiefDark: '#cfc4b4', dots: '#7a5aa8',
  apron: '#fbeed2', petal: '#d84a8a', petalDark: '#a82a64', leaf: '#3a7a4a', skin: '#f4d6c2', iris: '#6a4a2a', hair: '#e6e1da',
};

type Shot = Framing;
const fr = (x: number, zoom: number, floorScreen = 1290, handheld = 4, roll = 0): Shot => ({ x, y: FLOOR - (floorScreen - H / 2) / zoom, zoom, handheld, roll });

export class MatrioskaScene extends Stage {
  private readonly cam = new Camera(W / 2, { width: W, height: H, stiffness: 14, damping: 8, handheld: 4, ease: 3.2 });
  private readonly petra = new Doll(PETRA_X, FLOOR, 540, PETRA, 10);
  private readonly lola = new Doll(LOLA_X, FLOOR, 360, LOLA, 20);
  private readonly yaya = new Doll(0, 0, 250, YAYA, 30);
  private readonly pastor = new Shepherd(PASTOR_X, FLOOR);
  private readonly cat: Cat;
  private readonly wool: Pt[] = [];
  private readonly sparks = new Particles({ seed: 5, gravity: 260, drag: 1.4 });
  private readonly vines: { pts: V[]; w: number }[] = [];
  private readonly berries: { c: V; r: number }[] = [];
  private lastShot = -2;
  private prevT = 0;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: DURATION, width: W, height: H, preroll: 0.8 });
    this.paper.light = { x: 0.55, y: 0.8 };
    this.paper.shadowColor = 'rgba(8,2,2,0.55)';
    this.world.ground = () => 5000;
    this.cat = new Cat(this.world, 760, TOP_SHELF, { x: 640, y: TOP_SHELF + 8 });
    // the wool thread over the shelf end
    const root = this.world.point(SHELF_END - 6, FLOOR + 6, { mass: Infinity });
    this.wool.push(root, ...this.world.chain(root, 16, 26, { x: 0.05, y: 1 }, { mass: 0.06, drag: 0.02 }, 1).slice(1));
    // gold vines on the lacquer
    const r = rng(77);
    for (let v = 0; v < 16; v++) {
      let p = { x: -300 + r() * 1800, y: -300 + r() * 2600 }, a = r() * Math.PI * 2;
      const pts = [p];
      for (let i = 0; i < 9; i++) { a += (r() - 0.5) * 1.3; p = { x: p.x + Math.cos(a) * 60, y: p.y + Math.sin(a) * 60 }; pts.push(p); }
      this.vines.push({ pts, w: 3 + r() * 3 });
      for (let i = 2; i < pts.length; i += 3) this.berries.push({ c: pts[i], r: 9 + r() * 8 });
    }
  }

  protected start(): void { this.cam.cut(this.shot(0)); }

  private shot(t: number): Shot {
    const i = lineAt(t);
    switch (i) {
      case -1: case 0: return fr(680 + t * 10, 1.25 + t * 0.04, 1290, 8);
      case 1: return fr(540, 1.0 + (t - LINES[1].at) * 0.02, 1290, 3);
      case 2: return fr(300, 1.45, 1290, 4);
      case 3: return fr(LOLA_X, 1.75, 1290, 11, -0.03);
      case 4: return fr(PETRA_X, 1.45, 1290, 4);
      case 5: return fr(340, 1.3, 1290, 4);
      case 6: return fr(LOLA_X, 2.05, 1290, 15, 0.05);
      case 7: return t < T_OPEN ? fr(PETRA_X + 10, 1.35, 1290, 5) : fr(PETRA_X + 10, 1.12, 1330, 6);
      case 8: return { x: PETRA_X, y: 953 - 290 / 2.1, zoom: 2.1, handheld: 4 };
      case 9: return fr(LOLA_X, 1.75, 1290, 12, -0.04);
      case 10: return fr(560, 1.15, 1330, 4);
      case 11: return { x: PETRA_X + 40, y: 800, zoom: 1.55, handheld: 4 };
      case 12: return t < T_LOLA_OPEN ? fr(LOLA_X - 20, 1.55, 1290, 5) : fr(LOLA_X - 20, 1.4, 1330, 10);
      case 13: return { x: 960, y: 1500, zoom: 1.8, handheld: 6 };
      default: return fr(560, 1.0 + ramp(t, T_FINAL, DURATION) * 0.15, 1300, 3);
    }
  }

  protected update(t: number, dt: number): void {
    if (this.settling) { this.prevT = t; return; }
    const crossed = (at: number) => this.prevT < at && t >= at;
    const i = lineAt(t, 0);
    // dolls
    for (const [d, who] of [[this.petra, 'petra'], [this.lola, 'lola'], [this.yaya, 'yaya']] as const) {
      const talk = speaking(who, t);
      d.face.mouth = talk ? 0.35 + 0.45 * Math.abs(Math.sin(t * 17 + d.seed)) + 0.2 * noise1(t * 9, d.seed) : 0;
      d.face.blink = blink(t, [1.8 + d.seed * 0.05, 5.2, 9.4, 13.1, 19.6, 24.3, 27.2, 33.0].map(x => x + d.seed * 0.02));
    }
    for (const l of LINES) if (crossed(l.at) && l.who === 'lola' && l.mode === 'shout') { this.lola.jump(1.1); this.cat.flick(1); }
    // expressions
    const L = this.lola.face, P = this.petra.face, Y = this.yaya.face;
    L.brow = speaking('lola', t) && i !== 9 ? -1 : 0;
    L.shock = i === 9 || (i === 12 && t > T_LOLA_OPEN) ? 1 : 0;
    L.look = { x: -1, y: 0 };
    if (i === 2 || i === 5) L.look = { x: -1, y: 0.2 };
    P.look = i === 3 || i === 6 || i === 9 || i === 12 ? { x: 1, y: 0 } : i === 4 ? { x: 0.6, y: 0.5 } : { x: -0.2, y: 0.3 };
    if (i === 8 || i === 10) P.look = { x: -0.3, y: 1 };
    P.brow = i >= 4 && i <= 7 ? 0.8 : i === 11 ? -0.4 : 0;
    P.happy = 0;
    Y.happy = i === 8 && t < LINES[8].at + 1.2 ? 1 : 0;
    Y.look = { x: 1, y: -0.4 };
    // knocks inside Petra (before she opens)
    let knock = 0;
    for (const k of KNOCKS) if (t < T_OPEN) knock = Math.max(knock, envelope(t, k, k + 0.04, k + 0.08, k + 0.26));
    this.petra.knock = knock;
    for (const k of KNOCKS) if (crossed(k) && t < T_OPEN) this.petra.tilt.vel.x += 0.5 * (hash(k * 10) > 0.5 ? 1 : -1);
    // Petra opens: the top lifts and hovers, bobbing
    const po = ramp(t, T_OPEN, T_OPEN + 0.35), bob = Math.sin(t * 2.4) * 0.012 * po;
    this.petra.open = t < T_OPEN ? { x: 0, y: 0, a: 0 } : { x: 0.06 * po, y: -0.5 * overshoot(clamp((t - T_OPEN) / 0.45)) + bob, a: 0.16 * po };
    if (crossed(T_OPEN)) { this.petra.squash.vel.x += 3; this.sparks.emit(this.petra.rim(), 46, { angle: -Math.PI / 2, spread: 1.4, speed: [300, 900], life: [0.6, 1.4], size: [5, 12] }); }
    // the yaya rises inside
    const rise = t < T_YAYA ? 0 : overshoot(clamp((t - T_YAYA) / 0.5));
    const rim = this.petra.rim();
    this.yaya.x = rim.x - 6; this.yaya.floor = rim.y + 250 * lerp(0.95, 0.2, rise);
    if (crossed(T_YAYA + 0.1)) this.yaya.jump(0.4);
    // Lola opens: empty
    const lo = ramp(t, T_LOLA_OPEN, T_LOLA_OPEN + 0.3);
    this.lola.open = t < T_LOLA_OPEN ? { x: 0, y: 0, a: 0 } : { x: -0.05 * lo, y: -0.52 * overshoot(clamp((t - T_LOLA_OPEN) / 0.45)) + Math.sin(t * 2.7) * 0.01, a: -0.18 * lo };
    if (crossed(T_LOLA_OPEN)) this.lola.squash.vel.x += 3;
    // shepherd
    const ps = speaking('pastor', t);
    this.pastor.mouth = ps ? 0.4 + 0.5 * Math.abs(Math.sin(t * 15)) : 0;
    this.pastor.whisper = ramp(t, LINES[2].at - 0.3, LINES[2].at) * (1 - ramp(t, LINES[3].at, LINES[3].at + 0.3)) + ramp(t, LINES[5].at - 0.3, LINES[5].at) * (1 - ramp(t, LINES[6].at, LINES[6].at + 0.3));
    this.pastor.blink = blink(t, [3.1, 7.7, 12.0, 16.4, 22.8, 29.0, 34.5]);
    this.pastor.look = i === 3 || i === 6 || i === 9 ? 1 : 0.6;
    this.pastor.update(dt, this.pastor.whisper * 0.1 + (i === 13 ? -0.04 : 0));
    if (crossed(LINES[13].at)) this.pastor.hop.vel.y -= 400;
    // wool swings in the flashback
    if (crossed(T_FUGA)) for (let k = 6; k < this.wool.length; k++) this.wool[k].px -= 2.2 * (k / this.wool.length);
    // cat
    this.cat.awake = ramp(t, T_FINAL + 1.2, T_FINAL + 1.5);
    if (crossed(T_FINAL + 1.2)) this.cat.flick(1.6);
    this.cat.update(dt, t);
    this.petra.update(dt, 0);
    this.lola.update(dt, i === 6 ? 0.05 : 0);
    this.yaya.update(dt, Math.sin(t * 3) * 0.03);
    this.sparks.update(dt);
    this.prevT = t;
  }

  protected lateUpdate(t: number, dt: number): void {
    const i = lineAt(t), s = this.shot(t);
    const shotKey = i === 7 && t >= T_OPEN ? 70 : i === 12 && t >= T_LOLA_OPEN ? 120 : i;
    if (shotKey !== this.lastShot && !this.settling) { this.cam.cut(s); this.lastShot = shotKey; }
    else this.cam.frame(s, dt, t);
    const z = this.cam.zoom ** -0.55;
    this.petra.lens = this.lola.lens = this.yaya.lens = this.pastor.lens = z;
  }

  probe(): Record<string, unknown> {
    return { ...super.probe(), line: lineAt(this.time), zoom: +this.cam.zoom.toFixed(2), petraOpen: +this.petra.open.y.toFixed(2), yaya: Math.round(this.yaya.floor), lolaHop: Math.round(this.lola.hop.pos.y), woolEnd: Math.round(this.wool[this.wool.length - 1].x) };
  }

  protected draw(t: number, frame: number): void {
    const { ctx, paper, cam } = this;
    fillGradient(ctx, [[0, '#1a0c0a'], [0.5, '#120806'], [1, '#080303']]);
    cam.layer(paper, 0.6, () => this.drawWall(t));
    cam.layer(paper, 1, () => {
      this.drawShelves(paper.context);
      this.cat.draw(paper);
      this.drawWool(t);
      this.pastor.draw(paper);
      this.petra.draw(paper, t >= T_YAYA ? () => { this.yaya.draw(paper); this.drawGlasses(); } : undefined);
      this.lola.draw(paper, t >= T_LOLA_OPEN ? () => this.drawEmpty(t) : undefined);
      this.drawYarnBall();
      if (t >= T_FUGA && t < T_FINAL) this.drawFuga(t);
      this.drawSparks();
      this.drawKnocks(t);
    });
    this.drawGlow(t);
    vignette(ctx, [6, 1, 1], 0.75, 0.32);
    const flash = t >= T_FUGA && t < T_FINAL;
    if (flash) { grade(ctx, 'sepia(0.75) saturate(0.8) contrast(1.05)'); this.drawStamp('ANOCHE…', 0.5, t - T_FUGA); }
    if (t >= T_LOLA_OPEN && t < T_FUGA) this.drawStamp('¡VACÍA!', 0.82, t - T_LOLA_OPEN - 0.25, '#ff3b3b');
    grain(ctx, frame, 0.07);
    this.drawUI(t);
  }

  // ————— set —————
  private drawWall(t: number): void {
    const ctx = this.paper.context;
    ctx.save();
    const g = ctx.createRadialGradient(260, 500, 60, 400, 900, 1500);
    g.addColorStop(0, '#3a1810'); g.addColorStop(0.5, '#1d0b08'); g.addColorStop(1, '#0c0504');
    ctx.fillStyle = g; ctx.fillRect(-600, -600, 2400, 3400);
    ctx.lineCap = 'round';
    for (const v of this.vines) {
      ctx.strokeStyle = 'rgba(214,160,60,0.55)'; ctx.lineWidth = v.w;
      ctx.beginPath(); v.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
      for (let i = 1; i < v.pts.length; i += 2) {
        const p = v.pts[i], q = v.pts[i - 1], a = Math.atan2(p.y - q.y, p.x - q.x) + (i % 4 === 1 ? 1 : -1) * 1.1;
        ctx.fillStyle = 'rgba(226,176,70,0.6)';
        ctx.beginPath(); ctx.ellipse(p.x + Math.cos(a) * 18, p.y + Math.sin(a) * 18, 20, 7, a, 0, Math.PI * 2); ctx.fill();
      }
    }
    for (const b of this.berries) {
      for (let k = 0; k < 3; k++) {
        const c = { x: b.c.x + Math.cos(k * 2.1) * b.r, y: b.c.y + Math.sin(k * 2.1) * b.r };
        ctx.fillStyle = 'rgba(178,30,26,0.8)'; ctx.beginPath(); ctx.arc(c.x, c.y, b.r * 0.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,200,150,0.5)'; ctx.beginPath(); ctx.arc(c.x - b.r * 0.25, c.y - b.r * 0.25, b.r * 0.22, 0, Math.PI * 2); ctx.fill();
      }
    }
    // floating gold dust
    for (let i = 0; i < 40; i++) {
      const x = -200 + hash(i * 3.1) * 1500, y = ((hash(i * 7.7) * 2400 - t * (12 + hash(i) * 18)) % 2400 + 2400) % 2400 - 300;
      ctx.fillStyle = `rgba(255,214,120,${0.25 + 0.35 * Math.abs(Math.sin(t * 1.3 + i))})`;
      ctx.beginPath(); ctx.arc(x + Math.sin(t * 0.6 + i) * 14, y, 2 + hash(i * 1.3) * 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  private drawShelves(ctx: CanvasRenderingContext2D): void {
    const P = this.paper;
    // top shelf
    P.piece([{ x: -600, y: TOP_SHELF - 10 }, { x: 1700, y: TOP_SHELF - 10 }, { x: 1700, y: TOP_SHELF + 44 }, { x: -600, y: TOP_SHELF + 44 }], '#8e1712', { seed: 700, tear: 1, rim: { color: 'rgba(255,200,140,0.6)', width: 3 } });
    P.piece([{ x: -600, y: TOP_SHELF - 18 }, { x: 1700, y: TOP_SHELF - 18 }, { x: 1700, y: TOP_SHELF - 6 }, { x: -600, y: TOP_SHELF - 6 }], '#b8352a', { seed: 701, tear: 0.6, shadow: 0 });
    // lower shelf board and its end
    P.piece([{ x: -600, y: FLOOR - 16 }, { x: SHELF_END + 10, y: FLOOR - 16 }, { x: SHELF_END, y: FLOOR + 2 }, { x: -600, y: FLOOR + 2 }], '#b8352a', { seed: 702, tear: 0.6, shadow: 0 });
    P.piece([{ x: -600, y: FLOOR }, { x: SHELF_END, y: FLOOR }, { x: SHELF_END, y: FLOOR + 72 }, { x: -600, y: FLOOR + 72 }], '#901913', { seed: 703, tear: 1, rim: { color: 'rgba(255,200,140,0.7)', width: 3 } });
    // cabinet below
    P.piece([{ x: -600, y: FLOOR + 72 }, { x: SHELF_END - 30, y: FLOOR + 72 }, { x: SHELF_END - 30, y: 3000 }, { x: -600, y: 3000 }], '#170807', { seed: 704, tear: 1.2, shadow: 18 });
    ctx.save();
    ctx.strokeStyle = 'rgba(232,180,80,0.85)'; ctx.lineWidth = 3;
    for (const y of [FLOOR + 14, FLOOR + 58, TOP_SHELF + 6, TOP_SHELF + 32]) { ctx.beginPath(); ctx.moveTo(-600, y); ctx.lineTo(y > 1000 ? SHELF_END - 6 : 1700, y); ctx.stroke(); }
    ctx.fillStyle = 'rgba(244,200,96,0.95)';
    for (let x = -580; x < SHELF_END - 10; x += 34) { ctx.beginPath(); ctx.arc(x, FLOOR + 36, 4.5, 0, Math.PI * 2); ctx.fill(); }
    for (let x = -580; x < 1700; x += 34) { ctx.beginPath(); ctx.arc(x, TOP_SHELF + 19, 3.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = 'rgba(210,150,60,0.45)'; ctx.lineWidth = 4;
    for (const [x0, x1] of [[-40, 470], [510, 1000]]) ctx.strokeRect(x0, FLOOR + 110, x1 - x0, 900);
    ctx.restore();
  }

  private drawYarnBall(): void {
    const P = this.paper, c = { x: 1000, y: FLOOR - 34 };
    P.sheet({ shadow: 10, rim: { color: 'rgba(255,200,170,0.8)', width: 3 }, shade: { color: 'rgba(40,0,10,0.4)', width: 10 } }, () => {
      P.blob(circlePoly(c, 34, 20), '#c62a3c', { seed: 720, tear: 1.6 });
      P.inside(() => {
        const ctx = P.context;
        for (let k = 0; k < 6; k++) stroke(ctx, [{ x: c.x - 30, y: c.y - 20 + k * 9 }, { x: c.x, y: c.y - 26 + k * 11 }, { x: c.x + 30, y: c.y - 16 + k * 8 }], 'rgba(255,140,150,0.6)', 2.5);
      });
    });
    stroke(this.paper.context, [{ x: c.x + 20, y: c.y + 20 }, { x: SHELF_END - 6, y: FLOOR + 4 }], '#c62a3c', 4);
    stroke(this.paper.context, [{ x: c.x - 30, y: c.y - 50 }, { x: c.x + 20, y: c.y + 10 }], '#d8c39a', 4);
  }

  private drawWool(_t: number): void {
    this.paper.line(this.wool.map(p => ({ x: p.x, y: p.y })), '#c62a3c', 4);
  }

  private drawFuga(t: number): void {
    const s = clamp((t - T_FUGA) / (T_FINAL - T_FUGA - 0.4));
    const n = this.wool.length - 1, f = 0.12 + s * 0.72, i = Math.min(n - 1, Math.floor(f * n)), u = f * n - i;
    const a = this.wool[i], b = this.wool[i + 1];
    const at = { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) };
    drawRunaways(this.paper, at, Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2, Math.sin(t * 12));
  }

  private drawEmpty(t: number): void {
    const f = this.lola.frame(), ctx = this.paper.context;
    // cobweb and dust in the hollow
    ctx.save();
    ctx.strokeStyle = 'rgba(235,230,220,0.7)'; ctx.lineWidth = 1.6;
    const c = f({ x: 0.0, y: -0.6 });
    for (let k = 0; k < 7; k++) { const a = Math.PI + (k / 6) * Math.PI; ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + Math.cos(a) * 80, c.y + Math.sin(a) * 40 + 20); ctx.stroke(); }
    for (let r = 20; r < 80; r += 18) { ctx.beginPath(); ctx.ellipse(c.x, c.y + 20, r, r * 0.5, 0, Math.PI, Math.PI * 2); ctx.stroke(); }
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = 'rgba(255,240,210,0.6)';
      ctx.beginPath(); ctx.arc(c.x - 70 + hash(i) * 140, c.y - ((t - T_LOLA_OPEN) * 40 + hash(i + 3) * 160) % 180, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  private drawGlasses(): void {
    const f = this.yaya.topFrame(), ctx = this.paper.context, k = this.yaya.lens;
    ctx.save();
    ctx.strokeStyle = '#d9a63a'; ctx.lineWidth = 4 * k;
    for (const sx of [-1, 1]) { const c = f({ x: sx * 0.058, y: -0.805 }); ctx.beginPath(); ctx.arc(c.x, c.y, 0.05 * this.yaya.h, 0, Math.PI * 2); ctx.stroke(); }
    const a = f({ x: -0.012, y: -0.81 }), b = f({ x: 0.012, y: -0.81 });
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.restore();
    // knitting needles and a scrap of knitting
    const n0 = f({ x: -0.3, y: -0.52 }), n1 = f({ x: 0.14, y: -0.66 }), m0 = f({ x: 0.3, y: -0.52 }), m1 = f({ x: -0.14, y: -0.66 });
    stroke(ctx, [n0, n1], '#d8c39a', 5 * k);
    stroke(ctx, [m0, m1], '#d8c39a', 5 * k);
    this.paper.blob([f({ x: -0.08, y: -0.6 }), f({ x: 0.08, y: -0.61 }), f({ x: 0.07, y: -0.5 }), f({ x: -0.07, y: -0.49 })], '#c62a3c', { seed: 730, tear: 1.4 });
  }

  private drawSparks(): void {
    const ctx = this.paper.context;
    this.sparks.draw((p, u) => {
      ctx.fillStyle = `rgba(255,${200 + Math.round(hash(p.seed) * 50)},120,${1 - u})`;
      const s = p.size * (1 - u * 0.5);
      ctx.beginPath(); ctx.moveTo(p.x, p.y - s); ctx.lineTo(p.x + s * 0.35, p.y); ctx.lineTo(p.x, p.y + s); ctx.lineTo(p.x - s * 0.35, p.y); ctx.closePath(); ctx.fill();
    });
  }

  private drawKnocks(t: number): void {
    if (t > T_OPEN) return;
    const ctx = this.paper.context;
    KNOCKS.forEach((k, j) => {
      const u = (t - k) / 0.55;
      if (u < 0 || u > 1) return;
      const c = { x: PETRA_X + (j % 2 ? 70 : -80), y: FLOOR - 200 - u * 40 };
      ctx.save();
      ctx.globalAlpha = 1 - u * u;
      ctx.translate(c.x, c.y); ctx.rotate((j % 2 ? 0.15 : -0.15)); ctx.scale(overshoot(clamp(u * 3)), overshoot(clamp(u * 3)));
      ctx.font = 'italic 900 64px Roboto';
      ctx.textAlign = 'center'; ctx.lineWidth = 10; ctx.strokeStyle = '#2a0a04'; ctx.strokeText('¡TOC!', 0, 0);
      ctx.fillStyle = '#ffd25a'; ctx.fillText('¡TOC!', 0, 0);
      ctx.restore();
    });
  }

  private drawGlow(t: number): void {
    const ctx = this.ctx;
    ctx.save(); screenSpace(ctx);
    ctx.globalCompositeOperation = 'screen';
    const g = ctx.createRadialGradient(200, 300, 20, 200, 300, 1100);
    g.addColorStop(0, `rgba(255,170,80,${0.22 + 0.03 * Math.sin(t * 3)})`); g.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  private drawStamp(text: string, yFrac: number, since: number, color = '#f2d38a'): void {
    if (since < 0) return;
    const ctx = this.ctx, s = overshoot(clamp(since / 0.35));
    ctx.save(); screenSpace(ctx);
    ctx.translate(W / 2, H * yFrac - 420); ctx.rotate(-0.08); ctx.scale(s, s);
    ctx.font = '900 96px Roboto'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(text).width + 60;
    ctx.strokeStyle = color; ctx.lineWidth = 9; ctx.strokeRect(-w / 2, -66, w, 132);
    ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(20,6,4,0.85)'; ctx.strokeText(text, 0, 4);
    ctx.fillStyle = color; ctx.fillText(text, 0, 4);
    ctx.restore();
  }

  // ————— overlays: progress, ribbon title, big captions —————
  private drawUI(t: number): void {
    const ctx = this.ctx;
    ctx.save(); screenSpace(ctx);
    // progress: gold track with a tiny doll riding it
    const p = clamp(t / DURATION), x0 = 60, x1 = W - 60, px = lerp(x0, x1, p);
    ctx.fillStyle = 'rgba(20,6,4,0.75)'; roundRect(ctx, x0 - 6, 34, x1 - x0 + 12, 20, 10); ctx.fill();
    const pg = ctx.createLinearGradient(x0, 0, x1, 0); pg.addColorStop(0, '#f6d06a'); pg.addColorStop(1, '#e0952a');
    ctx.fillStyle = pg; roundRect(ctx, x0, 38, Math.max(12, px - x0), 12, 6); ctx.fill();
    ctx.fillStyle = '#d8241c'; ctx.beginPath(); ctx.ellipse(px, 44, 13, 17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f0b42a'; ctx.beginPath(); ctx.arc(px, 30, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f8dcc6'; ctx.beginPath(); ctx.arc(px, 31, 6, 0, Math.PI * 2); ctx.fill();
    // ribbon title
    const rib = 0.6 + 0.4 * overshoot(clamp(t / 0.5));
    ctx.save(); ctx.translate(W / 2, 150); ctx.scale(rib, rib); ctx.rotate(-0.015);
    const rw = 470;
    ctx.fillStyle = '#7e0f0c';
    for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * (rw - 20), -42); ctx.lineTo(sx * (rw + 50), -42); ctx.lineTo(sx * (rw + 22), 8); ctx.lineTo(sx * (rw + 50), 58); ctx.lineTo(sx * (rw - 20), 58); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = '#c4201a'; ctx.beginPath(); ctx.moveTo(-rw, -52); ctx.quadraticCurveTo(0, -70, rw, -52); ctx.lineTo(rw, 48); ctx.quadraticCurveTo(0, 30, -rw, 48); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f2c45a'; ctx.lineWidth = 4; ctx.stroke();
    ctx.font = 'italic 700 50px Lora'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff3d6'; ctx.fillText('¡Mamá lleva a OTRA dentro!', 0, -6);
    ctx.restore();

    // caption
    const li = lineAt(t, 0);
    const line = LINES[li];
    if (line && t <= line.at + line.dur + 0.5) {
      const words = WORDS[li];
      const font = '900 92px Roboto';
      ctx.font = font;
      const space = ctx.measureText(' ').width, maxW = 940;
      // pages of two rows
      const rows: { w: typeof words; width: number }[] = [];
      let cur: typeof words = [], cw = 0;
      for (const w of words) {
        const ww = ctx.measureText(w.text).width;
        if (cur.length && cw + space + ww > maxW) { rows.push({ w: cur, width: cw }); cur = []; cw = 0; }
        cw += (cur.length ? space : 0) + ww; cur.push(w);
      }
      if (cur.length) rows.push({ w: cur, width: cw });
      let active = words.findIndex(w => t >= w.at && t < w.end);
      if (active < 0) active = t < words[0].at ? 0 : words.length - 1;
      const rowOf = (wi: number) => rows.findIndex(r => r.w.some(w => w.index === wi));
      const page = Math.floor(rowOf(active) / 2);
      const shown = rows.slice(page * 2, page * 2 + 2);
      const base = 1500, lh = 112;
      const mode = line.mode ?? 'normal';
      const chip = mode === 'shout' ? '#e8262a' : mode === 'whisper' ? '#2a8a8e' : '#e2a12c';
      const pageStart = shown[0].w[0].at;
      const pop = overshoot(clamp((t - pageStart) / 0.18));
      // speaker plaque
      const name = NAMES[line.who] ?? '';
      if (name) {
        ctx.font = 'italic 700 40px Lora';
        const nw = ctx.measureText(name).width + 50;
        ctx.fillStyle = 'rgba(126,15,12,0.95)'; roundRect(ctx, W / 2 - nw / 2, base - 150, nw, 58, 29); ctx.fill();
        ctx.strokeStyle = '#f2c45a'; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = '#ffe3a0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(name, W / 2, base - 120);
      }
      ctx.font = font; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
      shown.forEach((r, ri) => {
        let x = W / 2 - r.width / 2;
        const y = base + ri * lh;
        for (const w of r.w) {
          const ww = ctx.measureText(w.text).width;
          const on = w.index === active;
          ctx.save();
          ctx.translate(x + ww / 2, y - 32);
          const sc = (on ? 1.08 : 1) * lerp(0.85, 1, pop);
          ctx.scale(sc, sc);
          if (on) { ctx.fillStyle = chip; roundRect(ctx, -ww / 2 - 14, -62, ww + 28, 100, 18); ctx.fill(); }
          ctx.lineJoin = 'round'; ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(16,4,2,0.95)';
          const said = t >= w.at;
          ctx.strokeText(w.text, -ww / 2, 32);
          ctx.fillStyle = on ? '#ffffff' : said ? '#fff3d6' : 'rgba(255,243,214,0.82)';
          ctx.fillText(w.text, -ww / 2, 32);
          ctx.restore();
          x += ww + space;
        }
      });
    }
    ctx.restore();
  }

  soundtrack(sampleRate: number): Stereo | null {
    return score(sampleRate, this.videoLength);
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
}

void World; void ellipse; void keys;
