import {
  Camera, type Framing, Particles, Spring, Stage, type Stereo, type V, clamp, envelope, fillGradient, grade, grain, hash, hatch,
  lerp, overshoot, ramp, screenSpace, sketch, vignette,
} from '../../src';
import T from './timings.json';
import { Gastropod, SLUG, SNAIL } from './Gastropod';
import { Judge } from './Judge';
import { Ladybug } from './Ladybug';
import { C, type Perf, ellipse } from './look';
import { score } from './sound';
import { BENCH, FLOOR, JAR, drawBench, drawFar, drawFloor, drawJar, drawMid, drawPeas } from './set';

const W = 1080, H = 1920;
type Line = { who: string; text: string; mode?: string; at: number; dur: number };
const L = T.lines as Line[];
const at = (i: number) => L[i].at, end = (i: number) => L[i].at + L[i].dur;

const LABEL: Record<string, string> = {
  remedios: 'LA FISCAL · REMEDIOS', ramon: 'EL ACUSADO · RAMÓN', juez: 'SU SEÑORÍA · DON ANSELMO', vanesa: 'LA TESTIGO · VANESA', narrador: 'CRÓNICA DE TRIBUNALES',
};

interface Shot { from: number; frame: (t: number) => Framing }

/**
 * "Juicio en el huerto": a courtroom sketch in pastel on blue-grey paper. The prize lettuce has been bitten;
 * the snail is accused; his alibi is a night in the cabbage with his ex, the slug; the bite marks are the judge's.
 */
export class HuertoScene extends Stage {
  private readonly cam = new Camera(540, { width: W, height: H, stiffness: 7, damping: 5, handheld: 4, ease: 3 });
  private readonly bug: Ladybug;
  private readonly snail: Gastropod;
  private readonly slug: Gastropod;
  private readonly judge: Judge;
  private readonly soil = new Particles({ seed: 5, gravity: 1800, drag: 0.6, floor: () => FLOOR + 8 });
  private readonly sweat = new Particles({ seed: 6, gravity: 1300, drag: 0.4, floor: () => FLOOR });
  private readonly leaf = new Particles({ seed: 7, gravity: 600, drag: 2.2, floor: () => BENCH.top - 4 });
  private readonly peas = Array.from({ length: 5 }, () => new Spring({ x: 0, y: 0 }, 140, 6));
  private readonly benchShake = new Spring({ x: 0, y: 0 }, 400, 14);
  private shots: Shot[];
  private shot = -1;
  private prevT = -1;
  private gasp = 0;
  private sweatClock = 0;
  private slideClock = 0;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: T.duration, width: W, height: H, preroll: 0.6 });
    this.paper.light = { x: -0.55, y: 0.85 };
    this.bug = new Ladybug(this.world, { x: 175, y: FLOOR });
    this.snail = new Gastropod(this.world, { x: 760, y: FLOOR }, -1, { ...SNAIL, seed: 1000, blinks: [2.6, 6.9, 12.1, 18.6, 24.4, 28.8] });
    this.slug = new Gastropod(this.world, { x: 1480, y: FLOOR }, -1, { ...SLUG, seed: 1100, blinks: [17.2, 19.9, 22.0, 25.6, 29.6] });
    this.judge = new Judge(this.world, 540, BENCH.top);
    const teethShot = at(9) + 1.3;
    this.shots = [
      { from: 0, frame: t => ({ x: 350, y: 1170, zoom: 1.5 + 0.12 * ramp(t, 0, 2.3), handheld: 7 }) },
      { from: at(1) - 0.04, frame: t => ({ x: 540, y: 990, zoom: 1.0 + 0.07 * ramp(t, at(1), at(2)), handheld: 3 }) },
      { from: at(2), frame: t => ({ x: lerp(330, 650, ramp(t, at(2) + 0.4, end(2) - 0.2)), y: 1200, zoom: 1.4, handheld: 4 }) },
      { from: at(3), frame: t => ({ x: 680, y: 1210, zoom: 1.95 + 0.1 * ramp(t, at(3), end(3)), handheld: 9 }) },
      { from: at(4), frame: t => ({ x: 540, y: 700, zoom: 1.55 + 0.15 * ramp(t, at(4), end(4)), handheld: 4 }) },
      { from: at(5), frame: () => ({ x: 655, y: 1190, zoom: 2.45, handheld: 3 }) },
      { from: at(6), frame: () => ({ x: 205, y: 1130, zoom: 2.15, roll: 0.06, handheld: 12 }) },
      { from: at(7), frame: t => ({ x: lerp(900, 930, ramp(t, at(7), end(7))), y: 1215, zoom: 1.38, handheld: 4 }) },
      { from: at(8), frame: () => ({ x: 540, y: 990, zoom: 1.0, handheld: 10 }) },
      { from: at(9), frame: () => ({ x: 940, y: 1200, zoom: 1.55, handheld: 4 }) },
      { from: teethShot, frame: t => ({ x: 540, y: 715, zoom: 2.35 + 0.2 * ramp(t, teethShot, at(10) + 1.4), handheld: 3 }) },
      { from: at(10) + 1.55, frame: () => ({ x: 540, y: 800, zoom: 1.45, handheld: 4 }) },
      { from: at(11), frame: t => ({ x: 560, y: 1000, zoom: lerp(1.12, 0.98, ramp(t, at(11), T.duration)), handheld: 3 }) },
    ];
  }

  private speaking(t: number): number { return L.findIndex(l => t >= l.at && t < l.at + l.dur); }
  private lastLine(t: number): number { let k = -1; L.forEach((l, i) => { if (t >= l.at) k = i; }); return k; }
  private crossed(t: number, mark: number): boolean { return this.prevT < mark && t >= mark; }

  private mouthFor(who: string, t: number): number {
    const i = this.speaking(t);
    if (i < 0 || L[i].who !== who) return 0;
    const u = t - L[i].at, k = Math.abs(Math.sin(u * 17)) * 0.6 + Math.abs(Math.sin(u * 7.3 + 1)) * 0.4;
    const fade = ramp(u, 0, 0.06) * (1 - ramp(u, L[i].dur - 0.12, L[i].dur));
    return clamp(k * fade * (L[i].mode === 'whisper' ? 0.5 : L[i].mode === 'shout' ? 1.1 : 0.85));
  }

  private heads(): Record<string, V> {
    return { remedios: this.bug.headCenter(), ramon: this.snail.headWorld(), vanesa: this.slug.headWorld(), juez: this.judge.head(), narrador: this.judge.head() };
  }

  protected start(): void {
    this.shot = 0;
    this.cam.cut(this.shots[0].frame(0));
  }

  protected update(t: number, dt: number): void {
    const settling = this.settling;
    const i = settling ? -1 : this.speaking(t), last = settling ? -1 : this.lastLine(t);
    const heads = this.heads();
    const speakerHead = i >= 0 ? heads[L[i].who] : last >= 0 ? heads[L[last].who] : heads.juez;
    for (const a of [this.bug, this.snail, this.slug, this.judge]) Object.assign(a.perf, { mouth: 0, shout: 0, whisper: 0, look: speakerHead, blush: 0, sweat: 0, shock: 0 });
    this.bug.point = null;
    this.snail.retract = 0;
    this.slug.speed = 0;
    this.judge.lean = 0;
    const lettuce = { x: JAR.x + 30, y: FLOOR - 150 };

    // who talks
    const roles: [string, { perf: Perf }][] = [['remedios', this.bug], ['ramon', this.snail], ['vanesa', this.slug], ['juez', this.judge]];
    for (const [who, a] of roles) {
      a.perf.mouth = this.mouthFor(who, t);
      if (i >= 0 && L[i].who === who) {
        a.perf.shout = L[i].mode === 'shout' ? 1 : 0;
        a.perf.whisper = L[i].mode === 'whisper' ? 1 : 0;
      }
    }

    // Remedios: points at the evidence, follows the trail, points at the accused
    if (t < end(0) + 0.3) { this.bug.point = lettuce; this.bug.perf.look = lettuce; }
    if (t >= at(2) && t < end(2) + 0.2) {
      const u = ramp(t, at(2) + 0.4, end(2) - 0.2);
      this.bug.point = { x: lerp(JAR.x + 80, this.snail.root.x - 40, u), y: FLOOR - 40 - u * 120 };
      this.bug.perf.look = this.bug.point;
    }
    if (t >= at(6) && t < end(6) + 0.4) this.bug.point = this.snail.headWorld();
    this.bug.facing = 1;

    // Ramón
    if (t >= at(5) && t < at(7)) { this.snail.perf.blush = 1; this.snail.perf.look = this.bug.headCenter(); }
    if (t >= at(7) + 0.6 && t < at(8)) { this.snail.retract = 1; this.snail.perf.sweat = 1; this.snail.perf.blush = 1; this.snail.perf.look = this.slug.headWorld(); }
    if (t >= at(3) && t < end(3)) this.snail.perf.sweat = 1;
    if (t >= at(9) + 1.3) { this.snail.perf.look = this.judge.head(); this.snail.perf.shock = t < at(11) ? 1 : 0; }

    // Vanesa slides in on the shout before her line
    if (t >= at(6) + 0.1 && this.slug.root.x > 1085) this.slug.speed = 330 * ramp(t, at(6) + 0.1, at(6) + 0.5);
    if (t >= at(9) + 1.2) this.slug.perf.look = this.judge.head();
    else if (t >= at(7) && t < end(7)) this.slug.perf.look = this.snail.headWorld();

    // the judge
    const j = this.judge;
    j.raised = (t >= at(1) + 0.5 && t < at(1) + 1.05) || (t >= at(8) - 0.3 && t < at(8) + 0.05) || (t >= at(8) + 0.45 && t < at(8) + 0.72);
    if (t >= at(4) && t < end(4) + 0.2) { j.lean = 1; j.perf.look = this.snail.headWorld(); }
    if (t >= at(9) + 1.3) { j.perf.shock = t < at(10) ? 1 : 0; j.perf.blush = 1; j.perf.sweat = 1; j.lean = 0.5; }
    if (t >= at(10) + 1.7) j.carrot = 1;
    if (t >= at(10) && t < at(11)) j.perf.look = { x: 540, y: 1700 };
    if (this.crossed(t, at(10) + 0.05)) {
      j.jolt(-200);
      this.leaf.emit(j.teeth(), 1, { angle: -Math.PI / 2 - 0.5, spread: 0.2, speed: [380, 420], life: [8, 8], size: [1, 1] });
      this.cue('cough', { gain: 1 });
    }

    // the gallery gasps on every shout and every bang
    const shoutStart = L.findIndex(l => l.mode === 'shout' && this.crossed(t, l.at));
    if (!settling && shoutStart >= 0) {
      this.peas.forEach((p, k) => { p.vel.x += 260 + hash(k + shoutStart) * 120; });
      this.gasp = 1;
      this.cue('gasp', { pan: -0.6 });
      if (L[shoutStart].who === 'remedios') this.cue('flutter', { pan: -0.4 });
      if (L[shoutStart].who !== 'juez') this.cue('pop', { gain: 0.8 });
    }
    if (this.crossed(t, at(7) + 0.9)) { this.peas.forEach(p => { p.vel.x += 220; }); this.gasp = 1; this.cue('gasp', { pan: -0.6, gain: 1.3 }); }
    this.gasp = Math.max(0, this.gasp - dt * 0.9);
    for (const p of this.peas) p.step({ x: 0, y: 0 }, dt);

    // sweat
    this.sweatClock += dt;
    if (this.sweatClock > 0.28) {
      this.sweatClock = 0;
      for (const [a, head] of [[this.snail, this.snail.headWorld()], [this.judge, { x: this.judge.head().x - 70, y: this.judge.head().y - 60 }]] as const) {
        if (a.perf.sweat > 0.5) {
          this.sweat.emit(head, 1, { angle: -Math.PI / 2 + (hash(t * 13) - 0.5) * 2, spread: 0.6, speed: [160, 260], life: [0.9, 1.2], size: [9, 13] });
          this.cue('drip', { gain: 0.6, pan: (head.x - 540) / 600 });
        }
      }
    }
    // slime squelches while sliding
    this.slideClock += dt * Math.abs(this.slug.speed) / 60;
    if (this.slideClock > 1) { this.slideClock = 0; this.cue('squelch', { pan: 0.6 }); }

    this.bug.update(dt, t);
    this.snail.update(dt, t);
    this.slug.update(dt, t);
    j.update(dt, t);
    if (j.consumeHit()) {
      this.benchShake.vel.x += 140;
      this.soil.emit({ x: 560, y: BENCH.top }, 14, { angle: -Math.PI / 2, spread: 2.2, speed: [180, 520], life: [0.8, 1.4], size: [4, 10] });
      this.peas.forEach(p => { p.vel.x += 160; });
      this.cue('bang', { gain: 1, pan: 0 });
    }
    this.benchShake.step({ x: 0, y: 0 }, dt);
    this.soil.update(dt);
    this.sweat.update(dt);
    this.leaf.update(dt);
    if (!settling) this.prevT = t;
  }

  protected lateUpdate(t: number, dt: number): void {
    if (this.settling) return;
    let s = 0;
    this.shots.forEach((sh, k) => { if (t >= sh.from) s = k; });
    const f = this.shots[s].frame(t);
    if (s !== this.shot) {
      this.shot = s;
      this.cam.cut(f);
      this.cue('whoosh', { gain: s === 10 ? 1.6 : 1 });
    } else this.cam.frame(f, dt, t);
  }

  probe(): Record<string, unknown> {
    return {
      ...super.probe(), shot: this.shot, line: this.speaking(this.time), slug: Math.round(this.slug.root.x), zoom: +this.cam.zoom.toFixed(2),
      teeth: this.judge.teeth(), leaf: this.leaf.list.map(p => [Math.round(p.x), Math.round(p.y)]), cues: this.sound.cues.length,
    };
  }

  private lens(): number { return Math.pow(this.cam.zoom, -0.55); }

  protected draw(t: number, frame: number): void {
    const { ctx, paper, cam } = this;
    const lens = this.lens();
    fillGradient(ctx, [[0, '#6f8199'], [0.45, '#9eaab4'], [0.75, '#d8c3a1'], [1, '#c9a882']]);
    drawFar(paper, cam, t);
    // pastel hatching over the far scenery: the toned-paper sketch
    screenSpace(ctx);
    hatch(ctx, { x: 0, y: 0, w: W, h: H }, { seed: 11, boil: paper.boil, angle: -0.95, spacing: 26, length: 46, width: 3, colors: ['#f4ead2', '#c9d6e6', '#e9c79a'], alpha: 0.18, density: 0.55 });
    drawMid(paper, cam, t, lens);
    drawPeas(paper, cam, t, this.peas.map(p => Math.max(-10, p.pos.x * 0.12)), this.gasp, lens);

    cam.layer(paper, 1, v => {
      paper.edgeColor = 'rgba(255, 246, 232, 0.28)';
      this.judge.drawBack(paper, lens);
      drawBench(paper, lens, this.benchShake.pos.x * 0.04);
      this.judge.drawFront(paper, lens);
      drawFloor(paper, v);
      this.drawTrails(t, lens);
      this.drawSoil();
      drawJar(paper, lens, t, envelope(t, at(0), at(0) + 0.3, end(0), end(0) + 0.5));
      this.bug.draw(paper, lens);
      this.snail.draw(paper, lens);
      this.slug.draw(paper, lens);
      this.drawDrops(lens);
      this.drawNotes(t, lens);
    });

    vignette(ctx, [30, 26, 40], 0.42, 0.5);
    grade(ctx, 'saturate(1.06) contrast(1.04)');
    grain(ctx, frame, 0.07);
    this.drawUI(t);
  }

  private drawTrails(t: number, lens: number): void {
    const g = this.paper.context;
    const trail = (x0: number, x1: number, seed: number, color: string, glint: number) => {
      const pts: V[] = [];
      for (let x = x0; x <= x1; x += 12) pts.push({ x, y: FLOOR - 2 + Math.sin(x * 0.03 + seed) * 4 });
      g.save(); g.lineCap = 'round';
      g.strokeStyle = color; g.lineWidth = 14 * Math.max(0.7, lens); g.globalAlpha = 0.75;
      g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke();
      g.strokeStyle = '#ffffff'; g.lineWidth = 3 * lens; g.globalAlpha = 0.6;
      g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y - 4) : g.moveTo(p.x, p.y - 4))); g.stroke();
      if (glint > 0) {
        const gx = lerp(x0, x1, glint);
        const gr = g.createRadialGradient(gx, FLOOR - 4, 0, gx, FLOOR - 4, 40);
        gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(gx - 40, FLOOR - 44, 80, 80);
      }
      g.restore();
    };
    const sweep = t >= at(2) && t < end(2) ? ramp(t, at(2) + 0.4, end(2) - 0.2) : 0;
    trail(JAR.x + JAR.w / 2 - 10, this.snail.root.x - 120, 1, 'rgba(210, 235, 220, 0.85)', sweep);
    if (this.slug.root.x < 1460) trail(this.slug.root.x + 150, 1500, 2, 'rgba(255, 200, 190, 0.8)', 0);
  }

  private drawSoil(): void {
    const g = this.paper.context;
    this.soil.draw((p, u) => {
      g.globalAlpha = 1 - u * u;
      g.fillStyle = p.seed > 0.5 ? C.soil : '#8a6a52';
      g.beginPath(); g.ellipse(p.x, p.y, p.size, p.size * 0.8, p.seed * 6, 0, Math.PI * 2); g.fill();
    });
    g.globalAlpha = 1;
    this.leaf.draw((p) => {
      const a = p.age * 9 * (p.landed ? 0 : 1) + (p.landed ? 0.3 : 0);
      g.save(); g.translate(p.x, p.y); g.rotate(a);
      g.fillStyle = C.lettuce; g.strokeStyle = C.lettuceDark; g.lineWidth = 2;
      g.beginPath(); g.moveTo(-22, 0); g.quadraticCurveTo(-6, -18, 22, -4); g.quadraticCurveTo(4, 16, -22, 0); g.fill(); g.stroke();
      g.restore();
    });
  }

  private drawDrops(lens: number): void {
    const g = this.paper.context;
    this.sweat.draw((p, u) => {
      g.globalAlpha = 1 - u;
      g.fillStyle = '#bfe6ff';
      g.beginPath(); g.moveTo(p.x, p.y - p.size * 1.6); g.quadraticCurveTo(p.x + p.size, p.y, p.x, p.y + p.size * 0.8); g.quadraticCurveTo(p.x - p.size, p.y, p.x, p.y - p.size * 1.6); g.fill();
      g.strokeStyle = 'rgba(40,60,90,0.6)'; g.lineWidth = 1.6 * lens; g.stroke();
    });
    g.globalAlpha = 1;
  }

  /** Red-chalk courtroom annotations. */
  private drawNotes(t: number, lens: number): void {
    const g = this.paper.context, boil = this.paper.boil;
    // the trail arrow
    const ua = ramp(t, at(2) + 0.3, end(2) - 0.1) * (1 - ramp(t, at(3) - 0.2, at(3)));
    if (ua > 0.01) {
      const a = { x: JAR.x + 60, y: FLOOR - 70 }, b = { x: this.snail.root.x - 70, y: FLOOR - 110 };
      const pts: V[] = [];
      for (let k = 0; k <= 20 * ua; k++) { const u = k / 20; pts.push({ x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) - Math.sin(u * Math.PI) * 70 }); }
      if (pts.length > 1) {
        sketch(g, pts, { seed: 900, boil, jitter: 2.5, closed: false, passes: 2 }, { color: C.redChalk, width: 7 * lens });
        if (ua > 0.97) {
          const e = pts[pts.length - 1];
          sketch(g, [{ x: e.x - 26, y: e.y - 24 }, e, { x: e.x - 30, y: e.y + 16 }], { seed: 901, boil, jitter: 2, closed: false }, { color: C.redChalk, width: 7 * lens });
          g.save(); g.font = `900 ${Math.round(46 * Math.max(0.8, lens))}px "DM Sans", sans-serif`; g.fillStyle = C.redChalk; g.textAlign = 'center';
          g.fillText('BABA', (a.x + b.x) / 2, (a.y + b.y) / 2 - 90); g.restore();
        }
      }
    }
    // circle the judge's teeth
    const ut = ramp(t, at(9) + 1.6, at(9) + 2.2) * (1 - ramp(t, at(10) + 1.5, at(10) + 1.7));
    if (ut > 0.01) {
      const c = this.judge.teeth(), circle = ellipse({ x: c.x - 2, y: c.y + 14 }, 64, 46, 24).slice(0, Math.max(2, Math.round(24 * ut)));
      sketch(g, circle, { seed: 910, boil, jitter: 3, closed: false, passes: 2, gap: 0 }, { color: C.redChalk, width: 7 * lens });
      if (ut > 0.97) {
        g.save(); g.font = `900 ${Math.round(70 * lens)}px "DM Sans", sans-serif`; g.fillStyle = C.redChalk; g.textAlign = 'center';
        g.fillText('¡!', c.x + 110, c.y - 10); g.restore();
      }
    }
  }

  private drawUI(t: number): void {
    const ctx = this.ctx;
    screenSpace(ctx);
    // progress bar
    ctx.fillStyle = 'rgba(30, 28, 36, 0.55)'; ctx.fillRect(0, 0, W, 16);
    ctx.fillStyle = C.highlighter; ctx.fillRect(0, 0, W * clamp(t / T.duration), 16);
    // title ribbon: red legal tape
    const drop = overshoot(clamp(t / 0.45));
    ctx.save();
    ctx.translate(W / 2, 40 + 92 * drop);
    ctx.rotate(-0.025);
    ctx.fillStyle = 'rgba(20,10,20,0.35)'; ctx.fillRect(-470, -56, 940, 108);
    ctx.fillStyle = '#b8222b'; ctx.fillRect(-480, -64, 960, 108);
    ctx.fillStyle = '#d33a3f'; ctx.fillRect(-480, -64, 960, 10);
    ctx.strokeStyle = 'rgba(255, 230, 200, 0.55)'; ctx.setLineDash([12, 9]); ctx.lineWidth = 3; ctx.strokeRect(-468, -52, 936, 84);
    ctx.setLineDash([]);
    ctx.font = 'italic 700 74px "Crimson Text", serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff4e2';
    ctx.fillText('Juicio en el huerto', 0, 12);
    ctx.restore();
    // case tag
    ctx.save();
    ctx.translate(W / 2, 228); ctx.rotate(0.02);
    ctx.font = '700 32px "Anonymous Pro", monospace'; ctx.textAlign = 'center';
    const tag = t < at(10) + 0.9 ? 'CASO Nº 1 · LA LECHUGA CAMPEONA' : 'CASO Nº 1 · ¿JUSTICIA?';
    const tw = ctx.measureText(tag).width + 40;
    ctx.fillStyle = '#f4ead2'; ctx.fillRect(-tw / 2, -30, tw, 44);
    ctx.fillStyle = C.charcoal; ctx.fillText(tag, 0, 2);
    ctx.restore();

    // stamp
    const st = at(10) + 0.85;
    if (t >= st) {
      const u = clamp((t - st) / 0.22), s = lerp(2.4, 1, u * u);
      ctx.save();
      ctx.translate(W / 2 + 120, 470); ctx.rotate(-0.16); ctx.scale(s, s);
      ctx.globalAlpha = 0.88 * Math.min(1, u * 1.5);
      ctx.strokeStyle = '#c42630'; ctx.lineWidth = 9; ctx.strokeRect(-250, -62, 500, 124);
      ctx.lineWidth = 3; ctx.strokeRect(-236, -50, 472, 100);
      ctx.font = '900 76px "DM Sans", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#c42630';
      ctx.fillText('CASO CERRADO', 0, 27);
      ctx.restore();
    }

    // subtitles
    const i = this.speaking(t), k = i >= 0 ? i : (() => { const j = this.lastLine(t); return j >= 0 && t < end(j) + 0.25 ? j : -1; })();
    if (k >= 0) this.drawCaption(L[k], t);
    // sketch signature
    ctx.save(); ctx.font = '700 24px "Anonymous Pro", monospace'; ctx.fillStyle = 'rgba(244,234,210,0.6)'; ctx.textAlign = 'right';
    ctx.fillText('boceto del tribunal · 4 dic.', W - 30, H - 34); ctx.restore();
  }

  private drawCaption(line: Line, t: number): void {
    const ctx = this.ctx;
    const words = line.text.split(' ');
    // word timing by length (punctuation adds a little pause)
    const weight = words.map(w => w.length + (/[.,!?…]$/.test(w) ? 3 : 0) + 1);
    const total = weight.reduce((a, b) => a + b, 0);
    const u = clamp((t - line.at) / line.dur);
    let acc = 0, active = words.length - 1;
    for (let w = 0; w < words.length; w++) { acc += weight[w] / total; if (u < acc) { active = w; break; } }
    const shout = line.mode === 'shout', whisper = line.mode === 'whisper';
    const size = shout ? 92 : 84;
    ctx.save();
    ctx.font = `${whisper ? 'italic ' : ''}900 ${size}px "DM Sans", sans-serif`;
    const maxW = 960, space = ctx.measureText(' ').width;
    const rows: { w: string; i: number; width: number }[][] = [[]];
    let rowW = 0;
    words.forEach((w, idx) => {
      const ww = ctx.measureText(w.toUpperCase()).width;
      if (rowW + ww > maxW && rows[rows.length - 1].length) { rows.push([]); rowW = 0; }
      rows[rows.length - 1].push({ w: w.toUpperCase(), i: idx, width: ww });
      rowW += ww + space;
    });
    const lh = size * 1.08, y0 = 1560 - (rows.length - 1) * lh * 0.35;
    const pop = shout ? 1 + 0.12 * (1 - clamp((t - line.at) / 0.18)) : 1 + 0.05 * (1 - clamp((t - line.at) / 0.12));
    const shake = shout ? Math.sin(t * 60) * 3 * (1 - clamp((t - line.at) / 0.5)) : 0;
    ctx.translate(W / 2 + shake, y0); ctx.scale(pop, pop); ctx.translate(-W / 2, -y0);
    // speaker label
    const label = LABEL[line.who] ?? line.who.toUpperCase();
    ctx.font = '700 34px "Anonymous Pro", monospace';
    const lw = ctx.measureText(label).width + 36, ly = y0 - size * 0.95;
    ctx.fillStyle = '#f4ead2'; ctx.fillRect(W / 2 - lw / 2, ly - 32, lw, 44);
    ctx.fillStyle = C.charcoal; ctx.textAlign = 'center'; ctx.fillText(label, W / 2, ly);
    ctx.font = `${whisper ? 'italic ' : ''}900 ${size}px "DM Sans", sans-serif`;
    ctx.textAlign = 'left';
    rows.forEach((row, r) => {
      const width = row.reduce((a, b) => a + b.width, 0) + space * (row.length - 1);
      let x = W / 2 - width / 2;
      const y = y0 + r * lh + size * 0.35;
      for (const w of row) {
        const on = w.i === active, done = w.i < active;
        if (on) {
          ctx.save(); ctx.translate(x + w.width / 2, y - size * 0.32); ctx.rotate(-0.02 + (hash(w.i) - 0.5) * 0.03);
          ctx.fillStyle = C.highlighter; ctx.fillRect(-w.width / 2 - 12, -size * 0.52, w.width + 24, size * 0.98);
          ctx.restore();
        }
        ctx.lineJoin = 'round';
        ctx.strokeStyle = on ? 'rgba(0,0,0,0)' : C.charcoal; ctx.lineWidth = 14;
        if (!on) ctx.strokeText(w.w, x, y);
        ctx.fillStyle = on ? C.charcoal : done || u > 0 ? '#fff8ea' : '#fff8ea';
        ctx.fillText(w.w, x, y);
        x += w.width + space;
      }
    });
    ctx.restore();
  }

  soundtrack(sampleRate: number): Stereo | null {
    const v = (s: number) => this.videoTime(s);
    return score(this.sound.cues, v, {
      length: this.videoLength, stopA: v(at(6)), sting: v(at(7) + 0.85), resume: v(at(8) + 0.1), stopB: v(at(10)),
      stamp: v(at(10) + 0.85), outro: v(at(11) - 0.1),
    }, sampleRate);
  }
}
