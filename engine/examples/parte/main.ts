import {
  Camera, Mixer, Particles, Stage, type Stereo, type V, clamp, envelope, grain, hash, instrument, layer, lerp, note,
  overshoot, ramp, screenSpace, vignette, voice, wash,
} from '../../src';
import T from '../../../estrellas/2026-12-31/timings.json';
import { Iman, type Kind, heart } from './Iman';
import { drawBoard } from './mapa';
import { type Line, chunks, drawBubble, drawCard, drawProgress, drawSubtitles, drawTitle } from './hud';

const W = 1080, H = 1920;
const L = T.lines as Line[];
const CH = chunks(L);
const at = (i: number) => L[i].at;
const end = (i: number) => L[i].at + L[i].dur;

/** Where on screen (y) the subject of a shot sits: between the title ribbon and the subtitles. */
const FOCUS_Y = 830;

interface Shot { who: Kind[]; zoom: number; cut?: boolean; fy?: number }
const SHOTS: Shot[] = [
  { who: ['gotita', 'nubarron'], zoom: 1.3 },
  { who: ['copo', 'nubarron'], zoom: 1.45 },
  { who: ['rayo'], zoom: 1.6, cut: true, fy: 1010 },
  { who: ['gotita'], zoom: 1.65, cut: true },
  { who: ['copo'], zoom: 1.7, cut: true },
  { who: ['rayo'], zoom: 1.85, cut: true, fy: 1010 },
  { who: ['gotita', 'copo', 'rayo', 'nubarron'], zoom: 1.02, cut: true },
  { who: ['nubarron'], zoom: 1.5 },
  { who: ['sol'], zoom: 1.6, cut: true },
  { who: ['nubarron', 'sol'], zoom: 1.12 },
  { who: ['copo', 'nubarron'], zoom: 1.55, cut: true },
  { who: [], zoom: 0.94, cut: true },
];

const BUBBLES: { line: number; who: Kind; text: string; burst: boolean; dx?: number }[] = [
  { line: 0, who: 'gotita', text: '¡¡3 DÍAS!!', burst: true, dx: 40 },
  { line: 2, who: 'rayo', text: '¡SECUESTRO!', burst: true, dx: 30 },
  { line: 3, who: 'gotita', text: '¿BODA?', burst: false, dx: 60 },
  { line: 4, who: 'copo', text: '¿BOMBILLA?', burst: false, dx: -60 },
  { line: 5, who: 'rayo', text: '¡BAJO CONSUMO!', burst: true, dx: 40 },
  { line: 8, who: 'sol', text: '¡VACACIONES!', burst: true, dx: 0 },
  { line: 10, who: 'copo', text: '¿LIBRE?', burst: false, dx: 70 },
];

export class ParteScene extends Stage {
  private readonly cam = new Camera(W / 2, { width: W, height: H, stiffness: 16, damping: 9, handheld: 2, ease: 5 });
  private readonly cast: Record<Kind, Iman>;
  private readonly order: Iman[];
  private readonly rain = new Particles({ seed: 11, gravity: 1300, drag: 0.4 });
  private readonly sparks = new Particles({ seed: 12, gravity: 0, drag: 2.5 });
  private readonly glitter = new Particles({ seed: 13, gravity: 220, drag: 1.2 });
  private readonly hearts = new Particles({ seed: 14, gravity: -90, drag: 0.8 });
  private line = -1;
  private fired = new Set<string>();
  private lens = 1;
  private shotLine = 0;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: T.duration, width: W, height: H, fps: 30, preroll: 0.3 });
    this.paper.light = { x: 0.5, y: 0.85 };
    this.cast = {
      sol: new Iman('sol', { x: 632, y: 790 }, 80, 5),
      nubarron: new Iman('nubarron', { x: 560, y: 870 }, 108, 4),
      rayo: new Iman('rayo', { x: 330, y: 1090 }, 64, 3),
      gotita: new Iman('gotita', { x: 285, y: 690 }, 78, 1),
      copo: new Iman('copo', { x: 830, y: 650 }, 70, 2),
    };
    this.order = [this.cast.sol, this.cast.nubarron, this.cast.rayo, this.cast.gotita, this.cast.copo];
  }

  protected start(): void { this.cam.cut(this.framing(0)); }

  private framing(i: number): { x: number; y: number; zoom: number } {
    const s = SHOTS[Math.max(0, i)];
    if (!s.who.length) {
      const c = this.cast;
      const cx = (c.nubarron.x + c.copo.x) / 2;
      return { x: lerp(540, cx, 0.3), y: 930 + (960 - 1060) / s.zoom, zoom: s.zoom };
    }
    let x = 0, y = 0;
    for (const k of s.who) { x += this.cast[k].x; y += this.cast[k].pos.pos.y; }
    x /= s.who.length; y /= s.who.length;
    return { x, y: y + (960 - (s.fy ?? FOCUS_Y)) / s.zoom, zoom: s.zoom };
  }

  /** Fire a one-shot action the first time scene time passes `time`. */
  private once(key: string, time: number, t: number, fn: () => void): void {
    if (t >= time && !this.fired.has(key)) { this.fired.add(key); fn(); }
  }

  protected update(t: number, dt: number): void {
    const c = this.cast;
    if (this.settling) { for (const m of this.order) m.update(dt, 0); return; }
    let cur = -1;
    for (let i = 0; i < L.length; i++) if (t >= at(i) - 0.02) cur = i;
    this.line = cur;

    // reset intents, then let the current line set them
    for (const m of this.order) {
      m.talk = 0; m.shout = 0; m.whisper = 0;
      m.want.surprise = 0; m.want.happy = 0; m.want.brow = 0; m.want.love = 0;
    }
    const speaking = cur >= 0 && t < end(cur) ? L[cur] : null;
    const speaker = speaking && speaking.who !== 'narrador' ? c[speaking.who as Kind] : null;
    for (const m of this.order) m.look = speaker && speaker !== m ? { x: speaker.x, y: speaker.y } : m.look;
    if (speaker) {
      speaker.talk = 1;
      if (speaking!.mode === 'shout') speaker.shout = 1;
      if (speaking!.mode === 'whisper') speaker.whisper = 1;
      const others = this.order.filter(m => m !== speaker && m.kind !== 'sol');
      if (!speaker.look || speaker.kind !== 'nubarron') speaker.look = others.length ? { x: others[0].x, y: others[0].y } : null;
    }

    // the story, line by line
    this.once('l0', at(0), t, () => { this.cue('rain', { gain: 0.8 }); this.cue('pop', { gain: 0.7 }); });
    if (cur === 0) { c.copo.want.surprise = 1; c.rayo.want.surprise = 1; c.gotita.want.brow = 1; }
    if (cur === 0 && t < end(0)) this.rain.emit({ x: c.gotita.x + (hash(Math.floor(t * 60)) - 0.5) * 90, y: c.gotita.y + 70 }, 2, { angle: Math.PI / 2, spread: 0.5, speed: [120, 260], life: [0.5, 0.8], size: [5, 9] });

    this.once('l1', at(1), t, () => { c.copo.hop({ x: 735, y: 615 }, 90, 0.45); this.cue('whoosh', { gain: 0.4 }); });
    if (cur === 1) { c.gotita.look = { x: c.copo.x, y: c.copo.y }; c.nubarron.want.brow = -0.6; }

    this.once('l2', at(2), t, () => { c.rayo.hop({ x: 365, y: 1035 }, 140, 0.45); this.cue('thunder', { gain: 1 }); this.cue('pop', { gain: 0.6 }); });
    if (cur === 2) { c.nubarron.want.brow = -1; c.gotita.want.surprise = 1; }
    if (cur === 2 && t < end(2)) this.sparks.emit({ x: c.rayo.x, y: c.rayo.y - 30 }, 1, { angle: -Math.PI / 2, spread: Math.PI * 2, speed: [250, 520], life: [0.25, 0.5], size: [14, 26] });

    this.once('l3', at(3), t, () => this.cue('pop', { gain: 0.5 }));
    if (cur === 3) { c.gotita.want.happy = t > at(3) + 1.6 ? 1 : 0; c.copo.want.surprise = 0.6; }

    this.once('l4', at(4), t, () => this.cue('pop', { gain: 0.5 }));
    if (cur === 4) { c.rayo.want.surprise = 1; c.gotita.want.surprise = 0.6; }

    this.once('l5', at(5), t, () => { c.rayo.hop({ x: 380, y: 1040 }, 120, 0.4); this.cue('thunder', { gain: 0.85 }); this.cue('pop', { gain: 0.6 }); });
    if (cur === 5 && t < end(5)) this.sparks.emit({ x: c.rayo.x, y: c.rayo.y - 30 }, 1, { angle: 0, spread: Math.PI * 2, speed: [250, 520], life: [0.25, 0.5], size: [14, 26] });
    if (cur === 5) { c.copo.want.happy = 1; }

    this.once('l6', at(6), t, () => {
      c.gotita.slide({ x: 360, y: 735 }); c.copo.slide({ x: 745, y: 650 }); c.rayo.slide({ x: 410, y: 1035 });
      this.cue('slide', { gain: 0.7 }); this.cue('rain', { gain: 0.5 });
    });
    if (cur === 6) { for (const m of [c.gotita, c.copo, c.rayo]) m.look = { x: c.nubarron.x, y: c.nubarron.y }; c.gotita.want.brow = -0.8; c.nubarron.want.surprise = 0.5; }

    if (cur === 7) { c.nubarron.want.brow = 0.6; for (const m of [c.gotita, c.copo, c.rayo]) m.look = { x: c.nubarron.x, y: c.nubarron.y }; }
    this.once('reveal-slide', end(7) - 0.15, t, () => { c.nubarron.slide({ x: 850, y: 930 }); this.cue('slide', { gain: 0.9 }); });

    this.once('l8', at(8), t, () => {
      this.cue('reveal', { gain: 1 });
      this.glitter.emit({ x: c.sol.x, y: c.sol.y }, 60, { angle: -Math.PI / 2, spread: Math.PI * 2, speed: [200, 700], life: [0.8, 1.6], size: [8, 18] });
    });
    if (cur >= 8) { c.sol.want.cool = 1; }
    if (cur === 8) {
      c.sol.want.happy = t > at(8) + 0.4 ? 1 : 0;
      for (const m of [c.gotita, c.copo, c.rayo, c.nubarron]) { m.want.surprise = m.kind === 'nubarron' ? 0 : 1; m.look = { x: c.sol.x, y: c.sol.y }; }
    }
    this.once('sol-sur', at(8) + 1.9, t, () => { c.sol.slide({ x: 560, y: 1140 }); this.cue('slide', { gain: 0.5 }); });

    this.once('l9', at(9), t, () => { c.nubarron.slide({ x: 575, y: 860 }); c.sol.slide({ x: 560, y: 1225 }); this.cue('slide', { gain: 0.7 }); });
    if (cur === 9) { c.nubarron.look = { x: c.sol.x, y: c.sol.y }; c.sol.want.happy = 1; c.sol.look = { x: c.nubarron.x, y: c.nubarron.y }; }

    this.once('l10', at(10), t, () => { c.copo.hop({ x: 760, y: 745 }, 110, 0.5); this.cue('whoosh', { gain: 0.5 }); });
    if (cur === 10) {
      c.copo.want.love = 1; c.copo.want.blush = 1; c.copo.look = { x: c.nubarron.x, y: c.nubarron.y };
      c.nubarron.look = { x: c.copo.x, y: c.copo.y };
      if (t > at(10) + 1.2) { c.nubarron.want.blush = 1; c.nubarron.want.surprise = 0.6; }
      if (t > at(10) + 0.6 && Math.floor(t * 8) !== Math.floor((t - dt) * 8)) this.hearts.emit({ x: c.copo.x, y: c.copo.y - 60 }, 1, { angle: -Math.PI / 2, spread: 1.2, speed: [60, 140], life: [1.4, 2.2], size: [14, 24] });
    }
    this.once('hearts', at(10) + 1.2, t, () => this.cue('love', { gain: 0.8 }));

    this.once('l11', at(11), t, () => { this.cue('card', { gain: 0.8 }); c.sol.slide({ x: 560, y: 1330 }); });
    if (cur === 11) {
      c.copo.want.love = 1; c.nubarron.want.happy = 1; c.nubarron.want.blush = 1; c.copo.want.blush = 1;
      c.gotita.want.happy = 1; c.rayo.want.happy = 1; c.sol.want.happy = 1;
      if (Math.floor(t * 5) !== Math.floor((t - dt) * 5)) this.hearts.emit({ x: (c.copo.x + c.nubarron.x) / 2, y: c.nubarron.y - 120 }, 1, { angle: -Math.PI / 2, spread: 1.4, speed: [60, 140], life: [1.6, 2.4], size: [16, 26] });
    }
    this.once('sol-bye', at(11) + 2.6, t, () => { c.sol.slide({ x: 560, y: 1760 }); this.cue('slide', { gain: 0.4 }); });

    // pop-in of the sun at the reveal
    c.sol.pop = cur >= 8 ? lerp(0.85, 1, overshoot(clamp((t - at(8)) / 0.45), 3)) : 0.85;

    for (const m of this.order) {
      m.update(dt, t);
      if (m.consumeLanding()) this.cue('clack', { gain: 0.8, pan: (m.x - 540) / 540 });
    }
    this.rain.update(dt); this.sparks.update(dt); this.glitter.update(dt); this.hearts.update(dt);
  }

  protected lateUpdate(t: number, dt: number): void {
    if (this.settling) return;
    const i = Math.max(0, this.line);
    const f = this.framing(i);
    if (i !== this.shotLine) {
      this.shotLine = i;
      if (SHOTS[i].cut) this.cam.cut({ ...f, zoom: f.zoom * 1.06 });
    }
    const punch = this.line >= 0 && L[i].mode === 'shout' ? 1 + 0.05 * envelope(t - at(i), 0, 0.08, 0.25, 0.6) : 1;
    this.cam.frame({ ...f, zoom: f.zoom * punch, handheld: L[i]?.mode === 'shout' && t < end(i) ? 9 : 2 }, dt, t);
    this.lens = this.cam.zoom ** -0.55;
  }

  probe(): Record<string, unknown> {
    const c = this.cast;
    return {
      ...super.probe(), line: this.line, zoom: +this.cam.zoom.toFixed(2),
      pos: Object.fromEntries(Object.entries(c).map(([k, m]) => [k, [Math.round(m.x), Math.round(m.y)]])),
      particles: [this.rain.list.length, this.sparks.list.length, this.glitter.list.length, this.hearts.list.length],
    };
  }

  protected draw(t: number): void {
    const { ctx, paper, cam } = this;
    const c = this.cast, lens = this.lens;
    cam.layer(paper, 1, () => {
      drawBoard(paper, t, lens, { x: 575, y: 862 });

      // sun rays behind the sun once she is out
      if (this.line >= 8) {
        const g = paper.context, u = ramp(t, at(8), at(8) + 0.4);
        g.save();
        g.globalCompositeOperation = 'screen';
        g.translate(c.sol.x, c.sol.y);
        g.rotate(t * 0.4);
        for (let k = 0; k < 12; k++) {
          g.rotate((Math.PI * 2) / 12);
          const grd = g.createLinearGradient(0, 0, 420, 0);
          grd.addColorStop(0, `rgba(255,220,90,${0.55 * u})`); grd.addColorStop(1, 'rgba(255,220,90,0)');
          g.fillStyle = grd;
          g.beginPath(); g.moveTo(0, 0); g.lineTo(420, -40); g.lineTo(420, 40); g.closePath(); g.fill();
        }
        g.restore();
      }

      for (const m of this.order) {
        m.draw(paper, lens);
        if (m.kind === 'sol') this.drawHoliday(m, t);
      }
      // a question mark over the hidden sun's peeking rays
      if (this.line < 7) {
        const q = 0.75 + 0.25 * Math.sin(t * 4);
        paper.text('?', { x: 700, y: 712 + Math.sin(t * 3) * 6 }, { font: `800 ${Math.round(62 * q + 10)}px Montserrat`, color: '#ffd23f', align: 'center', sheet: { shadow: 6, rim: { color: '#fff', width: 2 } } });
      }

      // particles
      const g = paper.context;
      this.rain.draw((p, u) => {
        g.fillStyle = `rgba(110, 190, 255, ${1 - u})`;
        g.beginPath(); g.ellipse(p.x, p.y, p.size * 0.45, p.size, 0, 0, Math.PI * 2); g.fill();
      });
      this.sparks.draw((p, u) => {
        const a = Math.atan2(p.vy, p.vx), l = p.size * (1 - u);
        g.strokeStyle = `rgba(255, 230, 80, ${1 - u})`; g.lineWidth = 5; g.lineCap = 'round';
        g.beginPath(); g.moveTo(p.x, p.y);
        g.lineTo(p.x - Math.cos(a) * l + Math.sin(a) * 6, p.y - Math.sin(a) * l - Math.cos(a) * 6);
        g.lineTo(p.x - Math.cos(a) * l * 2, p.y - Math.sin(a) * l * 2);
        g.stroke();
      });
      this.glitter.draw((p, u) => star(g, { x: p.x, y: p.y }, p.size * (1 - u * 0.6), p.seed > 0.5 ? '#ffe14a' : '#ffffff', p.age * 4));
      this.hearts.draw((p, u) => heart(g, { x: p.x + Math.sin(p.age * 3 + p.seed * 6) * 14, y: p.y }, p.size * (1 - u * 0.3), `rgba(255, 70, 130, ${1 - u * u})`));

      // bubbles
      for (const [k, b] of BUBBLES.entries()) {
        const a = at(b.line), e = end(b.line) + 0.3;
        const u = clamp((t - a) / 0.25) * (1 - clamp((t - e) / 0.2));
        if (u <= 0) continue;
        const m = c[b.who], top = m.top();
        drawBubble(paper, b.text, { x: top.x + (b.dx ?? 0), y: top.y - 70 }, top, u, b.burst, 700 + k * 3, lens);
      }

      // snow-hearts falling over the board at the end
      if (this.line >= 11) {
        const u = ramp(t, at(11), at(11) + 1);
        for (let k = 0; k < 46; k++) {
          const sp = 90 + hash(k * 1.7) * 90, x0 = -80 + hash(k * 3.3) * 1240;
          const y = -200 + ((t - at(11)) * sp + hash(k * 5.1) * 2200) % 2300;
          const x = x0 + Math.sin(t * 1.3 + k) * 30;
          if (k % 3 === 0) heart(g, { x, y }, 14 + hash(k) * 8, `rgba(255, 120, 170, ${0.85 * u})`);
          else flake(g, { x, y }, 10 + hash(k) * 8, `rgba(255,255,255,${0.9 * u})`, t + k);
        }
      }
    });

    // flashes on the lightning lines
    for (const i of [2, 5]) {
      const ft = t - at(i);
      const fl = Math.max(envelope(ft, 0, 0.02, 0.05, 0.1), envelope(ft, 0.12, 0.14, 0.17, 0.24) * 0.7);
      if (fl > 0) { screenSpace(ctx); wash(ctx, '#fff7c8', fl * 0.55, 'screen'); }
    }
    vignette(ctx, [4, 10, 40], 0.45, 0.55);

    // HUD
    drawTitle(paper, t);
    drawCard(paper, this.line >= 11 ? (t - at(11) - 0.3) / 0.5 : 0, t);
    drawSubtitles(ctx, L, CH, t, 1440);
    drawProgress(ctx, t / T.duration);
    grain(ctx, Math.floor(t * 30), 0.05);
    const fade = 1 - ramp(t, T.duration - 0.5, T.duration);
    if (fade < 1) { screenSpace(ctx); wash(ctx, '#000', 1 - fade); }
  }

  /** Holiday kit once she's out: a straw hat and a suitcase with a "SUR" label. */
  private drawHoliday(m: Iman, t: number): void {
    const u = clamp(m.face.cool * 1.4 - 0.2);
    if (u <= 0) return;
    const { paper } = this, g = paper.context, s = m.size / 100 * m.pop;
    // hat
    g.save();
    g.translate(m.x - 6 * s, m.y - (78 + (1 - u) * 120) * s);
    g.rotate(-0.18 + Math.sin(t * 2.5) * 0.04);
    paper.sheet({ shadow: 8, rim: { color: 'rgba(255,250,220,0.9)', width: 2.5 } }, () => {
      paper.piece(circlePolyE(0, 18 * s, 92 * s, 22 * s), '#f1cf73', { seed: 610, tear: 1 });
      paper.piece(circlePolyE(0, -6 * s, 50 * s, 38 * s), '#e9bf55', { seed: 611, tear: 1 });
      paper.inside(() => paper.piece([{ x: -52 * s, y: 6 * s }, { x: 52 * s, y: 6 * s }, { x: 52 * s, y: 20 * s }, { x: -52 * s, y: 20 * s }], '#e8327c', { seed: 612, tear: 0.6 }));
    });
    g.restore();
    // suitcase
    g.save();
    g.translate(m.x + (118 + (1 - u) * 80) * s, m.y + 55 * s);
    g.rotate(0.12 + Math.sin(t * 3) * 0.03);
    g.globalAlpha = u;
    paper.sheet({ shadow: 9, rim: { color: 'rgba(255,240,220,0.9)', width: 2.5 }, shade: { color: 'rgba(60,20,0,0.3)', width: 8 } }, () => {
      paper.tube([{ x: -22 * s, y: -46 * s }, { x: -20 * s, y: -66 * s }, { x: 20 * s, y: -66 * s }, { x: 22 * s, y: -46 * s }], 9 * s, 9 * s, '#6b3a1d', { seed: 620, tear: 0.5 });
      paper.piece([{ x: -62 * s, y: -46 * s }, { x: 62 * s, y: -46 * s }, { x: 64 * s, y: 50 * s }, { x: -64 * s, y: 50 * s }], '#b5683a', { seed: 621, tear: 1 });
      paper.inside(() => {
        for (const x of [-34, 34]) paper.piece([{ x: (x - 7) * s, y: -60 * s }, { x: (x + 7) * s, y: -60 * s }, { x: (x + 7) * s, y: 60 * s }, { x: (x - 7) * s, y: 60 * s }], '#7d4322', { seed: 622 + x, tear: 0.4 });
        paper.piece([{ x: -26 * s, y: -12 * s }, { x: 26 * s, y: -16 * s }, { x: 28 * s, y: 22 * s }, { x: -24 * s, y: 24 * s }], '#fbf7ec', { seed: 630, tear: 0.8 });
      });
    });
    g.font = `800 ${Math.round(26 * s)}px Montserrat`;
    g.fillStyle = '#e8327c'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('SUR', 2 * s, 5 * s);
    g.restore();
  }

  soundtrack(sr: number): Stereo | null {
    const mix = new Mixer(this.videoLength + 0.5, sr)
      .bus('music', { gain: 0.32, reverb: 0.15 })
      .bus('sfx', { gain: 0.6, reverb: 0.12 })
      .bus('air', { gain: 0.25 });
    const V = (x: number) => this.videoTime(x);

    // a bright TV-weather jingle: I–vi–IV–V in C, 116 bpm; silence before the reveal, then brighter
    const beat = 60 / 116, revealAt = V(at(8)), stopAt = revealAt - 0.55;
    const prog = [[48, 52, 55, 60], [45, 52, 57, 60], [41, 53, 57, 60], [43, 50, 55, 59]];
    for (let b = 0; b * beat < this.videoLength; b++) {
      const time = b * beat;
      if (time > stopAt && time < revealAt) continue;
      const after = time >= revealAt;
      const ch = prog[Math.floor(b / 4) % 4];
      if (b % 2 === 0) mix.add('music', time, instrument.bass(ch[0] - 12 + (after ? 12 : 0), sr, { decay: 0.6 }), { gain: 0.9 });
      const arp = [ch[1], ch[2], ch[3], ch[2] + 12];
      for (let h = 0; h < 2; h++) {
        const n = arp[(b * 2 + h) % 4] + 12 + (after ? 0 : 0);
        mix.add('music', time + h * beat / 2, instrument.mallet(n, sr, { decay: 0.2 }), { gain: 0.42, pan: h ? 0.25 : -0.25 });
      }
      if (b % 4 === 2) mix.add('music', time, voice.noise({ duration: 0.08, seed: b, filter: 'highpass', freq: 6000, decay: 0.03 }, sr), { gain: 0.25 });
      if (after && b % 8 === 0) mix.add('music', time, instrument.pad(ch[1] + 12, beat * 8, sr, { cutoff: 1400 }), { gain: 0.18 });
    }
    // final cadence
    const endT = this.videoLength - 1.6;
    for (const [k, n] of ['C5', 'E5', 'G5', 'C6'].entries()) mix.add('music', endT + k * 0.09, instrument.chime(note(n), sr, { decay: 0.6 }), { gain: 0.5 });

    for (const cue of this.sound.cues) {
      const tt = V(cue.at), gain = cue.gain ?? 1, pan = cue.pan ?? 0;
      switch (cue.name) {
        case 'clack':
          mix.add('sfx', tt, layer(sr,
            { buffer: voice.thump({ duration: 0.14, seed: cue.seed, from: 420, to: 160, sweep: 0.03, decay: 0.05, click: 0.9 }, sr) },
            { buffer: voice.noise({ duration: 0.05, seed: cue.seed + 1, filter: 'bandpass', freq: 3200, q: 2, decay: 0.015 }, sr), gain: 0.6 },
          ), { gain: gain * 0.9, pan });
          break;
        case 'slide':
          mix.add('sfx', tt, voice.noise({ duration: 0.6, seed: cue.seed, filter: 'bandpass', freq: (x: number) => 900 + x * 1800, q: 3, attack: 0.08, decay: 0.25, crackle: 0.6 }, sr), { gain: gain * 0.5 });
          break;
        case 'whoosh':
          mix.add('sfx', tt, voice.noise({ duration: 0.45, seed: cue.seed, filter: 'bandpass', freq: (x: number) => 300 + x * 5000, q: 1.2, attack: 0.15, decay: 0.12 }, sr), { gain: gain * 0.6 });
          break;
        case 'pop':
          mix.add('sfx', tt, instrument.chirp(500, 1100, 0.09, sr), { gain: gain * 0.4 });
          break;
        case 'rain':
          mix.add('air', tt, voice.noise({ duration: 1.8, seed: cue.seed, filter: 'highpass', freq: 2500, attack: 0.1, decay: 0.9, crackle: 0.92 }, sr), { gain: gain * 0.8 });
          break;
        case 'thunder':
          mix.add('sfx', tt, layer(sr,
            { buffer: voice.thump({ duration: 0.9, seed: cue.seed, from: 120, to: 35, sweep: 0.3, decay: 0.35, click: 0.6 }, sr) },
            { buffer: voice.noise({ duration: 1.6, seed: cue.seed + 2, filter: 'lowpass', freq: (x: number) => 2200 * Math.exp(-x * 3) + 200, attack: 0.005, decay: 0.6, crackle: 0.5 }, sr), gain: 0.9 },
          ), { gain: gain * 0.9 });
          break;
        case 'reveal':
          mix.add('sfx', tt - 0.35, voice.noise({ duration: 0.45, seed: cue.seed, filter: 'bandpass', freq: (x: number) => 400 + x * 7000, q: 1.5, attack: 0.3, decay: 0.08 }, sr), { gain: 0.5 });
          for (const [k, n] of ['G5', 'C6', 'E6', 'G6', 'C7'].entries()) mix.add('sfx', tt + k * 0.06, instrument.chime(note(n), sr), { gain: 0.45, pan: (k - 2) * 0.2 });
          break;
        case 'love':
          for (const [k, n] of ['E6', 'G6', 'B6'].entries()) mix.add('sfx', tt + k * 0.12, instrument.musicBox(note(n), sr), { gain: 0.4 });
          break;
        case 'card':
          mix.add('sfx', tt + 0.3, voice.noise({ duration: 0.35, seed: cue.seed, filter: 'bandpass', freq: (x: number) => 3000 - x * 2400, q: 1.4, attack: 0.05, decay: 0.15 }, sr), { gain: 0.5 });
          mix.add('sfx', tt + 0.75, voice.thump({ duration: 0.25, seed: cue.seed + 1, from: 220, to: 80, sweep: 0.05, decay: 0.1, click: 0.5 }, sr), { gain: 0.6 });
          break;
      }
    }
    return mix.render({ reverb: { room: 0.5, damp: 0.5 }, ceiling: -1, fadeIn: 0.05, fadeOut: 0.5 });
  }
}

function circlePolyE(cx: number, cy: number, rx: number, ry: number): V[] {
  const pts: V[] = [];
  for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2; pts.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry }); }
  return pts;
}

function star(g: CanvasRenderingContext2D, c: V, r: number, color: string, spin: number): void {
  g.save();
  g.translate(c.x, c.y); g.rotate(spin);
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, rr = i % 2 ? r * 0.35 : r; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  g.closePath(); g.fill();
  g.restore();
}

function flake(g: CanvasRenderingContext2D, c: V, r: number, color: string, spin: number): void {
  g.save();
  g.translate(c.x, c.y); g.rotate(spin * 0.5);
  g.strokeStyle = color; g.lineWidth = 3; g.lineCap = 'round';
  for (let i = 0; i < 3; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); g.stroke(); }
  g.restore();
}
