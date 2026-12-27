import {
  Camera, Fire, Particles, Stage, clamp, envelope, fillGradient, grain, hash, keys, noise1, ramp, smooth, vignette, wash,
  type Framing, type Stereo, type V,
} from '../../src';
import T from './timings.json';
import { Chispi, Estela, Fosfi, Ruben, Traca } from './cast';
import { REST, type Toy, roundRect } from './Toy';
import { drawHud } from './hud';
import { BURSTS, drawBursts } from './sky';
import { score } from './sound';
import { M } from './marks';
export { M };

const W = 1080, H = 1920;
export const LINES = T.lines;
const line = (i: number) => LINES[i];
const end = (i: number) => LINES[i].at + LINES[i].dur;

const speaking = (who: string, t: number) => LINES.some(l => l.who === who && t >= l.at && t < l.at + l.dur);

export class PolvoraScene extends Stage {
  private readonly cam = new Camera(540, { width: W, height: H, stiffness: 7, damping: 5, handheld: 4, ease: 3 });
  readonly chispi: Chispi; readonly traca: Traca; readonly ruben: Ruben; readonly estela: Estela; readonly fosfi: Fosfi;
  private readonly cast: Toy[];
  private readonly match = new Fire({ x: 900, y: 935 }, { seed: 7, width: 46, height: 86, sparks: 16 });
  private matchHeat = 0;
  readonly sparks = new Particles({ seed: 3, gravity: 520, drag: 1.2 });
  readonly confetti = new Particles({ seed: 4, gravity: 420, drag: 2.2, floor: () => 1250 });
  readonly smoke = new Particles({ seed: 5, gravity: -40, drag: 1.4 });
  private popsDone = 0;
  private shot = '';
  private kissed = -Infinity;
  private flash = 0;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: T.duration, width: W, height: H, fps: 30, preroll: 0.6 });
    this.paper.light = { x: 0.55, y: 0.8 };
    this.paper.shadowColor = 'rgba(4,2,20,0.55)';
    this.chispi = new Chispi(this.world, 395, 1255);
    this.traca = new Traca(this.world, 215, 1290);
    this.ruben = new Ruben(this.world, 572, 1330);
    this.estela = new Estela(752, 1330);
    this.fosfi = new Fosfi(905, 1330);
    this.cast = [this.traca, this.chispi, this.ruben, this.estela, this.fosfi];
  }

  protected start(): void { this.cam.cut(this.framing(0)); }

  private framing(t: number): Framing & { name: string } {
    const r = this.ruben;
    if (t < 2.1) return { name: 'hook', x: 410, y: 1212, zoom: 2.25 - ramp(t, 0, 2) * 0.12, handheld: 10 };
    if (t < 4.92) return { name: 'wide', x: 560, y: 1080, zoom: 0.93 + ramp(t, 2.1, 4.9) * 0.06, handheld: 3 };
    if (t < 8.12) return { name: 'traca', x: 290, y: 1232, zoom: 2.0, handheld: 4 };
    if (t < 10.47) return { name: 'chispi', x: 400, y: 1212, zoom: 2.2, handheld: 12 };
    if (t < 13.7) return { name: 'ruben', x: 610, y: 1180, zoom: 1.6 + ramp(t, 10.5, 13.6) * 0.12, handheld: 4 };
    if (t < 15.92) return { name: 'pareja', x: 835, y: 1130, zoom: 1.62, handheld: 3 };
    if (t < 18.17) return { name: 'rubenGrita', x: 575, y: 1160, zoom: 2.1, handheld: 13, roll: 0.05 };
    if (t < 20.6) return { name: 'estela', x: 775, y: 1072, zoom: 2.0, handheld: 3 };
    if (t < 23.03) return { name: 'cerilla', x: 905, y: 1135, zoom: 1.45, handheld: 4 };
    if (t < M.kiss) return { name: 'quieto', x: 640, y: 1185, zoom: 1.2, handheld: 9 };
    if (t < M.sky) {
      const up = Number.isFinite(r.lift) ? r.lift : 0;
      return { name: 'mecha', x: 600, y: Math.min(1185, 1330 - up + 120), zoom: 1.2 - ramp(t, M.kiss, M.kiss + 0.6) * 0.18, handheld: 9 };
    }
    if (t < M.after) return { name: 'cielo', x: 540, y: -420 + (t - M.sky) * 20, zoom: 0.95, handheld: 3 };
    if (t < 31.22) return { name: 'solo', x: 470, y: 1217, zoom: 1.9, handheld: 2 };
    if (t < 34.3) return { name: 'cenizas', x: 850, y: 1170, zoom: 1.85, handheld: 2 };
    return { name: 'final', x: 610, y: 1200, zoom: 1.22 + ramp(t, 34.6, 39) * 0.08, handheld: 3 };
  }

  protected update(t: number, dt: number): void {
    const { chispi, traca, ruben, estela, fosfi } = this;
    for (const c of this.cast) { c.intent = { ...REST }; c.lens = Math.pow(this.cam.zoom, -0.55) * 1.2; }
    if (this.settling) { for (const c of this.cast) c.update(dt, 0); return; }

    // everyone listens toward whoever talks
    const talkerX = (() => { const l = LINES.find(q => t >= q.at - 0.1 && t < q.at + q.dur + 0.3); const m: Record<string, number> = { chispi: chispi.x, traca: traca.x, ruben: ruben.x, estela: estela.x, fosfi: fosfi.x }; return l ? m[l.who] ?? null : null; })();
    for (const c of this.cast) if (talkerX !== null && Math.abs(talkerX - c.x) > 10) c.intent.look = Math.sign(talkerX - c.x) * 0.9;

    const say = (c: Toy, who: string) => { if (speaking(who, t)) c.intent.talk = 1; };
    say(chispi, 'chispi'); say(traca, 'traca'); say(ruben, 'ruben'); say(estela, 'estela'); say(fosfi, 'fosfi');

    // ---- Chispi
    const ci = chispi.intent;
    if (t < 2.1 || (t > line(3).at && t < end(3) + 0.1) || (t > line(9).at - 0.05 && t < M.kiss + 0.4)) {
      Object.assign(ci, { shock: 1, brow: 0.6, bounce: 14, shake: 4, armL: 2.5 + Math.sin(t * 16) * 0.4, armR: 2.5 + Math.cos(t * 16) * 0.4, look: 0 });
    }
    if (t > 4.9 && t < 8.1) { ci.shock = 0.6; ci.look = -0.9; ci.armR = 0.8; }
    if (t > 10.4 && t < 18.1) { ci.look = 0.9; ci.shock = 0.3; }
    if (t > M.kiss + 0.4 && t < M.after) { ci.squint = 2.3; ci.brow = -0.7; ci.shake = 3; ci.armL = 1.9; ci.armR = 1.9; }
    if (t >= M.after && t < M.latePop) {
      const wake = ramp(t, M.after, M.after + 0.6);
      ci.squint = 2.3 * (1 - wake); ci.look = keys(t, [[29.6, -0.8], [30.3, 0.8], [31.3, 0.9]]); ci.brow = 0.5; ci.armL = 0.9; ci.armR = 0.9;
      if (t > 31.2) { ci.look = 0.9; ci.brow = 0.8; }
    }
    if (t >= M.latePop) { ci.shock = envelope(t, M.latePop, M.latePop + 0.05, M.latePop + 0.8, M.latePop + 1.4); ci.brow = 0.3; ci.armL = 0.2; ci.armR = 0.2; ci.look = 0; }
    chispi.fuseLit = t > M.chispiLit && t < 25.85 ? 1 - ramp(t, 25.5, 25.85) : (t > M.latePop - 0.5 && t < M.latePop ? 1 : 0);
    chispi.fuseBurnt = Math.max(ramp(t, M.chispiLit, 25.85) * 0.5, ramp(t, M.latePop - 0.5, M.latePop));
    chispi.popped = t >= M.latePop ? 1 : 0;

    // ---- Traca
    const ti = traca.intent;
    if (t > line(2).at && t < end(2) + 0.2) { ti.squint = 0.9; ti.look = 0.9; ti.armR = 2.3; ti.lean = 0.08; ti.brow = 0.5; }
    if (t > line(5).at && t < end(5) + 0.2) { ti.squint = 0.9; ti.look = 0.9; ti.armR = 2.3; ti.armL = 0.5; ti.brow = 0.7; ti.lean = 0.1; }
    if (t > line(0).at && t < 2.1) { ti.shock = 0.7; }
    if (t > M.tracaLit) { ti.shock = 1; ti.armL = 2.6; ti.armR = 2.6; ti.shake = 5; }
    traca.fuseLit = t > M.tracaLit && t < M.boom ? 1 : 0;
    traca.visible = t < M.boom;

    // ---- Rubén
    const ri = ruben.intent;
    if (t > line(4).at && t < end(4) + 0.2) { ri.brow = 0.4; ri.squint = 0.4; ri.armL = 0.2; ri.armR = keys(t, [[10.6, 0.3], [11.4, 2.4], [12.6, 2.4], [13.3, 0.6]]); ri.lean = -0.05; }
    if (t > line(6).at && t < end(6) + 0.25) { ri.brow = -1; ri.shake = 4; ri.armL = 1.6; ri.armR = 2.4; ri.lean = 0.12; ri.bounce = 6; }
    if (t > line(7).at && t < end(7)) { ri.brow = -0.6; ri.look = 0.9; }
    if (t > M.kiss) { ri.shock = 1; ri.brow = 1; ri.armL = 2.8; ri.armR = 2.8; ri.look = 0; }
    ruben.fuseLit = t > M.rubenLit && t < M.launch ? 1 : 0;
    ruben.flame = t > M.launch - 0.06 ? 1 : 0;
    const la = Math.max(0, t - M.launch);
    ruben.lift = 0.5 * 2700 * la * la + 40 * la;
    if (t > M.launch - 0.3 && t < M.launch) ri.shake = 5;
    ruben.visible = t < 26.62;

    // ---- Estela
    const ei = estela.intent;
    if (t > line(7).at && t < end(7) + 0.3) { ei.brow = keys(t, [[18.2, -0.8], [19.0, -0.8], [19.4, 0.6]]); ei.armL = keys(t, [[18.2, 0.3], [18.5, 2.0]]); ei.armR = 1.9; ei.lean = -0.04; ei.squint = 0.3; }
    if (t > line(4).at && t < end(4)) { ei.squint = 0.5; ei.look = -0.9; ei.brow = 0.6; }
    if (t > line(8).at && t < M.kiss) { ei.look = 0.9; ei.blush = 1; ei.brow = 0.8; ei.happy = t > 22.8 ? 0.4 : 0; }
    if (t > 13.7 && t < 15.9) { ei.blush = 0.8; ei.look = 0.9; ei.happy = 0.3; }
    if (t > M.lean) { ei.lean = 0.2 * ramp(t, M.lean, M.lean + 0.8); ei.happy = ramp(t, 23.7, 24.0); }
    if (t > M.kiss) { estela.lit = t < 28.6 ? 1 : 1 - ramp(t, 28.6, 29.2); estela.burn = ramp(t, M.kiss + 0.2, 29.2); ei.happy = 1; ei.blush = 1; }
    if (t > M.after) { estela.lit = 0; estela.burn = 1; estela.burnt = 0.7; ei.lean = 0.17; ei.happy = 1; ei.blush = 0.6; estela.x = 735; }

    // ---- Fosfi
    const fi = fosfi.intent;
    if (t > line(8).at && t < end(8)) { fi.blush = 1; fi.look = -0.9; fi.armL = keys(t, [[20.7, 0.3], [21.2, 1.7]]); fi.brow = 0.6; }
    if (t > 13.7 && t < 15.9) { fi.blush = 1; fi.look = -0.9; fi.happy = 0.5; }
    if (t > line(6).at && t < end(6)) { fi.shock = 0.5; fi.look = -0.9; }
    // strike on the flap, then lean in
    fi.lean = keys(t, [[21.9, 0], [22.25, 0.56], [22.5, 0.5], [22.62, 0.2], [23.3, 0.08], [24.05, -0.21], [26, -0.21]]) + (t > M.lean ? 0 : 0);
    if (t > M.strike && t < M.after) { fi.shock = t < 23.3 ? 0.6 : 0; fi.happy = ramp(t, 23.5, 23.9); fi.blush = 1; fi.look = -0.9; }
    const lit = t > M.strike + 0.12;
    this.matchHeat = lit && t < 26.4 ? 1 - ramp(t, 25.8, 26.4) : 0;
    fosfi.flame = this.matchHeat;
    fosfi.burnt = ramp(t, 24.6, 26.6);
    fosfi.curl = ramp(t, 25.2, 27);
    if (t > M.after) { fi.lean = -0.12; fi.happy = t < 31.2 ? 1 : 0; fi.squint = t > 31.2 ? 0.5 : 0; fi.look = -0.9; fi.brow = 0.7; }

    // kiss → ignition
    if (!Number.isFinite(this.kissed)) {
      const d = Math.hypot(fosfi.head.x - estela.tip.x, fosfi.head.y - estela.tip.y);
      if ((t > M.lean + 0.5 && d < 70) || t > M.kiss + 0.05) { this.kissed = t; this.cue('ignite'); this.flash = 1; }
    }

    // traca pops
    if (t > M.pops && t < M.boom) {
      const n = Math.floor((t - M.pops) / 0.075);
      while (this.popsDone <= n) {
        this.popsDone++;
        const k = this.popsDone, a = hash(k * 7.1) * Math.PI * 2;
        const p = { x: traca.x + Math.cos(a) * 80 * hash(k), y: traca.floor - 40 - hash(k * 3.3) * 160 };
        this.sparks.emit(p, 14, { angle: 0, spread: Math.PI * 2, speed: [150, 420], life: [0.12, 0.32], size: [2, 4] });
        this.smoke.emit(p, 2, { angle: -Math.PI / 2, spread: 1.5, speed: [20, 80], life: [1.8, 3], size: [22, 40] });
        traca.kick(4 * (k % 2 ? 1 : -1)); this.cue('pop', { gain: 0.6 + hash(k * 1.7) * 0.4, pan: -0.5 });
      }
    }
    if (t >= M.boom && this.popsDone >= 0 && this.popsDone < 1000) {
      this.popsDone = 1000;
      const p = { x: traca.x, y: traca.floor - 110 };
      this.confetti.emit(p, 90, { angle: -Math.PI / 2, spread: 2.6, speed: [300, 900], life: [6, 12], size: [7, 14] });
      this.sparks.emit(p, 60, { angle: 0, spread: Math.PI * 2, speed: [250, 700], life: [0.2, 0.5], size: [2, 5] });
      this.smoke.emit(p, 10, { angle: -Math.PI / 2, spread: 2.4, speed: [40, 160], life: [2.5, 4.5], size: [40, 80] });
      this.cue('boomTraca'); this.flash = 0.8;
    }

    // sparkler and match sparks
    if (estela.lit > 0.05) {
      this.sparks.emit(estela.tip, 5, { angle: 0, spread: Math.PI * 2, speed: [120, 460], life: [0.15, 0.45], size: [1.5, 3.2] });
      if (estela.lit > 0.5 && Math.floor(t * 60) % 6 === 0) this.smoke.emit(estela.tip, 1, { angle: -Math.PI / 2, spread: 0.6, speed: [30, 60], life: [1.5, 2.5], size: [14, 26] });
    }
    if (t > M.strike - 0.15 && t < M.strike + 0.15) this.sparks.emit(fosfi.head, 6, { angle: Math.PI * 0.75, spread: 1.6, speed: [200, 500], life: [0.15, 0.35], size: [2, 3.5] });
    if (ruben.flame > 0 && ruben.visible) {
      const b = ruben.frame()({ x: 0, y: 40 });
      this.sparks.emit(b, 6, { angle: Math.PI / 2, spread: 0.7, speed: [200, 500], life: [0.2, 0.5], size: [2, 4] });
      if (ruben.lift < 160 && Math.floor(t * 60) % 2 === 0) this.smoke.emit(b, 1, { angle: Math.PI / 2, spread: 0.8, speed: [20, 70], life: [1.5, 2.6], size: [20, 38] });
    }
    if (chispi.fuseLit > 0 && Math.floor(t * 60) % 3 === 0) {
      const tip = chispi.fuse.pts[Math.max(1, Math.round(chispi.fuse.pts.length * (1 - chispi.fuseBurnt * 0.75)) - 1)];
      this.sparks.emit(tip, 3, { angle: -Math.PI / 2, spread: 2.5, speed: [60, 200], life: [0.1, 0.3], size: [1.5, 3] });
    }
    if (t > 25.85 && t < 29.4 && Math.floor(t * 60) % 9 === 0) {
      const tip = chispi.fuse.pts[2];
      this.smoke.emit(tip, 1, { angle: -Math.PI / 2, spread: 0.4, speed: [20, 40], life: [2, 3], size: [10, 18] });
    }
    if (t >= M.latePop && t < M.latePop + 1 / 60 + 1e-6) {
      const p = { x: chispi.x, y: chispi.floor - 120 };
      this.sparks.emit(p, 30, { angle: 0, spread: Math.PI * 2, speed: [150, 400], life: [0.15, 0.35], size: [2, 4] });
      this.smoke.emit(p, 6, { angle: -Math.PI / 2, spread: 2.4, speed: [30, 120], life: [2, 3.5], size: [30, 60] });
      chispi.kick(9); this.flash = 0.35; this.cue('latePop');
    }
    if (t >= M.latePop && t < M.latePop + 0.6) ci.bounce = 10 * (1 - ramp(t, M.latePop, M.latePop + 0.6));

    // match flame
    this.match.at.x = fosfi.head.x; this.match.at.y = fosfi.head.y - 18;
    this.match.update(dt, t, this.matchHeat * 1.1, -fosfi.intent.lean * 1.5);
    if (t > M.strike && t < M.strike + 0.02) this.cue('strike');

    this.flash = Math.max(0, this.flash - dt * 4);
    for (const c of this.cast) c.update(dt, t);
    this.sparks.update(dt); this.confetti.update(dt); this.smoke.update(dt);
    this.level('sparkler', estela.lit);
    this.level('fuse', Math.max(chispi.fuseLit, traca.fuseLit, ruben.fuseLit));
  }

  protected lateUpdate(t: number, dt: number): void {
    const f = this.framing(t);
    if (f.name !== this.shot) { this.shot = f.name; if (!this.settling) this.cam.cut(f); }
    this.cam.frame(f, dt, t);
  }

  probe() {
    return {
      ...super.probe(), shot: this.shot, zoom: +this.cam.zoom.toFixed(2), kissed: +this.kissed.toFixed?.(2),
      fosfiHead: { x: Math.round(this.fosfi.head.x), y: Math.round(this.fosfi.head.y) }, tip: { x: Math.round(this.estela.tip.x), y: Math.round(this.estela.tip.y) },
      rubenLift: Math.round(this.ruben.lift), sparks: this.sparks.list.length, confetti: this.confetti.list.length,
    };
  }

  protected draw(t: number): void {
    const { ctx, paper, cam } = this;
    const night = this.flash;
    fillGradient(ctx, [[0, '#07061f'], [0.45, '#140d3d'], [0.8, '#2a1656'], [1, '#3b1f63']]);

    // stars + moon
    cam.layer(paper, 0.04, v => {
      const c = paper.context;
      for (let i = 0; i < 260; i++) {
        const x = -200 + hash(i * 1.37) * 1500, y = -300 + hash(i * 2.71) * 1500;
        if (x < v.from || x > v.to || y < v.top || y > v.bottom) continue;
        const tw = 0.5 + 0.5 * Math.sin(t * (1.5 + hash(i) * 3) + i);
        c.fillStyle = `rgba(255,${230 + (i % 3) * 8},${200 + (i % 5) * 10},${0.25 + 0.6 * tw * hash(i * 9.1)})`;
        c.beginPath(); c.arc(x, y, 1 + hash(i * 4.4) * 2.2, 0, Math.PI * 2); c.fill();
      }
      const mx = 190, my = 360;
      const g = c.createRadialGradient(mx, my, 0, mx, my, 230);
      g.addColorStop(0, 'rgba(255,240,200,0.28)'); g.addColorStop(1, 'rgba(255,240,200,0)');
      c.fillStyle = g; c.fillRect(mx - 230, my - 230, 460, 460);
      paper.sheet({ shadow: 0, rim: { color: 'rgba(255,255,255,0.6)', width: 3 }, shade: { color: 'rgba(120,90,140,0.35)', width: 14 } }, () => {
        paper.blob(Array.from({ length: 16 }, (_, j) => ({ x: mx + Math.cos(j / 16 * Math.PI * 2) * 66, y: my + Math.sin(j / 16 * Math.PI * 2) * 66 })), '#fff0c8', { seed: 201, tear: 0.8 });
        paper.inside(() => { for (const [cx, cy, r] of [[-20, -14, 14], [18, 10, 10], [-6, 26, 8], [26, -24, 6]]) paper.blob(Array.from({ length: 10 }, (_, j) => ({ x: mx + cx + Math.cos(j / 10 * Math.PI * 2) * r, y: my + cy + Math.sin(j / 10 * Math.PI * 2) * r })), '#ecd6a6', { seed: 210 + r, tear: 0.4 }); });
      });
    });

    // distant fireworks (aftermath, ending)
    cam.layer(paper, 0.15, () => drawBursts(paper.context, t, BURSTS.filter(b => b.depth === 0.15)));

    // skyline
    this.paper.edgeColor = 'rgba(255,255,255,0.05)';
    cam.layer(paper, 0.3, () => this.skyline(t));
    cam.layer(paper, 0.45, () => this.tower(t));
    cam.layer(paper, 0.5, () => drawBursts(paper.context, t, BURSTS.filter(b => b.depth === 0.5)));
    cam.layer(paper, 0.7, () => this.lights(t));
    this.paper.edgeColor = 'rgba(255,255,255,0.12)';
    cam.layer(paper, 0.85, () => this.parapet());

    // the action plane
    cam.layer(paper, 1, () => {
      drawBursts(paper.context, t, BURSTS.filter(b => b.depth === 1));
      this.floor();
      this.boxBack();
      this.drawSmoke(false);
      for (const c of [this.traca, this.ruben, this.chispi, this.estela]) c.draw(paper);
      this.fosfi.draw(paper);
      if (this.matchHeat > 0.02) { this.match.glow(paper, 260); this.match.draw(paper); }
      this.boxFront();
      this.drawConfetti();
      this.drawSparks();
      this.drawSmoke(true);
      this.glows(t);
    });

    vignette(ctx, [4, 2, 20], 0.55, 0.5);
    if (night > 0.01) wash(ctx, '#fff2d0', night * 0.45, 'screen');
    grain(ctx, Math.floor(t * 30), 0.07);
    drawHud(ctx, paper, t, this.duration);
    // fade in / out
    const fade = 1 - ramp(t, 0, 0.12) + ramp(t, this.duration - 0.5, this.duration);
    if (fade > 0.01) wash(ctx, '#000', clamp(fade));
  }

  private skyline(t: number): void {
    const paper = this.paper, c = paper.context;
    let x = -420;
    for (let i = 0; x < 1500; i++) {
      const w = 90 + hash(i * 3.1) * 130, h = 170 + hash(i * 5.3) * 330, top = 1330 - h;
      const tone = ['#251a52', '#2c1f5e', '#21184a'][i % 3];
      paper.piece([{ x, y: 1700 }, { x, y: top }, { x: x + w, y: top }, { x: x + w, y: 1700 }], tone, { seed: 300 + i, tear: 0.6, shadow: 0 });
      // lit windows
      for (let r = 0; r < Math.floor(h / 46); r++) for (let q = 0; q < Math.floor(w / 34); q++) {
        const hsh = hash(i * 100 + r * 10 + q);
        if (hsh < 0.42) continue;
        const flick = hsh > 0.97 ? 0.5 + 0.5 * Math.sin(t * 7 + i) : 1;
        c.fillStyle = hsh > 0.86 ? `rgba(120,220,255,${0.75 * flick})` : `rgba(255,${190 + Math.floor(hsh * 50)},110,${0.8 * flick})`;
        c.fillRect(x + 14 + q * 34, top + 22 + r * 46, 14, 20);
      }
      if (hash(i * 8.8) > 0.6) paper.line([{ x: x + w * 0.5, y: top }, { x: x + w * 0.5, y: top - 60 }], '#3b2f70', 3);
      x += w + 6;
    }
  }

  private tower(t: number): void {
    const paper = this.paper, c = paper.context, x = 300, top = 720;
    paper.sheet({ shadow: 4, rim: { color: 'rgba(160,190,255,0.35)', width: 2 }, shade: { color: 'rgba(5,2,25,0.35)', width: 10 } }, () => {
      paper.piece([{ x: x - 70, y: 1500 }, { x: x - 70, y: top + 90 }, { x: x - 52, y: top + 60 }, { x: x, y: top - 40 }, { x: x + 52, y: top + 60 }, { x: x + 70, y: top + 90 }, { x: x + 70, y: 1500 }], '#33296e', { seed: 400, tear: 0.6 });
      paper.inside(() => {
        for (let j = 0; j < 4; j++) paper.piece(roundRect(x - 18, top + 210 + j * 90, x + 18, top + 260 + j * 90, 14, 3), '#ffc65a', { seed: 410 + j, tear: 0.3 });
      });
    });
    // the clock: 23:58 → 00:00 at the sky cut
    const cy = top + 120, r = 42;
    const g = c.createRadialGradient(x, cy, 0, x, cy, r * 2.4);
    g.addColorStop(0, 'rgba(255,240,190,0.35)'); g.addColorStop(1, 'rgba(255,240,190,0)');
    c.fillStyle = g; c.fillRect(x - r * 2.4, cy - r * 2.4, r * 4.8, r * 4.8);
    c.fillStyle = '#fff4d6'; c.beginPath(); c.arc(x, cy, r, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#2a1f55'; c.lineWidth = 4; c.stroke();
    for (let j = 0; j < 12; j++) { const a = j / 12 * Math.PI * 2; c.lineWidth = 3; c.beginPath(); c.moveTo(x + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78); c.lineTo(x + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92); c.stroke(); }
    const minutes = t < M.sky ? 58 + ramp(t, 0, M.sky) * 1.98 : 60;
    const am = -Math.PI / 2 + (minutes / 60) * Math.PI * 2, ah = -Math.PI / 2 + ((23 + minutes / 60) / 12) * Math.PI * 2;
    c.lineCap = 'round';
    c.lineWidth = 6; c.beginPath(); c.moveTo(x, cy); c.lineTo(x + Math.cos(ah) * r * 0.5, cy + Math.sin(ah) * r * 0.5); c.stroke();
    c.lineWidth = 4; c.beginPath(); c.moveTo(x, cy); c.lineTo(x + Math.cos(am) * r * 0.8, cy + Math.sin(am) * r * 0.8); c.stroke();
  }

  private lights(t: number): void {
    const paper = this.paper, c = paper.context;
    const a = { x: -120, y: 640 }, b = { x: 1240, y: 600 };
    const pts: V[] = [];
    for (let i = 0; i <= 24; i++) { const u = i / 24; pts.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u + Math.sin(u * Math.PI) * 150 + Math.sin(t * 1.3 + u * 4) * 4 }); }
    paper.line(pts, '#1a1238', 3);
    const cols = ['#ff2e88', '#ffd34d', '#19e3ff', '#c6ff3a', '#ff7a3a'];
    for (let i = 1; i < 24; i++) {
      const p = pts[i], col = cols[i % 5], on = 0.6 + 0.4 * Math.sin(t * 3 + i * 1.7);
      const g = c.createRadialGradient(p.x, p.y + 10, 0, p.x, p.y + 10, 34);
      g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.save(); c.globalAlpha = 0.45 * on; c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(p.x - 34, p.y - 24, 68, 68); c.restore();
      c.fillStyle = col; c.beginPath(); c.ellipse(p.x, p.y + 10, 7, 10, 0, 0, Math.PI * 2); c.fill();
    }
  }

  private parapet(): void {
    const paper = this.paper;
    paper.sheet({ shadow: 8, rim: { color: 'rgba(200,220,255,0.6)', width: 3 }, shade: { color: 'rgba(10,5,40,0.4)', width: 18 } }, () => {
      paper.piece([{ x: -400, y: 1236 }, { x: 1500, y: 1236 }, { x: 1500, y: 1700 }, { x: -400, y: 1700 }], '#8f88c4', { seed: 500, tear: 0.8 });
      paper.inside(() => {
        paper.piece([{ x: -400, y: 1226 }, { x: 1500, y: 1226 }, { x: 1500, y: 1262 }, { x: -400, y: 1262 }], '#b4afe0', { seed: 501, tear: 0.6 });
        for (let j = 0; j < 12; j++) { const x = -380 + j * 170; paper.line([{ x, y: 1270 }, { x: x + 4, y: 1700 }], 'rgba(40,30,90,0.2)', 2); }
      });
    });
  }

  private floor(): void {
    const paper = this.paper;
    paper.piece([{ x: -600, y: 1440 }, { x: 1700, y: 1440 }, { x: 1700, y: 2600 }, { x: -600, y: 2600 }], '#5a2838', { seed: 600, tear: 0.6, shadow: 0 });
    for (let j = 0; j < 16; j++) paper.line([{ x: -600 + j * 150, y: 1440 }, { x: -900 + j * 190, y: 2600 }], 'rgba(20,5,20,0.35)', 3);
    for (let j = 0; j < 6; j++) paper.line([{ x: -600, y: 1480 + j * j * 26 }, { x: 1700, y: 1480 + j * j * 26 }], 'rgba(20,5,20,0.3)', 3);
  }

  private boxBack(): void {
    const paper = this.paper;
    paper.sheet({ shadow: 0, edge: true }, () => {
      paper.piece([{ x: 95, y: 1110 }, { x: 1000, y: 1110 }, { x: 1000, y: 1330 }, { x: 95, y: 1330 }], '#6b4426', { seed: 700, tear: 0.8 });
      paper.inside(() => paper.piece([{ x: 95, y: 1110 }, { x: 1000, y: 1110 }, { x: 1000, y: 1150 }, { x: 95, y: 1150 }], '#4a2c16', { seed: 701, tear: 0.6 }));
    });
  }

  private boxFront(): void {
    const paper = this.paper, k = Math.pow(this.cam.zoom, -0.55);
    // the open right flap with its striker strip
    paper.sheet({ shadow: 8, rim: { color: 'rgba(255,220,170,0.6)', width: 3 * k }, shade: { color: 'rgba(30,10,0,0.35)', width: 12 * k } }, () => {
      const flap = [{ x: 975, y: 1256 }, { x: 1010, y: 1300 }, { x: 1135, y: 1050 }, { x: 1100, y: 985 }];
      paper.piece(flap, '#b07a45', { seed: 710, tear: 0.8 });
      paper.inside(() => {
        paper.piece([{ x: 1010, y: 1180 }, { x: 1032, y: 1196 }, { x: 1102, y: 1052 }, { x: 1082, y: 1030 }], '#4a2a1a', { seed: 711, tear: 0.5 });
        const c = paper.context;
        for (let j = 0; j < 40; j++) { const u = hash(j * 3.3), w = hash(j * 7.7); c.fillStyle = 'rgba(200,150,110,0.6)'; c.fillRect(1014 + u * 72 + (1 - u) * 0, 1186 - u * 140 + w * 14, 2, 2); }
      });
    });
    paper.sheet({ shadow: 12, rim: { color: 'rgba(255,220,170,0.7)', width: 3.5 * k }, shade: { color: 'rgba(30,10,0,0.4)', width: 16 * k } }, () => {
      paper.piece([{ x: 70, y: 1250 }, { x: 1010, y: 1250 }, { x: 1020, y: 1475 }, { x: 60, y: 1475 }], '#c48c52', { seed: 720, tear: 1 });
      paper.inside(() => {
        paper.piece([{ x: 60, y: 1250 }, { x: 1020, y: 1250 }, { x: 1020, y: 1272 }, { x: 60, y: 1272 }], '#e0a868', { seed: 721, tear: 0.5 });
        paper.piece([{ x: 60, y: 1288 }, { x: 1020, y: 1288 }, { x: 1020, y: 1318 }, { x: 60, y: 1318 }], '#ff2e88', { seed: 722, tear: 0.5 });
        for (let j = 0; j < 9; j++) paper.piece(starPoly(150 + j * 100, 1380 + (j % 2) * 30, 16), j % 2 ? '#ffd34d' : '#19e3ff', { seed: 750 + j, tear: 0.3 });
        for (const [sx, sy] of [[130, 1320], [950, 1330], [120, 1430], [960, 1440]]) paper.piece(starPoly(sx, sy, 24), '#19e3ff', { seed: 730 + sx, tear: 0.4 });
        paper.piece([{ x: 60, y: 1440 }, { x: 1020, y: 1440 }, { x: 1020, y: 1475 }, { x: 60, y: 1475 }], 'rgba(60,20,0,0.3)', { seed: 740, tear: 0.4 });
      });
    });
  }

  private drawSparks(): void {
    const c = this.paper.context;
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    this.sparks.draw((p, u) => {
      c.strokeStyle = u < 0.3 ? 'rgba(255,255,230,1)' : u < 0.7 ? 'rgba(255,210,110,0.9)' : 'rgba(255,120,50,0.7)';
      c.lineWidth = p.size * (1 - u * 0.5);
      c.beginPath(); c.moveTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); c.lineTo(p.x, p.y); c.stroke();
    });
    c.restore();
  }

  private drawConfetti(): void {
    const c = this.paper.context, cols = ['#ff4d6d', '#ff7a3a', '#c42aa8', '#ffd34d'];
    this.confetti.draw(p => {
      const spin = p.landed ? 0.6 : Math.cos(p.age * (6 + p.seed * 8));
      c.save(); c.translate(p.x, p.y); c.rotate(p.seed * 6 + (p.landed ? 0 : p.age * 3));
      c.fillStyle = cols[Math.floor(p.seed * 4)]; c.fillRect(-p.size / 2, -p.size * 0.3 * Math.abs(spin), p.size, p.size * 0.6 * Math.abs(spin) + 1);
      c.restore();
    });
  }

  private drawSmoke(front: boolean): void {
    const c = this.paper.context;
    this.smoke.draw((p, u) => {
      if ((p.seed > 0.5) !== front) return;
      c.fillStyle = `rgba(190,180,215,${Math.sin(u * Math.PI) * 0.13})`;
      c.beginPath(); c.arc(p.x + Math.sin(p.age * 2 + p.seed * 9) * 8, p.y, p.size * (1 + u * 0.9), 0, Math.PI * 2); c.fill();
    });
  }

  private glows(t: number): void {
    const c = this.paper.context;
    // warm light from the burning things onto the box
    const lights: [V, number, string][] = [];
    if (this.estela.lit > 0) lights.push([this.estela.tip, 520 * this.estela.lit, 'rgba(255,200,120,0.32)']);
    if (this.traca.fuseLit > 0) lights.push([{ x: this.traca.x, y: this.traca.floor - 100 }, 300 + 120 * Math.abs(noise1(t * 20, 2)), 'rgba(255,120,80,0.35)']);
    if (this.ruben.flame > 0 && this.ruben.visible) lights.push([this.ruben.frame()({ x: 0, y: 60 }), 420, 'rgba(255,180,90,0.4)']);
    for (const [p, r, col] of lights) {
      const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.save(); c.globalCompositeOperation = 'screen'; c.fillStyle = g; c.fillRect(p.x - r, p.y - r, r * 2, r * 2); c.restore();
    }
    // flying sparks that light the fuses
    const arcs: [V, () => V, number, number][] = [
      [{ x: 820, y: 935 }, () => this.traca.fuse.pts[this.traca.fuse.pts.length - 1], M.kiss + 0.05, M.tracaLit],
      [{ x: 820, y: 935 }, () => this.ruben.fuse.pts[this.ruben.fuse.pts.length - 1], M.kiss + 0.1, M.rubenLit],
      [{ x: 820, y: 935 }, () => this.chispi.fuse.pts[this.chispi.fuse.pts.length - 1], M.kiss + 0.2, M.chispiLit],
    ];
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const [a, bf, t0, t1] of arcs) {
      if (t < t0 || t > t1) continue;
      const b = bf();
      for (let j = 0; j < 6; j++) {
        const u = clamp((t - t0) / (t1 - t0) - j * 0.03); if (u <= 0) continue;
        const x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u - Math.sin(u * Math.PI) * 160;
        c.fillStyle = `rgba(255,${230 - j * 20},${170 - j * 25},${1 - j * 0.15})`;
        c.beginPath(); c.arc(x, y, 7 - j, 0, Math.PI * 2); c.fill();
      }
    }
    c.restore();
  }

  soundtrack(sampleRate: number): Stereo | null { return score(this, sampleRate); }
}

function starPoly(cx: number, cy: number, r: number): V[] {
  return Array.from({ length: 10 }, (_, j) => { const a = -Math.PI / 2 + (j / 10) * Math.PI * 2, rr = j % 2 ? r * 0.45 : r; return { x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr }; });
}

export { smooth };
