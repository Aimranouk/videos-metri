import {
  Camera, type Framing, Stage, type Stereo, type V, circlePoly, envelope, fillGradient, grain, hash,
  layoutLetters, overshoot, ramp, smoothstep, textWidth, vignette, wash,
} from '../../src';
import { Fox, type FoxLook } from './Fox';
import { minutosSoundtrack } from './sound';

const W = 1080, H = 1920;
const FLOOR = 1560;
const MOM_X = 3000;
const SCREEN = { x: 84, y: 984, w: 472, h: 282 };
const MSCREEN = { x: MOM_X + 220, y: 1176, w: 236, h: 140 };

export const T = {
  n1: 2.4, door1: 5.6, mom1: 5.9, close1: 7.75, leo1: 7.8, n2: 9.0, spinEnd: 11.2,
  montage: 11.2, kidMash: 12.4, creak: 13.6, hide: 13.85, mom2: 14.5, close2: 16.35, leo2: 16.7,
  n3: 17.9, press: 19.7, dodge: 19.92, counter: 20.1, ko: 20.3, banner: 20.9, leo3: 21.4,
  momRoom: 22.6, momTurn: 23.0, mom3: 23.2, n4: 25.2, end: 29.0,
} as const;

const HERO_HITS = [1.0, 1.9, 2.8, 3.7, 4.6, 6.5, 8.2, 11.3, 11.7, 12.1, 12.5, 12.9, 13.3, 18.5];
const BOSS_HITS = [3.2, 7.2, 12.3, 13.1];

const KID: FoxLook = { fur: '#ee7a2c', dark: '#b8531a', cream: '#fff1de', rim: '#ffd9a8', eye: '#6b3d1c', tip: '#2b1a14', top: '#3f7be0', topDark: '#2d5fb4', headset: '#45d483' };
const MOM: FoxLook = { fur: '#e0732f', dark: '#b04f1c', cream: '#fff1de', rim: '#ffd9a8', eye: '#4d6b2c', tip: '#2b1a14', top: '#c86fb0', topDark: '#a2538d', headset: '#ff4f8b', glasses: true, bun: true };

type Shot = 'intro' | 'tv' | 'wide' | 'kid' | 'clock' | 'shock' | 'mom';
type Tone = 'nar' | 'mom' | 'kid' | 'hot';
interface Caption { lines: string[]; from: number; to: number; tone: Tone; y?: number; size?: number }

const CAPTIONS: Caption[] = [
  { lines: ['Diez de la noche. Leo está a', 'punto de ganar la partida.'], from: 2.4, to: 5.5, tone: 'nar' },
  { lines: ['«¡Leo! ¡Cinco minutos', 'y a la cama!»'], from: 5.9, to: 7.7, tone: 'mom' },
  { lines: ['«¡Vaaale, mamá!»'], from: 7.8, to: 8.9, tone: 'kid' },
  { lines: ['Los cinco minutos de mamá...'], from: 9.0, to: 11.1, tone: 'nar' },
  { lines: ['«Mmm... buenas noches.»'], from: 14.5, to: 16.3, tone: 'mom' },
  { lines: ['«Uff... A por él.»'], from: 16.7, to: 17.8, tone: 'kid' },
  { lines: ['Al jefe le queda un golpe...'], from: 17.9, to: 19.6, tone: 'nar' },
  { lines: ['«¿¡MAMÁ_PRO!?»'], from: 21.4, to: 22.55, tone: 'hot', size: 84 },
  { lines: ['«GG, hijo.', 'A dormir.»'], from: 23.2, to: 24.95, tone: 'mom', size: 74 },
  { lines: ['Nunca subestimes', 'a una madre.'], from: 25.2, to: 29.0, tone: 'nar', size: 76 },
  { lines: ['¿Tu madre también juega?'], from: 26.6, to: 29.0, tone: 'kid', y: 1650, size: 44 },
];

const HERO = ['..YYYY..', '.YSSSSY.', '.SKSSKS.', '.SSSSSS.', 'BBBBBBBW', '.BBBBB.W', '.B...B..', '.K...K..'];
const BOSS = ['R..........R', 'RR........RR', '.RRRRRRRRRR.', '.RRRRRRRRRR.', 'RRYYRRRRYYRR', 'RRYKRRRRKYRR', 'RRRRRRRRRRRR', 'RRKWKWKWKWRR', 'RRRKKKKKKRRR', '.RRRRRRRRRR.', '.RR.RRRR.RR.', '.RR......RR.'];
const PAL: Record<string, string> = { Y: '#ffd23f', S: '#ffc9a0', K: '#14121c', B: '#3f8cff', W: '#ffffff', R: '#e8304a' };

/** What the game on the TV shows at time t. */
function game(t: number) {
  const heroHits = HERO_HITS.filter(h => h <= t).length;
  const bossHP = t < 18.5 ? Math.max(0.12, 1 - heroHits * 0.068) : 0.04;
  const counter = t >= T.counter;
  const heroHP = counter ? Math.max(0, 0.55 * (1 - ramp(t, T.counter, T.ko))) : 1 - BOSS_HITS.filter(h => h <= t).length * 0.11;
  const paused = t >= T.hide && t < T.leo2;
  const lastHero = Math.max(-9, ...HERO_HITS.filter(h => h <= t));
  const lastBoss = Math.max(-9, ...BOSS_HITS.filter(h => h <= t));
  return { bossHP, heroHP, paused, lunge: envelope(t, lastHero - 0.12, lastHero - 0.02, lastHero + 0.05, lastHero + 0.2), bossFlash: t - lastHero < 0.12, heroFlash: t - lastBoss < 0.15 || (t > T.counter && t < T.counter + 0.15), bossLunge: envelope(t, lastBoss - 0.12, lastBoss - 0.02, lastBoss + 0.05, lastBoss + 0.2) };
}

export class MinutosScene extends Stage {
  private readonly cam = new Camera(W / 2, { width: W, height: H, stiffness: 7, damping: 5.5, handheld: 3, ease: 3 });
  private readonly kid = new Fox({ x: 655, y: 1500 }, 1.45, KID, [1.6, 4.4, 10.1, 18.6], 100);
  private readonly mom = new Fox({ x: MOM_X + 640, y: 1450 }, 1.5, MOM, [24.1, 27.4], 500);
  private shot: Shot = 'intro';
  private shotAt = 0;
  private prev = -1;
  private readonly history: string[] = [];

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: T.end, width: W, height: H, preroll: 0.6 });
    this.paper.light = { x: 0.35, y: 0.8 };
  }

  private cross(at: number, t: number): boolean { return this.prev < at && t >= at; }

  private framing(s: Shot, t: number): Framing {
    const since = t - this.shotAt;
    switch (s) {
      case 'intro': return { x: 560, y: 1080, zoom: 1.0 + since * 0.02, handheld: 2 };
      case 'tv': return { x: 340, y: 1130, zoom: 1.85 + since * 0.03, handheld: 3 };
      case 'wide': return { x: 600, y: 1150, zoom: 1.12, handheld: 2.5 };
      case 'kid': return { x: 640, y: 1300, zoom: 2.2 + since * 0.04, handheld: 3 };
      case 'clock': return { x: 820, y: 470, zoom: 2.3, handheld: 2 };
      case 'shock': return { x: 640, y: 1290, zoom: 2.7, handheld: 14 * (1 - ramp(since, 0, 1)) + 3, roll: 0.03 };
      case 'mom': { const u = ramp(since, 0.3, 6); return { x: MOM_X + 500 + 130 * u, y: 1300 - 30 * u, zoom: 1.9 + 0.75 * u, handheld: 2 }; }
    }
  }

  private setShot(s: Shot, t: number, cut = true): void {
    if (this.shot === s) return;
    this.shot = s; this.shotAt = t;
    this.history.push(`${s}@${t.toFixed(2)}`);
    if (cut) this.cam.cut(this.framing(s, t));
  }

  protected start(): void { this.cam.cut(this.framing('intro', 0)); }

  private shotAtTime(t: number): Shot {
    if (t >= T.momRoom) return 'mom';
    if (t >= T.leo3 - 0.05) return 'shock';
    if (t >= T.n3) return 'tv';
    if (t >= T.leo2 - 0.1) return 'kid';
    if (t >= T.creak) return 'wide';
    if (t >= T.kidMash) return 'kid';
    if (t >= T.montage) return 'tv';
    if (t >= T.n2) return 'clock';
    if (t >= T.leo1) return 'kid';
    if (t >= T.door1) return 'wide';
    if (t >= T.n1) return 'tv';
    return 'intro';
  }

  protected update(t: number, dt: number): void {
    const settle = this.settling;
    if (!settle) {
      const s = this.shotAtTime(t);
      // the kid shot after the montage is the same angle as before: a cut is still right (time jump)
      this.setShot(s, t);
      for (let i = 0; i < 13; i++) if (this.cross(0.35 + i * 0.06, t) && 'LOS 5 MINUTOS'[i] !== ' ') this.cue('letter', { gain: 0.5, pan: (i - 6) / 8 });
      for (const h of HERO_HITS) if (this.cross(h, t)) this.cue('zap', { gain: 0.55, pan: -0.3 });
      for (const h of BOSS_HITS) if (this.cross(h, t)) this.cue('boom', { gain: 0.55, pan: -0.3 });
      const marks: [number, string, number][] = [
        [T.door1, 'creak', 0.8], [T.close1, 'shut', 0.7], [T.creak, 'creak', 0.9], [T.close2, 'shut', 0.6], [T.hide, 'whoosh', 0.7],
        [T.hide + 0.05, 'pause', 0.6], [T.leo2 + 0.1, 'pause', 0.5], [T.press, 'zap', 0.7], [T.dodge, 'warp', 0.7], [T.counter, 'boom', 0.9],
        [T.ko + 0.1, 'defeat', 0.8], [T.banner, 'sting', 0.8], [T.leo3, 'hit', 0.9], [T.momRoom + 0.15, 'victory', 0.6], [T.n4 - 0.1, 'outro', 0.8],
      ];
      for (const [at, name, gain] of marks) if (this.cross(at, t)) this.cue(name, { gain, pan: name === 'creak' || name === 'shut' ? 0.6 : 0 });
    }

    // —— Leo ——
    const k = this.kid.intent;
    Object.assign(k, { face: -1, hold: 1, mash: 0, mouth: 0, talk: false, lid: 0, cam: 0, tilt: 0, shock: 0, sweat: 0, look: 0.6 });
    k.mash = t < T.door1 || (t >= T.montage && t < T.creak) ? 0.6 : 0.15;
    if (t >= T.mom1 && t < T.leo1 + 1) { k.tilt = -0.1; k.face = 1; k.look = 1; } // turns toward the door
    if (t >= T.leo1 && t < T.leo1 + 1) { k.talk = true; k.cam = 0.35; }
    if (t >= T.kidMash && t < T.creak) { k.mash = 1; k.sweat = 1; k.shock = 0.3; }
    if (t >= T.creak && t < T.hide) { k.shock = 1; k.face = 1; }
    if (t >= T.hide && t < T.leo2) { k.hold = 0.1; k.lid = 1; k.tilt = -0.35; k.mash = 0; k.face = -1; }
    if (t >= T.leo2 && t < T.leo2 + 1) { k.talk = true; k.lid = 0.35; }
    if (t >= T.n3 && t < T.press) { k.sweat = 0.8; k.mash = 0; k.lid = 0.2; }
    if (t >= T.press && t < T.press + 0.25) k.mash = 1;
    if (t >= T.ko && t < T.momRoom) { k.shock = 1; k.mouth = 0.7; k.hold = 0.6; }
    if (t >= T.leo3 && t < T.leo3 + 0.85) { k.talk = true; k.cam = 0.7; k.face = -1; }
    this.kid.lens = this.cam.zoom ** -0.55;
    this.kid.update(dt);

    // —— Mamá ——
    const m = this.mom.intent;
    Object.assign(m, { face: -1, hold: 1, mash: 0.2, mouth: 0, talk: false, lid: 0.2, cam: 0, tilt: 0, shock: 0, sweat: 0, look: 0.6 });
    if (t >= T.momTurn) { m.cam = 1; m.lid = 0.5; m.tilt = 0.08; m.mash = 0; m.hold = 0.75; }
    if (t >= T.mom3 && t < T.mom3 + 1.55) m.talk = true;
    if (t > T.n4 + 1.4 && t < T.n4 + 1.8) m.lid = 1; // a slow, smug blink
    this.mom.lens = this.cam.zoom ** -0.55;
    this.mom.update(dt);
    if (!settle) this.prev = t;
  }

  protected lateUpdate(t: number, dt: number): void { this.cam.frame(this.framing(this.shot, t), dt, t); }

  probe(): Record<string, unknown> { return { ...super.probe(), shot: this.shot, zoom: +this.cam.zoom.toFixed(2), shots: this.history }; }

  soundtrack(sampleRate: number): Stereo | null {
    return minutosSoundtrack(this.sound.cues, this.videoLength, sampleRate, v => this.videoTime(v));
  }

  protected draw(t: number, frame: number): void {
    const { ctx, paper, cam } = this;
    fillGradient(ctx, [[0, '#1d1c3e'], [1, '#2b2550']]);
    paper.edgeColor = 'rgba(255,240,230,0.35)';
    cam.layer(paper, 1, () => { this.drawRoom(t); this.drawMomRoom(t); });
    vignette(ctx, [10, 6, 30], 0.45);
    this.drawTitle(t);
    for (const c of CAPTIONS) this.drawCaption(c, t);
    grain(ctx, frame, 0.07);
    wash(ctx, '#ff2040', 0.25 * envelope(t, T.counter, T.counter + 0.03, T.counter + 0.08, T.counter + 0.3), 'screen');
    wash(ctx, '#0c0818', 1 - smoothstep(0, 0.5, t) + smoothstep(T.end - 0.7, T.end, t));
  }

  // ———————————————————————————— kid's room ————————————————————————————

  private drawRoom(t: number): void {
    const { paper } = this;
    const spin = smoothstep(T.n2, T.spinEnd, t);
    // wall and floor
    paper.sheet({ shadow: 0, edge: false }, () => {
      paper.piece([{ x: -300, y: -200 }, { x: 1400, y: -200 }, { x: 1400, y: FLOOR }, { x: -300, y: FLOOR }], '#34336a', { seed: 1, tear: 0 });
      paper.inside(() => {
        for (let i = 0; i < 9; i++) paper.piece([{ x: -260 + i * 180, y: -200 }, { x: -200 + i * 180, y: -200 }, { x: -200 + i * 180, y: FLOOR }, { x: -260 + i * 180, y: FLOOR }], '#3a3972', { seed: 2 + i, tear: 0.4, shadow: 0, edge: false });
      });
    });
    paper.sheet({ shadow: 10, rim: { color: '#c7a6ff', width: 3 } }, () => {
      paper.piece([{ x: -300, y: FLOOR }, { x: 1400, y: FLOOR }, { x: 1400, y: 2400 }, { x: -300, y: 2400 }], '#5a3f5e', { seed: 20, tear: 1 });
      paper.inside(() => { for (let i = 0; i < 12; i++) paper.line([{ x: -300, y: FLOOR + 40 + i * 70 }, { x: 1400, y: FLOOR + 40 + i * 70 }], 'rgba(30,15,35,0.35)', 3); });
    });
    // window with the moon crossing the sky as the "five minutes" pass
    paper.sheet({ shadow: 10, rim: { color: '#e6dcff', width: 3 } }, () => {
      paper.piece([{ x: 80, y: 290 }, { x: 370, y: 290 }, { x: 370, y: 640 }, { x: 80, y: 640 }], '#f0e6d8', { seed: 30, tear: 1 });
      paper.inside(() => {
        paper.piece([{ x: 98, y: 308 }, { x: 352, y: 308 }, { x: 352, y: 622 }, { x: 98, y: 622 }], '#141a46', { seed: 31, tear: 0.5, shadow: 0 });
        for (let i = 0; i < 14; i++) paper.piece(circlePoly({ x: 110 + hash(i) * 230, y: 320 + hash(i + 40) * 290 }, 2 + hash(i + 9) * 2.5, 6), '#fff3c4', { seed: 32 + i, tear: 0, shadow: 0, edge: false });
        const mx = 150 + spin * 170, my = 400 - Math.sin(spin * Math.PI) * 50 + spin * 60;
        paper.piece(circlePoly({ x: mx, y: my }, 42, 30), '#fff1c2', { seed: 50, tear: 1, shadow: 6 });
        paper.piece(circlePoly({ x: mx + 16, y: my - 10 }, 36, 30), '#141a46', { seed: 51, tear: 1, shadow: 0 });
        paper.piece([{ x: 222, y: 308 }, { x: 230, y: 308 }, { x: 230, y: 622 }, { x: 222, y: 622 }], '#f0e6d8', { seed: 52, tear: 0.3, shadow: 3 });
        paper.piece([{ x: 98, y: 462 }, { x: 352, y: 462 }, { x: 352, y: 470 }, { x: 98, y: 470 }], '#f0e6d8', { seed: 53, tear: 0.3, shadow: 3 });
      });
    });
    // gaming poster
    paper.sheet({ shadow: 8, rim: { color: '#ffffff', width: 2.5 } }, () => {
      paper.piece([{ x: 450, y: 320 }, { x: 650, y: 330 }, { x: 644, y: 610 }, { x: 446, y: 600 }], '#ff5a6e', { seed: 60, tear: 1.2 });
      paper.inside(() => {
        paper.piece([{ x: 500, y: 380 }, { x: 600, y: 380 }, { x: 600, y: 470 }, { x: 500, y: 470 }], '#ffd23f', { seed: 61, tear: 0.8, shadow: 0 });
        this.pixels(BOSS, 514, 390, 6);
        paper.text('LVL 99', { x: 548, y: 540 }, { font: '800 34px Montserrat, sans-serif', color: '#fff6e6', align: 'center', sheet: { shadow: 0, edge: false } });
      });
    });
    this.drawClock(t, spin);
    // shelf with a trophy and plant
    paper.sheet({ shadow: 8, rim: { color: '#ffd9a8', width: 2 } }, () => {
      paper.piece([{ x: 430, y: 720 }, { x: 700, y: 720 }, { x: 700, y: 738 }, { x: 430, y: 738 }], '#9a6a4a', { seed: 70, tear: 0.6 });
      paper.piece([{ x: 470, y: 720 }, { x: 500, y: 720 }, { x: 494, y: 680 }, { x: 476, y: 680 }], '#ffd23f', { seed: 71, tear: 0.4 });
      paper.piece(circlePoly({ x: 485, y: 668 }, 18, 14), '#ffd23f', { seed: 72, tear: 0.5 });
      for (let i = 0; i < 4; i++) paper.piece([{ x: 560 + i * 22, y: 720 }, { x: 576 + i * 22, y: 720 }, { x: 574 + i * 22, y: 660 + (i % 2) * 14 }, { x: 562 + i * 22, y: 660 + (i % 2) * 14 }], ['#4fd17a', '#3f8cff', '#ff8a3d', '#c86fb0'][i], { seed: 73 + i, tear: 0.5 });
    });
    this.drawDoor(t);
    // TV and stand
    paper.sheet({ shadow: 14, rim: { color: '#bfc6ff', width: 3 }, shade: { color: 'rgba(0,0,20,0.4)', width: 10 } }, () => {
      paper.piece([{ x: 70, y: 1300 }, { x: 570, y: 1300 }, { x: 576, y: FLOOR }, { x: 64, y: FLOOR }], '#6a4a6e', { seed: 80, tear: 1 });
      paper.piece([{ x: 60, y: 962 }, { x: 580, y: 962 }, { x: 580, y: 1290 }, { x: 60, y: 1290 }], '#1b1b26', { seed: 81, tear: 0.8 });
      paper.piece([{ x: 290, y: 1288 }, { x: 350, y: 1288 }, { x: 360, y: 1302 }, { x: 280, y: 1302 }], '#1b1b26', { seed: 82, tear: 0.4 });
      paper.inside(() => {
        paper.line([{ x: 70, y: 1430 }, { x: 570, y: 1430 }], 'rgba(30,10,30,0.5)', 3);
        paper.piece([{ x: 120, y: 1340 }, { x: 260, y: 1340 }, { x: 260, y: 1400 }, { x: 120, y: 1400 }], '#efefff', { seed: 83, tear: 0.4, shadow: 3 }); // console
        paper.piece(circlePoly({ x: 240, y: 1370 }, 5, 8), '#45d483', { seed: 84, tear: 0, shadow: 0 });
      });
    });
    this.drawGame(t);
    // TV glow spilling into the room
    const pulse = 0.75 + 0.15 * Math.sin(t * 9) + (game(t).bossFlash ? 0.25 : 0);
    const red = t > T.ko && t < T.momRoom;
    paper.layer(0.4 * pulse, () => {
      const g = paper.context.createRadialGradient(320, 1125, 60, 320, 1125, 760);
      g.addColorStop(0, red ? 'rgba(255,60,80,0.8)' : 'rgba(90,170,255,0.8)'); g.addColorStop(1, 'rgba(60,100,255,0)');
      paper.context.fillStyle = g; paper.context.fillRect(-300, 400, 1500, 1400);
    }, 'screen');
    // rug, beanbag and Leo
    paper.piece(Array.from({ length: 40 }, (_, i) => ({ x: 560 + Math.cos(i / 40 * Math.PI * 2) * 430, y: 1660 + Math.sin(i / 40 * Math.PI * 2) * 70 })), '#7a4ea0', { seed: 90, tear: 2, shadow: 6 });
    paper.sheet({ shadow: 12, rim: { color: '#ffd0e0', width: 3 } }, () => {
      paper.blob([{ x: 470, y: 1560 }, { x: 500, y: 1440 }, { x: 620, y: 1410 }, { x: 790, y: 1440 }, { x: 830, y: 1560 }, { x: 650, y: 1590 }], '#e0445e', { seed: 91, tear: 1.6 });
    });
    this.kid.draw(paper, t);
    if (t >= T.hide && t < T.leo2) this.zzz(this.kid.headWorld, t - T.hide);
    // glow on Leo's face
    paper.layer(0.22 * pulse, () => {
      const p = this.kid.headWorld, g = paper.context.createRadialGradient(p.x - 30, p.y, 10, p.x - 30, p.y, 140);
      g.addColorStop(0, red ? 'rgba(255,80,90,1)' : 'rgba(120,190,255,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      paper.context.fillStyle = g; paper.context.fillRect(p.x - 200, p.y - 200, 400, 400);
    }, 'screen');
  }

  private drawClock(t: number, spin: number): void {
    const { paper } = this, c = { x: 860, y: 430 };
    const minutes = spin * 90 + (t > T.spinEnd ? (t - T.spinEnd) * 0.2 : 0) + t * 0.02;
    paper.sheet({ shadow: 10, rim: { color: '#ffffff', width: 3 } }, () => {
      paper.piece(circlePoly(c, 92, 40), '#ffb13d', { seed: 100, tear: 1 });
      paper.piece(circlePoly(c, 76, 40), '#fff6e6', { seed: 101, tear: 0.8 });
      paper.inside(() => {
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          paper.line([{ x: c.x + Math.sin(a) * 62, y: c.y - Math.cos(a) * 62 }, { x: c.x + Math.sin(a) * (i % 3 ? 68 : 72), y: c.y - Math.cos(a) * (i % 3 ? 68 : 72) }], '#3a2a3a', i % 3 ? 3 : 5);
        }
        const ha = ((10 + minutes / 60) / 12) * Math.PI * 2, ma = (minutes / 60) * Math.PI * 2;
        paper.line([c, { x: c.x + Math.sin(ha) * 38, y: c.y - Math.cos(ha) * 38 }], '#2a1e2e', 8);
        paper.line([c, { x: c.x + Math.sin(ma) * 58, y: c.y - Math.cos(ma) * 58 }], '#e8304a', 5);
        paper.piece(circlePoly(c, 7, 10), '#2a1e2e', { seed: 102, tear: 0, shadow: 2 });
      });
    });
    // motion lines while time flies
    const fly = envelope(t, T.n2, T.n2 + 0.3, T.spinEnd - 0.3, T.spinEnd);
    if (fly > 0.01) paper.layer(fly, () => {
      for (let i = 0; i < 6; i++) {
        const a = t * 5 + i, r = 112 + (i % 2) * 18;
        paper.line([{ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r }, { x: c.x + Math.cos(a + 0.5) * r, y: c.y + Math.sin(a + 0.5) * r }], '#ffd23f', 5);
      }
    });
  }

  private doorOpen(t: number): number {
    return Math.max(envelope(t, T.door1, T.door1 + 0.35, T.close1 - 0.3, T.close1), envelope(t, T.creak + 0.25, T.creak + 1.0, T.close2 - 0.3, T.close2));
  }

  private drawDoor(t: number): void {
    const { paper } = this, o = this.doorOpen(t);
    const x0 = 840, x1 = 1060, top = 860;
    paper.sheet({ shadow: 8, rim: { color: '#ffd9a8', width: 3 } }, () => {
      paper.piece([{ x: x0 - 18, y: top - 18 }, { x: x1 + 18, y: top - 18 }, { x: x1 + 18, y: FLOOR }, { x: x0 - 18, y: FLOOR }], '#e9d8c2', { seed: 110, tear: 0.8 });
      paper.inside(() => {
        // the lit hallway and Mum's shadow
        paper.piece([{ x: x0, y: top }, { x: x1, y: top }, { x: x1, y: FLOOR }, { x: x0, y: FLOOR }], '#ffd98a', { seed: 111, tear: 0.4, shadow: 0 });
        const sx = x0 + 110;
        paper.layer(0.9, () => {
          paper.blob([{ x: sx - 48, y: FLOOR }, { x: sx - 56, y: 1200 }, { x: sx - 30, y: 1110 }, { x: sx + 30, y: 1110 }, { x: sx + 56, y: 1200 }, { x: sx + 48, y: FLOOR }], '#3a2546', { seed: 112, tear: 1, shadow: 0 });
          paper.piece(circlePoly({ x: sx, y: 1060 }, 50, 20), '#3a2546', { seed: 113, tear: 0.6, shadow: 0 });
          paper.piece([{ x: sx - 44, y: 1040 }, { x: sx - 36, y: 960 }, { x: sx - 10, y: 1020 }], '#3a2546', { seed: 114, tear: 0.4, shadow: 0 });
          paper.piece([{ x: sx + 10, y: 1020 }, { x: sx + 36, y: 960 }, { x: sx + 44, y: 1040 }], '#3a2546', { seed: 115, tear: 0.4, shadow: 0 });
          paper.piece(circlePoly({ x: sx - 8, y: 1002 }, 18, 12), '#3a2546', { seed: 116, tear: 0.4, shadow: 0 });
        });
        paper.piece(circlePoly({ x: sx + 18, y: 1052 }, 6, 10), '#ffd98a', { seed: 117, tear: 0, shadow: 0 });
        // the door slab swinging open toward the hinge on the right
        const left = x0 + (x1 - x0) * 0.88 * o;
        paper.piece([{ x: left, y: top - 4 * o }, { x: x1, y: top }, { x: x1, y: FLOOR }, { x: left, y: FLOOR + 4 * o }], '#8a5f46', { seed: 118, tear: 0.6, shadow: 10 });
        if (o < 0.7) {
          paper.piece([{ x: left + 30, y: 940 }, { x: x1 - 30, y: 940 }, { x: x1 - 30, y: 1160 }, { x: left + 30, y: 1160 }], '#9b6c50', { seed: 119, tear: 0.4, shadow: 3 });
          paper.piece([{ x: left + 30, y: 1260 }, { x: x1 - 30, y: 1260 }, { x: x1 - 30, y: 1500 }, { x: left + 30, y: 1500 }], '#9b6c50', { seed: 120, tear: 0.4, shadow: 3 });
          paper.piece(circlePoly({ x: left + 26, y: 1220 }, 10, 12), '#ffd23f', { seed: 121, tear: 0.2, shadow: 4 });
        }
      });
    });
    if (o > 0.02) {
      paper.layer(0.45 * o, () => {
        paper.context.fillStyle = 'rgba(255,214,140,0.9)';
        paper.context.beginPath(); paper.context.moveTo(x0, FLOOR); paper.context.lineTo(x0 + 190 * o, FLOOR); paper.context.lineTo(x0 - 120, 2100); paper.context.lineTo(x0 - 560 * o, 2100); paper.context.closePath(); paper.context.fill();
      }, 'screen');
    }
  }

  private pixels(art: string[], x: number, y: number, px: number, flash = false, alpha = 1): void {
    const c = this.paper.context;
    c.save(); c.globalAlpha *= alpha;
    art.forEach((row, j) => [...row].forEach((ch, i) => {
      if (ch === '.') return;
      c.fillStyle = flash ? '#ffffff' : PAL[ch];
      c.fillRect(x + i * px, y + j * px, px + 0.5, px + 0.5);
    }));
    c.restore();
  }

  private drawGame(t: number): void {
    const c = this.paper.context, g = game(t), S = SCREEN;
    c.save();
    c.beginPath(); c.rect(S.x, S.y, S.w, S.h); c.clip();
    c.fillStyle = '#121636'; c.fillRect(S.x, S.y, S.w, S.h);
    for (let i = 0; i < 18; i++) { c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(S.x + hash(i) * S.w, S.y + hash(i + 7) * 120, 3, 3); }
    c.fillStyle = '#2d6b3a'; c.fillRect(S.x, S.y + S.h - 46, S.w, 46);
    c.fillStyle = '#3f8f4f'; for (let i = 0; i < 20; i++) c.fillRect(S.x + i * 24, S.y + S.h - 46, 12, 6);
    const ground = S.y + S.h - 46;
    // hero
    const lunge = t >= T.press && t < T.counter ? ramp(t, T.press, T.press + 0.15) * 120 : g.lunge * 50;
    const heroDead = t >= T.ko;
    const hx = S.x + 90 + lunge, hy = ground - 56;
    if (heroDead) { c.save(); c.translate(hx + 28, hy + 56); c.rotate(-Math.PI / 2); this.pixels(HERO, -28, -56, 7, false, 0.8); c.restore(); }
    else this.pixels(HERO, hx, hy, 7, g.heroFlash && Math.floor(t * 30) % 2 === 0);
    // boss: dodges by warping behind the hero, then strikes
    const behind = t >= T.dodge;
    const bx = behind ? S.x + 10 : S.x + S.w - 150 - g.bossLunge * 60, by = ground - 108 + Math.sin(t * 4) * 4;
    const warp = envelope(t, T.dodge - 0.12, T.dodge - 0.02, T.dodge + 0.02, T.dodge + 0.12);
    if (warp < 0.5) this.pixels(BOSS, bx, by, 9, g.bossFlash && Math.floor(t * 30) % 2 === 0);
    if (warp > 0.05) { c.fillStyle = `rgba(255,255,255,${warp})`; for (let i = 0; i < 8; i++) c.fillRect(S.x + S.w - 150 + hash(i + Math.floor(t * 30)) * 110, ground - 110 + i * 13, 50, 4); }
    if (t > T.counter && t < T.counter + 0.25) { c.fillStyle = '#ffd23f'; c.fillRect(hx - 10, hy + 10, 80, 10); c.fillRect(hx + 20, hy - 20, 10, 80); }
    // HUD
    c.font = '700 20px "Courier New", monospace'; c.textBaseline = 'top';
    const bar = (x: number, w: number, v: number, col: string, label: string, right: boolean) => {
      c.fillStyle = '#000000'; c.fillRect(x - 3, S.y + 37, w + 6, 18);
      c.fillStyle = '#3a3a4a'; c.fillRect(x, S.y + 40, w, 12);
      c.fillStyle = v < 0.2 ? '#ff3b3b' : col; c.fillRect(right ? x + w * (1 - v) : x, S.y + 40, w * v, 12);
      c.fillStyle = '#ffffff'; c.textAlign = right ? 'right' : 'left'; c.fillText(label, right ? x + w : x, S.y + 12);
    };
    bar(S.x + 16, 180, g.heroHP, '#45d483', 'LEO', false);
    bar(S.x + S.w - 196, 180, g.bossHP, '#ff9a3d', t >= T.banner ? 'MAMÁ_PRO' : '???', true);
    if (t >= T.n3 && t < T.press) { c.fillStyle = Math.floor(t * 4) % 2 ? '#ff3b3b' : '#ffffff'; c.textAlign = 'right'; c.fillText('1 HP!', S.x + S.w - 16, S.y + 62); }
    if (g.paused) {
      c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(S.x, S.y, S.w, S.h);
      c.font = '700 44px "Courier New", monospace'; c.textAlign = 'center'; c.fillStyle = '#ffffff'; c.fillText('PAUSA', S.x + S.w / 2, S.y + S.h / 2 - 22);
    }
    if (t >= T.ko + 0.1) {
      c.fillStyle = `rgba(120,0,20,${0.75 * ramp(t, T.ko + 0.1, T.ko + 0.4)})`; c.fillRect(S.x, S.y, S.w, S.h);
      c.font = '700 64px "Courier New", monospace'; c.textAlign = 'center'; c.fillStyle = '#ff3b4d';
      c.fillText('DERROTA', S.x + S.w / 2, S.y + 70);
      if (t >= T.banner) {
        const u = overshoot(Math.min(1, (t - T.banner) / 0.3), 2);
        c.save(); c.translate(S.x + S.w / 2, S.y + 178); c.scale(u, u);
        c.fillStyle = '#ffffff'; c.fillRect(-210, -26, 420, 56);
        c.font = '700 26px "Courier New", monospace'; c.fillStyle = '#c4122e'; c.fillText('MAMÁ_PRO', 0, -20);
        c.font = '700 20px "Courier New", monospace'; c.fillStyle = '#121636'; c.fillText('te ha derrotado', 0, 6);
        c.restore();
      }
    }
    // scanlines
    c.fillStyle = 'rgba(0,0,0,0.18)'; for (let y = S.y; y < S.y + S.h; y += 4) c.fillRect(S.x, y, S.w, 1.5);
    c.restore();
  }

  private zzz(head: V, since: number): void {
    const { paper } = this;
    for (let i = 0; i < 3; i++) {
      const u = (since * 0.8 + i / 3) % 1;
      const p = { x: head.x + 40 + u * 60, y: head.y - 60 - u * 110 };
      paper.text('z', p, { font: `800 ${34 + i * 10}px Montserrat, sans-serif`, color: '#e6e6ff', align: 'center', angle: -0.2, sheet: { shadow: 4, alpha: Math.sin(u * Math.PI) } });
    }
  }

  // ———————————————————————————— Mum's room ————————————————————————————

  private drawMomRoom(t: number): void {
    const { paper } = this, X = MOM_X;
    paper.sheet({ shadow: 0, edge: false }, () => {
      paper.piece([{ x: X - 400, y: 300 }, { x: X + 1400, y: 300 }, { x: X + 1400, y: 2400 }, { x: X - 400, y: 2400 }], '#4a2f52', { seed: 300, tear: 0 });
      paper.inside(() => { for (let i = 0; i < 14; i++) paper.piece(circlePoly({ x: X - 300 + (i % 7) * 260 + (i > 6 ? 130 : 0), y: 600 + (i > 6 ? 260 : 0) }, 18, 6), '#563a60', { seed: 301 + i, tear: 0.5, shadow: 0, edge: false }); });
    });
    // framed photo of Leo... beaten
    paper.sheet({ shadow: 8, rim: { color: '#ffffff', width: 2 } }, () => {
      paper.piece([{ x: X + 820, y: 820 }, { x: X + 960, y: 830 }, { x: X + 954, y: 980 }, { x: X + 814, y: 970 }], '#ffd23f', { seed: 320, tear: 0.6 });
      paper.inside(() => {
        paper.piece([{ x: X + 832, y: 840 }, { x: X + 944, y: 848 }, { x: X + 940, y: 960 }, { x: X + 828, y: 952 }], '#1e244e', { seed: 321, tear: 0.3, shadow: 0 });
        paper.text('#1', { x: X + 886, y: 925 }, { font: '800 60px Montserrat, sans-serif', color: '#ffd23f', align: 'center', sheet: { shadow: 0, edge: false } });
      });
    });
    // dresser + little TV showing her victory
    paper.sheet({ shadow: 12, rim: { color: '#ffd9a8', width: 3 } }, () => {
      paper.piece([{ x: X + 180, y: 1330 }, { x: X + 470, y: 1330 }, { x: X + 476, y: 1700 }, { x: X + 174, y: 1700 }], '#7c5038', { seed: 330, tear: 1 });
      paper.piece([{ x: X + 206, y: 1160 }, { x: X + 470, y: 1160 }, { x: X + 470, y: 1330 }, { x: X + 206, y: 1330 }], '#1b1b26', { seed: 331, tear: 0.6 });
    });
    const c = paper.context, S = MSCREEN;
    c.save(); c.fillStyle = '#121636'; c.fillRect(S.x, S.y, S.w, S.h);
    c.font = '700 34px "Courier New", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = Math.floor(t * 3) % 2 ? '#ffd23f' : '#45d483'; c.fillText('VICTORIA', S.x + S.w / 2, S.y + 50);
    this.pixels(BOSS, S.x + S.w / 2 - 27, S.y + 76, 4.5);
    c.fillStyle = 'rgba(0,0,0,0.18)'; for (let y = S.y; y < S.y + S.h; y += 4) c.fillRect(S.x, y, S.w, 1.5);
    c.restore();
    // bed headboard, pillows
    paper.sheet({ shadow: 12, rim: { color: '#ffd9e6', width: 3 } }, () => {
      paper.piece([{ x: X + 480, y: 1080 }, { x: X + 1000, y: 1080 }, { x: X + 1000, y: 1620 }, { x: X + 480, y: 1620 }], '#8e5a7a', { seed: 340, tear: 1.2 });
      paper.blob([{ x: X + 780, y: 1330 }, { x: X + 800, y: 1250 }, { x: X + 960, y: 1246 }, { x: X + 990, y: 1330 }], '#fff1f6', { seed: 341, tear: 1 });
    });
    this.mom.draw(paper, t);
    // blanket over her legs
    paper.sheet({ shadow: 14, rim: { color: '#ffe0ec', width: 3 }, shade: { color: 'rgba(40,10,40,0.35)', width: 10 } }, () => {
      paper.blob([{ x: X + 420, y: 1460 }, { x: X + 600, y: 1420 }, { x: X + 1040, y: 1430 }, { x: X + 1060, y: 1800 }, { x: X + 400, y: 1800 }], '#f08bb4', { seed: 350, tear: 1.6 });
      paper.inside(() => { for (let i = 0; i < 5; i++) paper.line([{ x: X + 440 + i * 130, y: 1440 }, { x: X + 470 + i * 130, y: 1800 }], 'rgba(255,255,255,0.4)', 6); });
    });
  }

  // ———————————————————————————— type ————————————————————————————

  private drawTitle(t: number): void {
    const { ctx, paper } = this;
    const alpha = 1 - smoothstep(2.0, 2.4, t);
    if (alpha <= 0) return;
    const font = '800 128px Montserrat, sans-serif', text = 'LOS 5 MINUTOS';
    const letters = layoutLetters(ctx, text, font), x0 = (W - textWidth(ctx, text, font)) / 2;
    paper.sheet({ shadow: 14, rim: { color: '#ffffff', width: 3 }, alpha }, () => {
      letters.forEach((l, i) => {
        if (l.ch === ' ') return;
        const u = (t - 0.35 - i * 0.06) / 0.45;
        if (u <= 0) return;
        const y = 700 - (1 - overshoot(Math.min(1, u), 2)) * 380, ang = (1 - Math.min(1, u)) * (i % 2 ? 0.6 : -0.6) + Math.sin(i * 2.1) * 0.05;
        paper.text(l.ch, { x: x0 + l.x + l.width / 2, y }, { font, color: l.ch === '5' ? '#ff5a6e' : '#ffd23f', align: 'center', angle: ang });
      });
    });
    const sub = smoothstep(1.1, 1.4, t) * alpha;
    if (sub > 0) paper.text('de mamá', { x: W / 2, y: 800 }, { font: '800 64px Montserrat, sans-serif', color: '#ffffff', align: 'center', angle: -0.04, sheet: { shadow: 8, alpha: sub } });
  }

  private drawCaption(c: Caption, t: number): void {
    if (t < c.from || t > c.to + 0.25) return;
    const { ctx, paper } = this;
    const u = Math.min(1, (t - c.from) / 0.28), out = 1 - smoothstep(c.to, c.to + 0.25, t);
    const s = overshoot(u, 2) * out;
    if (s <= 0.01) return;
    const size = c.size ?? (c.tone === 'nar' ? 58 : 66), font = `800 ${size}px Montserrat, sans-serif`, lh = size * 1.22;
    const fill = { nar: '#fff6e6', mom: '#ff8fbf', kid: '#7fd8ff', hot: '#ffd23f' }[c.tone];
    const y0 = (c.y ?? 1420) - ((c.lines.length - 1) * lh) / 2;
    const shake = c.tone === 'hot' ? Math.sin(t * 60) * 5 * (1 - ramp(t, c.from, c.from + 1)) : 0;
    ctx.save();
    ctx.translate(W / 2 + shake, y0);
    ctx.scale(s, s);
    ctx.rotate(c.tone === 'nar' ? 0.01 : c.tone === 'mom' ? -0.025 : 0.025);
    c.lines.forEach((line, i) => {
      const w = textWidth(ctx, line, font) + size * 0.8, y = i * lh;
      paper.piece([{ x: -w / 2, y: y - size * 0.78 }, { x: w / 2, y: y - size * 0.82 }, { x: w / 2 + 4, y: y + size * 0.3 }, { x: -w / 2 - 3, y: y + size * 0.34 }], fill, { seed: 700 + i * 13 + Math.round(c.from * 10), tear: 2.2, shadow: 9 });
      paper.text(line, { x: 0, y: y + size * 0.05 }, { font, color: '#1d1530', align: 'center', sheet: { shadow: 0, edge: false } });
    });
    ctx.restore();
  }
}
