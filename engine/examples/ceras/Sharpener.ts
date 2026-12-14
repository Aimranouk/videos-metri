import { type Paper, type V, Spring, clamp, hatch, noise1 } from '../../src';

/**
 * Don Saca: a chunky teal sharpener on the desk. His mouth is the sharpening hole; his hat is the
 * steel blade with its screw; a big grey moustache sits between. Springs give him a bounce and a
 * squash when he talks.
 */
export class Sharpener {
  talk = 0;
  look: V = { x: 0, y: 0 };
  brow = 0;
  private readonly hop = new Spring({ x: 0, y: 0 }, 260, 13);
  private readonly sq = new Spring({ x: 1, y: 0 }, 300, 12);
  private readonly eye = new Spring({ x: 0, y: 0 }, 50, 11);
  private time = 0;

  constructor(readonly at: V) {}

  kick(a: number): void { this.sq.vel.x -= a; this.hop.vel.x += a * 120; }

  update(dt: number, t: number): void {
    this.time = t;
    const bob = this.talk * Math.max(0, Math.sin(t * 10)) * 10;
    this.hop.step({ x: bob, y: 0 }, dt);
    this.sq.step({ x: 1, y: 0 }, dt);
    this.eye.step(this.look, dt);
  }

  draw(paper: Paper): void {
    const g = paper.context, s = this.sq.pos.x, t = this.time;
    const w = 210, h = 165;
    g.save();
    g.translate(this.at.x, this.at.y - Math.max(0, this.hop.pos.x));
    g.scale(1 / Math.sqrt(s), s);
    paper.sheet({ shadow: 12, rim: { color: 'rgba(230, 255, 250, 0.55)', width: 5 }, shade: { color: 'rgba(5, 30, 40, 0.3)', width: 20 }, texture: 0.25, anchor: this.at }, () => {
      paper.blob([
        { x: -w / 2, y: -4 }, { x: -w / 2 - 4, y: -h * 0.55 }, { x: -w / 2 + 8, y: -h }, { x: 0, y: -h - 6 },
        { x: w / 2 - 8, y: -h }, { x: w / 2 + 4, y: -h * 0.55 }, { x: w / 2, y: -4 }, { x: 0, y: 2 },
      ], '#1fa39a', { seed: 501, tear: 1.4 });
      // the blade, worn like a hat
      paper.piece([{ x: -w / 2 + 6, y: -h + 2 }, { x: w / 2 - 6, y: -h + 2 }, { x: w / 2 - 14, y: -h - 30 }, { x: -w / 2 + 14, y: -h - 30 }], '#c9d2d8', { seed: 502, tear: 0.8 });
      paper.inside(() => { const g = paper.context;
        hatch(g, { x: -w / 2, y: -h - 10, w, h: h + 10 }, { seed: 503, angle: 0.9, spacing: 10, length: 22, width: 2.4, colors: ['#137a74', '#4fd1c3'], alpha: 0.35, density: 0.7 });
        g.fillStyle = '#e9f0f3'; g.fillRect(-w / 2, -h - 30, w, 8);
        g.fillStyle = '#7d8a92'; g.beginPath(); g.arc(0, -h - 15, 9, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#3b444a'; g.lineWidth = 3; g.beginPath(); g.moveTo(-6, -h - 15); g.lineTo(6, -h - 15); g.stroke();
        // eyes
        const lx = clamp(this.eye.pos.x, -1, 1) * 6, ly = clamp(this.eye.pos.y, -1, 1) * 5;
        for (const sx of [-1, 1]) {
          const ex = sx * 36, ey = -h + 48;
          g.fillStyle = '#fffdf6'; g.beginPath(); g.ellipse(ex, ey, 20, 19, 0, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#3a2a1a'; g.beginPath(); g.arc(ex + lx, ey + ly + 3, 10, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#fff'; g.beginPath(); g.arc(ex + lx - 3, ey + ly - 1, 3, 0, Math.PI * 2); g.fill();
          // heavy lids (he's old and sceptical)
          g.fillStyle = '#178c84'; g.beginPath(); g.ellipse(ex, ey - 9, 22, 13, 0, Math.PI, Math.PI * 2); g.fill();
          g.strokeStyle = '#0c4c47'; g.lineWidth = 3; g.beginPath(); g.moveTo(ex - 22, ey - 9); g.lineTo(ex + 22, ey - 9); g.stroke();
          // bushy grey brows
          g.strokeStyle = '#d9d4cc'; g.lineWidth = 9; g.lineCap = 'round';
          const inner = this.brow * 6;
          g.beginPath(); g.moveTo(ex - sx * 18, ey - 30 - inner); g.lineTo(ex + sx * 18, ey - 27 + inner * 0.3); g.stroke();
        }
        // mouth = the sharpening hole
        const talk = this.talk * (0.3 + 0.7 * Math.abs(noise1(t * 12, 7)));
        const mr = 26 + talk * 10, my = -h * 0.3;
        g.fillStyle = '#0d1a1c'; g.beginPath(); g.ellipse(0, my, mr, mr * (0.55 + talk * 0.45), 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#9fb3ba'; g.lineWidth = 5; g.beginPath(); g.ellipse(0, my, mr + 3, mr * (0.55 + talk * 0.45) + 3, 0, 0, Math.PI * 2); g.stroke();
        g.fillStyle = '#c8402a'; g.beginPath(); g.ellipse(0, my + mr * 0.25 * talk, mr * 0.5, mr * 0.22 * (0.3 + talk), 0, 0, Math.PI * 2); g.fill();
        // moustache
        g.fillStyle = '#e8e2d8';
        for (const sx of [-1, 1]) {
          g.beginPath();
          g.moveTo(0, my - 34);
          g.quadraticCurveTo(sx * 30, my - 52, sx * 62, my - 30);
          g.quadraticCurveTo(sx * 72, my - 18, sx * 58, my - 20);
          g.quadraticCurveTo(sx * 30, my - 22, 0, my - 22);
          g.fill();
        }
        g.strokeStyle = 'rgba(120,110,100,0.6)'; g.lineWidth = 2;
        for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(k * 12, my - 40); g.lineTo(k * 14, my - 26); g.stroke(); }
      });
    });
    g.restore();
  }
}
