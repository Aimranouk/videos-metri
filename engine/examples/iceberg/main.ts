import {
  Camera, Leap, Mixer, Particles, Stage, clamp, drawSnow, envelope, hash, instrument, keys, layoutLetters, noise1, note, ramp,
  type Stereo, type V, type View, voice,
} from '../../src';
import { Penguin } from './Penguin';
import T from './timings.json';

const W = 1080, H = 1920;
const L = T.lines;
const at = (i: number): number => L[i].at;
const end = (i: number): number => L[i].at + L[i].dur;
const DUR = T.duration;

const FONT_SUB = '"Open Sans", "DejaVu Sans", sans-serif';
const FONT_SCRIPT = '"TeX Gyre Chorus", "URW Chancery L", cursive';
const FONT_VHS = '"DejaVu Sans Mono", monospace';

const NAMES: Record<string, { label: string; mesa: string; color: string }> = {
  chari: { label: 'Chari', mesa: 'Mesa 7 · la ex', color: '#f2b705' },
  pura: { label: 'Tía Pura', mesa: 'Mesa 1 · familia', color: '#7fa6d8' },
  nieves: { label: 'Nieves', mesa: 'La novia', color: '#ff7aa8' },
  fede: { label: 'Fede', mesa: 'El novio', color: '#d8243f' },
  ernesto: { label: 'Don Ernesto', mesa: 'Oficia la boda', color: '#f6b52c' },
  narrador: { label: 'Narrador', mesa: 'Vídeo de boda', color: '#b9a6ff' },
};

type Shot = { id: number; f: { x: number; y: number; zoom: number }; hand?: number };

export class IcebergScene extends Stage {
  private readonly cam = new Camera(540, { width: W, height: H, stiffness: 9, damping: 6, handheld: 2.5 });
  private readonly cast: Penguin[] = [];
  private readonly chari: Penguin;
  private readonly pura: Penguin;
  private readonly marido: Penguin;
  private readonly nieves: Penguin;
  private readonly fede: Penguin;
  private readonly ernesto: Penguin;
  private readonly guests: Penguin[] = [];
  private readonly fbA: Penguin[];
  private readonly fbB: Penguin[];
  private shot = -1;
  private shotAt = 0;
  private pebble: V = { x: 540, y: 1098 };
  private pebbleLeap: Leap | null = null;
  private pebbleFlight = 0;
  private pebbleHeld = false;
  private readonly sparks = new Particles({ seed: 7, gravity: 260, drag: 0.6 });
  private readonly hearts = new Particles({ seed: 9, gravity: -90, drag: 0.4 });
  private chariHopped = false;
  private lastT = 0;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: DUR, width: W, height: H, preroll: 0.6 });
    this.paper.light = { x: 0.55, y: 0.8 };
    this.ernesto = this.add(new Penguin('ernesto', 'emperor', { x: 540, y: 1060 }, 400, 1, { whiteBrows: true, glasses: true }));
    // background guests
    const g = (x: number, y: number, h: number, k: Penguin['look']['kind'], s: number, ex: Record<string, boolean> = {}): void => {
      const p = new Penguin('g' + s, k, { x, y }, h, s, ex); this.guests.push(p);
    };
    g(95, 962, 110, 'adelie', 21); g(205, 958, 104, 'gentoo', 22); g(860, 960, 108, 'chinstrap', 23); g(975, 962, 112, 'little', 24, { hat: true });
    g(40, 1000, 130, 'gentoo', 25, { bowtie: true }); g(160, 1004, 126, 'little', 26, { pearls: true }); g(255, 1010, 122, 'adelie', 27);
    g(830, 1004, 128, 'adelie', 28, { bowtie: true }); g(935, 1008, 130, 'gentoo', 29, { pearls: true }); g(1045, 1000, 124, 'chinstrap', 30);
    this.nieves = this.add(new Penguin('nieves', 'gentoo', { x: 365, y: 1095 }, 300, 2, { veil: true, crown: true }));
    this.fede = this.add(new Penguin('fede', 'chinstrap', { x: 715, y: 1095 }, 312, 3, { bowtie: true }));
    this.marido = this.add(new Penguin('marido', 'adelie', { x: 318, y: 1322 }, 236, 4, { bowler: true, glasses: false }));
    this.pura = this.add(new Penguin('pura', 'little', { x: 148, y: 1335 }, 222, 5, { hat: true, pearls: true }));
    this.chari = this.add(new Penguin('chari', 'rockhopper', { x: 935, y: 1315 }, 236, 6));
    // flashbacks: Fede → Chari on the iceberg; Nieves → Fede in the snow
    this.fbA = [new Penguin('fbFede', 'chinstrap', { x: -70, y: 120 }, 190, 41), new Penguin('fbChari', 'rockhopper', { x: 80, y: 120 }, 170, 42)];
    this.fbB = [new Penguin('fbNieves', 'gentoo', { x: -75, y: 120 }, 180, 43), new Penguin('fbFede2', 'chinstrap', { x: 80, y: 120 }, 190, 44)];
  }

  private add(p: Penguin): Penguin { this.cast.push(p); return p; }

  private speaking(name: string, t: number): number {
    for (const l of L) if (l.who === name && t >= l.at - 0.02 && t <= l.at + l.dur) return 1;
    return 0;
  }

  private lineAt(t: number): number {
    let k = -1;
    for (let i = 0; i < L.length; i++) if (t >= L[i].at - 0.05) k = i;
    return k;
  }

  /** Framing that puts a penguin's head at screen height `sy`. */
  private cu(p: Penguin, zoom: number, sy = 760, dx = 0): Shot['f'] {
    const hx = p.root.x, hy = p.root.y - 0.74 * p.H;
    return { x: hx + dx, y: hy + (H / 2 - sy) / zoom, zoom };
  }

  private wide(zoom: number, cx = 540, cy = 1010): Shot['f'] { return { x: cx, y: cy, zoom }; }

  private pickShot(t: number): Shot {
    if (t < at(1)) return { id: 0, f: this.cu(this.chari, 1.75 + 0.15 * ramp(t, 0, 0.5), 860, -40), hand: 9 };
    if (t < at(2)) {
      const u = ramp(t, at(1) + 0.3, end(1));
      return { id: 1, f: this.wide(1 + 0.32 * u, 540, 1010 + 70 * u) };
    }
    if (t < at(3)) return { id: 2, f: this.cu(this.pura, 2.15 + 0.08 * ramp(t, at(2), end(2)), 820, 40) };
    if (t < at(4)) return { id: 3, f: this.cu(this.chari, 1.45, 1060, -80) };
    if (t < at(5)) return { id: 4, f: this.cu(this.nieves, 2.2, 820), hand: 8 };
    if (t < at(6)) return { id: 5, f: this.cu(this.fede, 2.2, 820) };
    if (t < at(7)) return { id: 6, f: { ...this.wide(1.55, 540, 960), y: 860 + (H / 2 - 900) / 1.55 } };
    if (t < at(8)) return { id: 7, f: this.wide(0.98, 540, 1020), hand: 6 };
    if (t < at(9)) return { id: 8, f: this.cu(this.ernesto, 1.6, 860) };
    if (t < at(9) + 1.25) return { id: 9, f: this.cu(this.ernesto, 2.3, 800) };
    if (t < at(10)) {
      const tip = this.pebble;
      return { id: 10, f: { x: tip.x, y: tip.y + (H / 2 - 720) / 4, zoom: 4 } };
    }
    if (t < at(11)) return { id: 11, f: { x: 245, y: 1120 + (H / 2 - 820) / 1.85, zoom: 1.85 } };
    const u = ramp(t, at(11), DUR);
    return { id: 12, f: this.wide(1.02 - 0.06 * u, 540, 1000) };
  }

  protected start(): void {
    const s = this.pickShot(0);
    this.cam.cut(s.f);
    this.shot = s.id;
  }

  protected update(t: number, dt: number): void {
    // intents
    for (const p of [...this.cast, ...this.guests]) Object.assign(p.intent, { look: null, talk: 0, mood: 'neutral', flap: 0, flapBoth: false, tilt: 0, turn: 0, shake: 0, crouch: 0 });
    const k = this.lineAt(t);
    const { chari, pura, marido, nieves, fede, ernesto } = this;
    const head = (p: Penguin): V => p.headPos();
    const all = [...this.cast, ...this.guests];
    // default: everyone watches the couple, the couple looks at each other
    for (const p of all) p.intent.look = head(ernesto);
    nieves.intent.look = head(fede); fede.intent.look = head(nieves);
    ernesto.intent.look = { x: 540, y: 1300 };
    nieves.intent.mood = 'happy'; fede.intent.mood = 'happy';
    for (const p of [...this.cast]) p.intent.talk = this.speaking(p.name, t);

    // the hook: Chari leaps onto the bench
    if (!this.settling && !this.chariHopped && t > 0.02) { this.chariHopped = true; chari.hop({ x: 935, y: 1315 }, 120); }
    if (k <= 0 || k === 3 || k === 7) {
      chari.intent.mood = k === 3 ? 'angry' : 'angry'; chari.intent.flap = 1; chari.intent.flapBoth = k !== 3; chari.intent.look = { x: 540, y: 900 };
      if (k <= 0) chari.intent.shake = 1;
      for (const p of all) if (p !== chari) { p.intent.look = head(chari); p.intent.mood = 'shock'; p.intent.turn = 0.6; }
      ernesto.intent.mood = 'shock';
    }
    if (k === 1) {
      for (const p of all) p.intent.look = { x: 540, y: 1100 };
      chari.intent.mood = 'angry'; chari.intent.look = head(fede);
      nieves.intent.mood = 'neutral'; fede.intent.mood = 'sweat';
    }
    if (k === 2) {
      pura.intent.mood = 'sly'; pura.intent.look = head(marido); pura.intent.turn = 0.7; pura.intent.flap = 0.55; pura.intent.tilt = 0.08;
      marido.intent.look = head(pura); marido.intent.turn = -0.6; marido.intent.mood = 'shock';
      fede.intent.mood = 'sweat';
    }
    if (k === 3) { chari.intent.turn = -0.5; chari.intent.look = head(fede); fede.intent.mood = 'sweat'; nieves.intent.look = head(fede); nieves.intent.mood = 'shock'; }
    if (k === 4) { nieves.intent.mood = 'angry'; nieves.intent.flap = 1; nieves.intent.flapBoth = true; nieves.intent.shake = 1; nieves.intent.turn = 0.5; nieves.intent.look = head(fede); fede.intent.mood = 'shock'; fede.intent.crouch = 0.6; }
    if (k === 5) { fede.intent.mood = 'sweat'; fede.intent.flap = 0.7; fede.intent.flapBoth = true; fede.intent.turn = -0.5; fede.intent.look = head(nieves); nieves.intent.mood = 'angry'; }
    if (k === 6) {
      nieves.intent.mood = 'smug'; nieves.intent.turn = 0.35; nieves.intent.look = { x: 540, y: 600 }; nieves.intent.flap = 0.3;
      fede.intent.mood = t > at(6) + 2.2 ? 'shock' : 'sweat'; fede.intent.look = head(nieves); fede.intent.turn = -0.6;
      chari.intent.mood = 'shock';
    }
    if (k === 7) { nieves.intent.mood = 'smug'; fede.intent.mood = 'sweat'; for (const p of this.guests) p.intent.mood = 'shock'; }
    if (k === 8) {
      ernesto.intent.flap = t > at(8) + 0.3 ? 0.55 : 0; ernesto.intent.look = this.pebble; ernesto.intent.mood = 'neutral'; ernesto.intent.tilt = -0.05;
      for (const p of all) if (p !== ernesto) p.intent.look = this.pebble;
    }
    if (k === 9) {
      ernesto.intent.flap = 0.55; ernesto.intent.look = this.pebble; ernesto.intent.mood = t > at(9) + 1.2 ? 'blush' : 'neutral';
      if (t > at(9) + 2.4) { ernesto.intent.look = head(pura); }
      for (const p of all) if (p !== ernesto) p.intent.look = this.pebble;
    }
    if (k === 10) {
      ernesto.intent.flap = 0.55; ernesto.intent.mood = 'blush'; ernesto.intent.look = head(pura);
      pura.intent.mood = 'blush'; pura.intent.turn = 0.55; pura.intent.look = head(ernesto); pura.intent.flap = 0.5; pura.intent.tilt = -0.1;
      marido.intent.mood = 'angry'; marido.intent.look = head(pura); marido.intent.turn = -0.7; marido.intent.shake = 0.4;
      for (const p of all) if (p !== pura && p !== marido && p !== ernesto) { p.intent.look = head(pura); p.intent.mood = 'shock'; }
    }
    if (k === 11) {
      ernesto.intent.flap = 0.55; ernesto.intent.mood = 'sweat';
      pura.intent.mood = 'blush'; marido.intent.mood = 'angry'; marido.intent.look = head(ernesto);
      for (const p of all) if (p !== pura && p !== marido) { p.intent.look = head(pura); p.intent.mood = p === nieves || p === fede ? 'shock' : 'shock'; }
    }

    // the pebble: on its cushion, then a hop into Ernesto's flipper
    if (!this.settling && !this.pebbleLeap && !this.pebbleHeld && t >= at(8) + 0.35) {
      this.pebbleLeap = new Leap({ ...this.pebble }, ernesto.toWorld({ x: 0, y: -0.44 * ernesto.H }), 160, 2400); this.pebbleFlight = 0;
      this.cue('boing');
    }
    if (this.pebbleLeap) {
      this.pebbleFlight += dt;
      const tip = ernesto.toWorld({ x: 0, y: -0.44 * ernesto.H });
      const u = this.pebbleLeap.progress(this.pebbleFlight);
      const p = this.pebbleLeap.at(this.pebbleFlight);
      this.pebble = { x: p.x + (tip.x - this.pebbleLeap.to.x) * u, y: p.y + (tip.y - this.pebbleLeap.to.y) * u };
      if (this.pebbleFlight >= this.pebbleLeap.duration) { this.pebbleLeap = null; this.pebbleHeld = true; }
    } else if (this.pebbleHeld) {
      this.pebble = ernesto.toWorld({ x: 0, y: -0.44 * ernesto.H });
    }

    // flashback actors
    const fbT = t - at(3);
    const [ff, fc] = this.fbA;
    ff.intent.look = fc.headPos(); fc.intent.look = ff.headPos(); ff.intent.mood = 'smug'; fc.intent.mood = fbT > 1 ? 'blush' : 'happy'; ff.intent.flap = envelope(fbT, 0.2, 0.6, 2.4, 2.8) * 0.6; ff.intent.turn = 0.4; fc.intent.turn = -0.4;
    const fbT2 = t - (at(6) + 1.8);
    const [bn, bf] = this.fbB;
    bn.intent.look = bf.headPos(); bf.intent.look = bn.headPos(); bn.intent.mood = 'happy'; bf.intent.mood = fbT2 > 1 ? 'blush' : 'happy'; bn.intent.flap = envelope(fbT2, 0.2, 0.6, 2.2, 2.6) * 0.6; bn.intent.turn = 0.4; bf.intent.turn = -0.4;

    for (const p of [...this.cast, ...this.guests, ...this.fbA, ...this.fbB]) p.update(dt, t);

    // shots
    const s = this.pickShot(t);
    if (s.id !== this.shot) {
      this.shot = s.id; this.shotAt = t; this.cam.cut(s.f);
      if (!this.settling) this.cue('cut', { data: { shot: s.id } });
    }
    // bursts
    if (!this.settling) {
      const crossed = (x: number): boolean => this.lastT < x && t >= x;
      if (crossed(at(1) + 3.3)) for (let i = 0; i < 1; i++) this.sparks.emit(this.pebble, 26, { angle: -Math.PI / 2, spread: Math.PI, speed: [120, 360], life: [0.6, 1.2], size: [3, 7] });
      if (crossed(at(9) + 1.3)) this.sparks.emit(this.pebble, 30, { angle: -Math.PI / 2, spread: Math.PI, speed: [40, 120], life: [0.6, 1.4], size: [1, 2.4] });
      if (t > at(10) && t < at(11) && hash(Math.floor(t * 12)) > 0.55 && Math.floor(t * 12) !== Math.floor(this.lastT * 12)) {
        this.hearts.emit({ x: this.pura.headPos().x + 20, y: this.pura.headPos().y - 60 }, 1, { angle: -Math.PI / 2, spread: 1.2, speed: [40, 90], life: [1.2, 1.8], size: [10, 18] });
      }
      if (t > at(11) && Math.floor(t * 8) !== Math.floor(this.lastT * 8) && hash(Math.floor(t * 8) + 3) > 0.4) {
        this.hearts.emit({ x: 100 + hash(Math.floor(t * 8)) * 880, y: 1150 }, 1, { angle: -Math.PI / 2, spread: 0.8, speed: [80, 160], life: [1.5, 2.2], size: [14, 26] });
      }
    }
    this.sparks.update(dt);
    this.hearts.update(dt);
    this.lastT = t;
  }

  protected lateUpdate(t: number, dt: number): void {
    const s = this.pickShot(t);
    this.cam.frame({ ...s.f, handheld: s.hand ?? 2.5 }, dt, t);
  }

  probe(): Record<string, unknown> {
    return { ...super.probe(), shot: this.shot, line: this.lineAt(this.time), pebble: { x: Math.round(this.pebble.x), y: Math.round(this.pebble.y) }, held: this.pebbleHeld };
  }

  // ───────────────────────────── drawing ─────────────────────────────

  protected draw(t: number, frame: number): void {
    const { ctx, paper, cam } = this;
    this.paper.setFrame(frame);
    const z = this.pickShot(t).f.zoom;
    const lens = Math.pow(z, -0.55);
    // sky: polar midnight-sun pastel
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#6f7fc9'); g.addColorStop(0.28, '#b49ad8'); g.addColorStop(0.45, '#f6b3c8'); g.addColorStop(0.58, '#ffd6b0'); g.addColorStop(1, '#ffe9cf');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    cam.layer(paper, 0.08, v => this.drawSky(v, t));
    cam.layer(paper, 0.25, v => this.drawBergs(v, 0.25, '#b7b4e6', '#d9d0f2', 640, 11, 0.9));
    cam.layer(paper, 0.5, v => this.drawBergs(v, 0.5, '#a8cdeb', '#e4f3fb', 700, 12, 1.25));
    cam.layer(paper, 0.75, v => this.drawSea(v, t));
    cam.layer(paper, 1, v => this.drawFloe(v, t, lens));
    // foreground snow, slightly closer
    cam.layer(paper, 1.15, v => {
      drawSnow(ctx, { seed: 5, density: 0.9, period: 2.2, speed: [60, 120], drift: -18, sway: 18, swayRate: 0.7, size: [2, 5], color: '#ffffff', alpha: [0.45, 0.9] }, v, t);
    });
    // flashbacks and labels sit on screen
    this.drawFlashback(t, at(3) - 0.05, end(3) + 0.1, this.fbA, 'sunset');
    this.drawFlashback(t, at(6) + 1.8, end(6) + 0.1, this.fbB, 'snow');
    if (t >= at(7) && t < at(8)) this.drawRoute(t - at(7));
    if (t >= at(1) + 3.1 && t < at(2)) this.drawPebbleLabel(t - (at(1) + 3.1));
    this.drawHeartVignette(t);
    this.drawStamp(t);
    this.drawOverlay(t);
    // a white VHS flash on cuts into the big moments
    const since = t - this.shotAt;
    if (since < 0.1 && [0, 4, 7, 10].includes(this.shot)) { ctx.save(); ctx.globalAlpha = 0.55 * (1 - since / 0.1); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    this.drawTracking(t, frame);
  }

  private drawSky(v: View, t: number): void {
    const { ctx, paper } = this;
    // aurora ribbons
    for (let k = 0; k < 3; k++) {
      ctx.save();
      ctx.globalAlpha = 0.22 - k * 0.05;
      const grad = ctx.createLinearGradient(0, 150, 0, 520);
      grad.addColorStop(0, 'rgba(120,255,200,0)'); grad.addColorStop(0.5, k === 1 ? '#ff9ad5' : '#8fffd0'); grad.addColorStop(1, 'rgba(120,255,200,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      const top = (x: number): number => 260 + k * 70 + Math.sin(x * 0.006 + t * 0.4 + k) * 60 + noise1(x * 0.004 + t * 0.2, k) * 40;
      ctx.moveTo(v.from, top(v.from));
      for (let x = v.from; x <= v.to; x += 20) ctx.lineTo(x, top(x));
      for (let x = v.to; x >= v.from; x -= 20) ctx.lineTo(x, top(x) + 140 + Math.sin(x * 0.01 + k) * 30);
      ctx.fill();
      ctx.restore();
    }
    // sun sitting on the horizon (midnight sun)
    const sun = { x: 700, y: 640 };
    const glow = ctx.createRadialGradient(sun.x, sun.y, 10, sun.x, sun.y, 360);
    glow.addColorStop(0, 'rgba(255,240,200,0.9)'); glow.addColorStop(0.25, 'rgba(255,200,170,0.45)'); glow.addColorStop(1, 'rgba(255,190,200,0)');
    ctx.fillStyle = glow; ctx.fillRect(sun.x - 400, sun.y - 400, 800, 800);
    paper.piece(circle(sun, 62, 40), '#fff1cc', { seed: 3, shadow: 0, tear: 1.2, texture: 0.3 });
    // a few stars still up high
    ctx.save(); ctx.fillStyle = '#fff';
    for (let i = 0; i < 40; i++) {
      const x = v.from + hash(i * 3.1) * (v.to - v.from), y = 40 + hash(i * 7.7) * 320;
      ctx.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(t * 2 + i));
      ctx.fillRect(x, y, 2.2, 2.2);
    }
    ctx.restore();
  }

  private drawBergs(v: View, depth: number, base: string, light: string, horizon: number, seed: number, scaleY: number): void {
    const { paper } = this;
    const c0 = this.cam.toLayer(540, depth);
    for (let k = -4; k <= 4; k++) {
      const x = c0 + k * 330 + (hash(seed + k) - 0.5) * 120;
      if (x < v.from - 300 || x > v.to + 300) continue;
      const w = 160 + hash(seed * 3 + k) * 180, h = (70 + hash(seed * 5 + k) * 120) * scaleY;
      const peak = x + (hash(seed * 7 + k) - 0.5) * w * 0.6;
      const pts: V[] = [{ x: x - w / 2, y: horizon }, { x: x - w * 0.35, y: horizon - h * 0.55 }, { x: peak - w * 0.1, y: horizon - h }, { x: peak + w * 0.12, y: horizon - h * 0.92 }, { x: x + w * 0.38, y: horizon - h * 0.4 }, { x: x + w / 2, y: horizon }];
      paper.sheet({ shadow: 4 * depth, rim: { color: 'rgba(255,240,245,0.9)', width: 3 }, shade: { color: 'rgba(80,70,150,0.25)', width: 18 } }, () => {
        paper.piece(pts, base, { seed: seed * 100 + k + 50, tear: 2 });
        paper.inside(() => paper.piece([{ x: peak - w * 0.1, y: horizon - h }, { x: peak + w * 0.12, y: horizon - h * 0.92 }, { x: x + w * 0.38, y: horizon - h * 0.4 }, { x: x + w * 0.1, y: horizon }, { x: peak, y: horizon - h * 0.5 }], light, { seed: seed * 100 + k + 80 }));
      });
    }
  }

  private drawSea(v: View, t: number): void {
    const { ctx, paper } = this;
    const top = 690, bottom = 1100;
    const g = ctx.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, '#9fb6e6'); g.addColorStop(0.3, '#5f86c4'); g.addColorStop(1, '#2f5c9c');
    paper.piece([{ x: v.from, y: top }, { x: v.to, y: top }, { x: v.to, y: bottom }, { x: v.from, y: bottom }], g, { seed: 70, tear: 0.5, shadow: 0 });
    // glints from the low sun
    ctx.save();
    for (let i = 0; i < 70; i++) {
      const sx = this.cam.toLayer(700, 0.75);
      const y = top + 8 + Math.pow(hash(i * 1.7), 1.6) * 250;
      const spread = 40 + (y - top) * 0.9;
      const x = sx + (hash(i * 4.3) - 0.5) * spread * 2 + Math.sin(t * 1.5 + i) * 6;
      ctx.globalAlpha = 0.35 + 0.5 * Math.max(0, Math.sin(t * 3 + i * 1.3));
      ctx.fillStyle = '#fff0d8';
      ctx.fillRect(x, y, 10 + hash(i) * 26, 2.4);
    }
    ctx.restore();
  }

  private drawFloe(v: View, t: number, lens: number): void {
    const { ctx, paper } = this;
    // ice shelf: its back lip, then the flat top
    const lip = (x: number): number => 880 + Math.sin(x * 0.01) * 6 + noise1(x * 0.02, 4) * 5;
    const surf: V[] = [];
    for (let x = v.from - 40; x <= v.to + 40; x += 24) surf.push({ x, y: lip(x) });
    const front = [...surf, { x: v.to + 40, y: v.bottom + 60 }, { x: v.from - 40, y: v.bottom + 60 }];
    const ig = ctx.createLinearGradient(0, 870, 0, 1920);
    ig.addColorStop(0, '#dff0fa'); ig.addColorStop(0.25, '#f4fbff'); ig.addColorStop(0.7, '#e6f1fb'); ig.addColorStop(1, '#c9ddf2');
    paper.sheet({ shadow: 10, rim: { color: 'rgba(255,255,255,0.9)', width: 3 }, texture: 0.35 }, () => {
      paper.piece(front, ig, { seed: 80, tear: 1.5 });
      paper.inside(() => {
        // soft blue drifts and pink sun-light patches
        for (let k = 0; k < 9; k++) {
          const cx = -200 + k * 190 + hash(k) * 60, cy = 1180 + hash(k + 9) * 600;
          paper.layer(0.35, () => paper.blob(circle({ x: cx, y: cy }, 150 + hash(k * 3) * 120, 14, 0.25), k % 3 ? '#cfe2f4' : '#ffe1ea', { seed: 90 + k }));
        }
      });
    });
    // shadows on the ice
    const shadow = (p: Penguin): void => {
      ctx.save(); ctx.fillStyle = 'rgba(70,90,160,0.22)';
      ctx.beginPath(); ctx.ellipse(p.root.x - 10, Math.min(p.root.y, 1400) + 4, p.H * 0.36, p.H * 0.06, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    };
    // the arch of ice blocks
    this.drawArch(t, lens);
    for (const p of this.guests) { shadow(p); p.draw(paper, lens); }
    shadow(this.ernesto); this.ernesto.draw(paper, lens);
    this.drawPedestal(lens);
    shadow(this.nieves); this.nieves.draw(paper, lens);
    this.drawBouquet(this.nieves);
    shadow(this.fede); this.fede.draw(paper, lens);
    // Chari's ice-block bench
    paper.sheet({ shadow: 10, rim: { color: 'rgba(255,255,255,0.9)', width: 3 }, shade: { color: 'rgba(60,90,170,0.25)', width: 14 } }, () => {
      paper.piece([{ x: 845, y: 1318 }, { x: 1025, y: 1312 }, { x: 1032, y: 1400 }, { x: 838, y: 1404 }], '#bfe0f3', { seed: 140, tear: 1.5 });
      paper.inside(() => paper.piece([{ x: 845, y: 1318 }, { x: 1025, y: 1312 }, { x: 1028, y: 1336 }, { x: 842, y: 1340 }], '#f2fbff', { seed: 141 }));
    });
    shadow(this.marido); this.marido.draw(paper, lens);
    shadow(this.pura); this.pura.draw(paper, lens);
    this.chari.draw(paper, lens);
    this.drawPebble(t, lens);
    // particles
    this.sparks.draw((p, u) => { ctx.save(); ctx.globalAlpha = 1 - u; ctx.fillStyle = '#fff6c8'; star(ctx, p.x, p.y, p.size * (1 - u * 0.5)); ctx.restore(); });
    this.hearts.draw((p, u) => { ctx.save(); ctx.globalAlpha = Math.min(1, (1 - u) * 1.5); ctx.fillStyle = '#ff5c9a'; heart(ctx, p.x + Math.sin(u * 8 + p.size) * 8, p.y, p.size); ctx.fill(); ctx.restore(); });
  }

  private drawArch(t: number, lens: number): void {
    const { paper, ctx } = this;
    const c = { x: 540, y: 760 }, R = 245;
    paper.sheet({ shadow: 12, rim: { color: 'rgba(255,255,255,0.95)', width: 4 * lens }, shade: { color: 'rgba(60,90,170,0.22)', width: 16 }, texture: 0.4 }, () => {
      // columns of stacked blocks
      for (const s of [-1, 1]) for (let k = 0; k < 5; k++) {
        const x = c.x + s * R, y0 = 1066 - k * 62;
        paper.piece([{ x: x - 46, y: y0 }, { x: x + 46, y: y0 - 2 }, { x: x + 44, y: y0 - 60 }, { x: x - 44, y: y0 - 58 }], k % 2 ? '#cfe8f6' : '#bcdff2', { seed: 200 + k + s * 10, tear: 1.4 });
      }
      for (let k = 0; k < 9; k++) {
        const a0 = Math.PI + (k / 9) * Math.PI, a1 = Math.PI + ((k + 1) / 9) * Math.PI;
        const p = (a: number, r: number): V => ({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r * 0.95 });
        paper.piece([p(a0 + 0.01, R - 46), p(a0 + 0.01, R + 46), p(a1 - 0.01, R + 46), p(a1 - 0.01, R - 46)], k % 2 ? '#d6ecf8' : '#c2e2f4', { seed: 230 + k, tear: 1.4 });
      }
      paper.inside(() => {
        for (let k = 0; k < 14; k++) paper.layer(0.55, () => paper.line([{ x: 250 + hash(k) * 580, y: 560 + hash(k + 4) * 480 }, { x: 270 + hash(k) * 580, y: 540 + hash(k + 4) * 480 }], '#ffffff', 3));
      });
    });
    // garland: little silver fish with pink bows, swinging
    const sway = Math.sin(t * 1.7) * 6;
    const gl: V[] = [];
    for (let k = 0; k <= 12; k++) {
      const u = k / 12, a = Math.PI + u * Math.PI;
      gl.push({ x: c.x + Math.cos(a) * (R - 52) + sway * Math.sin(u * Math.PI), y: c.y + Math.sin(a) * (R - 52) * 0.95 + Math.sin(u * Math.PI) * 30 + 30 });
    }
    paper.line(gl, '#fff3f8', 2.5 * lens);
    for (let k = 1; k < 12; k += 2) {
      const p = gl[k];
      const fish: V[] = [{ x: p.x - 16, y: p.y + 10 }, { x: p.x, y: p.y + 2 }, { x: p.x + 16, y: p.y + 12 }, { x: p.x, y: p.y + 22 }];
      paper.sheet({ shadow: 3 }, () => {
        paper.blob(fish, '#c9d4e8', { seed: 260 + k });
        paper.piece([{ x: p.x + 13, y: p.y + 12 }, { x: p.x + 24, y: p.y + 4 }, { x: p.x + 24, y: p.y + 20 }], '#b0bcd6', { seed: 270 + k });
      });
      ctx.save(); ctx.fillStyle = '#1b1b2a'; ctx.beginPath(); ctx.arc(p.x - 8, p.y + 11, 1.8, 0, 7); ctx.fill(); ctx.restore();
      paper.blob([{ x: p.x - 8, y: p.y - 2 }, { x: p.x, y: p.y + 3 }, { x: p.x + 8, y: p.y - 2 }, { x: p.x, y: p.y + 6 }], '#ff7aa8', { seed: 280 + k, shadow: 2 });
    }
  }

  private drawPedestal(lens: number): void {
    const { paper } = this;
    paper.sheet({ shadow: 10, rim: { color: 'rgba(255,255,255,0.95)', width: 3 * lens }, shade: { color: 'rgba(60,90,170,0.25)', width: 10 } }, () => {
      paper.piece([{ x: 500, y: 1118 }, { x: 580, y: 1116 }, { x: 590, y: 1190 }, { x: 490, y: 1192 }], '#e9f5fd', { seed: 300, tear: 1.3 });
    });
    // heart cushion
    paper.sheet({ shadow: 5, rim: { color: 'rgba(255,240,250,0.9)', width: 2 * lens }, shade: { color: 'rgba(150,30,80,0.25)', width: 6 } }, () => {
      paper.blob(heartPts({ x: 540, y: 1110 }, 40), '#ff8fb5', { seed: 301 });
      paper.inside(() => paper.line([{ x: 515, y: 1106 }, { x: 565, y: 1106 }], 'rgba(255,255,255,0.5)', 2));
    });
  }

  private drawBouquet(p: Penguin): void {
    const tip = p.flipperTip(1);
    const { paper } = this;
    paper.sheet({ shadow: 4 }, () => {
      for (let k = 0; k < 4; k++) paper.tube([{ x: tip.x - 4, y: tip.y + 4 }, { x: tip.x - 10 + k * 7, y: tip.y - 30 - k * 4 }], 7, 2, '#3f9a6a', { seed: 400 + k });
      for (let k = 0; k < 5; k++) paper.blob(circle({ x: tip.x - 14 + k * 7, y: tip.y - 34 + (k % 2) * 8 }, 7, 8), k % 2 ? '#ffd0df' : '#ff5c9a', { seed: 410 + k });
    });
  }

  private drawPebble(t: number, lens: number): void {
    const { paper, ctx } = this;
    const p = this.pebble;
    const pts = circle(p, 20, 16, 0.18);
    paper.sheet({ shadow: 4, rim: { color: 'rgba(255,255,255,0.95)', width: 2.2 * lens }, shade: { color: 'rgba(40,30,60,0.35)', width: 5 * lens }, texture: 0.6 }, () => {
      paper.blob(pts, '#8e96a8', { seed: 500, tear: 0.4 });
      paper.inside(() => {
        paper.layer(0.6, () => paper.blob(circle({ x: p.x - 4, y: p.y - 5 }, 9, 10), '#c4cbd8', { seed: 501 }));
        // the carving: only legible in the macro shot
        const ctx = paper.context;
        ctx.save();
        ctx.fillStyle = 'rgba(40,30,55,0.85)';
        ctx.font = `700 9px ${FONT_SCRIPT}`;
        ctx.textAlign = 'center';
        ctx.fillText('E ♥ P', p.x, p.y + 1);
        ctx.font = `800 5.5px ${FONT_SUB}`;
        ctx.fillText('· 87 ·', p.x, p.y + 9);
        ctx.restore();
      });
    });
    // glint
    const tw = 0.5 + 0.5 * Math.sin(t * 5);
    ctx.save(); ctx.globalAlpha = 0.85 * tw; ctx.fillStyle = '#ffffff'; star(ctx, p.x + 8, p.y - 10, 6 * (0.6 + tw * 0.6)); ctx.restore();
  }

  // ───────────────────────────── screen-space ─────────────────────────────

  private drawFlashback(t: number, a: number, b: number, actors: Penguin[], look: 'sunset' | 'snow'): void {
    if (t < a || t > b + 0.3) return;
    const { ctx, paper } = this;
    const u = clamp((t - a) / 0.35), out = clamp((t - b) / 0.3);
    const s = (look === 'sunset' ? 1 : 1) * (0.2 + 0.8 * easeBack(u)) * (1 - out);
    if (s <= 0.01) return;
    const c = { x: 540, y: 600 }, R = 300 * s;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(Math.sin(t * 1.2) * 0.02);
    const hp = new Path2D(); heartPath(hp, 0, 0, R);
    // gold frame
    ctx.save(); ctx.shadowColor = 'rgba(80,20,60,0.45)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12;
    ctx.fillStyle = '#f2c14e'; ctx.scale(1.07, 1.07); ctx.fill(hp); ctx.restore();
    ctx.save(); ctx.fillStyle = '#fff3d6'; ctx.scale(1.035, 1.035); ctx.fill(hp); ctx.restore();
    ctx.clip(hp);
    // scene inside the heart, in its own units
    const sky = ctx.createLinearGradient(0, -R, 0, R);
    if (look === 'sunset') { sky.addColorStop(0, '#ff9a8b'); sky.addColorStop(0.55, '#ffd19a'); sky.addColorStop(1, '#ffe8c8'); }
    else { sky.addColorStop(0, '#9fb0e8'); sky.addColorStop(0.6, '#dfe6fb'); sky.addColorStop(1, '#f6f8ff'); }
    ctx.fillStyle = sky; ctx.fillRect(-R * 1.2, -R * 1.2, R * 2.4, R * 2.4);
    ctx.scale(s, s);
    if (look === 'sunset') {
      ctx.fillStyle = '#ffeec2'; ctx.beginPath(); ctx.arc(110, 10, 70, 0, 7); ctx.fill();
      paper.piece([{ x: -260, y: 140 }, { x: -200, y: 40 }, { x: -120, y: 20 }, { x: 160, y: 30 }, { x: 240, y: 90 }, { x: 260, y: 300 }, { x: -260, y: 300 }], '#f4e4f0', { seed: 600, tear: 2, shadow: 6 });
    } else {
      paper.piece([{ x: -300, y: 110 }, { x: 300, y: 110 }, { x: 300, y: 320 }, { x: -300, y: 320 }], '#f6fbff', { seed: 601, tear: 2, shadow: 6 });
      for (let i = 0; i < 30; i++) { ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(-260 + hash(i) * 520, -250 + ((hash(i + 3) * 500 + t * 60) % 400), 3, 0, 7); ctx.fill(); }
    }
    const lens = 1;
    for (const p of actors) p.draw(paper, lens);
    // the pebble passing between them
    const fbT = t - a;
    const giver = actors[0], taker = actors[1];
    const from = giver.flipperTip(1), to = { x: taker.root.x - 20, y: taker.root.y - 70 };
    const k = clamp((fbT - 0.6) / 1.0);
    const pp = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k - Math.sin(k * Math.PI) * 40 };
    paper.blob(circle(pp, 14, 14, 0.18), '#8e96a8', { seed: 610, shadow: 4, rim: { color: '#fff', width: 2 } });
    if (k >= 1) { ctx.fillStyle = '#ff5c9a'; heart(ctx, (from.x + to.x) / 2, -120 - fbT * 10, 22); ctx.fill(); }
    ctx.restore();
    // sepia-pink wash and caption under the heart
    ctx.save();
    ctx.globalAlpha = (1 - out) * u;
    ctx.font = `700 64px ${FONT_SCRIPT}`; ctx.textAlign = 'center';
    ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(90,20,60,0.55)'; ctx.fillStyle = '#fff6e0';
    const cap = look === 'sunset' ? 'El año pasado…' : 'Hace dos inviernos…';
    ctx.strokeText(cap, c.x, c.y + R * 1.05 + 40); ctx.fillText(cap, c.x, c.y + R * 1.05 + 40);
    ctx.restore();
  }

  private drawRoute(since: number): void {
    // the pebble's trip around the colony: a dotted golden loop through every guest
    const { ctx, cam } = this;
    const stops = [this.chari, this.fede, this.nieves, this.pura, this.marido, this.guests[4], this.guests[1], this.guests[2], this.guests[8], this.ernesto, this.chari];
    const pts = stops.map(p => cam.toScreen(p.headPos(), 1));
    const n = pts.length - 1, u = clamp(since / 1.9) * n;
    ctx.save();
    ctx.setLineDash([2, 18]); ctx.lineCap = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = '#ffd23a';
    ctx.shadowColor = 'rgba(120,40,80,0.6)'; ctx.shadowBlur = 8;
    ctx.beginPath();
    let last = pts[0];
    ctx.moveTo(last.x, last.y);
    for (let i = 0; i < n && i < u; i++) {
      const a = pts[i], b = pts[i + 1], f = Math.min(1, u - i);
      const mid = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - 120 };
      const steps = 12;
      for (let s = 1; s <= steps * f; s++) {
        const q = s / steps;
        const x = (1 - q) * (1 - q) * a.x + 2 * (1 - q) * q * mid.x + q * q * b.x;
        const y = (1 - q) * (1 - q) * a.y + 2 * (1 - q) * q * mid.y + q * q * b.y;
        ctx.lineTo(x, y); last = { x, y };
      }
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#8e96a8'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(last.x, last.y, 20, 16, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.restore();
    // counter sticker
    const count = Math.min(n, Math.floor(u) + 1);
    this.sticker(`${count} DUEÑOS`, { x: 780, y: 470 }, -0.12, '#ff5c9a', since);
  }

  private drawPebbleLabel(since: number): void {
    const { ctx } = this;
    const p = this.cam.toScreen(this.pebble, 1);
    const a = clamp(since / 0.3);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.setLineDash([3, 12]); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.x + 30, p.y - 30); ctx.quadraticCurveTo(p.x + 160, p.y - 160, p.x + 200, p.y - 330); ctx.stroke();
    ctx.restore();
    this.sticker('LA PIEDRA DE PEDIDA', { x: Math.min(820, p.x + 210), y: p.y - 380 }, 0.06, '#5f7fc9', since);
  }

  private sticker(text: string, at: V, rot: number, color: string, since: number): void {
    const { ctx } = this;
    const s = easeBack(clamp(since / 0.35));
    if (s <= 0) return;
    ctx.save();
    ctx.translate(at.x, at.y); ctx.rotate(rot); ctx.scale(s, s);
    ctx.font = `800 44px ${FONT_SUB}`;
    const w = ctx.measureText(text).width + 56;
    ctx.shadowColor = 'rgba(40,10,40,0.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6;
    ctx.fillStyle = '#fffaf2'; roundRect(ctx, -w / 2 - 8, -42, w + 16, 84, 20); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = color; roundRect(ctx, -w / 2, -34, w, 68, 14); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, 2);
    ctx.restore();
  }

  private drawHeartVignette(t: number): void {
    const a = envelope(t, at(10) - 0.2, at(10) + 0.3, at(11) - 0.2, at(11) + 0.2) * 0.85 + envelope(t, at(11) + 0.4, at(11) + 1, DUR + 1, DUR + 2) * 0.55;
    if (a <= 0.01) return;
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = a;
    const p = new Path2D(); p.rect(0, 0, W, H);
    heartPath(p, 540, 880, 640);
    ctx.fillStyle = 'rgba(255,160,200,0.55)';
    ctx.filter = 'blur(24px)';
    ctx.fill(p, 'evenodd');
    ctx.restore();
  }

  private drawStamp(t: number): void {
    const { ctx } = this;
    ctx.save();
    ctx.font = `700 34px ${FONT_VHS}`;
    ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.shadowColor = 'rgba(40,0,60,0.6)'; ctx.shadowOffsetX = 3; ctx.shadowOffsetY = 3; ctx.shadowBlur = 0;
    ctx.textAlign = 'left';
    ctx.fillText((Math.floor(t * 2) % 2 ? '▶ ' : '▷ ') + 'PLAY', 64, 340);
    ctx.textAlign = 'right';
    const mm = Math.floor(t / 60), ss = Math.floor(t % 60), ff = Math.floor((t % 1) * 30);
    ctx.fillText(`DIC. 8 2026`, W - 64, 340);
    ctx.font = `700 28px ${FONT_VHS}`;
    ctx.fillText(`20:30:${String(ss + mm * 60).padStart(2, '0')}:${String(ff).padStart(2, '0')}`, W - 64, 380);
    ctx.restore();
  }

  private drawTracking(t: number, frame: number): void {
    // VHS tracking: a faint band rolling on cuts
    const since = t - this.shotAt;
    if (since > 0.35) return;
    const { ctx } = this;
    const y = (since / 0.35) * H;
    ctx.save();
    ctx.globalAlpha = 0.25 * (1 - since / 0.35);
    for (let i = 0; i < 14; i++) { ctx.fillStyle = i % 2 ? '#ffffff' : '#9fd0ff'; ctx.fillRect(hash(frame + i) * 60 - 30, y + i * 5, W, 2); }
    ctx.restore();
  }

  private drawOverlay(t: number): void {
    const { ctx } = this;
    // progress bar
    ctx.save();
    ctx.fillStyle = 'rgba(40,20,70,0.35)'; ctx.fillRect(0, 0, W, 16);
    const pg = ctx.createLinearGradient(0, 0, W, 0); pg.addColorStop(0, '#ff7aa8'); pg.addColorStop(1, '#f6c14e');
    ctx.fillStyle = pg; ctx.fillRect(0, 0, W * clamp(t / DUR), 16);
    ctx.fillStyle = '#8e96a8'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(W * clamp(t / DUR), 9, 14, 11, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.restore();
    this.drawTitleCard(t);
    // subtitles
    const k = this.lineAt(t);
    if (k >= 0 && t <= end(k) + 0.35) this.drawSubtitle(k, t);
  }

  private drawTitleCard(t: number): void {
    // a lace doily card from a wedding invitation
    const { ctx } = this;
    const drop = easeBack(clamp(t / 0.5));
    const cx = 540, cy = 168 - (1 - drop) * 220, w = 900, h = 190;
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(-0.015 + Math.sin(t * 1.3) * 0.004);
    const lace = new Path2D();
    const n = 46;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      // scalloped rectangle perimeter
      const per = 2 * (w + h), d = u * per;
      let x: number, y: number, nx: number, ny: number;
      if (d < w) { x = -w / 2 + d; y = -h / 2; nx = 0; ny = -1; }
      else if (d < w + h) { x = w / 2; y = -h / 2 + (d - w); nx = 1; ny = 0; }
      else if (d < 2 * w + h) { x = w / 2 - (d - w - h); y = h / 2; nx = 0; ny = 1; }
      else { x = -w / 2; y = h / 2 - (d - 2 * w - h); nx = -1; ny = 0; }
      const r = 14;
      if (i === 0) lace.moveTo(x, y); else lace.quadraticCurveTo(x - ny * 0 + nx * r * 2, y + ny * r * 2, x, y);
    }
    lace.closePath();
    ctx.shadowColor = 'rgba(70,30,80,0.35)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 10;
    ctx.fillStyle = '#fffaf3'; ctx.fill(lace);
    ctx.shadowColor = 'transparent';
    // pinholes of the lace
    ctx.fillStyle = 'rgba(240,190,210,0.6)';
    for (let i = 0; i < 40; i++) {
      const u = i / 40, x = -w / 2 + 20 + u * (w - 40);
      ctx.beginPath(); ctx.arc(x, -h / 2 + 18, 3, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(x, h / 2 - 18, 3, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = '#e3b94e'; ctx.lineWidth = 3; roundRect(ctx, -w / 2 + 32, -h / 2 + 32, w - 64, h - 64, 18); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `700 92px ${FONT_SCRIPT}`;
    const title = '¡Yo me opongo!';
    // gold foil: gradient fill and a dark emboss
    const gg = ctx.createLinearGradient(0, -60, 0, 20); gg.addColorStop(0, '#f8dd84'); gg.addColorStop(0.5, '#c8902a'); gg.addColorStop(1, '#f2c965');
    ctx.fillStyle = 'rgba(90,40,20,0.35)'; ctx.fillText(title, 2, 12);
    ctx.fillStyle = gg; ctx.fillText(title, 0, 9);
    ctx.font = `800 26px ${FONT_SUB}`; ctx.fillStyle = '#c0537e';
    ctx.fillText('B O D A   E N   L A   A N T Á R T I D A', 0, 62);
    // little hearts
    for (const s of [-1, 1]) { ctx.fillStyle = '#ff7aa8'; heart(ctx, s * 360, -2, 22); ctx.fill(); }
    ctx.restore();
  }

  private drawSubtitle(k: number, t: number): void {
    const { ctx } = this;
    const line = L[k];
    const mode = (line as { mode?: string }).mode ?? 'normal';
    const words = line.text.split(/\s+/);
    // word times by length
    const weights = words.map(w => w.replace(/[¡!¿?.,…]/g, '').length + 2);
    const total = weights.reduce((a, b) => a + b, 0);
    const times: number[] = []; let acc = 0;
    for (const w of weights) { times.push(line.at + (acc / total) * line.dur); acc += w; }
    let active = 0; for (let i = 0; i < words.length; i++) if (t >= times[i]) active = i;
    // chunks of up to ~24 chars, max 2 rows of ~13 each look best; pick the chunk with the active word
    const chunks: number[][] = []; let cur: number[] = [], len = 0;
    words.forEach((w, i) => {
      if (cur.length && len + w.length > 17) { chunks.push(cur); cur = []; len = 0; }
      cur.push(i); len += w.length + 1;
      if (/[.!?,…]$/.test(w) && len > 9) { chunks.push(cur); cur = []; len = 0; }
    });
    if (cur.length) chunks.push(cur);
    const chunk = chunks.find(c => c.includes(active)) ?? chunks[0];
    const size = mode === 'shout' ? 96 : 88;
    const font = mode === 'whisper' ? `italic 800 ${size}px ${FONT_SUB}` : `800 ${size}px ${FONT_SUB}`;
    ctx.save();
    ctx.font = font;
    // lay out rows within 940px
    const rows: { i: number; w: number }[][] = [[]]; let rw = 0;
    const space = size * 0.28;
    for (const i of chunk) {
      const w = ctx.measureText(words[i]).width;
      if (rows[rows.length - 1].length && rw + w > 940) { rows.push([]); rw = 0; }
      rows[rows.length - 1].push({ i, w }); rw += w + space;
    }
    const baseY = 1470, lh = size * 1.18;
    const chunkStart = times[chunk[0]];
    const pop = easeBack(clamp((t - chunkStart) / 0.18));
    rows.forEach((row, r) => {
      const rowW = row.reduce((a, b) => a + b.w, 0) + space * (row.length - 1);
      let x = 540 - rowW / 2;
      const y = baseY + r * lh - ((rows.length - 1) * lh) / 2;
      for (const { i, w } of row) {
        const on = i === active, past = i < active;
        ctx.save();
        ctx.translate(x + w / 2, y);
        const sc = (on ? 1.08 : 1) * (0.85 + 0.15 * pop);
        ctx.scale(sc, sc);
        if (on) {
          ctx.fillStyle = mode === 'shout' ? '#ffd23a' : mode === 'whisper' ? '#b9a6ff' : '#ff5c9a';
          ctx.rotate(-0.03);
          roundRect(ctx, -w / 2 - 14, -size * 0.62, w + 28, size * 1.14, 16); ctx.fill();
          ctx.rotate(0.03);
        }
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round'; ctx.lineWidth = 14; ctx.strokeStyle = '#2a1238';
        if (!on) ctx.strokeText(words[i], 0, 0);
        ctx.fillStyle = on ? (mode === 'shout' ? '#2a1238' : '#ffffff') : past ? '#ffffff' : '#fff2f8';
        ctx.fillText(words[i], 0, 0);
        ctx.restore();
        x += w + space;
      }
    });
    ctx.restore();
    // place card with the speaker's name
    const who = NAMES[line.who] ?? NAMES.narrador;
    const since = t - line.at;
    const s = easeBack(clamp(since / 0.25));
    const topY = baseY - ((rows.length - 1) * lh) / 2 - size * 0.62 - 70;
    ctx.save();
    ctx.translate(120 + 110, topY); ctx.rotate(-0.05); ctx.scale(s, s);
    ctx.shadowColor = 'rgba(40,10,40,0.35)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 6;
    ctx.fillStyle = '#fffaf3'; roundRect(ctx, -120, -46, 300, 92, 10); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = who.color; ctx.lineWidth = 3; roundRect(ctx, -112, -38, 284, 76, 7); ctx.stroke();
    ctx.fillStyle = '#3a1a3a'; ctx.textAlign = 'center';
    ctx.font = `700 46px ${FONT_SCRIPT}`; ctx.fillText(who.label, 30, 4);
    ctx.font = `700 18px ${FONT_SUB}`; ctx.fillStyle = '#a0507a'; ctx.fillText(who.mesa.toUpperCase(), 30, 30);
    ctx.restore();
  }

  // ───────────────────────────── sound ─────────────────────────────

  soundtrack(sr: number): Stereo {
    const mix = new Mixer(DUR, sr);
    mix.bus('air', { gain: 0.5, reverb: 0.1 }).bus('sfx', { gain: 0.9, reverb: 0.15 }).bus('music', { gain: 0.55, reverb: 0.35 });
    // polar wind bed
    mix.add('air', 0, voice.noise({ duration: DUR, seed: 3, filter: 'bandpass', freq: (x: number) => 500 + 250 * Math.sin(x * 0.4), q: 0.7, attack: 1, decay: DUR, hold: DUR, level: (x: number) => 0.12 + 0.05 * Math.sin(x * 0.7) }, sr), { gain: 0.5 });
    // record scratch + a stab on the objection
    mix.add('sfx', 0.0, voice.noise({ duration: 0.35, seed: 5, filter: 'bandpass', freq: (x: number) => 2600 - 2000 * x / 0.35, q: 3, attack: 0.01, decay: 0.3 }, sr), { gain: 0.9 });
    const stab = (time: number, root: number, g = 0.7): void => {
      for (const m of [0, 3, 6, 12]) mix.add('music', time, instrument.pad(root + m, 0.7, sr, { cutoff: 2400, attack: 0.01, release: 0.4 }), { gain: g * 0.4 });
      mix.add('sfx', time, voice.thump({ duration: 0.6, seed: 9, from: 120, to: 40, sweep: 0.2, decay: 0.35, click: 0.6 }, sr), { gain: g });
    };
    stab(0.12, 50, 0.8);
    // bridal march on harp + music box, cheesy and slow
    const beat = 0.42;
    const tune: [string, number][] = [['G4', 1], ['C5', 0.75], ['C5', 0.25], ['C5', 2], ['G4', 1], ['D5', 0.75], ['B4', 0.25], ['C5', 2], ['G4', 1], ['C5', 0.75], ['F5', 0.25], ['F5', 1.5], ['E5', 0.5], ['D5', 0.75], ['C5', 0.25], ['B4', 0.75], ['C5', 0.25], ['D5', 2]];
    const play = (from: number, until: number, transpose = 0, inst: 'harp' | 'box' = 'harp'): void => {
      let x = from, i = 0;
      while (x < until) {
        const [n, d] = tune[i % tune.length];
        const midi = note(n) + transpose;
        mix.add('music', x, inst === 'harp' ? instrument.harp(midi, sr, { seed: i }) : instrument.musicBox(midi + 12, sr), { gain: inst === 'harp' ? 0.5 : 0.28, pan: -0.2 });
        if (i % 2 === 0) mix.add('music', x, instrument.bass(note('C3') + transpose + ([0, 0, 0, 0, 7, 7, 7, 0, 0, 0, 5, 5, 5, 7, 7, 7, 7, 7][i % 18] ?? 0), sr), { gain: 0.35 });
        x += d * beat; i++;
      }
    };
    play(at(1) + 0.2, at(4) - 0.1, 0, 'harp');
    stab(at(4), 49, 0.6); // ¡¿Fede?!
    play(at(5), at(6), -1, 'box');
    // the twist: sly pizzicato on a minor feel
    const sly = ['C4', 'Eb4', 'G4', 'Ab4', 'G4', 'Eb4', 'D4', 'B3'];
    for (let x = at(6), i = 0; x < at(8) - 0.1; x += 0.3, i++) mix.add('music', x, instrument.mallet(note(sly[i % sly.length]) + (i % 16 >= 8 ? 2 : 0), sr), { gain: 0.45, pan: 0.2 });
    stab(at(7), 52, 0.55);
    // pebble boing
    for (const c of this.sound.named('boing')) {
      mix.add('sfx', this.videoTime(c.at), voice.tone({ freq: (x: number) => 260 + 500 * Math.min(1, x * 3) + 40 * Math.sin(x * 40) * Math.exp(-x * 4), length: 0.35, release: 0.1, wave: 'sine' }, sr), { gain: 0.5 });
    }
    // reveal: harp glissando and sparkles
    for (let i = 0; i < 14; i++) mix.add('music', at(9) + 1.2 + i * 0.045, instrument.harp(note('C5') + [0, 2, 4, 7, 9][i % 5] + 12 * Math.floor(i / 5), sr, { seed: 40 + i }), { gain: 0.35, pan: -0.6 + i * 0.09 });
    for (let i = 0; i < 3; i++) mix.add('sfx', at(9) + 1.3 + i * 0.08, voice.bell({ freq: 2400 + i * 400, duration: 0.8, ratio: 7.1, index: 1 }, sr), { gain: 0.18 });
    // romantic cheese for Pura: sax-like tone, then a slow cadence
    const love = ['E5', 'D5', 'C5', 'D5', 'E5', 'G5', 'E5'];
    for (let i = 0; i < love.length; i++) mix.add('music', at(10) + i * 0.32, voice.tone({ freq: hzOf(love[i]), length: 0.3, attack: 0.04, release: 0.2, wave: 'saw', cutoff: 1800, vibrato: { rate: 5.5, depth: 0.012 } }, sr), { gain: 0.16 });
    stab(at(11) - 0.05, 45, 0.5); // the husband
    for (const [i, n] of ['C4', 'F4', 'G4', 'C5'].entries()) mix.add('music', at(11) + 0.6 + i * 0.4, instrument.musicBox(note(n) + 12, sr), { gain: 0.35 });
    // whoosh on cuts
    for (const c of this.sound.named('cut')) {
      const shot = (c.data as { shot?: number } | undefined)?.shot ?? 0;
      mix.add('sfx', this.videoTime(c.at) - 0.06, voice.noise({ duration: 0.25, seed: 20 + shot, filter: 'bandpass', freq: (x: number) => 400 + x * 9000, q: 1.2, attack: 0.08, decay: 0.12 }, sr), { gain: 0.22 });
    }
    // crowd gasp on the big lines
    for (const time of [at(0) + 0.9, at(4) + 1.2, at(10) + 2.4]) mix.add('sfx', time, voice.noise({ duration: 0.8, seed: 77, filter: 'bandpass', freq: (x: number) => 900 + 600 * x, q: 0.9, attack: 0.05, decay: 0.6 }, sr), { gain: 0.35 });
    return mix.render({ reverb: { room: 0.6, damp: 0.5, width: 1 }, ceiling: -1, fadeIn: 0.02, fadeOut: 0.8 });
  }
}

// ───────────────────────────── helpers ─────────────────────────────

function hzOf(n: string): number { return 440 * Math.pow(2, (note(n) - 69) / 12); }

function easeBack(u: number): number { const s = 1.7; const x = u - 1; return u <= 0 ? 0 : u >= 1 ? 1 : 1 + x * x * ((s + 1) * x + s); }

function circle(c: V, r: number, n = 16, wobble = 0): V[] {
  const out: V[] = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const rr = r * (1 + wobble * Math.sin(a * 2 + 0.7) * 0.5); out.push({ x: c.x + Math.cos(a) * rr, y: c.y + Math.sin(a) * rr * 0.85 }); }
  return out;
}

function heartPts(c: V, s: number): V[] {
  const out: V[] = [];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(a), 3), y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
    out.push({ x: c.x + (x / 16) * s, y: c.y + (y / 16) * s * 0.55 });
  }
  return out;
}

function heartPath(p: Path2D, cx: number, cy: number, s: number): void {
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(a), 3), y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
    const X = cx + (x / 16) * s, Y = cy + (y / 16) * s + s * 0.1;
    if (i === 0) p.moveTo(X, Y); else p.lineTo(X, Y);
  }
  p.closePath();
}

function heart(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const hx = 16 * Math.pow(Math.sin(a), 3), hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
    const X = x + (hx / 16) * s, Y = y + (hy / 16) * s + s * 0.1;
    if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
  }
  ctx.closePath();
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, rr = i % 2 ? r * 0.3 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fill();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
}

void keys; void layoutLetters;
