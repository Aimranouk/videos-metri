import {
  Camera, Particles, Stage, darkness, easeInOut, fillGradient, grain, hash, overshoot, ramp, screenSpace, smoothstep, vignette, wash,
  type Framing, type Stereo, type V,
} from '../../src';
import timings from './timings.json';
import { BX, BY, COLS, ROWS, S, cellCenter, outline, seams } from './jigsaw';
import { LINE_FONT, NAME_AT, NAME_FONT, PIC, drawPicture, heart } from './picture';
import { Piece, type Kind } from './Piece';
import { WHO, chunks, progress, puzzleChip, subtitles, title, type Line } from './hud';
import { pieceSoundtrack } from './sound';

const W = 1080, H = 1920;
/** The under-the-sofa set lives far away in x. */
const OX = 4000;
const FLOOR = 1330;

const LINES = timings.lines as Line[];
const at = (i: number) => LINES[i].at;
const end = (i: number) => LINES[i].at + LINES[i].dur;

/** Story marks in video seconds, all taken from the voice timings. */
export const MARK = {
  fly: end(7) + 0.02,
  land: at(8) - 0.05,
  letters: [0.05, 0.36, 0.62, 0.9, 1.32].map(d => at(8) + d),
  plan: at(11) + 1.05,
  shock: at(11) + 1.5,
};

type Shot = 'hook' | 'wide' | 'hole' | 'measure' | 'four' | 'sofa1' | 'shout' | 'sofa2' | 'fly' | 'name' | 'sign' | 'sofa3' | 'shock' | 'outro';
const SHOTS: [Shot, number][] = [
  ['hook', 0], ['wide', at(1)], ['hole', at(2)], ['measure', at(3)], ['four', at(4)], ['sofa1', at(5)], ['shout', at(6)],
  ['sofa2', at(7)], ['fly', MARK.fly], ['name', MARK.land + 0.4], ['sign', at(9)], ['sofa3', at(10)], ['shock', MARK.shock], ['outro', at(12)],
];
function shotAt(t: number): { shot: Shot; since: number } {
  let s = SHOTS[0];
  for (const x of SHOTS) if (t >= x[1]) s = x;
  return { shot: s[0], since: t - s[1] };
}
const SOFA: Shot[] = ['sofa1', 'sofa2', 'sofa3'];
const HOLE: [number, number] = [2, 2];

export class PiezaScene extends Stage {
  private readonly cam = new Camera(540, { width: W, height: H, stiffness: 7, damping: 5.5, handheld: 4, ease: 3.2 });
  private readonly cast: Record<Kind, Piece>;
  private readonly subs = chunks(LINES);
  private readonly confetti = new Particles({ seed: 77, gravity: 0, drag: 2.2 });
  private shot: Shot | null = null;
  private since = 0;
  private punch = 0;
  private punchV = 0;
  private prevT = -1;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: timings.duration, width: W, height: H, fps: 30, preroll: 0.5 });
    this.paper.light = { x: 0.55, y: 0.8 };
    this.cast = {
      esquina: new Piece('esquina', [0, 0], 11),
      celeste: new Piece('celeste', [1, 2], 12),
      rulo: new Piece('rulo', [2, 3], 13),
      pieza: new Piece('pieza', HOLE, 14),
    };
  }

  protected start(): void {
    this.cam.cut(this.framing('hook', 0));
  }

  private speaking(t: number): number {
    return LINES.findIndex(l => t >= l.at && t < l.at + l.dur);
  }

  private crossed(t: number, mark: number): boolean {
    return this.prevT < mark && t >= mark;
  }

  protected update(t: number, dt: number): void {
    if (this.settling) return;
    const { shot, since } = shotAt(t);
    const li = this.speaking(t), line = li >= 0 ? LINES[li] : null;
    const who = line?.who as Kind | undefined;
    const speaker = who && this.cast[who] ? this.cast[who] : null;
    const hole = cellCenter(...HOLE);

    for (const p of Object.values(this.cast)) {
      Object.assign(p.intent, { lift: 0, tilt: 0, talk: 0, shout: false, shock: 0, happy: 0 });
      const target = speaker && speaker !== p ? speaker.at : hole;
      const d = { x: target.x - p.at.x, y: target.y - p.at.y }, n = Math.hypot(d.x, d.y) || 1;
      p.intent.look = { x: d.x / n, y: d.y / n };
    }
    if (speaker && line) {
      speaker.intent.talk = 1;
      speaker.intent.shout = line.mode === 'shout';
      speaker.intent.lift = line.mode === 'shout' ? 1 : line.mode === 'whisper' ? 0.35 : 0.6;
      speaker.intent.tilt = line.mode === 'whisper' ? -0.12 : 0.05;
      speaker.intent.look = { x: 0, y: 0.3 };
    }
    // line starts: a hop for shouts, a tick for everyone else
    LINES.forEach((l, i) => {
      if (!this.crossed(t, l.at)) return;
      const p = this.cast[l.who as Kind];
      if (p) { p.kick(l.mode === 'shout' ? 7 : 3, l.mode === 'shout' ? 620 : 0); this.cue('tick', { gain: 0.5, pitch: i }); }
      if (l.mode === 'shout') { this.punchV += 9; }
    });
    const { esquina, celeste, rulo, pieza } = this.cast;
    if (shot === 'four') for (const p of [esquina, celeste, rulo]) p.intent.shock = Math.max(p.intent.shock, 0.6);
    if (shot === 'shock' || shot === 'outro') for (const p of [esquina, celeste, rulo, pieza]) { p.intent.shock = shot === 'shock' ? 1 : 0.5; p.intent.lift = Math.max(p.intent.lift, 0.5); }
    if (shot === 'sign') for (const p of [celeste, rulo, pieza]) { p.intent.happy = p === rulo && p.intent.talk ? 0 : 0.9; }
    if (this.crossed(t, MARK.shock)) { for (const p of [esquina, celeste, rulo, pieza]) p.kick(8, 700); this.cue('gasp'); }
    if (this.crossed(t, at(9))) { for (const p of [celeste, rulo, pieza]) p.kick(6, 520); this.emitConfetti(hole, 70); this.cue('yay'); }

    // the last piece: under the sofa, then the flight, then in its slot
    if (t < MARK.fly) {
      const walk = ramp(t, at(7) + 0.2, end(7));
      const x = OX + 400 + walk * 230, floor = FLOOR + walk * 90;
      pieza.scale = 1 + walk * 0.22;
      pieza.face = -1;
      const bob = walk > 0 && walk < 1 ? Math.abs(Math.sin(t * 14)) * 16 : 0;
      pieza.at = { x, y: floor - 90 * pieza.scale - bob };
      pieza.turn = walk > 0 && walk < 1 ? Math.sin(t * 14) * 0.08 : Math.sin(t * 1.7) * 0.03;
      pieza.intent.look = shot === 'sofa2' ? { x: 0.9, y: -0.2 } : { x: 0.4 * Math.sin(t * 2.5), y: -0.3 };
      if (shot === 'sofa1') pieza.intent.shock = 0.3;
      if (walk > 0 && walk < 1 && Math.floor(t * 28 / Math.PI) !== Math.floor((t - dt) * 28 / Math.PI)) this.cue('step', { gain: 0.5 });
    } else if (t < MARK.land) {
      const u = (t - MARK.fly) / (MARK.land - MARK.fly), e = easeInOut(u);
      pieza.at = { x: 540 - Math.sin(u * Math.PI) * 170, y: 2250 + (hole.y - 2250) * (1 - (1 - u) * (1 - u)) };
      pieza.scale = 1 + Math.sin(u * Math.PI) * 0.95;
      pieza.turn = (1 - e) * -2.6;
      pieza.face = -Math.cos(Math.PI * u);
      pieza.name = pieza.face > 0;
      pieza.lit = 0;
    } else {
      pieza.at = { ...hole };
      pieza.scale = 1; pieza.turn = 0; pieza.face = 1; pieza.name = true;
      pieza.lit = MARK.letters.reduce((n, m) => n + Math.max(0, Math.min(1, (t - m) / 0.22)), 0);
      pieza.wave = t > at(9) && t < at(10) ? t : 0;
    }
    if (this.crossed(t, MARK.fly)) this.cue('whoosh', { gain: 1 });
    if (this.crossed(t, MARK.land)) {
      pieza.kick(14); for (const p of [esquina, celeste, rulo]) p.kick(6, 380);
      this.emitConfetti(hole, 90); this.punchV += 14; this.cue('click', { gain: 1 });
    }
    MARK.letters.forEach((m, i) => { if (this.crossed(t, m)) this.cue('ding', { pitch: i }); });
    if (this.crossed(t, at(3) + 0.15)) this.cue('tape');
    for (let i = 0; i < 5; i++) if (this.crossed(t, at(3) + 0.75 + i * 0.2)) this.cue('slot', { pitch: i });
    for (let i = 0; i < 4; i++) if (this.crossed(t, at(4) + 0.02 + i * 0.16)) this.cue('letter', { pitch: i });
    if (this.crossed(t, at(4) + 0.7)) { this.cue('buzz'); this.punchV += 6; }
    if (this.crossed(t, MARK.plan)) { this.cue('sting'); this.punchV += 12; }
    if (this.crossed(t, at(5) + 0.3)) this.cue('glint');
    if (this.crossed(t, at(12))) this.cue('card');

    for (const p of Object.values(this.cast)) p.update(t, dt);
    this.confetti.update(dt);
    this.punchV += (-this.punch * 260 - this.punchV * 16) * dt;
    this.punch += this.punchV * dt;
    if (shot !== this.shot) {
      if (this.shot !== null) this.cue('cut', { gain: SOFA.includes(shot) ? 0.9 : 0.6 });
      this.shot = shot;
    }
    this.since = since;
    this.prevT = t;
  }

  private emitConfetti(at: V, n: number): void {
    this.confetti.emit(at, n, { angle: 0, spread: Math.PI, speed: [300, 1100], life: [0.9, 1.8], size: [10, 20] });
  }

  private framing(shot: Shot, s: number): Framing {
    const shake = (a: number) => Math.sin(s * 37) * a;
    switch (shot) {
      case 'hook': return { x: 450, y: 1070, zoom: 2.1 + 0.55 * Math.exp(-s * 5), handheld: 9, roll: shake(0.012) };
      case 'wide': return { x: 540, y: 960, zoom: 1.0 + s * 0.02, handheld: 3 };
      case 'hole': return { x: 540, y: 1120, zoom: 1.85 + s * 0.05, handheld: 4 };
      case 'measure': return { x: 540, y: 1060, zoom: 2.45 + s * 0.04, handheld: 3 };
      case 'four': return { x: 540, y: 1060, zoom: 2.55, handheld: 10, roll: 0.03 };
      case 'sofa1': return { x: OX + 470, y: 1180, zoom: 1.5 + s * 0.08, handheld: 3 };
      case 'shout': return { x: 400, y: 1130, zoom: 2.1, handheld: 12, roll: -0.04 };
      case 'sofa2': return { x: OX + 560, y: 1230, zoom: 1.45, handheld: 5 };
      case 'fly': return { x: 540, y: 1120, zoom: 1.05, handheld: 4 };
      case 'name': return { x: 540, y: 1040, zoom: 2.75 + s * 0.04, handheld: 3 };
      case 'sign': return { x: 540, y: 1080, zoom: 2.2, handheld: 6 };
      case 'sofa3': return { x: OX + 560 + ramp(s, 0.4, 2.6) * 680, y: 1170, zoom: 1.3 + ramp(s, 2.2, 3.4) * 0.35, handheld: 3 };
      case 'shock': return { x: 540, y: 1000, zoom: 1.22, handheld: 14, roll: shake(0.02) };
      case 'outro': return { x: 540, y: 980, zoom: 1.12, handheld: 3 };
    }
  }

  protected lateUpdate(t: number, dt: number): void {
    const { shot, since } = shotAt(t);
    const f = this.framing(shot, since);
    f.zoom *= 1 + this.punch * 0.02;
    if (this.settling || this.since < dt * 1.5 || since < dt * 1.5) this.cam.cut(f);
    else this.cam.frame(f, dt, t);
  }

  probe() {
    const { shot } = shotAt(this.time);
    const p = this.cast.pieza;
    return { ...super.probe(), shot, zoom: +this.cam.zoom.toFixed(2), pieza: { x: Math.round(p.at.x), y: Math.round(p.at.y), face: +p.face.toFixed(2), lit: +p.lit.toFixed(2) }, speaking: this.speaking(this.time), confetti: this.confetti.list.length };
  }

  // ─── drawing ──────────────────────────────────────────────────────────────

  protected draw(t: number): void {
    const { ctx } = this;
    const { shot, since } = shotAt(t);
    const lens = this.cam.zoom ** -0.55;
    if (SOFA.includes(shot)) this.drawSofa(t, shot, since, lens);
    else this.drawTable(t, shot, since, lens);

    vignette(ctx, [20, 8, 26], 0.5, 0.5);
    if (shot === 'outro') this.drawOutro(t, t - at(12));
    // flashes
    const flash = Math.max(smoothstep(0.18, 0, t - MARK.land) * (t >= MARK.land ? 1 : 0), smoothstep(0.2, 0, t - MARK.plan) * (t >= MARK.plan ? 0.8 : 0));
    if (flash > 0) wash(ctx, t >= MARK.plan ? '#ff3b5c' : '#fff6e0', flash * 0.7, 'screen');
    if (shot !== 'outro') title(ctx, t, ['¡EL PUZLE DE LA PEDIDA', 'LLEVA EL NOMBRE DE', 'OTRA!']);
    progress(ctx, t / this.duration);
    subtitles(ctx, this.subs, LINES, t, shot === 'outro' ? 1560 : 1610);
    grain(ctx, Math.floor(t * 30), 0.06);
    const fade = Math.max(smoothstep(0.25, 0, t), smoothstep(this.duration - 0.6, this.duration, t));
    if (fade > 0) wash(ctx, '#140818', fade);
  }

  private drawTable(t: number, shot: Shot, since: number, lens: number): void {
    const { ctx, paper, cam } = this;
    fillGradient(ctx, [[0, '#3a2218'], [1, '#2a1710']]);
    cam.layer(paper, 1, v => {
      const c = paper.context;
      // walnut table with grain
      c.fillStyle = '#6e4630'; c.fillRect(v.from, v.top, v.to - v.from, v.bottom - v.top);
      c.lineWidth = 3;
      for (let i = 0; i < 70; i++) {
        const y0 = -300 + i * 40 + hash(i) * 20;
        c.strokeStyle = i % 3 ? 'rgba(60,34,22,0.35)' : 'rgba(150,100,70,0.25)';
        c.beginPath();
        for (let x = -400; x <= 1500; x += 40) c.lineTo(x, y0 + Math.sin(x * 0.006 + i) * 18 + Math.sin(x * 0.02 + i * 3) * 5);
        c.stroke();
      }
      // plank joints
      c.strokeStyle = 'rgba(30,15,8,0.6)'; c.lineWidth = 5;
      for (const y of [-180, 1880]) { c.beginPath(); c.moveTo(-400, y); c.lineTo(1500, y); c.stroke(); }
      // lamp pool
      const g = c.createRadialGradient(420, 820, 80, 420, 900, 1250);
      g.addColorStop(0, 'rgba(255,214,150,0.45)'); g.addColorStop(0.6, 'rgba(255,170,90,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0.35)');
      c.fillStyle = g; c.fillRect(v.from, v.top, v.to - v.from, v.bottom - v.top);

      this.drawProps(t, lens);
      // the tray the puzzle is built on
      paper.sheet({ shadow: 18, rim: { color: 'rgba(160,190,255,0.5)', width: 3 * lens } }, () => {
        paper.piece([{ x: BX - 26, y: BY - 26 }, { x: BX + COLS * S + 26, y: BY - 26 }, { x: BX + COLS * S + 26, y: BY + ROWS * S + 26 }, { x: BX - 26, y: BY + ROWS * S + 26 }], '#25304f', { seed: 3, tear: 0.6 });
        paper.inside(() => {
          const g2 = paper.context;
          g2.strokeStyle = 'rgba(140,160,220,0.25)'; g2.lineWidth = 2;
          for (let x = BX; x <= BX + COLS * S; x += 30) { g2.beginPath(); g2.moveTo(x, BY - 20); g2.lineTo(x, BY + ROWS * S + 20); g2.stroke(); }
          for (let y = BY; y <= BY + ROWS * S; y += 30) { g2.beginPath(); g2.moveTo(BX - 20, y); g2.lineTo(BX + COLS * S + 20, y); g2.stroke(); }
        });
      });
      // the finished part of the puzzle, one sheet
      const skip = new Set(['2,2', '0,0', '1,2', '2,3']);
      paper.sheet({ shadow: 6, rim: { color: 'rgba(255,240,220,0.55)', width: 2.2 * lens }, shade: { color: 'rgba(30,10,40,0.25)', width: 6 * lens }, texture: 0.2 }, () => {
        for (let r = 0; r < ROWS; r++) for (let cc = 0; cc < COLS; cc++) {
          if (skip.has(`${cc},${r}`)) continue;
          paper.piece(outline(cc, r), PIC.magenta, { seed: 100 + r * 10 + cc, tear: 0.25 });
        }
        paper.inside(() => {
          const g2 = paper.context;
          drawPicture(g2, t, { name: t >= MARK.land });
          for (const s of seams()) {
            g2.beginPath(); s.forEach((p, i) => (i ? g2.lineTo(p.x, p.y) : g2.moveTo(p.x, p.y)));
            g2.strokeStyle = 'rgba(30,10,40,0.55)'; g2.lineWidth = 3.2 * lens; g2.stroke();
            g2.translate(1.5, 1.5); g2.strokeStyle = 'rgba(255,240,220,0.35)'; g2.lineWidth = 1.6 * lens; g2.stroke(); g2.translate(-1.5, -1.5);
          }
        });
      });
      this.drawHoleMarks(t, shot, since, lens);
      // the cast, lowest first
      const order = [this.cast.esquina, this.cast.celeste, this.cast.rulo, this.cast.pieza].sort((a, b) => a.height - b.height);
      for (const p of order) {
        if (p.kind === 'pieza' && t < MARK.fly) continue;
        p.draw(paper, t, lens);
      }
      this.drawOverlays(t, shot, since, lens);
      // confetti: little puzzle bits flipping
      const cols = ['#42d6f5', '#ff9d3d', '#c58cff', '#ff5c8a', '#ffe45c', '#fff7ea'];
      this.confetti.draw((p, u) => {
        c.save(); c.translate(p.x, p.y); c.rotate(p.seed * 20 + u * 9);
        c.scale(Math.cos(u * 14 + p.seed * 9), 1);
        c.globalAlpha = 1 - smoothstep(0.7, 1, u);
        c.fillStyle = cols[Math.floor(p.seed * cols.length)];
        c.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.8);
        c.beginPath(); c.arc(p.size / 2, 0, p.size * 0.22, 0, Math.PI * 2); c.fill();
        c.restore();
      });
    });
  }

  private drawProps(t: number, lens: number): void {
    const { paper } = this;
    const c = paper.context;
    // the empty box lid: «1000 PIEZAS · PERSONALIZADO»
    c.save(); c.translate(300, 470); c.rotate(-0.07);
    paper.sheet({ shadow: 14, rim: { color: 'rgba(255,240,220,0.7)', width: 3 * lens }, shade: { color: 'rgba(40,20,20,0.3)', width: 8 * lens } }, () => {
      paper.piece([{ x: -200, y: -115 }, { x: 200, y: -115 }, { x: 200, y: 115 }, { x: -200, y: 115 }], '#f4ead8', { seed: 41, tear: 0.5 });
      paper.inside(() => {
        const g = paper.context;
        g.save(); g.beginPath(); g.rect(-180, -98, 230, 150); g.clip();
        g.translate(-180, -98); g.scale(230 / (COLS * S), 150 / (ROWS * S)); g.translate(-BX, -BY);
        drawPicture(g, t, { name: true, lit: 0 });
        g.restore();
        g.strokeStyle = '#1a0c22'; g.lineWidth = 4; g.strokeRect(-180, -98, 230, 150);
        g.fillStyle = '#1a0c22'; g.textAlign = 'center';
        g.font = '900 46px "Archivo Black"'; g.fillText('1000', 125, -38);
        g.font = '900 24px "Archivo Black"'; g.fillText('PIEZAS', 125, -8);
        g.fillStyle = '#e0407a'; g.font = '900 17px "Archivo Black"'; g.fillText('PERSONALIZADO', 125, 26);
        g.fillStyle = '#1a0c22'; g.font = '900 20px "Archivo Black"'; g.fillText('PARA SARA · DE MARCOS', -55, 88);
      });
    });
    c.restore();
    // the ring box, open
    c.save(); c.translate(830, 470); c.rotate(0.12);
    paper.sheet({ shadow: 16, rim: { color: 'rgba(255,200,210,0.6)', width: 3 * lens }, shade: { color: 'rgba(30,0,10,0.45)', width: 10 * lens } }, () => {
      paper.piece([{ x: -95, y: -40 }, { x: 95, y: -40 }, { x: 95, y: 80 }, { x: -95, y: 80 }], '#a3183a', { seed: 51, tear: 0.6 });
      paper.piece([{ x: -95, y: -130 }, { x: 95, y: -130 }, { x: 92, y: -42 }, { x: -92, y: -42 }], '#7a0f2a', { seed: 52, tear: 0.6 });
      paper.inside(() => {
        const g = paper.context;
        g.fillStyle = '#5c0a20'; g.fillRect(-80, -120, 160, 72);
        g.fillStyle = '#3e0616'; g.fillRect(-70, -12, 140, 70);
        g.beginPath(); g.ellipse(0, 18, 34, 20, 0, 0, Math.PI * 2); g.strokeStyle = '#ffd45a'; g.lineWidth = 9; g.stroke();
        g.beginPath(); g.moveTo(0, -20); g.lineTo(14, -2); g.lineTo(0, 8); g.lineTo(-14, -2); g.closePath(); g.fillStyle = '#e8fbff'; g.fill();
      });
    });
    const tw = 0.5 + 0.5 * Math.sin(t * 5);
    c.fillStyle = `rgba(255,255,255,${0.5 + tw * 0.5})`;
    star(c, 24, -30, 8 + tw * 10);
    c.restore();
    // a mug
    c.save(); c.translate(160, 1510);
    paper.sheet({ shadow: 14, rim: { color: 'rgba(255,255,255,0.7)', width: 3 * lens } }, () => {
      paper.piece(circleP(0, 0, 80), '#efe6d6', { seed: 61, tear: 0.4 });
      paper.piece([{ x: 70, y: -22 }, { x: 122, y: -26 }, { x: 122, y: 26 }, { x: 70, y: 22 }], '#efe6d6', { seed: 62, tear: 0.4 });
      paper.inside(() => {
        const g = paper.context;
        g.beginPath(); g.arc(0, 0, 62, 0, Math.PI * 2); g.fillStyle = '#4a2a18'; g.fill();
        g.beginPath(); g.ellipse(-16, -18, 24, 12, -0.5, 0, Math.PI * 2); g.fillStyle = 'rgba(255,220,180,0.3)'; g.fill();
        g.fillStyle = '#e0407a'; heart(g, 0, 90, 0); g.fill();
      });
    });
    c.restore();
  }

  /** The empty slot: its outline, the measuring tape, the five slots and the letters that don't fit. */
  private drawHoleMarks(t: number, shot: Shot, since: number, lens: number): void {
    const c = this.paper.context, hole = cellCenter(...HOLE);
    if (t >= MARK.land) return;
    const poly = outline(...HOLE);
    c.save();
    c.beginPath(); poly.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.closePath();
    c.fillStyle = 'rgba(8,10,25,0.35)'; c.fill();
    c.setLineDash([14 * lens, 10 * lens]); c.lineDashOffset = -t * 40;
    c.strokeStyle = `rgba(255,228,92,${0.55 + 0.45 * Math.sin(t * 8)})`; c.lineWidth = 5 * lens; c.stroke();
    c.setLineDash([]);
    c.restore();
    const measuring = shot === 'measure' || shot === 'four';
    if (!measuring) return;
    const u = shot === 'measure' ? since : since + (at(4) - at(3));
    // tape
    const tape = easeInOut(Math.min(1, u / 0.55));
    c.save();
    c.beginPath(); c.rect(hole.x - 120, hole.y - 92, 240 * tape, 46); c.clip();
    c.fillStyle = '#ffd43b'; c.fillRect(hole.x - 120, hole.y - 92, 240, 46);
    c.strokeStyle = '#1a0c22'; c.lineWidth = 3;
    c.strokeRect(hole.x - 120, hole.y - 92, 240, 46);
    for (let i = 0; i <= 24; i++) { const x = hole.x - 120 + i * 10; c.beginPath(); c.moveTo(x, hole.y - 92); c.lineTo(x, hole.y - 92 + (i % 5 ? 10 : 20)); c.stroke(); }
    c.fillStyle = '#1a0c22'; c.font = '900 16px "Archivo Black"'; c.textAlign = 'center';
    for (let i = 0; i <= 4; i++) c.fillText(String(i * 5), hole.x - 120 + i * 50 + 2, hole.y - 52);
    c.restore();
    // five slots
    const slotX = (i: number) => hole.x - 72 + i * 36, slotY = hole.y + 34;
    for (let i = 0; i < 5; i++) {
      const on = overshoot(Math.min(1, Math.max(0, (u - 0.75 - i * 0.2) / 0.25)));
      if (on <= 0) continue;
      const red = shot === 'four' && i === 4 && since > 0.7;
      c.save(); c.translate(slotX(i), slotY); c.scale(on, on);
      c.fillStyle = red ? (Math.sin(t * 30) > 0 ? '#ff2d4d' : '#ffd0d8') : '#fff7ea';
      c.fillRect(-14, 0, 28, 7);
      c.fillStyle = red ? '#ff2d4d' : '#ffe45c'; c.font = '900 20px "Archivo Black"'; c.textAlign = 'center';
      c.strokeStyle = '#1a0c22'; c.lineWidth = 5; c.strokeText(String(i + 1), 0, -50); c.fillText(String(i + 1), 0, -50);
      c.restore();
    }
    if (shot === 'four') {
      'SARA'.split('').forEach((ch, i) => {
        const d = Math.max(0, Math.min(1, (since - 0.02 - i * 0.16) / 0.22));
        if (d <= 0) return;
        c.save(); c.translate(slotX(i), slotY - 8 - (1 - d) * 160); c.scale(1 + (1 - d) * 0.8, 1 + (1 - d) * 0.8);
        c.font = '900 38px "Archivo Black"'; c.textAlign = 'center'; c.lineJoin = 'round';
        c.strokeStyle = '#1a0c22'; c.lineWidth = 9; c.strokeText(ch, 0, 0); c.fillStyle = '#ff5c8a'; c.fillText(ch, 0, 0);
        c.restore();
      });
      if (since > 0.7) stamp(c, { x: hole.x + 120, y: hole.y - 40 }, '¡SOLO 4!', '#ff2d4d', -0.18, overshoot(Math.min(1, (since - 0.7) / 0.25)), 40);
    }
  }

  private drawOverlays(_t: number, shot: Shot, since: number, lens: number): void {
    const c = this.paper.context, hole = cellCenter(...HOLE);
    if (shot === 'hook') stamp(c, { x: hole.x + 20, y: hole.y - 10 }, '¿OTRA?', '#ff2d4d', -0.2, overshoot(Math.min(1, (since - 0.05) / 0.3)), 62);
    if (shot === 'sign') {
      // circle the question mark
      c.save(); c.font = NAME_FONT;
      const letters = ['S', 'A', 'R', 'A', '?'], ws = letters.map(l => c.measureText(l).width + 2), total = ws.reduce((a, b) => a + b, 0);
      const qx = NAME_AT.x - total / 2 + ws.slice(0, 4).reduce((a, b) => a + b, 0) + ws[4] / 2, qy = NAME_AT.y - 13;
      const u = Math.min(1, since / 0.45);
      c.beginPath();
      for (let i = 0; i <= 40 * u; i++) { const a = -1.2 + (i / 40) * Math.PI * 2.2; const r = 34 + Math.sin(i * 0.7) * 2; c.lineTo(qx + Math.cos(a) * r, qy + Math.sin(a) * r * 1.15); }
      c.strokeStyle = '#ffe45c'; c.lineWidth = 7 * lens + 2; c.lineCap = 'round'; c.stroke();
      c.restore();
      stamp(c, { x: qx + 70, y: qy - 92 }, '¡5ª = ?!', '#ffe45c', 0.12, overshoot(Math.min(1, (since - 0.25) / 0.3)), 34, '#1a0c22');
    }
    if (shot === 'shock') stamp(c, { x: 540, y: 960 }, 'PLAN B', '#ff2d4d', -0.14, overshoot(Math.min(1, since / 0.25)), 120);
    void LINE_FONT;
  }

  private drawSofa(t: number, shot: Shot, since: number, lens: number): void {
    const { ctx, paper, cam } = this;
    fillGradient(ctx, [[0, '#1b1628'], [1, '#120e1c']]);
    cam.layer(paper, 1, v => {
      const c = paper.context;
      // back wall in the dark, then the floor receding toward the camera
      c.fillStyle = '#231c33'; c.fillRect(v.from, v.top, v.to - v.from, 1250 - v.top);
      c.fillStyle = '#2e2440'; c.fillRect(v.from, 1195, v.to - v.from, 55);
      const fl = c.createLinearGradient(0, 1250, 0, 2100);
      fl.addColorStop(0, '#4a3022'); fl.addColorStop(0.35, '#8a5a3a'); fl.addColorStop(1, '#b77a4c');
      c.fillStyle = fl; c.fillRect(v.from, 1250, v.to - v.from, v.bottom - 1250);
      c.strokeStyle = 'rgba(40,20,10,0.5)'; c.lineWidth = 3;
      for (let i = 0; i < 12; i++) { const y = 1250 + (i * i) * 7 + i * 8; c.beginPath(); c.moveTo(v.from, y); c.lineTo(v.to, y); c.stroke(); }
      for (let i = -14; i <= 14; i++) { c.beginPath(); c.moveTo(OX + 540 + i * 90, 1250); c.lineTo(OX + 540 + i * 330, 2200); c.stroke(); }
      // dust, coin, a popcorn, a hair tie
      this.drawJunk(t, lens);
      // the second box, leaning on the wall
      this.drawBox(t, lens);
      // the piece (while it is still here)
      if (t < MARK.fly) this.cast.pieza.draw(paper, t, lens);
      // the dark under the sofa, with its lights
      const p = this.cast.pieza.at;
      const lights = shot === 'sofa3' ? [] : [{ at: { x: p.x, y: p.y - 10 }, radius: 330, strength: shot === 'sofa2' ? 0.75 : 0.55, core: 0.25 }];
      if (shot === 'sofa2') lights.push({ at: { x: OX + 900, y: 1500 }, radius: 700, strength: 0.9, core: 0.3 });
      if (shot === 'sofa3') {
        const u = ramp(since, 0.3, 2.4);
        lights.push({ at: { x: OX + 380 + u * 900, y: 1180 }, radius: 300 + u * 60, strength: 0.95, core: 0.35 });
      }
      darkness(paper, v, { rgb: '12, 8, 22', alpha: 0.86, lights, region: [{ x: v.from, y: v.top }, { x: v.to, y: v.top }, { x: v.to, y: 1500 }, { x: v.from, y: 1500 }] });
      const fade = c.createLinearGradient(0, 1380, 0, 1620);
      fade.addColorStop(0, 'rgba(12,8,22,0.55)'); fade.addColorStop(1, 'rgba(12,8,22,0)');
      c.fillStyle = fade; c.fillRect(v.from, 1380, v.to - v.from, 240);
      // motes in the air
      for (let i = 0; i < 46; i++) {
        const x = OX + hash(i) * 1100 + Math.sin(t * 0.4 + i) * 30, y = 900 + hash(i + 7) * 520 + Math.sin(t * 0.7 + i * 2) * 20;
        let lit = 0.12;
        for (const l of lights) lit = Math.max(lit, 1 - Math.hypot(x - l.at.x, y - l.at.y) / l.radius);
        c.fillStyle = `rgba(255,236,200,${Math.max(0, lit) * 0.7})`;
        c.beginPath(); c.arc(x, y, 2 + hash(i + 3) * 3, 0, Math.PI * 2); c.fill();
      }
      // the sofa: front skirt with tassels and two wooden legs (drawn over the dark)
      paper.sheet({ shadow: 20, rim: { color: 'rgba(255,220,140,0.45)', width: 3 * lens }, shade: { color: 'rgba(40,20,0,0.5)', width: 14 * lens } }, () => {
        const skirt: V[] = [{ x: v.from - 50, y: v.top - 50 }, { x: v.to + 50, y: v.top - 50 }, { x: v.to + 50, y: 860 }];
        for (let x = v.to + 50; x >= v.from - 50; x -= 45) skirt.push({ x, y: 860 + Math.sin(x * 0.07) * 4 + 22 * (Math.floor((x - OX) / 45) % 2 ? 1 : 0.6) });
        paper.piece(skirt, '#c9962e', { seed: 71, tear: 1.2 });
        paper.inside(() => {
          const g = paper.context;
          g.fillStyle = 'rgba(90,50,10,0.35)';
          for (let x = OX - 700; x < OX + 1800; x += 60) g.fillRect(x, v.top - 50, 6, 940);
          g.fillStyle = 'rgba(255,230,160,0.2)'; g.fillRect(v.from - 50, 780, v.to - v.from + 100, 12);
        });
      });
      for (const lx of [OX + 70, OX + 1620]) {
        paper.sheet({ shadow: 10, rim: { color: 'rgba(255,220,160,0.5)', width: 2.5 * lens } }, () => {
          paper.piece([{ x: lx - 34, y: 880 }, { x: lx + 34, y: 880 }, { x: lx + 14, y: 1262 }, { x: lx - 14, y: 1262 }], '#5b3a22', { seed: lx, tear: 0.5 });
        });
      }
    });
  }

  private drawJunk(t: number, lens: number): void {
    const { paper } = this;
    const c = paper.context;
    for (const [x, y, r, s] of [[OX + 170, 1300, 46, 1], [OX + 610, 1268, 34, 2], [OX + 300, 1350, 28, 3], [OX + 980, 1300, 40, 4]] as const) {
      paper.sheet({ shadow: 6, rim: { color: 'rgba(230,220,255,0.4)', width: 2 * lens }, texture: 0.5 }, () => {
        const pts: V[] = [];
        for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; const rr = r * (i % 2 ? 0.78 : 1.08) * (1 + Math.sin(t * 1.2 + i + s) * 0.03); pts.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr * 0.75 }); }
        paper.piece(pts, '#7c7488', { seed: 80 + s, tear: 3 });
      });
    }
    // a coin and a popcorn
    c.save(); c.translate(OX + 250, 1400);
    paper.sheet({ shadow: 5, rim: { color: 'rgba(255,240,180,0.7)', width: 2 * lens } }, () => {
      paper.piece(circleP(0, 0, 30, 0.35), '#d8a93a', { seed: 91, tear: 0.3 });
      paper.inside(() => { const g = paper.context; g.strokeStyle = '#8a6418'; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, 20, 7, 0, 0, Math.PI * 2); g.stroke(); });
    });
    c.restore();
    c.save(); c.translate(OX + 860, 1380);
    paper.sheet({ shadow: 5 }, () => {
      paper.blob([{ x: -22, y: -6 }, { x: -8, y: -24 }, { x: 14, y: -18 }, { x: 24, y: 2 }, { x: 8, y: 18 }, { x: -16, y: 14 }], '#fff2c8', { seed: 92, tear: 1.5 });
    });
    c.restore();
  }

  private drawBox(t: number, lens: number): void {
    const { paper } = this;
    const c = paper.context;
    c.save(); c.translate(OX + 1280, 1120); c.rotate(0.06);
    paper.sheet({ shadow: 14, rim: { color: 'rgba(255,240,220,0.6)', width: 3 * lens }, shade: { color: 'rgba(30,10,30,0.4)', width: 10 * lens } }, () => {
      paper.piece([{ x: -160, y: -140 }, { x: 160, y: -140 }, { x: 160, y: 140 }, { x: -160, y: 140 }], '#f4ead8', { seed: 95, tear: 0.5 });
      paper.inside(() => {
        const g = paper.context;
        g.save(); g.beginPath(); g.rect(-145, -125, 290, 190); g.clip();
        g.translate(-145, -125); g.scale(290 / (COLS * S), 190 / (ROWS * S)); g.translate(-BX, -BY);
        drawPicture(g, t, { name: false });
        g.restore();
        g.strokeStyle = '#1a0c22'; g.lineWidth = 4; g.strokeRect(-145, -125, 290, 190);
        g.fillStyle = '#1a0c22'; g.textAlign = 'center'; g.font = '900 30px "Archivo Black"';
        g.fillText('1000 PIEZAS', 0, 108);
      });
    });
    // the sticky note: «PLAN B: LAURA»
    const slam = t >= MARK.plan ? overshoot(Math.min(1, (t - MARK.plan) / 0.25)) : 1;
    const big = t >= MARK.plan ? 1 + (1 - Math.min(1, (t - MARK.plan) / 0.4)) * 0.25 : 1;
    c.save(); c.translate(40, -20); c.rotate(-0.13); c.scale(big * (0.9 + 0.1 * slam), big * (0.9 + 0.1 * slam));
    paper.sheet({ shadow: 8, rim: { color: 'rgba(255,255,220,0.8)', width: 2 * lens } }, () => {
      paper.piece([{ x: -110, y: -86 }, { x: 110, y: -86 }, { x: 114, y: 80 }, { x: -108, y: 92 }], '#ffe45c', { seed: 97, tear: 0.8 });
      paper.inside(() => {
        const g = paper.context;
        g.fillStyle = 'rgba(200,160,0,0.35)'; g.fillRect(-110, -86, 220, 22);
        g.fillStyle = '#d11f3d'; g.textAlign = 'center'; g.font = '900 44px "Archivo Black"';
        g.fillText('PLAN B:', 0, -8);
        g.font = '900 52px "Archivo Black"'; g.fillText('LAURA', 0, 56);
        g.strokeStyle = '#d11f3d'; g.lineWidth = 5; g.beginPath(); g.moveTo(-84, 70); g.quadraticCurveTo(0, 82, 88, 66); g.stroke();
      });
    });
    c.restore();
    c.restore();
  }

  private drawOutro(t: number, s: number): void {
    const { ctx } = this;
    ctx.save();
    screenSpace(ctx);
    ctx.fillStyle = `rgba(20,8,26,${Math.min(0.55, s * 1.5)})`; ctx.fillRect(0, 0, W, H);
    const drop = overshoot(Math.min(1, s / 0.5));
    ctx.translate(540, 700 - (1 - drop) * 900); ctx.rotate(-0.03 + Math.sin(t * 1.4) * 0.01);
    const p = puzzleChip(ctx, -460, -330, 920, 660, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.translate(0, 18); ctx.fill(p); ctx.translate(0, -18);
    ctx.fillStyle = '#fff3dc'; ctx.fill(p); ctx.strokeStyle = '#1a0c22'; ctx.lineWidth = 9; ctx.stroke(p);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#1a0c22';
    ctx.font = '900 70px "Archivo Black"'; ctx.fillText('¿LE DIRÍAS', 0, -230); ctx.fillText('QUE SÍ?', 0, -150);
    const opt = (y: number, txt: string, col: string, k: number) => {
      const a = overshoot(Math.min(1, Math.max(0, (s - 0.4 - k * 0.25) / 0.35)));
      ctx.save(); ctx.translate(0, y); ctx.scale(a, a);
      const chip = puzzleChip(ctx, -330, -58, 660, 116, k ? -1 : 1);
      ctx.fillStyle = col; ctx.fill(chip); ctx.strokeStyle = '#1a0c22'; ctx.lineWidth = 7; ctx.stroke(chip);
      ctx.fillStyle = '#1a0c22'; ctx.font = '900 60px "Archivo Black"'; ctx.fillText(txt, 0, 4); ctx.restore();
    };
    opt(0, 'SÍ, SARA', '#ff5c8a', 0);
    opt(150, 'PLAN B', '#ffe45c', 1);
    ctx.font = '900 40px "Archivo Black"'; ctx.fillStyle = '#e0407a';
    ctx.fillText('COMENTA ↓', 0, 265 + Math.sin(t * 6) * 6);
    ctx.restore();
  }

  soundtrack(sampleRate: number): Stereo | null {
    return pieceSoundtrack(this, sampleRate, {
      lines: LINES, mark: MARK, sofa: [at(5), end(7)], dark: [at(10), at(12)], outro: at(12), silence: [end(7), MARK.land],
    });
  }
}

function circleP(x: number, y: number, r: number, squash = 1): V[] {
  const out: V[] = [];
  for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; out.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * squash }); }
  return out;
}

function star(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, rr = i % 2 ? r * 0.25 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  c.closePath(); c.fill();
}

/** A rubber stamp: bold word in a rough frame, slammed on with `k` (0…1+). */
function stamp(c: CanvasRenderingContext2D, at: V, text: string, color: string, angle: number, k: number, size: number, ink = '#fff7ea'): void {
  if (k <= 0) return;
  c.save();
  c.translate(at.x, at.y); c.rotate(angle);
  const sc = 1 + (1 - Math.min(1, k)) * 1.5; c.scale(sc * k, sc * k);
  c.font = `900 ${size}px "Archivo Black"`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const w = c.measureText(text).width + size * 0.7, h = size * 1.45;
  c.fillStyle = 'rgba(20,8,26,0.45)'; c.fillRect(-w / 2 + 6, -h / 2 + 8, w, h);
  c.fillStyle = color; c.fillRect(-w / 2, -h / 2, w, h);
  c.strokeStyle = '#1a0c22'; c.lineWidth = size * 0.09; c.strokeRect(-w / 2, -h / 2, w, h);
  c.strokeStyle = ink; c.lineWidth = size * 0.05; c.strokeRect(-w / 2 + size * 0.14, -h / 2 + size * 0.14, w - size * 0.28, h - size * 0.28);
  c.lineJoin = 'round'; c.strokeStyle = ink === '#1a0c22' ? '#fff7ea' : '#1a0c22'; c.lineWidth = size * 0.16; c.strokeText(text, 0, size * 0.04);
  c.fillStyle = ink; c.fillText(text, 0, size * 0.04);
  c.restore();
}

export { WHO };
