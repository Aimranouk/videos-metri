import { Camera, type Framing, Particles, Stage, type Stereo, clamp, fillGradient, grain, hash, pixelScale, screenSpace, smoothstep, vignette, wash } from '../../src';
import { Gelia } from './Gelia';
import { Lumi } from './Lumi';
import { Ocho } from './Ocho';
import { Quique } from './Quique';
import { endCard, glitch, headline, lowerThird, pointer, stamp, subtitles, ticker, topBar } from './hud';
import { type Line, glow, heartPts } from './kit';
import { G, H, W, XF, caveMouth, drawDesk, drawStudioBack, drawTrenchBack, drawTrenchFloor, drawTrenchFront, marineSnow } from './sets';
import { score } from './sound';
import T from './timings.json';

const L = T.lines as Line[];
const at = (i: number) => L[i].at;
type Shot = { set: 'studio' | 'field'; from: number; cut: boolean; frame: (s: AbismoScene, since: number) => Framing };

/** Center the camera so world point (wx, wy) lands on screen (sx, sy) at zoom z. */
const fr = (wx: number, wy: number, sx: number, sy: number, z: number, extra: Partial<Framing> = {}): Framing =>
  ({ x: wx - (sx - W / 2) / z, y: wy - (sy - H / 2) / z, zoom: z, ...extra });

const SHOTS: Shot[] = [
  { set: 'studio', from: 0, cut: true, frame: (_s, k) => fr(540, 780, 540, 720, 1.42 - smoothstep(0, 3.5, k) * 0.22) },
  { set: 'studio', from: at(1), cut: false, frame: () => fr(540, 780, 540, 900, 0.95) },
  { set: 'field', from: at(2) - 0.08, cut: true, frame: s => fr(s.quique.at.pos.x, s.quique.at.pos.y, 470, 800, 1.6, { handheld: 5 }) },
  { set: 'field', from: at(3) - 0.06, cut: true, frame: () => fr(XF + 150, G - 150, 540, 820, 1.2) },
  { set: 'field', from: at(4) - 0.06, cut: true, frame: s => fr(s.quique.at.pos.x + 160, G - 170, 540, 840, 0.8) },
  { set: 'studio', from: at(5) - 0.08, cut: true, frame: (_s, k) => fr(540, 780, 540, 740, 1.6 + k * 0.15, { roll: -0.06, handheld: 12 }) },
  { set: 'field', from: at(6) - 0.08, cut: true, frame: () => fr(XF + 720, G, 540, 1200, 1.05) },
  { set: 'field', from: at(7) - 0.06, cut: true, frame: s => fr(s.lumi.at.pos.x, s.lumi.at.pos.y, 560, 830, 1.4) },
  { set: 'field', from: at(8) - 0.25, cut: false, frame: s => { const p = s.lumi.titoAt(); return fr(p.x, p.y, 520, 760, 2.3, { handheld: 3 }); } },
  { set: 'field', from: at(9) - 0.03, cut: true, frame: s => { const p = s.lumi.face(); return fr(p.x, p.y, 540, 760, 1.9, { roll: 0.08, handheld: 16 }); } },
  { set: 'field', from: at(10) - 0.06, cut: true, frame: s => fr(s.lumi.at.pos.x - 40, s.lumi.at.pos.y, 560, 720, 1.05) },
  { set: 'field', from: at(11) - 0.08, cut: true, frame: () => fr(XF + 600, G, 540, 1180, 0.95) },
  { set: 'field', from: at(12) - 0.2, cut: false, frame: (_s, k) => fr(XF + 600, G, 540, 1180, 0.95 + k * 0.03) },
];

export class AbismoScene extends Stage {
  readonly cam = new Camera(540, { width: W, height: H, stiffness: 10, damping: 7, handheld: 4, ease: 3.2 });
  readonly gelia: Gelia;
  readonly quique: Quique;
  readonly ocho: Ocho;
  readonly lumi: Lumi;
  private readonly bubbles = new Particles({ seed: 7, gravity: -160, drag: 1.4 });
  private readonly hearts = new Particles({ seed: 8, gravity: -90, drag: 1.2 });
  private shot = -1;
  private shotFrom = 0;
  private lastT = -1;
  private nextBubble = 0;
  private readonly cuts: number[] = [];

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: T.duration, width: W, height: H, fps: 30, preroll: 0.8 });
    this.paper.light = { x: 0.45, y: 0.9 };
    this.world.gravity = 260;
    this.world.wind = (_x, y, t) => ({ x: 18 * Math.sin(t * 0.6 + y * 0.002), y: 4 * Math.sin(t * 0.9) });
    this.gelia = new Gelia(this.world, { x: 540, y: 790 });
    this.quique = new Quique(this.world, { x: XF - 100, y: G - 175 });
    this.ocho = new Ocho(this.world, { x: XF + 255, y: G - 112 });
    this.lumi = new Lumi(this.world, { x: XF + 940, y: G - 200 });
    for (let i = 1; i < SHOTS.length; i++) if (SHOTS[i].set !== SHOTS[i - 1].set) this.cuts.push(SHOTS[i].from);
  }

  get set(): 'studio' | 'field' { return SHOTS[Math.max(0, this.shot)].set; }

  private mouthAt(who: string, t: number): number {
    const l = L.find(x => x.who === who && t >= x.at && t <= x.at + x.dur);
    if (!l) return 0;
    const env = T.mouth as number[];
    const i = Math.min(env.length - 1, Math.floor(t * T.fps));
    return clamp(env[i] * 1.2);
  }

  private speaking(i: number, t: number): boolean { return t >= L[i].at && t <= L[i].at + L[i].dur; }

  protected start(): void {
    this.shot = 0; this.shotFrom = 0;
    this.cam.cut(SHOTS[0].frame(this, 0));
  }

  protected update(t: number, dt: number): void {
    if (this.settling) {
      for (const c of [this.gelia, this.quique, this.ocho, this.lumi]) c.update(dt, 0);
      return;
    }
    const crossed = (x: number) => this.lastT < x && t >= x;
    // shots
    let s = this.shot;
    while (s + 1 < SHOTS.length && t >= SHOTS[s + 1].from) s++;
    if (s !== this.shot) {
      const changeSet = SHOTS[s].set !== SHOTS[Math.max(0, this.shot)].set;
      this.shot = s; this.shotFrom = SHOTS[s].from;
      if (SHOTS[s].cut) this.cam.cut(SHOTS[s].frame(this, 0));
      if (changeSet) this.cue('glitch'); else if (SHOTS[s].cut) this.cue('cut', { gain: 1 });
    }

    // studio: Gelia
    const g = this.gelia;
    g.mouth = this.mouthAt('gelia', t);
    g.shout = Math.max(this.speaking(0, t) ? 1 : 0, this.speaking(5, t) ? 1 : 0) * 1;
    g.look = this.speaking(1, t) && t > at(1) + 1.8 ? { x: 0.8, y: -0.5 } : { x: 0, y: 0.15 };
    g.open = this.blinkAt(t, 1);
    if (crossed(at(0) + 0.05) || crossed(at(5) + 0.05)) g.kick(14);

    // trench: Quique's path
    const q = this.quique;
    q.mouth = this.mouthAt('quique', t);
    q.open = this.blinkAt(t, 2);
    if (t < at(3) - 0.4) { q.target = { x: XF - 100, y: G - 175 }; q.facing = 1; q.micTo = null; q.look = { x: 0.9, y: 0.1 }; }
    else if (t < at(4)) { q.target = { x: XF - 30, y: G - 170 }; q.facing = 1; q.micTo = this.ocho.at.pos; q.look = { x: 0.8, y: 0.2 }; }
    else if (t < at(7)) { q.target = { x: XF + 560, y: G - 185 }; q.facing = 1; q.micTo = t > at(6) ? this.lumi.at.pos : null; q.look = { x: 1, y: 0 }; }
    else if (t < at(11)) { q.target = { x: XF + 420, y: G - 200 }; q.facing = 1; q.micTo = t > at(8) ? this.lumi.at.pos : null; q.look = { x: 1, y: 0.2 }; }
    else { q.target = { x: XF + 500, y: G - 185 }; q.facing = 1; q.micTo = null; q.look = { x: 1, y: -0.1 }; }
    q.startle = Math.max(smoothstep(at(7) - 0.1, at(7) + 0.1, t) * (1 - smoothstep(at(7) + 0.4, at(7) + 1.2, t)), smoothstep(at(9) - 0.05, at(9) + 0.08, t) * (1 - smoothstep(at(9) + 0.5, at(9) + 1.4, t)));

    // Ocho
    const o = this.ocho;
    o.mouth = this.mouthAt('ocho', t);
    o.open = this.blinkAt(t, 3);
    o.look = t < at(4) ? { x: -0.7, y: 0.1 } : { x: 0.8, y: 0 };
    o.facing = t < at(4) ? -1 : 1;
    o.aww = smoothstep(at(11) + 0.3, at(11) + 0.7, t);

    // Lumi and Tito
    const lu = this.lumi;
    lu.mouth = this.mouthAt('lumi', t);
    lu.open = this.blinkAt(t, 4) * (t > at(6) + 1.6 || t > at(7) - 0.5 ? 1 : 0.05 + 0.95 * smoothstep(at(6) + 1.0, at(6) + 1.3, t));
    lu.out = t >= at(7) - 0.1 ? 1 : 0;
    lu.target = lu.out ? { x: XF + 860, y: G - 238 } : { x: XF + 930, y: G - 210 };
    if (crossed(at(7) - 0.1)) { lu.at.pos = { x: XF + 860, y: G - 238 }; lu.at.vel = { x: -120, y: 0 }; lu.kick(10); this.cue('emerge'); this.cue('burst'); this.burst(lu.face(), 18); }
    lu.shout = this.speaking(9, t) ? 1 : 0;
    if (crossed(at(9))) { lu.kick(16); this.cue('burst'); this.burst(lu.face(), 24); }
    lu.look = t >= at(8) + 0.4 && t < at(9) ? { x: 0.1, y: 1 } : t >= at(10) ? { x: -0.1, y: 0.9 } : { x: 0.8, y: 0.1 };
    lu.blush = smoothstep(at(11), at(11) + 0.6, t);
    lu.heart = smoothstep(at(11) + 1.0, at(11) + 1.15, t);
    if (crossed(at(11) + 1.05)) { this.cue('pop'); for (let i = 0; i < 3; i++) this.hearts.emit(lu.bulb(), 4, { angle: -Math.PI / 2, spread: 2.2, speed: [80, 220], life: [2.2, 3.4], size: [18, 34] }); }
    if (t > at(11) + 1.2 && Math.floor(t * 3) !== Math.floor(this.lastT * 3)) this.hearts.emit(lu.bulb(), 1, { angle: -Math.PI / 2, spread: 1.6, speed: [60, 140], life: [2.4, 3.2], size: [16, 30] });
    lu.tito.mouth = this.mouthAt('tito', t);
    lu.tito.wave = this.speaking(8, t) || this.speaking(11, t) ? 1 : 0.15;
    lu.tito.open = this.blinkAt(t, 5);
    lu.tito.look = { x: 0.2, y: -0.8 };

    // bubbles from whoever talks in the trench, now and then
    if (this.set === 'field' && t >= this.nextBubble) {
      const who = q.mouth > 0.3 ? q.T({ x: 100, y: -4 }) : lu.mouth > 0.3 ? lu.face() : o.mouth > 0.3 ? o.T({ x: 0, y: 40 }) : null;
      if (who) { this.bubbles.emit(who, 1, { angle: -Math.PI / 2, spread: 1, speed: [40, 90], life: [1.6, 2.6], size: [5, 11] }); this.cue('bubble', { gain: 0.6, pitch: 0.8 + hash(t) * 0.6 }); }
      this.nextBubble = t + 0.35 + hash(t * 7) * 0.4;
    }

    for (const c of [g, q, o, lu]) c.update(dt, t);
    this.bubbles.update(dt);
    this.hearts.update(dt);
    this.lastT = t;
  }

  private burst(p: { x: number; y: number }, n: number): void {
    this.bubbles.emit(p, n, { angle: -Math.PI / 2, spread: 2.6, speed: [120, 380], life: [1.2, 2.4], size: [6, 18] });
  }

  private blinkAt(t: number, seed: number): number {
    const period = 2.6 + seed * 0.37, ph = (t + seed * 0.71) % period;
    return ph < 0.12 ? Math.abs(ph - 0.06) / 0.06 : 1;
  }

  protected lateUpdate(t: number, dt: number): void {
    if (this.shot < 0) return;
    this.cam.frame(SHOTS[this.shot].frame(this, t - this.shotFrom), dt, t);
  }

  probe(): Record<string, unknown> {
    return {
      ...super.probe(), shot: this.shot, set: this.set, zoom: +this.cam.zoom.toFixed(2),
      quique: [Math.round(this.quique.at.pos.x - XF), Math.round(this.quique.at.pos.y - G)],
      lumi: [Math.round(this.lumi.at.pos.x - XF), Math.round(this.lumi.at.pos.y - G), this.lumi.out],
      bubbles: this.bubbles.list.length,
    };
  }

  protected draw(t: number, frame: number): void {
    const { ctx, cam } = this;
    const lens = cam.zoom ** -0.55;
    if (this.set === 'studio') this.drawStudio(t, lens);
    else this.drawField(t, lens);

    screenSpace(ctx);
    vignette(ctx, [4, 2, 16], 0.55, 0.5);
    // HUD
    topBar(ctx, t, this.duration);
    headline(ctx, t, at(10));
    stamp(ctx, 'ÚLTIMA HORA', '', '#e8213f', { x: 540, y: 1110 }, t, 0.05, 1.7, -0.07);
    if (this.set === 'field' && t >= at(10) - 0.06 && t < at(11) - 0.1) {
      stamp(ctx, 'DATO REAL ✓', 'ciencia, no chisme', '#17b897', { x: 540, y: 420 }, t, at(10), at(11) - 0.1, 0.05);
      const a = smoothstep(at(10) + 0.5, at(10) + 0.8, t) * (1 - smoothstep(at(11) - 0.3, at(11) - 0.1, t));
      const lumiS = cam.toScreen(this.lumi.T({ x: 10, y: -70 })), titoS = cam.toScreen(this.lumi.titoAt());
      pointer(ctx, 'ELLA', '#ff3d9a', { x: 220, y: 640 }, { x: lumiS.x - 40, y: lumiS.y }, a);
      const b = smoothstep(at(10) + 1.4, at(10) + 1.7, t) * (1 - smoothstep(at(11) - 0.3, at(11) - 0.1, t));
      pointer(ctx, 'ÉL (pegado)', '#c48a52', { x: 300, y: 1120 }, { x: titoS.x - 50, y: titoS.y + 10 }, b);
    }
    if (t < at(12) - 0.1) {
      lowerThird(ctx, L, t, 12);
      subtitles(ctx, L.slice(0, 12), t);
    }
    endCard(ctx, t, at(12) - 0.15);
    ticker(ctx, t);
    // flash on the shouts
    const fl = Math.max(0, 1 - Math.abs(t - at(0) - 0.05) / 0.12, 1 - Math.abs(t - at(5) - 0.05) / 0.12, 1 - Math.abs(t - at(9)) / 0.14);
    if (fl > 0) wash(ctx, '#ffffff', fl * 0.35, 'screen');
    glitch(ctx, t, this.cuts, pixelScale(ctx));
    grain(ctx, frame, 0.06);
    const fadeOut = smoothstep(this.duration - 0.6, this.duration, t);
    if (fadeOut > 0) wash(ctx, '#000000', fadeOut);
  }

  private drawStudio(t: number, lens: number): void {
    const { ctx, paper, cam } = this;
    fillGradient(ctx, [[0, '#050a1e'], [0.6, '#0b1734'], [1, '#14082a']]);
    drawStudioBack(paper, cam, t, this.speaking(1, t) ? 1 : 0);
    paper.light = { x: 0.35, y: 0.9 };
    cam.layer(paper, 1, () => {
      this.gelia.draw(paper, lens);
      drawDesk(paper, t);
    });
    cam.layer(paper, 1.3, () => {
      for (let i = 0; i < 14; i++) {
        const x = hash(i * 3.3) * 1300 - 100, y = 1900 - ((t * (40 + hash(i) * 60) + hash(i * 5) * 2000) % 2200);
        ctx.strokeStyle = 'rgba(180,240,255,0.25)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x + Math.sin(t * 2 + i) * 8, y, 6 + hash(i * 9) * 14, 0, Math.PI * 2); ctx.stroke();
      }
    });
  }

  private drawField(t: number, lens: number): void {
    const { ctx, paper, cam } = this;
    fillGradient(ctx, [[0, '#01030b'], [0.45, '#04122a'], [1, '#0a2a40']]);
    drawTrenchBack(paper, cam, t);
    paper.light = { x: 0.45, y: 0.9 };
    paper.edgeColor = 'rgba(200,240,255,0.18)';
    const lu = this.lumi;
    cam.layer(paper, 1, v => {
      drawTrenchFloor(paper, v, t);
      // Lumi: in the dark of the cave until she comes out
      if (!lu.out) {
        paper.clip(caveMouth(), () => {
          lu.draw(paper, lens);
          ctx.fillStyle = 'rgba(3,1,10,0.86)';
          ctx.fillRect(XF + 700, G - 400, 420, 460);
        });
        lu.drawGlow(ctx, 0.9);
        // eyes glint in the dark once she wakes
        const e = smoothstep(at(6) + 1.0, at(6) + 1.3, t);
        if (e > 0) {
          const p = lu.T({ x: 64, y: -64 });
          glow(ctx, p, 40, '255,90,180', 0.9 * e * lu.open);
          ctx.fillStyle = `rgba(255,230,245,${e * lu.open})`;
          ctx.beginPath(); ctx.ellipse(p.x, p.y, 9, 9 * lu.open, 0, 0, Math.PI * 2); ctx.fill();
        }
      }
      this.ocho.draw(paper, lens);
      if (lu.out) {
        lu.drawGlow(ctx, 1);
        lu.draw(paper, lens);
      }
      this.quique.draw(paper, lens);
      // bubbles and hearts
      for (const b of this.bubbles.list) {
        const a = clamp((1 - b.age / b.life) * 1.5);
        ctx.strokeStyle = `rgba(200,245,255,${0.7 * a})`; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(b.x + Math.sin(b.age * 6 + b.seed * 9) * 4, b.y, b.size, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = `rgba(255,255,255,${0.6 * a})`;
        ctx.beginPath(); ctx.arc(b.x - b.size * 0.35, b.y - b.size * 0.35, b.size * 0.22, 0, Math.PI * 2); ctx.fill();
      }
      for (const h of this.hearts.list) {
        const a = clamp((1 - h.age / h.life) * 2), sw = Math.sin(h.age * 3 + h.seed * 6) * 20;
        paper.piece(heartPts(h.x + sw, h.y, h.size).map(([x, y]) => ({ x, y })), `rgba(255,${80 + Math.floor(h.seed * 60)},170,${a})`, { seed: 900 + Math.floor(h.seed * 50), tear: 0.4, shadow: 4, rim: { color: '#ffffff', width: 2 } });
      }
    });
    drawTrenchFront(paper, cam, t);
    screenSpace(ctx);
    marineSnow(ctx, cam.x, t);
  }

  soundtrack(sampleRate: number): Stereo | null {
    const v = (x: number) => this.videoTime(x);
    return score(sampleRate, this.videoLength, this.sound.cues.map(c => ({ ...c, at: v(c.at) })), {
      fieldAt: v(at(2) - 0.08), emergeAt: v(at(7) - 0.1), revealAt: v(at(8) - 0.32), shoutAt: v(at(9)), factAt: v(at(10)), loveAt: v(at(11)), end: this.videoLength,
    });
  }
}
