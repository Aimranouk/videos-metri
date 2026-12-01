import {
  Camera, Mixer, Particles, Spring, Stage, circlePoly, clamp, drawSnow, easeInOut, fillGradient, grain, hash,
  instrument, keys, lerp, noise1, note, overshoot, ramp, rope, screenSpace, smoothstep, vignette, voice, wash,
  type Framing, type Pt, type Stereo, type V,
} from '../../src';
import timings from '../../../estrellas/2026-12-01/timings.json';

/**
 * "La bola dorada salió de la caja con un hijo": el 1 de diciembre se abre la caja de los adornos.
 * Rubí (bola roja) grita que Dorada ha salido con un hijo; Luces y el Ángel se acusan; el "hijo" es un
 * bombón envuelto en papel dorado, y la mano del niño de la casa se lo come. Remate: ahora mira a Dorada.
 */

const W = 1080, H = 1920;
type Line = { who: string; text: string; mode?: string; at: number; dur: number };
const LINES = timings.lines as Line[];
const DURATION = timings.duration;
const L = (i: number) => LINES[i];
const end = (i: number) => L(i).at + L(i).dur;

const P = {
  wallTop: '#141c3d', wallBot: '#27305e', stripe: 'rgba(255,255,255,0.035)',
  kraft: '#c8955f', kraftDark: '#9c6b3c', kraftIn: '#7a5130', tape: 'rgba(226,196,140,0.75)',
  red: '#d6283e', redHi: '#ff7a88', redLo: '#6e0d1f',
  gold: '#e8b931', goldHi: '#fff3b0', goldLo: '#7c5110',
  pine: '#1d6b4f', pineDark: '#0f3d2e',
  tissuePink: '#f6b8c8', tissueWhite: '#f7f1ea', ink: '#1a1030', skin: '#f4c7a1', skinLo: '#d99a78',
  pajamaA: '#2f8f6a', pajamaB: '#f3e9d2', choco: '#5a3420', chocoHi: '#8b5a3a',
};

/** 0…1 how much `who` is speaking at t (with a short attack/release), and which line. */
function speaking(who: string, t: number): number {
  let v = 0;
  for (const l of LINES) if (l.who === who) v = Math.max(v, smoothstep(l.at - 0.05, l.at + 0.08, t) * (1 - smoothstep(l.at + l.dur - 0.05, l.at + l.dur + 0.12, t)));
  return v;
}
function lineAt(t: number): number {
  let k = -1;
  for (let i = 0; i < LINES.length; i++) if (t >= LINES[i].at - 0.05) k = i;
  return k;
}

/** Expression of an ornament this frame. */
interface Face { talk: number; shock: number; fear: number; lean: number; look: V; blink: number; happy: number }

/** A Christmas ornament with a face: position springs for hops and leans, squash, eyes that look. */
class Orn {
  readonly off = new Spring({ x: 0, y: 0 }, 160, 11);
  readonly squash = new Spring({ x: 0, y: 0 }, 260, 12);
  readonly eye = new Spring({ x: 0, y: 0 }, 140, 16);
  face: Face = { talk: 0, shock: 0, fear: 0, lean: 0, look: { x: 0, y: 0 }, blink: 0, happy: 0 };
  constructor(readonly name: string, readonly base: V, readonly r: number, readonly seed: number) {}
  get c(): V { return { x: this.base.x + this.off.pos.x, y: this.base.y + this.off.pos.y }; }
  hop(v: number): void { this.off.vel.y -= v; this.squash.vel.x -= v / 90; }
  update(t: number, dt: number): void {
    const f = this.face, bob = Math.sin(t * 1.7 + this.seed) * 3;
    this.off.step({ x: f.lean * this.r * 0.35, y: bob + f.fear * Math.sin(t * 60) * 1.5 }, dt);
    this.squash.step({ x: f.talk * 0.03 * Math.sin(t * 22 + this.seed), y: 0 }, dt);
    const d = { x: f.look.x - this.c.x, y: f.look.y - this.c.y }, n = Math.hypot(d.x, d.y) || 1;
    this.eye.step({ x: (d.x / n) * Math.min(1, n / 200), y: (d.y / n) * Math.min(1, n / 200) }, dt);
  }
  mouth(t: number): number {
    const f = this.face;
    return clamp(f.talk * (0.25 + 0.75 * Math.abs(noise1(t * 9, this.seed))) + f.shock * 0.7);
  }
}

export class TrasteroScene extends Stage {
  private readonly cam = new Camera(540, { width: W, height: H, stiffness: 7, damping: 5.5, handheld: 3, ease: 3.2 });
  private readonly rubi = new Orn('rubi', { x: 385, y: 978 }, 92, 1);
  private readonly dorada = new Orn('dorada', { x: 640, y: 952 }, 112, 2);
  private readonly bombon = new Orn('bombon', { x: 808, y: 1002 }, 48, 3);
  private readonly angel = new Orn('angel', { x: 182, y: 838 }, 50, 4);
  private readonly luces = new Orn('luces', { x: 945, y: 905 }, 44, 5);
  private readonly cable: Pt[];
  private readonly cableHead: Pt;
  private readonly glitter = new Particles({ seed: 7, gravity: 260, drag: 1.4 });
  private readonly crumbs = new Particles({ seed: 9, gravity: 1400, drag: 0.4, floor: () => 1052 });
  private readonly sparks = new Particles({ seed: 11, gravity: 900, drag: 1.0 });
  private readonly hand = new Spring({ x: 790, y: -700 }, 40, 11);
  private held = false;
  private eaten = false;
  private prevT = -1;
  private shot = '';

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: DURATION, width: W, height: H, fps: 30, preroll: 0.6 });
    this.paper.light = { x: 0.45, y: 0.9 };
    this.world.ground = () => 1085;
    const anchor = this.world.point(905, 1080, { mass: Infinity });
    this.cableHead = this.world.point(945, 960, { mass: Infinity });
    this.cable = rope(this.world, anchor, this.cableHead, 150, 9, { drag: 0.06, friction: 0.6 });
  }

  protected start(): void { this.cam.cut(this.framing(0)); }

  /** Shot list from the voice timings. */
  private framing(t: number): Framing & { name: string } {
    const hy = this.hand.pos.y;
    if (t < L(1).at) return { name: 'hook', x: 560, y: 955, zoom: 1.28, handheld: 7 };
    if (t < L(2).at) return { name: 'wide', x: 540, y: 900, zoom: lerp(1.0, 1.06, ramp(t, L(1).at, L(2).at)), handheld: 3 };
    if (t < L(3).at) return { name: 'luces', x: 850, y: 930, zoom: 1.62, handheld: 4 };
    if (t < L(4).at) return { name: 'angel', x: 280, y: 900, zoom: 1.62, handheld: 3 };
    if (t < L(5).at) return { name: 'luces2', x: 870, y: 925, zoom: 1.9, handheld: 12 };
    if (t < L(6).at) return { name: 'rubi', x: 560, y: 965, zoom: 1.5, handheld: 4 };
    if (t < L(7).at) return { name: 'push', x: 700, y: 960, zoom: lerp(1.3, 1.6, ramp(t, L(6).at, L(7).at)), handheld: 2 };
    if (t < L(8).at) return { name: 'dorada', x: 715, y: 965, zoom: 1.75, handheld: 3 };
    if (t < L(9).at) return { name: 'angel2', x: 280, y: 900, zoom: 1.7, handheld: 3 };
    if (t < L(10).at) return { name: 'dorada2', x: 740, y: 985, zoom: 2.0, handheld: 3 };
    if (t < L(11).at - 0.1) return { name: 'hand', x: 600, y: 860, zoom: 1.0, handheld: 3 };
    if (t < L(12).at) return { name: 'unwrap', x: 680, y: clamp(hy + 520, 700, 960), zoom: 1.32, handheld: 9 };
    if (t < L(13).at) return { name: 'crunch', x: 560, y: 900, zoom: 1.0, handheld: t < 35 ? 10 : 3 };
    return { name: 'end', x: 640, y: 880, zoom: 1.2, handheld: 3 };
  }

  /** Where the wrist wants to be. */
  private handTarget(t: number): V {
    const a = L(10).at, g = L(11).at - 0.1;
    if (t < a + 0.4) return { x: 790, y: -700 };
    if (t < g) return { x: 795, y: lerp(-700, 690, easeInOut(ramp(t, a + 0.4, g - 0.2))) };
    if (t < 33.75) return { x: 760, y: lerp(690, 260, easeInOut(ramp(t, g + 0.15, g + 0.8))) };
    if (t < 35.1) return { x: 720, y: -900 };
    if (t < 41) return { x: 650 + Math.sin(t * 3) * 25, y: lerp(-900, 380, easeInOut(ramp(t, 35.1, 36.6))) };
    return { x: 650, y: 380 };
  }

  /** The fingertips' pinch point, relative to the wrist. */
  private pinch(): V { return { x: this.hand.pos.x + 12, y: this.hand.pos.y + 330 }; }

  private unwrap(t: number): number { return smoothstep(32.55, 33.45, t); }

  protected update(t: number, dt: number): void {
    if (this.settling) { this.prevT = t; return; }
    const crossed = (x: number) => this.prevT < x && t >= x;
    const k = lineAt(t);
    const who = k >= 0 ? L(k).who : '';
    const dor = this.dorada.c, bomb = this.bombon.c;
    const camLook = (o: Orn) => ({ x: o.c.x + (o.c.x < 540 ? 80 : -80), y: o.c.y + 220 });
    const speakerOrn = ({ rubi: this.rubi, angel: this.angel, luces: this.luces, dorada: this.dorada } as Record<string, Orn>)[who];
    const handOn = t > L(10).at + 0.6 && !(t > 33.9 && t < 35.4);
    const handPt = this.held ? this.pinch() : { x: this.hand.pos.x, y: this.hand.pos.y + 250 };

    for (const o of [this.rubi, this.dorada, this.bombon, this.angel, this.luces]) {
      const f = o.face;
      f.talk = speaking(o.name, t);
      f.shock = 0; f.fear = 0; f.lean = 0; f.happy = 0;
      f.look = speakerOrn && speakerOrn !== o ? speakerOrn.c : camLook(o);
      f.blink = blinkAt(t, o.seed);
    }
    // the hook: everybody stares at Dorada and the little one
    if (t < L(1).at + 0.6) {
      for (const o of [this.rubi, this.angel, this.luces]) { o.face.look = bomb; o.face.shock = 1 - ramp(t, L(1).at, L(1).at + 0.6); }
      this.dorada.face.look = { x: dor.x - 100, y: dor.y + 260 };
    }
    // Luces accused: shock, then his shout
    if (t > L(3).at + 1.4 && t < L(4).at) this.luces.face.shock = 0.8;
    if (t > L(4).at && t < end(4)) { this.angel.face.shock = 0.5; this.rubi.face.shock = 0.3; }
    // Rubí whispers toward the Angel, glancing at Dorada
    if (t > L(5).at && t < end(5)) { this.rubi.face.lean = -0.6; this.rubi.face.look = keys(t, [[L(5).at, 0], [L(5).at + 1.2, 1]]) > 0.5 ? dor : this.angel.c; }
    if (t > L(6).at && t < L(10).at) { for (const o of [this.rubi, this.angel, this.luces]) o.face.look = dor; }
    this.bombon.face.happy = t > L(7).at && t < L(10).at ? 0.6 : 0;
    if (t > L(9).at + 0.9 && t < L(10).at) this.bombon.face.look = { x: bomb.x, y: bomb.y - 300 };
    // the hand
    if (handOn) for (const o of [this.rubi, this.dorada, this.angel, this.luces, this.bombon]) { if (!(this.held && o === this.bombon)) o.face.look = handPt; }
    if (t > L(10).at + 1.2 && t < L(13).at + 3) for (const o of [this.rubi, this.dorada, this.angel, this.luces]) o.face.shock = Math.max(o.face.shock, 0.7);
    if (this.held) { this.bombon.face.fear = 1; this.bombon.face.shock = 1; }
    if (t > 35.3) { this.dorada.face.fear = 1; this.dorada.face.shock = 1; this.dorada.face.look = handPt; }

    // hops and impulses on the beats
    if (crossed(0.12)) { this.rubi.hop(900); this.glitter.emit({ x: 540, y: 1040 }, 70, { angle: -Math.PI / 2, spread: 1.3, speed: [300, 900], life: [1.2, 2.6], size: [3, 8] }); this.cue('open'); }
    if (crossed(L(2).at)) this.luces.hop(300);
    if (crossed(L(4).at)) { this.luces.hop(650); this.sparks.emit({ x: 918, y: 1010 }, 26, { angle: -Math.PI / 2, spread: 1.6, speed: [200, 600], life: [0.3, 0.7], size: [2, 5] }); }
    if (crossed(L(11).at)) this.rubi.hop(500);
    if (crossed(L(6).at + 0.2)) this.dorada.hop(180);

    // hand: grab, lift, unwrap, eat, come back
    this.hand.step(this.handTarget(t), dt);
    if (!this.held && !this.eaten && t > L(11).at - 0.25) this.held = true;
    if (this.held && this.hand.pos.y < -380) { this.held = false; this.eaten = true; }
    if (crossed(34.25)) {
      this.cue('crunch');
      for (let i = 0; i < 5; i++) this.crumbs.emit({ x: 600 + i * 50, y: -120 - i * 30 }, 9, { angle: Math.PI / 2, spread: 0.7, speed: [100, 400], life: [4, 7], size: [5, 13] });
    }

    for (const o of [this.rubi, this.dorada, this.bombon, this.angel, this.luces]) o.update(t, dt);
    const lc = this.luces.c;
    driveTo(this.cableHead, lc.x - 22, lc.y + 52);
    this.glitter.update(dt); this.crumbs.update(dt); this.sparks.update(dt);
    this.level('hand', Math.abs(this.hand.vel.y));
    this.prevT = t;
  }

  protected lateUpdate(t: number, dt: number): void {
    const f = this.framing(t);
    if (f.name !== this.shot) {
      const smooth = (this.shot === 'push' && f.name === 'dorada') || f.name === 'unwrap' || (this.shot === 'unwrap' && f.name === 'crunch') || f.name === 'end';
      if (this.shot && !smooth) this.cam.cut(f);
      this.shot = f.name;
    }
    this.cam.frame(f, dt, t);
  }

  probe(): Record<string, unknown> {
    return {
      ...super.probe(), shot: this.shot, line: lineAt(this.time), hand: { x: Math.round(this.hand.pos.x), y: Math.round(this.hand.pos.y) },
      held: this.held, eaten: this.eaten, rubi: Math.round(this.rubi.c.y), zoom: +this.cam.zoom.toFixed(2),
      cable: this.cable.map(p => `${Math.round(p.x)},${Math.round(p.y)}`).join(' '),
    };
  }

  // ───────────────────────────────── drawing ─────────────────────────────────

  protected draw(t: number): void {
    const { ctx, paper, cam } = this;
    fillGradient(ctx, [[0, P.wallTop], [1, P.wallBot]]);
    paper.edgeColor = 'rgba(255,240,220,0.10)';
    cam.layer(paper, 0.45, v => this.drawRoom(v, t));
    cam.layer(paper, 0.7, () => this.drawTree(t));
    paper.edgeColor = 'rgba(255, 246, 232, 0.28)';
    cam.layer(paper, 1, () => {
      this.drawBoxBack(t);
      this.drawAngel(t);
      this.drawRubi(t);
      this.drawCable(t);
      this.drawDorada(t);
      if (!this.held && !this.eaten) this.drawBombon(this.bombon.c, t, 0);
      this.drawTissue();
      this.drawBoxFront();
      this.drawFlaps(t);
      this.drawParticles(t);
      this.drawFoilFall(t);
      this.drawHand(t);
    });
    vignette(ctx, [8, 6, 24], 0.55, 0.42);
    // light floods in when the box opens
    const flood = keys(t, [[0, 0.3], [0.3, 0.38], [1.2, 0]]);
    if (flood > 0) wash(ctx, '#fff1c8', flood, 'screen');
    if (t > L(13).at) wash(ctx, '#0b0718', 0.25 * smoothstep(L(13).at, L(13).at + 0.4, t));
    this.drawNac(t);
    grain(ctx, Math.round(t * 30), 0.06);
    this.drawSubs(t);
    this.drawTitle(t);
  }

  private ly(y: number, d: number): number { return H / 2 + (y - H / 2) * d; }

  private drawRoom(v: { from: number; to: number; top: number; bottom: number }, t: number): void {
    const { paper, cam } = this, d = 0.45, g = paper.context;
    // wallpaper stripes with tiny paper stars
    g.save();
    for (let x = Math.floor(v.from / 60) * 60; x < v.to; x += 60) {
      g.fillStyle = P.stripe; g.fillRect(x, v.top, 26, v.bottom - v.top);
      for (let y = Math.floor(v.top / 120) * 120; y < v.bottom; y += 120) {
        const s = hash(x * 7.1 + y * 0.37);
        g.fillStyle = `rgba(255,214,140,${0.06 + s * 0.06})`;
        star(g, x + 43, y + (x % 120 === 0 ? 60 : 0), 6 + s * 4);
      }
    }
    g.restore();
    // window, with snow and rooftops outside
    const wx = cam.toLayer(230, d), wy = this.ly(380, d), ww = 330, wh = 470;
    const glass = [{ x: wx - ww / 2, y: wy - wh / 2 }, { x: wx + ww / 2, y: wy - wh / 2 }, { x: wx + ww / 2, y: wy + wh / 2 }, { x: wx - ww / 2, y: wy + wh / 2 }];
    paper.piece(glass.map((p, i) => ({ x: p.x + (i === 0 || i === 3 ? -22 : 22), y: p.y + (i < 2 ? -22 : 22) })), '#e9dcc4', { seed: 31, tear: 1.5, shadow: 6 });
    g.save();
    const gp = new Path2D(); glass.forEach((p, i) => (i ? gp.lineTo(p.x, p.y) : gp.moveTo(p.x, p.y))); gp.closePath(); g.clip(gp);
    const sky = g.createLinearGradient(0, wy - wh / 2, 0, wy + wh / 2); sky.addColorStop(0, '#0b1b3a'); sky.addColorStop(1, '#2b4a77');
    g.fillStyle = sky; g.fillRect(wx - ww / 2, wy - wh / 2, ww, wh);
    // rooftops
    g.fillStyle = '#0d1430';
    g.beginPath(); g.moveTo(wx - ww / 2, wy + wh / 2);
    for (let i = 0; i <= 8; i++) { const x = wx - ww / 2 + (i / 8) * ww, hh = 90 + hash(i * 3.3) * 110; g.lineTo(x, wy + wh / 2 - hh); g.lineTo(x + ww / 8, wy + wh / 2 - hh); }
    g.lineTo(wx + ww / 2, wy + wh / 2); g.fill();
    for (let i = 0; i < 14; i++) { if (hash(i * 9.7) < 0.45) continue; g.fillStyle = 'rgba(255,200,110,0.8)'; g.fillRect(wx - ww / 2 + 12 + hash(i * 1.3) * (ww - 30), wy + wh / 2 - 20 - hash(i * 5.1) * 70, 9, 12); }
    drawSnow(g, { seed: 5, density: 3, period: 1.1, speed: [40, 90], drift: 14, sway: 8, swayRate: 0.6, size: [1.5, 4], color: '#ffffff', alpha: [0.5, 0.95] },
      { from: wx - ww / 2, to: wx + ww / 2, top: wy - wh / 2, bottom: wy + wh / 2 }, t);
    g.restore();
    paper.piece([{ x: wx - 6, y: wy - wh / 2 }, { x: wx + 6, y: wy - wh / 2 }, { x: wx + 6, y: wy + wh / 2 }, { x: wx - 6, y: wy + wh / 2 }], '#e9dcc4', { seed: 32, tear: 0.8, shadow: 3 });
    paper.piece([{ x: wx - ww / 2, y: wy - 6 }, { x: wx + ww / 2, y: wy - 6 }, { x: wx + ww / 2, y: wy + 6 }, { x: wx - ww / 2, y: wy + 6 }], '#e9dcc4', { seed: 33, tear: 0.8, shadow: 3 });
    // floor and skirting
    const fy = this.ly(1150, d);
    paper.piece([{ x: v.from, y: fy - 26 }, { x: v.to, y: fy - 26 }, { x: v.to, y: fy + 4 }, { x: v.from, y: fy + 4 }], '#d9cdb8', { seed: 34, tear: 1, shadow: 4 });
    paper.piece([{ x: v.from, y: fy }, { x: v.to, y: fy }, { x: v.to, y: v.bottom }, { x: v.from, y: v.bottom }], '#4a3025', { seed: 35, tear: 1, shadow: 0 });
    g.save();
    for (let i = 1; i < 14; i++) { const y = fy + i * i * 9; g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 2; g.beginPath(); g.moveTo(v.from, y); g.lineTo(v.to, y); g.stroke(); }
    g.restore();
  }

  private drawTree(t: number): void {
    const { paper, cam } = this, d = 0.7, g = paper.context;
    const cx = cam.toLayer(905, d), base = this.ly(1150, d), top = this.ly(330, d);
    paper.sheet({ shadow: 10, rim: { color: 'rgba(160,230,190,0.5)', width: 3 }, shade: { color: 'rgba(0,10,8,0.45)', width: 14 } }, () => {
      paper.piece([{ x: cx - 22, y: base - 90 }, { x: cx + 22, y: base - 90 }, { x: cx + 24, y: base }, { x: cx - 24, y: base }], '#4b2c1c', { seed: 40, tear: 1 });
      const tiers = 5;
      for (let i = 0; i < tiers; i++) {
        const u = i / (tiers - 1), y0 = lerp(top, base - 300, u) - 40, y1 = lerp(top + 230, base - 70, u), hw = lerp(110, 300, u);
        const pts: V[] = [{ x: cx, y: y0 }];
        const n = 7;
        for (let k = 0; k <= n; k++) { const x = cx + hw - (2 * hw * k) / n; pts.push({ x, y: y1 + (k % 2 ? 18 : 0) }); }
        paper.piece(pts, i % 2 ? P.pine : '#237a59', { seed: 41 + i, tear: 2 });
      }
    });
    // bokeh fairy lights (the tree is still bare: its ornaments are in the box)
    paper.layer(1, () => {
      for (let i = 0; i < 30; i++) {
        const u = hash(i * 2.7), y = lerp(top + 60, base - 110, u), hw = lerp(80, 280, u) * (hash(i * 4.1) * 2 - 1);
        const tw = 0.55 + 0.45 * Math.sin(t * (1.5 + hash(i) * 2) + i);
        const col = ['255,196,90', '255,120,150', '140,220,255', '255,236,170'][i % 4];
        const gr = g.createRadialGradient(cx + hw, y, 0, cx + hw, y, 34);
        gr.addColorStop(0, `rgba(${col},${0.9 * tw})`); gr.addColorStop(0.25, `rgba(${col},${0.45 * tw})`); gr.addColorStop(1, `rgba(${col},0)`);
        g.fillStyle = gr; g.beginPath(); g.arc(cx + hw, y, 34, 0, Math.PI * 2); g.fill();
      }
    }, 'screen');
  }

  // box geometry (world): front rim at y 1062, back wall top at 1000
  private drawBoxBack(t: number): void {
    const { paper } = this, g = paper.context;
    // floor shadow
    g.save(); g.fillStyle = 'rgba(5,3,12,0.45)'; g.beginPath(); g.ellipse(540, 1572, 520, 34, 0, 0, Math.PI * 2); g.fill(); g.restore();
    paper.piece([{ x: 112, y: 1000 }, { x: 968, y: 1000 }, { x: 1004, y: 1070 }, { x: 76, y: 1070 }], P.kraftIn, { seed: 50, tear: 1.4, shadow: 0 });
    // warm light inside the open box
    paper.layer(0.5 * smoothstep(0, 0.4, t), () => {
      const gr = g.createRadialGradient(560, 920, 40, 560, 920, 560);
      gr.addColorStop(0, 'rgba(255,214,150,0.55)'); gr.addColorStop(1, 'rgba(255,214,150,0)');
      g.fillStyle = gr; g.fillRect(0, 300, 1080, 1100);
    }, 'screen');
  }

  private drawFlaps(t: number): void {
    const { paper } = this;
    const open = overshoot(ramp(t, 0.0, 0.42), 2.2);
    const flap = (hx: number, side: number, seed: number) => {
      const th = side < 0 ? lerp(0, -Math.PI / 2 - 0.42, open) : lerp(Math.PI, Math.PI * 1.5 + 0.42, open);
      const Lf = 330, v = { x: Math.cos(th) * Lf, y: Math.sin(th) * Lf };
      const A = { x: hx, y: 1064 }, B = { x: hx - 32 * side, y: 1000 };
      const poly = [A, B, { x: B.x + v.x, y: B.y + v.y }, { x: A.x + v.x, y: A.y + v.y }];
      paper.sheet({ shadow: 8, rim: { color: 'rgba(255,230,190,0.7)', width: 3 }, shade: { color: 'rgba(60,30,10,0.35)', width: 10 } }, () => {
        paper.piece(poly, side < 0 ? P.kraft : '#b98552', { seed, tear: 1.6 });
      });
    };
    flap(78, -1, 60);
    flap(1002, 1, 61);
  }

  private drawBoxFront(): void {
    const { paper } = this;
    const front = [{ x: 74, y: 1062 }, { x: 1006, y: 1062 }, { x: 990, y: 1572 }, { x: 90, y: 1572 }];
    paper.sheet({ shadow: 14, rim: { color: 'rgba(255,226,180,0.8)', width: 3 }, shade: { color: 'rgba(70,35,10,0.35)', width: 22 }, texture: 0.4 }, () => {
      paper.piece(front, P.kraft, { seed: 70, tear: 2 });
      paper.inside(() => {
        const g = paper.context;
        // corrugated rim, tape, scribbles
        g.fillStyle = '#e1b57f'; g.fillRect(70, 1058, 940, 12);
        g.strokeStyle = 'rgba(120,80,40,0.55)'; g.lineWidth = 2;
        g.beginPath(); for (let x = 74; x < 1006; x += 10) { g.moveTo(x, 1060); g.quadraticCurveTo(x + 5, 1072, x + 10, 1060); } g.stroke();
        paper.piece([{ x: 470, y: 1050 }, { x: 610, y: 1050 }, { x: 606, y: 1330 }, { x: 474, y: 1330 }], P.tape, { seed: 71, tear: 2.5 });
        g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(482, 1060, 18, 260);
        g.save(); g.translate(540, 1250); g.rotate(-0.05);
        g.font = '700 150px "Comic Relief"'; g.textAlign = 'center'; g.fillStyle = P.ink; g.globalAlpha = 0.88;
        g.fillText('NAVIDAD', 0, 0);
        g.font = '700 64px "Comic Relief"'; g.fillStyle = '#b3172b';
        g.fillText('¡FRÁGIL! ↑ ↑', -120, 120);
        g.font = '700 40px "Comic Relief"'; g.fillStyle = P.ink; g.globalAlpha = 0.7;
        g.fillText('NO TIRAR', 250, 110);
        g.restore();
      });
    });
  }

  private drawTissue(): void {
    const { paper } = this, r = this.rubi.off.pos.y;
    paper.sheet({ shadow: 6, rim: { color: 'rgba(255,255,255,0.8)', width: 2.5 }, shade: { color: 'rgba(120,40,70,0.25)', width: 10 }, texture: 0.5 }, () => {
      for (let i = 0; i < 11; i++) {
        const x = 100 + i * 86, y = 1052 + hash(i * 3.1) * 14 + (Math.abs(x - 385) < 130 ? Math.min(0, r * 0.05) : 0);
        const pts: V[] = [];
        for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2, rr = 52 + hash(i * 17 + k) * 26; pts.push({ x: x + Math.cos(a) * rr * 1.2, y: y + Math.sin(a) * rr * 0.6 }); }
        paper.piece(pts, i % 3 === 1 ? P.tissueWhite : P.tissuePink, { seed: 80 + i, tear: 3 });
      }
    });
  }

  // ── characters ──

  private eyes(o: Orn, c: V, s: number, t: number, o2: { lashes?: boolean; lid: string; iris: string; spread?: number; y?: number }): void {
    const { paper } = this, g = paper.context, f = o.face;
    const tall = 1 + f.shock * 0.25 - f.happy * 0.5, ex = 0.3 * s * (o2.spread ?? 1), ey = (o2.y ?? -0.08) * s;
    for (const side of [-1, 1]) {
      const e = { x: c.x + side * ex, y: c.y + ey }, rx = 0.17 * s, ry = 0.22 * s * tall;
      paper.piece(circlePoly(e, ry, 22, rx), '#fffaf2', { seed: o.seed * 10 + side + 2, tear: 0.5 });
      const ir = 0.12 * s * (1 - f.fear * 0.45), jx = f.fear * Math.sin(t * 50) * 1.5;
      const ip = { x: e.x + o.eye.pos.x * rx * 0.45 + jx, y: e.y + o.eye.pos.y * ry * 0.4 };
      g.save();
      g.beginPath(); g.ellipse(e.x, e.y, rx, ry, 0, 0, Math.PI * 2); g.clip();
      g.fillStyle = o2.iris; g.beginPath(); g.arc(ip.x, ip.y, ir, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.22)'; g.beginPath(); g.arc(ip.x, ip.y + ir * 0.35, ir * 0.7, 0, Math.PI); g.fill();
      g.fillStyle = '#0b0610'; g.beginPath(); g.arc(ip.x, ip.y, ir * 0.55, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(ip.x - ir * 0.35, ip.y - ir * 0.4, ir * 0.3, 0, Math.PI * 2); g.fill();
      // lid: blink, happy arcs
      const lid = Math.max(f.blink, f.happy * 0.55, (1 - f.shock) * 0.12);
      if (lid > 0.02) { g.fillStyle = o2.lid; g.fillRect(e.x - rx - 2, e.y - ry - 2, rx * 2 + 4, ry * 2 * lid + 2); }
      g.restore();
      g.strokeStyle = P.ink; g.lineWidth = Math.max(2, s * 0.035); g.lineCap = 'round';
      g.beginPath(); g.ellipse(e.x, e.y, rx, ry, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
      if (o2.lashes) {
        for (let k = 0; k < 3; k++) {
          const a = -Math.PI / 2 + side * (0.5 + k * 0.28), p0 = { x: e.x + Math.cos(a) * rx, y: e.y + Math.sin(a) * ry };
          g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p0.x + Math.cos(a) * s * 0.07 + side * 2, p0.y + Math.sin(a) * s * 0.07); g.stroke();
        }
      }
      // brow
      const bAng = side * (f.fear * 0.35 - f.shock * 0.1 + (o.face.talk > 0 && o.name === 'luces' ? -0.25 : 0));
      const by = e.y - ry - s * (0.08 + f.shock * 0.06);
      g.lineWidth = Math.max(3, s * 0.05);
      g.beginPath(); g.moveTo(e.x - rx * 0.8, by + Math.sin(bAng) * rx * -0.8); g.lineTo(e.x + rx * 0.8, by + Math.sin(bAng) * rx * 0.8); g.stroke();
    }
  }

  private mouth(o: Orn, c: V, s: number, t: number): void {
    const g = this.paper.context, m = o.mouth(t), f = o.face;
    const mc = { x: c.x + o.eye.pos.x * s * 0.06, y: c.y + 0.3 * s };
    g.save();
    if (m > 0.08) {
      const w = s * (0.18 + m * 0.08 + f.fear * 0.08), h = s * (0.05 + m * 0.2);
      g.fillStyle = '#3a0d1c'; g.beginPath(); g.ellipse(mc.x, mc.y, w, h, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ff7f99'; g.beginPath(); g.ellipse(mc.x, mc.y + h * 0.5, w * 0.6, h * 0.4, 0, 0, Math.PI * 2); g.fill();
      if (f.fear > 0.5) { g.fillStyle = '#fff'; g.fillRect(mc.x - w * 0.7, mc.y - h * 0.9, w * 1.4, h * 0.35); }
    } else {
      g.strokeStyle = P.ink; g.lineWidth = Math.max(3, s * 0.04); g.lineCap = 'round';
      g.beginPath(); g.arc(mc.x, mc.y - s * 0.12, s * 0.16, 0.25 * Math.PI, 0.75 * Math.PI); g.stroke();
    }
    g.restore();
    // cheeks
    g.save(); g.fillStyle = 'rgba(255,120,150,0.28)';
    for (const side of [-1, 1]) { g.beginPath(); g.ellipse(c.x + side * s * 0.48, c.y + s * 0.18, s * 0.11, s * 0.07, 0, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }

  /** A glass bauble: gradient sphere, metal cap and wire loop, a pattern, a face. */
  private bauble(o: Orn, t: number, col: { hi: string; mid: string; lo: string; cap: string; iris: string }, pattern: (c: V, r: number) => void, lashes: boolean): void {
    const { paper } = this, c = o.c, r = o.r, sq = o.squash.pos.x;
    const rx = r * (1 + sq * 0.5), ry = r * (1 - sq * 0.5);
    paper.sheet({ shadow: 12, rim: { color: 'rgba(255,240,220,0.85)', width: 3 }, shade: { color: 'rgba(20,0,20,0.35)', width: 16 }, anchor: c, texture: 0.18 }, () => {
      const g = paper.context;
      // cap and loop
      paper.piece([{ x: c.x - r * 0.24, y: c.y - ry - r * 0.18 }, { x: c.x + r * 0.24, y: c.y - ry - r * 0.18 }, { x: c.x + r * 0.27, y: c.y - ry + r * 0.08 }, { x: c.x - r * 0.27, y: c.y - ry + r * 0.08 }], col.cap, { seed: o.seed * 10 + 7, tear: 0.6 });
      g.save(); g.strokeStyle = col.cap; g.lineWidth = r * 0.05; g.beginPath(); g.ellipse(c.x, c.y - ry - r * 0.27, r * 0.1, r * 0.12, 0, 0, Math.PI * 2); g.stroke(); g.restore();
      const gr = g.createRadialGradient(c.x - r * 0.35, c.y - r * 0.4, r * 0.05, c.x, c.y, r * 1.05);
      gr.addColorStop(0, col.hi); gr.addColorStop(0.45, col.mid); gr.addColorStop(1, col.lo);
      paper.piece(circlePoly(c, ry, 40, rx), gr as unknown as string, { seed: o.seed * 10 + 1, tear: 0.8 });
      paper.inside(() => {
        pattern(c, r);
        g.save();
        g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2;
        for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(c.x + k * r * 0.11, c.y - ry - r * 0.15); g.lineTo(c.x + k * r * 0.11, c.y - ry + r * 0.07); g.stroke(); }
        g.restore();
        this.eyes(o, c, r, t, { lashes, lid: col.mid, iris: col.iris });
        this.mouth(o, c, r, t);
        // glass highlight (on the lit side)
        g.save(); g.fillStyle = 'rgba(255,255,255,0.55)';
        g.beginPath(); g.ellipse(c.x - r * 0.5, c.y - r * 0.5, r * 0.18, r * 0.09, -0.7, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(c.x - r * 0.68, c.y - r * 0.18, r * 0.05, 0, Math.PI * 2); g.fill();
        g.restore();
      });
    });
  }

  private drawRubi(t: number): void {
    this.bauble(this.rubi, t, { hi: P.redHi, mid: P.red, lo: P.redLo, cap: '#c9ccd6', iris: '#3b1530' }, (c, r) => {
      const g = this.paper.context;
      g.save(); g.strokeStyle = '#fff4f0'; g.lineWidth = r * 0.07; g.lineJoin = 'round';
      g.beginPath();
      for (let k = 0; k <= 12; k++) { const x = c.x - r + (k / 12) * 2 * r, y = c.y + r * 0.62 + (k % 2 ? -r * 0.09 : r * 0.05); k ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.7)';
      for (let k = 0; k < 14; k++) { g.beginPath(); g.arc(c.x - r + hash(k * 3.3) * 2 * r, c.y + r * 0.45 + hash(k * 7.7) * r * 0.4, 2.2, 0, Math.PI * 2); g.fill(); }
      g.restore();
    }, true);
  }

  private drawDorada(t: number): void {
    const o = this.dorada;
    this.bauble(o, t, { hi: P.goldHi, mid: P.gold, lo: P.goldLo, cap: '#a87a1e', iris: '#5a3410' }, (c, r) => {
      const g = this.paper.context;
      g.save(); g.fillStyle = 'rgba(255,250,210,0.5)';
      for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; g.beginPath(); g.arc(c.x + Math.cos(a) * r * 0.8, c.y + r * 0.62 + Math.sin(a) * r * 0.12, r * 0.035, 0, Math.PI * 2); g.fill(); }
      g.strokeStyle = 'rgba(120,70,10,0.45)'; g.lineWidth = 3;
      g.beginPath(); g.ellipse(c.x, c.y + r * 0.62, r * 0.85, r * 0.12, 0, 0, Math.PI * 2); g.stroke();
      g.restore();
    }, true);
    // a small velvet bow on the cap
    const c = o.c, r = o.r, top = { x: c.x, y: c.y - r - r * 0.1 };
    this.paper.sheet({ shadow: 5, rim: { color: 'rgba(255,200,200,0.7)', width: 2 } }, () => {
      this.paper.blob([{ x: top.x, y: top.y }, { x: top.x - 46, y: top.y - 26 }, { x: top.x - 52, y: top.y + 12 }], '#b3172b', { seed: 91, tear: 1 });
      this.paper.blob([{ x: top.x, y: top.y }, { x: top.x + 46, y: top.y - 26 }, { x: top.x + 52, y: top.y + 12 }], '#b3172b', { seed: 92, tear: 1 });
      this.paper.piece(circlePoly(top, 11, 12), '#8e0f22', { seed: 93, tear: 0.6 });
    });
    // sweat drop at the end
    if (o.face.fear > 0.5) {
      const g = this.paper.context, s = { x: c.x + r * 0.95, y: c.y - r * 0.35 + ((this.time * 60) % 40) * 0.6 };
      g.save(); g.fillStyle = 'rgba(150,215,255,0.9)'; g.beginPath(); g.moveTo(s.x, s.y - 26); g.quadraticCurveTo(s.x + 16, s.y + 4, s.x, s.y + 10); g.quadraticCurveTo(s.x - 16, s.y + 4, s.x, s.y - 26); g.fill(); g.restore();
    }
  }

  /** The "son": a foil-wrapped chocolate in a pleated paper cup. `open` 0…1 peels the foil. */
  private drawBombon(c: V, t: number, open: number): void {
    const { paper } = this, o = this.bombon, r = o.r;
    paper.sheet({ shadow: 7, rim: { color: 'rgba(255,250,220,0.9)', width: 2.5 }, shade: { color: 'rgba(60,30,0,0.35)', width: 8 }, anchor: c, texture: 0.15 }, () => {
      const g = paper.context;
      // pleated cup
      const cup: V[] = [];
      for (let k = 0; k <= 10; k++) cup.push({ x: c.x - r * 1.05 + (k / 10) * r * 2.1, y: c.y + r * 0.35 + (k % 2 ? 4 : 0) });
      cup.push({ x: c.x + r * 0.8, y: c.y + r * 1.05 }, { x: c.x - r * 0.8, y: c.y + r * 1.05 });
      paper.piece(cup, '#6b3f25', { seed: 101, tear: 0.5 });
      // chocolate (shows as the foil opens)
      const ch = g.createRadialGradient(c.x - r * 0.3, c.y - r * 0.3, 2, c.x, c.y, r);
      ch.addColorStop(0, P.chocoHi); ch.addColorStop(1, P.choco);
      if (open > 0) paper.piece(circlePoly(c, r * 0.92, 26), ch as unknown as string, { seed: 102, tear: 1.6 });
      // foil: crinkled ball (closed) → a ragged cup that drops (open)
      const fg = g.createRadialGradient(c.x - r * 0.4, c.y - r * 0.4, 2, c.x, c.y, r * 1.1);
      fg.addColorStop(0, '#fff8c8'); fg.addColorStop(0.5, '#f0c43a'); fg.addColorStop(1, '#8f6512');
      const cut = lerp(-1.1, 0.35, open), foil: V[] = [];
      for (let k = 0; k <= 24; k++) {
        const a = Math.PI * 2 * (k / 24), rr = r * (0.98 + (hash(k * 5.3) - 0.5) * 0.12);
        let p = { x: c.x + Math.cos(a) * rr * (1 + open * 0.25), y: c.y + Math.sin(a) * rr };
        if (p.y < c.y + cut * r) p = { x: p.x, y: c.y + cut * r + (k % 2 ? -10 : 6) * open };
        foil.push(p);
      }
      paper.piece(foil, fg as unknown as string, { seed: 103, tear: 1.2 });
      if (open < 0.5) {
        const tw = { x: c.x + 4, y: c.y - r * 0.95 };
        paper.blob([{ x: tw.x - 8, y: tw.y + 6 }, { x: tw.x - 16, y: tw.y - 26 }, { x: tw.x + 2, y: tw.y - 34 }, { x: tw.x + 18, y: tw.y - 24 }, { x: tw.x + 8, y: tw.y + 6 }], '#f3cc4a', { seed: 104, tear: 2.2 });
      }
      paper.inside(() => {
        g.save(); g.strokeStyle = 'rgba(120,80,10,0.45)'; g.lineWidth = 1.5;
        for (let k = 0; k < 7; k++) { const a = hash(k * 2.1) * Math.PI * 2; g.beginPath(); g.moveTo(c.x + Math.cos(a) * r * 0.2, c.y + Math.sin(a) * r * 0.2); g.lineTo(c.x + Math.cos(a + 0.4) * r * 0.9, c.y + Math.sin(a + 0.4) * r * 0.9); g.stroke(); }
        if (open > 0) { g.fillStyle = 'rgba(230,190,130,0.8)'; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(c.x + (hash(k * 4.4) - 0.5) * r * 1.2, c.y - r * 0.5 + hash(k * 6.6) * r * 0.5, 3.5, 0, Math.PI * 2); g.fill(); } }
        g.restore();
        this.eyes(o, { x: c.x, y: c.y - r * 0.05 }, r * 1.25, t, { lid: open > 0.5 ? P.choco : P.gold, iris: '#2a1608', spread: 0.95 });
        if (o.face.shock > 0.5 || o.face.happy > 0) this.mouth(o, { x: c.x, y: c.y - r * 0.1 }, r * 1.1, t);
      });
    });
  }

  private drawAngel(t: number): void {
    const { paper } = this, o = this.angel, c = o.c, r = o.r, g = paper.context;
    const wing = Math.sin(t * (o.face.talk > 0 ? 9 : 2.5)) * 0.12;
    // wings (their own sheet, behind)
    paper.sheet({ shadow: 6, rim: { color: 'rgba(255,255,255,0.9)', width: 2 }, shade: { color: 'rgba(80,70,120,0.3)', width: 8 } }, () => {
      for (const side of [-1, 1]) {
        const root = { x: c.x + side * 20, y: c.y + 110 };
        const pts: V[] = [root];
        for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + side * (0.5 + k * 0.32 + wing); pts.push({ x: root.x + Math.cos(a) * (95 - k * 8) * side * side + side * 30, y: root.y + Math.sin(a) * (95 - k * 8) }); }
        paper.blob(pts, '#f4f0ff', { seed: 110 + side, tear: 2 });
      }
    });
    paper.sheet({ shadow: 10, rim: { color: 'rgba(255,245,230,0.9)', width: 2.5 }, shade: { color: 'rgba(40,20,60,0.3)', width: 12 }, anchor: c }, () => {
      // cone dress
      paper.piece([{ x: c.x - 26, y: c.y + 52 }, { x: c.x + 26, y: c.y + 52 }, { x: c.x + 82, y: c.y + 250 }, { x: c.x - 82, y: c.y + 250 }], '#fbf3e3', { seed: 120, tear: 1.5 });
      // head and bun
      paper.piece(circlePoly({ x: c.x + 4, y: c.y - r * 0.95 }, r * 0.42, 18), '#b8b4c2', { seed: 121, tear: 1.5 });
      paper.piece(circlePoly(c, r, 30), P.skin, { seed: 122, tear: 0.8 });
      // arms; whispering hand next to the mouth
      const wh = speaking('angel', t) * (t < L(5).at ? 1 : 0);
      paper.tube([{ x: c.x + 22, y: c.y + 70 }, { x: c.x + 60, y: c.y + 100 - wh * 40 }, { x: c.x + 62 - wh * 20, y: c.y + 55 - wh * 50 }], 15, 11, '#fbf3e3', { seed: 123, tear: 0.8 });
      paper.piece(circlePoly({ x: c.x + 64 - wh * 22, y: c.y + 50 - wh * 52 }, 11, 12), P.skin, { seed: 124, tear: 0.6 });
      paper.inside(() => {
        g.save();
        g.fillStyle = '#d9a63a'; g.fillRect(c.x - 90, c.y + 226, 180, 14);
        g.fillStyle = 'rgba(217,166,58,0.8)'; for (let k = 0; k < 6; k++) { star(g, c.x - 45 + k * 18, c.y + 150 + (k % 2) * 30, 6); }
        // hair fringe
        g.fillStyle = '#c9c5d3'; g.beginPath(); g.ellipse(c.x, c.y - r * 0.62, r * 0.95, r * 0.42, 0, Math.PI, Math.PI * 2); g.fill();
        g.restore();
        this.eyes(o, c, r * 1.2, t, { lid: P.skin, iris: '#3c5a8a', y: 0.0, spread: 0.85 });
        this.mouth(o, { x: c.x, y: c.y - r * 0.05 }, r * 1.05, t);
      });
    });
    // halo on a lazy spring
    const hc = { x: c.x - o.off.vel.x * 0.02, y: c.y - r * 1.45 - o.off.vel.y * 0.02 };
    g.save(); g.strokeStyle = '#ffd75e'; g.lineWidth = 6; g.shadowColor = 'rgba(255,220,120,0.9)'; g.shadowBlur = 14;
    g.beginPath(); g.ellipse(hc.x, hc.y, r * 0.75, r * 0.2, 0, 0, Math.PI * 2); g.stroke(); g.restore();
  }

  private drawCable(t: number): void {
    const { paper } = this, o = this.luces, g = paper.context;
    const pts = this.cable.map(p => ({ x: p.x, y: p.y }));
    paper.sheet({ shadow: 5, rim: { color: 'rgba(160,255,200,0.5)', width: 1.5 } }, () => {
      paper.ribbon(pts, () => 7, '#174a33', { seed: 130, tear: 0.4 });
    });
    // small bulbs along the cable; #3 is the burnt one (it sparks when he shouts)
    const shoutFlick = t > L(4).at && t < L(4).at + 0.6 && Math.sin(t * 90) > 0 ? 1 : 0;
    const cols = ['255,90,140', '255,210,80', '120,200,255', '140,255,170'];
    [2, 4, 6].forEach((idx, k) => {
      const p = pts[idx], q = pts[idx + 1], a = Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2, dead = k === 1;
      const on = dead ? shoutFlick : 0.8 + 0.2 * Math.sin(t * 3 + k);
      const tip = { x: p.x + Math.cos(a) * 30, y: p.y + Math.sin(a) * 30 };
      if (on > 0) paper.layer(1, () => { const gr = g.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, 60); gr.addColorStop(0, `rgba(${cols[k]},${0.6 * on})`); gr.addColorStop(1, `rgba(${cols[k]},0)`); g.fillStyle = gr; g.fillRect(tip.x - 60, tip.y - 60, 120, 120); }, 'screen');
      paper.sheet({ shadow: 4, rim: { color: 'rgba(255,255,255,0.7)', width: 1.5 } }, () => {
        paper.piece(circlePoly({ x: (p.x + tip.x) / 2, y: (p.y + tip.y) / 2 }, 9, 10), '#174a33', { seed: 140 + k, tear: 0.4 });
        paper.blob([{ x: p.x + Math.cos(a) * 10 - Math.sin(a) * 9, y: p.y + Math.sin(a) * 10 + Math.cos(a) * 9 }, tip, { x: p.x + Math.cos(a) * 10 + Math.sin(a) * 9, y: p.y + Math.sin(a) * 10 - Math.cos(a) * 9 }],
          dead && !on ? '#6d6f78' : `rgb(${cols[k]})`, { seed: 150 + k, tear: 0.6 });
      });
    });
    // the head bulb: a big glass bulb on a green socket, glowing
    const c = o.c, r = o.r, sq = o.squash.pos.x, glow = 0.75 + 0.25 * Math.sin(t * 2) + (o.face.talk > 0 && L(4).at < t && t < end(4) ? Math.sin(t * 70) * 0.25 : 0);
    paper.layer(1, () => { const gr = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, r * 3); gr.addColorStop(0, `rgba(120,255,210,${0.55 * glow})`); gr.addColorStop(1, 'rgba(120,255,210,0)'); g.fillStyle = gr; g.fillRect(c.x - r * 3, c.y - r * 3, r * 6, r * 6); }, 'screen');
    paper.sheet({ shadow: 9, rim: { color: 'rgba(230,255,245,0.9)', width: 2.5 }, shade: { color: 'rgba(0,40,30,0.35)', width: 10 }, anchor: c, texture: 0.15 }, () => {
      paper.piece([{ x: c.x - r * 0.45, y: c.y + r * 0.7 }, { x: c.x + r * 0.45, y: c.y + r * 0.7 }, { x: c.x + r * 0.4, y: c.y + r * 1.45 }, { x: c.x - r * 0.4, y: c.y + r * 1.45 }], '#1f5c40', { seed: 160, tear: 0.6 });
      const gr = g.createRadialGradient(c.x - r * 0.3, c.y - r * 0.5, 2, c.x, c.y, r * 1.5);
      gr.addColorStop(0, '#e9fff6'); gr.addColorStop(0.5, '#4fe0b8'); gr.addColorStop(1, '#138a6c');
      const bulb: V[] = [];
      for (let k = 0; k < 28; k++) {
        const a = (k / 28) * Math.PI * 2, top = Math.sin(a) < 0 ? 1.0 : 0.8;
        bulb.push({ x: c.x + Math.cos(a) * r * (1 + sq * 0.5) * (Math.sin(a) > 0 ? 0.62 + 0.38 * (1 - Math.sin(a)) : 1), y: c.y + Math.sin(a) * r * 1.3 * top * (1 - sq * 0.5) });
      }
      paper.piece(bulb, gr as unknown as string, { seed: 161, tear: 0.6 });
      paper.inside(() => {
        g.save(); g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 2;
        for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(c.x - r * 0.42, c.y + r * (0.85 + k * 0.2)); g.lineTo(c.x + r * 0.42, c.y + r * (0.8 + k * 0.2)); g.stroke(); }
        g.restore();
        this.eyes(o, { x: c.x, y: c.y - r * 0.25 }, r * 1.25, t, { lid: '#4fe0b8', iris: '#0f3b30', spread: 0.95 });
        this.mouth(o, { x: c.x, y: c.y - r * 0.2 }, r * 1.1, t);
        g.save(); g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.ellipse(c.x - r * 0.5, c.y - r * 0.75, r * 0.12, r * 0.25, 0.4, 0, Math.PI * 2); g.fill(); g.restore();
      });
    });
  }

  private drawParticles(t: number): void {
    const g = this.paper.context;
    g.save();
    this.glitter.draw((p, u) => {
      const tw = Math.abs(Math.cos(p.age * 9 + p.seed * 10));
      g.fillStyle = p.seed < 0.5 ? `rgba(255,220,110,${(1 - u) * 0.95})` : `rgba(255,255,255,${(1 - u) * 0.9})`;
      g.fillRect(p.x - p.size * tw / 2, p.y - p.size / 2, p.size * tw, p.size);
    });
    this.sparks.draw((p, u) => { g.fillStyle = `rgba(255,240,160,${1 - u})`; g.beginPath(); g.arc(p.x, p.y, p.size * (1 - u * 0.5), 0, Math.PI * 2); g.fill(); });
    this.crumbs.draw(p => {
      g.fillStyle = p.seed < 0.6 ? P.choco : '#d9b07a';
      g.beginPath();
      for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + p.seed * 6, rr = p.size * (0.6 + hash(p.seed * 100 + k) * 0.5); k ? g.lineTo(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr) : g.moveTo(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr); }
      g.fill();
    });
    g.restore();
    void t;
  }

  /** The empty wrapper drifting down after the crunch. */
  private drawFoilFall(t: number): void {
    if (t < 34.5) return;
    const u = clamp((t - 34.5) / 1.9), y = lerp(-80, 1045, easeInOut(u) * 0.3 + u * 0.7), x = 720 + Math.sin(t * 4) * 60 * (1 - u);
    const a = Math.sin(t * 5) * 0.8 * (1 - u), g = this.paper.context;
    this.paper.sheet({ shadow: 5, rim: { color: 'rgba(255,255,230,0.9)', width: 2 } }, () => {
      const pts: V[] = [];
      for (let k = 0; k < 10; k++) { const ang = (k / 10) * Math.PI * 2 + a, rr = (k % 2 ? 20 : 38) + hash(k) * 8; pts.push({ x: x + Math.cos(ang) * rr, y: y + Math.sin(ang) * rr * (0.35 + 0.65 * Math.abs(Math.cos(t * 3))) }); }
      const fg = g.createLinearGradient(x - 40, y - 40, x + 40, y + 40); fg.addColorStop(0, '#fff6bf'); fg.addColorStop(1, '#b68a1c');
      this.paper.piece(pts, fg as unknown as string, { seed: 170, tear: 1.5 });
    });
  }

  /** The child's hand: striped pyjama sleeve, palm, pinching fingers (or pointing, at the end). */
  private drawHand(t: number): void {
    const w = this.hand.pos;
    if (w.y < -650) return;
    const { paper } = this, g = paper.context, pointing = t > 35.1;
    const pinchAmt = this.held ? 1 : pointing ? 0 : smoothstep(L(11).at - 0.5, L(11).at - 0.2, t);
    const pp = this.pinch();
    // shadow it throws on the box
    g.save(); g.fillStyle = `rgba(5,3,15,${0.35 * smoothstep(-500, 600, w.y)})`; g.beginPath(); g.ellipse(w.x + 30, 1050, 220, 40, 0, 0, Math.PI * 2); g.fill(); g.restore();
    const bombC = { x: pp.x, y: pp.y + 6 };
    paper.sheet({ shadow: 18, rim: { color: 'rgba(255,240,225,0.9)', width: 3 }, shade: { color: 'rgba(110,40,20,0.3)', width: 22 }, anchor: w }, () => {
      paper.tube([{ x: w.x - 20, y: w.y - 1400 }, { x: w.x - 6, y: w.y - 400 }, { x: w.x, y: w.y + 10 }], 160, 150, P.pajamaB, { seed: 180, tear: 2 });
      paper.blob([{ x: w.x - 80, y: w.y + 20 }, { x: w.x - 92, y: w.y + 120 }, { x: w.x - 60, y: w.y + 200 }, { x: w.x + 60, y: w.y + 205 }, { x: w.x + 92, y: w.y + 120 }, { x: w.x + 78, y: w.y + 20 }], P.skin, { seed: 181, tear: 1 });
      // curled back fingers
      for (let k = 0; k < 3; k++) {
        const bx = w.x - 20 + k * 38, curl = pointing ? 1 : pinchAmt;
        const tip = { x: bx + (k - 1) * 10 * (1 - curl), y: w.y + 300 - curl * 80 };
        paper.tube([{ x: bx, y: w.y + 190 }, { x: bx + 4, y: lerp(w.y + 250, w.y + 245, curl) }, tip], 40, 30, P.skin, { seed: 182 + k, tear: 0.8 });
      }
      if (pointing) {
        const wig = Math.sin(t * 8) * 18;
        paper.tube([{ x: w.x - 58, y: w.y + 190 }, { x: w.x - 62 + wig * 0.3, y: w.y + 290 }, { x: w.x - 66 + wig, y: w.y + 380 }], 40, 30, P.skin, { seed: 186, tear: 0.8 });
      }
      paper.inside(() => {
        g.save();
        // pyjama stripes and ribbed cuff
        for (let k = -40; k < 4; k++) { const y = w.y + k * 46; g.fillStyle = P.pajamaA; g.fillRect(w.x - 95 + (k * 46 / 1390) * 20, y, 190, 22); }
        g.fillStyle = '#26785a'; g.fillRect(w.x - 100, w.y - 40, 200, 58);
        g.strokeStyle = 'rgba(0,0,0,0.2)'; g.lineWidth = 3; for (let k = 0; k < 10; k++) { g.beginPath(); g.moveTo(w.x - 90 + k * 20, w.y - 38); g.lineTo(w.x - 90 + k * 20, w.y + 16); g.stroke(); }
        g.strokeStyle = 'rgba(160,90,60,0.35)'; g.lineWidth = 2.5;
        for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(w.x - 50 + k * 34, w.y + 168); g.quadraticCurveTo(w.x - 42 + k * 34, w.y + 160, w.x - 34 + k * 34, w.y + 168); g.stroke(); }
        g.restore();
      });
    });
    if (this.held) this.drawBombon(bombC, t, this.unwrap(t));
    if (!pointing) {
      // index finger and thumb close around the chocolate
      paper.sheet({ shadow: 8, rim: { color: 'rgba(255,240,225,0.9)', width: 2.5 }, shade: { color: 'rgba(110,40,20,0.3)', width: 10 }, anchor: w }, () => {
        const spread = 1 - pinchAmt, rr = 44;
        paper.tube([{ x: w.x - 70, y: w.y + 120 }, { x: w.x - 108 - spread * 40, y: w.y + 230 }, { x: pp.x - rr - spread * 60, y: pp.y + 10 }], 44, 32, P.skin, { seed: 190, tear: 0.8 });
        paper.tube([{ x: w.x + 70, y: w.y + 185 }, { x: w.x + 96 + spread * 30, y: w.y + 270 }, { x: pp.x + rr + spread * 60, y: pp.y + 18 }], 40, 30, P.skin, { seed: 191, tear: 0.8 });
        paper.inside(() => {
          g.save(); g.fillStyle = '#ffd9cf';
          g.beginPath(); g.ellipse(pp.x - rr - spread * 60 + 4, pp.y + 4, 11, 14, 0.3, 0, Math.PI * 2); g.fill();
          g.beginPath(); g.ellipse(pp.x + rr + spread * 60 - 4, pp.y + 12, 10, 13, -0.3, 0, Math.PI * 2); g.fill();
          g.restore();
        });
      });
    }
  }

  private drawNac(t: number): void {
    const s = 34.25;
    if (t < s || t > s + 1.1) return;
    const { ctx } = this, u = (t - s) / 1.1, k = overshoot(clamp((t - s) / 0.25), 2.5), a = 1 - smoothstep(0.7, 1, u);
    screenSpace(ctx);
    ctx.save(); ctx.globalAlpha = a; ctx.translate(540, 430); ctx.rotate(-0.12); ctx.scale(k, k);
    ctx.font = '900 210px "Fira Sans"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.lineWidth = 26; ctx.strokeStyle = '#2a1206'; ctx.strokeText('¡ÑAC!', 0, 0);
    ctx.fillStyle = '#ffcf3a'; ctx.fillText('¡ÑAC!', 0, 0);
    ctx.restore();
  }

  // ── overlays: subtitles, speaker tag, title ribbon, progress bar ──

  private drawSubs(t: number): void {
    const { ctx } = this, k = lineAt(t);
    if (k < 0) return;
    const l = L(k);
    if (t > l.at + l.dur + 0.35 && k < LINES.length - 1) return;
    screenSpace(ctx);
    const words = l.text.split(' ');
    const weights = words.map(w => w.length + 2), total = weights.reduce((a, b) => a + b, 0);
    let acc = 0; const starts = weights.map(wt => { const s = l.at + (acc / total) * l.dur * 0.95; acc += wt; return s; });
    let wi = 0; for (let i = 0; i < words.length; i++) if (t >= starts[i]) wi = i;
    // chunks of at most two rows, ≤16 characters each
    const font = '900 84px "Fira Sans"';
    ctx.font = font;
    const chunks: number[][] = []; let cur: number[] = [], rows = 1, rowLen = 0;
    words.forEach((w, i) => {
      const add = (rowLen ? 1 : 0) + w.length;
      if (rowLen + add > 16) { if (rows === 2) { chunks.push(cur); cur = []; rows = 1; rowLen = 0; } else { rows = 2; rowLen = 0; } }
      cur.push(i); rowLen += (rowLen ? 1 : 0) + w.length;
    });
    if (cur.length) chunks.push(cur);
    const chunk = chunks.find(c => c.includes(wi)) ?? chunks[0];
    // lay the chunk into rows
    const rowsOut: number[][] = [[]]; let len = 0;
    for (const i of chunk) { const add = (len ? 1 : 0) + words[i].length; if (len + add > 16 && rowsOut[rowsOut.length - 1].length) { rowsOut.push([]); len = 0; } rowsOut[rowsOut.length - 1].push(i); len += (len ? 1 : 0) + words[i].length; }
    const outro = k === LINES.length - 1;
    const cy = outro ? 1420 : 1600, lh = 96;
    const pop = overshoot(clamp((t - starts[chunk[0]]) / 0.16), 2);
    const band = ctx.createLinearGradient(0, cy - 230, 0, cy + 200);
    band.addColorStop(0, 'rgba(12,6,24,0)'); band.addColorStop(0.35, 'rgba(12,6,24,0.5)'); band.addColorStop(0.75, 'rgba(12,6,24,0.5)'); band.addColorStop(1, 'rgba(12,6,24,0)');
    ctx.fillStyle = band; ctx.fillRect(0, cy - 230, W, 430);
    ctx.save();
    ctx.translate(540, cy); ctx.scale(lerp(0.85, 1, pop), lerp(0.85, 1, pop));
    ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    rowsOut.forEach((row, ri) => {
      const y = (ri - (rowsOut.length - 1) / 2) * lh;
      const ws = row.map(i => words[i].toUpperCase());
      const widths = ws.map(w => ctx.measureText(w).width), space = 22;
      const tw = widths.reduce((a, b) => a + b, 0) + space * (ws.length - 1);
      const fit = Math.min(1, 1000 / tw);
      ctx.save(); ctx.scale(fit, fit);
      let x = -tw / 2;
      row.forEach((i, j) => {
        const active = i === wi && t < l.at + l.dur + 0.1;
        ctx.save(); ctx.translate(x + widths[j] / 2, y);
        if (active) ctx.scale(1.1, 1.1);
        ctx.textAlign = 'center';
        ctx.lineWidth = 18; ctx.strokeStyle = '#140a22'; ctx.strokeText(ws[j], 0, 4);
        ctx.fillStyle = active ? '#ffd23a' : '#ffffff'; ctx.fillText(ws[j], 0, 0);
        ctx.restore();
        x += widths[j] + space;
      });
      ctx.restore();
    });
    ctx.restore();
    // speaker tag
    const tags: Record<string, [string, string]> = { rubi: ['RUBÍ', P.red], angel: ['EL ÁNGEL', '#5a6fb0'], luces: ['LUCES', '#138a6c'], dorada: ['DORADA', '#c48f12'] };
    const tag = tags[l.who];
    if (tag && !outro) {
      const ty = cy - (rowsOut.length / 2) * lh - 46;
      ctx.save(); ctx.font = '700 44px "Comic Relief"'; const w = ctx.measureText(tag[0]).width + 44;
      ctx.translate(540, ty); ctx.rotate(-0.03);
      ctx.fillStyle = tag[1]; roundRect(ctx, -w / 2, -30, w, 60, 14); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(tag[0], 0, 2);
      ctx.restore();
    }
  }

  private drawTitle(t: number): void {
    const { ctx } = this;
    screenSpace(ctx);
    // progress bar
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(0, 0, W, 14);
    ctx.fillStyle = '#ffd23a'; ctx.fillRect(0, 0, W * clamp(t / DURATION), 14);
    // red satin ribbon with the title
    const drop = overshoot(clamp((t + 0.3) / 0.5), 1.6), y = lerp(-200, 165, drop);
    ctx.save(); ctx.translate(540, y); ctx.rotate(-0.025);
    const rw = 960, rh = 170;
    ctx.fillStyle = '#8e0f22';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * rw / 2 - s * 30, -rh / 2 + 24); ctx.lineTo(s * (rw / 2 + 50), -rh / 2 + 24); ctx.lineTo(s * (rw / 2 + 20), 12); ctx.lineTo(s * (rw / 2 + 50), rh / 2 + 4); ctx.lineTo(s * rw / 2 - s * 30, rh / 2 + 4); ctx.fill(); }
    const gr = ctx.createLinearGradient(0, -rh / 2, 0, rh / 2); gr.addColorStop(0, '#ef3a52'); gr.addColorStop(0.5, '#c81f37'); gr.addColorStop(1, '#9d1429');
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
    ctx.fillStyle = gr; ctx.fillRect(-rw / 2, -rh / 2, rw, rh);
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(-rw / 2, -rh / 2 + 10, rw, 10);
    ctx.strokeStyle = 'rgba(255,215,90,0.8)'; ctx.setLineDash([10, 8]); ctx.lineWidth = 3; ctx.strokeRect(-rw / 2 + 14, -rh / 2 + 12, rw - 28, rh - 24); ctx.setLineDash([]);
    ctx.font = '900 60px "Fira Sans"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff6e0';
    ctx.fillText('LA BOLA DORADA SALIÓ', 0, -32);
    ctx.fillStyle = '#ffd23a'; ctx.fillText('DE LA CAJA CON UN HIJO', 0, 36);
    ctx.restore();
  }

  // ───────────────────────────────── sound ─────────────────────────────────

  soundtrack(sr: number): Stereo | null {
    const mix = new Mixer(this.videoLength, sr);
    mix.bus('music', { gain: 0.32, reverb: 0.3 }).bus('sfx', { gain: 0.9, reverb: 0.15 });
    const at = (x: number) => this.videoTime(x);
    // box bursting open: cardboard thump, whoosh, sparkle
    mix.add('sfx', at(0.05), voice.thump({ duration: 0.4, seed: 1, from: 140, to: 45, sweep: 0.12, decay: 0.18, click: 0.6 }, sr), { gain: 0.9 });
    mix.add('sfx', at(0.0), voice.noise({ duration: 0.5, seed: 2, filter: 'bandpass', freq: (x: number) => 300 + x * 5000, attack: 0.05, decay: 0.25 }, sr), { gain: 0.5 });
    for (let i = 0; i < 6; i++) mix.add('sfx', at(0.15 + i * 0.07), voice.bell({ freq: 1800 + i * 260, duration: 0.6, ratio: 7.1, index: 1 }, sr), { gain: 0.16, pan: (i % 2 ? 0.4 : -0.4) });
    // music: a sneaky music-box tune in D minor, 128 bpm, that stops for the hand and the crunch
    const beat = 60 / 128, tune = ['D5', 'F5', 'A5', 'F5', 'E5', 'G5', 'A5', 'E5', 'D5', 'F5', 'A5', 'C6', 'Bb5', 'A5', 'G5', 'E5'];
    const bassLine = ['D3', 'D3', 'A2', 'A2', 'Bb2', 'Bb2', 'A2', 'A2'];
    const stopA = L(10).at, back = 36.6;
    for (let b = 0, x = 0.4; x < this.videoLength - 1; b++, x = 0.4 + b * beat) {
      if (x > stopA - 0.2 && x < back) continue;
      const n = note(tune[b % tune.length]);
      if (b % 2 === 0 || hash(b * 1.7) > 0.4) mix.add('music', x, instrument.musicBox(n, sr), { gain: 0.45, pan: -0.2 });
      if (b % 2 === 0) mix.add('music', x, instrument.bass(note(bassLine[(b / 2) % bassLine.length]), sr), { gain: 0.7 });
      if (b % 4 === 2) mix.add('music', x, voice.noise({ duration: 0.12, seed: b, filter: 'highpass', freq: 6000, decay: 0.05 }, sr), { gain: 0.25, pan: 0.3 });
    }
    // the hand: a low swelling drone and a "dun dun"
    mix.add('music', at(stopA), instrument.pad(note('D2'), 3.2, sr), { gain: 0.9 });
    mix.add('sfx', at(stopA + 0.9), voice.thump({ duration: 0.8, seed: 3, from: 80, to: 40, sweep: 0.3, decay: 0.5 }, sr), { gain: 0.8 });
    mix.add('sfx', at(stopA + 1.6), voice.thump({ duration: 0.9, seed: 4, from: 75, to: 36, sweep: 0.3, decay: 0.6 }, sr), { gain: 0.9 });
    mix.add('sfx', at(stopA + 0.4), voice.noise({ duration: 1.8, seed: 5, filter: 'lowpass', freq: 500, attack: 0.9, decay: 0.6 }, sr), { gain: 0.4 });
    // foil crinkle while unwrapping
    mix.add('sfx', at(32.45), voice.noise({ duration: 1.1, seed: 6, filter: 'bandpass', freq: 4200, q: 0.9, crackle: 0.96, level: (x: number) => Math.sin(Math.PI * clamp(x / 1.1)) }, sr), { gain: 0.8, pan: 0.15 });
    // crunch
    mix.add('sfx', at(34.25), voice.thump({ duration: 0.3, seed: 7, from: 220, to: 60, sweep: 0.05, decay: 0.12, click: 1 }, sr), { gain: 1 });
    mix.add('sfx', at(34.27), voice.noise({ duration: 0.45, seed: 8, filter: 'bandpass', freq: 2200, crackle: 0.9, decay: 0.18 }, sr), { gain: 0.9 });
    mix.add('sfx', at(34.5), voice.noise({ duration: 0.4, seed: 9, filter: 'bandpass', freq: 1800, crackle: 0.9, decay: 0.15 }, sr), { gain: 0.5 });
    // stingers on shouts, bulb fizz, a ding when Dorada speaks
    for (const i of [0, 4, 11]) mix.add('sfx', at(L(i).at), instrument.mallet(note('A5'), sr), { gain: 0.35 });
    mix.add('sfx', at(L(4).at), voice.noise({ duration: 0.6, seed: 10, filter: 'bandpass', freq: 3200, crackle: 0.98, decay: 0.3 }, sr), { gain: 0.35, pan: 0.6 });
    mix.add('sfx', at(L(6).at + 0.2), instrument.chime(note('E6'), sr), { gain: 0.3 });
    mix.add('sfx', at(L(9).at + 1.0), voice.tone({ freq: (x: number) => 500 + x * 900, length: 0.25, wave: 'triangle', cutoff: 3000 }, sr), { gain: 0.12 });
    // the hand comes back: three slow low notes, then a comedy plonk on the question
    ['D3', 'C#3', 'C3'].forEach((n, i) => mix.add('music', at(35.4 + i * 0.5), instrument.bass(note(n), sr), { gain: 0.9 }));
    mix.add('music', at(L(13).at), instrument.musicBox(note('D6'), sr), { gain: 0.5 });
    mix.add('music', at(L(13).at + 0.25), instrument.musicBox(note('A5'), sr), { gain: 0.5 });
    return mix.render({ reverb: { room: 0.55, damp: 0.5 }, ceiling: -1, fadeIn: 0.05, fadeOut: 0.8 });
  }
}

function driveTo(p: Pt, x: number, y: number): void { p.px = p.x; p.py = p.y; p.x = x; p.y = y; }

/** Deterministic blinks every few seconds. */
function blinkAt(t: number, seed: number): number {
  const period = 3.1 + seed * 0.37, ph = ((t + seed * 1.3) % period) / period;
  return ph > 0.96 ? Math.sin(((ph - 0.96) / 0.04) * Math.PI) : 0;
}

function star(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.beginPath();
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r; k ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
