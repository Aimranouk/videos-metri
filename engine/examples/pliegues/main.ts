import {
  Camera, type Framing, Leap, Mixer, Particles, Spring, Stage, type Stereo, type V,
  blink, clamp, darkness, envelope, fillGradient, grain, instrument, keys, lerp, noise1, overshoot, ramp, vignette, voice, wash,
} from '../../src';
import timings from './timings.json';
import { COL, P, drawBin, drawBorla, drawFloor, drawHand, drawLamp, drawPuf, drawRemote, drawRing, drawSeat, drawSofa, drawWall, oval } from './draw';
import { type Line, drawProgress, drawSubtitles, drawTitle, sticker } from './hud';

const W = 1080, H = 1920;
const shut = (t: number, at: number[]) => 1 - blink(t, at);
const L = timings.lines as Line[];
const T = (i: number) => L[i].at;
const END = timings.duration;

// story marks (scene seconds)
const EMERGE = T(6) - 0.05;               // the remote pops out of the cushions
const COINS = T(8) + 0.85, POP = T(8) + 1.6, RING = T(8) + 2.55;
const LIGHT = T(10) - 0.02;               // the owner switches the light on
const GRAB_RING = LIGHT + 0.62;
const GRAB_REMOTE = T(11) + 0.75;
const DROP = T(13) + 0.05, SLURP = DROP + 0.18;
const GAP = P(400, 1040);

interface Shot { at: number; f: (since: number) => Framing; whoosh?: boolean }

export class PlieguesScene extends Stage {
  private readonly cam = new Camera(540, { width: W, height: H, stiffness: 10, damping: 7, handheld: 3, ease: 3 });
  private shot = -1;
  private readonly borlaY = new Spring({ x: 0, y: 0 }, 160, 9);
  private readonly borlaSq = new Spring({ x: 0, y: 0 }, 260, 10);
  private readonly pufLean = new Spring({ x: 0, y: 0 }, 40, 8);
  private readonly lampLean = new Spring({ x: 0, y: 0 }, 30, 5);
  private readonly gulp = new Spring({ x: 0, y: 0 }, 220, 9);
  private readonly swing = new Spring({ x: 0, y: 0 }, 60, 3);
  private readonly remoteSq = new Spring({ x: 0, y: 0 }, 300, 12);
  private readonly bits = new Particles({ seed: 7, gravity: 1500, drag: 0.6, floor: x => (x > 120 && x < 960 ? 1046 : 1330) });
  private readonly back = new Leap(P(930, 1240), P(GAP.x, 980), 220, 3200);
  private prevHand = P(0, 0);
  private handVel = P(0, 0);
  private remote = { c: P(GAP.x, 1135), angle: 0 };
  private ring = P(GAP.x, 1100);
  private ringOn = false;
  private remoteState = 'hidden';
  private lastT = -1;
  private readonly shots: Shot[] = [
    { at: 0, f: s => ({ x: 790, y: 990, zoom: 2.05 + s * 0.06, roll: -0.04, handheld: 9 }) },
    { at: T(1), f: s => ({ x: 540, y: 1000, zoom: 1.0 + s * 0.012, handheld: 3 }), whoosh: true },
    { at: T(2), f: s => ({ x: 230, y: 790, zoom: 1.75 + s * 0.04, handheld: 3 }) },
    { at: T(3), f: () => ({ x: 790, y: 990, zoom: 2.3, roll: 0.05, handheld: 14 }), whoosh: true },
    { at: T(4), f: s => ({ x: 330, y: 860, zoom: 1.4 + s * 0.03, handheld: 3 }) },
    { at: T(5), f: s => ({ x: 230, y: 1360, zoom: 2.0 + s * 0.05, roll: -0.02, handheld: 4 }) },
    { at: EMERGE, f: () => ({ x: GAP.x, y: 1000, zoom: 1.7, handheld: 2 }), whoosh: true },
    { at: EMERGE + 0.22, f: () => ({ x: GAP.x, y: 990, zoom: 2.4, handheld: 2 }), whoosh: true },
    { at: EMERGE + 0.44, f: () => ({ x: GAP.x, y: 985, zoom: 3.3, roll: 0.03, handheld: 2 }), whoosh: true },
    { at: T(7), f: s => ({ x: 560, y: 1000, zoom: 1.22 + s * 0.02, handheld: 10 }), whoosh: true },
    { at: T(8), f: s => ({ x: 500, y: 960, zoom: 1.65 + s * 0.03, handheld: 3 }) },
    { at: T(9), f: s => ({ x: 610, y: 1010, zoom: 3.0 + s * 0.1, handheld: 2 }), whoosh: true },
    { at: LIGHT, f: s => ({ x: 560, y: 960, zoom: 1.02 + s * 0.02, handheld: 6 }) },
    { at: T(11), f: s => ({ x: 680, y: 1060, zoom: 1.25 + s * 0.01, handheld: 3 }) },
    { at: T(12), f: () => ({ x: 930, y: 1230, zoom: 2.5, roll: -0.05, handheld: 6 }), whoosh: true },
    { at: T(13), f: s => ({ x: 640, y: 1080, zoom: 1.2 + s * 0.02, handheld: 4 }) },
    { at: T(14), f: s => ({ x: 540, y: 1000, zoom: 1.12 - s * 0.03, handheld: 2 }) },
  ];

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: END, width: W, height: H, preroll: 0.4 });
  }

  protected start(): void {
    this.cam.cut(this.shots[0].f(0));
    this.shot = 0;
  }

  private speaking(who: string, t: number): number {
    for (const l of L) if (l.who === who && t >= l.at && t < l.at + l.dur) return 0.3 + 0.7 * Math.abs(noise1(t * 11, who.length * 7));
    return 0;
  }

  private crossed(at: number, t: number): boolean { return this.lastT < at && t >= at; }

  private handAt(t: number): V {
    const x = keys(t, [[LIGHT, 640], [GRAB_RING - 0.05, 612], [GRAB_RING + 0.6, 640], [T(11) - 0.2, 660], [GRAB_REMOTE - 0.05, GAP.x], [GRAB_REMOTE + 1.3, 930], [DROP, 930], [DROP + 0.7, 1000]]);
    const y = keys(t, [[LIGHT, -300], [GRAB_RING - 0.05, 960], [GRAB_RING + 0.6, 560], [T(11) - 0.2, -250], [T(11) + 0.1, -250], [GRAB_REMOTE - 0.05, 840], [GRAB_REMOTE + 1.3, 1090], [DROP, 1090], [DROP + 0.7, -300]]);
    return P(x, y);
  }

  protected update(t: number, dt: number): void {
    if (this.settling) return;
    // Borla jumps on each of her shouts
    for (const i of [0, 3, 7]) if (this.crossed(T(i), t)) { this.borlaY.vel.y -= 900; this.borlaSq.vel.x += 9; this.cue('boing', { gain: 0.8, pan: 0.4 }); }
    if (this.crossed(T(10), t)) { this.borlaY.vel.y -= 600; this.borlaSq.vel.x += 6; }
    this.borlaY.step(P(0, 0), dt); this.borlaSq.step(P(0, 0), dt);
    this.pufLean.step(P(t > T(5) - 0.2 && t < T(6) ? 1 : 0, 0), dt);
    this.lampLean.step(P(t > T(2) && t < T(5) ? 0.6 : t > T(7) && t < T(8) ? -1 : 0, 0), dt);
    if (this.crossed(T(2) + 0.1, t)) this.cue('unroll', { gain: 0.6, pan: -0.5 });
    if (this.crossed(T(3) + 0.1, t)) this.cue('stab', { gain: 0.7 });

    // the remote
    if (this.crossed(EMERGE, t)) { this.remoteState = 'up'; this.gulp.vel.x += 8; this.remoteSq.vel.x -= 12; this.cue('pop', { gain: 1 }); this.cue('sting', { gain: 1 }); }
    for (const [k, at] of this.shots.entries()) if (k > 0 && this.shots[k].whoosh && this.crossed(at.at, t)) this.cue('whoosh', { gain: 0.5 });
    if (this.remoteState === 'up') {
      const u = clamp((t - EMERGE) / 0.35);
      this.remote.c = P(GAP.x, lerp(1135, 985, overshoot(u, 2.2)));
      this.remote.angle = Math.sin(t * 2.2) * 0.04;
    }
    if (this.crossed(GRAB_REMOTE, t)) { this.remoteState = 'held'; this.cue('grab', { gain: 0.7 }); }
    const hand = this.handAt(t);
    this.handVel = P((hand.x - this.prevHand.x) / dt, (hand.y - this.prevHand.y) / dt);
    this.prevHand = hand;
    if (this.remoteState === 'held') {
      this.swing.step(P(clamp(-this.handVel.x / 1600, -0.7, 0.7), 0), dt);
      const a = this.swing.pos.x;
      this.remote.angle = a;
      this.remote.c = P(hand.x - Math.sin(a) * 120, hand.y + 40 + Math.cos(a) * 120);
    }
    if (this.crossed(DROP, t)) { this.remoteState = 'fall'; this.cue('grab', { gain: 0.4 }); }
    if (this.remoteState === 'fall') {
      this.remote.c = P(930, 1250 + (t - DROP) * 90);
      if (t >= SLURP) { this.remoteState = 'slurp'; this.cue('slurp', { gain: 1 }); }
    }
    if (this.remoteState === 'slurp') {
      const s = t - SLURP;
      if (s < this.back.duration) { this.remote.c = this.back.at(s); this.remote.angle = -s * 9; }
      else { this.remoteState = 'sink'; this.gulp.vel.x += 14; this.cue('gulp', { gain: 1 }); }
    }
    if (this.remoteState === 'sink') {
      const s = t - SLURP - this.back.duration;
      this.remote.angle *= 0.9;
      this.remote.c = P(GAP.x, 980 + ramp(s, 0, 0.35) * 190);
    }
    this.gulp.step(P(0, 0), dt);
    this.remoteSq.step(P(0, 0), dt);

    // the will's goods: coins, popcorn, the ring
    if (this.crossed(COINS, t)) { this.bits.emit(P(GAP.x, 1040), 3, { angle: -Math.PI / 2 + 0.3, spread: 0.9, speed: [520, 760], life: [30, 30], size: [16, 20] }); this.gulp.vel.x += 6; this.cue('coins', { gain: 0.9 }); }
    if (this.crossed(POP, t)) { this.bits.emit(P(GAP.x, 1040), 9, { angle: -Math.PI / 2 - 0.2, spread: 1.3, speed: [380, 700], life: [30, 30], size: [12, 17] }); this.gulp.vel.x += 6; this.cue('popcorn', { gain: 0.8 }); }
    this.bits.update(dt);
    if (this.crossed(RING, t)) { this.ringOn = true; this.gulp.vel.x += 10; this.cue('ring', { gain: 1 }); }
    if (this.ringOn) {
      const u = clamp((t - RING) / 0.5);
      this.ring = t < GRAB_RING ? P(lerp(GAP.x, 610, u), lerp(1040, 1022, u) - Math.sin(u * Math.PI) * 140) : P(hand.x - 30, hand.y + 70);
    }
    if (this.crossed(T(9), t)) this.cue('reveal', { gain: 1 });
    if (this.crossed(LIGHT, t)) this.cue('click', { gain: 1 });
    if (this.crossed(GRAB_RING, t)) this.cue('grab', { gain: 0.6 });
    if (this.crossed(T(10) + 1.4, t)) this.cue('tag', { gain: 0.6 });
    this.lastT = t;
  }

  protected lateUpdate(t: number, dt: number): void {
    let k = 0;
    for (let i = 0; i < this.shots.length; i++) if (t >= this.shots[i].at) k = i;
    const s = this.shots[k], f = s.f(t - s.at);
    if (k !== this.shot) { this.shot = k; this.cam.cut(f); } else this.cam.frame(f, dt, t);
  }

  probe() {
    return { ...super.probe(), shot: this.shot, remote: this.remoteState, rc: [Math.round(this.remote.c.x), Math.round(this.remote.c.y)], hand: this.handAt(this.time), zoom: +this.cam.zoom.toFixed(2) };
  }

  protected draw(t: number): void {
    const { ctx, paper, cam } = this;
    const lens = cam.zoom ** -0.55;
    const night = 1 - ramp(t, LIGHT, LIGHT + 0.12);
    paper.light = night > 0.5 ? { x: 0.8, y: 0.5 } : { x: 0.15, y: 1 };
    paper.shadowColor = 'rgba(18,8,14,0.42)';
    fillGradient(ctx, [[0, '#2a0f18'], [1, '#14070c']]);
    const look = (x: number, y: number) => P(x, y);
    const all = (t > T(7) - 0.1 && t < T(8)) || (t > LIGHT && t < LIGHT + 1.2);
    const shock = all ? 1 : 0;

    cam.layer(paper, 0.92, () => drawWall(paper, t));
    cam.layer(paper, 1, view => {
      drawFloor(paper);
      // the night: one warm pool from the lamp, cool moonlight from the window
      darkness(paper, view, { rgb: '12,8,36', alpha: 0.58 * night, lights: [{ at: P(130, 760), radius: 760, strength: 0.9, core: 0.12 }, { at: P(880, 430), radius: 320, strength: 0.55 }] });
      // the lamp's glow on the wall
      if (night > 0) paper.layer(0.5 * night, () => paper.piece(oval(P(140, 760), 430, 380), 'rgba(255,190,120,0.35)', { seed: 5, tear: 0, shadow: 0, edge: false }), 'screen');

      const sofaTalk = this.speaking('sofa', t);
      const sofaLook = t > EMERGE && t < LIGHT ? look(-0.7, 0.5) : t > SLURP ? look(0.5, 0.6) : look(0, 0.2);
      drawSofa(paper, {
        breath: Math.sin(t * 1.4) * (t < T(8) ? 1 : 1.6), mouth: sofaTalk, look: sofaLook,
        lid: Math.max(t < T(8) ? 0.25 : 0, shut(t, [3.1, 9.4, 15.2, 22.4, 30.2])), gulp: this.gulp.pos.x * 0.06,
        wink: ramp(t, T(14) - 0.3, T(14)) * (1 - ramp(t, T(14) + 0.5, T(14) + 0.7)), lens, tag: 1, tagFall: ramp(t, T(10) + 1.4, T(10) + 2.1), t,
      });
      // the remote sinks between cushions: draw before them
      if (this.remoteState !== 'hidden' && this.remoteState !== 'held' && this.remoteState !== 'fall' && this.remoteState !== 'slurp') this.drawRemoteNow(t, lens);
      const borlaC = P(820, 975 + this.borlaY.pos.y);
      drawSeat(paper, { gulp: this.gulp.pos.x * 0.06, breath: 0, lens, press: clamp(-this.borlaY.pos.y / 60) });
      // coins and popcorn
      this.bits.draw((b, _u) => {
        const coin = this.bits.list.indexOf(b) < 3;
        const spin = b.landed ? 1 : Math.abs(Math.cos(b.age * 14 + b.seed * 6));
        if (coin) paper.sheet({ shadow: 4 }, () => { paper.piece(oval(P(b.x, b.y - b.size * 0.6), b.size * Math.max(0.15, spin), b.size * (b.landed ? 0.45 : 1), 18), COL.gold, { seed: 1500 + Math.round(b.seed * 100), tear: 0.4 }); paper.inside(() => paper.piece(oval(P(b.x, b.y - b.size * 0.6), b.size * 0.6 * Math.max(0.15, spin), b.size * 0.6 * (b.landed ? 0.45 : 1), 14), COL.gold2, { seed: 1600 + Math.round(b.seed * 100), tear: 0.3 })); });
        else paper.sheet({ shadow: 3 }, () => paper.blob([P(b.x - b.size, b.y - b.size * 0.8), P(b.x, b.y - b.size * 1.5), P(b.x + b.size, b.y - b.size * 0.9), P(b.x + b.size * 0.8, b.y), P(b.x - b.size * 0.7, b.y)], '#fff3d6', { seed: 1700 + Math.round(b.seed * 1000), tear: 1.5 }));
      });
      if (this.ringOn && t < GRAB_RING) drawRing(paper, this.ring, 1, ramp(t, RING + 0.4, RING + 0.8), t);

      drawBorla(paper, {
        c: borlaC, squash: this.borlaSq.pos.x * 0.04, tilt: -0.08 + Math.sin(t * 1.1) * 0.03 + this.borlaY.pos.y * 0.0008,
        mouth: this.speaking('borla', t), look: t > EMERGE && t < LIGHT ? look(-1, 0.4) : t > LIGHT && t < T(12) ? look(-0.3, -0.8) : look(-0.6, 0.1),
        lid: shut(t, [4.4, 12.1, 20.6, 29.3]), brow: this.speaking('borla', t) > 0 || shock ? 1 : 0, lens, t, tassel: this.borlaY.vel.y * 0.0006,
      });
      drawLamp(paper, {
        mouth: this.speaking('lampara', t), look: t < T(5) && t > T(2) ? look(0.6, 0.8) : t > EMERGE && t < LIGHT ? look(1, 0.6) : look(0.7, 0.2),
        lid: Math.max(t > T(2) && t < T(5) ? 0.3 : 0, shut(t, [5.3, 14.8, 24.1, 33.5])), lens, t,
        scroll: ramp(t, T(2) - 0.1, T(2) + 0.5) * (1 - ramp(t, T(6) - 0.6, T(6) - 0.2)), lean: this.lampLean.pos.x, glasses: 1,
      });
      drawPuf(paper, {
        lean: this.pufLean.pos.x, mouth: this.speaking('puf', t), look: t > T(5) - 0.2 && t < T(6) ? look(-0.3, 0.6) : t > EMERGE && t < LIGHT ? look(1, -0.8) : look(0.8, -0.5),
        lid: Math.max(t > T(5) - 0.2 && t < T(6) ? 0.45 : 0, shut(t, [6.2, 18.9, 27.7])), lens, squash: shock * Math.abs(Math.sin(t * 20)) * 0.4,
      });
      drawBin(paper, lens);

      if (night > 0) darkness(paper, view, { rgb: '12,8,36', alpha: 0.16 * night, lights: [{ at: P(130, 760), radius: 900, strength: 0.7 }] });
      // the owner's hand, the ring in it, the dangling remote
      const hand = this.handAt(t);
      if (this.remoteState === 'held' || this.remoteState === 'fall' || this.remoteState === 'slurp') this.drawRemoteNow(t, lens);
      if (hand.y > -200) {
        if (this.ringOn && t >= GRAB_RING) drawRing(paper, this.ring, 1, 0.8, t);
        const curl = Math.max(envelope(t, GRAB_RING - 0.08, GRAB_RING, LIGHT + 1.5, LIGHT + 1.7) * 0.9 + (t > GRAB_RING && t < T(11) ? 0.9 : 0), (t > GRAB_REMOTE - 0.08 && t < DROP) ? 0.8 : 0);
        drawHand(paper, { at: hand, curl: Math.min(1, curl), lens });
      }
    });

    // finishing: vignette, light switch flash, film grain
    vignette(ctx, [20, 6, 14], 0.55 * (0.6 + 0.4 * night), 0.42);
    wash(ctx, '#fff6e0', (1 - ramp(t, LIGHT, LIGHT + 0.3)) * (t >= LIGHT ? 0.7 : 0), 'screen');
    wash(ctx, '#ff2a55', (t > EMERGE && t < EMERGE + 0.66 ? 0.22 * (1 - ((t - EMERGE) % 0.22) / 0.22) : 0), 'screen');
    grain(ctx, Math.floor(t * 30), 0.06);

    // stickers
    sticker(ctx, paper, 'SE VA A LA BASURA', P(540, 1180), t, T(1) + 1.2, { angle: -0.08, size: 58, dur: 2.6 });
    sticker(ctx, paper, '¿¡NADA!?', P(760, 640), t, T(3) + 0.2, { angle: 0.1, size: 96, dur: 1.7 });
    sticker(ctx, paper, '¡¡PAPÁ!!', P(560, 700), t, EMERGE + 0.5, { angle: -0.12, size: 110, dur: 1.4, color: COL.nail, ink: '#fff6e8' });
    sticker(ctx, paper, '3 €', P(260, 640), t, COINS + 0.2, { angle: -0.1, size: 70, dur: 1.3, color: COL.gold, ink: COL.ink });
    sticker(ctx, paper, '40 PALOMITAS', P(760, 600), t, POP + 0.25, { angle: 0.08, size: 56, dur: 1.2 });
    sticker(ctx, paper, 'EL ANILLO PERDIDO', P(540, 640), t, T(9) + 0.3, { angle: -0.06, size: 64, dur: 3.0, color: COL.gold, ink: COL.ink });
    sticker(ctx, paper, '¡CLIC!', P(820, 560), t, LIGHT, { angle: 0.14, size: 90, dur: 0.9 });
    sticker(ctx, paper, '¡¡SLURP!!', P(560, 760), t, SLURP + 0.1, { angle: -0.1, size: 104, dur: 1.3, color: COL.panaLight, ink: COL.ink });

    drawTitle(ctx, paper, t);
    drawSubtitles(ctx, paper, L, t);
    drawProgress(ctx, t / END);
    // fade in and out
    wash(ctx, '#000', 1 - ramp(t, 0, 0.12), 'source-over');
    wash(ctx, '#000', ramp(t, END - 0.5, END), 'source-over');
  }

  private drawRemoteNow(t: number, lens: number): void {
    const s = this.remoteSq.pos.x * 0.03;
    const talk = this.speaking('mando', t);
    const scared = this.remoteState === 'held' || this.remoteState === 'fall';
    drawRemote(this.paper, {
      c: this.remote.c, angle: this.remote.angle, mouth: talk || (scared ? 0.5 : 0), scaleY: 1 + s,
      look: scared ? P(0, -1) : this.remoteState === 'up' && t < LIGHT ? P(0.6, -0.6) : P(0.2, -0.9), lid: shut(t, [19.3, 25.2]), lens, eyes: 1,
    });
  }

  soundtrack(sr: number): Stereo {
    const mix = new Mixer(this.videoLength + 0.5, sr)
      .bus('music', { gain: 0.42, reverb: 0.3 }).bus('sfx', { gain: 0.8, reverb: 0.12 }).bus('room', { gain: 0.25, reverb: 0.1 });
    const vt = (t: number) => this.videoTime(t);
    // room tone at night
    mix.add('room', 0, voice.noise({ duration: vt(LIGHT), seed: 3, filter: 'lowpass', freq: 220, level: x => 0.25 * Math.min(1, x / 0.5) }, sr));
    // telenovela score: A minor bolero, harp arpeggios over a pad and bass
    const beat = 60 / 84;
    const prog = [[57, 60, 64], [53, 57, 60], [50, 53, 57], [52, 56, 59]]; // Am F Dm E
    const section = (from: number, to: number, transpose: number, gain: number) => {
      for (let b = 0; vt(from) + b * beat < vt(to) - 0.05; b++) {
        const at = vt(from) + b * beat, ch = prog[Math.floor(b / 4) % 4].map(n => n + transpose);
        if (b % 4 === 0) {
          mix.add('music', at, instrument.pad(ch[0] - 12, beat * 4, sr, { cutoff: 900, attack: 0.3 }), { gain: gain * 0.35 });
          mix.add('music', at, instrument.pad(ch[1], beat * 4, sr, { cutoff: 1100, attack: 0.4 }), { gain: gain * 0.18, pan: -0.3 });
          mix.add('music', at, instrument.pad(ch[2], beat * 4, sr, { cutoff: 1100, attack: 0.4 }), { gain: gain * 0.18, pan: 0.3 });
        }
        // bolero bass: 1 … 3-and
        mix.add('music', at, instrument.bass(ch[0] - 24 + (b % 2 ? 7 : 0), sr, { seed: b }), { gain: gain * 0.6 });
        for (let k = 0; k < 3; k++) mix.add('music', at + k * beat / 3, instrument.harp(ch[k] + 12, sr, { seed: b * 3 + k, brightness: 0.5 }), { gain: gain * 0.28, pan: (k - 1) * 0.4 });
      }
    };
    section(0, EMERGE, 0, 1);
    section(T(7) + 0.4, T(9) - 0.05, 0, 0.8);
    section(LIGHT + 0.3, DROP, 3, 0.9);
    // stings: "chan, chan, chaaan"
    const sting = (at: number, root: number, g: number) => {
      [0, 0.22, 0.44].forEach((d, i) => {
        const long = i === 2, n = root + (i === 2 ? -1 : 0);
        mix.add('music', at + d, voice.thump({ duration: long ? 1.6 : 0.4, seed: 40 + i, from: 120, to: 45, sweep: 0.08, decay: long ? 0.9 : 0.2, click: 0.6 }, sr), { gain: g * 0.9 });
        for (const iv of [0, 3, 7, 12]) mix.add('music', at + d, voice.tone({ freq: 440 * 2 ** ((n + iv - 69) / 12), length: long ? 1.4 : 0.18, release: long ? 0.8 : 0.1, wave: 'saw', voices: 3, detune: 18, cutoff: 1800, vibrato: long ? { rate: 6, depth: 20 } : undefined }, sr), { gain: g * 0.16 });
      });
    };
    sting(vt(EMERGE), 57, 1);
    sting(vt(T(3)), 62, 0.45);
    // ring reveal: harp glissando and glints
    for (let k = 0; k < 14; k++) mix.add('music', vt(T(9)) + k * 0.045, instrument.harp(60 + [0, 2, 4, 7, 9][k % 5] + 12 * Math.floor(k / 5), sr, { seed: 90 + k, brightness: 0.7 }), { gain: 0.35, pan: -0.5 + k / 14 });
    mix.add('music', vt(T(9)), instrument.pad(69, 3.0, sr, { cutoff: 2400, attack: 0.5 }), { gain: 0.25 });
    // ending cadence
    [[57, 64, 69, 72], [57, 60, 64, 69]].forEach((ch, i) => ch.forEach((n, k) => mix.add('music', vt(T(14)) + i * 0.9 + k * 0.04, instrument.harp(n, sr, { seed: 200 + i * 9 + k, brightness: 0.55, decay: 2.5 }), { gain: 0.35 })));
    mix.add('music', vt(T(14)) + 0.9, instrument.chime(81, sr), { gain: 0.25 });

    for (const c of this.sound.cues) {
      const at = vt(c.at), g = c.gain ?? 1, pan = c.pan ?? 0;
      switch (c.name) {
        case 'boing': mix.add('sfx', at, voice.tone({ freq: x => 260 + 140 * Math.sin(38 * x) * Math.exp(-x / 0.2), length: 0.22, release: 0.08, wave: 'triangle', cutoff: 2500 }, sr), { gain: g * 0.45, pan }); break;
        case 'whoosh': mix.add('sfx', at - 0.05, voice.noise({ duration: 0.35, seed: Math.round(c.at * 10), filter: 'bandpass', freq: x => 300 + 2600 * x / 0.35, q: 1.2, attack: 0.15, decay: 0.12 }, sr), { gain: g * 0.6 }); break;
        case 'pop': mix.add('sfx', at, voice.thump({ duration: 0.4, seed: 5, from: 220, to: 70, sweep: 0.05, decay: 0.15, click: 0.8 }, sr), { gain: g * 0.8 }); mix.add('sfx', at, voice.noise({ duration: 0.3, seed: 6, filter: 'lowpass', freq: 900, attack: 0.01, decay: 0.12 }, sr), { gain: g * 0.6 }); break;
        case 'coins': for (let k = 0; k < 3; k++) for (const d of [0.38, 0.5]) mix.add('sfx', at + d + k * 0.07, voice.bell({ freq: 2100 + k * 340, duration: 0.5, ratio: 2.76, index: 1.5, decay: 0.18 }, sr), { gain: g * 0.22, pan: (k - 1) * 0.3 }); break;
        case 'popcorn': for (let k = 0; k < 9; k++) mix.add('sfx', at + k * 0.045 + (k % 3) * 0.02, voice.thump({ duration: 0.08, seed: 60 + k, from: 900, to: 300, sweep: 0.01, decay: 0.03, click: 1 }, sr), { gain: g * 0.35, pan: (k % 5 - 2) * 0.2 }); break;
        case 'ring': for (let k = 0; k < 3; k++) mix.add('sfx', at + 0.4 + k * 0.08, voice.bell({ freq: 2600 + k * 700, duration: 0.8, ratio: 7.1, index: 1, decay: 0.4 }, sr), { gain: g * 0.25 }); break;
        case 'reveal': break;
        case 'click': mix.add('sfx', at, voice.noise({ duration: 0.06, seed: 9, filter: 'highpass', freq: 2500, attack: 0.001, decay: 0.012 }, sr), { gain: g * 1.2 }); mix.add('sfx', at + 0.05, voice.thump({ duration: 0.12, seed: 10, from: 500, to: 200, sweep: 0.02, decay: 0.03, click: 1 }, sr), { gain: g * 0.5 }); break;
        case 'grab': mix.add('sfx', at, voice.noise({ duration: 0.15, seed: 11, filter: 'bandpass', freq: 1500, q: 0.8, attack: 0.005, decay: 0.05, crackle: 0.6 }, sr), { gain: g * 0.6 }); break;
        case 'tag': mix.add('sfx', at, voice.noise({ duration: 0.6, seed: 12, filter: 'bandpass', freq: 1800, q: 1, attack: 0.05, decay: 0.3, crackle: 0.9 }, sr), { gain: g * 0.4, pan: 0.6 }); break;
        case 'unroll': mix.add('sfx', at, voice.noise({ duration: 0.5, seed: 13, filter: 'bandpass', freq: x => 900 + 2500 * x, q: 1, attack: 0.05, decay: 0.3, crackle: 0.95 }, sr), { gain: g * 0.5, pan }); break;
        case 'stab': break;
        case 'slurp': mix.add('sfx', at, voice.noise({ duration: 0.7, seed: 14, filter: 'bandpass', freq: x => 2600 * Math.exp(-x * 3) + 200, q: 4, attack: 0.03, decay: 0.5 }, sr), { gain: g * 1.2 }); mix.add('sfx', at, voice.tone({ freq: x => 700 * Math.exp(-x * 2.5) + 90, length: 0.5, release: 0.1, wave: 'triangle', cutoff: 1800 }, sr), { gain: g * 0.3 }); break;
        case 'gulp': mix.add('sfx', at, voice.thump({ duration: 0.5, seed: 15, from: 160, to: 50, sweep: 0.12, decay: 0.25, tone: 0.4 }, sr), { gain: g * 1 }); break;
      }
    }
    return mix.render({ reverb: { room: 0.6, damp: 0.5 }, ceiling: -1, fadeIn: 0.1, fadeOut: 0.6 });
  }
}

