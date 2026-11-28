import {
  Camera, type Framing, Particles, type PropSet, Stage, type Stereo, type V, building, circlePoly, drawProps, envelope,
  fillGradient, grain, hash, overshoot, ramp, scatter, smoothClosed, smoothstep, textWidth, vignette, wash,
} from '../../src';
import { Pigeon, type PigeonLook } from '../chisme/Pigeon';
import { drawFeather } from '../chisme/bubble';
import data from './episode.json';
import type { Episode, Line, Mood } from './episode';
import { palomasSoundtrack } from './sound';
import { BARRIOS, type Barrio, PERCH_Y, drawBackdrop, drawBalloons, drawPerch } from './barrios';

const EP = data as unknown as Episode;
const W = 1080, H = 1920;
const SILL = 880;
const WIRE_A = { x: 330, y: 1010 }, WIRE_B = { x: 1004, y: 986 };
const SLOTS = [420, 520, 620, 720, 820, 920];

type Acc = 'none' | 'gorra' | 'gafas' | 'sol' | 'flor' | 'lazo';
interface CastMember { name: string; look: PigeonLook; strip: string; acc: Acc; accColor: string }
const POOL: Record<string, CastMember> = {
  paco: { name: 'Paco', strip: '#b9c6ff', acc: 'none', accColor: '', look: { body: '#8f98b8', back: '#6c7497', belly: '#b6bdd6', wing: '#7f88ab', bar: '#3e4364', neckA: '#4fae8e', neckB: '#9a5fb0', rim: '#ffe6cc', tail: '#565c7e' } },
  lola: { name: 'Lola', strip: '#ffb8da', acc: 'lazo', accColor: '#ff3d6e', look: { body: '#c79bb8', back: '#a07894', belly: '#e6c8d8', wing: '#b388a6', bar: '#6a3f5c', neckA: '#58b7a0', neckB: '#d06f9c', rim: '#ffe6d6', tail: '#7d566f' } },
  mari: { name: 'Mari', strip: '#ffe1a8', acc: 'flor', accColor: '#ff5a3c', look: { body: '#d9b98f', back: '#b8946a', belly: '#f0ddbd', wing: '#c9a477', bar: '#7a5634', neckA: '#6fb39a', neckB: '#b07ab0', rim: '#fff0d0', tail: '#8f6c48' } },
  toni: { name: 'Toni', strip: '#c8f0ff', acc: 'sol', accColor: '#1a1a24', look: { body: '#f2f2f0', back: '#b9c3cc', belly: '#ffffff', wing: '#a9b4be', bar: '#4a5560', neckA: '#dfe6ea', neckB: '#c9d3da', rim: '#ffffff', tail: '#3a3f48' } },
  rosi: { name: 'Rosi', strip: '#ffd0c4', acc: 'gafas', accColor: '#c4123e', look: { body: '#3a3a44', back: '#26262e', belly: '#f4f0ea', wing: '#4a4a56', bar: '#1a1a20', neckA: '#5fae9a', neckB: '#9a6ab8', rim: '#e6e0ff', tail: '#202028' } },
  pepe: { name: 'Pepe', strip: '#d4f5c0', acc: 'gorra', accColor: '#2f6b3a', look: { body: '#6f6a78', back: '#57525f', belly: '#9a95a2', wing: '#625d6c', bar: '#2c2932', neckA: '#3f9a7c', neckB: '#7d4f99', rim: '#f0e6ff', tail: '#3f3b46' } },
  carmen: { name: 'Carmen', strip: '#e6d0ff', acc: 'gafas', accColor: '#7a3fb0', look: { body: '#b9a6cf', back: '#9886b0', belly: '#ddd2ea', wing: '#a693bf', bar: '#5a4a72', neckA: '#5ab7a8', neckB: '#c86fa8', rim: '#f5ecff', tail: '#6f5f88' } },
};
const BIRDS: string[] = (EP_CAST().length === 3 ? EP_CAST() : ['paco', 'lola', 'mari']);
function EP_CAST(): string[] { return ((data as unknown as Episode).cast ?? []).filter(c => c in POOL); }
const SET_DEFAULT: Record<string, string> = { cable: 'calle-mayor', tejado: 'los-tejados', balcon: 'el-cuarto', parque: 'el-parque' };
const BARRIO: Barrio = BARRIOS[(data as unknown as Episode).barrio ?? ''] ?? BARRIOS[SET_DEFAULT[(data as unknown as Episode).set ?? 'cable'] ?? 'calle-mayor'];
const SET = BARRIO.perch;
const NAMES: Record<string, string> = Object.fromEntries(BIRDS.map(b => [b, POOL[b].name]));
const STRIP: Record<string, string> = { narrador: '#fff6e6', ...Object.fromEntries(BIRDS.map(b => [b, POOL[b].strip])) };

interface Palette { sky: [number, string][]; sun: string; sunY: number; glow: string; layers: string[][]; lit: number[]; facade: string; brick: string; window: [string, string]; grade: [number, number, number] }
const MOODS: Record<Mood, Palette> = {
  atardecer: { sky: [[0, '#2b2a62'], [0.34, '#6f4a8e'], [0.58, '#d9757a'], [0.78, '#f4ad7c'], [1, '#f8d49c']], sun: '#ffe4ad', sunY: 1330, glow: 'rgba(255,226,170,0.9)', layers: [['#a8719a', '#9d6a93'], ['#74507f', '#6c4a79'], ['#4b3662', '#533b6a']], lit: [0.05, 0.16, 0.22], facade: '#c4644c', brick: '#b35640', window: ['#f7c27f', '#e9965c'], grade: [40, 15, 50] },
  noche: { sky: [[0, '#0b0d2a'], [0.5, '#1d2152'], [0.85, '#3b3a78'], [1, '#5a4a8a']], sun: '#fff3cf', sunY: 420, glow: 'rgba(200,210,255,0.6)', layers: [['#2c2e5e', '#2a2a58'], ['#22244e', '#262852'], ['#181a3c', '#1c1e42']], lit: [0.1, 0.16, 0.2], facade: '#7a4a5a', brick: '#6a3f50', window: ['#ffd98a', '#f2a65a'], grade: [8, 8, 30] },
  manana: { sky: [[0, '#6fb6ff'], [0.55, '#a9d6ff'], [0.85, '#e0f1ff'], [1, '#fff3da']], sun: '#fff7d6', sunY: 520, glow: 'rgba(255,250,220,0.8)', layers: [['#b8cbe6', '#aec4e2'], ['#8faacc', '#88a2c6'], ['#6f89ae', '#7590b4']], lit: [0, 0, 0], facade: '#d9805f', brick: '#c56e50', window: ['#cfe8f5', '#a9d2e6'], grade: [30, 40, 60] },
};

type Shot = { key: string; f: Framing; cut: boolean };

export class PalomasScene extends Stage {
  private readonly cam = new Camera(W / 2, { width: W, height: H, stiffness: 7, damping: 5.5, handheld: 3, ease: 3 });
  private readonly birds: Record<string, Pigeon>;
  private readonly feathers = new Particles({ seed: 7, gravity: 90, drag: 2.2, flow: (_x, y) => ({ x: 30 + Math.sin(y * 0.01) * 25, y: 20 }) });
  private readonly sky: PropSet[];
  private readonly pal: Palette;
  private shotKey = '';
  private prev = -1;
  private lineIdx = -1;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: EP.duration, width: W, height: H, preroll: 0.6 });
    const base = MOODS[EP.mood] ?? MOODS.atardecer;
    this.pal = SET === 'cable' && BARRIO.backdrop !== 'ciudad' ? { ...base, facade: BARRIO.wall } : base;
    this.paper.light = { x: 0.55, y: 0.75 };
    this.birds = Object.fromEntries(BIRDS.map((b, i) => [b, new Pigeon([430, 630, 830][i], 0, POOL[b].look, 1000 * (i + 1), i === 0 ? 1 : -1, blinkTimes(i + 1, EP.duration))]));
    BIRDS.forEach((b, i) => { this.facing[b] = i === 0 ? 1 : -1; });
    for (const b of Object.values(this.birds)) b.y = this.wire(b.x);
    this.sky = this.pal.layers.map((colors, i) => {
      const d = [0.2, 0.42, 0.66][i];
      return scatter({
        seed: 40 + i + Math.round(hash(EP.title.length) * 50), from: this.cam.toLayer(-900, d), to: this.cam.toLayer(2200, d), spacing: [60 + i * 20, 120 + i * 30], ground: () => [1560, 1700, 1840][i],
        makers: [{ make: building({ width: [90 + i * 30, 170 + i * 50], height: [160 + i * 120, 420 + i * 190], colors, window: '#ffd38a', lit: this.pal.lit[i], base: 900 }), weight: 1 }],
      });
    });
  }

  wire(x: number): number {
    if (SET !== 'cable') {
      let y = PERCH_Y[SET];
      for (const b of Object.values(this.birds ?? {})) if (b.perched && Math.abs(b.x - x) < 60) y += b.bounce.pos.x * 0.05;
      return y;
    }
    const { x: ax, y: ay } = WIRE_A, { x: bx, y: by } = WIRE_B;
    const cx = Math.min(bx, Math.max(ax, x)), u = (cx - ax) / (bx - ax);
    let y = ay + (by - ay) * u + 22 * 4 * u * (1 - u);
    for (const b of Object.values(this.birds ?? {})) {
      if (!b.perched) continue;
      const load = 12 + b.bounce.pos.x * 0.25, p = Math.min(bx - 1, Math.max(ax + 1, b.x));
      y += load * (cx < p ? (cx - ax) / (p - ax) : (bx - cx) / (bx - p));
    }
    return y;
  }

  private cross(at: number, t: number): boolean { return this.prev < at && t >= at; }

  private lineAt(t: number): number {
    let idx = -1;
    EP.lines.forEach((l, i) => { if (t >= l.at - 0.35) idx = i; });
    return idx;
  }

  private shotFor(t: number): Shot {
    const i = this.lineAt(t);
    if (i < 0) return { key: 'intro', f: { x: 600, y: 930, zoom: 1.45, handheld: 2 }, cut: true };
    if (t >= EP.outro.at) return { key: 'outro', f: { x: 620, y: 930, zoom: 1.5 + (t - EP.outro.at) * 0.04, handheld: 2 }, cut: true };
    const l = EP.lines[i], since = t - l.at;
    if (l.who === 'narrador') return { key: `n${i}`, f: { x: 600, y: 930, zoom: 1.45 + since * 0.025 + 0.12 * Math.exp(-since * 6), handheld: 2.5 }, cut: this.shotKey.startsWith('d') || this.shotKey === 'intro' ? false : true };
    const s = this.birds[l.who];
    if (l.mode === 'shout') return { key: `s${i}`, f: { x: s.x - 20, y: 870, zoom: 1.8, handheld: 15 * (1 - ramp(since, 0.1, 1.6)) + 4, roll: 0.03 }, cut: true };
    const o = l.to ? this.birds[l.to] : null;
    const mid = o ? (s.x + o.x) / 2 : s.x, span = o ? Math.abs(s.x - o.x) : 0;
    const zoom = span > 260 ? 1.7 : 2.3;
    return { key: `d${i}`, f: { x: Math.min(860, Math.max(380, mid)), y: 890, zoom: zoom + since * 0.035 + 0.15 * Math.exp(-since * 6), handheld: 3.5 }, cut: i % 2 === 0 };
  }

  protected start(): void { this.cam.cut(this.shotFor(0).f); }

  protected update(t: number, dt: number): void {
    const settle = this.settling;
    for (const b of Object.values(this.birds)) b.rest();
    if (!settle) {
      const s = this.shotFor(t);
      if (s.key !== this.shotKey) {
        const cut = s.cut || this.shotKey.startsWith('s');
        this.shotKey = s.key;
        if (cut) { this.cam.cut(s.f); if (t > 0.2) this.cue('whoosh', { gain: 0.35 }); }
      }
      if (this.cross(0.1, t)) this.cue('letter', { gain: 0.6 });
    }
    const idx = this.lineAt(t);
    if (!settle && idx !== this.lineIdx) { this.lineIdx = idx; if (idx >= 0) this.beginLine(EP.lines[idx], t); }

    // idle: chat among themselves lightly
    if (idx < 0) {
      BIRDS.forEach((b, i) => { this.birds[b].intent.face = i === 0 ? 1 : -1; });
    } else {
      const l = EP.lines[idx];
      // default facing: keep previous facing (intent.face carries over via rest())
      for (const b of BIRDS) this.birds[b].intent.face = this.facing[b];
      const since = t - l.at, live = t >= l.at && t < l.at + l.dur;
      if (l.who !== 'narrador') {
        const sp = this.birds[l.who];
        if (live) sp.intent.talk = true;
        if (l.mode === 'whisper' && live) { sp.intent.lean = 1; sp.intent.wing = 1; sp.intent.look = 1; }
        if (l.mode === 'shout' && t >= l.at - 0.1) { sp.intent.beak = live ? 1 : 0.4; sp.intent.shock = 1; sp.intent.lean = -0.4; }
        if (l.mode === 'normal' && live) sp.intent.lean = 0.3;
        if (l.to) { const li = this.birds[l.to]; li.intent.lean = 0.25; }
      }
      for (const r of l.react ?? []) {
        const k = ramp(t, l.at + l.dur * 0.55, l.at + l.dur * 0.55 + 0.08);
        this.birds[r].intent.shock = Math.max(this.birds[r].intent.shock, k); this.birds[r].intent.beak = Math.max(this.birds[r].intent.beak, k * 0.7);
        if (l.mode === 'shout') this.birds[r].intent.lean = -0.5;
      }
      if (!settle) for (const r of l.react ?? []) if (this.cross(l.at + l.dur * 0.55, t)) this.cue('gasp', { gain: 0.6, pan: (this.birds[r].x - 540) / 600, data: { pitch: 1 + BIRDS.indexOf(r) * 0.2 } });
      if (!settle && l.bubble && this.cross(l.at + 0.15, t)) this.cue('pop', { gain: 0.7, pan: (this.birds[l.bubble.over].x - 540) / 600 });
      if (!settle && l.mode === 'shout' && this.cross(l.at + 0.05, t)) {
        this.cue('shout', { gain: 0.8, pan: 0 });
        for (const b of BIRDS) if (b !== l.who) this.feathers.emit({ x: this.birds[b].x, y: this.birds[b].y - 60 }, 7, { angle: -Math.PI / 2, spread: 2.6, speed: [120, 360], life: [1.6, 2.8], size: [9, 14] });
      }
      void since;
    }
    if (t >= EP.outro.at) for (const b of BIRDS) { this.birds[b].intent.face = b === BIRDS[0] ? 1 : -1; this.birds[b].intent.look = 0; }

    for (const b of BIRDS) {
      const p = this.birds[b];
      p.lens = this.cam.zoom ** -0.55;
      p.update(dt, x => this.wire(x));
      if (p.consumeLanding() && !settle) this.cue('land', { gain: 0.5, pan: (p.x - 540) / 600 });
    }
    this.feathers.update(dt);
    if (!settle) this.prev = t;
  }

  private readonly facing: Record<string, number> = {};

  /** Line starts: turn speaker and listener toward each other; a whisper walks over first. */
  private beginLine(l: Line, t: number): void {
    if (l.who === 'narrador') return;
    const sp = this.birds[l.who];
    if (l.to) {
      const li = this.birds[l.to];
      if (l.mode === 'whisper' && Math.abs(sp.x - li.x) > 110) {
        const side = sp.x < li.x ? -1 : 1;
        let target = li.x + side * 88;
        target = Math.min(940, Math.max(400, target));
        // move anyone already standing there out of the way
        for (const b of BIRDS) {
          const o = this.birds[b];
          if (o === sp || o === li || Math.abs(o.x - target) > 70) continue;
          const free = SLOTS.filter(x => BIRDS.every(k => this.birds[k] === o || Math.abs(this.birds[k].x - x) > 90) && Math.abs(x - target) > 90);
          const to = free.sort((a, b2) => Math.abs(a - o.x) - Math.abs(b2 - o.x))[0] ?? o.x;
          o.hop(to, this.wire(to) + 12, 44); this.cue('hop', { gain: 0.3 });
        }
        sp.hop(target, this.wire(target) + 12, 52); this.cue('hop', { gain: 0.45, pan: (sp.x - 540) / 600 });
      }
      this.facing[l.who] = li.x > sp.x ? 1 : -1;
      if (Math.abs(sp.x - li.x) > 1) this.facing[l.to] = sp.x > li.x ? 1 : -1;
    }
    if (l.mode === 'shout') { sp.hop(sp.x, this.wire(sp.x) + 12, 60); }
    void t;
  }

  protected lateUpdate(t: number, dt: number): void { this.cam.frame(this.shotFor(t).f, dt, t); }

  probe(): Record<string, unknown> {
    return { ...super.probe(), shot: this.shotKey, line: this.lineIdx, birds: BIRDS.map(b => Math.round(this.birds[b].x)) };
  }

  soundtrack(sampleRate: number): Stereo | null {
    return palomasSoundtrack(this.sound.cues, this.videoLength, sampleRate, v => this.videoTime(v), EP);
  }

  protected draw(t: number, frame: number): void {
    const { ctx, paper, cam } = this, P = this.pal;
    fillGradient(ctx, P.sky);
    paper.edgeColor = 'rgba(255,240,220,0.25)';
    cam.layer(paper, 0.03, () => {
      paper.layer(0.5, () => {
        const g = ctx.createRadialGradient(760, P.sunY, 30, 760, P.sunY, 480);
        g.addColorStop(0, P.glow); g.addColorStop(1, 'rgba(255,200,150,0)');
        paper.context.fillStyle = g; paper.context.fillRect(200, P.sunY - 500, 1200, 1000);
      }, 'screen');
      paper.piece(circlePoly({ x: 760, y: P.sunY }, EP.mood === 'noche' ? 70 : 130, 40), P.sun, { seed: 5, tear: 2, shadow: 0, edge: false });
      if (EP.mood === 'noche') for (let i = 0; i < 40; i++) paper.piece(circlePoly({ x: hash(i) * 1200 - 60, y: hash(i + 99) * 1100 }, 1.5 + hash(i + 3) * 2, 6), '#fff6d0', { seed: 10 + i, tear: 0, shadow: 0, edge: false });
    });
    cam.layer(paper, 0.07, () => {
      if (EP.mood === 'noche') return;
      for (const [i, x, y, w] of [[0, 140, 520, 340], [1, 760, 360, 420], [2, 520, 760, 300], [3, 980, 640, 260]] as const) {
        const col = EP.mood === 'manana' ? ['#ffffff', '#f4f9ff', '#ffffff', '#eef6ff'][i] : ['#e7a2a4', '#c98aa8', '#f0b49a', '#d99aa6'][i];
        paper.blob([{ x: x - w / 2, y }, { x: x - w / 4, y: y - 26 }, { x: x + w / 6, y: y - 34 }, { x: x + w / 2, y: y - 6 }, { x: x + w / 3, y: y + 12 }, { x: x - w / 3, y: y + 12 }], col, { seed: 60 + i, tear: 3, shadow: 0, edge: false });
      }
    });
    paper.edgeColor = 'rgba(255,240,220,0.12)';
    if (BARRIO.backdrop === 'ciudad') [0.2, 0.42, 0.66].forEach((d, i) => cam.layer(paper, d, v => drawProps(paper, this.sky[i], v.from, v.to, () => 0, t)));
    else for (const d of [0.25, 0.55]) cam.layer(paper, d, () => drawBackdrop(paper, BARRIO, EP.mood === 'noche', d, t));
    paper.edgeColor = 'rgba(255,246,230,0.6)';
    cam.layer(paper, 1, () => this.drawSet(t));
    vignette(ctx, P.grade, 0.36);
    this.drawTitle(t);
    this.drawCaptions(t);
    grain(ctx, frame, 0.07);
    for (const l of EP.lines) if (l.mode === 'shout') wash(ctx, '#ffffff', 0.3 * envelope(t, l.at, l.at + 0.03, l.at + 0.07, l.at + 0.2), 'screen');
    wash(ctx, '#140a1c', 1 - smoothstep(0, 0.5, t) + smoothstep(EP.duration - 0.7, EP.duration, t));
  }

  private drawSet(t: number): void {
    const { paper } = this;
    if (SET === 'tejado') this.drawRoof();
    else if (SET === 'balcon') this.drawBalcony(t);
    else if (SET === 'parque') this.drawPark(t);
    else if (SET === 'cable') this.drawCable(t);
    else drawPerch(paper, BARRIO, EP.mood === 'noche', t);
    if (BARRIO.props?.includes('globos')) drawBalloons(paper, t);
    for (const b of BIRDS) { this.birds[b].draw(paper, t); this.accessory(this.birds[b], POOL[b]); }
    this.feathers.draw((p, u) => drawFeather(paper, p, p.size, p.seed * 6 + p.age * (p.seed > 0.5 ? 3 : -3), ['#e9e4f0', '#c9b6d2', '#d8c4aa'][Math.floor(p.seed * 3)], Math.floor(p.seed * 1e4), 1 - smoothstep(0.75, 1, u)));
    EP.lines.forEach((l, i) => {
      if (!l.bubble) return;
      const next = EP.lines[i + 1];
      const until = next ? next.at + next.dur : l.at + l.dur + 1;
      this.textBubble(l.bubble.text, this.birds[l.bubble.over], t, l.at + 0.15, Math.min(until, l.at + l.dur + 2.2), i, l.mode === 'shout');
    });
  }

  private textBubble(text: string, owner: Pigeon, t: number, at: number, until: number, seed: number, hot: boolean): void {
    if (t < at || t > until + 0.3) return;
    const { paper, ctx } = this;
    const s = Math.max(0, overshoot(Math.min(1, (t - at) / 0.3), 2.2)) * (1 - smoothstep(until, until + 0.3, t));
    if (s < 0.01) return;
    const head = owner.head;
    const font = `800 ${hot ? 38 : 34}px Montserrat, sans-serif`;
    const lines = wrap(ctx, text.toUpperCase(), font, 300);
    const w = Math.max(...lines.map(l => textWidth(ctx, l, font))) + 70, h = lines.length * (hot ? 44 : 40) + 46;
    const c = { x: Math.min(900, Math.max(260, head.x + (owner.x > 700 ? -30 : 30))), y: head.y - 70 - h / 2 };
    const S = (p: V): V => ({ x: c.x + (p.x - c.x) * s, y: c.y + (p.y - c.y) * s });
    const ring: V[] = [];
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, wob = 1 + 0.06 * Math.sin(a * 7 + seed); ring.push({ x: c.x + Math.cos(a) * (w / 2 + 16) * wob, y: c.y + Math.sin(a) * (h / 2 + 10) * wob }); }
    paper.sheet({ shadow: 10, rim: { color: '#ffffff', width: 3 }, shade: { color: 'rgba(80,40,90,0.18)', width: 10 } }, () => {
      paper.piece(smoothClosed(ring, 6).map(S), hot ? '#ffd34a' : '#fffaf0', { seed: 900 + seed, tear: 1.6 });
      for (let n = 0; n < 3; n++) {
        const u = 0.3 + n * 0.25, p = { x: c.x + (head.x - c.x) * (0.55 + u * 0.4), y: c.y + (head.y - c.y) * (0.55 + u * 0.4) };
        paper.piece(circlePoly(S(p), (14 - n * 4) * s, 12), hot ? '#ffd34a' : '#fffaf0', { seed: 910 + seed + n, tear: 0.6 });
      }
    });
    ctx.save(); ctx.translate(c.x, c.y); ctx.scale(s, s); ctx.rotate(Math.sin(seed) * 0.04);
    const lh = hot ? 44 : 40;
    lines.forEach((ln, i) => paper.text(ln, { x: 0, y: (i - (lines.length - 1) / 2) * lh + 15 }, { font, color: hot ? '#5a0f1c' : '#2a1e2e', align: 'center', sheet: { shadow: 0, edge: false } }));
    ctx.restore();
  }

  private drawRoof(): void {
    const { paper } = this, P = this.pal;
    paper.sheet({ shadow: 14, rim: { color: '#ffc59a', width: 4 }, shade: { color: 'rgba(40,10,30,0.35)', width: 16 } }, () => {
      paper.piece([{ x: 160, y: 1000 }, { x: 1100, y: 1000 }, { x: 1300, y: 2700 }, { x: -100, y: 2700 }], '#b5503a', { seed: 400, tear: 1.6 });
      paper.inside(() => {
        for (let r = 0; r < 30; r++) for (let c = 0; c < 14; c++) {
          const y = 1010 + r * 38, x = 120 + c * 80 + (r % 2) * 40 - r * 8;
          paper.blob([{ x, y }, { x: x + 70, y }, { x: x + 66, y: y + 34 }, { x: x + 35, y: y + 40 }, { x: x + 4, y: y + 34 }], (r + c) % 3 ? '#c45c42' : '#a9462f', { seed: 410 + r * 20 + c, tear: 0.6, shadow: 3 });
        }
      });
    });
    paper.piece([{ x: 150, y: 990 }, { x: 1110, y: 990 }, { x: 1110, y: 1012 }, { x: 150, y: 1012 }], '#8a3626', { seed: 401, tear: 0.8, shadow: 6 });
    paper.sheet({ shadow: 12, rim: { color: '#ffd0b0', width: 3 } }, () => {
      paper.piece([{ x: 190, y: 760 }, { x: 290, y: 760 }, { x: 290, y: 1000 }, { x: 190, y: 1000 }], P.facade, { seed: 402, tear: 1 });
      paper.piece([{ x: 176, y: 740 }, { x: 304, y: 740 }, { x: 304, y: 768 }, { x: 176, y: 768 }], P.brick, { seed: 403, tear: 0.6 });
    });
    paper.layer(0.5, () => { for (let i = 0; i < 3; i++) paper.piece(circlePoly({ x: 250 + i * 20 + Math.sin(i) * 10, y: 700 - i * 60 }, 26 + i * 10, 14), '#dcd6e8', { seed: 404 + i, tear: 2, shadow: 0, edge: false }); });
    paper.sheet({ shadow: 8, rim: { color: '#ffffff', width: 2 } }, () => {
      paper.tube([{ x: 960, y: 1000 }, { x: 960, y: 640 }], 6, 5, '#5b5f6e', { seed: 405, tear: 0.2 });
      for (const [i, y, w] of [[0, 680, 120], [1, 730, 90], [2, 780, 60]] as const) paper.tube([{ x: 960 - w, y }, { x: 960 + w, y: y - 6 }], 4, 4, '#5b5f6e', { seed: 406 + i, tear: 0.2 });
      paper.piece(circlePoly({ x: 820, y: 940 }, 40, 20, 16), '#e9e6f0', { seed: 409, tear: 0.6 });
    });
  }

  private drawBalcony(t: number): void {
    const { paper } = this, P = this.pal;
    // clothesline across the top
    const sway = Math.sin(t * 1.4) * 6;
    const line = (x: number) => 640 + 30 * Math.sin(((x - 120) / 860) * Math.PI);
    paper.line(Array.from({ length: 30 }, (_, i) => { const x = 120 + i * 30; return { x, y: line(x) }; }), '#f4eee6', 3);
    const clothes: [number, number, number, string][] = [[220, 90, 110, '#ff6b8a'], [360, 70, 150, '#5fb7ff'], [500, 110, 90, '#ffd34a'], [680, 80, 130, '#7fe0a0'], [830, 95, 100, '#c48bff']];
    clothes.forEach(([x, w, h, c], i) => {
      const y = line(x), sw = sway * (i % 2 ? 1 : -1);
      paper.sheet({ shadow: 8, rim: { color: '#ffffff', width: 2 } }, () => {
        paper.blob([{ x: x - w / 2, y }, { x: x + w / 2, y }, { x: x + w / 2 + sw, y: y + h }, { x: x - w / 2 + sw, y: y + h * 0.96 }], c, { seed: 420 + i, tear: 1 });
        paper.piece([{ x: x - 8, y: y - 6 }, { x: x + 8, y: y - 6 }, { x: x + 6, y: y + 12 }, { x: x - 6, y: y + 12 }], '#b07a4a', { seed: 430 + i, tear: 0.2, shadow: 2 });
      });
    });
    // balcony floor slab, railing (the perch) and balusters
    paper.sheet({ shadow: 14, rim: { color: '#ffe8d0', width: 3 }, shade: { color: 'rgba(30,10,30,0.3)', width: 12 } }, () => {
      paper.piece([{ x: 100, y: 1300 }, { x: 1080, y: 1300 }, { x: 1080, y: 1350 }, { x: 100, y: 1350 }], '#e3d2bd', { seed: 440, tear: 1 });
      for (let x = 150; x < 1060; x += 70) paper.piece([{ x: x - 9, y: 1012 }, { x: x + 9, y: 1012 }, { x: x + 7, y: 1300 }, { x: x - 7, y: 1300 }], '#3c3a48', { seed: 441 + x, tear: 0.3 });
      paper.piece([{ x: 100, y: 996 }, { x: 1080, y: 996 }, { x: 1080, y: 1016 }, { x: 100, y: 1016 }], '#2f2d3a', { seed: 499, tear: 0.4 });
    });
    paper.piece([{ x: 100, y: 1350 }, { x: 1080, y: 1350 }, { x: 1080, y: 2700 }, { x: 100, y: 2700 }], P.facade, { seed: 500, tear: 1.4, shadow: 10 });
    // potted plants on the slab
    for (const [i, x] of [[0, 180], [1, 980]] as const) paper.sheet({ shadow: 8, rim: { color: '#ffd9b0', width: 2 } }, () => {
      for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k - 2) * 0.4; paper.ribbon([{ x, y: 1240 }, { x: x + Math.cos(a) * 60, y: 1240 + Math.sin(a) * 60 }, { x: x + Math.cos(a) * 100, y: 1240 + Math.sin(a) * 100 }], u => 12 * Math.sin(Math.PI * u) + 1, '#4f8a4a', { seed: 510 + i * 10 + k, tear: 0.5 }); }
      paper.piece([{ x: x - 40, y: 1230 }, { x: x + 40, y: 1230 }, { x: x + 30, y: 1300 }, { x: x - 30, y: 1300 }], '#c9683f', { seed: 520 + i, tear: 0.6 });
    });
  }

  private drawPark(t: number): void {
    const { paper } = this, P = this.pal, night = EP.mood === 'noche';
    paper.piece([{ x: -400, y: 1240 }, { x: 1500, y: 1220 }, { x: 1500, y: 2700 }, { x: -400, y: 2700 }], night ? '#2f5a3e' : '#6fbf6a', { seed: 600, tear: 2, shadow: 8 });
    for (const [i, x, r] of [[0, 120, 190], [1, 1020, 170], [2, 560, 140]] as const) {
      paper.sheet({ shadow: 12, rim: { color: '#e6ffd0', width: 3 } }, () => {
        paper.tube([{ x, y: 1260 }, { x: x + 6, y: 900 }], 24, 18, '#7a5236', { seed: 610 + i, tear: 0.8 });
        paper.blob(Array.from({ length: 10 }, (_, k) => { const a = (k / 10) * Math.PI * 2; return { x: x + Math.cos(a) * r * (0.85 + 0.15 * Math.sin(k * 3)), y: 800 - i * 40 + Math.sin(a) * r * 0.8 }; }), night ? ['#2e6b46', '#2a6040', '#336f4a'][i] : ['#4fa85a', '#5ab866', '#46a052'][i], { seed: 620 + i, tear: 2 });
      });
    }
    // lamp post
    paper.sheet({ shadow: 10, rim: { color: '#ffffff', width: 2 } }, () => {
      paper.tube([{ x: 960, y: 1300 }, { x: 960, y: 760 }], 10, 8, '#2c2b36', { seed: 630, tear: 0.2 });
      paper.piece([{ x: 925, y: 720 }, { x: 995, y: 720 }, { x: 985, y: 770 }, { x: 935, y: 770 }], '#2c2b36', { seed: 631, tear: 0.2 });
      paper.piece([{ x: 935, y: 730 }, { x: 985, y: 730 }, { x: 980, y: 762 }, { x: 940, y: 762 }], '#ffe9a0', { seed: 632, tear: 0.2 });
    });
    if (night) paper.layer(0.5 + 0.05 * Math.sin(t * 7), () => {
      const g = paper.context.createRadialGradient(960, 745, 10, 960, 745, 360);
      g.addColorStop(0, 'rgba(255,230,150,0.9)'); g.addColorStop(1, 'rgba(255,200,100,0)');
      paper.context.fillStyle = g; paper.context.fillRect(560, 380, 800, 800);
    }, 'screen');
    // bench: the backrest top rail is the perch
    paper.sheet({ shadow: 14, rim: { color: '#ffe0b8', width: 3 }, shade: { color: 'rgba(30,10,10,0.3)', width: 10 } }, () => {
      for (const x of [340, 860]) paper.piece([{ x: x - 10, y: 1012 }, { x: x + 10, y: 1012 }, { x: x + 12, y: 1300 }, { x: x - 12, y: 1300 }], '#3a2f2a', { seed: 640 + x, tear: 0.3 });
      for (const [k, y] of [[0, 1000], [1, 1056], [2, 1112]] as const) paper.piece([{ x: 300, y: y - 8 }, { x: 960, y: y - 10 }, { x: 960, y: y + 22 }, { x: 300, y: y + 24 }], k === 0 ? '#b06a3a' : '#c27a46', { seed: 650 + k, tear: 0.8 });
      paper.piece([{ x: 280, y: 1180 }, { x: 980, y: 1176 }, { x: 990, y: 1214 }, { x: 270, y: 1218 }], '#c27a46', { seed: 660, tear: 0.8 });
    });
    void P;
  }

  private accessory(p: Pigeon, c: CastMember): void {
    if (c.acc === 'none') return;
    const { paper } = this, h = p.head, f = Math.sign(p.facing.pos.x) || 1, s = p.s;
    const H = (x: number, y: number): V => ({ x: h.x + x * f * s, y: h.y + y * s });
    paper.sheet({ shadow: 5, rim: { color: '#ffffff', width: 1.6 * p.lens } }, () => {
      if (c.acc === 'gorra') {
        paper.blob([H(-17, -6), H(-14, -20), H(4, -24), H(16, -14), H(16, -6)], c.accColor, { seed: 700, tear: 0.4 });
        paper.piece([H(10, -9), H(34, -6), H(30, -2), H(10, -4)], c.accColor, { seed: 701, tear: 0.3 });
      } else if (c.acc === 'sol' || c.acc === 'gafas') {
        const dark = c.acc === 'sol';
        paper.piece(circlePoly(H(6, -4), 9 * s, 14), dark ? '#15151c' : 'rgba(200,235,255,0.35)', { seed: 702, tear: 0.2 });
        paper.line([...circlePoly(H(6, -4), 9 * s, 14), H(6 + 9, -4)], c.accColor, 2.4 * s);
        paper.line([H(-3, -5), H(-14, -8)], c.accColor, 2.4 * s);
      } else if (c.acc === 'flor') {
        for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; paper.piece(circlePoly(H(-6 + Math.cos(a) * 7, -18 + Math.sin(a) * 7), 5.5 * s, 10), c.accColor, { seed: 703 + k, tear: 0.3 }); }
        paper.piece(circlePoly(H(-6, -18), 4 * s, 10), '#ffd34a', { seed: 709, tear: 0.2 });
      } else if (c.acc === 'lazo') {
        paper.piece([H(-4, -18), H(-18, -28), H(-16, -10)], c.accColor, { seed: 710, tear: 0.3 });
        paper.piece([H(-4, -18), H(10, -28), H(8, -10)], c.accColor, { seed: 711, tear: 0.3 });
        paper.piece(circlePoly(H(-4, -18), 4 * s, 8), c.accColor, { seed: 712, tear: 0.2 });
      }
    });
  }

  private drawCable(t: number): void {
    const { paper } = this, P = this.pal;
    void t;
    paper.sheet({ shadow: 14, rim: { color: '#ffc59a', width: 4 }, shade: { color: 'rgba(40,10,30,0.3)', width: 18 } }, () => {
      paper.piece([{ x: -700, y: 110 }, { x: 330, y: 110 }, { x: 330, y: 2700 }, { x: -700, y: 2700 }], P.facade, { seed: 100, tear: 2 });
      paper.piece([{ x: -700, y: 80 }, { x: 352, y: 80 }, { x: 352, y: 128 }, { x: -700, y: 128 }], P.brick, { seed: 101, tear: 1.5 });
      paper.inside(() => {
        for (let row = 0; row < 60; row++) for (let col = 0; col < 9; col++) {
          const h = hash(row * 31 + col * 7);
          if (h > 0.18) continue;
          const x = -560 + col * 100 + (row % 2) * 50, y = 150 + row * 42;
          paper.piece([{ x, y }, { x: x + 64, y }, { x: x + 64, y: y + 22 }, { x, y: y + 22 }], P.brick, { seed: 110 + row * 9 + col, tear: 0.8, shadow: 0, edge: false });
        }
      });
    });
    this.shuttered(250, 150); this.shuttered(1260, 170);
    paper.sheet({ shadow: 0, edge: false }, () => {
      const g = paper.context.createLinearGradient(0, 590, 0, SILL);
      g.addColorStop(0, P.window[0]); g.addColorStop(1, P.window[1]);
      paper.piece([{ x: 66, y: 588 }, { x: 304, y: 588 }, { x: 304, y: SILL }, { x: 66, y: SILL }], g, { seed: 130, tear: 1 });
      paper.piece([{ x: 196, y: 630 }, { x: 266, y: 630 }, { x: 266, y: 700 }, { x: 196, y: 700 }], '#a8574a', { seed: 131, tear: 0.6 });
      paper.piece([{ x: 204, y: 638 }, { x: 258, y: 638 }, { x: 258, y: 692 }, { x: 204, y: 692 }], '#7fb3c4', { seed: 132, tear: 0.5 });
    });
    paper.sheet({ shadow: 6, rim: { color: '#ffd1d6', width: 2 } }, () => {
      paper.blob([{ x: 66, y: 590 }, { x: 120, y: 590 }, { x: 104, y: 700 }, { x: 92, y: 860 }, { x: 66, y: 870 }], '#d9667a', { seed: 140, tear: 1.2 });
    });
    paper.sheet({ shadow: 10, rim: { color: '#fff7e6', width: 3 }, shade: { color: 'rgba(60,30,30,0.3)', width: 8 } }, () => {
      paper.piece([{ x: 52, y: 570 }, { x: 318, y: 570 }, { x: 318, y: 590 }, { x: 52, y: 590 }], '#efe1c7', { seed: 150, tear: 1 });
      paper.piece([{ x: 52, y: 570 }, { x: 68, y: 570 }, { x: 68, y: SILL }, { x: 52, y: SILL }], '#efe1c7', { seed: 151, tear: 0.8 });
      paper.piece([{ x: 302, y: 570 }, { x: 318, y: 570 }, { x: 318, y: SILL }, { x: 302, y: SILL }], '#efe1c7', { seed: 152, tear: 0.8 });
      paper.piece([{ x: 30, y: SILL }, { x: 346, y: SILL }, { x: 340, y: SILL + 26 }, { x: 36, y: SILL + 26 }], '#e8d6b8', { seed: 153, tear: 1 });
    });
    paper.sheet({ shadow: 7, rim: { color: '#ffd9b0', width: 2 } }, () => {
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i - 2.5) * 0.35, l = 40 + hash(i + 3) * 14;
        paper.ribbon([{ x: 200, y: SILL - 34 }, { x: 200 + Math.cos(a) * l * 0.6, y: SILL - 34 + Math.sin(a) * l * 0.6 }, { x: 200 + Math.cos(a) * l, y: SILL - 34 + Math.sin(a) * l }], u => 7 * Math.sin(Math.PI * u) + 1, '#4f8a4a', { seed: 160 + i, tear: 0.5 });
      }
      paper.piece([{ x: 176, y: SILL - 38 }, { x: 224, y: SILL - 38 }, { x: 218, y: SILL }, { x: 182, y: SILL }], '#c9683f', { seed: 170, tear: 0.8 });
      for (let i = 0; i < 4; i++) paper.piece(circlePoly({ x: 184 + i * 12 + hash(i) * 6, y: SILL - 82 - hash(i + 9) * 18 }, 9, 10), i % 2 ? '#e8344f' : '#f05468', { seed: 175 + i, tear: 0.8 });
    });
    paper.sheet({ shadow: 10, rim: { color: '#ffc89a', width: 3 }, shade: { color: 'rgba(20,5,20,0.35)', width: 9 } }, () => {
      paper.piece([{ x: 996, y: 900 }, { x: 1034, y: 900 }, { x: 1040, y: 2700 }, { x: 992, y: 2700 }], '#5d4236', { seed: 180, tear: 1.2 });
      paper.piece([{ x: 950, y: 968 }, { x: 1080, y: 962 }, { x: 1080, y: 980 }, { x: 950, y: 986 }], '#4e372d', { seed: 181, tear: 0.8 });
    });
    const pts: V[] = [];
    for (let x = WIRE_A.x; x <= WIRE_B.x; x += 8) pts.push({ x, y: this.wire(x) });
    paper.line(pts, '#2a1f30', 3.4 * this.cam.zoom ** -0.4);
  }

  private shuttered(y: number, h: number): void {
    const { paper } = this;
    paper.sheet({ shadow: 8, rim: { color: '#d9ffe6', width: 2 }, shade: { color: 'rgba(10,20,20,0.3)', width: 6 } }, () => {
      paper.piece([{ x: 62, y }, { x: 184, y }, { x: 184, y: y + h }, { x: 62, y: y + h }], '#4f8a6b', { seed: 190 + y, tear: 1 });
      paper.piece([{ x: 186, y }, { x: 308, y }, { x: 308, y: y + h }, { x: 186, y: y + h }], '#4a8265', { seed: 191 + y, tear: 1 });
      paper.inside(() => { for (let k = y + 14; k < y + h - 6; k += 16) paper.line([{ x: 66, y: k }, { x: 304, y: k + 2 }], 'rgba(20,50,35,0.45)', 3); });
    });
    paper.piece([{ x: 44, y: y + h }, { x: 326, y: y + h }, { x: 320, y: y + h + 18 }, { x: 50, y: y + h + 18 }], '#e8d6b8', { seed: 192 + y, tear: 0.8, shadow: 6 });
  }

  /** A torn-paper banner with the episode title, always on top, plus a progress bar that keeps people watching. */
  private drawTitle(t: number): void {
    const { ctx, paper } = this;
    const pop = overshoot(Math.min(1, t / 0.35), 2);
    const font = '800 54px Montserrat, sans-serif';
    const rows = wrap(ctx, EP.title.toUpperCase(), font, 900);
    ctx.save(); ctx.translate(W / 2, 190); ctx.scale(pop, pop); ctx.rotate(-0.015);
    rows.forEach((row, r) => {
      const w = textWidth(ctx, row, font) + 50, y = r * 66;
      paper.piece([{ x: -w / 2, y: y - 44 }, { x: w / 2, y: y - 48 }, { x: w / 2 + 4, y: y + 16 }, { x: -w / 2 - 3, y: y + 20 }], r === 0 ? '#ff3d6e' : '#2a1e2e', { seed: 600 + r, tear: 2, shadow: 10 });
      paper.text(row, { x: 0, y: y + 2 }, { font, color: '#ffffff', align: 'center', sheet: { shadow: 0, edge: false } });
    });
    if (EP.subtitle) paper.text(EP.subtitle, { x: 0, y: rows.length * 66 + 22 }, { font: '700 36px Montserrat, sans-serif', color: '#ffffff', align: 'center', sheet: { shadow: 6 } });
    ctx.restore();
    // progress bar
    const u = Math.min(1, t / EP.duration);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, W, 14);
    ctx.fillStyle = '#ffd34a'; ctx.fillRect(0, 0, W * u, 14);
  }

  private drawCaptions(t: number): void {
    for (const l of EP.lines) this.caption(l.text, STRIP[l.who], l.at, l.at + l.dur + 0.15, t, l.mode === 'shout', l.who === 'narrador' ? undefined : NAMES[l.who]);
    this.caption(EP.outro.text, '#ffd34a', EP.outro.at, EP.duration, t, false, undefined, 66, undefined, false);
    if (EP.handle) this.caption(EP.handle, '#ffffff', EP.outro.at + 0.8, EP.duration, t, false, undefined, 40, 1660, false);
  }

  private caption(text: string, fill: string, from: number, to: number, t: number, hot: boolean, who?: string, sizeOver?: number, yOver?: number, karaoke = true): void {
    if (t < from || t > to + 0.25) return;
    const { ctx, paper } = this;
    const s = overshoot(Math.min(1, (t - from) / 0.25), 2) * (1 - smoothstep(to, to + 0.25, t));
    if (s <= 0.01) return;
    const size = sizeOver ?? (hot ? 70 : 56), font = `800 ${size}px Montserrat, sans-serif`, lh = size * 1.22;
    const lines = wrap(ctx, hot ? text.toUpperCase() : text, font, 900);
    const y0 = (yOver ?? 1420) - ((lines.length - 1) * lh) / 2;
    ctx.save();
    ctx.translate(W / 2 + (hot ? Math.sin(t * 60) * 4 * (1 - ramp(t, from, from + 1)) : 0), y0);
    ctx.scale(s, s);
    ctx.rotate(hot ? -0.03 : 0.01);
    if (who) paper.text(who, { x: -440 + 20, y: -size * 1.05 }, { font: '800 34px Montserrat, sans-serif', color: '#ffffff', align: 'left', sheet: { shadow: 5 } });
    // karaoke: words light up in time with the voice (timing spread by word length)
    const all = lines.flatMap(l => l.split(' '));
    const total = all.reduce((a, w) => a + w.length + 1, 0);
    const speak = Math.max(0.3, to - 0.15 - from);
    let acc = 0, wi = 0;
    lines.forEach((line, i) => {
      const w = textWidth(ctx, line, font) + size * 0.8, y = i * lh;
      paper.piece([{ x: -w / 2, y: y - size * 0.78 }, { x: w / 2, y: y - size * 0.82 }, { x: w / 2 + 4, y: y + size * 0.3 }, { x: -w / 2 - 3, y: y + size * 0.34 }], hot ? '#ffd34a' : fill, { seed: 700 + i * 13 + Math.round(from * 10), tear: 2.2, shadow: 9 });
      let x = -textWidth(ctx, line, font) / 2;
      for (const word of line.split(' ')) {
        const ws = from + (acc / total) * speak, we = from + ((acc + word.length + 1) / total) * speak;
        acc += word.length + 1; wi++;
        const on = karaoke && t >= ws && t < we, done = !karaoke || t >= ws;
        const ww = textWidth(ctx, word, font);
        paper.text(word, { x: x + ww / 2, y: y + size * 0.05 - (on ? 4 : 0) }, { font, color: on ? '#e0124f' : done ? '#2a1e2e' : 'rgba(42,30,46,0.45)', align: 'center', sheet: { shadow: 0, edge: false } });
        x += ww + textWidth(ctx, ' ', font);
      }
    });
    void wi;
    ctx.restore();
  }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, font: string, max: number): string[] {
  const words = text.split(/\s+/), out: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && textWidth(ctx, next, font) > max) { out.push(cur); cur = w; } else cur = next;
  }
  if (cur) out.push(cur);
  return out;
}

function blinkTimes(seed: number, dur: number): number[] {
  const out: number[] = [];
  for (let t = 0.8 + seed * 0.4; t < dur; t += 2.6 + hash(seed * 13 + t) * 2.4) out.push(t);
  return out;
}
