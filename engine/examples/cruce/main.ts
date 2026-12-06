import { Camera, type Framing, Spring, Stage, type Stereo, type V, blink, clamp, drawRain, fillGradient, grain, hash, lerp, noise1, overshoot, smoothstep, vignette, wash } from '../../src';
import { AMBAR, C, CONO, FERMIN, type Face, PEATON, type Picto, drawAmbar, drawCono, drawFermin, drawPeaton, drawPua, glow, ledFigure, rrect } from './cast';
import { type Line, type Sign, drawSign, ledBoard, progress, subtitles, titleSign } from './hud';
import { score } from './sound';
import T from './timings.json';

const W = 1080, H = 1920;
const L = T.lines as Line[];
const D = T.duration;
const SIDEWALK = 1308, ROAD_TOP = 1412, ROAD_BOT = 1772, ISLAND = 905;
const STRIPES = Array.from({ length: 6 }, (_, i) => 250 + i * 110);
const VERDI_CELL = 8, VERDI_ROWS = 26, VERDI_H = (VERDI_ROWS - 2) * VERDI_CELL;
const HOME: Record<string, V> = { ambar: { x: AMBAR.x, y: 590 }, roja: PEATON.red, fermin: { x: FERMIN.x, y: FERMIN.lamp }, cono: { x: CONO.x, y: 1200 }, narrador: { x: 540, y: 900 } };

const lineAt = (t: number) => { let k = -1; for (let i = 0; i < L.length; i++) if (t >= L[i].at - 0.12) k = i; return k; };
const blinkTimes = (seed: number) => Array.from({ length: 14 }, (_, i) => 1.2 + i * 2.6 + hash(seed + i) * 1.4);

export class CruceScene extends Stage {
  private readonly cam = new Camera(540, { width: W, height: H, stiffness: 14, damping: 8, handheld: 4, ease: 4.5 });
  private shot = -2;
  private readonly ambTilt = new Spring({ x: 0, y: 0 }, 70, 7);
  private readonly ambSquash = new Spring({ x: 0, y: 0 }, 170, 9);
  private readonly rojaTilt = new Spring({ x: 0, y: 0 }, 120, 7);
  private readonly ferSway = new Spring({ x: 0, y: 0 }, 30, 4);
  private readonly conoSq = new Spring({ x: 0, y: 0 }, 220, 10);
  private readonly verdiX = new Spring({ x: 648, y: 0 }, 40, 12);
  private readonly puaFace = new Spring({ x: 1, y: 0 }, 90, 14);
  private puaX = 588;
  private puaPhase = 0;
  private verdiPhase = 0;
  private lastLine = -1;
  private readonly look: Record<string, number> = { ambar: 0.5, roja: -0.5, fermin: 0, cono: 0.3, verdi: -0.6 };
  private readonly stepTimes: number[] = [];
  private readonly pops: number[] = [];

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: D, width: W, height: H, preroll: 0.5 });
    this.paper.light = { x: 0.3, y: 0.95 };
  }

  protected start(): void {
    this.cam.cut(this.framing(0, 0));
    this.shot = 0;
  }

  /** The shot for each line of dialogue (world point at the center of the frame). */
  private framing(i: number, t: number): Framing & { cut?: boolean } {
    const since = i >= 0 ? t - L[i].at : t;
    switch (Math.max(0, i)) {
      case 0: return { x: 550, y: 790, zoom: 1.27 + since * 0.04, handheld: 6 };
      case 1: return { x: 540, y: 990, zoom: 1.0 + since * 0.012, handheld: 3 };
      case 2: return { x: 560, y: 440, zoom: 2.0 + since * 0.03, handheld: 3 };
      case 3: return { x: 470, y: 1320, zoom: 2.1, handheld: 4 };
      case 4: return { x: 330, y: 720, zoom: 2.2 + since * 0.04, roll: 0.035, handheld: 3 };
      case 5: return { x: 800, y: 790, zoom: 2.3, handheld: 14 };
      case 6: return t > L[6].at + 1.05 ? this.crossingShot() : { x: 310, y: 740, zoom: 1.8, handheld: 10 };
      case 7: return this.crossingShot();
      case 8: return { x: 600, y: 1520, zoom: 1.16, handheld: 3 };
      case 9: return { x: 915, y: 1712, zoom: 2.6, handheld: 4 };
      case 10: return { x: this.verdiX.pos.x - 10, y: 1690, zoom: 2.4, handheld: 16 };
      default: return { x: 540, y: 1060, zoom: 1.0 + since * 0.02, handheld: 3 };
    }
  }

  private crossingShot(): Framing { return { x: this.puaX + 30, y: 1712, zoom: 1.75, handheld: 4 }; }

  private walking(t: number): boolean { return t < 28.1 || (t > 30.0); }

  protected update(t: number, dt: number): void {
    if (this.settling) return;
    const i = lineAt(t), line = i >= 0 ? L[i] : null;
    if (i !== this.lastLine && i >= 0) {
      this.lastLine = i;
      const who = L[i].who, shout = L[i].mode === 'shout';
      if (who === 'ambar') { this.ambTilt.vel.x += shout ? -1.6 : 0.6; this.ambSquash.vel.x += shout ? 6 : 2; }
      if (who === 'roja') this.rojaTilt.vel.x += 2.2;
      if (who === 'cono') this.conoSq.vel.x += 5;
      if (who === 'fermin') this.ferSway.vel.x += 0.25;
      if ([0, 3, 5, 7, 8, 10].includes(i)) this.pops.push(t + 0.25);
    }
    // looks follow whoever is speaking
    const speaker = line ? (line.who === 'verdi' || line.who === 'pua' ? { x: this.puaX, y: 1600 } : HOME[line.who] ?? HOME.narrador) : HOME.narrador;
    for (const [who, home] of Object.entries({ ambar: HOME.ambar, roja: HOME.roja, fermin: HOME.fermin, cono: HOME.cono })) {
      const target = line && line.who === who ? (who === 'ambar' ? 0.4 : who === 'roja' ? -0.3 : 0) : clamp((speaker.x - home.x) / 200, -1, 1);
      this.look[who] += (target - this.look[who]) * (1 - Math.exp(-dt * 8));
    }
    // Ámbar: lean in to whisper, jolt on shouts
    const ambWhisper = line?.who === 'ambar' && line.mode === 'whisper' ? 1 : 0;
    this.ambTilt.step({ x: ambWhisper * 0.07 + noise1(t * 0.4, 5) * 0.01, y: 0 }, dt);
    this.ambSquash.step({ x: 0, y: 0 }, dt);
    this.rojaTilt.step({ x: 0, y: 0 }, dt);
    this.ferSway.step({ x: noise1(t * 0.3, 8) * 0.012 + (line?.who === 'fermin' && line.mode === 'whisper' ? -0.03 : 0), y: 0 }, dt);
    this.conoSq.step({ x: this.talk('cono', t) * 0.35, y: 0 }, dt);

    // Doña Púa crosses, very slowly; turns on the island; heads back
    const speed = t < 28.1 ? 12 : t > 30.0 ? -12 : 0;
    if (t > 29.55) this.puaFace.step({ x: -1, y: 0 }, dt); else this.puaFace.step({ x: 1, y: 0 }, dt);
    const before = this.puaPhase;
    this.puaX += speed * dt;
    this.puaPhase += Math.abs(speed) * dt * 0.55;
    if (Math.floor(before / Math.PI) !== Math.floor(this.puaPhase / Math.PI)) this.stepTimes.push(t);
    // Verdi walks on the spot beside her (that is how the little green man walks)
    const holding = t < 28.3 || t > 32.2;
    const vx = t < 28.3 ? this.puaX + 62 : t < 32.2 ? Math.min(this.verdiX.pos.x, 890) : this.puaX - 62;
    this.verdiX.step({ x: holding || t < 30 ? vx : Math.min(890, this.verdiX.pos.x), y: 0 }, dt);
    if (this.walking(t) && (t < 28.1 || t > 32.0)) this.verdiPhase += dt * 6.5;
  }

  private talk(who: string, t: number): number {
    for (let i = 0; i < L.length; i++) {
      const l = L[i];
      if (l.who === who && t >= l.at && t <= l.at + l.dur) {
        const edge = smoothstep(l.at, l.at + 0.06, t) * (1 - smoothstep(l.at + l.dur - 0.1, l.at + l.dur, t));
        return edge * (0.25 + 0.75 * Math.abs(noise1(t * 12, i * 7 + 1)));
      }
    }
    return 0;
  }

  private shouting(who: string, t: number): number {
    for (const l of L) if (l.who === who && l.mode === 'shout' && t >= l.at - 0.05 && t <= l.at + l.dur + 0.3) return smoothstep(l.at - 0.05, l.at + 0.08, t) * (1 - smoothstep(l.at + l.dur, l.at + l.dur + 0.3, t));
    return 0;
  }

  protected lateUpdate(t: number, dt: number): void {
    const i = this.settling ? 0 : lineAt(t);
    const f = this.framing(i, t);
    if (i !== this.shot) {
      this.shot = i;
      if (!(i === 7)) this.cam.cut(f);
    }
    this.cam.frame(f, dt, t);
  }

  probe() {
    return { ...super.probe(), line: lineAt(this.time), pua: Math.round(this.puaX), verdi: Math.round(this.verdiX.pos.x), zoom: +this.cam.zoom.toFixed(2), steps: this.stepTimes.length };
  }

  soundtrack(sampleRate: number): Stereo {
    return score({ duration: D, lines: L, steps: this.stepTimes, pops: this.pops }, sampleRate);
  }

  // ── geometry helpers ──────────────────────────────────────────────────────────────────────────
  private puaY(): number { return lerp(1690, 1672, smoothstep(ISLAND - 12, ISLAND + 10, this.puaX)); }

  private verdiPose(t: number): { c: V; pose: Picto; hand: V | null } {
    const x = this.verdiX.pos.x, feet = 1662, top = feet - VERDI_H * 0.98, c = { x, y: top + VERDI_H / 2 + VERDI_CELL };
    const ph = this.verdiPhase, swing = Math.sin(ph);
    const despair = smoothstep(L[10].at - 0.1, L[10].at + 0.15, t) * (1 - smoothstep(32.0, 32.5, t));
    const wave = t > 28.4 && t < 29.4 ? Math.sin((t - 28.4) * 14) : null;
    const holdL = t < 28.3, holdR = t > 32.2;
    let armL = holdL ? -0.62 : -0.25 * swing * 0.2, armR = holdR ? 0.62 : 0.35 * swing * 0.2;
    if (wave !== null) armR = 2.5 + wave * 0.35;
    if (despair > 0) { armL = lerp(armL, -2.7, despair); armR = lerp(armR, 2.7, despair); }
    const walking = holdL || holdR;
    const pose: Picto = {
      armL, armR, legL: walking ? 0.42 * swing : 0.08, legR: walking ? -0.42 * swing : -0.08,
      mouth: this.talk('verdi', t), blink: blink(t, blinkTimes(70)) < 0.5, look: t > 29.6 && t < 32.2 ? -0.8 : holdR ? -1 : -0.6,
      slump: smoothstep(31.6, 32.0, t) * (1 - smoothstep(32.3, 32.8, t)),
    };
    const sh = { x, y: top + 0.28 * VERDI_H + VERDI_CELL };
    const hand = holdL ? { x: x + Math.sin(armL) * 0.33 * VERDI_H, y: sh.y + Math.cos(armL) * 0.33 * VERDI_H }
      : holdR ? { x: x + Math.sin(armR) * 0.33 * VERDI_H, y: sh.y + Math.cos(armR) * 0.33 * VERDI_H } : null;
    return { c, pose, hand };
  }

  private face(who: string, t: number, seed: number, extra: Partial<Face> = {}): Face {
    const sh = this.shouting(who, t);
    return { talk: this.talk(who, t), blink: 1 - blink(t, blinkTimes(seed)), look: this.look[who] ?? 0, brow: sh > 0 ? sh * 0.9 : 0, ...extra };
  }

  // ── drawing ───────────────────────────────────────────────────────────────────────────────────
  protected draw(t: number): void {
    const { ctx, paper, cam } = this;
    const lens = cam.zoom ** -0.55;
    fillGradient(ctx, [[0, '#050816'], [0.4, '#0f1736'], [0.62, '#2b2453'], [0.8, '#1a1a33'], [1, '#0c0e1a']]);
    const flash = 0.5 + 0.5 * Math.tanh(5 * Math.sin(t * Math.PI * 2 * 0.9));
    const amberOn = Math.max(0.45 + 0.55 * flash, this.talk('ambar', t) > 0 ? 0.95 : 0);

    // far city
    cam.layer(paper, 0.3, v => this.city(ctx, v, t));
    // the crossing across the street: rumours live there
    cam.layer(paper, 0.62, v => this.farCrossing(ctx, v, t));

    cam.layer(paper, 1, v => {
      this.street(ctx, v, t, amberOn);
      // Fermín's pool of light
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const cone = ctx.createLinearGradient(0, FERMIN.lamp + 80, 0, SIDEWALK + 60);
      cone.addColorStop(0, 'rgba(255,170,70,0.16)'); cone.addColorStop(1, 'rgba(255,170,70,0.05)');
      ctx.fillStyle = cone; ctx.beginPath(); ctx.moveTo(FERMIN.x - 46, FERMIN.lamp + 85); ctx.lineTo(FERMIN.x + 46, FERMIN.lamp + 85); ctx.lineTo(FERMIN.x + 300, SIDEWALK + 70); ctx.lineTo(FERMIN.x - 300, SIDEWALK + 70); ctx.closePath(); ctx.fill();
      ctx.restore();
      drawFermin(paper, { sway: this.ferSway.pos.x, face: this.face('fermin', t, 30), glow: 0.9 + 0.1 * noise1(t * 3, 2), lens });
      const rs = this.shouting('roja', t);
      const rojaPose: Picto = {
        armL: lerp(0.12, -2.4, rs) + Math.sin(t * 20) * 0.15 * rs, armR: lerp(-0.12, 2.4, rs) - Math.sin(t * 20) * 0.15 * rs,
        legL: 0.1, legR: -0.1, dress: true, bun: true, mouth: this.talk('roja', t), blink: blink(t, blinkTimes(50)) < 0.5, look: this.look.roja,
      };
      drawPeaton(paper, { tilt: this.rojaTilt.pos.x * 0.05 + Math.sin(t * 40) * 0.012 * rs, roja: rojaPose, rojaPower: 0.85 + 0.15 * rs, lens, t });
      drawCono(paper, { squash: this.conoSq.pos.x, hop: Math.max(0, this.conoSq.vel.x) * 0.6, face: this.face('cono', t, 40, { happy: 0.8 }), lens });
      const as = this.shouting('ambar', t);
      drawAmbar(paper, {
        tilt: this.ambTilt.pos.x + Math.sin(t * 45) * 0.01 * as, squash: this.ambSquash.pos.x, flash: amberOn, red: as * 0.95, lens,
        face: this.face('ambar', t, 20, { lashes: true, brow: as > 0 ? as : this.talk('ambar', t) > 0 && L[lineAt(t)]?.mode === 'whisper' ? -0.4 : 0.2 }),
      });
      this.roadNumbers(ctx, t);
      // Verdi and Doña Púa
      const vp = this.verdiPose(t);
      this.reflection(ctx, vp.c.x, '61,255,138', 0.55, ROAD_BOT - 10);
      glow(ctx, vp.c, 230, '61,255,138', 0.55);
      const flick = t > L[10].at && t < L[10].at + 1.1 ? (Math.sin(t * 70) > 0 ? 1 : 0.35) : 1;
      ledFigure(ctx, vp.c, VERDI_CELL, 17, VERDI_ROWS, vp.pose, '61,255,138', null, flick);
      const py = this.puaY();
      const hand = vp.hand ?? { x: this.puaX + 34 * Math.sign(this.puaFace.pos.x || 1), y: py - 40 };
      drawPua(paper, { x: this.puaX, y: py, facing: Math.sign(this.puaFace.pos.x) * Math.max(0.05, Math.abs(this.puaFace.pos.x)), phase: this.puaPhase, face: { talk: this.talk('pua', t), blink: 1 - blink(t, blinkTimes(90)), look: 0, brow: 0 }, lens, hand });
      // drizzle
      drawRain(ctx, { seed: 7, density: 1.1, period: 0.8, speed: 1100, slant: 0.07, length: 38, width: 1.6 * lens, rgb: '200,212,240', alpha: [0.1, 0.32] }, v, t, () => ROAD_BOT + 40);
      ctx.save();
      ctx.beginPath(); ctx.moveTo(FERMIN.x - 46, FERMIN.lamp + 85); ctx.lineTo(FERMIN.x + 46, FERMIN.lamp + 85); ctx.lineTo(FERMIN.x + 300, SIDEWALK + 70); ctx.lineTo(FERMIN.x - 300, SIDEWALK + 70); ctx.closePath(); ctx.clip();
      drawRain(ctx, { seed: 9, density: 1.6, period: 0.7, speed: 1100, slant: 0.07, length: 38, width: 2 * lens, rgb: '255,210,150', alpha: [0.25, 0.6] }, v, t);
      ctx.restore();
    });
    cam.layer(paper, 1.35, v => drawRain(ctx, { seed: 11, density: 0.25, period: 1.1, speed: 1500, slant: 0.07, length: 90, width: 3, rgb: '210,220,245', alpha: [0.05, 0.14] }, v, t));

    // ── overlays ──
    this.signs(ctx, t);
    const i = lineAt(t);
    if (i === 3) ledBoard(ctx, { x: 735, y: 520 }, ['VERDE + FALDA', '= ♥ ?'], 4.6, '255,176,0', clamp((t - L[3].at - 0.6) / 0.4) * (1 - smoothstep(L[4].at - 0.35, L[4].at - 0.15, t)), t, 2);
    if (i === 11) ledBoard(ctx, { x: 540, y: 1700 }, ['¿LA VUELVES', 'A CRUZAR?', 'SÍ  /  NO'], 6, '61,255,138', clamp((t - L[11].at - 0.2) / 0.4), t, 0);
    vignette(ctx, [4, 6, 18], 0.45, 0.5);
    const shoutStart = L.filter(l => l.mode === 'shout').map(l => l.at);
    const fl = shoutStart.reduce((a, s) => Math.max(a, t >= s ? Math.exp(-(t - s) * 9) : 0), 0);
    if (fl > 0.02) wash(ctx, i === 10 ? '#3dff8a' : '#ff3048', fl * 0.22, 'screen');
    const line = i >= 0 ? L[i] : null;
    const until = i + 1 < L.length ? L[i + 1].at - 0.12 : D;
    subtitles(ctx, W, line, t, until, i === 11 ? 1240 : 1300);
    titleSign(ctx, W, t);
    progress(ctx, W, t / D);
    grain(ctx, Math.floor(t * 30), 0.05);
    const out = smoothstep(D - 0.4, D, t);
    if (out > 0) wash(ctx, '#000', out);
  }

  private signs(ctx: CanvasRenderingContext2D, t: number): void {
    const s = (p: V) => this.cam.toScreen(p);
    const list: Sign[] = [
      { kind: 'arrow', at: L[0].at + 0.25, end: L[1].at - 0.15, pos: { x: s(PEATON.green).x - 250, y: s(PEATON.green).y - 40 }, text: '¿¿Y ÉL??', size: 0.85 },
      { kind: 'stop', at: L[5].at + 0.25, end: L[6].at - 0.15, pos: { x: 880, y: 470 }, text: '¡¡TRAI-\nDOR!!', size: 0.82, angle: 0.12 },
      { kind: 'warn', at: L[7].at + 0.25, end: L[8].at - 0.15, pos: { x: 830, y: 450 }, text: 'PASO DE ERIZOS', glyph: 'hedgehog', size: 0.8, angle: -0.06 },
      { kind: 'limit', at: L[8].at + 0.25, end: L[9].at - 0.15, pos: { x: 880, y: 470 }, text: '0,01\nkm/h', size: 0.78 },
      { kind: 'warn', at: L[10].at + 0.1, end: L[11].at - 0.15, pos: { x: 820, y: 450 }, text: '¡OTRA VEZ!', glyph: 'bang', size: 0.8, angle: 0.08 },
    ];
    for (const sign of list) drawSign(ctx, sign, t);
  }

  private city(ctx: CanvasRenderingContext2D, v: { from: number; to: number }, t: number): void {
    const x0 = Math.floor(v.from / 90) * 90;
    for (let x = x0; x < v.to; x += 90) {
      const k = Math.round(x / 90), h = 380 + hash(k * 3.1) * 520, w = 90 + hash(k * 7.7) * 40, top = 1360 - h;
      ctx.fillStyle = hash(k) > 0.5 ? '#171c38' : '#1d2142';
      ctx.fillRect(x - 6, top, w, 1600);
      for (let wy = top + 30; wy < 1340; wy += 46) for (let wx = x + 8; wx < x + w - 24; wx += 30) {
        const r = hash(wx * 0.37 + wy * 1.13);
        if (r > 0.83) { ctx.fillStyle = r > 0.95 ? 'rgba(140,200,255,0.55)' : 'rgba(255,200,110,0.6)'; ctx.fillRect(wx, wy, 14, 20); }
        else { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(wx, wy, 14, 20); }
      }
    }
    // neon: the churrería that never closes
    const nx = 860, ny = 780, on = noise1(t * 2, 4) > -0.75 ? 1 : 0.3;
    ctx.save();
    glow(ctx, { x: nx, y: ny }, 260, '255,80,170', 0.7 * on);
    ctx.font = 'italic bold 58px Lora'; ctx.textAlign = 'center';
    ctx.lineWidth = 9; ctx.strokeStyle = `rgba(255,80,170,${0.35 * on})`; ctx.strokeText('Churrería', nx, ny);
    ctx.fillStyle = on > 0.5 ? '#ffd1ec' : '#6a3a55'; ctx.fillText('Churrería', nx, ny);
    ctx.font = 'bold 26px "TeX Gyre Heros Cn"'; ctx.fillStyle = on > 0.5 ? '#9ff6ff' : '#2a4a50'; ctx.fillText('ABIERTO 24 H', nx, ny + 40);
    ctx.restore();
  }

  private farCrossing(ctx: CanvasRenderingContext2D, v: { from: number; to: number }, t: number): void {
    const x = this.cam.toLayer(1010, 0.62);
    if (x < v.from - 200 || x > v.to + 200) return;
    ctx.save();
    ctx.fillStyle = '#20263a'; ctx.fillRect(x - 6, 980, 12, 400);
    ctx.fillStyle = '#18201d'; ctx.beginPath(); ctx.roundRect(x - 40, 820, 80, 170, 8); ctx.fill();
    ctx.fillStyle = '#050607'; ctx.fillRect(x - 31, 832, 62, 62); ctx.fillRect(x - 31, 914, 62, 62);
    const s = Math.sin(t * 5);
    ledFigure(ctx, { x, y: 945 }, 3, 19, 19, { armL: 0.4 * s, armR: -0.4 * s, legL: -0.4 * s, legR: 0.4 * s, dress: true, bun: true, mouth: 0, blink: false, look: -0.5 }, '61,255,138', '#0b2416');
    glow(ctx, { x, y: 945 }, 120, '61,255,138', 0.5);
    ctx.fillStyle = '#20263a'; ctx.fillRect(x - 330, 860, 10, 520);
    ctx.fillStyle = '#121418'; ctx.beginPath(); ctx.roundRect(x - 360, 700, 70, 180, 10); ctx.fill();
    const a = 0.5 + 0.5 * Math.tanh(5 * Math.sin(t * Math.PI * 2 * 0.9 + 1.7));
    ctx.fillStyle = `rgb(${Math.round(80 + 175 * a)},${Math.round(50 + 126 * a)},10)`; ctx.beginPath(); ctx.arc(x - 325, 790, 20, 0, Math.PI * 2); ctx.fill();
    glow(ctx, { x: x - 325, y: 790 }, 120, '255,176,0', a * 0.6);
    ctx.restore();
  }

  private reflection(ctx: CanvasRenderingContext2D, x: number, rgb: string, a: number, bottom = ROAD_BOT): void {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let y = ROAD_TOP + 4; y < bottom; y += 6) {
      const u = (y - ROAD_TOP) / (bottom - ROAD_TOP), w = 26 + u * 40, dx = Math.sin(y * 0.09 + this.time * 3) * (4 + u * 8);
      ctx.fillStyle = `rgba(${rgb},${a * 0.22 * (1 - u * 0.6)})`;
      ctx.fillRect(x - w / 2 + dx, y, w, 3.5);
    }
    ctx.restore();
  }

  private street(ctx: CanvasRenderingContext2D, v: { from: number; to: number }, t: number, amberOn: number): void {
    const { paper } = this, x0 = v.from - 60, x1 = v.to + 60;
    // back sidewalk
    paper.piece([{ x: x0, y: SIDEWALK - 18 }, { x: x1, y: SIDEWALK - 18 }, { x: x1, y: ROAD_TOP }, { x: x0, y: ROAD_TOP }], '#5d5f6b', { seed: 600, tear: 1.2, shadow: 0 });
    ctx.save(); ctx.strokeStyle = 'rgba(20,22,30,0.45)'; ctx.lineWidth = 2.5;
    for (let x = Math.floor(x0 / 70) * 70; x < x1; x += 70) { ctx.beginPath(); ctx.moveTo(x, SIDEWALK - 18); ctx.lineTo(x - 26, ROAD_TOP - 18); ctx.stroke(); }
    for (const y of [SIDEWALK + 20, SIDEWALK + 58]) { ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); }
    ctx.restore();
    paper.piece([{ x: x0, y: ROAD_TOP - 18 }, { x: x1, y: ROAD_TOP - 18 }, { x: x1, y: ROAD_TOP }, { x: x0, y: ROAD_TOP }], '#9a9caa', { seed: 601, tear: 0.8, shadow: 0 });
    // asphalt
    const g = ctx.createLinearGradient(0, ROAD_TOP, 0, ROAD_BOT);
    g.addColorStop(0, '#1c2030'); g.addColorStop(1, '#262a3a');
    paper.piece([{ x: x0, y: ROAD_TOP }, { x: x1, y: ROAD_TOP }, { x: x1, y: ROAD_BOT }, { x: x0, y: ROAD_BOT }], g, { seed: 602, tear: 0.6, shadow: 0, texture: 0.5 });
    // wet reflections of every light
    this.reflection(ctx, AMBAR.x, '255,176,0', 0.8 * amberOn);
    this.reflection(ctx, FERMIN.x, '255,170,70', 0.8);
    this.reflection(ctx, PEATON.x, '255,48,60', 0.7);
    // zebra crossing
    STRIPES.forEach((sx, i) => {
      const skew = (sx - 540) * 0.1;
      paper.piece([{ x: sx + skew, y: ROAD_TOP + 14 }, { x: sx + 72 + skew, y: ROAD_TOP + 14 }, { x: sx + 76, y: ROAD_BOT - 14 }, { x: sx - 4, y: ROAD_BOT - 14 }], 'rgba(236,234,226,0.9)', { seed: 610 + i, tear: 1.4, shadow: 0, texture: 0.6 });
    });
    // puddle sheen
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 6; k++) {
      const px = 120 + k * 190 + hash(k) * 60, py = ROAD_TOP + 60 + hash(k + 9) * 260;
      ctx.fillStyle = 'rgba(120,140,200,0.06)'; ctx.beginPath(); ctx.ellipse(px, py, 70 + hash(k + 3) * 50, 9, 0, 0, Math.PI * 2); ctx.fill();
      const rr = ((t * 0.9 + hash(k + 20)) % 1);
      ctx.strokeStyle = `rgba(200,215,255,${0.25 * (1 - rr)})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(px, py, 8 + rr * 40, 2 + rr * 6, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
    // pedestrian island on the right
    paper.sheet({ shadow: 8, rim: { color: 'rgba(255,220,180,0.35)', width: 2 } }, () => {
      paper.piece(rrect(ISLAND + 260, 1588, 520, 92, 14), '#686a77', { seed: 620, tear: 1.2 });
      paper.piece([{ x: ISLAND, y: 1672 }, { x: x1 + 200, y: 1672 }, { x: x1 + 200, y: 1692 }, { x: ISLAND, y: 1692 }], '#a3a5b2', { seed: 621, tear: 0.8 });
    });
    // near sidewalk
    paper.piece([{ x: x0, y: ROAD_BOT }, { x: x1, y: ROAD_BOT }, { x: x1, y: ROAD_BOT + 18 }, { x: x0, y: ROAD_BOT + 18 }], '#a3a5b2', { seed: 603, tear: 0.8, shadow: 0 });
    paper.piece([{ x: x0, y: ROAD_BOT + 18 }, { x: x1, y: ROAD_BOT + 18 }, { x: x1, y: 2600 }, { x: x0, y: 2600 }], '#4d4f5b', { seed: 604, tear: 1, shadow: 0 });
    ctx.save(); ctx.strokeStyle = 'rgba(20,22,30,0.4)'; ctx.lineWidth = 2.5;
    for (let x = Math.floor(x0 / 80) * 80; x < x1; x += 80) { ctx.beginPath(); ctx.moveTo(x, ROAD_BOT + 18); ctx.lineTo(x + 30, 2600); ctx.stroke(); }
    ctx.restore();
  }

  private roadNumbers(ctx: CanvasRenderingContext2D, t: number): void {
    const a = L[8].at + 0.15, end = L[9].at - 0.1;
    if (t < a || t > end + 0.3) return;
    const out = smoothstep(end, end + 0.3, t);
    STRIPES.forEach((sx, i) => {
      const u = overshoot(clamp((t - a - i * 0.18) / 0.3)) * (1 - out);
      if (u <= 0.01) return;
      ctx.save(); ctx.translate(sx + 36, ROAD_TOP + 70); ctx.scale(u, u);
      ctx.font = '900 64px Roboto'; ctx.textAlign = 'center'; ctx.lineWidth = 8; ctx.strokeStyle = '#111'; ctx.strokeText(String(i + 1), 0, 22);
      ctx.fillStyle = C.amberHot; ctx.fillText(String(i + 1), 0, 22);
      ctx.restore();
    });
    const u = overshoot(clamp((t - a - 1.2) / 0.3)) * (1 - out);
    if (u > 0.01) {
      ctx.save(); ctx.translate(580, ROAD_BOT + 70); ctx.scale(u, u);
      ctx.font = '900 54px Roboto'; ctx.textAlign = 'center'; ctx.lineWidth = 8; ctx.strokeStyle = '#111'; ctx.strokeText('TIEMPO: 1 HORA', 0, 0); ctx.fillStyle = '#fff'; ctx.fillText('TIEMPO: 1 HORA', 0, 0);
      ctx.restore();
    }
  }
}
