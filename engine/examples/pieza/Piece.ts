import { Paper, Spring, blink, type V } from '../../src';
import { cellCenter, localOutline } from './jigsaw';
import { drawPicture } from './picture';

export type Kind = 'celeste' | 'rulo' | 'esquina' | 'pieza';

/** Face accents per character. */
const LOOK: Record<Kind, { accent: string; lash: boolean; glasses: boolean; sweat: boolean; blinks: number[] }> = {
  celeste: { accent: '#42d6f5', lash: true, glasses: false, sweat: false, blinks: [1.9, 5.2, 9.8, 14.1, 17.3, 24.4, 29.1, 33.2] },
  rulo: { accent: '#ff9d3d', lash: false, glasses: false, sweat: true, blinks: [1.2, 4.4, 7.9, 12.1, 16.9, 22.2, 26.8, 31.5] },
  esquina: { accent: '#c58cff', lash: true, glasses: true, sweat: false, blinks: [3.1, 6.9, 11.2, 15.7, 20.1, 25.9, 30.4, 34.0] },
  pieza: { accent: '#ff5c8a', lash: true, glasses: false, sweat: false, blinks: [13.9, 15.6, 19.4, 22.9, 26.1, 28.9, 31.9, 34.5] },
};

/**
 * A puzzle piece that talks: the picture printed on its front, a face drawn over the picture, and a
 * body that lifts out of the board, tilts, hops and squashes on springs.
 */
export class Piece {
  readonly home: V;
  readonly shape: V[];
  /** Intents, set by the scene every step. */
  intent = { lift: 0, tilt: 0, talk: 0, shout: false, shock: 0, happy: 0, look: { x: 0, y: 0 } as V };
  /** Where the piece is drawn (defaults to its slot); `scale` and `turn` for flights. */
  at: V;
  scale = 1;
  turn = 0;
  /** 1 = printed front, −1 = cardboard back, fractions squash through edge-on (a paper turn). */
  face = 1;
  name = false;
  lit = 0;
  wave = 0;
  private readonly lift = new Spring({ x: 0, y: 0 }, 160, 14);
  private readonly tilt = new Spring({ x: 0, y: 0 }, 120, 9);
  private readonly squash = new Spring({ x: 0, y: 0 }, 260, 12);
  private readonly eye = new Spring({ x: 0, y: 0 }, 90, 14);
  private hop = 0;
  private hopV = 0;

  constructor(readonly kind: Kind, readonly cell: [number, number], private readonly seed: number) {
    this.home = cellCenter(cell[0], cell[1]);
    this.shape = localOutline(cell[0], cell[1]);
    this.at = { ...this.home };
  }

  kick(squash: number, hop = 0): void {
    this.squash.vel.x += squash;
    this.hopV += hop;
  }

  update(t: number, dt: number): void {
    const i = this.intent;
    const wobble = i.talk > 0 ? Math.sin(t * (i.shout ? 19 : 9)) * (i.shout ? 0.07 : 0.035) : 0;
    this.lift.step({ x: i.lift, y: 0 }, dt);
    this.tilt.step({ x: i.tilt + wobble, y: 0 }, dt);
    this.squash.step({ x: 0, y: 0 }, dt);
    this.eye.step(i.look, dt);
    if (this.hop > 0 || this.hopV > 0) {
      this.hopV -= 3200 * dt;
      this.hop += this.hopV * dt;
      if (this.hop <= 0) { this.hop = 0; this.hopV = 0; this.squash.vel.x += 5; }
    }
  }

  /** How high it floats above the board (0…1+), for shadows and scale. */
  get height(): number { return Math.max(0, this.lift.pos.x) + this.hop * 0.005; }

  draw(paper: Paper, t: number, lens = 1): void {
    const ctx = paper.context;
    const h = this.height, sq = this.squash.pos.x;
    const sc = this.scale * (1 + h * 0.075);
    const sx = Math.abs(this.face) < 1 ? Math.max(0.02, Math.abs(this.face)) : 1;
    ctx.save();
    ctx.translate(this.at.x, this.at.y);
    ctx.rotate(this.tilt.pos.x + this.turn);
    ctx.scale(sc * (1 + sq * 0.12) * sx, sc * (1 - sq * 0.12));
    const front = this.face > 0;
    paper.sheet({ shadow: 5 + h * 26, rim: { color: 'rgba(255,244,225,0.8)', width: 2.6 * lens }, shade: { color: 'rgba(25,10,35,0.3)', width: 8 * lens }, texture: 0.22, anchor: this.home }, () => {
      paper.piece(this.shape, front ? '#e0407a' : '#c9b99d', { seed: this.seed, tear: 0.35 });
      paper.inside(() => {
        const g = paper.context;
        g.save();
        if (front) {
          g.translate(-this.home.x, -this.home.y);
          drawPicture(g, t, { name: this.name, lit: this.lit, wave: this.wave });
        } else {
          this.drawBack(g);
        }
        g.restore();
      });
    });
    if (Math.abs(this.face) > 0.25) this.drawFace(paper.context, t, front);
    ctx.restore();
  }

  private drawBack(g: CanvasRenderingContext2D): void {
    g.fillStyle = '#c9b99d'; g.fillRect(-140, -140, 280, 280);
    g.strokeStyle = 'rgba(120,100,80,0.25)'; g.lineWidth = 2;
    for (let i = -140; i < 140; i += 9) { g.beginPath(); g.moveTo(-140, i + Math.sin(i) * 2); g.lineTo(140, i + 4); g.stroke(); }
    g.fillStyle = 'rgba(110,90,70,0.35)'; g.font = '900 22px "Archivo Black"'; g.textAlign = 'center';
    g.fillText('Nº 1000', 0, 62);
  }

  private drawFace(g: CanvasRenderingContext2D, t: number, front: boolean): void {
    const L = LOOK[this.kind], i = this.intent;
    const named = this.name && front, ey = named ? -34 : -20, gap = 36;
    const shock = i.shock, open = blink(t, L.blinks, 0.12);
    const lid = Math.max(1 - open, i.happy > 0.5 ? 1 : 0);
    const look = this.eye.pos;
    g.save();
    // cheeks
    g.fillStyle = 'rgba(255,120,150,0.45)';
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 54, named ? ey + 12 : ey + 34, 15, 9, 0, 0, Math.PI * 2); g.fill(); }
    for (const s of [-1, 1]) {
      const x = s * gap, ry = 25 * (1 + shock * 0.35), rx = 21 * (1 + shock * 0.2);
      g.save(); g.translate(x, ey);
      // eye white with dark rim
      g.beginPath(); g.ellipse(0, 0, rx + 4, ry * (1 - lid) + 4, 0, 0, Math.PI * 2); g.fillStyle = '#2a1630'; g.fill();
      if (lid < 0.92) {
        g.beginPath(); g.ellipse(0, 0, rx, ry * (1 - lid), 0, 0, Math.PI * 2); g.fillStyle = '#fffdf6'; g.fill();
        g.save(); g.clip();
        const px = look.x * 8, py = look.y * 8 + 3, pr = 12 * (1 - shock * 0.35);
        g.beginPath(); g.arc(px, py, pr + 3, 0, Math.PI * 2); g.fillStyle = L.accent; g.fill();
        g.beginPath(); g.arc(px, py + 2, pr + 3, 0, Math.PI); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fill();
        g.beginPath(); g.arc(px, py, pr - 2, 0, Math.PI * 2); g.fillStyle = '#1a0c22'; g.fill();
        g.beginPath(); g.arc(px + 4, py - 5, 4.2, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
        g.beginPath(); g.arc(px - 4, py + 4, 1.8, 0, Math.PI * 2); g.fill();
        g.restore();
      } else {
        g.beginPath(); g.moveTo(-rx, 0); g.quadraticCurveTo(0, i.happy > 0.5 ? -14 : 8, rx, 0);
        g.strokeStyle = '#2a1630'; g.lineWidth = 6; g.lineCap = 'round'; g.stroke();
      }
      // upper lid / lashes
      g.strokeStyle = '#2a1630'; g.lineCap = 'round'; g.lineWidth = 6;
      const top = -ry * (1 - lid) - 2;
      if (L.lash) for (let k = 0; k < 3; k++) {
        const a = -0.5 + k * 0.5;
        g.beginPath(); g.moveTo(s * (rx * 0.4 + k * 6), top + 2); g.lineTo(s * (rx * 0.4 + k * 9 + 6), top - 8 - Math.cos(a) * 2); g.stroke();
      }
      // brow
      const brow = this.kind === 'rulo' ? 0.35 : i.shout ? -0.25 : 0;
      g.lineWidth = 7;
      g.beginPath(); g.moveTo(-rx * 0.9, -ry - 14 - shock * 10 + s * brow * 10); g.lineTo(rx * 0.9, -ry - 14 - shock * 10 - s * brow * 10); g.stroke();
      if (L.glasses) {
        g.strokeStyle = '#f3e6ff'; g.lineWidth = 5;
        g.beginPath(); g.arc(0, 0, rx + 12, 0, Math.PI * 2); g.stroke();
        g.strokeStyle = '#2a1630'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, rx + 15, 0, Math.PI * 2); g.stroke();
      }
      g.restore();
    }
    if (L.glasses) { g.strokeStyle = '#f3e6ff'; g.lineWidth = 5; g.beginPath(); g.moveTo(-gap + 33, ey - 4); g.quadraticCurveTo(0, ey - 14, gap - 33, ey - 4); g.stroke(); }
    // mouth
    const my = named ? 66 : ey + 50, talk = i.talk * (0.55 + 0.45 * Math.abs(Math.sin(t * 17 + this.seed)));
    const mo = Math.max(talk * (i.shout ? 1.35 : 0.9), shock * 0.9);
    g.lineCap = 'round';
    if (mo > 0.08) {
      const w = 16 + mo * 12 + (i.shout ? 8 : 0), hh = 5 + mo * 20;
      g.beginPath(); g.ellipse(0, my, w + 3, hh + 3, 0, 0, Math.PI * 2); g.fillStyle = '#2a1630'; g.fill();
      g.beginPath(); g.ellipse(0, my, w, hh, 0, 0, Math.PI * 2); g.fillStyle = '#8c1c3c'; g.fill();
      g.save(); g.clip(); g.beginPath(); g.ellipse(0, my + hh * 0.8, w * 0.7, hh * 0.6, 0, 0, Math.PI * 2); g.fillStyle = '#ff7a95'; g.fill();
      g.fillStyle = '#fff'; g.fillRect(-w * 0.6, my - hh, w * 1.2, hh * 0.35); g.restore();
    } else {
      g.beginPath(); g.moveTo(-20, my - 2); g.quadraticCurveTo(0, my + 14 + i.happy * 8, 20, my - 2);
      g.strokeStyle = '#2a1630'; g.lineWidth = 7; g.stroke();
    }
    if (L.sweat && (i.talk > 0 || shock > 0.2)) {
      const d = (t * 1.3) % 1;
      g.fillStyle = '#bff3ff'; g.strokeStyle = '#2a1630'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(64, ey - 42 + d * 30); g.quadraticCurveTo(76, ey - 20 + d * 30, 64, ey - 14 + d * 30); g.quadraticCurveTo(52, ey - 20 + d * 30, 64, ey - 42 + d * 30); g.fill(); g.stroke();
    }
    if (this.kind === 'pieza') { g.fillStyle = '#2a1630'; g.beginPath(); g.arc(30, my + 4, 3.5, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }
}
