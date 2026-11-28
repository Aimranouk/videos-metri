import { Stage, type Stereo, type V, circlePoly, envelope, fillGradient, grain, hash, overshoot, ramp, smoothstep, textWidth, vignette, wash } from '../../src';
import data from './episode.json';
import { palomasSoundtrack } from '../palomas/sound';
import type { Episode } from '../palomas/episode';

/** A gossip group chat on a paper phone. Every message pops in with its own voice. */
interface ChatLine { who: string; mode: 'normal' | 'whisper' | 'shout' | 'deleted'; text: string; at: number; dur: number; react?: string[] }
interface Member { name: string; color: string }
interface ChatEpisode { title: string; subtitle?: string; group: string; theme: string; handle?: string; members: Member[]; lines: ChatLine[]; outro: { text: string; at: number }; duration: number }

const EP = data as unknown as ChatEpisode;
const W = 1080, H = 1920;
const PHONE = { x: 100, y: 330, w: 880, h: 1480, r: 64 };
const AREA = { top: PHONE.y + 150, bottom: PHONE.y + PHONE.h - 120 };
const FONT = '600 40px Montserrat, sans-serif', NAME_FONT = '800 28px Montserrat, sans-serif', LH = 50, MAXW = 560;

interface Theme { bg: [number, string][]; header: string; wall: string; mine: string; bubble: string; ink: string; shapes: string[] }
const THEMES: Record<string, Theme> = {
  menta: { bg: [[0, '#0f3d3a'], [1, '#1f7a5c']], header: '#1f8f6a', wall: '#e9f3ea', mine: '#cdeec0', bubble: '#ffffff', ink: '#1c2421', shapes: ['#ffd34a', '#ff7aa8', '#ffffff'] },
  noche: { bg: [[0, '#0b0b1e'], [1, '#2a1f5a']], header: '#2b2550', wall: '#141428', mine: '#4b3fa8', bubble: '#26264a', ink: '#f2f0ff', shapes: ['#8f7aff', '#ff4f8b', '#4fd1ff'] },
  chicle: { bg: [[0, '#ff7aa8'], [1, '#ffb37a']], header: '#e0457a', wall: '#fff1f5', mine: '#ffd0e0', bubble: '#ffffff', ink: '#2a1420', shapes: ['#ffffff', '#ffd34a', '#7a4fff'] },
  cielo: { bg: [[0, '#3f7be0'], [1, '#8fd3ff']], header: '#2d5fb4', wall: '#eef5ff', mine: '#cfe3ff', bubble: '#ffffff', ink: '#14203a', shapes: ['#ffd34a', '#ffffff', '#ff5a6e'] },
};

interface Laid { line: ChatLine; idx: number; rows: string[]; h: number; y: number; side: number }

export class ChatScene extends Stage {
  private readonly th = THEMES[EP.theme] ?? THEMES.menta;
  private laid: Laid[] = [];
  private prev = -1;
  private scroll = 0;
  private scrollVel = 0;

  constructor(canvas: HTMLCanvasElement) {
    super(canvas, { duration: EP.duration, width: W, height: H, preroll: 0.3 });
  }

  private layout(): void {
    if (this.laid.length) return;
    let y = AREA.top + 30;
    EP.lines.forEach((line, idx) => {
      if (line.who === 'narrador') {
        const rows = wrap(this.ctx, line.text, '700 32px Montserrat, sans-serif', 640);
        this.laid.push({ line, idx, rows, h: rows.length * 42 + 36, y, side: 0 });
        y += rows.length * 42 + 36 + 26;
        return;
      }
      const rows = wrap(this.ctx, line.mode === 'shout' ? line.text.toUpperCase() : line.text, FONT, MAXW);
      const h = rows.length * LH + 76;
      this.laid.push({ line, idx, rows, h, y, side: this.memberIdx(line.who) % 2 === 0 ? -1 : 1 });
      y += h + 22 + (line.react?.length ? 34 : 0);
    });
  }

  private memberIdx(who: string): number { return Math.max(0, EP.members.findIndex(m => m.name.toLowerCase() === who.toLowerCase())); }
  private member(who: string): Member { return EP.members[this.memberIdx(who)] ?? { name: who, color: '#888' }; }
  private cross(at: number, t: number): boolean { return this.prev < at && t >= at; }

  protected update(t: number, dt: number): void {
    this.layout();
    // scroll so the newest visible message sits above the bottom of the screen
    const shown = this.laid.filter(l => t >= l.line.at - 0.05);
    const last = shown[shown.length - 1];
    const target = last ? Math.max(0, last.y + last.h - (AREA.bottom - 40)) : 0;
    const k = 60, c = 2 * Math.sqrt(k) * 0.9;
    this.scrollVel += (k * (target - this.scroll) - c * this.scrollVel) * dt;
    this.scroll += this.scrollVel * dt;
    if (!this.settling) {
      for (const l of this.laid) {
        if (l.line.who !== 'narrador' && this.cross(l.line.at - 0.55, t)) this.cue('typing', { gain: 0.35 });
        if (this.cross(l.line.at, t)) this.cue(l.line.who === 'narrador' ? 'pop' : 'ping', { gain: 0.55 });
        if (l.line.mode === 'shout' && this.cross(l.line.at + 0.05, t)) this.cue('shout', { gain: 0.8 });
        if (l.line.react?.length && this.cross(l.line.at + l.line.dur * 0.6, t)) this.cue('gasp', { gain: 0.5, data: { pitch: 1.2 } });
        if (l.line.mode === 'deleted' && this.cross(l.line.at + l.line.dur + 0.1, t)) this.cue('whoosh', { gain: 0.5 });
      }
      this.prev = t;
    }
  }

  soundtrack(sampleRate: number): Stereo | null {
    return palomasSoundtrack(this.sound.cues, this.videoLength, sampleRate, v => this.videoTime(v), EP as unknown as Episode);
  }

  protected draw(t: number, frame: number): void {
    const { ctx, paper } = this, th = this.th;
    fillGradient(ctx, th.bg);
    // drifting paper confetti
    for (let i = 0; i < 26; i++) {
      const x = (hash(i) * W + t * (12 + hash(i + 5) * 20)) % (W + 80) - 40, y = (hash(i + 30) * H + Math.sin(t * 0.6 + i) * 30);
      paper.piece(circlePoly({ x, y }, 10 + hash(i + 9) * 22, i % 3 ? 6 : 3, undefined), th.shapes[i % th.shapes.length], { seed: 50 + i, tear: 1, shadow: 6 });
    }
    // punch-in toward the newest message, shake on shouts
    const lastShown = [...this.laid].reverse().find(l => t >= l.line.at);
    const since = lastShown ? t - lastShown.line.at : 9;
    const zoom = 1 + 0.06 * Math.exp(-since * 5) + 0.04 * ramp(t, 0, EP.duration);
    const shout = this.laid.filter(l => l.line.mode === 'shout').reduce((a, l) => Math.max(a, envelope(t, l.line.at, l.line.at + 0.05, l.line.at + 0.4, l.line.at + 1.2)), 0);
    const fy = lastShown ? lastShown.y - this.scroll + lastShown.h / 2 : H / 2;
    ctx.save();
    ctx.translate(W / 2, fy); ctx.scale(zoom, zoom); ctx.translate(-W / 2, -fy);
    ctx.translate(Math.sin(t * 50) * 10 * shout, Math.cos(t * 43) * 8 * shout);
    ctx.rotate(Math.sin(t * 31) * 0.01 * shout);
    this.drawPhone(t);
    ctx.restore();
    vignette(ctx, [0, 0, 0], 0.3);
    this.drawTitle(t);
    this.drawOutro(t);
    grain(ctx, frame, 0.06);
    wash(ctx, '#ffffff', 0.3 * shout * Math.exp(-since * 8), 'screen');
    wash(ctx, '#000000', 1 - smoothstep(0, 0.35, t) + smoothstep(EP.duration - 0.6, EP.duration, t));
  }

  private drawPhone(t: number): void {
    const { ctx, paper } = this, th = this.th, P = PHONE;
    const body = roundRect(P.x, P.y, P.w, P.h, P.r);
    paper.sheet({ shadow: 26, rim: { color: '#ffffff', width: 4 }, shade: { color: 'rgba(0,0,0,0.35)', width: 14 } }, () => {
      paper.piece(body, '#1b1b22', { seed: 1, tear: 0.6 });
      paper.inside(() => {
        paper.piece(roundRect(P.x + 18, P.y + 18, P.w - 36, P.h - 36, P.r - 16), th.wall, { seed: 2, tear: 0.2, shadow: 0 });
        // wallpaper doodles
        for (let i = 0; i < 18; i++) paper.piece(circlePoly({ x: P.x + 60 + hash(i + 70) * (P.w - 120), y: P.y + 200 + hash(i + 90) * (P.h - 300) }, 8 + hash(i) * 10, 5), th.ink === '#f2f0ff' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)', { seed: 3 + i, tear: 0.5, shadow: 0, edge: false });
      });
    });
    // messages (clipped to the screen)
    ctx.save();
    ctx.beginPath(); ctx.rect(P.x + 18, AREA.top, P.w - 36, AREA.bottom - AREA.top); ctx.clip();
    for (const l of this.laid) this.drawMessage(l, t);
    // typing indicator
    const next = this.laid.find(l => l.line.who !== 'narrador' && t >= l.line.at - 0.55 && t < l.line.at);
    if (next) {
      const m = this.member(next.line.who), y = next.y - this.scroll, x = next.side < 0 ? P.x + 110 : P.x + P.w - 230;
      paper.piece(roundRect(x, y, 140, 64, 30), th.bubble, { seed: 400 + next.idx, tear: 0.6, shadow: 6 });
      for (let k = 0; k < 3; k++) paper.piece(circlePoly({ x: x + 40 + k * 30, y: y + 32 - Math.max(0, Math.sin(t * 12 - k)) * 8 }, 8, 10), m.color, { seed: 410 + k, tear: 0.2, shadow: 0 });
    }
    ctx.restore();
    // header on top
    paper.sheet({ shadow: 10, rim: { color: '#ffffff', width: 2 } }, () => {
      paper.piece(roundRectTop(P.x + 18, P.y + 18, P.w - 36, 130, P.r - 16), th.header, { seed: 20, tear: 0.4 });
      paper.inside(() => {
        paper.piece(circlePoly({ x: P.x + 90, y: P.y + 84 }, 36, 24), '#ffffff', { seed: 21, tear: 0.4, shadow: 3 });
        EP.members.slice(0, 3).forEach((m, i) => paper.piece(circlePoly({ x: P.x + 76 + i * 14, y: P.y + 76 + i * 8 }, 14, 14), m.color, { seed: 22 + i, tear: 0.3, shadow: 2 }));
        paper.text(EP.group, { x: P.x + 150, y: P.y + 80 }, { font: '800 40px Montserrat, sans-serif', color: '#ffffff', align: 'left', sheet: { shadow: 0, edge: false } });
        const typing = this.laid.find(l => l.line.who !== 'narrador' && t >= l.line.at - 0.55 && t < l.line.at);
        paper.text(typing ? `${this.member(typing.line.who).name} está escribiendo...` : EP.members.map(m => m.name).join(', '), { x: P.x + 150, y: P.y + 122 }, { font: '600 26px Montserrat, sans-serif', color: 'rgba(255,255,255,0.85)', align: 'left', sheet: { shadow: 0, edge: false } });
      });
    });
    // input bar
    paper.piece(roundRect(P.x + 40, P.y + P.h - 110, P.w - 180, 76, 38), th.bubble, { seed: 30, tear: 0.4, shadow: 6 });
    paper.text('Mensaje', { x: P.x + 80, y: P.y + P.h - 60 }, { font: '600 30px Montserrat, sans-serif', color: 'rgba(120,120,130,0.8)', align: 'left', sheet: { shadow: 0, edge: false } });
    paper.piece(circlePoly({ x: P.x + P.w - 90, y: P.y + P.h - 72 }, 40, 24), th.header, { seed: 31, tear: 0.4, shadow: 6 });
  }

  private drawMessage(l: Laid, t: number): void {
    const { paper } = this, th = this.th, P = PHONE, line = l.line;
    if (t < line.at) return;
    const s = overshoot(Math.min(1, (t - line.at) / 0.28), 2.2);
    const y = l.y - this.scroll;
    if (y > AREA.bottom + 40 || y + l.h < AREA.top - 40) return;
    if (line.who === 'narrador') {
      const w = Math.max(...l.rows.map(r => textWidth(this.ctx, r, '700 32px Montserrat, sans-serif'))) + 60, cx = W / 2;
      const S = (p: V): V => ({ x: cx + (p.x - cx) * s, y: y + l.h / 2 + (p.y - y - l.h / 2) * s });
      paper.piece(roundRect(cx - w / 2, y, w, l.h, 22).map(S), '#ffe9a8', { seed: 500 + l.idx, tear: 0.8, shadow: 5 });
      l.rows.forEach((r, i) => paper.text(r, S({ x: cx, y: y + 46 + i * 42 }), { font: '700 32px Montserrat, sans-serif', color: '#3a2a10', align: 'center', angle: 0, sheet: { shadow: 0, edge: false } }));
      return;
    }
    const m = this.member(line.who), shout = line.mode === 'shout';
    const deleted = line.mode === 'deleted' && t > line.at + line.dur + 0.1;
    const rows = deleted ? ['Este mensaje fue eliminado'] : l.rows;
    const font = deleted ? 'italic 600 36px Montserrat, sans-serif' : shout ? '800 42px Montserrat, sans-serif' : FONT;
    const w = Math.max(220, ...rows.map(r => textWidth(this.ctx, r, font))) + 60;
    const x = l.side < 0 ? P.x + 110 : P.x + P.w - 50 - w;
    const anchor = { x: l.side < 0 ? x : x + w, y: y + l.h };
    const S = (p: V): V => ({ x: anchor.x + (p.x - anchor.x) * s, y: anchor.y + (p.y - anchor.y) * s });
    if (l.side < 0) paper.piece(circlePoly(S({ x: P.x + 64, y: y + l.h - 30 }), 30 * s, 20), m.color, { seed: 600 + l.idx, tear: 0.4, shadow: 4 });
    if (l.side < 0) paper.text(m.name[0].toUpperCase(), S({ x: P.x + 64, y: y + l.h - 18 }), { font: '800 30px Montserrat, sans-serif', color: '#ffffff', align: 'center', sheet: { shadow: 0, edge: false } });
    const fill = shout ? '#ffd34a' : l.side > 0 ? th.mine : th.bubble;
    paper.piece(roundRect(x, y, w, l.h, 30).map(S), fill, { seed: 700 + l.idx, tear: 0.8, shadow: 8 });
    paper.text(m.name, S({ x: x + 30, y: y + 40 }), { font: NAME_FONT, color: m.color, align: 'left', sheet: { shadow: 0, edge: false } });
    rows.forEach((r, i) => paper.text(r, S({ x: x + 30, y: y + 90 + i * LH }), { font, color: deleted ? 'rgba(120,120,130,0.9)' : shout ? '#3a0a14' : th.ink, align: 'left', sheet: { shadow: 0, edge: false } }));
    if (line.react?.length && t > line.at + line.dur * 0.6) {
      const u = overshoot(Math.min(1, (t - line.at - line.dur * 0.6) / 0.25), 2.4);
      const rx = l.side < 0 ? x + w - 40 : x + 30, ry = y + l.h + 4;
      const txt = line.react.map(r => this.member(r).name[0]).join('') + ' ¡¿QUÉ?!';
      const rw = textWidth(this.ctx, txt, '800 24px Montserrat, sans-serif') + 30;
      const R = (p: V): V => ({ x: rx + (p.x - rx) * u, y: ry + (p.y - ry) * u });
      paper.piece(roundRect(rx - rw / 2, ry - 22, rw, 44, 22).map(R), '#ff3d6e', { seed: 800 + l.idx, tear: 0.4, shadow: 5 });
      paper.text(txt, R({ x: rx, y: ry + 9 }), { font: '800 24px Montserrat, sans-serif', color: '#ffffff', align: 'center', sheet: { shadow: 0, edge: false } });
    }
  }

  private drawTitle(t: number): void {
    const { ctx, paper } = this;
    const pop = overshoot(Math.min(1, t / 0.35), 2), font = '800 54px Montserrat, sans-serif';
    const rows = wrap(ctx, EP.title.toUpperCase(), font, 900);
    ctx.save(); ctx.translate(W / 2, 150); ctx.scale(pop, pop); ctx.rotate(0.012);
    rows.forEach((row, r) => {
      const w = textWidth(ctx, row, font) + 50, y = r * 66;
      paper.piece([{ x: -w / 2, y: y - 44 }, { x: w / 2, y: y - 48 }, { x: w / 2 + 4, y: y + 16 }, { x: -w / 2 - 3, y: y + 20 }], r === 0 ? '#ffd34a' : '#ffffff', { seed: 900 + r, tear: 2, shadow: 10 });
      paper.text(row, { x: 0, y: y + 2 }, { font, color: '#1d1530', align: 'center', sheet: { shadow: 0, edge: false } });
    });
    ctx.restore();
    const u = Math.min(1, t / EP.duration);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, W, 14);
    ctx.fillStyle = '#ff3d6e'; ctx.fillRect(0, 0, W * u, 14);
  }

  private drawOutro(t: number): void {
    if (t < EP.outro.at) return;
    const { ctx, paper } = this, s = overshoot(Math.min(1, (t - EP.outro.at) / 0.3), 2);
    ctx.fillStyle = `rgba(0,0,0,${0.55 * ramp(t, EP.outro.at, EP.outro.at + 0.3)})`; ctx.fillRect(0, 0, W, H);
    const font = '800 72px Montserrat, sans-serif', rows = wrap(ctx, EP.outro.text, font, 860);
    ctx.save(); ctx.translate(W / 2, H / 2 - (rows.length - 1) * 45); ctx.scale(s, s); ctx.rotate(-0.02);
    rows.forEach((r, i) => {
      const w = textWidth(ctx, r, font) + 60, y = i * 90;
      paper.piece([{ x: -w / 2, y: y - 60 }, { x: w / 2, y: y - 64 }, { x: w / 2 + 4, y: y + 22 }, { x: -w / 2 - 3, y: y + 26 }], '#ffd34a', { seed: 950 + i, tear: 2, shadow: 12 });
      paper.text(r, { x: 0, y: y + 4 }, { font, color: '#1d1530', align: 'center', sheet: { shadow: 0, edge: false } });
    });
    if (EP.handle) paper.text(EP.handle, { x: 0, y: rows.length * 90 + 40 }, { font: '700 40px Montserrat, sans-serif', color: '#ffffff', align: 'center', sheet: { shadow: 6 } });
    ctx.restore();
  }
}

function roundRect(x: number, y: number, w: number, h: number, r: number): V[] {
  const pts: V[] = [], seg = 6;
  const corner = (cx: number, cy: number, a0: number) => { for (let i = 0; i <= seg; i++) { const a = a0 + (i / seg) * Math.PI / 2; pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }); } };
  corner(x + w - r, y + r, -Math.PI / 2); corner(x + w - r, y + h - r, 0); corner(x + r, y + h - r, Math.PI / 2); corner(x + r, y + r, Math.PI);
  return pts;
}
function roundRectTop(x: number, y: number, w: number, h: number, r: number): V[] {
  const pts: V[] = [{ x, y: y + h }];
  for (let i = 0; i <= 6; i++) { const a = Math.PI + (i / 6) * Math.PI / 2; pts.push({ x: x + r + Math.cos(a) * r, y: y + r + Math.sin(a) * r }); }
  for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + (i / 6) * Math.PI / 2; pts.push({ x: x + w - r + Math.cos(a) * r, y: y + r + Math.sin(a) * r }); }
  pts.push({ x: x + w, y: y + h });
  return pts;
}
function wrap(ctx: CanvasRenderingContext2D, text: string, font: string, max: number): string[] {
  const words = text.split(/\s+/), out: string[] = [];
  let cur = '';
  for (const w of words) { const n = cur ? `${cur} ${w}` : w; if (cur && textWidth(ctx, n, font) > max) { out.push(cur); cur = w; } else cur = n; }
  if (cur) out.push(cur);
  return out;
}
