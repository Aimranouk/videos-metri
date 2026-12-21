import { Particles, Stage, type Stereo, clamp, easeInOut, grain, hash, lerp, noise1, overshoot, smoothstep, vignette, wash } from '../../src';
import env from './env.json';
import timings from './timings.json';
import { type Bola, type Gesto, NEUTRO, NOMBRE, bola } from './bolas';
import { H, W, ficha, fichas, interior, jaula, marco, pie, salon, teatro } from './escenario';
import { type Persona, manoGrande, persona } from './gente';
import { type C, CREMA, GRANA, ORO, TINTA, VERDE, corazon, decimo, letra, nube, rayos, roseta, sello } from './grabado';
import { banda } from './sonido';

interface Linea { who: string; text: string; at: number; dur: number; mode?: string }
const L = timings.lines as Linea[], T = L.map(l => l.at), FIN = timings.duration;
const fin = (i: number) => T[i] + L[i].dur;
const voz = (t: number) => { const f = t * 30, i = Math.floor(f), a = env[i] ?? 0, b = env[i + 1] ?? 0; return a + (b - a) * (f - i); };
/** Boca de `i` en la frase: abierta con la voz real. */
const habla = (t: number, ...i: number[]) => (i.some(k => t > T[k] && t < fin(k)) ? clamp(voz(t) * 0.95 + 0.06) : 0);
const pp = (t: number, a: number, d = 0.28) => clamp((t - a) / d);
const parp = (t: number, s: number) => { const p = 2.3 + hash(s) * 1.2, u = (t + hash(s * 3) * 2) % p; return u < 0.13 ? Math.sin((u / 0.13) * Math.PI) : 0; };

/** Cortes: a partir de cada segundo, un plano. */
const CORTES: [number, string][] = [
  [-9, 'grito'], [T[1] - 0.08, 'teatro'], [T[1] + 1.75, 'dentro'], [T[2] - 0.08, 'quince'], [T[2] + 1.15, 'baile'], [T[2] + 2.75, 'mensaje'],
  [T[3] - 0.06, 'cero'], [T[4] - 0.06, 'trio'], [T[5] - 0.5, 'conmigo'], [T[6] - 0.05, 'gafe'], [T[7] - 0.08, 'ronda'], [T[7] + 1.85, 'si'],
  [T[8] - 0.06, 'gira'], [T[9] - 0.42, 'copa'], [T[10] - 0.05, 'premio'], [T[11] - 0.1, 'salon'], [T[12] - 0.06, 'manolo'], [T[12] + 1.75, 'suerte'],
  [T[13] - 0.12, 'conchi'], [T[13] + 1.75, 'adios'], [T[14] - 0.12, 'final'],
];

interface P2 { x: number; y: number; vx: number; vy: number; a: number; w: number }
const RB = 340, rb = 41;

export class BomboScene extends Stage {
  private readonly f = fichas();
  private readonly noche = teatro(true);
  private readonly dia = teatro(false);
  private readonly sala = salon();
  private readonly dentro = interior(this.f, this.noche);
  private readonly borde = marco();
  private readonly bolas: P2[] = Array.from({ length: 38 }, (_, i) => ({ x: (hash(i) - 0.5) * 420, y: 40 + hash(i * 3) * 220, vx: 0, vy: 0, a: hash(i * 5) * 6, w: 0 }));
  private readonly conf = new Particles({ seed: 5, gravity: 520, drag: 1.1 });
  private fase = 0; private plano = 'grito'; private desde = 0; private hechos = new Set<string>(); private ultimoToc = -1;

  constructor(canvas: HTMLCanvasElement) { super(canvas, { duration: FIN, width: W, height: H, preroll: 1.2 }); this.paper.light = { x: 0.6, y: 0.8 }; }

  private una(k: string, t: number, en: number, f: () => void): void { if (t >= en && !this.hechos.has(k)) { this.hechos.add(k); f(); } }

  protected update(t: number, dt: number): void {
    const c = [...CORTES].reverse().find(k => t >= k[0])!;
    if (c[1] !== this.plano) { this.plano = c[1]; this.desde = c[0]; this.cue('corte'); }
    const gira = smoothstep(T[8] - 0.1, T[8] + 0.35, t) * (1 - smoothstep(T[9] - 0.5, T[9] - 0.2, t));
    this.fase += dt * (0.12 + gira * 7.5); this.level('giro', gira);
    this.fisica(dt, gira, t);
    if (this.settling) return;
    this.una('g0', t, 0.02, () => this.cue('golpe'));
    for (const [k, en] of [['s0', T[0] + 1.35], ['s1', T[2] + 2.95], ['s2', T[6] + 0.85], ['s3', T[10] + 0.75], ['s4', T[12] + 2.0], ['s5', T[14] + 0.35]] as const) this.una(k, t, en, () => this.cue('sello'));
    this.una('g6', t, T[6], () => { this.cue('golpe'); this.cue('trueno', { gain: 0.8 }); });
    this.una('rayo', t, T[5] + 0.05, () => this.cue('trueno', { gain: 0.35 }));
    this.una('cr1', t, T[9] - 0.22, () => this.cue('cristal', { pan: 0.3 })); this.una('cr2', t, T[9] - 0.02, () => this.cue('cristal', { pan: -0.3, pitch: 2 }));
    this.una('si', t, T[7] + 2.6, () => this.cue('ding')); this.una('conf', t, T[10] + 0.05, () => { this.conf.emit({ x: 540, y: 760 }, 170, { angle: -Math.PI / 2, spread: 3.1, speed: [500, 1700], life: [1.8, 3], size: [10, 20] }); });
    this.una('gaf', t, T[13] + 2.55, () => { this.cue('toc', { pitch: 2 }); this.cue('ding'); }); this.una('tr2', t, T[14] + 0.15, () => this.cue('trueno', { gain: 0.6 }));
    this.una('p1', t, T[5] - 0.2, () => this.cue('pop')); this.una('p2', t, T[13] + 0.75, () => this.cue('pop'));
    this.conf.update(dt);
  }

  /** Bolas de madera dando tumbos en la jaula que gira. */
  private fisica(dt: number, gira: number, t: number): void {
    const b = this.bolas;
    for (const p of b) { p.vy += 1900 * dt; p.vx *= 0.998; p.vy *= 0.998; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.w * dt; }
    for (let it = 0; it < 4; it++) {
      for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) {
        const dx = b[j].x - b[i].x, dy = b[j].y - b[i].y, d = Math.hypot(dx, dy) || 1; if (d >= rb * 2) continue;
        const nx = dx / d, ny = dy / d, k = (rb * 2 - d) / 2; b[i].x -= nx * k; b[i].y -= ny * k; b[j].x += nx * k; b[j].y += ny * k;
        const v = (b[j].vx - b[i].vx) * nx + (b[j].vy - b[i].vy) * ny; if (v < 0) { const m = -v * 0.7; b[i].vx -= nx * m; b[i].vy -= ny * m; b[j].vx += nx * m; b[j].vy += ny * m; this.toc(t, gira, -v, b[i].x); }
      }
      for (const p of b) {
        const d = Math.hypot(p.x, p.y); if (d < RB - rb) continue;
        const nx = p.x / d, ny = p.y / d, v = p.vx * nx + p.vy * ny; p.x = nx * (RB - rb); p.y = ny * (RB - rb); if (v > 0) { p.vx -= nx * v * 1.4; p.vy -= ny * v * 1.4; }
        const tx = -ny, ty = nx, vt = p.vx * tx + p.vy * ty, q = gira * 1500 - vt; if (gira > 0.02) { p.vx += tx * q * 0.035; p.vy += ty * q * 0.035; } else { p.vx -= tx * vt * 0.02; p.vy -= ty * vt * 0.02; } p.w = lerp(p.w, vt / rb, 0.2);
      }
    }
  }
  private toc(t: number, g: number, v: number, x: number): void { if (g < 0.2 || v < 240 || t - this.ultimoToc < 0.045) return; this.ultimoToc = t; this.cue('toc', { gain: clamp(v / 1400, 0.1, 0.6), pan: x / RB, pitch: hash(t * 91) * 1.5 }); }

  probe() { return { ...super.probe(), plano: this.plano }; }

  // ---------- cámara y planos ----------
  private cam(zoom: number, cx: number, cy: number, giro: number, fn: () => void): void {
    const c = this.ctx; c.save(); c.translate(540, 830); c.rotate(giro); c.scale(zoom, zoom); c.translate(-cx, -cy); fn(); c.restore();
  }
  private b(q: Bola, x: number, y: number, r: number, g: Partial<Gesto>, t: number, giro = 0, aplasta = 0): void {
    bola(this.paper, q, x, y, r, { ...NEUTRO, parpado: parp(t, q.length + r), ...g }, { giro, aplasta, t });
  }
  private quien(q: Persona, x: number, y: number, s: number, g: Partial<Gesto>, t: number, giro = 0, gafas = 0): void {
    persona(this.paper, q, x, y, s, { ...NEUTRO, parpado: parp(t, s * 7), ...g }, { giro, gafas, t });
  }

  protected draw(t: number, n: number): void {
    const c = this.ctx as C, s = t - this.desde, e = 1 - Math.pow(1 - clamp(s / 0.35), 3), bote = Math.sin(t * 7.2);
    const grita = L.some((l, i) => l.mode === 'shout' && t > l.at && t < fin(i)), sac = grita ? 7 * voz(t) : 0;
    c.save(); c.translate(noise1(t * 21, 3) * sac, noise1(t * 21, 8) * sac);
    const P = this.plano, zin = 1.16 - 0.16 * e + s * 0.018;
    if (P === 'grito') this.grito(c, t, s, bote);
    else if (P === 'teatro') this.teatroNoche(c, t, s);
    else if (P === 'baile') this.baile(c, t, s);
    else if (P === 'gira') this.gira(c, t, s);
    else if (P === 'copa') this.copa(c, t, s);
    else if (P === 'premio') this.premio(c, t, s);
    else if (['salon', 'manolo', 'suerte', 'conchi', 'adios', 'final'].includes(P)) this.casa(c, t, s, P);
    else if (P === 'ronda') this.ronda(c, t, s);
    else this.jaulaDentro(c, t, s, P, zin, bote);
    c.restore();
    vignette(c, [18, 10, 30], 0.32, 0.55);
    if (s < 0.1 && P !== 'grito') wash(c, '#fff6d8', 0.35 * (1 - s / 0.1));
    grain(c, n, 0.045);
    c.drawImage(this.borde, 0, 0);
    this.titulo(c, t); this.progreso(c, t); this.subtitulos(c, t);
  }

  private grito(c: C, t: number, s: number, bote: number): void {
    rayos(c, 540, 860, t * 0.35, ['#ffcf4a', '#ff7a4d'], 16);
    c.save(); c.globalAlpha = 0.5; roseta(c, 540, 860, 560, { color: GRANA, petalos: 18, capas: 7, fase: -t * 0.5, ancho: 4, dentro: 0.7 }); c.restore();
    const k = overshoot(clamp((s + 0.16) / 0.34)), z = 1 + s * 0.035;
    for (const [i, x, y, r] of [[3, 120, 1230, 120], [8, 960, 1250, 130], [5, 300, 1330, 120], [11, 770, 1340, 125]] as const) ficha(c, this.f, i, x, y + Math.sin(t * 9 + i) * 8, r, Math.sin(t * 6 + i) * 0.15);
    this.cam(z, 540, 830, 0, () => this.b('pili', 540, 850 + bote * 6, 330 * k, { boca: Math.max(habla(t, 0), t < 0.1 ? 0.8 : 0), ceja: 1, parpado: 0, ojos: 1.12, mira: { x: Math.sin(t * 2) * 0.3, y: 0.1 }, manos: [{ x: -112, y: 78 + bote * 5 }, { x: 112, y: 74 - bote * 5 }], rubor: 1 }, t, Math.sin(t * 8) * 0.035, voz(t) * -0.03));
    sello(c, '¡CADA AÑO,\nUNA NUEVA!', 720, 1170, 62, -0.1, pp(t, T[0] + 1.35, 0.16), GRANA, CREMA);
  }

  private teatroNoche(c: C, t: number, s: number): void {
    const u = easeInOut(clamp(s / 1.85)), z = lerp(1, 2.5, u * u);
    this.cam(z, lerp(540, 640, u), lerp(830, 900, u), 0, () => {
      c.drawImage(this.noche, 0, 0);
      // bombo pequeño con El Gordo
      jaula(c, 215, 1035, 130, -this.fase * 1.2, false, 0.8); this.b('gordo', 215, 1085, 62, { parpado: 0.1, mira: { x: 1, y: -0.3 }, sonrisa: 1, ceja: 1 }, t); jaula(c, 215, 1035, 130, -this.fase * 1.2, true, 0.8); pie(c, 215, 1035, 130, 0.5, 'PREMIO');
      c.save(); c.translate(690, 860); jaula(c, 0, 0, 340, this.fase, false); this.bolas.forEach((p, i) => ficha(c, this.f, i, p.x, p.y, rb, p.a)); c.restore();
      this.b('pili', 590, 960, 62, { boca: 0.4 + Math.sin(t * 13) * 0.3, mira: { x: 1, y: 0 }, ceja: 1 }, t, Math.sin(t * 5) * 0.1); this.b('quince', 730, 950, 62, { boca: 0.4 - Math.sin(t * 13) * 0.3, mira: { x: -1, y: 0 } }, t, -Math.sin(t * 5) * 0.1); this.b('cero', 845, 995, 50, { mira: { x: -1, y: 0 }, ceja: 1 }, t);
      jaula(c, 690, 860, 340, this.fase, true); pie(c, 690, 860, 340, 0.6, 'NÚMEROS');
    });
  }

  private jaulaDentro(c: C, t: number, s: number, P: string, zin: number, bote: number): void {
    const luz = (x: number, y: number, r: number, col: string) => { const g = c.createRadialGradient(x, y, 20, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.save(); c.globalCompositeOperation = 'screen'; c.fillStyle = g; c.fillRect(-200, -200, 1500, 2300); c.restore(); };
    const ojitos = () => { for (const [i, x, y] of [[1, 150, 1130], [2, 930, 1190], [3, 260, 1010], [4, 850, 1030]] as const) { const p = parp(t, i * 9); c.fillStyle = '#fff'; for (const d of [-17, 17]) { c.beginPath(); c.ellipse(x + d, y - 34, 13, 15 * (1 - p) + 1, 0, 0, 7); c.fill(); } c.fillStyle = TINTA; if (p < 0.5) for (const d of [-17, 17]) { c.beginPath(); c.arc(x + d + (x < 540 ? 5 : -5), y - 34, 7, 0, 7); c.fill(); } } };
    const F = (z: number, x: number, y: number, fn: () => void, g = 0) => this.cam(z, x, y, g, () => { c.drawImage(this.dentro, 0, 0); ojitos(); fn(); });
    const q = P === 'mensaje' || P === 'quince';
    if (P === 'dentro') F(zin * 1.14, 540, 830, () => {
      luz(540, 800, 700, 'rgba(120,150,255,.35)');
      this.b('cero', 540, 1090 + bote * 4, 120, { mira: { x: Math.sin(t * 5), y: -0.5 }, ceja: 1 }, t);
      this.b('pili', 300, 860 + bote * 8, 190, { boca: 0.35 + 0.3 * Math.sin(t * 14), mira: { x: 1, y: 0 }, ceja: 1, manos: [null, { x: 108, y: 20 }] }, t, 0.12);
      this.b('quince', 790, 860 - bote * 8, 190, { boca: 0.3 - 0.3 * Math.sin(t * 14), mira: { x: -1, y: 0 }, manos: [{ x: -106, y: 30 }, null] }, t, -0.12);
    });
    else if (q) F(zin * 1.03, 540, 830, () => {
      luz(300, 500, 700, 'rgba(200,150,255,.35)');
      this.b('pili', 940, 1090, 150, { mira: { x: -1, y: -0.4 }, ceja: 1, boca: P === 'mensaje' ? 0.5 : 0 }, t, -0.1);
      this.b('quince', 500, 830 + bote * 5, 310, { boca: habla(t, 2), mira: P === 'mensaje' ? { x: 0.3, y: 0.3 } : { x: 0.8, y: 0 }, ceja: P === 'mensaje' ? -1 : 0.6, parpado: 0.22, sonrisa: P === 'mensaje' ? -0.6 : 0.4, manos: P === 'mensaje' ? [{ x: -112, y: 96 }, { x: 88, y: 88 }] : [null, { x: 112, y: -20 + bote * 5 }] }, t, 0.04 * bote);
      if (P === 'mensaje') { c.save(); c.translate(790, 1090); c.rotate(0.13); c.fillStyle = TINTA; c.beginPath(); c.roundRect(-92, -165, 184, 330, 26); c.fill(); c.fillStyle = '#e9f6ee'; c.beginPath(); c.roundRect(-80, -140, 160, 280, 12); c.fill(); c.textAlign = 'right'; c.font = letra(25); c.fillStyle = '#b9ecc2'; for (const [y, w, tx] of [[-118, 96, '¿Hola?'], [-62, 122, '¿Gordo?'], [-6, 68, '…']] as const) { c.fillStyle = '#a9e3b4'; c.beginPath(); c.roundRect(72 - w, y, w, 44, 12); c.fill(); c.fillStyle = TINTA; c.fillText(tx, 62, y + 32); } c.restore(); sello(c, 'VISTO ✓✓', 690, 1210, 70, -0.12, pp(t, T[2] + 2.95, 0.16), GRANA, CREMA); }
    });
    else if (P === 'cero') F(zin * 1.05, 540, 830, () => {
      luz(540, 300, 760, 'rgba(120,210,255,.4)');
      this.b('cero', 560, 850 + bote * 3, 285, { boca: habla(t, 3) * 0.8, ceja: -0.0, sonrisa: -1, mira: { x: -0.7, y: 0.4 }, parpado: 0.25, manos: [{ x: -108, y: 92 }, { x: 108, y: 92 }] }, t, -0.09);
      c.save(); c.globalAlpha = 0.95; c.font = letra(210); c.textAlign = 'center'; const u = pp(t, T[3] + 0.9, 0.25); c.translate(190, 640); c.scale(overshoot(u) || 0.001, overshoot(u) || 0.001); c.lineWidth = 22; c.strokeStyle = TINTA; c.lineJoin = 'round'; c.strokeText('0', 0, 0); c.fillStyle = '#9fd6ee'; c.fillText('0', 0, 0); c.restore();
      c.fillStyle = '#8fdcff'; c.strokeStyle = TINTA; c.lineWidth = 5; const l = (s * 0.8) % 1; c.beginPath(); c.ellipse(415, 880 + l * 180, 13, 19, 0, 0, 7); c.globalAlpha = 1 - l; c.fill(); c.stroke(); c.globalAlpha = 1;
    });
    else if (P === 'trio') F(zin, 540, 830, () => {
      luz(540, 700, 800, 'rgba(150,170,255,.35)');
      this.b('cero', 550, 1120, 130, { mira: { x: -0.6, y: -0.8 }, ceja: 1, ojos: 1.1 }, t);
      this.b('quince', 810, 830 - bote * 5, 205, { mira: { x: -1, y: 0 }, ceja: 0.7 }, t, -0.1);
      this.b('pili', 310, 830 + bote * 8, 235, { boca: habla(t, 4), mira: { x: 0.9, y: 0 }, ceja: 1, manos: [{ x: -116, y: -20 }, { x: 118, y: -30 + bote * 6 }] }, t, 0.1);
    });
    else if (P === 'conmigo') { // las demás se apartan
      const u = easeInOut(clamp((t - T[5] + 0.45) / 0.4)), z = 1 + s * 0.09;
      F(z, 540, 830, () => {
        c.fillStyle = 'rgba(8,10,46,.5)'; c.fillRect(-200, -200, 1500, 2300); luz(540, 760, 560, 'rgba(255,240,190,.75)');
        const y = lerp(1500, 850, overshoot(u, 1.1));
        this.b('trece', 540, y, 270, { boca: habla(t, 5) * 0.55, mira: { x: 0, y: 0 }, parpado: 0.3, sonrisa: 0.8, rubor: 1, ceja: 0.6 }, t, Math.sin(t * 2) * 0.03);
        nube(c, 540, y - 430, 1.5, t, t > T[5] + 0.05 && t < T[5] + 0.22 ? 1 : 0);
        this.b('pili', lerp(330, 60, u), 1130, 165, { boca: 0.6, ojos: 1.15, ceja: 1, mira: { x: 1, y: -0.6 } }, t, -0.1 * u); this.b('quince', lerp(760, 1030, u), 1130, 165, { boca: 0.6, ojos: 1.1, ceja: 1, mira: { x: -1, y: -0.6 } }, t, 0.1 * u);
      });
    } else if (P === 'gafe') {
      const e2 = Math.floor(clamp(s / 0.9) * 3) * 0.13;
      this.cam(1.04 + e2, 540, 800, noise1(t * 9, 4) * 0.02, () => {
        rayos(c, 540, 830, -t * 0.4, ['#5a3f9e', '#7f5cc9'], 16);
        this.b('cero', 880, 1160, 130, { boca: 0.7, ojos: 1.15, ceja: 1, mira: { x: -0.6, y: -0.6 } }, t, 0.15); this.b('pili', 190, 1130, 150, { boca: 0.8, ojos: 1.15, ceja: 1, mira: { x: 0.8, y: -0.6 } }, t, -0.15);
        this.b('quince', 540, 820, 285, { boca: habla(t, 6), ojos: 1.12, ceja: 1, mira: { x: 0, y: 0.2 }, manos: [{ x: -128, y: -46 }, { x: 128, y: -46 }] }, t, Math.sin(t * 24) * 0.02);
      });
      sello(c, '¡GAFE!', 760, 540, 104, 0.12, pp(t, T[6] + 0.85, 0.16), GRANA, CREMA);
    } else F(zin * 1.02 + s * 0.05, 540, 830, () => { // 'si'
      const u = smoothstep(0.5, 0.95, s); luz(540, 650, 760, `rgba(255,170,200,${0.3 + u * 0.4})`);
      nube(c, 540, 400 - u * 150, 1.5, t, 0, 1 - u);
      if (u > 0) for (let i = 0; i < 9; i++) { const a = (s * 0.5 + i / 9) % 1; c.globalAlpha = u * (1 - a); corazon(c, 540 + Math.sin(i * 2.4 + t) * (230 + a * 180), 720 - a * 420, 34 + hash(i) * 34, Math.sin(t * 2 + i) * 0.3, i % 2 ? '#ff5d8f' : '#ffcf4a'); c.globalAlpha = 1; }
      this.b('trece', 540, 870 + bote * 6, 300, { boca: habla(t, 7) * 0.9, sonrisa: 1, rubor: 1, ceja: 1, mira: { x: -0.3, y: -0.3 }, parpado: u > 0.5 ? parp(t, 3) : 0.25, manos: [{ x: -84, y: 100 }, { x: 84, y: 100 }] }, t, bote * 0.05);
    });
  }

  /** Flashback en medallón: el Gordo bailando con la 40.000. */
  private baile(c: C, t: number, s: number): void {
    c.fillStyle = '#f3dfb4'; c.fillRect(-60, -60, W + 120, H + 120); c.save(); c.globalAlpha = 0.45; roseta(c, 540, 830, 760, { color: VERDE, petalos: 20, capas: 14, fase: t * 0.08, ancho: 3, dentro: 0.55 }); c.restore();
    this.cam(1.08 - 0.08 * clamp(s / 0.3) + s * 0.03, 540, 830, 0, () => {
      c.save(); c.beginPath(); c.ellipse(540, 830, 430, 480, 0, 0, 7); c.clip(); rayos(c, 540, 830, t * 0.25, ['#ff9db5', '#ffb8c6'], 14);
      for (let i = 0; i < 8; i++) { const a = (t * 0.45 + i / 8) % 1; c.globalAlpha = 1 - a; corazon(c, 180 + i * 105, 1200 - a * 750, 26 + hash(i) * 26, Math.sin(t + i), i % 2 ? '#e02060' : '#fff'); } c.globalAlpha = 1;
      const g = Math.sin(t * 5) * 0.16; this.b('gordo', 375, 850 + Math.abs(Math.sin(t * 5)) * -24, 185, { sonrisa: 1, ceja: 1, mira: { x: 1, y: 0 }, parpado: 0.3, manos: [null, { x: 104, y: 40 }] }, t, g); this.b('rubia', 730, 880 - Math.abs(Math.cos(t * 5)) * 24, 165, { sonrisa: 1, boca: 0.35, mira: { x: -1, y: -0.1 }, rubor: 1, manos: [{ x: -112, y: 30 }, null] }, t, g); c.restore();
      c.lineWidth = 34; c.strokeStyle = TINTA; c.beginPath(); c.ellipse(540, 830, 432, 482, 0, 0, 7); c.stroke(); c.lineWidth = 24; c.strokeStyle = ORO; c.stroke(); c.lineWidth = 4; c.strokeStyle = '#7a4a10'; c.setLineDash([10, 9]); c.stroke(); c.setLineDash([]);
    });
    sello(c, 'EL AÑO PASADO', 540, 1190, 54, -0.03, 1, VERDE, CREMA);
  }

  /** Veinte años de ronda, de bombo a bombo. */
  private ronda(c: C, t: number, s: number): void {
    const u = clamp(s / 1.9); this.cam(1.05 + u * 0.06, 540, 850, 0, () => {
      c.drawImage(this.noche, 0, 0);
      jaula(c, 285, 960, 205, -this.fase, false, 1); this.b('gordo', 290, 1010 + Math.sin(t * 6) * 6, 105, { boca: 0.25 + 0.3 * Math.abs(Math.sin(t * 8)), sonrisa: 1, ceja: 1, mira: { x: 1, y: -0.2 }, manos: [null, null] }, t, 0.1); jaula(c, 285, 960, 205, -this.fase, true, 1); pie(c, 285, 960, 205, 0.4, 'PREMIO');
      jaula(c, 790, 820, 235, this.fase, false, 1); this.b('trece', 790, 900, 112, { boca: habla(t, 7) * 0.9, sonrisa: 0.7, mira: { x: -1, y: 0.2 }, rubor: 1, parpado: 0.25 }, t, -0.08); nube(c, 790, 715, 0.72, t); jaula(c, 790, 820, 235, this.fase, true, 1); pie(c, 790, 820, 235, 0.4, 'NÚMEROS');
      for (let i = 0; i < 6; i++) { const a = (t * 0.7 + i / 6) % 1; c.globalAlpha = Math.sin(a * Math.PI); corazon(c, lerp(330, 720, a), 900 - Math.sin(a * Math.PI) * 330, 22 + i * 2, Math.sin(t * 3 + i) * 0.4, '#ff5d8f'); } c.globalAlpha = 1;
      const an = Math.max(1, Math.min(20, Math.ceil(u * 20))); c.save(); c.translate(285, 640); c.rotate(-0.05); c.fillStyle = TINTA; c.beginPath(); c.roundRect(-139, -79, 278, 128, 18); c.fill(); c.fillStyle = CREMA; c.beginPath(); c.roundRect(-132, -72, 264, 114, 14); c.fill(); c.font = letra(66); c.textAlign = 'center'; c.fillStyle = GRANA; c.fillText(`AÑO ${an}`, 0, 9); c.restore();
    });
  }

  private gira(c: C, t: number, s: number): void {
    this.cam(1.1 + s * 0.05, 540, 850, Math.sin(t * 17) * 0.004, () => {
      c.drawImage(this.dia, 0, 0); c.save(); c.translate(540 + noise1(t * 14, 1) * 5, 800 + noise1(t * 14, 2) * 5); c.scale(1.04, 1.04);
      jaula(c, 0, 0, RB, this.fase, false);
      this.bolas.forEach((p, i) => { if (i === 7) this.b('trece', p.x, p.y, rb * 1.5, { ojos: 1.2, boca: 0.8, ceja: 1 }, t, p.a); else if (i === 20) this.b('pili', p.x, p.y, rb * 1.4, { ojos: 1.2, boca: 0.9, ceja: 1 }, t, p.a); else if (i === 30) this.b('quince', p.x, p.y, rb * 1.4, { ojos: 1.1, boca: 0.7, ceja: 1 }, t, p.a); else ficha(c, this.f, i, p.x, p.y, rb, p.a); });
      jaula(c, 0, 0, RB, this.fase, true); pie(c, 0, 0, RB, this.fase, 'NÚMEROS'); c.restore();
    });
  }

  private copa(c: C, t: number, s: number): void {
    const cae = (en: number, x0: number, x1: number, y1: number) => { const u = clamp((t - en) / 0.26), b = t > en + 0.26 ? Math.exp(-(t - en - 0.26) * 6) * Math.abs(Math.sin((t - en - 0.26) * 13)) * 70 : 0; return { x: lerp(x0, x1, u), y: lerp(180, y1, u * u) - b, g: (1 - u) * 3 * Math.sign(x1 - x0) }; };
    this.cam(1.04 + s * 0.05, 540, 830, 0, () => {
      c.save(); c.filter = 'blur(5px)'; c.drawImage(this.dia, -100, -140, 1280, 2270); c.restore();
      const g = c.createRadialGradient(540, 760, 50, 540, 760, 700); g.addColorStop(0, 'rgba(255,238,180,.75)'); g.addColorStop(1, 'rgba(255,220,140,0)'); c.fillStyle = g; c.fillRect(-100, -100, 1300, 2100);
      const copa = () => { c.beginPath(); c.moveTo(80, 640); c.bezierCurveTo(90, 1020, 280, 1225, 540, 1225); c.bezierCurveTo(800, 1225, 990, 1020, 1000, 640); };
      c.fillStyle = 'rgba(190,232,240,.35)'; copa(); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(540, 640, 460, 62, 0, 0, 7); c.fill();
      const a = cae(T[9] - 0.48, 1000, 745, 890), b = cae(T[9] - 0.28, 60, 335, 875), junta = smoothstep(T[9] + 0.7, T[9] + 1.3, t) * 22;
      this.b('trece', a.x - junta, a.y, 180, { mira: { x: -1, y: -0.2 }, rubor: 1, sonrisa: 1, ceja: 1, parpado: 0.12, boca: t > T[9] + 1.2 ? 0.3 : 0 }, t, a.g - 0.05); this.b('gordo', b.x + junta, b.y, 205, { boca: habla(t, 9), mira: { x: 1, y: 0 }, sonrisa: 1, ceja: 1, rubor: 0.8, manos: t > T[9] ? [null, { x: 108, y: 60 + Math.sin(t * 6) * 5 }] : undefined }, t, b.g + 0.06);
      for (let i = 0; i < 5; i++) { const k = (s * 0.8 + i / 5) % 1; if (t < T[9] + 0.6) break; c.globalAlpha = 1 - k; corazon(c, 540 + Math.sin(i * 3 + t * 2) * 110, 700 - k * 260, 28 + i * 4, Math.sin(t * 3 + i) * 0.3, '#ff3f7a'); } c.globalAlpha = 1;
      copa(); c.lineWidth = 16; c.strokeStyle = TINTA; c.stroke(); c.lineWidth = 9; c.strokeStyle = '#eafcff'; c.stroke(); c.lineWidth = 7; c.strokeStyle = '#eafcff'; c.beginPath(); c.ellipse(540, 640, 460, 62, 0, 0, Math.PI); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 20; c.lineCap = 'round'; c.beginPath(); c.moveTo(150, 760); c.quadraticCurveTo(190, 960, 300, 1070); c.stroke();
      c.fillStyle = TINTA; c.fillRect(515, 1225, 50, 190); c.fillStyle = '#d9f4f7'; c.fillRect(522, 1225, 36, 190);
    });
  }

  private premio(c: C, t: number, s: number): void {
    rayos(c, 540, 700, t * 0.6, ['#ffd23f', '#ff9f2e'], 18); c.save(); c.globalAlpha = 0.45; roseta(c, 540, 700, 620, { color: GRANA, petalos: 24, capas: 8, fase: t * 0.5, ancho: 4, dentro: 0.7 }); c.restore();
    const z = 1.2 - 0.2 * clamp(s / 0.2);
    this.cam(z, 540, 830, 0, () => {
      const sal = Math.abs(Math.sin(t * 8)) * 34; this.b('gordo', 400, 845 - sal, 135, { boca: 0.7, sonrisa: 1, ceja: 1, mira: { x: 1, y: 0 }, manos: [{ x: -118, y: -60 }, { x: 98, y: 50 }] }, t, -0.08); this.b('trece', 680, 850 - sal * 0.8, 130, { boca: 0.7, sonrisa: 1, ceja: 1, rubor: 1, mira: { x: -1, y: 0 }, manos: [{ x: -102, y: 50 }, { x: 122, y: -60 }] }, t, 0.08);
      const g = { boca: Math.max(habla(t, 10), t > fin(10) - 0.05 ? 0.5 : 0), ceja: 1, sonrisa: 0.6, mira: { x: 0, y: -0.6 } }; this.quien('nina', 285, 1210, 1.2, g, t, Math.sin(t * 8) * 0.05); this.quien('nino', 795, 1210, 1.2, { ...g }, t, -Math.sin(t * 8) * 0.05);
    });
    this.conf.draw((p, u) => { c.save(); c.translate(p.x, p.y); c.rotate(u * 9 + p.size); c.scale(Math.cos(u * 24 + p.size * 3), 1); c.fillStyle = [GRANA, VERDE, '#fff', '#ff5d8f', ORO][Math.floor(p.size * 7) % 5]; c.fillRect(-p.size / 2, -p.size, p.size, p.size * 2); c.restore(); });
    const k = overshoot(clamp(s / 0.25)); c.save(); c.translate(540, 435); c.scale(k, k); c.textAlign = 'center'; c.lineJoin = 'round'; c.font = letra(205); c.lineWidth = 40; c.strokeStyle = TINTA; c.strokeText('13.013', 0, 50); c.lineWidth = 18; c.strokeStyle = '#fff'; c.strokeText('13.013', 0, 50); c.fillStyle = GRANA; c.fillText('13.013', 0, 50); c.restore();
    sello(c, '¡EL GORDO!', 540, 1035, 72, -0.05, pp(t, T[10] + 0.75, 0.16), GRANA, CREMA);
  }

  private casa(c: C, t: number, s: number, P: string): void {
    const e = 1 - Math.pow(1 - clamp(s / 0.3), 3), sala = () => { c.drawImage(this.sala, 0, 0); const g = c.createRadialGradient(540, 800, 100, 540, 800, 1000); g.addColorStop(0, 'rgba(255,230,170,.25)'); g.addColorStop(1, 'rgba(10,30,50,.45)'); c.fillStyle = g; c.fillRect(-200, -200, 1500, 2300); };
    const M = (x: number, y: number, k: number, g: Partial<Gesto>, giro = 0) => this.quien('manolo', x, y, k, g, t, giro);
    if (P === 'salon') this.cam(1.0 + s * 0.05, 540, lerp(780, 830, clamp(s / 2)), 0, () => { sala(); M(540, 1010, 1.5, { mira: { x: Math.sin(t * 1.6) * 0.8, y: -0.8 }, sonrisa: 0.8, ceja: 0.6 }, Math.sin(t * 2) * 0.03); });
    else if (P === 'manolo' || P === 'suerte') {
      const su = P === 'suerte', u = overshoot(clamp((t - T[12] - 0.35) / 0.3)), baj = t > fin(12) + 0.02;
      this.cam((su ? 1.24 : 1.03) + s * 0.04, su ? 575 : 540, su ? 800 : 830, su ? -0.03 : 0, () => {
        sala(); M(470, 860, 1.75, { boca: habla(t, 12), sonrisa: baj ? -1 : 0.9, ceja: baj ? 1 : su ? 0.8 : 0.4, mira: su ? (baj ? { x: 0, y: 0 } : { x: 0.8, y: 0.3 }) : { x: 0.6, y: 0.5 }, ojos: baj ? 1.15 : 1, parpado: baj ? 0 : 0.12 }, su ? 0.04 : -0.03);
        const y = lerp(1500, 1090, u); decimo(c, 775, y - 40, 380, 0.1, '40.000', { tinta: '#8a3b57' }); manoGrande(c, 750, y + 105, 1.35, 0.15, '#f0b48c', '#3f6f5b', { x: 690, y: y + 1000 });
      });
      if (su) sello(c, '«MALA SUERTE»', 540, 560, 74, -0.06, pp(t, T[12] + 2.0, 0.16), GRANA, CREMA);
    } else if (P === 'conchi' || P === 'adios') {
      const ad = P === 'adios', gaf = overshoot(clamp((t - T[13] - 2.4) / 0.25), 1.2), u = overshoot(clamp((t - T[13] - 0.7) / 0.3)), entra = overshoot(clamp(s / 0.3), 1);
      this.cam((ad ? 1.1 : 1.02) + s * 0.03, ad ? 580 : 540, 830, 0, () => {
        sala();
        M(ad ? 200 : 215, ad ? 900 : 800, 1.15, { boca: 0.75, ojos: 1.2, ceja: 1, parpado: 0, mira: { x: 1, y: -0.1 }, sonrisa: -0.5 }, -0.05);
        const x = ad ? 610 : lerp(1300, 690, entra);
        this.quien('conchi', x, 790, ad ? 1.62 : 1.72, { boca: habla(t, 13), sonrisa: 1, ceja: 0.8, mira: { x: ad ? 0 : -0.9, y: 0.1 }, parpado: 0.15 }, t, Math.sin(t * 4) * 0.03, ad ? 0.001 + gaf : 0.001);
        if (ad) { c.save(); c.translate(895, 1150); c.rotate(0.05); c.lineWidth = 16; c.strokeStyle = TINTA; c.beginPath(); c.roundRect(-45, -215, 90, 90, 18); c.stroke(); c.fillStyle = TINTA; c.beginPath(); c.roundRect(-136, -156, 272, 330, 30); c.fill(); c.fillStyle = '#e8447a'; c.beginPath(); c.roundRect(-128, -148, 256, 314, 24); c.fill(); c.strokeStyle = 'rgba(90,10,45,.45)'; c.lineWidth = 6; for (let i = -3; i < 4; i++) { c.beginPath(); c.moveTo(i * 34, -140); c.lineTo(i * 34, 160); c.stroke(); } c.restore(); }
        if (!ad) { const y = lerp(1600, 1080, u); decimo(c, 385, y + 20, 440, -0.09, '13.013'); manoGrande(c, 420, y + 170, 1.35, -0.1, '#f6c39f', '#d9963f', { x: 600, y: y + 1000 }, '#d41f3f'); const br = pp(t, T[13] + 0.95, 0.5); if (br > 0 && br < 1) { c.save(); c.translate(560, 1010); c.rotate(br * 2); c.fillStyle = '#fff'; const k = Math.sin(br * Math.PI) * 80; c.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? k * 0.18 : k; c.lineTo(Math.cos(i * 0.785) * r, Math.sin(i * 0.785) * r); } c.fill(); c.restore(); } }
      });
    } else this.cam(1.05 + s * 0.05 - 0.05 * e, 540, 830, 0, () => { // la nube cambia de dueño
      sala(); c.fillStyle = 'rgba(15,25,70,.45)'; c.fillRect(-200, -200, 1500, 2300);
      const ll = overshoot(clamp(s / 0.3)); M(540, 935, 1.6, { boca: 0.04, sonrisa: -1, ceja: 1, mira: { x: Math.sin(t * 1.5) * 0.3, y: -0.9 }, parpado: 0.1 }, Math.sin(t * 2) * 0.02);
      nube(c, 540, lerp(100, 545, ll), 2.1, t, (t > T[14] + 0.15 && t < T[14] + 0.3) || (t > T[14] + 0.4 && t < T[14] + 0.48) ? 1 : 0);
      decimo(c, 820, 1175, 330, 0.16, '40.000', { tinta: '#8a3b57' });
      sello(c, '¿SÍ O NO?', 335, 1195, 74, -0.09, pp(t, T[14] + 0.35, 0.16), GRANA, CREMA);
    });
  }

  // ---------- grafismo ----------
  private titulo(c: C, t: number): void {
    const k = t < 0.3 ? overshoot(clamp((t + 0.12) / 0.3)) : 1; c.save(); c.translate(540, 232); c.rotate(-0.012); c.scale(k, k);
    c.shadowColor = 'rgba(10,15,30,.5)'; c.shadowBlur = 18; c.shadowOffsetY = 8; c.fillStyle = TINTA; c.beginPath(); c.roundRect(-452, -86, 904, 172, 20); c.fill(); c.shadowColor = 'transparent';
    c.fillStyle = CREMA; c.beginPath(); c.roundRect(-444, -78, 888, 156, 14); c.fill(); c.save(); c.clip(); c.globalAlpha = 0.22; roseta(c, -400, 0, 150, { color: GRANA, petalos: 12, capas: 6, ancho: 2 }); roseta(c, 400, 0, 150, { color: VERDE, petalos: 12, capas: 6, ancho: 2 }); c.restore();
    c.textAlign = 'center'; c.fillStyle = GRANA; c.font = letra(63); c.fillText('EL GORDO TIENE NOVIA…', 0, -8, 850); c.fillStyle = TINTA; c.font = letra(45); c.fillText('¡y cada año es una distinta!', 0, 54);
    c.fillStyle = TINTA; for (const l of [-1, 1]) { c.beginPath(); c.arc(l * 448, 0, 20, 0, 7); c.fill(); } c.restore();
  }

  /** Progreso: bolas ensartadas en el alambre, como en las tablas del sorteo. */
  private progreso(c: C, t: number): void {
    const u = clamp(t / (FIN - 0.1)), N = 22, x0 = 84, x1 = 996, y = 92; c.lineCap = 'round'; for (const [w, k] of [[10, TINTA], [5, ORO]] as const) { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); }
    for (let i = 0; i <= N; i++) { const v = i / N; if (v > u) break; const x = lerp(x0, x1, v), k = Math.max(0, overshoot(clamp((u - v) * FIN / 0.25))); c.fillStyle = TINTA; c.beginPath(); c.arc(x, y, 17 * k, 0, 7); c.fill(); c.fillStyle = i % 5 === 0 ? ORO : '#f0c890'; c.beginPath(); c.arc(x, y, 13 * k, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(x - 4 * k, y - 5 * k, 3.5 * k, 0, 7); c.fill(); }
  }

  private subtitulos(c: C, t: number): void {
    let i = -1; for (let k = 0; k < L.length; k++) if (t >= L[k].at - 0.05) i = k; if (i < 0 || t > fin(i) + 0.32) return;
    const l = L[i], pal = l.text.split(' '), peso = pal.map(w => w.replace(/[¡!¿?«»,.…]/g, '').length + 1.6 + (/[,.:]$/.test(w) ? 2.5 : /…$/.test(w) ? 3.5 : 0)), tot = peso.reduce((a, b) => a + b, 0);
    let ac = 0; const ini = peso.map(p => { const v = l.at + (ac / tot) * l.dur; ac += p; return v; });
    // trozos de hasta 24 letras, cortando en pausas
    const tr: number[][] = [[]]; let n = 0; pal.forEach((w, k) => { if (n && n + w.length > 24) { tr.push([]); n = 0; } tr[tr.length - 1].push(k); n += w.length + 1; if (/[.!?…,]$/.test(w) && n > 11 && k < pal.length - 2) { tr.push([]); n = 0; } });
    let act = 0; ini.forEach((v, k) => { if (t >= v - 0.03) act = k; }); const q = tr.find(x => x.includes(act))!, g = l.mode === 'shout', px = g ? 98 : 88;
    c.font = letra(px); const esp = px * 0.27, filas: number[][] = [[]]; let w = 0; for (const k of q) { const a = c.measureText(pal[k]).width; if (w && w + a > 860) { filas.push([]); w = 0; } filas[filas.length - 1].push(k); w += a + esp; }
    const y0 = 1448 - (filas.length - 1) * px * 0.3, nac = clamp((t - ini[q[0]] + 0.03) / 0.12);
    c.save(); c.translate(540, y0); c.scale(0.9 + 0.1 * overshoot(nac), 0.9 + 0.1 * overshoot(nac)); c.textAlign = 'left'; c.lineJoin = 'round';
    filas.forEach((f, j) => { const an = f.map(k => c.measureText(pal[k]).width), total = an.reduce((a, b) => a + b, 0) + esp * (f.length - 1), esc = Math.min(1, 940 / total); c.save(); c.translate(0, j * px * 1.24); c.scale(esc, esc); let x = -total / 2;
      f.forEach((k, m) => { if (k === act) { c.fillStyle = TINTA; c.beginPath(); c.roundRect(x - 18, -px * 0.9, an[m] + 36, px * 1.2, 18); c.fill(); c.fillStyle = GRANA; c.beginPath(); c.roundRect(x - 12, -px * 0.9 + 6, an[m] + 24, px * 1.2 - 12, 13); c.fill(); c.fillStyle = '#ffe14d'; c.fillText(pal[k], x, 0); } x += an[m] + esp; });
      x = -total / 2; f.forEach((k, m) => { if (k !== act) { c.strokeStyle = TINTA; c.lineWidth = 20; c.strokeText(pal[k], x, 0); c.fillStyle = '#fffdf2'; c.fillText(pal[k], x, 0); } x += an[m] + esp; }); c.restore(); });
    const nom = NOMBRE[l.who]; if (nom) { c.font = letra(36); c.textAlign = 'center'; const a = c.measureText(nom).width + 52; c.translate(0, -px * 0.9 - 44); c.fillStyle = TINTA; c.beginPath(); c.roundRect(-a / 2 - 5, -39, a + 10, 58, 29); c.fill(); c.fillStyle = CREMA; c.beginPath(); c.roundRect(-a / 2, -34, a, 48, 24); c.fill(); c.fillStyle = GRANA; c.fillText(nom, 0, 3); }
    c.restore();
  }

  soundtrack(sr: number): Stereo { return banda(sr, this.videoLength, this.sound, T); }
}
