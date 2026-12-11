import {
  Camera, type Framing, Stage, type Stereo, type V, clamp, envelope, fillGradient, grain, hash, keys, lerp, noise1, overshoot, ramp,
  screenSpace, vignette, wash,
} from '../../src';
import { Claw, type Face, Margarita, Pulpi, Teo } from './cast';
import { crossStitches, heartPts, stitch } from './felt';
import { mixSoundtrack } from './sound';
import timings from './timings.json';
import { type Line, buildChunks, drawProgress, drawSubtitles, drawTitle } from './ui';

const W = 1080, H = 1920;
const LINES = timings.lines as Line[];
const at = (i: number) => LINES[i].at;
const end = (i: number) => LINES[i].at + LINES[i].dur;

/** Story marks (scene seconds), all hung on the voice track. */
export const M = {
  coin: at(9) + 0.95,
  grab: at(10) - 0.05,
  release: at(11) + 1.95,
  eyes: at(12) - 0.05,
  stamp: at(7) + 1.25,
  bubble: at(3),
  outro: at(14),
};

const GLASS = { x0: 110, x1: 970, y0: 470, y1: 1268 };
const FLOOR = 1262;
const TITLE = '¿EL GANCHO TIENE FAVORITA?';

interface Toy { x: number; y: number; r: number; kind: number; color: string; seed: number; row: 0 | 1 }

export class GanchoScene extends Stage {
  private readonly cam = new Camera(W / 2, { width: W, height: H, stiffness: 14, damping: 7, handheld: 2, ease: 4.5 });
  private readonly pulpi: Pulpi;
  private readonly teo = new Teo({ x: 600, y: 1062 });
  private readonly mar = new Margarita({ x: 838, y: 1196 });
  private readonly claw = new Claw(600, 540, 92);
  private readonly toys: Toy[] = [];
  private readonly chunks = buildChunks(LINES);
  private shot = -1;
  private held = false;
  private dropped = false;
  private pileKick = 0;
  private landAt = -Infinity;
  private fired = new Set<string>();

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: timings.duration, width: W, height: H, fps: 30, preroll: 0.8 });
    this.paper.light = { x: 0.25, y: 1 };
    this.pulpi = new Pulpi(this.world, { x: 418, y: 1018 });
    this.world.ground = () => 5000;
    // the pile of plush that fills the machine
    const colors = ['#7ad3c0', '#ff9f43', '#a68cff', '#ff7aa8', '#7fb6ff', '#ffd23f', '#9be15d', '#ff6b5b', '#f2e6d0'];
    let s = 1;
    for (let row = 0; row < 2; row++) {
      for (let x = GLASS.x0 + 190 + (row ? 20 : 0); x < (row ? 730 : 760); x += row ? 58 : 66) {
        const r = (row ? 40 : 46) + hash(s * 3.1) * 16;
        this.toys.push({ x: x + (hash(s * 7.7) - 0.5) * 24, y: (row ? 1232 : 1150) + (hash(s * 5.3) - 0.5) * 26, r, kind: Math.floor(hash(s * 9.1) * 4), color: colors[Math.floor(hash(s * 2.9) * colors.length)], seed: 700 + s, row: row as 0 | 1 });
        s++;
      }
    }
  }

  protected start(): void { this.cam.cut(this.framing(0).f); }

  // ───────────────────────────── direction ─────────────────────────────

  /** The shot list, cut on the voice lines. */
  private framing(t: number): { i: number; f: Framing; cut: boolean } {
    const Mh = this.mar.head, hub = this.claw.hub;
    const shots: [number, () => Framing, boolean][] = [
      [0, () => ({ x: 440, y: 1000, zoom: 1.75, handheld: 7 }), true],
      [at(1), () => ({ x: 540, y: lerp(940, 900, ramp(t, at(1), end(1))), zoom: lerp(1.0, 1.08, ramp(t, at(1), end(1))), handheld: 1.5 }), true],
      [at(2), () => ({ x: 520, y: 1010, zoom: 1.6, handheld: 2 }), true],
      [at(3), () => ({ x: 560, y: 930, zoom: 1.2, handheld: 2 }), true],
      [at(4), () => ({ x: 610, y: lerp(720, 690, ramp(t, at(4), end(4))), zoom: 1.65, handheld: 2.5 }), true],
      [at(5), () => ({ x: 270, y: 1010, zoom: 1.65, handheld: 9 }), true],
      [at(6), () => ({ x: 790, y: 860, zoom: 1.55, handheld: 2 }), true],
      [at(6) + 1.45, () => ({ x: 830, y: 1190, zoom: 2.0, handheld: 2 }), true],
      [at(7), () => ({ x: 650, y: 930, zoom: 1.22, handheld: 2 }), true],
      [at(8), () => ({ x: 560, y: 1020, zoom: 1.8, handheld: 10 }), true],
      [at(9), () => ({ x: 790, y: 1640, zoom: 1.75, handheld: 2 }), true],
      [M.coin + 0.3, () => ({ x: 540, y: 900, zoom: 1.08, handheld: 4 }), true],
      [M.grab + 0.2, () => ({ x: lerp(480, hub.x, 0.5), y: 860, zoom: 1.25, handheld: 6 }), false],
      [M.release + 0.9, () => ({ x: 760, y: 760, zoom: 1.7, handheld: 2 }), true],
      [at(13), () => ({ x: Mh.x + 10, y: Mh.y - 30, zoom: 2.05, handheld: 1.5 }), true],
      [end(13) - 0.75, () => ({ x: 500, y: 1010, zoom: 1.55, handheld: 3 }), true],
      [M.outro, () => ({ x: 540, y: lerp(900, 930, ramp(t, M.outro, M.outro + 3)), zoom: lerp(1.0, 0.96, ramp(t, M.outro, M.outro + 3)), handheld: 1.5 }), true],
    ];
    let i = 0;
    while (i + 1 < shots.length && t >= shots[i + 1][0]) i++;
    return { i, f: shots[i][1](), cut: shots[i][2] };
  }

  private speaking(who: string, t: number): number {
    for (const l of LINES) {
      if (l.who !== who || t < l.at || t > l.at + l.dur) continue;
      const u = 0.5 + 0.5 * noise1(t * 11 + l.at, 7);
      return clamp(0.25 + 0.75 * u) * envelope(t, l.at, l.at + 0.05, l.at + l.dur - 0.08, l.at + l.dur);
    }
    return 0;
  }

  private line(t: number): number { let k = -1; LINES.forEach((l, i) => { if (t >= l.at - 0.05) k = i; }); return k; }

  private once(name: string, when: number, t: number, fire: () => void): void {
    if (t >= when && !this.fired.has(name)) { this.fired.add(name); fire(); }
  }

  protected update(t: number, dt: number): void {
    const P = this.pulpi, T = this.teo, Mr = this.mar, C = this.claw;
    const reset = (f: Face) => { f.talk = 0; f.shut = 0; f.wide = 0; f.look = { x: 0, y: 0 }; f.blush = 0; };
    reset(P.intent.face); reset(T.intent.face); reset(Mr.intent.face);
    P.intent.hop = 0; P.intent.lean = 0; P.intent.flail = 0;
    T.intent.hop = 0; T.intent.lean = 0; T.intent.armL = 0.15; T.intent.armR = 0.15;
    Mr.intent.head = { x: 0, y: 0 }; Mr.intent.tug = 0; Mr.intent.tilt = 0;
    const blinkAt = (seed: number) => { const p = 3.1 + seed * 0.7; const ph = (t + seed * 1.3) % p; return ph < 0.12 ? Math.sin((ph / 0.12) * Math.PI) : 0; };
    P.intent.face.shut = blinkAt(1); T.intent.face.shut = blinkAt(2); Mr.intent.face.shut = 0.35 + 0.65 * blinkAt(3);

    if (!this.settling) {
      const k = this.line(t);
      P.intent.face.talk = this.speaking('pulpi', t);
      T.intent.face.talk = this.speaking('teo', t);
      Mr.intent.face.talk = this.speaking('margarita', t);
      // gossip looks: the two talkers lean together and glance at the giraffe
      P.intent.face.look = { x: 1, y: -0.2 };
      T.intent.face.look = { x: -1, y: 0 };
      Mr.intent.face.look = { x: -1, y: 0.3 };
      if (k === 0) { P.intent.hop = 1; P.intent.flail = 1; P.intent.face.wide = 1; T.intent.face.wide = 0.6; }
      if (k === 1) { P.intent.face.look = { x: 1, y: 0 }; }
      if (k === 2 || k === 4) { T.intent.lean = -1; T.intent.armL = 1; P.intent.lean = 0.6; T.intent.face.shut = 0.35; P.intent.face.wide = 0.5; }
      if (k === 3) { P.intent.lean = 0.4; P.intent.face.look = { x: 1, y: -1 }; T.intent.face.look = { x: 1, y: -1 }; }
      if (k === 4) { T.intent.face.look = { x: 0.5, y: -1 }; P.intent.face.look = { x: 0.5, y: -1 }; }
      if (k === 5) { P.intent.hop = 1; P.intent.flail = 1; P.intent.face.wide = 1; P.intent.face.look = { x: -1, y: 0.3 }; T.intent.armL = 1.6; T.intent.armR = 1.6; T.intent.face.wide = 0.8; }
      if (k >= 2 && k <= 5) Mr.intent.face.look = { x: -1, y: 0.4 };
      if (k === 3 || k === 5) Mr.intent.face.shut = 0.6;
      if (k === 6) { Mr.intent.head = { x: -40, y: 20 }; Mr.intent.face.shut = 0.15; Mr.intent.face.look = { x: -1, y: 0.2 }; Mr.intent.tug = t > at(6) + 1.5 ? (Math.sin((t - at(6)) * 9) > 0 ? 1 : 0.2) : 0; P.intent.face.wide = 0.4; T.intent.face.wide = 0.4; }
      if (k === 7) { Mr.intent.head = { x: -30, y: -10 }; Mr.intent.face.shut = 0.2; Mr.intent.face.look = t < M.stamp ? { x: 0.6, y: -1 } : { x: -1, y: 0.2 }; Mr.intent.tilt = 0.08; }
      if (k === 8) { T.intent.hop = 1; T.intent.armL = 1.6; T.intent.armR = 1.6; T.intent.face.wide = 1; P.intent.face.wide = 1; P.intent.flail = 0.6; }
      if (k === 9) { P.intent.face.look = { x: 1, y: 1 }; T.intent.face.look = { x: 1, y: 1 }; }
      if (k >= 9 && t > M.coin) { P.intent.face.wide = 1; T.intent.face.wide = 1; P.intent.face.look = { x: 0, y: -1 }; T.intent.face.look = { x: -0.6, y: -1 }; }
      if (k >= 10 && k <= 11) { P.intent.flail = this.held ? 1 : 0.5; T.intent.armL = 1.6; T.intent.armR = 1.6; T.intent.face.look = { x: -1, y: -1 }; Mr.intent.face.look = { x: -1, y: -0.6 }; Mr.intent.face.shut = 0.3; }
      if (k === 11) { T.intent.armL = 1; T.intent.armR = 1; }
      if (k >= 12) {
        Mr.intent.head = { x: -20, y: -48 }; Mr.intent.tilt = -0.12; Mr.intent.face.look = { x: 0.2, y: -1 };
        Mr.intent.face.blush = ramp(t, at(12) + 0.3, at(13) + 0.3); Mr.intent.face.shut = 0.45 * ramp(t, at(13), at(13) + 0.3);
        P.intent.face.wide = 1; T.intent.face.wide = 1; P.intent.face.talk = Math.max(P.intent.face.talk, 0.7 * ramp(t, at(12) + 0.5, at(12) + 0.8)); T.intent.face.talk = Math.max(T.intent.face.talk, 0.8 * ramp(t, at(12) + 0.6, at(12) + 0.9));
        P.intent.face.look = { x: 1, y: -0.8 }; T.intent.face.look = { x: 1, y: -0.8 };
        T.intent.armL = 1; T.intent.armR = 1;
      }
      if (k >= 14) { P.intent.face.talk = 0; T.intent.face.talk = 0.4; Mr.intent.face.shut = 0.5; Mr.intent.face.blush = 1; }

      // ── the claw ──
      C.intent.x = keys(t, [[0, 600], [M.coin + 0.12, 600], [M.coin + 0.5, P.home.x], [M.grab + 0.9, P.home.x], [M.grab + 2.6, 352], [M.release + 0.45, 352], [M.release + 1.0, 776]]);
      C.intent.length = keys(t, [[at(4) + 0.3, 92], [at(4) + 1.1, 150], [end(4) - 0.2, 150], [end(4) + 0.4, 92], [M.coin + 0.48, 92], [M.grab - 0.08, 352], [M.grab + 0.25, 352], [M.grab + 0.95, 118], [M.release + 0.6, 118], [M.release + 1.25, 40]]);
      C.intent.wobble = envelope(t, at(4), at(4) + 0.5, end(4) - 0.3, end(4) + 0.3);
      C.intent.open = t < M.coin + 0.3 ? 0.15 : t < M.grab ? 1 : t < M.release ? 0.02 : t < M.release + 0.9 ? 1 : 0.45 + 0.12 * Math.sin(t * 2.4);
      C.intent.eyes = ramp(t, M.eyes, M.eyes + 0.35);
      const bl = (t - M.eyes) % 2.3; C.intent.blink = t > M.eyes + 0.6 && bl < 0.14 ? Math.sin((bl / 0.14) * Math.PI) : 0;

      // grab and release (Pulpi rides the claw)
      if (!this.held && !this.dropped && t >= M.grab) { this.held = true; P.mode = 'held'; this.cue('grab', { gain: 1 }); }
      if (this.held && t >= M.release) { this.held = false; this.dropped = true; P.home = { x: 352, y: P.home.y }; P.release(); this.cue('release', { gain: 0.9 }); }
      P.intent.held = this.held ? C.holdPoint : null;

      // story cues for the soundtrack
      this.once('stinger0', LINES[0].at, t, () => this.cue('stinger', { gain: 1 }));
      this.once('bubble', M.bubble + 0.1, t, () => this.cue('pop', { gain: 0.6 }));
      this.once('creak', at(4) + 0.3, t, () => this.cue('creak', { gain: 0.7 }));
      this.once('stinger5', at(5), t, () => this.cue('stinger', { gain: 0.9, pitch: 1.12 }));
      this.once('tug', at(6) + 1.5, t, () => this.cue('tug', { gain: 0.6 }));
      this.once('stamp', M.stamp, t, () => this.cue('stamp', { gain: 1 }));
      this.once('stinger8', at(8), t, () => this.cue('stinger', { gain: 0.9, pitch: 0.9 }));
      this.once('coin', M.coin - 0.35, t, () => this.cue('coin', { gain: 1 }));
      this.once('power', M.coin, t, () => this.cue('power', { gain: 1 }));
      this.once('motor1', M.coin + 0.2, t, () => this.cue('motor', { gain: 0.8, data: { len: M.grab - M.coin + 1.2 } }));
      this.once('motor2', M.grab + 0.9, t, () => this.cue('motor', { gain: 0.6, data: { len: 1.8 } }));
      this.once('motor3', M.release + 0.4, t, () => this.cue('motor', { gain: 0.55, data: { len: 1.0 } }));
      this.once('eyes', M.eyes, t, () => this.cue('eyes', { gain: 0.8 }));
      this.once('love', at(13), t, () => this.cue('love', { gain: 0.8 }));
    }
    P.update(dt, t);
    T.update(dt, t);
    Mr.update(dt, t);
    C.update(dt, t);
    if (P.consumeLanding()) { this.landAt = t; this.pileKick = 1; this.cue('land', { gain: 1 }); }
    this.pileKick *= Math.exp(-dt * 3);
    this.level('motor', this.claw.speed);
  }

  protected lateUpdate(t: number, dt: number): void {
    const s = this.framing(t);
    if (s.i !== this.shot) { this.shot = s.i; if (s.cut) this.cam.cut(s.f); }
    this.cam.frame(s.f, dt, t);
  }

  probe() {
    return {
      ...super.probe(), line: this.line(this.time), shot: this.shot, held: this.held,
      pulpi: [Math.round(this.pulpi.pos.x), Math.round(this.pulpi.pos.y), this.pulpi.mode], hub: [Math.round(this.claw.hub.x), Math.round(this.claw.hub.y)],
      head: [Math.round(this.mar.head.x), Math.round(this.mar.head.y)], cam: [Math.round(this.cam.x), +this.cam.zoom.toFixed(2)],
    };
  }

  // ───────────────────────────── drawing ─────────────────────────────

  private power(t: number): number { return 0.38 + 0.62 * ramp(t, M.coin, M.coin + 0.25); }

  protected draw(t: number): void {
    const { ctx, paper, cam } = this;
    const lens = cam.zoom ** -0.55;
    fillGradient(ctx, [[0, '#0b0518'], [0.55, '#1c0b36'], [1, '#2b0f3e']]);
    cam.layer(paper, 0.45, v => this.drawRoom(ctx, v, t));
    cam.layer(paper, 1, () => {
      this.drawCabinet(t);
      this.drawInterior(t);
      this.claw.drawRig(paper, GLASS.x0 + 10, GLASS.x1 - 10);
      this.drawChute(t, false);
      this.drawPile(0, t, lens);
      this.mar.draw(paper, t, lens);
      this.teo.draw(paper, lens);
      this.claw.drawBack(paper, lens);
      this.pulpi.draw(paper, t, lens);
      this.claw.drawFront(paper, t, lens);
      this.drawPile(1, t, lens);
      this.drawChute(t, true);
      this.drawHearts(t);
      this.drawGlass(t);
      this.drawPanel(t);
      this.drawStamp(t);
    });
    this.drawBubble(t);
    this.drawBursts(t);
    // night: before the coin, the arcade sleeps
    const p = this.power(t);
    ctx.save(); screenSpace(ctx);
    ctx.fillStyle = `rgba(14,6,40,${0.22 * (1 - (p - 0.38) / 0.62)})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    if (t > M.coin && t < M.coin + 0.5) wash(ctx, '#fff4c8', 0.55 * (1 - (t - M.coin) / 0.5), 'screen');
    for (const s of [LINES[0].at, at(5), at(8)]) if (t > s && t < s + 0.22) wash(ctx, '#ffe0f0', 0.28 * (1 - (t - s) / 0.22), 'screen');
    if (t > M.stamp && t < M.stamp + 0.18) wash(ctx, '#ff2050', 0.25 * (1 - (t - M.stamp) / 0.18), 'screen');
    vignette(ctx, [8, 2, 20], 0.55, 0.5);
    grain(ctx, Math.floor(t * 30), 0.06);
    drawTitle(ctx, TITLE, t);
    drawProgress(ctx, t / timings.duration, t);
    drawSubtitles(ctx, this.chunks, t);
    if (t < 0.25) wash(ctx, '#000', 1 - t / 0.25);
    if (t > timings.duration - 0.5) wash(ctx, '#000', (t - (timings.duration - 0.5)) / 0.5);
  }

  private drawRoom(ctx: CanvasRenderingContext2D, v: { from: number; to: number; top: number; bottom: number }, t: number): void {
    const p = this.power(t);
    // neighbouring cabinets glowing in the dark
    for (const [x, c] of [[-120, '#3ef0ff'], [1200, '#ff3d9a'], [-420, '#ffb13d'], [1500, '#9b63ff']] as const) {
      const g = ctx.createRadialGradient(x, 1000, 20, x, 1000, 420);
      g.addColorStop(0, c + '55'); g.addColorStop(1, c + '00');
      ctx.fillStyle = g; ctx.fillRect(x - 450, 500, 900, 1100);
      ctx.fillStyle = '#120820'; ctx.fillRect(x - 150, 760, 300, 1200);
      ctx.fillStyle = c + '88'; ctx.fillRect(x - 110, 820, 220, 170);
    }
    // floor: a magenta checker fading into the dark
    for (let y = 1700; y < 2400; y += 70) for (let x = -800; x < 1900; x += 70) {
      if (((x + y) / 70) % 2 === 0) continue;
      ctx.fillStyle = `rgba(120,30,140,${0.25 * p})`; ctx.fillRect(x, y, 70, 70);
    }
    void v;
  }

  private drawCabinet(t: number): void {
    const { paper } = this, p = this.power(t);
    // body and marquee
    paper.sheet({ shadow: 22, rim: { color: '#ff9ab8', width: 4 }, shade: { color: 'rgba(40,0,20,0.45)', width: 22 }, texture: 0.3 }, () => {
      paper.piece([{ x: 70, y: 380 }, { x: 1010, y: 380 }, { x: 1020, y: 1900 }, { x: 60, y: 1900 }], '#d81f4c', { seed: 800, tear: 1 });
      paper.blob([{ x: 80, y: 470 }, { x: 80, y: 330 }, { x: 300, y: 262 }, { x: 540, y: 246 }, { x: 780, y: 262 }, { x: 1000, y: 330 }, { x: 1000, y: 470 }], '#d81f4c', { seed: 801, tear: 1 });
      paper.inside(() => {
        const ctx = paper.context;
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(70, 380, 30, 1520);
        ctx.fillStyle = 'rgba(60,0,20,0.25)';
        ctx.fillRect(985, 380, 40, 1520);
        // painted stars on the cabinet
        for (let k = 0; k < 10; k++) {
          const x = 120 + hash(k * 3.3) * 840, y = 1420 + hash(k * 5.1) * 420, r = 10 + hash(k * 7.7) * 16;
          ctx.fillStyle = k % 2 ? 'rgba(255,214,80,0.55)' : 'rgba(255,255,255,0.25)';
          ctx.beginPath();
          for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + (j * Math.PI) / 5, rr = j % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
          ctx.fill();
        }
      });
    });
    // marquee panel and sign
    const ctx = paper.context;
    ctx.save();
    ctx.fillStyle = '#1a0a2a';
    ctx.beginPath(); ctx.roundRect(130, 300, 820, 150, 30); ctx.fill();
    const glow = 0.55 + 0.45 * p;
    ctx.font = 'italic 900 98px Montserrat';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#3a0a1a'; ctx.lineWidth = 16; ctx.strokeText('SÚPER GANCHO', 540, 382);
    const g = ctx.createLinearGradient(0, 330, 0, 430);
    g.addColorStop(0, '#fff3a0'); g.addColorStop(0.5, '#ffc21f'); g.addColorStop(1, '#ff7a1a');
    ctx.fillStyle = g;
    ctx.shadowColor = `rgba(255,170,40,${glow})`; ctx.shadowBlur = 30 * glow;
    ctx.fillText('SÚPER GANCHO', 540, 382);
    ctx.shadowBlur = 0;
    // chasing bulbs around the marquee
    const n = 26;
    for (let k = 0; k < n; k++) {
      const u = k / (n - 1), x = 110 + u * 860, y = 292 - Math.sin(u * Math.PI) * 40 + 4;
      const on = p > 0.9 ? (Math.floor(t * 10) + k) % 3 === 0 : (Math.floor(t * 1.2) + k) % 5 === 0;
      const lit = on ? 1 : 0.25;
      ctx.fillStyle = `rgba(255,${on ? 240 : 190},${on ? 170 : 120},${0.35 + 0.65 * lit})`;
      if (on) { ctx.shadowColor = 'rgba(255,220,120,0.9)'; ctx.shadowBlur = 16; }
      ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  }

  private drawInterior(t: number): void {
    const ctx = this.paper.context, { x0, x1, y0, y1 } = GLASS, p = this.power(t);
    ctx.save();
    // quilted vinyl back wall
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, '#2e1a5c'); g.addColorStop(1, '#4a2470');
    ctx.fillStyle = g; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.strokeStyle = 'rgba(10,0,30,0.35)'; ctx.lineWidth = 3;
    for (let d = -800; d < 900; d += 90) {
      ctx.beginPath(); ctx.moveTo(x0 + d, y0); ctx.lineTo(x0 + d + 800, y1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x1 - d, y0); ctx.lineTo(x1 - d - 800, y1); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    for (let yy = y0 + 45; yy < y1; yy += 90) for (let xx = x0 + 45 - ((yy - y0) / 90 % 2) * 45; xx < x1; xx += 90) { ctx.beginPath(); ctx.arc(xx, yy, 5, 0, Math.PI * 2); ctx.fill(); }
    // neon stars on the back wall
    const neon = (x: number, y: number, r: number, c: string, a: number) => {
      ctx.beginPath();
      for (let j = 0; j < 10; j++) { const an = -Math.PI / 2 + (j * Math.PI) / 5, rr = j % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); }
      ctx.closePath();
      ctx.strokeStyle = c; ctx.lineWidth = 6; ctx.globalAlpha = a; ctx.shadowColor = c; ctx.shadowBlur = 24; ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.shadowBlur = 0; ctx.stroke(); ctx.globalAlpha = 1;
    };
    const flick = (k: number) => (p > 0.9 ? 1 : 0.55 + 0.45 * (noise1(t * 6 + k * 10, 4) > -0.6 ? 1 : 0.2));
    neon(250, 690, 60, '#3ef0ff', 0.7 * flick(1));
    neon(880, 640, 44, '#ff3d9a', 0.7 * flick(2));
    neon(420, 820, 30, '#ffe14a', 0.6 * flick(3));
    // the lamp at the top of the box
    const lg = ctx.createRadialGradient(540, y0, 10, 540, y0 + 200, 700);
    lg.addColorStop(0, `rgba(255,240,210,${0.35 * p + 0.1})`); lg.addColorStop(1, 'rgba(255,240,210,0)');
    ctx.fillStyle = lg; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    // floor
    ctx.fillStyle = '#1d0e35'; ctx.fillRect(x0, FLOOR - 10, x1 - x0, y1 - FLOOR + 10);
    ctx.restore();
  }

  private drawChute(t: number, front: boolean): void {
    const ctx = this.paper.context, x0 = GLASS.x0 + 6, x1 = 292, top = 1030;
    ctx.save();
    if (!front) {
      ctx.fillStyle = '#05020c';
      ctx.fillRect(x0, top + 10, x1 - x0, FLOOR - top);
      const glow = envelope(t, at(5) - 0.1, at(5) + 0.2, end(5), end(5) + 0.4);
      if (glow > 0) {
        const g = ctx.createRadialGradient((x0 + x1) / 2, top + 60, 5, (x0 + x1) / 2, top + 60, 200);
        g.addColorStop(0, `rgba(255,61,154,${0.8 * glow})`); g.addColorStop(1, 'rgba(255,61,154,0)');
        ctx.fillStyle = g; ctx.fillRect(x0 - 100, top - 150, 400, 400);
      }
    } else {
      // acrylic walls
      ctx.fillStyle = 'rgba(190,230,255,0.18)';
      ctx.fillRect(x0, top, x1 - x0, FLOOR - top);
      ctx.strokeStyle = 'rgba(220,245,255,0.75)'; ctx.lineWidth = 4;
      ctx.strokeRect(x0 + 2, top, x1 - x0 - 4, FLOOR - top);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.moveTo(x0 + 20, top + 10); ctx.lineTo(x0 + 40, top + 10); ctx.lineTo(x0 + 120, FLOOR - 10); ctx.lineTo(x0 + 100, FLOOR - 10); ctx.fill();
      const blinkOn = t > at(5) && t < end(5) + 0.3 ? Math.floor(t * 8) % 2 === 0 : true;
      ctx.font = '700 42px Unifont, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#12081f'; ctx.fillRect(x0 + 8, top - 58, x1 - x0 - 16, 50);
      ctx.fillStyle = blinkOn ? '#3dff8a' : '#0d4a2a';
      ctx.shadowColor = '#3dff8a'; ctx.shadowBlur = blinkOn ? 12 : 0;
      ctx.fillText('PREMIOS', (x0 + x1) / 2, top - 32);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffd23f'; ctx.font = '700 46px Unifont, monospace';
      ctx.fillText('▼', (x0 + x1) / 2, top + 40 + Math.sin(t * 6) * 6);
    }
    ctx.restore();
  }

  private drawPile(row: 0 | 1, t: number, lens: number): void {
    const { paper } = this;
    const toys = this.toys.filter(k => k.row === row);
    const jig = (k: Toy) => (Number.isFinite(this.landAt) ? Math.sin((t - this.landAt) * 22) * 10 * this.pileKick * Math.exp(-Math.abs(k.x - this.pulpi.pos.x) / 140) : 0);
    paper.sheet({ shadow: 8, rim: { color: 'rgba(255,240,255,0.9)', width: 3 * lens }, shade: { color: 'rgba(20,0,40,0.4)', width: 10 * lens }, texture: 0.45 }, () => {
      for (const k of toys) {
        const y = k.y + jig(k);
        if (k.kind === 1) {
          const pts: V[] = [];
          for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + (j * Math.PI) / 5 + (hash(k.seed) - 0.5) * 0.6, rr = j % 2 ? k.r * 0.55 : k.r * 1.1; pts.push({ x: k.x + Math.cos(a) * rr, y: y + Math.sin(a) * rr }); }
          paper.piece(pts, k.color, { seed: k.seed, tear: 1.2 });
        } else if (k.kind === 2) {
          paper.piece(heartPts({ x: k.x, y }, k.r * 1.05, 20), k.color, { seed: k.seed, tear: 1.2 });
        } else {
          const pts: V[] = [];
          for (let j = 0; j < 9; j++) { const a = (j / 9) * Math.PI * 2; pts.push({ x: k.x + Math.cos(a) * k.r * (k.kind === 3 ? 1.15 : 1), y: y + Math.sin(a) * k.r * 0.92 }); }
          paper.blob(pts, k.color, { seed: k.seed, tear: 1.2 });
          if (k.kind === 3) { paper.blob([{ x: k.x - 12, y: y - k.r * 0.8 }, { x: k.x - 4, y: y - k.r * 1.25 }, { x: k.x + 10, y: y - k.r * 0.85 }], k.color, { seed: k.seed + 50, tear: 0.6 }); }
        }
      }
      if (row === 1) paper.piece([{ x: GLASS.x0, y: 1236 }, { x: 760, y: 1250 }, { x: 760, y: FLOOR + 30 }, { x: GLASS.x0, y: FLOOR + 30 }], '#5b3a8a', { seed: 790, tear: 1 });
      paper.inside(() => {
        const ctx = paper.context;
        for (const k of toys) {
          const y = k.y + jig(k), cy = y - k.r * 0.05;
          // sleeping faces: stitched closed eyes, a tiny smile
          ctx.strokeStyle = 'rgba(30,10,40,0.75)'; ctx.lineWidth = 3 * lens; ctx.lineCap = 'round';
          const awake = t > M.coin && t < M.release + 1.5;
          for (const s of [-1, 1]) {
            ctx.beginPath();
            if (awake) { ctx.fillStyle = '#1a0a26'; ctx.arc(k.x + s * k.r * 0.32, cy - 4, k.r * 0.1, 0, Math.PI * 2); ctx.fill(); }
            else { ctx.arc(k.x + s * k.r * 0.32, cy - 6, k.r * 0.13, 0.2, Math.PI - 0.2); ctx.stroke(); }
          }
          ctx.fillStyle = 'rgba(255,90,140,0.35)';
          for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(k.x + s * k.r * 0.55, cy + 8, k.r * 0.14, k.r * 0.08, 0, 0, Math.PI * 2); ctx.fill(); }
          stitch(ctx, [{ x: k.x - k.r * 0.75, y: y + k.r * 0.45 }, { x: k.x, y: y + k.r * 0.7 }, { x: k.x + k.r * 0.75, y: y + k.r * 0.45 }], 'rgba(255,255,255,0.75)', 2 * lens, 6);
        }
      });
    });
  }

  private drawGlass(t: number): void {
    const ctx = this.paper.context, { x0, x1, y0, y1 } = GLASS, p = this.power(t);
    ctx.save();
    // reflections on the glass
    ctx.globalCompositeOperation = 'screen';
    for (const [o, w, a] of [[120, 70, 0.09], [230, 22, 0.12], [640, 110, 0.06], [760, 26, 0.1]] as const) {
      ctx.fillStyle = `rgba(200,230,255,${a})`;
      ctx.beginPath(); ctx.moveTo(x0 + o, y0); ctx.lineTo(x0 + o + w, y0); ctx.lineTo(x0 + o + w - 380, y1); ctx.lineTo(x0 + o - 380, y1); ctx.closePath();
      ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
      ctx.beginPath(); ctx.moveTo(x0 + o, y0); ctx.lineTo(x0 + o + w, y0); ctx.lineTo(x0 + o + w - 380, y1); ctx.lineTo(x0 + o - 380, y1); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-over';
    // chrome frame with LED dots
    ctx.lineWidth = 26; ctx.strokeStyle = '#c33256'; ctx.strokeRect(x0 - 13, y0 - 13, x1 - x0 + 26, y1 - y0 + 26);
    ctx.lineWidth = 6; ctx.strokeStyle = '#ffd0dc'; ctx.strokeRect(x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4);
    const per = 2 * (x1 - x0 + y1 - y0), step = 46;
    for (let d = 0; d < per; d += step) {
      let x: number, y: number;
      if (d < x1 - x0) { x = x0 + d; y = y0 - 13; } else if (d < x1 - x0 + y1 - y0) { x = x1 + 13; y = y0 + d - (x1 - x0); } else if (d < 2 * (x1 - x0) + y1 - y0) { x = x1 - (d - (x1 - x0 + y1 - y0)); y = y1 + 13; } else { x = x0 - 13; y = y1 - (d - (2 * (x1 - x0) + y1 - y0)); }
      const k = Math.round(d / step), on = p > 0.9 ? (k + Math.floor(t * 14)) % 4 === 0 : (k + Math.floor(t * 2)) % 7 === 0;
      const col = ['#3ef0ff', '#ff3d9a', '#ffe14a'][k % 3];
      ctx.fillStyle = on ? col : 'rgba(255,255,255,0.25)';
      if (on) { ctx.shadowColor = col; ctx.shadowBlur = 14; }
      ctx.beginPath(); ctx.arc(x, y, on ? 6 : 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  }

  private drawPanel(t: number): void {
    const { paper } = this, p = this.power(t);
    paper.sheet({ shadow: 14, rim: { color: '#ff9ab8', width: 3 }, shade: { color: 'rgba(20,0,30,0.4)', width: 14 }, texture: 0.25 }, () => {
      paper.piece([{ x: 70, y: 1292 }, { x: 1010, y: 1292 }, { x: 1040, y: 1410 }, { x: 40, y: 1410 }], '#3a1c5e', { seed: 820, tear: 0.8 });
      paper.blob(this.circle({ x: 290, y: 1352 }, 34, 10), '#e8213f', { seed: 821, tear: 0.5 });
      paper.blob(this.circle({ x: 520, y: 1358 }, 40, 10), '#3ef0ff', { seed: 822, tear: 0.5 });
      paper.inside(() => {
        const ctx = paper.context;
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath(); ctx.ellipse(278, 1340, 12, 7, -0.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(506, 1346, 14, 8, -0.5, 0, Math.PI * 2); ctx.fill();
      });
    });
    const ctx = paper.context;
    ctx.save();
    // joystick shaft
    ctx.strokeStyle = '#c7d1de'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(290, 1386); ctx.lineTo(290, 1360); ctx.stroke();
    // credit display
    ctx.fillStyle = '#05140b'; ctx.fillRect(640, 1316, 320, 72);
    ctx.font = '700 46px Unifont, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const credit = t > M.coin ? (t > M.release ? 'CRÉDITO 0' : 'CRÉDITO 1') : 'CRÉDITO 0';
    ctx.fillStyle = '#3dff8a'; ctx.shadowColor = '#3dff8a'; ctx.shadowBlur = 10 * p;
    ctx.fillText(credit, 800, 1354);
    ctx.shadowBlur = 0;
    // coin door
    ctx.fillStyle = '#9aa6bb'; ctx.beginPath(); ctx.roundRect(720, 1440, 160, 250, 18); ctx.fill();
    ctx.fillStyle = '#5b667d'; ctx.beginPath(); ctx.roundRect(732, 1452, 136, 226, 12); ctx.fill();
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.roundRect(752, 1480, 96, 70, 10); ctx.fill();
    ctx.fillStyle = '#12081f'; ctx.fillRect(794, 1490, 12, 50);
    ctx.font = '900 40px Montserrat'; ctx.fillStyle = '#12081f';
    ctx.fillText('1 €', 800, 1600);
    const ins = t < M.coin && Math.floor(t * 2.5) % 2 === 0;
    ctx.font = '700 30px Unifont, monospace'; ctx.fillStyle = ins ? '#ff3d9a' : 'rgba(255,61,154,0.25)';
    ctx.fillText('INSERTE', 800, 1640); ctx.fillText('MONEDA', 800, 1668);
    // the coin itself
    if (t > M.coin - 0.9 && t < M.coin + 0.05) {
      const u = clamp((t - (M.coin - 0.9)) / 0.9), y = lerp(1380, 1515, u * u), spin = Math.cos(t * 26);
      ctx.save();
      ctx.beginPath(); ctx.rect(700, 1300, 200, 215); ctx.clip();
      ctx.fillStyle = '#e7b84a'; ctx.strokeStyle = '#9a6a10'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(800, y, 38 * Math.max(0.15, Math.abs(spin)), 38, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (Math.abs(spin) > 0.4) { ctx.fillStyle = '#9a6a10'; ctx.font = '900 34px Montserrat'; ctx.fillText('€', 800, y + 2); }
      ctx.restore();
    }
    // prize door
    ctx.fillStyle = '#12081f'; ctx.beginPath(); ctx.roundRect(170, 1610, 260, 170, 14); ctx.fill();
    ctx.strokeStyle = '#c7d1de'; ctx.lineWidth = 6; ctx.stroke();
    ctx.fillStyle = '#ffd23f'; ctx.font = '900 italic 40px Montserrat'; ctx.fillText('PREMIO', 300, 1660);
    ctx.restore();
  }

  private drawStamp(t: number): void {
    if (t < M.stamp || t > at(10)) return;
    const ctx = this.paper.context, u = clamp((t - M.stamp) / 0.16), s = lerp(2.4, 1, overshoot(u, 1.2)), a = 1 - ramp(t, at(9) - 0.2, at(9) + 0.2);
    ctx.save();
    ctx.translate(560, 740); ctx.rotate(-0.16); ctx.scale(s, s);
    ctx.globalAlpha = 0.9 * a * Math.min(1, u * 3);
    ctx.strokeStyle = '#ff2050'; ctx.lineWidth = 12;
    ctx.strokeRect(-260, -76, 520, 152);
    ctx.font = 'italic 900 112px Montserrat'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ff2050';
    ctx.fillText('TRUCADA', 0, 6);
    // ink gaps
    ctx.globalCompositeOperation = 'destination-out';
    for (let k = 0; k < 40; k++) { ctx.beginPath(); ctx.arc((hash(k * 3.7) - 0.5) * 520, (hash(k * 9.1) - 0.5) * 150, 2 + hash(k) * 6, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  private drawHearts(t: number): void {
    const ctx = this.paper.context;
    const emit = (from: number, to: number, origin: V, rate: number, seed: number, spread: number) => {
      for (let k = 0; k < (to - from) * rate; k++) {
        const born = from + k / rate, age = t - born;
        if (age < 0 || age > 2.2) continue;
        const x = origin.x + (hash(seed + k * 1.7) - 0.5) * spread + Math.sin(age * 4 + k) * 16;
        const y = origin.y - age * (120 + 60 * hash(seed + k * 2.3));
        const s = (14 + 10 * hash(seed + k * 4.1)) * Math.min(1, age * 5);
        ctx.save();
        ctx.globalAlpha = 1 - ramp(age, 1.5, 2.2);
        ctx.fillStyle = ['#ff3d7f', '#ff7aa8', '#ff2050'][k % 3];
        ctx.beginPath();
        heartPts({ x, y }, s, 20).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.closePath(); ctx.fill();
        stitch(ctx, heartPts({ x, y }, s * 0.7, 16), 'rgba(255,255,255,0.8)', 1.6, 4, true);
        ctx.restore();
      }
    };
    emit(at(5), end(5), { x: 200, y: 1030 }, 6, 11, 120);
    emit(at(13) - 0.2, timings.duration, { x: this.mar.head.x + 20, y: this.mar.head.y - 70 }, 4, 23, 160);
  }

  /** Line 3: Pulpi imagines it, in a pink thought bubble: the claw cradling the giraffe, then letting go. */
  private drawBubble(t: number): void {
    const a = envelope(t, M.bubble, M.bubble + 0.2, end(3) - 0.1, end(3) + 0.15);
    if (a <= 0) return;
    const ctx = this.ctx;
    ctx.save();
    screenSpace(ctx);
    const pop = overshoot(clamp((t - M.bubble) / 0.25), 2);
    const c = { x: 560, y: 560 };
    ctx.globalAlpha = a;
    ctx.translate(c.x, c.y); ctx.scale(pop, pop); ctx.translate(-c.x, -c.y);
    // small trail bubbles from Pulpi
    const head = this.cam.toScreen({ x: this.pulpi.pos.x + 30, y: this.pulpi.pos.y - 90 });
    for (let k = 0; k < 3; k++) {
      const u = (k + 1) / 4, x = lerp(head.x, c.x - 120, u), y = lerp(head.y, c.y + 170, u);
      ctx.fillStyle = '#fff0f6'; ctx.beginPath(); ctx.arc(x, y, 12 + k * 9, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(c.x + 8, c.y + 12, 360, 220, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe3ef';
    ctx.beginPath();
    for (let k = 0; k < 14; k++) { const an = (k / 14) * Math.PI * 2; ctx.arc(c.x + Math.cos(an) * 320, c.y + Math.sin(an) * 185, 58, 0, Math.PI * 2); }
    ctx.fill();
    ctx.beginPath(); ctx.ellipse(c.x, c.y, 330, 200, 0, 0, Math.PI * 2); ctx.fill();
    stitch(ctx, Array.from({ length: 41 }, (_, k) => ({ x: c.x + Math.cos((k / 40) * Math.PI * 2) * 300, y: c.y + Math.sin((k / 40) * Math.PI * 2) * 170 })), '#ff7aa8', 3, 9, true);
    // the little story: the claw holds her, strokes her, lets her go gently
    const u = clamp((t - M.bubble - 0.25) / (end(3) - M.bubble - 0.4));
    const lift = keys(u, [[0, 0], [0.25, 60], [0.7, 60], [0.85, 0]]);
    const hx = c.x + 10, hy = c.y - 120 + 0;
    ctx.strokeStyle = '#3a2a55'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(hx, c.y - 200); ctx.lineTo(hx, hy - lift + 40); ctx.stroke();
    // mini giraffe head (felt yellow with spots)
    const gy = c.y + 70 - lift;
    ctx.fillStyle = '#f4c04a';
    ctx.beginPath(); ctx.ellipse(hx, gy, 62, 48, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(hx - 20, gy + 20, 40, 120);
    ctx.fillStyle = '#b0612b';
    for (const [x, y, r] of [[-30, -10, 9], [24, 10, 8], [-6, 70, 10], [8, 110, 9]]) { ctx.beginPath(); ctx.arc(hx + x, gy + y, r, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#2e1608'; for (const x of [-20, 18]) { ctx.beginPath(); ctx.arc(hx + x, gy - 8, 7, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = '#d9a93b'; ctx.lineWidth = 3; for (const x of [-20, 18]) { ctx.beginPath(); ctx.arc(hx + x, gy - 8, 13, 0, Math.PI * 2); ctx.stroke(); }
    // mini claw around her head
    const open = u > 0.72 ? 1 : 0.1;
    ctx.fillStyle = '#c7d1de'; ctx.strokeStyle = '#6b7890'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(hx, gy - 74, 30, 22, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 11; ctx.lineCap = 'round'; ctx.strokeStyle = '#a9b4c6';
    for (const s of [-1, 1]) {
      const a1 = Math.PI / 2 - s * (0.4 + open * 0.7);
      const p1 = { x: hx + s * 14 + Math.cos(a1) * 50, y: gy - 64 + Math.sin(a1) * 50 };
      const a2 = a1 + s * (1.1 - 0.4 * open);
      ctx.beginPath(); ctx.moveTo(hx + s * 14, gy - 64); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p1.x + Math.cos(a2) * 44, p1.y + Math.sin(a2) * 44); ctx.stroke();
    }
    // hearts in the bubble
    for (let k = 0; k < 5; k++) {
      const ph = (t * 0.9 + k * 0.2) % 1, x = c.x - 220 + k * 110, y = c.y + 90 - ph * 160;
      ctx.globalAlpha = a * (1 - ph);
      ctx.fillStyle = '#ff3d7f';
      ctx.beginPath(); heartPts({ x, y }, 16, 16).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.fill();
    }
    ctx.restore();
  }

  /** Shouts throw felt stars and speed lines around the one shouting. */
  private drawBursts(t: number): void {
    const ctx = this.ctx;
    const burst = (start: number, who: V, seed: number) => {
      const age = t - start;
      if (age < 0 || age > 0.9) return;
      const c = this.cam.toScreen(who);
      ctx.save(); screenSpace(ctx);
      for (let k = 0; k < 10; k++) {
        const an = (k / 10) * Math.PI * 2 + hash(seed + k) * 0.4, d = 120 + age * 520 * (0.7 + 0.5 * hash(seed + k * 3)), r = 18 * (1 - age);
        const x = c.x + Math.cos(an) * d, y = c.y + Math.sin(an) * d;
        ctx.globalAlpha = 1 - age / 0.9;
        ctx.fillStyle = ['#ffe14a', '#3ef0ff', '#ff3d9a'][k % 3];
        ctx.beginPath();
        for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + (j * Math.PI) / 5 + age * 4, rr = j % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(c.x + Math.cos(an) * (d - 60), c.y + Math.sin(an) * (d - 60)); ctx.lineTo(c.x + Math.cos(an) * (d - 20), c.y + Math.sin(an) * (d - 20)); ctx.stroke();
      }
      ctx.restore();
    };
    burst(LINES[0].at, this.pulpi.pos, 1);
    burst(at(5), this.pulpi.pos, 2);
    burst(at(8), { x: this.teo.pos.x, y: this.teo.pos.y - 60 }, 3);
    burst(at(10), this.pulpi.pos, 4);
  }

  private circle(c: V, r: number, n: number): V[] { return Array.from({ length: n }, (_, k) => ({ x: c.x + Math.cos((k / n) * Math.PI * 2) * r, y: c.y + Math.sin((k / n) * Math.PI * 2) * r })); }

  soundtrack(sampleRate: number): Stereo | null {
    return mixSoundtrack(this, sampleRate, M, LINES);
  }

  /** Exposed for the soundtrack. */
  get log() { return this.sound; }
  vt(t: number): number { return this.videoTime(t); }
}

void crossStitches;
