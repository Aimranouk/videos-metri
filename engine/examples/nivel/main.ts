import { Stage, type Stereo, clamp, easeInOut, hash, ramp, smoothstep, vignette } from '../../src';
import timings from './timings.json';
import { Grid, SpriteCache, heart, pixelText, pixelTextWidth } from './pixel';
import { FLOOR, GROUND, TX, hillsGrid, levelGrid, signText, skyGrid, stitchTower, tableGrid, towerGrid } from './sets';
import { type Mouth, chest, coin, knight, princess, slime, yaya } from './sprites';
import { nivelSoundtrack } from './sound';

const W = 1080, H = 1920, S = 10, AX = 540, AY = 880;
interface Line { who: string; mode?: string; text: string; at: number; dur: number }
const LINES = timings.lines as Line[];
const DURATION = timings.duration;
const L = (i: number): Line => LINES[i];

const NAMES: Record<string, [string, string]> = {
  babosin: ['BABOSÍN', '#3fbf48'], moneda: ['DOÑA MONEDA', '#d99a12'], cofre: ['DON COFRE', '#9a5a2a'],
  caballero: ['EL CABALLERO', '#6f7a96'], princesa: ['LA PRINCESA', '#e0559e'], yaya: ['YAYA DRAGONA', '#8a5fd0'],
  narrador: ['NARRADOR', '#2a2a3a'],
};

interface Shot { at: number; name: string; frame: (t: number) => { x: number; y: number; z: number }; cut?: boolean }

/** Knight's run across the level (11.4–14.7 s): x and hop height. */
function knightRun(t: number): { x: number; y: number; step: number } {
  const u = clamp((t - 11.5) / 3.1), x = -14 + u * 274;
  const hop = (t - 11.5) / 0.55, ph = hop - Math.floor(hop);
  const y = t < 11.5 || t > 14.6 ? 0 : 34 * 4 * ph * (1 - ph);
  return { x, y, step: Math.floor(t * 10) % 3 };
}

const SHOTS: Shot[] = [
  { at: 0, name: 'slime', frame: () => ({ x: 40, y: 139, z: 2.7 }) },
  { at: L(1).at, name: 'coin', frame: t => ({ x: 64 + 8 * smoothstep(4.3, 4.7, t) * (1 - smoothstep(6.5, 6.74, t)), y: 133, z: 2.7 }) },
  { at: L(2).at, name: 'chest', frame: t => ({ x: 88 + 8 * smoothstep(7.4, 7.8, t), y: 138, z: 2.6 }) },
  { at: L(3).at, name: 'scandal', frame: () => ({ x: 40, y: 137, z: 3.3 }) },
  { at: L(4).at, name: 'wide', frame: t => ({ x: 62 + 170 * easeInOut(clamp((t - 11.6) / 3.0)), y: 112, z: 1.0 }) },
  { at: 14.75, name: 'door', frame: () => ({ x: TX + 34, y: 134, z: 1.9 }) },
  { at: L(6).at, name: 'princess', frame: t => {
    const u = easeInOut(clamp((t - 17.75) / 0.6));
    return { x: TX + 74 + 22 * u, y: 128 + 2 * u, z: 2.7 - 1.25 * u };
  } },
  { at: L(7).at, name: 'yaya', frame: () => ({ x: TX + 116, y: 128, z: 2.3 }) },
  { at: L(8).at, name: 'window', frame: () => ({ x: TX + 70, y: 80, z: 2.9 }) },
  { at: L(9).at, name: 'knight', frame: () => ({ x: TX + 26, y: 138, z: 3.3 }) },
  { at: L(10).at, name: 'table', frame: t => ({ x: TX + 88, y: 130 - 2 * ramp(t, 26.2, 28), z: 1.3 + 0.1 * ramp(t, 26.2, 28.4) }) },
  { at: 28.45, name: 'end', frame: () => ({ x: TX + 84, y: 132, z: 1.6 }) },
];

export class NivelScene extends Stage {
  private readonly cache = new SpriteCache();
  private readonly sky: HTMLCanvasElement;
  private readonly hills: HTMLCanvasElement;
  private readonly levelCv: HTMLCanvasElement;
  private readonly tower: HTMLCanvasElement;
  private readonly table: HTMLCanvasElement;
  private cam = { x: 40, y: 139, z: 2.7 };
  private shot = 0;
  private k = S * 2.7;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: DURATION, width: W, height: H, fps: 30, preroll: 0.1 });
    this.sky = skyGrid().canvas();
    this.hills = hillsGrid().canvas();
    this.levelCv = levelGrid().canvas();
    signText(this.levelCv.getContext('2d')!);
    this.tower = towerGrid().canvas();
    stitchTower(this.tower.getContext('2d')!);
    this.table = tableGrid().canvas();
  }

  private shotAt(t: number): number { let i = 0; while (i + 1 < SHOTS.length && SHOTS[i + 1].at <= t) i++; return i; }

  protected start(): void { const f = SHOTS[0].frame(0); this.cam = { ...f }; }

  protected update(t: number): void {
    // sound cues from the story's events, on the step that crosses them
    const prev = t - this.dt;
    const cross = (at: number): boolean => prev < at && t >= at;
    if (cross(0.02)) this.cue('alert', { gain: 1 });
    if (cross(L(1).at)) this.cue('coin');
    if (cross(L(2).at)) this.cue('creak');
    if (cross(L(3).at)) this.cue('scandal');
    if (cross(4.35) || cross(7.5)) this.cue('memory');
    for (let k = 0; k < 6; k++) if (cross(11.5 + k * 0.55)) this.cue('jump', { pan: -0.6 + k * 0.25 });
    if (cross(14.5)) this.cue('wipe');
    if (cross(14.9)) this.cue('door');
    if (cross(17.85)) this.cue('pop');
    if (cross(20.6)) this.cue('count');
    if (cross(22.6)) this.cue('peek');
    if (cross(24.78)) this.cue('visor');
    if (cross(25.4)) this.cue('heart');
    for (let k = 0; k < 4; k++) if (cross(26.9 + k * 0.42)) this.cue('munch', { pan: -0.3 + k * 0.2 });
    if (cross(28.45)) this.cue('gameover');
    if (cross(30.2)) this.cue('select');
  }

  protected lateUpdate(t: number, dt: number): void {
    const i = this.shotAt(t), f = SHOTS[i].frame(t);
    if (i !== this.shot) { this.shot = i; this.cam = { ...f }; return; }
    const a = 1 - Math.exp(-dt * 9);
    this.cam.x += (f.x - this.cam.x) * a; this.cam.y += (f.y - this.cam.y) * a; this.cam.z += (f.z - this.cam.z) * a;
  }

  probe(): Record<string, unknown> {
    return { ...super.probe(), shot: SHOTS[this.shot].name, cam: { x: +this.cam.x.toFixed(1), y: +this.cam.y.toFixed(1), z: +this.cam.z.toFixed(2) } };
  }

  soundtrack(sr: number): Stereo | null { return nivelSoundtrack(this, sr, LINES); }
  /** Public wrappers for the soundtrack module. */
  get cues() { return this.sound.cues; }
  vt(t: number): number { return this.videoTime(t); }

  // ---------- helpers ----------

  private speaking(who: string, t: number): Line | null {
    for (const l of LINES) if (l.who === who && t >= l.at && t < l.at + l.dur) return l;
    return null;
  }
  private mouth(who: string, t: number, seed: number): Mouth {
    const l = this.speaking(who, t);
    if (!l) return 'closed';
    const open = Math.sin((t + seed) * Math.PI * 2 * 5.2) + Math.sin((t + seed) * 17.3) * 0.5 > -0.3;
    if (!open) return 'closed';
    return l.mode === 'shout' ? 'shout' : 'open';
  }
  private blink(t: number, seed: number): boolean { return ((t + seed * 1.37) % 3.3) < 0.12; }

  private shake(t: number): { x: number; y: number } {
    let a = 0;
    for (const i of [0, 3, 5]) if (t >= L(i).at && t < L(i).at + L(i).dur) a = Math.max(a, 1 - 0.6 * (t - L(i).at) / L(i).dur);
    if (t >= 14.9 && t < 15.5) a = Math.max(a, 1.4 * (1 - (t - 14.9) / 0.6));
    const n = Math.floor(t * 30);
    return { x: (hash(n * 3 + 1) - 0.5) * 26 * a, y: (hash(n * 3 + 2) - 0.5) * 20 * a };
  }

  private sx(x: number): number { return Math.round(AX + (x - this.cam.x) * this.k); }
  private sy(y: number): number { return Math.round(AY + (y - this.cam.y) * this.k); }
  private rect(x: number, y: number, w: number, h: number, c: string): void {
    const x0 = this.sx(x), y0 = this.sy(y), x1 = this.sx(x + w), y1 = this.sy(y + h);
    this.ctx.fillStyle = c; this.ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  }
  private sprite(cv: HTMLCanvasElement, cx: number, bottom: number, flip = false): void {
    const { ctx } = this, w = cv.width * this.k, h = cv.height * this.k;
    const x = this.sx(cx - cv.width / 2), y = this.sy(bottom - cv.height);
    if (flip) { ctx.save(); ctx.translate(x + w, y); ctx.scale(-1, 1); ctx.drawImage(cv, 0, 0, w, h); ctx.restore(); }
    else ctx.drawImage(cv, x, y, w, h);
  }
  private image(cv: HTMLCanvasElement, x: number, y: number): void {
    this.ctx.drawImage(cv, this.sx(x), this.sy(y), cv.width * this.k, cv.height * this.k);
  }
  private grid(key: string, make: () => Grid): HTMLCanvasElement { return this.cache.get(key, make); }

  // ---------- characters ----------

  private drawSlime(t: number, x: number, bottom: number, look: number): void {
    const m = this.mouth('babosin', t, 0.1), b = this.blink(t, 1);
    const squash = m === 'shout' ? Math.floor(t * 8) % 2 === 0 : Math.floor(t * 2.2) % 2 === 0;
    const hop = m === 'shout' ? Math.round(Math.abs(Math.sin(t * 14)) * 3) : 0;
    const key = `slime${m}${b}${look}${squash}`;
    this.sprite(this.grid(key, () => slime(m, b, look, squash)), x, bottom - hop);
  }
  private drawCoin(t: number, x: number, bottom: number, spinning: boolean): void {
    const m = this.mouth('moneda', t, 0.4), b = this.blink(t, 2);
    const spin = spinning ? Math.abs(Math.cos(t * 5)) : 1, q = Math.round(spin * 6) / 6;
    const bob = Math.round(Math.sin(t * 3) * 2);
    this.sprite(this.grid(`coin${q}${m}${b}`, () => coin(q, m, b)), x, bottom + bob);
  }
  private drawChest(t: number, x: number, bottom: number, look: number): void {
    const l = this.speaking('cofre', t);
    const lid = l ? (Math.sin(t * 30) > -0.2 ? 2 : 1) : 0, b = this.blink(t, 3);
    this.sprite(this.grid(`chest${lid}${b}${look}`, () => chest(lid, b, look)), x, bottom);
  }

  // ---------- sets ----------

  private drawLevel(t: number): void {
    const { ctx } = this;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.sky, 0, 0, 108 * S, 200 * S);
    // clouds, slow parallax
    for (let i = 0; i < 6; i++) {
      const base = i * 70 + t * 2.5, depth = 0.35, wx = ((base + 400) % 420) - 60;
      const x = AX + (wx - this.cam.x * depth) * this.k * 0.7, y = AY + (20 + (i % 3) * 18 - this.cam.y * 0.4) * this.k * 0.7;
      const cv = this.grid(`cloud${i % 2}`, () => {
        const g = new Grid(30, 14);
        g.ellipse(9, 9, 7, 5, 'w'); g.ellipse(17, 7, 8, 6, 'w'); g.ellipse(23, 10, 5, 4, 'w'); g.rect(4, 10, 24, 3, 'w');
        g.edge('w', '#cfe9fb', 0, 1, 1); g.outline('#7cbbe8');
        return g;
      });
      ctx.drawImage(cv, x, y, cv.width * this.k * 0.7, cv.height * this.k * 0.7);
    }
    // hills, half-speed parallax
    const hk = this.k * 0.85, hx = AX - (this.cam.x * 0.5 + 30) * hk, hy = AY + (0 - this.cam.y * 0.85 - 6) * hk;
    ctx.drawImage(this.hills, hx, hy, this.hills.width * hk, this.hills.height * hk);
    this.image(this.levelCv, 0, 0);
  }

  private drawTower(t: number): void {
    const { ctx } = this;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#120b1a'; ctx.fillRect(0, 0, W, H);
    this.image(this.tower, TX, 0);
    // torch flame
    const f = Math.floor(t * 8);
    const flame = [['..y..', '.yoy.', 'yooy.', 'yrooy', '.rrr.'], ['.y...', '.yoy.', '.yooy', 'yoory', '.rrr.'], ['...y.', '.yoy.', 'yooy.', 'yrooy', '.rrr.']][f % 3];
    const fg = this.grid(`flame${f % 3}`, () => { const g = new Grid(5, 5); g.stamp(0, 0, flame); return g; });
    this.ctx.globalAlpha = 0.18 + 0.05 * Math.sin(t * 9);
    const gx = this.sx(TX + 21), gy = this.sy(64);
    const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, 30 * this.k);
    grad.addColorStop(0, '#ffb347'); grad.addColorStop(1, 'rgba(255,179,71,0)');
    ctx.fillStyle = grad; ctx.fillRect(gx - 30 * this.k, gy - 30 * this.k, 60 * this.k, 60 * this.k);
    ctx.globalAlpha = 1;
    this.image(fg, TX + 18.5, 61);
  }

  private drawDoor(t: number): void {
    const burst = 14.9;
    if (t < burst) {
      this.rect(TX + 10, 104, 28, FLOOR - 104, '#8a5530');
      for (let x = 0; x < 28; x += 7) this.rect(TX + 10 + x, 104, 1, FLOOR - 104, '#5a3418');
      this.rect(TX + 10, 116, 28, 2, '#2a2a36'); this.rect(TX + 10, 146, 28, 2, '#2a2a36');
      this.rect(TX + 31, 130, 3, 3, 'y');
      return;
    }
    const tau = t - burst;
    for (let i = 0; i < 14; i++) {
      const vx = 30 + hash(i * 11 + 1) * 90, vy = -40 - hash(i * 11 + 2) * 60, s = 3 + Math.floor(hash(i * 11 + 3) * 5);
      let x = TX + 14 + hash(i * 11 + 4) * 20 + vx * tau, y = 110 + hash(i * 11 + 5) * 40 + vy * tau + 160 * tau * tau;
      if (y > FLOOR - s) { y = FLOOR - s; x = TX + 14 + hash(i * 11 + 4) * 20 + vx * Math.min(tau, 0.8); }
      this.rect(x, y, s, Math.max(2, s - 2), i % 3 === 0 ? '#5a3418' : '#8a5530');
    }
    if (tau < 0.5) {
      this.ctx.globalAlpha = 1 - tau / 0.5;
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, r = 10 + tau * 80; this.rect(TX + 24 + Math.cos(a) * r, 132 + Math.sin(a) * r * 0.8, 3, 3, 'w'); }
      this.ctx.globalAlpha = 1;
    }
  }

  private drawCroquetas(t: number, cx: number, top: number): void {
    this.rect(cx - 12, top - 2, 24, 3, '#e9e2f2'); this.rect(cx - 10, top + 1, 20, 1, '#b9b2c8');
    const eaten = t < 26.9 ? 0 : Math.min(4, Math.floor((t - 26.9) / 0.42) + 1);
    const pos = [[-8, -5], [-3, -5], [2, -5], [-5, -8], [0, -8], [5, -5]];
    pos.forEach(([dx, dy], i) => {
      if (i >= pos.length - eaten) return;
      this.rect(cx + dx, top + dy, 5, 3, '#b66a2a'); this.rect(cx + dx + 1, top + dy, 3, 1, '#e0a050'); this.rect(cx + dx, top + dy + 2, 5, 1, '#7a3e14');
    });
    // steam
    for (let i = 0; i < 3; i++) {
      const ph = ((t * 0.8 + i / 3) % 1);
      this.ctx.globalAlpha = 0.6 * (1 - ph);
      this.rect(cx - 5 + i * 5 + Math.round(Math.sin(t * 4 + i) * 1.5), top - 10 - ph * 14, 1, 3, 'w');
      this.ctx.globalAlpha = 1;
    }
  }

  // ---------- the film ----------

  protected draw(t: number): void {
    const { ctx } = this, shot = SHOTS[this.shotAt(t)].name;
    this.k = S * this.cam.z;
    ctx.imageSmoothingEnabled = false;
    const sh = this.shake(t);
    ctx.save(); ctx.translate(sh.x, sh.y);
    if (shot === 'end') this.drawEnd(t);
    else if (t < 14.75) this.drawLevelShot(t, shot);
    else this.drawTowerShot(t, shot);
    ctx.restore();
    this.wipe(t);
    // CRT scanlines
    ctx.fillStyle = 'rgba(10,6,20,0.10)';
    for (let y = 0; y < H; y += 6) ctx.fillRect(0, y, W, 2);
    vignette(ctx, [10, 6, 24], 0.35);
    this.drawHud(t);
    this.drawDialog(t);
  }

  private drawLevelShot(t: number, shot: string): void {
    this.drawLevel(t);
    if (shot === 'scandal' || (shot === 'slime' && t < 2.3)) this.drawRays(t);
    const run = knightRun(t);
    const look = shot === 'wide' ? 1 : shot === 'coin' ? 0 : shot === 'chest' ? -1 : 1;
    this.drawSlime(t, 40, GROUND, shot === 'chest' ? 1 : look);
    this.drawCoin(t, 64, GROUND - 8, shot !== 'coin' && shot !== 'chest');
    this.drawChest(t, 88, GROUND, shot === 'chest' ? -1 : shot === 'wide' ? 1 : -1);
    if (shot === 'wide' && t > 11.5) {
      const kv = this.grid(`kn${run.step}`, () => knight({ visor: 'down', eyes: 'normal', mouth: 'closed', sword: false, step: run.step }));
      this.sprite(kv, run.x, GROUND - run.y);
      // hearts lost along the way
      for (let i = 0; i < 5; i++) {
        const at = 11.8 + i * 0.6; if (t < at) continue;
        const u = t - at; this.ctx.globalAlpha = Math.max(0, 1 - u / 0.9);
        const hx = knightRun(at).x, hg = this.grid('hrt', () => { const g = new Grid(7, 6); heart(g, 1, 1); g.outline(); return g; });
        this.sprite(hg, hx, GROUND - 40 - u * 30);
        this.ctx.globalAlpha = 1;
      }
    }
    if (shot === 'chest') this.drawSmell(t);
    if (shot === 'coin' && t > 4.35) this.drawInset(t, 4.35, 6.7, 'brush');
    if (shot === 'chest' && t > 7.5) this.drawInset(t, 7.5, 9.9, 'cook');
    if (shot === 'scandal') this.bigWord(t, L(3).at, '¡ESCÁNDALO!', '#ff3b4a', '#ffd23f', 420);
    if (shot === 'coin' && t < 4.35) this.counter(t, L(1).at + 0.2, '×47', 64 + 11, GROUND - 26);
    if (shot === 'wide') {
      const n = Math.min(47, Math.floor(ramp(t, 11.6, 14.4) * 47));
      pixelText(this.ctx, `VIDAS PERDIDAS: ${n}`, 540, 360, 6, '#ffffff', { outline: '#1a1028', align: 'center' });
    }
  }

  private drawTowerShot(t: number, _shot: string): void {
    this.drawTower(t);
    const yayaTalk = this.mouth('yaya', t, 0.7);
    const pMood = t < 22.4 ? 'annoyed' : t > 26.3 ? 'happy' : 'normal';
    const pm = this.mouth('princesa', t, 0.3), pb = this.blink(t, 4);
    this.sprite(this.grid(`pr${pm}${pb}${pMood}`, () => princess(pm, pb, pMood)), TX + 78, FLOOR - 19);
    const point = t > 19.6 && t < 22.4;
    const yb = this.blink(t, 5);
    this.sprite(this.grid(`ya${yayaTalk}${yb}${point}`, () => yaya({ mouth: yayaTalk, blink: yb, point })), TX + 118, FLOOR);
    // the knight
    const kx = t < 26.3 ? TX + 26 : TX + 26 + 32 * easeInOut(clamp((t - 26.3) / 0.6));
    const ksit = t > 26.9 ? 6 : 0;
    const visor = t >= L(9).at ? 'up' : 'down';
    const eyes = t > 25.3 ? 'heart' : 'normal';
    const km = this.mouth('caballero', t, 0.5);
    const step = t > 26.3 && t < 26.9 ? Math.floor(t * 10) % 3 : 0;
    const sword = t < L(9).at;
    if (t >= 14.9) this.sprite(this.grid(`k${visor}${eyes}${km}${sword}${step}${t > 25.6}`, () => knight({ visor, eyes, mouth: km, sword, step, drool: t > 25.6 && t < 26.6 })), kx, FLOOR - ksit);
    this.drawDoor(t);
    this.image(this.table, TX + 52, 134);
    this.drawCroquetas(t, TX + 80, 134);
    // window peekers
    if (t > 22.5 && t < 24.7) {
      const up = easeInOut(clamp((t - 22.55) / 0.35));
      this.ctx.save();
      this.ctx.beginPath(); this.ctx.rect(this.sx(TX + 59), this.sy(50), 22 * this.k, 49 * this.k); this.ctx.clip();
      this.drawSlime(t, TX + 66, 99 + 16 * (1 - up), 1);
      this.drawCoin(t, TX + 76, 104 + 18 * (1 - up), false);
      this.ctx.restore();
      if (t > 23.2) pixelText(this.ctx, '?', this.sx(TX + 66), this.sy(74) - Math.round(Math.abs(Math.sin(t * 6)) * 20), 14, '#ffd23f', { outline: '#1a1028' });
    }
    if (t > 17.85 && t < 19.5) this.tag(t, 17.85, 'ABUELA', TX + 118, 112);
    if (t > 20.6 && t < 22.4) this.bigWord(t, 20.6, 'PUERTAS ROTAS: 47', '#ffffff', '#1a1028', 380, 7);
    if (t > 26.5) this.floatHearts(t);
  }

  private drawSmell(t: number): void {
    for (let i = 0; i < 4; i++) {
      const ph = ((t * 0.5 + i / 4) % 1);
      const y = 120 + i * 4;
      this.ctx.globalAlpha = 0.85 * Math.sin(ph * Math.PI);
      for (let s = 0; s < 6; s++) {
        const x = 130 - ph * 40 - s * 4;
        this.rect(x, y + Math.round(Math.sin((x + t * 10) * 0.35) * 2), 2, 1, '#fff6d8');
      }
      this.ctx.globalAlpha = 1;
    }
  }

  private drawRays(t: number): void {
    const { ctx } = this, n = 14, cx = AX, cy = AY - 40;
    ctx.save(); ctx.globalAlpha = 0.22;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + t * 0.6;
      ctx.fillStyle = i % 2 ? '#ff3b4a' : '#ffd23f';
      ctx.beginPath(); ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * 1600, cy + Math.sin(a) * 1600);
      ctx.lineTo(cx + Math.cos(a + 0.18) * 1600, cy + Math.sin(a + 0.18) * 1600);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawInset(t: number, a: number, b: number, kind: 'brush' | 'cook'): void {
    const { ctx } = this, u = clamp((t - a) / 0.25) * (1 - clamp((t - (b - 0.2)) / 0.2));
    if (u <= 0) return;
    const x = 590, y = 390, w = 450, h = 470, sc = Math.round(u * 1000) / 1000;
    ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.scale(sc, sc); ctx.translate(-w / 2, -h / 2);
    ctx.fillStyle = '#1a1028'; ctx.fillRect(-12, -12, w + 24, h + 24);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-6, -6, w + 12, h + 12);
    ctx.fillStyle = kind === 'brush' ? '#5e5779' : '#3a2440'; ctx.fillRect(0, 0, w, h);
    const k = 9;
    ctx.imageSmoothingEnabled = false;
    if (kind === 'brush') {
      // a tower window with the princess brushing her teeth
      ctx.fillStyle = '#ffe27a'; ctx.fillRect(60, 60, w - 120, h - 100);
      ctx.fillStyle = '#9a93b8'; ctx.fillRect(40, h - 60, w - 80, 22);
      const pm: Mouth = Math.floor(t * 8) % 2 ? 'open' : 'closed';
      const cv = this.grid(`pr${pm}falsenormal`, () => princess(pm, false, 'normal'));
      ctx.drawImage(cv, w / 2 - (cv.width * k) / 2, h - 60 - cv.height * k + 60, cv.width * k, cv.height * k);
      const bx = w / 2 + 2 * k + Math.round(Math.sin(t * 22) * 2) * k, by = h - 60 - 34 * k + 60 + 13 * k;
      ctx.fillStyle = '#3fbfe0'; ctx.fillRect(bx, by, 9 * k, 2 * k);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(bx - k, by - k, 3 * k, k);
      for (let i = 0; i < 4; i++) { const ph = (t * 1.3 + i * 0.25) % 1; ctx.fillRect(w / 2 - 3 * k + i * 2 * k, by - ph * 90, k, k); }
    } else {
      const cv = this.grid('ya-pan', () => yaya({ mouth: 'closed', blink: false, point: false, pan: true }));
      const kk = 7.5;
      ctx.drawImage(cv, 30, h - 40 - cv.height * kk, cv.width * kk, cv.height * kk);
      // jumping croquetas in the pan
      for (let i = 0; i < 3; i++) {
        const ph = (t * 2.2 + i * 0.33) % 1, jy = 4 * ph * (1 - ph) * 70;
        ctx.fillStyle = '#b66a2a'; ctx.fillRect(30 + (22 + 20 + i * 2.5) * kk, h - 40 - (42 - 22) * kk - jy - 10, 4 * kk, 2.5 * kk);
      }
      // stove flames
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? '#ff9a2a' : '#ffd23f';
        const fh = 14 + Math.abs(Math.sin(t * 12 + i)) * 18;
        ctx.fillRect(30 + (41 + i * 1.6) * kk, h - 40 - (42 - 26) * kk + 4, kk, fh);
      }
    }
    pixelText(ctx, 'RECUERDO', w / 2, h - 30, 4, '#ffffff', { outline: '#1a1028', align: 'center' });
    ctx.restore();
  }

  private bigWord(t: number, at: number, word: string, color: string, outline: string, y: number, size = 13): void {
    const u = clamp((t - at) / 0.18), pop = u < 1 ? 0.6 + 0.6 * u : 1 + 0.06 * Math.sin((t - at) * 30) * Math.exp(-(t - at) * 4);
    const { ctx } = this;
    ctx.save(); ctx.translate(540, y + 45); ctx.scale(pop, pop); ctx.translate(-540, -(y + 45));
    pixelText(ctx, word, 540, y, size, color, { outline, shadow: '#1a1028', align: 'center' });
    ctx.restore();
  }

  private counter(t: number, at: number, text: string, x: number, y: number): void {
    if (t < at) return;
    const lift = Math.min(1, (t - at) / 0.3);
    pixelText(this.ctx, text, this.sx(x), this.sy(y) - lift * 40, 9, '#ffd23f', { outline: '#1a1028', shadow: '#c27a16' });
  }

  private tag(t: number, at: number, text: string, x: number, y: number): void {
    const { ctx } = this, u = clamp((t - at) / 0.15), s = 7, w = pixelTextWidth(text) * s + 40;
    const cx = this.sx(x), cy = this.sy(y) - (1 - u) * 60;
    ctx.fillStyle = '#1a1028'; ctx.fillRect(cx - w / 2 - 6, cy - 6, w + 12, 7 * s + 52);
    ctx.fillStyle = '#ff8ac8'; ctx.fillRect(cx - w / 2, cy, w, 7 * s + 40);
    ctx.fillStyle = '#1a1028';
    for (let i = 0; i < 4; i++) ctx.fillRect(cx - 4 * 6 + i * 6 + 0, cy + 7 * s + 40 + i * 6, 48 - i * 12, 6);
    pixelText(ctx, text, cx, cy + 20, s, '#ffffff', { shadow: '#c9488e', align: 'center' });
  }

  private floatHearts(t: number): void {
    for (let i = 0; i < 7; i++) {
      const at = 26.5 + i * 0.25; if (t < at) continue;
      const u = (t - at) % 2.2;
      this.ctx.globalAlpha = Math.max(0, 1 - u / 2.2);
      const hg = this.grid('hrt', () => { const g = new Grid(7, 6); heart(g, 1, 1); g.outline(); return g; });
      this.sprite(hg, TX + 50 + i * 12 + Math.sin(u * 4 + i) * 3, 118 - u * 26);
      this.ctx.globalAlpha = 1;
    }
  }

  private drawEnd(t: number): void {
    const { ctx } = this;
    ctx.fillStyle = '#0d0818'; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) {
      const x = hash(i * 3 + 1) * W, y = 300 + hash(i * 3 + 2) * 1100, on = Math.sin(t * 3 + i) > -0.3;
      if (on) { ctx.fillStyle = i % 4 ? '#5a5f9a' : '#ffffff'; ctx.fillRect(Math.round(x / 6) * 6, Math.round(y / 6) * 6, 6, 6); }
    }
    const u = clamp((t - 28.45) / 0.4);
    pixelText(ctx, 'FIN DE LA', 540, 360 - (1 - u) * 200, 13, '#ff3b4a', { outline: '#ffd23f', shadow: '#1a1028', align: 'center' });
    pixelText(ctx, 'PARTIDA', 540, 480 - (1 - u) * 200, 13, '#ff3b4a', { outline: '#ffd23f', shadow: '#1a1028', align: 'center' });
    // the three at the table, eating forever
    const k = 9, cxs = [330, 540, 750];
    const eat: Mouth = Math.floor(t * 6) % 2 ? 'open' : 'closed';
    const kn = this.grid(`kend${eat}`, () => knight({ visor: 'up', eyes: 'heart', mouth: eat, sword: false, step: 0 }));
    const pr = this.grid(`pend${eat}`, () => princess(eat, false, 'happy'));
    const ya = this.grid(`yend${eat}`, () => yaya({ mouth: eat, blink: false, point: false }));
    const base = 1000;
    ctx.drawImage(kn, cxs[0] - (kn.width * k) / 2, base - kn.height * k, kn.width * k, kn.height * k);
    ctx.drawImage(pr, cxs[1] - (pr.width * k) / 2, base - pr.height * k, pr.width * k, pr.height * k);
    const yk = 7;
    ctx.drawImage(ya, cxs[2] - (ya.width * yk) / 2, base - ya.height * yk, ya.width * yk, ya.height * yk);
    ctx.drawImage(this.table, 540 - (this.table.width * 14) / 2, base - 80, this.table.width * 14, this.table.height * 6);
    if (t > 30.2) {
      pixelText(ctx, '¿CONTINUAR?', 540, 1160, 10, '#ffffff', { shadow: '#5b3a9c', align: 'center' });
      if (Math.floor(t * 3) % 2 === 0) pixelText(ctx, '▶ SÍ, POR LAS CROQUETAS', 540, 1262, 6, '#ffd23f', { shadow: '#c27a16', align: 'center' });
    }
  }

  private wipe(t: number): void {
    const a = 14.5, m = 14.75, b = 15.0;
    if (t < a || t > b) return;
    const { ctx } = this, n = 12, cell = W / n;
    ctx.fillStyle = '#0d0818';
    for (let j = 0; j < Math.ceil(H / cell); j++) for (let i = 0; i < n; i++) {
      const th = hash(i * 97 + j * 13);
      const cover = t < m ? (t - a) / (m - a) > th : (t - m) / (b - m) < th;
      if (cover) ctx.fillRect(i * cell, j * cell, cell + 1, cell + 1);
    }
  }

  private drawHud(t: number): void {
    const { ctx } = this;
    // progress bar: blocks filling, a croqueta at the end
    const x0 = 60, x1 = 1020, y = 34, hgt = 34, p = clamp(t / DURATION);
    ctx.fillStyle = '#1a1028'; ctx.fillRect(x0 - 8, y - 8, x1 - x0 + 16, hgt + 16);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x0 - 4, y - 4, x1 - x0 + 8, hgt + 8);
    ctx.fillStyle = '#3a2a50'; ctx.fillRect(x0, y, x1 - x0, hgt);
    const blocks = 40, bw = (x1 - x0) / blocks, filled = p * blocks;
    for (let i = 0; i < blocks; i++) {
      if (i >= filled) break;
      ctx.fillStyle = i % 2 ? '#ffcf3a' : '#ffe27a'; ctx.fillRect(x0 + i * bw + 2, y + 2, bw - 4, hgt - 4);
      ctx.fillStyle = '#c27a16'; ctx.fillRect(x0 + i * bw + 2, y + hgt - 8, bw - 4, 6);
    }
    // croqueta goal
    ctx.fillStyle = '#1a1028'; ctx.fillRect(x1 - 40, y - 2, 46, 38);
    ctx.fillStyle = '#b66a2a'; ctx.fillRect(x1 - 36, y + 4, 38, 26);
    ctx.fillStyle = '#e0a050'; ctx.fillRect(x1 - 30, y + 4, 24, 6);
    // title ribbon
    const u = clamp(t / 0.35), drop = Math.round((1 - u) * -260);
    const by = 104 + drop;
    ctx.fillStyle = '#1a1028'; ctx.fillRect(14, by + 24, 70, 132); ctx.fillRect(996, by + 24, 70, 132);
    ctx.fillStyle = '#951a2c'; ctx.fillRect(20, by + 30, 58, 120); ctx.fillRect(1002, by + 30, 58, 120);
    ctx.fillStyle = '#1a1028';
    for (let i = 0; i < 4; i++) { ctx.fillRect(20, by + 66 + i * 12, 18 - i * 4, 12); ctx.fillRect(1042 + i * 4, by + 66 + i * 12, 18 - i * 4, 12); }
    ctx.fillStyle = '#1a1028'; ctx.fillRect(46, by - 6, 988, 172);
    ctx.fillStyle = '#ffcf3a'; ctx.fillRect(52, by, 976, 160);
    ctx.fillStyle = '#e8343c'; ctx.fillRect(62, by + 10, 956, 140);
    ctx.fillStyle = '#ff5a62'; ctx.fillRect(62, by + 10, 956, 8);
    pixelText(ctx, '¡LA PRINCESA SE DEJA', 540, by + 26, 7, '#ffffff', { shadow: '#951a2c', align: 'center' });
    const flash = Math.floor(t * 4) % 2 === 0 ? '#ffe27a' : '#ffffff';
    pixelText(ctx, 'SECUESTRAR ', 540 - (pixelTextWidth('A POSTA!') * 7) / 2 - 3, by + 92, 7, '#ffffff', { shadow: '#951a2c', align: 'center' });
    pixelText(ctx, 'A POSTA!', 540 + (pixelTextWidth('SECUESTRAR ') * 7) / 2 - 3, by + 92, 7, flash, { shadow: '#951a2c', align: 'center' });
  }

  private drawDialog(t: number): void {
    let line: Line | null = null;
    for (const l of LINES) if (t >= l.at - 0.05 && t < l.at + l.dur + 0.25) line = l;
    if (!line) return;
    const { ctx } = this, [name, color] = NAMES[line.who] ?? ['???', '#333'];
    const bx = 36, by = 1440, bw = 1008, bh = 380;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(bx - 8, by - 8, bw + 16, bh + 16);
    ctx.fillStyle = '#1a1028'; ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = '#2b2045'; ctx.fillRect(bx + 10, by + 10, bw - 20, bh - 20);
    ctx.fillStyle = '#1a1028'; ctx.fillRect(bx + 18, by + 18, bw - 36, bh - 36);
    // name tab
    const ns = 6, nw = pixelTextWidth(name) * ns + 48;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(bx + 24, by - 62, nw + 12, 70);
    ctx.fillStyle = color; ctx.fillRect(bx + 30, by - 56, nw, 58);
    pixelText(ctx, name, bx + 30 + 24, by - 44, ns, '#ffffff', { shadow: '#1a1028' });
    // words, paged
    const words = line.text.split(/\s+/);
    const pages: number[][] = [[]];
    let chars = 0;
    words.forEach((w, i) => {
      if (chars + w.length > 46 && pages[pages.length - 1].length) { pages.push([]); chars = 0; }
      pages[pages.length - 1].push(i); chars += w.length + 1;
    });
    const weight = words.map(w => w.replace(/[^\p{L}\p{N}]/gu, '').length + 1.6);
    const total = weight.reduce((a, b) => a + b, 0);
    let acc = 0; const start: number[] = [];
    for (const w of weight) { start.push(line.at + (acc / total) * line.dur); acc += w; }
    let active = 0; for (let i = 0; i < words.length; i++) if (t >= start[i]) active = i;
    const page = pages.find(p => p.includes(active)) ?? pages[0];
    const size = 74, font = `${size}px "Archivo Black"`;
    ctx.font = font; ctx.textBaseline = 'alphabetic';
    const maxW = bw - 100, rows: number[][] = [[]];
    let rw = 0;
    for (const i of page) {
      const ww = ctx.measureText(words[i] + ' ').width;
      if (rw + ww > maxW && rows[rows.length - 1].length) { rows.push([]); rw = 0; }
      rows[rows.length - 1].push(i); rw += ww;
    }
    const lh = 96, top = by + bh / 2 - (rows.length * lh) / 2 + size * 0.78;
    rows.forEach((row, r) => {
      const widths = row.map(i => ctx.measureText(words[i]).width), space = ctx.measureText(' ').width;
      const tw = widths.reduce((a, b) => a + b, 0) + space * (row.length - 1);
      let x = 540 - tw / 2;
      const y = top + r * lh;
      row.forEach((i, j) => {
        const isActive = i === active, done = i < active;
        if (isActive) {
          ctx.fillStyle = '#ffcf3a'; ctx.fillRect(x - 10, y - size * 0.82, widths[j] + 20, size * 1.02);
          ctx.fillStyle = '#c27a16'; ctx.fillRect(x - 10, y + size * 0.12, widths[j] + 20, 8);
        }
        ctx.lineJoin = 'round'; ctx.lineWidth = 12; ctx.strokeStyle = '#1a1028';
        if (!isActive) ctx.strokeText(words[i], x, y);
        ctx.fillStyle = isActive ? '#1a1028' : done ? '#ffffff' : 'rgba(255,255,255,0.62)';
        ctx.fillText(words[i], x, y);
        x += widths[j] + space;
      });
    });
    if (Math.floor(t * 3) % 2 === 0) { ctx.fillStyle = '#ffcf3a'; ctx.beginPath(); ctx.moveTo(bx + bw - 64, by + bh - 50); ctx.lineTo(bx + bw - 34, by + bh - 50); ctx.lineTo(bx + bw - 49, by + bh - 32); ctx.fill(); }
  }
}
