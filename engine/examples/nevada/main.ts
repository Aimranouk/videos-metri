import {
  Camera, type Framing, Mixer, Particles, Stage, type Stereo, clamp, drawSnow, envelope, grain, hash, instrument,
  layer, note, ramp, vignette, voice, wash,
} from '../../src';
import { House, Pine, Skater, Snowman, type Toy } from './cast';
import { B, G, drawBase, drawBeachGlobe, drawGlass, drawGround, drawInteriorBack, drawRoom, drawShelf, globePoly, snowTop } from './set';
import { DUR, LINES, lineAt, progress, speaking, subtitles, titleRibbon } from './hud';

const W = 1080, H = 1920;
const L = LINES;
const T_POP = L[6].at + 1.25;
const T_SHAKE0 = L[10].at + 1.0, T_SHAKE1 = L[11].at - 0.1;
const T_GLITTER = L[12].at + 0.1;
const FLAKES = [0, 1, 2].map(i => ({ x: 360 + i * 170, at: L[11].at + 0.2 + i * 0.55 }));

/** Where to put the camera so a point on a layer at `depth` sits in the middle of the frame. */
const onLayer = (x: number, y: number, d: number) => ({ x: W / 2 + (x - W / 2) / d, y: H / 2 + (y - H / 2) / d });

export class NevadaScene extends Stage {
  private readonly cam = new Camera(W / 2, { width: W, height: H, stiffness: 7, damping: 5.5, handheld: 4, ease: 1.6 });
  private readonly nieves = new Skater(400, 1262, 100);
  private readonly pina = new Pine(790, snowTop(790) + 6, 200);
  private readonly casita = new House(238, snowTop(238) + 8, 300);
  private readonly bolo = new Snowman(610, 1252, 400);
  private readonly cast: Record<string, Toy>;
  private readonly bits = new Particles({ seed: 9, gravity: 900, drag: 1.2, floor: x => snowTop(x) + 14 });
  private readonly glitter = new Particles({ seed: 11, gravity: 120, drag: 2.5, floor: x => snowTop(x) + 16 });
  private readonly smoke = new Particles({ seed: 13, gravity: -60, drag: 1.5 });
  private shot = '';
  private shotAt = 0;
  private lastLine = -1;
  private shakeX = 0;
  private shakeY = 0;
  private shakeRot = 0;
  private nextHop = 0;
  private nextSmoke = 0;
  private flakeDone = [false, false, false];

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: DUR, width: W, height: H, preroll: 0.8 });
    this.paper.light = { x: 0.55, y: 0.8 };
    this.cast = { nieves: this.nieves, pina: this.pina, casita: this.casita, bolo: this.bolo };
    this.bolo.attach(this.world);
  }

  private framing(t: number): { id: string; f: Framing } {
    const i = lineAt(t), since = t - (i >= 0 ? L[i].at : 0);
    const push = (z: number) => z * (1 + clamp(since / 6) * 0.06);
    const n = this.nieves;
    switch (i) {
      case -1: case 0: return { id: 'hook', f: { x: n.x, y: 1085, zoom: push(1.75), handheld: 9, roll: -0.03 } };
      case 1: return { id: 'wide', f: { x: 560, y: 1040 + 60 * (1 - clamp(since / 2)), zoom: 1.0 + 0.5 * (1 - ramp(since, 0, 1.6)), handheld: 3 } };
      case 2: return { id: 'pina', f: { x: 770, y: 1080, zoom: push(1.65), handheld: 4, roll: 0.02 } };
      case 3: return { id: 'casita', f: { x: 330, y: 1130, zoom: push(1.55), handheld: 4 } };
      case 4: return { id: 'nieves2', f: { x: n.x + 20, y: 1090, zoom: push(1.85), handheld: 13, roll: -0.05 } };
      case 5: { const p = onLayer(B.x - 10, B.y + 10, B.depth); return { id: 'beach', f: { x: p.x, y: p.y, zoom: push(2.1), handheld: 4 } }; }
      case 6: return t < T_POP - 0.02
        ? { id: 'hole', f: { x: 600, y: 1120, zoom: push(1.35), handheld: 5 } }
        : { id: 'pop', f: { x: 610, y: 1110, zoom: 1.5, handheld: 12 } };
      case 7: return { id: 'bolo', f: { x: 630, y: 1100, zoom: push(1.7), handheld: 4 } };
      case 8: return { id: 'casita2', f: { x: 280, y: 1120, zoom: 1.8, handheld: 6 } };
      case 9: return { id: 'reveal', f: { x: 540, y: 1140 + 40 * ramp(since, 0.8, 2.4), zoom: 1.4 - 0.2 * ramp(since, 0.8, 2.4), handheld: 4 } };
      case 10: {
        const sh = envelope(t, T_SHAKE0, T_SHAKE0 + 0.1, T_SHAKE1 - 0.2, T_SHAKE1);
        return { id: 'shake', f: { x: 540, y: 1010, zoom: 1.02, handheld: 3 + sh * 26, roll: Math.sin(t * 22) * 0.05 * sh } };
      }
      case 11: return { id: 'nada', f: { x: 520, y: 1060, zoom: push(1.15), handheld: 3 } };
      case 12: return { id: 'purpurina', f: { x: 620, y: 1090, zoom: push(1.8), handheld: 4 } };
      default: return { id: 'end', f: { x: 540, y: 1030, zoom: 1.02 + clamp(since / 3) * 0.05, handheld: 3 } };
    }
  }

  protected start(): void {
    this.cam.cut(this.framing(0).f);
    this.shot = 'hook';
  }

  protected update(t: number, dt: number): void {
    if (this.settling) { for (const c of Object.values(this.cast)) c.update(dt, t); return; }
    const i = lineAt(t);
    const who = i >= 0 && t < L[i].at + L[i].dur + 0.3 ? L[i].who : 'narrador';
    // line starts
    if (i !== this.lastLine && i >= 0 && t >= L[i].at) {
      this.lastLine = i;
      const l = L[i], sp = this.cast[l.who];
      if (l.mode === 'shout') {
        this.cue('hit', { gain: 0.9 });
        sp?.hop(620);
        for (const c of Object.values(this.cast)) if (c !== sp) c.kick(-4);
      } else if (sp) sp.kick(3);
      if (i === 7) this.cue('coins', { gain: 0.7 });
      if (i === 13) this.cue('sting', { gain: 0.9 });
    }
    // intents
    const look = (c: Toy) => {
      const target = who === 'narrador' ? null : this.cast[who];
      if (i === 6 || (i === 5 && c !== this.pina)) return { x: Math.sign(this.bolo.x - c.x) * 0.8, y: 0.4 };
      if (!target || target === c) return { x: 0, y: 0 };
      return { x: clamp((target.x - c.x) / 200, -1, 1), y: 0 };
    };
    for (const [name, c] of Object.entries(this.cast)) {
      const lk = look(c);
      c.intent = { look: lk.x, lookY: lk.y, lean: 0, talk: speaking(name, t), shout: speaking(name, t) * (L[i]?.mode === 'shout' && L[i].who === name ? 1 : 0), fear: 0 };
    }
    // Pina leans in to whisper; Nieves skates idly until things get serious
    if (i === 2) this.pina.intent.lean = -0.12;
    const skating = t < L[6].at && i !== 0 && i !== 4;
    const nx = skating ? 400 + Math.sin(t * 1.2) * 48 : 380;
    this.nieves.x += (nx - this.nieves.x) * Math.min(1, dt * 4);
    this.nieves.intent.lean = skating ? Math.cos(t * 1.2) * 0.08 : 0;
    if (i >= 9) { this.nieves.intent.fear = 1; this.casita.intent.fear = 1; this.pina.intent.fear = 1; }
    if (i === 11) for (const c of [this.nieves, this.pina, this.casita]) c.intent.lookY = -0.8;
    // Bolo pops out of the hole
    if (t >= T_POP && this.bolo.rise === 0) {
      this.bolo.rise = 0.001;
      this.cue('pop', { gain: 1 });
      this.bits.emit({ x: 610, y: 1250 }, 46, { angle: -Math.PI / 2, spread: 2.2, speed: [250, 620], life: [0.8, 1.6], size: [4, 11] });
      for (const c of [this.nieves, this.pina, this.casita]) c.hop(420);
    }
    if (this.bolo.rise > 0 && this.bolo.rise < 1) {
      const u = clamp((t - T_POP) / 0.35);
      this.bolo.rise = Math.max(0.001, 1 - (1 - u) ** 3);
      if (u >= 1) { this.bolo.rise = 1; this.bolo.kick(7); }
    }
    this.bolo.coins = i >= 7 ? 1 : 0;
    this.bolo.shades = ramp(t, L[12].at + 0.6, L[12].at + 1.1);
    if (i === 12) this.bolo.intent.lean = 0.06;
    // the shake
    const sh = envelope(t, T_SHAKE0, T_SHAKE0 + 0.08, T_SHAKE1 - 0.25, T_SHAKE1);
    this.shakeX = Math.sin(t * 34) * 34 * sh;
    this.shakeY = Math.cos(t * 27) * 16 * sh;
    this.shakeRot = Math.sin(t * 29 + 1) * 0.05 * sh;
    this.level('rattle', sh);
    if (sh > 0.2 && t >= this.nextHop) {
      this.nextHop = t + 0.16;
      const cs = [this.nieves, this.pina, this.casita, this.bolo], c = cs[Math.floor(hash(Math.floor(t * 50)) * 4)];
      c.hop(300 + hash(Math.floor(t * 70)) * 300);
      c.intent.lean = (hash(Math.floor(t * 30)) - 0.5) * 0.4;
      this.cue('clink', { gain: 0.35 + hash(Math.floor(t * 90)) * 0.3, pan: (hash(Math.floor(t * 13)) - 0.5) * 1.2 });
      this.glitter.emit({ x: G.x + (hash(Math.floor(t * 41)) - 0.5) * 500, y: 1230 }, 6, { angle: -Math.PI / 2, spread: 1.5, speed: [200, 500], life: [1.5, 3], size: [2, 4] });
    }
    for (const c of [this.nieves, this.pina, this.casita, this.bolo]) c.tilt.vel.x += this.shakeRot * 0.6;
    // lonely flakes
    FLAKES.forEach((f, k) => {
      if (!this.flakeDone[k] && t >= f.at + 2.3) { this.flakeDone[k] = true; this.cue('flake', { gain: 0.4, data: { k } }); }
    });
    // glitter rain
    if (t >= T_GLITTER && t < T_GLITTER + 2.6) {
      const n = Math.floor(t * 120) - Math.floor((t - dt) * 120);
      for (let k = 0; k < n; k++) {
        const s = Math.floor(t * 120) + k;
        this.glitter.emit({ x: G.x - 330 + hash(s) * 660, y: G.y - 300 + hash(s + 7) * 80 }, 1, { angle: Math.PI / 2, spread: 0.6, speed: [40, 120], life: [2.5, 4], size: [2, 4.5] });
      }
      if (Math.floor(t * 6) !== Math.floor((t - dt) * 6)) this.cue('sparkle', { gain: 0.35, pan: (hash(Math.floor(t * 6)) - 0.5) });
    }
    // chimney smoke
    if (t >= this.nextSmoke) {
      this.nextSmoke = t + 0.22;
      this.smoke.emit(this.casita.chimney(), 1, { angle: -Math.PI / 2, spread: 0.5, speed: [20, 40], life: [1.6, 2.4], size: [8, 14] });
    }
    for (const c of Object.values(this.cast)) c.update(dt, t);
    this.bits.update(dt);
    this.glitter.update(dt);
    this.smoke.update(dt);
  }

  protected lateUpdate(t: number, dt: number): void {
    if (this.settling) return;
    const { id, f } = this.framing(t);
    if (id !== this.shot) {
      this.shot = id;
      this.shotAt = t;
      this.cam.cut(f);
      if (id !== 'pop') this.cue('whoosh', { gain: 0.35 });
    } else this.cam.frame(f, dt, t);
    const z = this.cam.zoom;
    for (const c of Object.values(this.cast)) c.lens = z ** -0.55;
  }

  probe() {
    return {
      ...super.probe(), shot: this.shot, line: lineAt(this.time), rise: +this.bolo.rise.toFixed(2), nx: Math.round(this.nieves.x),
      zoom: +this.cam.zoom.toFixed(2), glitter: this.glitter.list.length, shotAt: +this.shotAt.toFixed(2),
    };
  }

  protected draw(t: number): void {
    const { ctx, paper, cam } = this;
    ctx.fillStyle = '#1b1840';
    ctx.fillRect(0, 0, W, H);
    paper.layer(1, () => cam.layer(paper, 0.6, v => drawRoom(paper, v, t)), 'source-over', 'blur(5px)');
    const i = lineAt(t);
    cam.layer(paper, B.depth, () => drawBeachGlobe(paper, t, i === 5 || i >= 12 ? 1 : 0.4, 1));
    cam.layer(paper, 1, v => {
      drawShelf(paper, v);
      ctx.save();
      ctx.translate(G.x + this.shakeX, G.y + this.shakeY);
      ctx.rotate(this.shakeRot);
      ctx.translate(-G.x, -G.y);
      drawBase(paper);
      paper.clip(globePoly(), () => {
        drawInteriorBack(paper, t, 0);
        // the few flakes still in the globe
        if (t < L[10].at + 0.9) drawSnow(ctx, { seed: 5, density: 1.1, period: 1.6, speed: [30, 55], drift: 6, sway: 12, swayRate: 0.5, size: [2.5, 5], color: '#ffffff', alpha: [0.6, 0.95] }, { from: G.x - G.r, to: G.x + G.r, top: G.y - G.r, bottom: 1240 }, t);
        // smoke
        this.smoke.draw((p, u) => {
          ctx.fillStyle = `rgba(235,240,255,${0.35 * (1 - u)})`;
          ctx.beginPath(); ctx.arc(p.x + Math.sin(p.age * 2 + p.seed * 6) * 8, p.y, p.size * (1 + u * 1.5), 0, Math.PI * 2); ctx.fill();
        });
        this.casita.draw(paper, t);
        this.pina.draw(paper, t);
        const holeOpen = clamp((t - (T_POP - 0.25)) / 0.2);
        const bald = 0.6 + 1.4 * ramp(t, L[9].at, L[9].at + 1.4) + 0.4 * ramp(t, T_SHAKE0, T_SHAKE1);
        drawGround(paper, holeOpen, bald);
        if (this.bolo.rise > 0) {
          const lip = [{ x: G.x - G.r, y: G.y - G.r }, { x: G.x + G.r, y: G.y - G.r }, { x: G.x + G.r, y: 1258 }, { x: G.x - G.r, y: 1258 }];
          if (this.bolo.rise < 1) paper.clip(lip, () => this.bolo.draw(paper, t)); else this.bolo.draw(paper, t);
        }
        this.nieves.draw(paper, t);
        // snow chunks from the pop
        this.bits.draw((p, u) => {
          ctx.fillStyle = `rgba(250,253,255,${1 - u * 0.5})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
        });
        // glitter (purpurina): flat flecks that flip
        this.glitter.draw((p, u) => {
          const flip = Math.abs(Math.cos(p.age * 9 + p.seed * 20));
          ctx.fillStyle = p.seed < 0.5 ? `rgba(255,216,77,${1 - u * 0.3})` : `rgba(255,95,168,${1 - u * 0.3})`;
          ctx.fillRect(p.x - p.size, p.y - p.size * flip, p.size * 2, p.size * 2 * flip + 0.6);
          if (flip > 0.92) { ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(p.x - 1, p.y - 1, 2, 2); }
        });
        // three lonely flakes
        if (i === 11 || i === 12) for (const f of FLAKES) {
          const a = t - f.at;
          if (a < 0) continue;
          const y = Math.min(G.y - 330 + a * 150, snowTop(f.x) + 10), x = f.x + Math.sin(a * 2.5) * 14;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
        }
        // inner shadow at the bottom of the glass
        const g = ctx.createRadialGradient(G.x, G.y, G.r * 0.75, G.x, G.y, G.r);
        g.addColorStop(0, 'rgba(10,20,60,0)');
        g.addColorStop(1, 'rgba(10,20,60,0.35)');
        ctx.fillStyle = g;
        ctx.fillRect(G.x - G.r, G.y - G.r, G.r * 2, G.r * 2);
      });
      drawGlass(ctx, G, G.r, 1);
      ctx.restore();
    });
    vignette(ctx, [8, 4, 24], 0.55, 0.5);
    // dark band behind the subtitles
    const sg = ctx.createLinearGradient(0, 1480, 0, 1920);
    sg.addColorStop(0, 'rgba(12,8,26,0)');
    sg.addColorStop(0.35, 'rgba(12,8,26,0.55)');
    sg.addColorStop(1, 'rgba(12,8,26,0.8)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 1480, W, 440);
    if (t < 0.3) wash(ctx, '#ffffff', 0.7 * (1 - t / 0.3), 'screen');
    if (Math.abs(t - T_POP) < 0.15) wash(ctx, '#ffffff', 0.45 * (1 - Math.abs(t - T_POP) / 0.15), 'screen');
    grain(ctx, Math.floor(t * 30), 0.06);
    titleRibbon(paper, t);
    subtitles(ctx, t, 1690);
    progress(ctx, t);
    if (t > DUR - 0.35) wash(ctx, '#000000', (t - (DUR - 0.35)) / 0.35);
  }

  soundtrack(sr: number): Stereo {
    const mix = new Mixer(this.videoLength, sr).bus('music', { gain: 0.32, reverb: 0.35 }).bus('sfx', { gain: 0.8, reverb: 0.15 });
    const vt = (t: number) => this.videoTime(t);
    // music box over a plucked bass, 116 bpm, D dorian; cut for the shake, back for the glitter
    const beat = 60 / 116;
    const mel = ['D5', 'F5', 'A5', 'G5', 'F5', 'E5', 'D5', 'A4', 'C5', 'E5', 'G5', 'F5', 'E5', 'C5', 'D5', '-'];
    const bass = ['D3', 'D3', 'C3', 'C3', 'B2', 'B2', 'A2', 'A2'];
    const quiet = (t: number) => (t > T_SHAKE0 - 0.1 && t < T_GLITTER) || t > L[13].at + 0.2;
    for (let b = 0; b * beat < DUR; b++) {
      const at = b * beat;
      if (quiet(at)) continue;
      for (const half of [0, 0.5]) {
        const n = mel[(b * 2 + half * 2) % 16];
        if (n !== '-') mix.add('music', vt(at + half * beat), instrument.musicBox(note(n), sr), { gain: 0.5, pan: 0.2 });
      }
      if (b % 2 === 0) mix.add('music', vt(at), instrument.bass(note(bass[(b / 2) % 8]), sr), { gain: 0.6 });
      if (b % 4 === 2) mix.add('music', vt(at), voice.noise({ duration: 0.12, seed: b, filter: 'highpass', freq: 6000, decay: 0.05 }, sr), { gain: 0.25 });
    }
    for (const c of this.sound.cues) {
      const at = vt(c.at), g = c.gain ?? 1, pan = c.pan ?? 0;
      switch (c.name) {
        case 'hit':
          mix.add('sfx', at, layer(sr,
            { buffer: voice.thump({ duration: 0.4, seed: c.seed, from: 160, to: 45, sweep: 0.12, decay: 0.2, click: 0.5 }, sr), gain: 0.9 },
            { buffer: instrument.chime(note('A6'), sr), gain: 0.35 }), { gain: g, pan });
          break;
        case 'whoosh':
          mix.add('sfx', at - 0.05, voice.noise({ duration: 0.3, seed: c.seed, filter: 'bandpass', freq: (t: number) => 300 + t * 9000, q: 1.2, attack: 0.08, decay: 0.12 }, sr), { gain: g * 0.6, pan });
          break;
        case 'pop':
          mix.add('sfx', at, layer(sr,
            { buffer: voice.thump({ duration: 0.5, seed: c.seed, from: 220, to: 60, sweep: 0.08, decay: 0.25, click: 0.8 }, sr), gain: 1 },
            { buffer: voice.noise({ duration: 0.5, seed: c.seed + 1, filter: 'bandpass', freq: 2300, crackle: 0.85, decay: 0.2 }, sr), gain: 0.7 },
            { buffer: voice.tone({ freq: (t: number) => 400 + t * 2400, length: 0.18, wave: 'triangle', cutoff: 3000 }, sr), gain: 0.4, delay: 0.05 }), { gain: g });
          break;
        case 'coins':
          for (let k = 0; k < 5; k++) mix.add('sfx', at + k * 0.07, voice.bell({ freq: 2400 + k * 310, duration: 0.5, ratio: 3.1, index: 1.2, decay: 0.2 }, sr), { gain: g * 0.4, pan: 0.3 });
          break;
        case 'clink':
          mix.add('sfx', at, voice.bell({ freq: 1800 + hash(c.seed) * 1600, duration: 0.4, ratio: 2.7, index: 1.5, decay: 0.12 }, sr), { gain: g * 0.5, pan });
          break;
        case 'flake':
          mix.add('sfx', at, instrument.chime(note(['E6', 'C6', 'A5'][(c.data?.k as number) ?? 0]), sr), { gain: g });
          break;
        case 'sparkle':
          for (let k = 0; k < 3; k++) mix.add('sfx', at + k * 0.05, voice.bell({ freq: 3200 + k * 700 + hash(c.seed + k) * 500, duration: 0.4, ratio: 7.1, index: 1, decay: 0.15 }, sr), { gain: g * 0.4, pan });
          break;
        case 'sting':
          for (const [k, n] of ['D4', 'F4', 'A4', 'D5'].entries()) mix.add('music', at + k * 0.06, instrument.musicBox(note(n), sr), { gain: 0.7 });
          mix.add('music', at, instrument.pad(note('D3'), 2.2, sr), { gain: 0.35 });
          break;
      }
    }
    // rattle of the shake: crackly glass-and-snow bed following the level
    const rattle = this.sound.track('rattle');
    const t0 = vt(T_SHAKE0 - 0.1), len = T_SHAKE1 - T_SHAKE0 + 0.4;
    mix.add('sfx', t0, voice.noise({ duration: len, seed: 99, filter: 'bandpass', freq: 3200, q: 0.7, crackle: 0.9, level: (u: number) => rattle(this.sceneTime(t0 + u)) * 0.6 }, sr), { gain: 0.8 });
    mix.add('sfx', t0, voice.noise({ duration: len, seed: 98, filter: 'lowpass', freq: 300, level: (u: number) => rattle(this.sceneTime(t0 + u)) }, sr), { gain: 0.6 });
    return mix.render({ reverb: { room: 0.6, damp: 0.5 }, ceiling: -1, fadeIn: 0.05, fadeOut: 0.35 });
  }
}
