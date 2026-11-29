import {
  Camera, Mixer, Particles, Stage, circlePoly, clamp, easeInOut, fillGradient, grain, hash, instrument, keys, lerp, noise1,
  note, ramp, smoothstep, vignette, voice, type Framing, type Stereo, type V,
} from '../../src';
import { Sock } from './Sock';
import TIMINGS from './timings.json';

const W = 1080, H = 1920;
const C: V = { x: 540, y: 800 };
const R = 430;
const LINES = TIMINGS.lines as { who: string; text: string; at: number; dur: number }[];
const at = (i: number) => LINES[i].at;
const end = (i: number) => LINES[i].at + LINES[i].dur;
const DOOR_OPEN = at(10) + 1.4;
const HAND_IN = at(10) + 1.9;
const PIN_AT = at(10) + 3.6;

const WHO: Record<string, { label: string; color: string }> = {
  lucia: { label: 'LUCÍA', color: '#ff5a7a' },
  rombo: { label: 'ROMBO', color: '#7aa2ff' },
  media: { label: 'DOÑA MEDIA', color: '#f0b45a' },
  rafa: { label: 'RAFA', color: '#ff8fc0' },
};

const rel = (x: number, y: number): V => ({ x: C.x + x, y: C.y + y });

export class TamborScene extends Stage {
  private readonly cam = new Camera(540, { width: W, height: H, stiffness: 7, damping: 5.5, handheld: 4, ease: 3 });
  private readonly lucia: Sock;
  private readonly rombo: Sock;
  private readonly media: Sock;
  private readonly rafa: Sock;
  private readonly cast: Sock[];
  private readonly splash = new Particles({ seed: 7, gravity: -260, drag: 1.6 });
  private drum = 0;
  private spin = 0;
  private wl = 150;
  private shot = -1;
  private bulge = 0;
  private hand: V = { x: 900, y: 2300 };
  private grip = 0;
  private pin = { y: -400, on: false };
  private popped = false;
  private fired = new Set<string>();

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: TIMINGS.duration, width: W, height: H, fps: 30, preroll: 0.6 });
    this.paper.light = { x: 0.5, y: 0.85 };
    const bl = (o: number) => Array.from({ length: 14 }, (_, i) => 1.3 + i * 2.7 + o);
    this.lucia = new Sock('lucia', { seed: 11, h: 230, w: 112, base: '#fbf4ea', dark: '#c9bfd6', cuff: '#e5304f', heel: '#f2dfe4', pattern: 'dots', ink: '#e5304f', eye: 21, blinks: bl(0) }, rel(-150, 90));
    this.rombo = new Sock('rombo', { seed: 23, h: 220, w: 106, base: '#5f7fbf', dark: '#2c3b6e', cuff: '#28355f', heel: '#28355f', pattern: 'argyle', ink: '#f2c14e', ink2: '#35457d', eye: 20, blinks: bl(0.9) }, rel(150, 70));
    this.media = new Sock('media', { seed: 37, h: 330, w: 80, base: '#e8c4a0', dark: '#b88a68', cuff: '#d9b089', heel: '#d4a983', pattern: 'nylon', ink: '#f6e6d2', eye: 16, glasses: true, blinks: bl(1.7) }, rel(20, -10));
    this.rafa = new Sock('rafa', { seed: 51, h: 225, w: 110, base: '#ff9cc4', dark: '#c25d8a', cuff: '#ffe9f1', heel: '#9a9aa8', pattern: 'stripes', ink: '#2c3b6e', ink2: '#e5304f', eye: 21, blinks: bl(0.4) }, rel(120, 250));
    this.media.lean = -0.18;
    this.media.facing = -1;
    this.rombo.facing = -1;
    this.rafa.visible = false;
    this.cast = [this.media, this.lucia, this.rombo, this.rafa];
  }

  protected start(): void {
    this.shot = 0;
    this.cam.cut(this.framing(0, 0));
  }

  private talking(t: number): string | null {
    for (const l of LINES) if (t >= l.at && t <= l.at + l.dur) return l.who;
    return null;
  }

  private once(name: string, when: number, t: number, fire: () => void): void {
    if (t >= when && !this.fired.has(name)) { this.fired.add(name); fire(); }
  }

  protected update(t: number, dt: number): void {
    const { lucia: lu, rombo: ro, media: me, rafa: ra } = this;
    for (const s of this.cast) s.rest();
    if (this.settling) { for (const s of this.cast) s.update(dt, 0); return; }

    // the drum: spin-down from the centrifuge, a lazy tumble, a stop at the beep
    const target = t < at(10) + 0.3 ? lerp(16, 1.1, ramp(t, 0.1, 2.6)) : 0;
    this.spin += (target - this.spin) * (1 - Math.exp(-dt * (t < 3 ? 6 : 2)));
    this.drum += this.spin * dt;
    this.wl = keys(t, [[0, 150], [at(10) + 0.4, 150], [DOOR_OPEN - 0.2, 470]]);
    const water = C.y + this.wl;
    this.splash.update(dt);

    // who talks
    const who = this.talking(t);
    for (const s of this.cast) if (s.name === who) s.intent.talk = 1;
    const narr = who === 'narrador';

    // positions per line
    const bob = this.wl < 400 ? 1 : 0.15;
    for (const s of this.cast) s.bob = bob;
    if (t < at(1)) {
      // centrifuge: Lucía whirls around the drum, slowing down
      const a = -2.2 + 16 * 0.7 * (1 - Math.exp(-t / 0.7)) * 1.0;
      const r = lerp(250, 0, ramp(t, 1.4, 2.5));
      const home = rel(-150, 90);
      const p = { x: lerp(home.x, C.x + Math.cos(a) * r, r / 250), y: lerp(home.y, C.y + Math.sin(a) * r + 60, r / 250) };
      lu.place(p);
      lu.lean = a + Math.PI / 2;
      if (r < 1) lu.lean = 0;
      lu.intent.wide = 1; lu.intent.brow = 0.5;
      ro.target = rel(330, -330); me.target = rel(-40, -480);
    } else {
      lu.lean = 0;
      lu.target = rel(-150, 90);
      me.target = t < at(3) - 0.6 ? rel(30, -460) : rel(20, -10);
      ro.target = t < at(2) - 0.5 ? rel(330, 40) : rel(150, 70);
    }
    if (t >= at(2) && t < end(2)) { ro.target = rel(-10, 60); ro.lean = -0.25; ro.intent.look = lu.head(); lu.intent.look = ro.head(); }
    else ro.lean = 0;
    if (t >= at(3) && t < end(3)) {
      me.lean = -0.4; me.intent.look = rel(140, 260); lu.intent.look = me.head(); ro.intent.look = me.head();
      if (t > at(3) + 2.4) { lu.intent.wide = 0.6; ro.intent.wide = 0.6; }
    }
    if (t >= at(4) && t < end(4)) { lu.intent.brow = -1; lu.intent.wide = 0.3; ro.intent.look = lu.head(); me.intent.look = lu.head(); }
    this.once('jump4', at(4), t, () => { lu.kick(-7); this.cue('boing', { gain: 0.8 }); });
    if (t >= at(5) && t < at(6)) {
      for (const s of [lu, ro, me]) { s.intent.look = rel(120, 260); s.intent.wide = 0.4; }
      this.bulge = ramp(t, at(5), at(5) + 0.4);
    }
    this.once('rumble5', at(5) + 0.3, t, () => this.cue('wobble', { gain: 0.7 }));
    // Rafa pops out of the duvet cover
    this.once('pop', at(6) - 0.05, t, () => {
      this.popped = true; this.bulge = 0;
      ra.visible = true; ra.place(rel(110, 260)); ra.target = rel(130, 90); ra.kick(-9); ra.facing = -1;
      this.splash.emit(rel(110, 200), 46, { angle: -Math.PI / 2, spread: 1.6, speed: [120, 520], life: [0.6, 1.4], size: [6, 22] });
      this.cue('pop', { gain: 1 });
      ro.target = rel(270, -90); ro.kick(6);
    });
    if (this.popped) {
      ra.intent.look = lu.head();
      if (t < at(7)) { lu.intent.wide = 1; ro.intent.wide = 1; me.intent.wide = 0.7; ra.intent.brow = -0.6; }
      if (t >= at(7) && t < end(7)) { ro.intent.wide = 1.2; ro.intent.look = ra.head(); lu.intent.look = ra.head(); }
      if (t >= at(8) && t < at(10)) {
        ra.intent.brow = -0.8; ra.lean = -0.2;
        if (t > at(8) + 1.6) { lu.intent.sad = 0.6; lu.intent.look = { x: lu.heel().x, y: lu.heel().y + 200 }; }
      }
      if (t >= at(9) && t < at(10)) { lu.intent.sad = 1; ro.intent.look = lu.head(); me.intent.look = lu.head(); ra.intent.look = lu.head(); }
    }
    lu.dye = smoothstep(at(8) + 1.2, at(9), t) * 0.9 + 0.08;
    ra.tint = 0;
    // the beep, the drain, the door, the hand, the clothespin
    this.once('beep1', at(10) + 0.05, t, () => this.cue('beep', { gain: 0.6 }));
    this.once('beep2', at(10) + 0.4, t, () => this.cue('beep', { gain: 0.6, pitch: 1.0 }));
    this.once('drain', at(10) + 0.5, t, () => this.cue('drain', { gain: 0.8 }));
    this.once('door', DOOR_OPEN - 0.3, t, () => this.cue('door', { gain: 0.9 }));
    if (t >= at(10) + 0.6) {
      // drained: everyone sinks to the bottom of the drum
      lu.target = rel(-190, 300); ro.target = rel(230, 300); me.target = rel(-20, 290); me.lean = -0.1;
      if (t < HAND_IN + 0.8) ra.target = rel(130, 260);
      for (const s of this.cast) if (s !== ra || t < HAND_IN + 0.8) s.intent.look = s.intent.look ?? { x: 900, y: 1500 };
    }
    // the hand reaches in for Rafa, takes him to Doña Media
    const reach = ramp(t, HAND_IN, HAND_IN + 0.8), carry = ramp(t, HAND_IN + 0.9, HAND_IN + 1.6), back = ramp(t, PIN_AT + 0.2, PIN_AT + 1.0);
    const grabAt = rel(150, 140), dropAt = rel(50, 240);
    const from = { x: 980, y: 2200 };
    const hp = carry > 0 ? { x: lerp(grabAt.x, dropAt.x - 10, easeInOut(carry)), y: lerp(grabAt.y, dropAt.y - 120, easeInOut(carry)) } : { x: lerp(from.x, grabAt.x, easeInOut(reach)), y: lerp(from.y, grabAt.y, easeInOut(reach)) };
    this.hand = back > 0 ? { x: lerp(hp.x, from.x, easeInOut(back)), y: lerp(hp.y, from.y + 200, easeInOut(back)) } : hp;
    this.grip = carry > 0 && back === 0 ? 1 : 0;
    if (this.grip) { ra.place({ x: this.hand.x - 10, y: this.hand.y + 120 }); ra.lean = 0.15; ra.intent.wide = 1; ra.intent.look = me.head(); }
    if (t >= PIN_AT - 0.6) { ra.target = { x: dropAt.x + 75, y: dropAt.y }; ra.lean = -0.06; me.facing = 1; me.lean = 0.08; }
    // clothespin drops on the pair
    const pinT = ramp(t, PIN_AT - 0.45, PIN_AT);
    this.pin.y = lerp(-500, dropAt.y + 75, pinT * pinT);
    this.once('pin', PIN_AT, t, () => { this.pin.on = true; this.cue('clack', { gain: 1 }); me.kick(4); ra.kick(4); });
    if (t >= PIN_AT) {
      ra.intent.wide = 1; ra.intent.look = me.head();
      if (t >= at(11)) { me.intent.happy = 1; me.intent.wink = 1; }
      lu.intent.sad = 1; lu.intent.look = me.head();
    }
    if (t >= at(12)) { lu.intent.sad = 1; lu.intent.look = { x: 540, y: 2000 }; }
    if (narr && t > at(1) && t < at(2)) { for (const s of [lu, ro, me]) s.intent.look = rel(0, 500); }

    this.level('spin', this.spin);
    this.level('water', water);
    for (const s of this.cast) s.update(dt, t);
  }

  private framing(shot: number, t: number): Framing {
    const { lucia: lu, rombo: ro, media: me, rafa: ra } = this;
    const face = (s: Sock, zoom: number, dy = 120): Framing => { const h = s.head(); return { x: clamp(h.x, 380, 700), y: h.y + dy / zoom + 60, zoom }; };
    const mid = (a: Sock, b: Sock, zoom: number): Framing => { const p = a.head(), q = b.head(); return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 + 180 / zoom, zoom }; };
    switch (shot) {
      case 0: return { x: 540, y: 880, zoom: 1.3 + ramp(t, 0, 2.5) * 0.2, handheld: 16 };
      case 1: return { x: 540, y: 960 - ramp(t, at(1), end(1)) * 40, zoom: 0.92 + ramp(t, at(1) + 1, end(1)) * 0.1, handheld: 3 };
      case 2: return { ...mid(lu, ro, 1.55), handheld: 4 };
      case 3: return { x: 600, y: 860, zoom: 1.12, handheld: 4 };
      case 4: return { ...face(lu, 2.0), handheld: 13 };
      case 5: return { x: 640, y: 1080 + noise1(t * 3, 4) * 6, zoom: 1.5, handheld: 6 };
      case 6: return { ...face(ra, 1.6 - ramp(t, at(6), end(6)) * 0.25), handheld: 15 };
      case 7: return { ...face(ro, 2.05), handheld: 12 };
      case 8: return { ...face(ra, 1.75), handheld: 5 };
      case 9: return { x: lu.pos.pos.x + 10, y: lu.pos.pos.y - 40, zoom: 2.0 + ramp(t, at(8) + 1.6, at(9) + 1.4) * 0.35, handheld: 4 };
      case 10: return { x: 540, y: 960, zoom: 0.9, handheld: 3 };
      case 11: return { ...mid(me, ra, 1.7), handheld: 4 };
      default: return { x: lu.head().x + 30, y: lu.head().y + 170, zoom: lerp(2.0, 1.15, ramp(t, at(12), at(12) + 3.5)), handheld: 3 };
    }
  }

  private shotAt(t: number): number {
    const cuts = [0, at(1), at(2), at(3), at(4), at(5), at(6), at(7), at(8), at(8) + 1.6, at(10), at(11), at(12)];
    let s = 0;
    for (let i = 0; i < cuts.length; i++) if (t >= cuts[i] - 0.001) s = i;
    return s;
  }

  protected lateUpdate(t: number, dt: number): void {
    if (this.settling) return;
    const s = this.shotAt(t);
    const f = this.framing(s, t);
    if (s !== this.shot) { this.shot = s; this.cam.cut(f); }
    else this.cam.frame(f, dt, t);
  }

  probe() {
    return {
      ...super.probe(), shot: this.shot, spin: +this.spin.toFixed(2), level: Math.round(this.wl),
      lucia: this.lucia.head(), rafa: this.rafa.visible ? this.rafa.head() : null, hand: this.hand, zoom: +this.cam.zoom.toFixed(2),
    };
  }

  // ───────────────────────────── drawing ─────────────────────────────

  protected draw(t: number): void {
    const { ctx, paper, cam } = this;
    fillGradient(ctx, [[0, '#0a3d45'], [0.55, '#0f5963'], [1, '#08323a']]);
    const lens = cam.zoom ** -0.55;
    cam.layer(paper, 0.6, v => this.drawWall(v.from, v.to, v.top, v.bottom, t));
    cam.layer(paper, 1, () => {
      this.drawMachine(t, lens);
      paper.clip(circlePoly(C, R, 64), () => this.drawDrum(t, lens));
      this.drawGasket(lens);
      this.drawDoor(t, lens);
      this.drawHand(lens);
    });
    vignette(ctx, [4, 20, 26], 0.5, 0.5);
    grain(ctx, Math.floor(t * 30), 0.06);
    this.drawOverlay(t);
  }

  private drawWall(from: number, to: number, top: number, bottom: number, t: number): void {
    const { paper } = this;
    // pegboard wall with soft neon strips
    paper.piece([{ x: from, y: top }, { x: to, y: top }, { x: to, y: bottom }, { x: from, y: bottom }], '#0e5660', { seed: 2, tear: 0, shadow: 0, edge: false, texture: 0.4 });
    const ctx = paper.context;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let y = Math.floor(top / 60) * 60; y < bottom; y += 60) for (let x = Math.floor(from / 60) * 60; x < to; x += 60) { ctx.beginPath(); ctx.arc(x + 30, y + 30, 5, 0, Math.PI * 2); ctx.fill(); }
    const pulse = 0.75 + 0.25 * Math.sin(t * 2.3);
    for (const nx of [130, 950]) {
      const g = ctx.createLinearGradient(nx - 90, 0, nx + 90, 0);
      g.addColorStop(0, 'rgba(255,79,154,0)'); g.addColorStop(0.5, `rgba(255,79,154,${0.35 * pulse})`); g.addColorStop(1, 'rgba(255,79,154,0)');
      ctx.fillStyle = g; ctx.fillRect(nx - 90, top, 180, bottom - top);
    }
    ctx.restore();
  }

  private drawMachine(t: number, lens: number): void {
    const { paper } = this;
    // neighbour machines at the edges
    for (const [x0, seed] of [[-760, 70], [1100, 71]] as const) {
      paper.piece([{ x: x0, y: 120 }, { x: x0 + 700, y: 120 }, { x: x0 + 700, y: 1820 }, { x: x0, y: 1820 }], '#d8d2c8', { seed, tear: 1.2, shadow: 14, shade: { color: 'rgba(0,30,40,0.3)', width: 30 } });
      const cx = x0 + 350;
      paper.blob(circlePoly({ x: cx, y: 800 }, 380, 40), '#9aa4ab', { seed: seed + 5, tear: 1 });
      paper.blob(circlePoly({ x: cx, y: 800 }, 320, 40), '#24363f', { seed: seed + 6, tear: 1 });
    }
    // our machine: enamel front
    paper.piece([{ x: 50, y: 120 }, { x: 1030, y: 120 }, { x: 1030, y: 1820 }, { x: 50, y: 1820 }], '#f4eee4', { seed: 80, tear: 1.4, shadow: 18, rim: { color: '#ffffff', width: 6 * lens }, shade: { color: 'rgba(30,40,60,0.22)', width: 40 } });
    // top control strip
    paper.piece([{ x: 50, y: 120 }, { x: 1030, y: 120 }, { x: 1030, y: 300 }, { x: 50, y: 300 }], '#e6ddd0', { seed: 81, tear: 1, shadow: 4 });
    // big number 3 badge
    paper.sheet({ shadow: 6, rim: { color: '#fff', width: 3 } }, () => {
      paper.blob(circlePoly({ x: 150, y: 210 }, 62, 24), '#ff4f9a', { seed: 82, tear: 1 });
      paper.text('3', { x: 150, y: 245 }, { font: '900 96px "Archivo Black", Montserrat, sans-serif', color: '#fff8f0', align: 'center' });
    });
    // display
    paper.piece([{ x: 250, y: 165 }, { x: 660, y: 165 }, { x: 660, y: 255 }, { x: 250, y: 255 }], '#123238', { seed: 83, tear: 0.8, shadow: 3 });
    const mins = t < at(10) ? Math.max(1, 12 - Math.floor(t / 3)) : 0;
    const label = t < at(10) ? `ALGODÓN 40°  0:${String(mins).padStart(2, '0')}` : 'FIN  0:00';
    const ctx = paper.context;
    ctx.save();
    ctx.font = '800 40px Montserrat, sans-serif';
    ctx.fillStyle = t >= at(10) && Math.floor(t * 4) % 2 ? '#ff7fb0' : '#7ff5e0';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12;
    ctx.fillText(label, 272, 226);
    ctx.restore();
    // dial
    const da = t < at(10) ? -0.8 : 1.6;
    paper.sheet({ shadow: 8, rim: { color: '#fff', width: 3 } }, () => {
      paper.blob(circlePoly({ x: 880, y: 210 }, 70, 30), '#c9cfd4', { seed: 84, tear: 0.8 });
      paper.blob(circlePoly({ x: 880, y: 210 }, 50, 30), '#e9edf0', { seed: 85, tear: 0.6 });
      paper.inside(() => paper.tube([{ x: 880, y: 210 }, { x: 880 + Math.cos(da) * 46, y: 210 + Math.sin(da) * 46 }], 12, 10, '#ff4f9a', { seed: 86, tear: 0.4 }));
    });
    // little indicator lights
    for (let i = 0; i < 3; i++) {
      const on = i === (t < at(10) ? Math.floor(t * 2) % 3 : 2);
      paper.blob(circlePoly({ x: 720 + i * 30, y: 210 }, 9, 10), on ? '#ffd23f' : '#8f8778', { seed: 87 + i, tear: 0.3, shadow: 2 });
    }
    // soap drawer line and feet
    paper.line([{ x: 70, y: 1340 }, { x: 1010, y: 1340 }], 'rgba(60,60,80,0.25)', 3);
    paper.line([{ x: 70, y: 1760 }, { x: 1010, y: 1760 }], 'rgba(60,60,80,0.25)', 3);
  }

  private drawDrum(t: number, lens: number): void {
    const { paper } = this;
    const ctx = paper.context;
    // steel drum, perforated, turning
    const g = ctx.createRadialGradient(C.x - 60, C.y - 80, 40, C.x, C.y, R);
    g.addColorStop(0, '#9fb3bd'); g.addColorStop(0.7, '#5b7280'); g.addColorStop(1, '#2a3a44');
    ctx.fillStyle = g; ctx.fillRect(C.x - R, C.y - R, R * 2, R * 2);
    ctx.save();
    ctx.translate(C.x, C.y); ctx.rotate(this.drum);
    ctx.fillStyle = 'rgba(15,25,32,0.55)';
    for (let rr = 40; rr < R + 20; rr += 34) {
      const n = Math.floor((rr * Math.PI * 2) / 36);
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + rr * 0.01; ctx.beginPath(); ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 5, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
    // motion streaks while spinning fast
    if (this.spin > 3) {
      ctx.save();
      ctx.globalAlpha = clamp((this.spin - 3) / 10) * 0.5;
      ctx.strokeStyle = '#e9f6ff'; ctx.lineWidth = 6;
      for (let i = 0; i < 14; i++) { const r0 = 120 + hash(i) * 300, a0 = this.drum + i * 1.3; ctx.beginPath(); ctx.arc(C.x, C.y, r0, a0, a0 + 0.9); ctx.stroke(); }
      ctx.restore();
    }
    // three lifters (paddles) on the drum wall
    for (let k = 0; k < 3; k++) {
      const a = this.drum + (k * Math.PI * 2) / 3, u = { x: Math.cos(a), y: Math.sin(a) }, n = { x: -u.y, y: u.x };
      const base = { x: C.x + u.x * (R + 10), y: C.y + u.y * (R + 10) }, tip = { x: C.x + u.x * (R - 70), y: C.y + u.y * (R - 70) };
      paper.piece([{ x: base.x + n.x * 60, y: base.y + n.y * 60 }, tip, { x: base.x - n.x * 60, y: base.y - n.y * 60 }], '#b9c6ce', { seed: 90 + k, tear: 1, shadow: 8, rim: { color: '#fff', width: 3 * lens } });
    }
    // water behind the cast, pink when the dye runs
    const water = C.y + this.wl, pinkish = smoothstep(at(8) + 1.2, at(10), t) * 0.7 + 0.12;
    const surf = (x: number) => water + Math.sin(x * 0.012 + t * 2.4) * 10 + Math.sin(x * 0.03 - t * 3.3) * 5 + (x - C.x) * Math.sin(this.drum * 0.6) * 0.05 * Math.min(1, this.spin);
    const wpoly = (): V[] => { const pts: V[] = []; for (let x = C.x - R - 20; x <= C.x + R + 20; x += 24) pts.push({ x, y: surf(x) }); pts.push({ x: C.x + R + 20, y: C.y + R + 40 }, { x: C.x - R - 20, y: C.y + R + 40 }); return pts; };
    const waterCol = mix('#56d6cf', '#ff8cc0', pinkish);
    if (this.wl < 460) paper.layer(0.75, () => paper.piece(wpoly(), waterCol, { seed: 95, tear: 1.6, shadow: 0, texture: 0.15 }));
    // pink dye clouds around Lucía (a hint from the start, a flood at the reveal)
    const lp = this.lucia.pos.pos;
    for (let i = 0; i < 6; i++) {
      const r = 30 + this.lucia.dye * 160 + i * 18, a = i * 1.1 + t * 0.3;
      paper.layer((0.08 + this.lucia.dye * 0.25) * (this.wl < 400 ? 1 : 0.4), () => paper.blob(circlePoly({ x: lp.x + Math.cos(a) * r * 0.5, y: lp.y + 40 + Math.sin(a) * r * 0.35 }, r * 0.6, 14), '#ff5f9e', { seed: 120 + i, tear: 2.4, shadow: 0, texture: 0 }));
    }
    // the duvet cover: a striped mountain of cloth with a dark opening
    this.drawDuvet(t, lens);
    for (const s of this.cast) s.draw(paper, lens);
    // splash bubbles from the pop
    this.splash.draw((p, u) => { const c = paper.context; c.save(); c.globalAlpha = (1 - u) * 0.9; c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.beginPath(); c.arc(p.x, p.y, p.size, 0, Math.PI * 2); c.stroke(); c.restore(); });
    // the clothespin
    if (t > PIN_AT - 0.5) this.drawPin(lens);
    // front water + foam + bubbles
    if (this.wl < 460) {
      paper.layer(0.3, () => paper.piece(wpoly(), waterCol, { seed: 96, tear: 1.6, shadow: 0, texture: 0 }));
      paper.sheet({ shadow: 4, rim: { color: '#ffffff', width: 3 * lens }, texture: 0.2 }, () => {
        for (let i = 0; i < 22; i++) {
          const x = C.x - R + (i / 21) * R * 2 + noise1(t * 0.4 + i, 9) * 14;
          paper.blob(circlePoly({ x, y: surf(x) - 2 }, 18 + hash(i * 5) * 22, 12), '#ffffff', { seed: 140 + i, tear: 1 });
        }
      });
      const c = paper.context;
      c.save(); c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 2.5;
      for (let i = 0; i < 34; i++) {
        const sp = 0.25 + hash(i * 3) * 0.4, ph = (t * sp + hash(i * 7)) % 1;
        const x = C.x + (hash(i * 11) - 0.5) * R * 1.7 + Math.sin(t * 2 + i) * 8, y0 = C.y + R, y1 = surf(x) + 10;
        const y = lerp(y0, y1, ph);
        if (y > y1) { c.beginPath(); c.arc(x, y, 4 + hash(i) * 9, 0, Math.PI * 2); c.stroke(); }
      }
      c.restore();
    }
    // drum shading at the rim
    const sh = ctx.createRadialGradient(C.x, C.y, R * 0.7, C.x, C.y, R);
    sh.addColorStop(0, 'rgba(0,10,20,0)'); sh.addColorStop(1, 'rgba(0,10,20,0.45)');
    ctx.fillStyle = sh; ctx.fillRect(C.x - R, C.y - R, R * 2, R * 2);
  }

  private drawDuvet(t: number, lens: number): void {
    const { paper } = this;
    const sink = smoothstep(at(10) + 0.5, DOOR_OPEN, t) * 60;
    const c = rel(70, 300 + sink);
    const b = this.bulge * (0.6 + 0.4 * Math.sin(t * 9));
    const bx = c.x + Math.sin(t * 4.2) * 70 * this.bulge;
    const pts: V[] = [
      { x: c.x - 330, y: c.y + 120 }, { x: c.x - 250, y: c.y - 40 }, { x: c.x - 120, y: c.y - 110 }, { x: bx - 40, y: c.y - 140 - b * 70 },
      { x: bx + 60, y: c.y - 150 - b * 90 }, { x: c.x + 200, y: c.y - 100 }, { x: c.x + 330, y: c.y + 30 }, { x: c.x + 330, y: c.y + 160 },
    ];
    paper.sheet({ shadow: 12, rim: { color: '#ffffff', width: 4 * lens }, shade: { color: 'rgba(20,30,70,0.3)', width: 18 * lens } }, () => {
      paper.blob(pts, '#dfeaff', { seed: 160, tear: 2 });
      paper.inside(() => {
        for (let k = -6; k <= 6; k++) paper.ribbon([{ x: c.x + k * 70 - 80, y: c.y - 220 }, { x: c.x + k * 70 + 20, y: c.y }, { x: c.x + k * 70 - 30, y: c.y + 200 }], () => 26, '#6f9cf0', { seed: 170 + k, tear: 1 });
        // fold shadows
        paper.layer(0.4, () => paper.ribbon([{ x: c.x - 220, y: c.y + 20 }, { x: c.x - 40, y: c.y - 30 }, { x: c.x + 160, y: c.y + 40 }], u => 16 * (1 - u * 0.6), '#2c3b6e', { seed: 180, tear: 1.4 }));
        // the opening, dark: Rafa comes out of here
        paper.blob(circlePoly({ x: c.x + 40, y: c.y - 70 }, 26, 16, 90), '#1b2440', { seed: 181, tear: 1.2 });
      });
    });
  }

  private drawPin(lens: number): void {
    const { paper } = this;
    const x = this.rel50().x + 10, y = this.pin.y;
    paper.sheet({ shadow: 10, rim: { color: '#fff7c2', width: 4 * lens }, shade: { color: 'rgba(120,60,0,0.3)', width: 10 * lens } }, () => {
      paper.piece([{ x: x - 40, y: y - 100 }, { x: x - 4, y: y - 100 }, { x: x - 6, y: y + 55 }, { x: x - 30, y: y + 55 }], '#ffd23f', { seed: 190, tear: 1 });
      paper.piece([{ x: x + 4, y: y - 100 }, { x: x + 40, y: y - 100 }, { x: x + 30, y: y + 55 }, { x: x + 6, y: y + 55 }], '#ffc21a', { seed: 191, tear: 1 });
      paper.blob(circlePoly({ x, y: y - 25 }, 24, 16, 40), '#c9cfd4', { seed: 192, tear: 0.6 });
    });
  }

  private rel50(): V { return rel(50, 240); }

  private drawGasket(lens: number): void {
    const { paper } = this;
    const ring = (r0: number, r1: number) => [...circlePoly(C, r1, 72), ...circlePoly(C, r0, 72).reverse()];
    paper.sheet({ shadow: 10, rim: { color: 'rgba(255,255,255,0.5)', width: 4 * lens }, shade: { color: 'rgba(0,0,0,0.4)', width: 14 * lens } }, () => {
      paper.piece(ring(R - 6, R + 46), '#3a4047', { seed: 200, tear: 1 });
    });
  }

  private drawDoor(t: number, lens: number): void {
    const { paper } = this;
    const open = smoothstep(DOOR_OPEN - 0.3, DOOR_OPEN + 0.5, t);
    const Ro = R + 95, hingeX = C.x - Ro + 10;
    const sq = Math.cos(open * 1.45);
    const cx = hingeX + (C.x - hingeX) * sq;
    const ell = (r: number, n = 72) => circlePoly({ x: cx, y: C.y }, r, n, r * sq);
    const ring = (r0: number, r1: number) => [...ell(r1), ...ell(r0).reverse()];
    // glass: tinted reflections over the drum
    if (sq > 0.05) {
      const ctx = paper.context;
      ctx.save();
      ctx.beginPath(); ell(R + 30).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.clip();
      ctx.fillStyle = `rgba(190,240,255,${0.1 + open * 0.2})`; ctx.fillRect(cx - Ro, C.y - Ro, Ro * 2, Ro * 2);
      ctx.globalAlpha = 0.28 * (1 - open * 0.5);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(cx - R * 0.35 * sq, C.y - R * 0.45, R * 0.5 * sq, R * 0.12, -0.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + R * 0.45 * sq, C.y + R * 0.5, R * 0.18 * sq, R * 0.05, -0.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    paper.sheet({ shadow: 16, rim: { color: '#ffffff', width: 6 * lens }, shade: { color: 'rgba(10,20,40,0.35)', width: 18 * lens } }, () => {
      paper.piece(ring(R + 34, Ro), '#c7d0d8', { seed: 210, tear: 0.8 });
      paper.inside(() => {
        paper.piece(ring(R + 60, R + 74), '#eef3f6', { seed: 211, tear: 0.5 });
        // handle
        paper.blob(circlePoly({ x: cx + (Ro - 10) * sq, y: C.y }, 70, 16, 26 * Math.max(0.3, sq)), '#8e9aa5', { seed: 212, tear: 0.6 });
      });
    });
  }

  private drawHand(lens: number): void {
    const { paper } = this;
    const h = this.hand;
    if (h.y > 2100) return;
    const skin = '#f2b38f', sleeve = '#e2a33b';
    paper.sheet({ shadow: 22, rim: { color: '#fff1e6', width: 5 * lens }, shade: { color: 'rgba(120,40,20,0.3)', width: 22 * lens } }, () => {
      // forearm from the bottom right, coming out of the screen
      paper.tube([{ x: h.x + 380, y: h.y + 900 }, { x: h.x + 170, y: h.y + 420 }, { x: h.x + 40, y: h.y + 150 }], 230, 170, skin, { seed: 220, tear: 1.4 });
      paper.blob([{ x: h.x - 120, y: h.y + 40 }, { x: h.x - 60, y: h.y - 60 }, { x: h.x + 80, y: h.y - 60 }, { x: h.x + 150, y: h.y + 60 }, { x: h.x + 120, y: h.y + 190 }, { x: h.x - 40, y: h.y + 200 }], skin, { seed: 221, tear: 1.2 });
      const close = this.grip;
      // fingers: pinch down over the sock cuff
      for (let i = 0; i < 4; i++) {
        const bx = h.x - 90 + i * 55, by = h.y - 30;
        const tip = { x: bx - 30 + close * 20, y: by + 70 + close * 50 + (i === 0 || i === 3 ? 0 : 20) };
        paper.tube([{ x: bx, y: by }, { x: bx - 20, y: by + 30 }, tip], 52, 40, skin, { seed: 230 + i, tear: 1 });
      }
      paper.tube([{ x: h.x + 130, y: h.y + 100 }, { x: h.x + 60, y: h.y + 150 }, { x: h.x - 10 + close * 20, y: h.y + 150 + close * 20 }], 56, 44, skin, { seed: 236, tear: 1 });
      paper.inside(() => {
        paper.tube([{ x: h.x + 420, y: h.y + 1000 }, { x: h.x + 250, y: h.y + 620 }, { x: h.x + 200, y: h.y + 520 }], 330, 300, sleeve, { seed: 240, tear: 1.6 });
        for (let k = 0; k < 6; k++) paper.line([{ x: h.x + 120 + k * 40, y: h.y + 560 - k * 6 }, { x: h.x + 200 + k * 40, y: h.y + 760 - k * 6 }], 'rgba(120,70,0,0.3)', 4);
        for (let i = 0; i < 4; i++) paper.blob(circlePoly({ x: h.x - 100 + i * 55 + this.grip * 20, y: h.y + 50 + this.grip * 50 + (i === 0 || i === 3 ? 0 : 20) }, 12, 10, 10), '#ffd9c6', { seed: 250 + i, tear: 0.4 });
      });
    });
  }

  // ───────────────────────────── overlay: progress, title ribbon, subtitles ─────────────────────────────

  private drawOverlay(t: number): void {
    const ctx = this.ctx;
    // progress bar
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, W, 16);
    ctx.fillStyle = '#ff4f9a'; ctx.fillRect(0, 0, W * clamp(t / this.duration), 16);
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(W * clamp(t / this.duration) - 8, 0, 8, 16);
    ctx.restore();
    // title ribbon
    const tin = ramp(t, 0.05, 0.35);
    if (tin > 0) {
      ctx.save();
      ctx.translate(W / 2, 92); ctx.rotate(-0.035); ctx.scale(lerp(0.6, 1, tin), lerp(0.6, 1, tin)); ctx.globalAlpha = tin;
      ctx.fillStyle = '#ffd23f';
      ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
      ctx.beginPath(); ctx.moveTo(-460, -48); ctx.lineTo(460, -48); ctx.lineTo(430, 0); ctx.lineTo(460, 48); ctx.lineTo(-460, 48); ctx.lineTo(-430, 0); ctx.closePath(); ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.font = '900 52px "Archivo Black", Montserrat, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#1a1030';
      ctx.fillText('LA FUGA DEL CALCETÍN', 0, 4);
      ctx.restore();
    }
    // subtitles
    const line = LINES.find(l => t >= l.at - 0.05 && t <= l.at + l.dur + 0.25);
    if (!line) return;
    const words = line.text.split(/\s+/);
    const weights = words.map(w => w.length + 2), total = weights.reduce((a, b) => a + b, 0);
    let acc = 0;
    const times = weights.map(w => { const s = line.at + (acc / total) * line.dur; acc += w; return s; });
    let active = 0;
    for (let i = 0; i < words.length; i++) if (t >= times[i]) active = i;
    // chunk: groups of up to 3 words (or 16 chars)
    const chunks: number[][] = [];
    let cur: number[] = [], len = 0;
    words.forEach((w, i) => {
      if (cur.length && (cur.length >= 3 || len + w.length > 16)) { chunks.push(cur); cur = []; len = 0; }
      cur.push(i); len += w.length + 1;
    });
    if (cur.length) chunks.push(cur);
    const chunk = chunks.find(c => c.includes(active)) ?? chunks[0];
    const since = t - times[chunk[0]];
    const pop = 1 + 0.12 * Math.exp(-since * 14);
    ctx.save();
    const font = (s: number) => `900 ${s}px "Archivo Black", Montserrat, sans-serif`;
    let size = 92;
    ctx.font = font(size);
    const text = chunk.map(i => words[i].toUpperCase());
    let width = text.reduce((a, w) => a + ctx.measureText(w).width, 0) + (text.length - 1) * 44;
    if (width > 880) { size = Math.floor(size * 880 / width); ctx.font = font(size); width = text.reduce((a, w) => a + ctx.measureText(w).width, 0) + (text.length - 1) * 44; }
    const y = 1560;
    ctx.translate(W / 2, y); ctx.scale(pop, pop);
    let x = -width / 2;
    ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    for (let k = 0; k < text.length; k++) {
      const i = chunk[k], w = text[k], ww = ctx.measureText(w).width;
      const on = i === active;
      ctx.save();
      ctx.translate(x + ww / 2, 0);
      if (on) ctx.scale(1.08, 1.08);
      ctx.textAlign = 'center';
      ctx.lineWidth = 18; ctx.strokeStyle = '#140a24'; ctx.strokeText(w, 0, 0);
      ctx.fillStyle = on ? '#ffd23f' : '#ffffff'; ctx.fillText(w, 0, 0);
      ctx.restore();
      x += ww + 44;
    }
    ctx.restore();
    // speaker tag
    const tag = WHO[line.who];
    if (tag) {
      ctx.save();
      ctx.font = '900 38px "Archivo Black", Montserrat, sans-serif';
      const tw = ctx.measureText(tag.label).width + 44;
      ctx.translate(W / 2, y - 92); ctx.rotate(-0.03);
      ctx.fillStyle = tag.color; ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.roundRect(-tw / 2, -28, tw, 56, 28); ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#140a24'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(tag.label, 0, 2);
      ctx.restore();
    }
  }

  // ───────────────────────────── sound ─────────────────────────────

  soundtrack(sr: number): Stereo {
    const len = this.videoLength;
    const mix = new Mixer(len, sr).bus('air', { gain: 0.5, reverb: 0.1 }).bus('sfx', { gain: 0.8, reverb: 0.2 }).bus('music', { gain: 0.32, reverb: 0.25 });
    const spin = this.sound.track('spin'), lvl = this.sound.track('water');
    // drum rumble and water slosh beds, driven by the simulation
    mix.add('air', 0, voice.noise({ duration: len, seed: 3, filter: 'lowpass', freq: v => 120 + spin(this.sceneTime(v)) * 40, level: v => clamp(0.15 + spin(this.sceneTime(v)) / 12) * 0.9 }, sr));
    mix.add('air', 0, voice.noise({ duration: len, seed: 4, filter: 'bandpass', freq: v => 600 + Math.sin(v * 2.4) * 250, q: 0.6, level: v => (lvl(this.sceneTime(v)) < C.y + 420 ? 0.22 + 0.12 * Math.sin(v * 2.4) : 0.03) }, sr), { gain: 0.6 });
    for (const c of this.sound.cues) {
      const v = this.videoTime(c.at);
      if (c.name === 'boing') mix.add('sfx', v, voice.tone({ freq: x => 220 + 180 * Math.sin(x * 30) * Math.exp(-x / 0.25) + 120 * x, length: 0.35, wave: 'sine', release: 0.1 }, sr), { gain: 0.5 });
      if (c.name === 'wobble') mix.add('sfx', v, voice.noise({ duration: 2, seed: 9, filter: 'lowpass', freq: x => 300 + 200 * Math.sin(x * 9), level: x => 0.6 * Math.abs(Math.sin(x * 4.5)) * Math.exp(-x / 1.6) }, sr), { gain: 0.9 });
      if (c.name === 'pop') {
        mix.add('sfx', v, voice.thump({ duration: 0.5, seed: 5, from: 260, to: 60, sweep: 0.06, decay: 0.25, click: 0.8 }, sr), { gain: 1 });
        mix.add('sfx', v, voice.noise({ duration: 0.8, seed: 6, filter: 'lowpass', freq: x => 5600 * Math.exp(-x * 4) + 500, decay: 0.35 }, sr), { gain: 0.7 });
        for (let i = 0; i < 7; i++) mix.add('sfx', v + 0.05 + i * 0.07, voice.tone({ freq: x => 500 + i * 90 + x * 2600, length: 0.06, wave: 'sine', release: 0.03 }, sr), { gain: 0.25, pan: (hash(i) - 0.5) * 1.2 });
      }
      if (c.name === 'beep') mix.add('sfx', v, voice.tone({ freq: 2093, length: 0.16, wave: 'square', cutoff: 5000, release: 0.02 }, sr), { gain: 0.22 });
      if (c.name === 'drain') mix.add('sfx', v, voice.noise({ duration: 1.6, seed: 12, filter: 'bandpass', freq: x => 900 - x * 400, q: 1.2, level: x => Math.min(1, x * 4) * Math.exp(-x / 1.1) * 0.8 }, sr), { gain: 0.8 });
      if (c.name === 'door') mix.add('sfx', v, voice.thump({ duration: 0.4, seed: 13, from: 900, to: 300, sweep: 0.02, decay: 0.12, click: 1, tone: 0.4 }, sr), { gain: 0.7 });
      if (c.name === 'clack') {
        mix.add('sfx', v, voice.thump({ duration: 0.25, seed: 14, from: 1800, to: 700, sweep: 0.01, decay: 0.06, click: 1.2 }, sr), { gain: 0.9 });
        mix.add('sfx', v + 0.05, voice.bell({ freq: 1568, duration: 0.9, ratio: 7.1, index: 1 }, sr), { gain: 0.25 });
      }
    }
    // score: a bouncy bass and mallet riff in D minor, a stop at the twist, a sweet cadence at the end
    const beat = 60 / 128, twist = this.videoTime(at(9)), drop = this.videoTime(at(10));
    const bassLine = ['D2', 'D2', 'F2', 'A2', 'G2', 'G2', 'A#2', 'A2'];
    const riff = ['D5', 'F5', 'A5', 'F5', 'E5', 'G5', 'A5', 'C6'];
    for (let k = 0, v = 0.15; v < len - 1.5; k++, v += beat / 2) {
      if (v > twist - 0.1 && v < drop + 0.3) continue;
      const bar = Math.floor(k / 8) % 2;
      if (k % 2 === 0) mix.add('music', v, instrument.bass(note(bassLine[(k / 2) % 8]) + (bar ? 0 : 0), sr, { decay: 0.4 }), { gain: 0.9 });
      if (k % 4 === 1 || k % 8 === 6) mix.add('music', v, instrument.mallet(note(riff[k % 8]), sr, { decay: 0.35 }), { gain: 0.35, pan: k % 2 ? 0.3 : -0.3 });
      if (k % 2 === 1) mix.add('music', v, voice.noise({ duration: 0.05, seed: k, filter: 'highpass', freq: 7000, decay: 0.03 }, sr), { gain: 0.18 });
    }
    // the twist: a low "dun dun"
    mix.add('music', twist, voice.thump({ duration: 1.2, seed: 21, from: 90, to: 40, sweep: 0.2, decay: 0.8 }, sr), { gain: 1 });
    mix.add('music', twist + 0.45, voice.thump({ duration: 1.4, seed: 22, from: 80, to: 34, sweep: 0.25, decay: 1 }, sr), { gain: 1 });
    mix.add('music', len - 2.2, instrument.chime(note('D6'), sr), { gain: 0.4 });
    return mix.render({ reverb: { room: 0.6, damp: 0.5 }, ceiling: -1, fadeIn: 0.05, fadeOut: 0.6 });
  }
}

function mix(a: string, b: string, u: number): string {
  const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((x, i) => Math.round(x + (pb[i] - x) * clamp(u))).join(',')})`;
}
