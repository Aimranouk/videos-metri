import { type Paper, type V, circlePoly, clamp, noise1 } from '../../src';

/** Shared look: Egyptian tomb palette. */
export const C = {
  lapis: '#1d3474', lapisDark: '#101d48', turq: '#2fb5a6', turqDark: '#1a7f76',
  gold: '#e7b43a', goldLight: '#ffd977', goldDark: '#a8761c',
  ochre: '#d9a25a', red: '#c4402f', redDark: '#8e2a20', lime: '#efe2c4', limeDark: '#cdb88f',
  ink: '#1a120c', kohl: '#120c08', linen: '#d8c194', linenDark: '#a88a5c', linenDeep: '#7b6140',
  skin: '#e9b679', skinDark: '#c48a4c', green: '#3f8f5a',
};

/** A face's acting parameters, all 0…1 unless noted. */
export interface Face { open: number; mouth: number; brow: number; look: V; asleep: number }

const ell = (c: V, rx: number, ry: number, n = 30) => circlePoly(c, ry, n, rx);
const mapPts = (pts: [number, number][]) => pts.map(([x, y]) => ({ x, y }));

function poly(g: CanvasRenderingContext2D, pts: V[], fill: string | CanvasGradient) {
  g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath();
  g.fillStyle = fill; g.fill();
}

/**
 * An Egyptian almond eye with a kohl wing: white, iris, catchlight, lid, long brow.
 * `side` −1 is the viewer's left eye. Drawn with raw ctx (call inside `paper.inside`).
 */
export function egyEye(g: CanvasRenderingContext2D, c: V, s: number, side: number, f: Face, iris = '#3a2414') {
  const w = 20 * s, h = 15 * s;
  const open = clamp(f.open * (1 - f.asleep));
  g.save();
  // brow: long tapered stroke, angled by `brow` (−1 angry … 1 raised)
  const bY = c.y - 31 * s - f.brow * 6 * s;
  const inner = { x: c.x - side * w * 0.9, y: bY + (f.brow < 0 ? -f.brow * 9 * s : 0) };
  const outer = { x: c.x + side * w * 1.35, y: bY + 2 * s - (f.brow > 0 ? f.brow * 2 * s : 0) };
  g.strokeStyle = C.kohl; g.lineCap = 'round'; g.lineWidth = 5 * s;
  g.beginPath(); g.moveTo(inner.x, inner.y); g.quadraticCurveTo(c.x, bY - 5 * s, outer.x, outer.y); g.stroke();
  // almond
  const top = h * (0.2 + open * 0.85);
  const shape = () => {
    g.beginPath();
    g.moveTo(c.x - w, c.y);
    g.quadraticCurveTo(c.x, c.y - top * 2, c.x + w, c.y);
    g.quadraticCurveTo(c.x, c.y + h * 1.1 * Math.max(0.25, open), c.x - w, c.y);
    g.closePath();
  };
  if (open > 0.06) {
    shape(); g.fillStyle = '#fbf6ea'; g.fill();
    g.save(); shape(); g.clip();
    const ix = c.x + f.look.x * w * 0.35, iy = c.y + f.look.y * h * 0.25 - 2 * s;
    g.fillStyle = iris; g.beginPath(); g.arc(ix, iy, h * 0.72, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#000'; g.beginPath(); g.arc(ix, iy, h * 0.36, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.arc(ix - h * 0.35, iy - h * 0.4, h * 0.28, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  // lid line and kohl wing toward the temple
  g.lineWidth = 3.6 * s; g.strokeStyle = C.kohl;
  g.beginPath(); g.moveTo(c.x - w * 1.05, c.y + 1 * s);
  g.quadraticCurveTo(c.x, c.y - top * 2 - 1 * s, c.x + w, c.y);
  g.lineTo(c.x + side * w * 0.0 + (side > 0 ? w * 1.9 : -w * 0.1), c.y + (side > 0 ? -2 * s : 0));
  g.stroke();
  if (side < 0) { g.beginPath(); g.moveTo(c.x - w, c.y); g.lineTo(c.x - w * 1.9, c.y - 2 * s); g.stroke(); }
  g.lineWidth = 2.6 * s;
  g.beginPath(); g.moveTo(c.x - w, c.y); g.quadraticCurveTo(c.x, c.y + h * 1.1 * Math.max(0.25, open), c.x + w, c.y); g.stroke();
  g.restore();
}

function mouthShape(g: CanvasRenderingContext2D, c: V, s: number, m: number, lip: string, angry = false) {
  const w = 17 * s, o = m * 15 * s;
  g.save();
  if (o > 1.5) {
    g.fillStyle = '#3b130d';
    g.beginPath(); g.moveTo(c.x - w, c.y);
    g.quadraticCurveTo(c.x, c.y - 5 * s - (angry ? 0 : 2 * s), c.x + w, c.y);
    g.quadraticCurveTo(c.x, c.y + o * 1.6, c.x - w, c.y); g.fill();
    g.fillStyle = '#c8564a'; g.beginPath(); g.ellipse(c.x, c.y + o * 0.9, w * 0.5, o * 0.35, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = lip; g.lineWidth = 4 * s; g.beginPath(); g.moveTo(c.x - w, c.y);
    g.quadraticCurveTo(c.x, c.y + o * 1.6, c.x + w, c.y); g.stroke();
  } else {
    g.strokeStyle = lip; g.lineWidth = 5 * s; g.lineCap = 'round';
    g.beginPath(); g.moveTo(c.x - w, c.y + (angry ? 2 : -1) * s); g.quadraticCurveTo(c.x, c.y + (angry ? -4 : 5) * s, c.x + w, c.y + (angry ? 2 : -1) * s); g.stroke();
  }
  g.restore();
}

/** Draw within a local frame: origin at `at`, rotated by `rot`, squashed by `sx`/`sy`. */
function local(g: CanvasRenderingContext2D, at: V, rot: number, sx: number, sy: number, draw: () => void) {
  g.save(); g.translate(at.x, at.y); g.rotate(rot); g.scale(sx, sy);
  try { draw(); } finally { g.restore(); }
}

export interface Pose { at: V; rot: number; sx: number; sy: number }

// ------------------------------------------------------------------ Tiyu: the queen's coffin

const TIYU = mapPts([[0, -640], [-70, -628], [-112, -585], [-128, -520], [-130, -462], [-118, -400], [-104, -260], [-92, -120], [-84, -40], [-88, 0],
  [88, 0], [84, -40], [92, -120], [104, -260], [118, -400], [130, -462], [128, -520], [112, -585], [70, -628]]);

export function drawTiyu(paper: Paper, p: Pose, f: Face, lens: number, t: number) {
  const g0 = paper.context;
  paper.sheet({ shadow: 14, rim: { color: 'rgba(255,224,150,0.9)', width: 4 * lens }, shade: { color: 'rgba(20,8,30,0.4)', width: 14 * lens }, anchor: p.at }, () => {
    const g = paper.context;
    local(g, p.at, p.rot, p.sx, p.sy, () => {
      const body = g.createLinearGradient(-120, 0, 120, 0);
      body.addColorStop(0, '#1f8d83'); body.addColorStop(0.5, C.turq); body.addColorStop(1, '#16716a');
      paper.blob(TIYU, body as unknown as string, { seed: 101, tear: 2 });
      paper.inside(() => {
        // rishi feathers: gold chevrons on the body
        for (let row = 0; row < 9; row++) {
          const y = -380 + row * 40;
          g.strokeStyle = row % 2 ? C.gold : C.goldLight; g.lineWidth = 9;
          g.beginPath(); g.moveTo(-120, y - 26); g.lineTo(0, y); g.lineTo(120, y - 26); g.stroke();
          g.strokeStyle = C.lapis; g.lineWidth = 3;
          g.beginPath(); g.moveTo(-120, y - 14); g.lineTo(0, y + 12); g.lineTo(120, y - 14); g.stroke();
        }
        // centre band with glyphs
        poly(g, mapPts([[-26, -350], [26, -350], [24, -10], [-24, -10]]), '#f2dfae');
        g.fillStyle = C.lapis;
        for (let k = 0; k < 6; k++) { const y = -320 + k * 52; g.fillRect(-12, y, 24, 7); g.beginPath(); g.arc(0, y + 24, 9, 0, Math.PI * 2); g.fill(); }
        // foot box
        poly(g, mapPts([[-90, -46], [90, -46], [90, 0], [-90, 0]]), C.gold);
        g.fillStyle = C.red; g.fillRect(-90, -30, 180, 8);
        // wig: lapis with gold stripes
        const wig = mapPts([[0, -640], [-70, -628], [-112, -585], [-128, -520], [-130, -462], [-100, -440], [-82, -500], [-60, -560], [0, -575], [60, -560], [82, -500], [100, -440], [130, -462], [128, -520], [112, -585], [70, -628]]);
        poly(g, wig, C.lapis);
        g.save(); g.beginPath(); wig.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y))); g.closePath(); g.clip();
        g.strokeStyle = C.gold; g.lineWidth = 5;
        for (let k = -8; k <= 8; k++) { g.beginPath(); g.moveTo(k * 16, -650); g.lineTo(k * 19, -430); g.stroke(); }
        g.restore();
        // collar (wesekh): bands
        const bands = [C.gold, C.red, C.turq, C.lapis, C.gold];
        bands.forEach((b, i) => {
          g.strokeStyle = b; g.lineWidth = 13;
          g.beginPath(); g.ellipse(0, -470, 112 - i * 2, 40 + i * 13, 0, 0.1, Math.PI - 0.1); g.stroke();
        });
        // face
        const fg = g.createRadialGradient(-12, -570, 10, 0, -550, 78);
        fg.addColorStop(0, '#f6cf92'); fg.addColorStop(1, C.skinDark);
        g.fillStyle = fg; g.beginPath(); g.ellipse(0, -548, 60, 76, 0, 0, Math.PI * 2); g.fill();
        // diadem + uraeus
        g.fillStyle = C.gold; g.fillRect(-64, -612, 128, 14);
        g.fillStyle = C.red; for (let k = -2; k <= 2; k++) { g.beginPath(); g.arc(k * 24, -605, 4, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = C.goldLight; g.beginPath(); g.moveTo(-8, -612); g.quadraticCurveTo(-14, -650, 2, -652); g.quadraticCurveTo(14, -640, 8, -612); g.fill();
        g.fillStyle = C.red; g.beginPath(); g.arc(1, -645, 4, 0, Math.PI * 2); g.fill();
        // cheeks
        g.fillStyle = 'rgba(214,80,70,0.28)';
        g.beginPath(); g.ellipse(-34, -520, 14, 9, 0, 0, Math.PI * 2); g.ellipse(34, -520, 14, 9, 0, 0, Math.PI * 2); g.fill();
        egyEye(g, { x: -26, y: -560 }, 1.05, -1, f);
        egyEye(g, { x: 26, y: -560 }, 1.05, 1, f);
        // nose
        g.strokeStyle = C.skinDark; g.lineWidth = 3; g.beginPath(); g.moveTo(-2, -548); g.quadraticCurveTo(-9, -530, 2, -527); g.stroke();
        mouthShape(g, { x: 0, y: -504 }, 1, f.mouth, '#b8322a', f.brow < -0.3);
      });
    });
  });
  if (f.asleep > 0.5) snore(g0, { x: p.at.x + 40, y: p.at.y - 560 }, t, f.asleep);
}

function snore(g: CanvasRenderingContext2D, at: V, t: number, a: number) {
  g.save(); g.font = '700 44px "TeX Gyre Adventor"'; g.fillStyle = C.goldLight; g.textAlign = 'center';
  for (let k = 0; k < 3; k++) {
    const u = (t * 0.55 + k / 3) % 1;
    g.globalAlpha = a * Math.sin(u * Math.PI);
    g.font = `700 ${28 + u * 30}px "TeX Gyre Adventor"`;
    g.fillText('Z', at.x + 30 + u * 70 + Math.sin(u * 6 + k) * 10, at.y - u * 150);
  }
  g.restore();
}

// ------------------------------------------------------------------ Totó: the pharaoh's coffin

const TOTO = mapPts([[0, -680], [-58, -670], [-92, -630], [-104, -575], [-150, -490], [-140, -455], [-118, -430], [-112, -260], [-98, -120], [-90, -40], [-94, 0],
  [94, 0], [90, -40], [98, -120], [112, -260], [118, -430], [140, -455], [150, -490], [104, -575], [92, -630], [58, -670]]);

export function drawToto(paper: Paper, p: Pose, f: Face, lens: number, t: number) {
  paper.sheet({ shadow: 14, rim: { color: 'rgba(255,236,170,0.95)', width: 4 * lens }, shade: { color: 'rgba(40,16,0,0.42)', width: 14 * lens }, anchor: p.at }, () => {
    const g = paper.context;
    local(g, p.at, p.rot, p.sx, p.sy, () => {
      const body = g.createLinearGradient(-140, 0, 140, 0);
      body.addColorStop(0, C.goldDark); body.addColorStop(0.45, C.gold); body.addColorStop(0.6, C.goldLight); body.addColorStop(1, C.goldDark);
      paper.blob(TOTO, body as unknown as string, { seed: 202, tear: 2 });
      paper.inside(() => {
        // nemes stripes on the headcloth flaps
        g.save();
        g.beginPath(); TOTO.slice(0, 7).concat(TOTO.slice(14)).forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y))); g.closePath();
        g.clip();
        g.strokeStyle = C.lapis; g.lineWidth = 9;
        for (let k = 0; k < 12; k++) { const y = -665 + k * 20; g.beginPath(); g.moveTo(-160, y); g.lineTo(160, y + 4); g.stroke(); }
        g.restore();
        // body: lapis feathers in rows
        for (let row = 0; row < 7; row++) {
          const y = -360 + row * 46;
          for (let k = -3; k <= 3; k++) {
            g.fillStyle = (row + k) % 2 ? C.lapis : C.turqDark;
            g.beginPath(); g.ellipse(k * 32, y, 14, 22, 0, 0, Math.PI); g.fill();
          }
        }
        // collar
        [C.lapis, C.turq, C.red, C.goldLight, C.lapis].forEach((b, i) => {
          g.strokeStyle = b; g.lineWidth = 12;
          g.beginPath(); g.ellipse(0, -470, 118, 34 + i * 12, 0, 0.12, Math.PI - 0.12); g.stroke();
        });
        // crossed arms with crook and flail
        g.strokeStyle = C.lapis; g.lineWidth = 15; g.lineCap = 'round';
        g.beginPath(); g.moveTo(-60, -290); g.lineTo(80, -385); g.stroke();
        g.strokeStyle = C.gold; g.lineWidth = 5; for (let k = 0; k < 7; k++) { const u = k / 6; g.beginPath(); g.arc(-60 + u * 140, -290 - u * 95, 3, 0, 7); g.stroke(); }
        g.strokeStyle = C.lapis; g.lineWidth = 13;
        g.beginPath(); g.moveTo(70, -290); g.lineTo(-70, -385); g.quadraticCurveTo(-96, -410, -76, -432); g.stroke();
        g.fillStyle = C.skin; g.beginPath(); g.ellipse(-30, -330, 26, 18, -0.6, 0, 7); g.ellipse(30, -330, 26, 18, 0.6, 0, 7); g.fill();
        // face
        const fg = g.createRadialGradient(-10, -590, 8, 0, -575, 70);
        fg.addColorStop(0, C.goldLight); fg.addColorStop(1, '#c98e22');
        g.fillStyle = fg; g.beginPath(); g.ellipse(0, -572, 56, 70, 0, 0, Math.PI * 2); g.fill();
        // headband + uraeus
        g.fillStyle = C.lapis; g.fillRect(-60, -632, 120, 12);
        g.fillStyle = C.goldLight; g.beginPath(); g.moveTo(-8, -632); g.quadraticCurveTo(-16, -672, 2, -674); g.quadraticCurveTo(15, -660, 8, -632); g.fill();
        // false beard
        poly(g, mapPts([[-14, -508], [14, -508], [12, -440], [-12, -440]]), C.lapis);
        g.strokeStyle = C.gold; g.lineWidth = 3; for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(-13, -498 + k * 13); g.lineTo(13, -498 + k * 13); g.stroke(); }
        egyEye(g, { x: -24, y: -584 }, 1, -1, f);
        egyEye(g, { x: 24, y: -584 }, 1, 1, f);
        g.strokeStyle = '#9d6a12'; g.lineWidth = 3; g.beginPath(); g.moveTo(-2, -572); g.quadraticCurveTo(-10, -550, 3, -548); g.stroke();
        mouthShape(g, { x: 0, y: -528 }, 0.95, f.mouth, '#8c4a10');
      });
    });
  });
  void t;
}

// ------------------------------------------------------------------ Doña Jarra: canopic jar, baboon lid

const JAR = mapPts([[-58, 0], [-70, -30], [-96, -120], [-102, -190], [-90, -240], [-70, -258], [70, -258], [90, -240], [102, -190], [96, -120], [70, -30], [58, 0]]);

export function drawJarra(paper: Paper, p: Pose, lid: number, f: Face, lens: number) {
  paper.sheet({ shadow: 12, rim: { color: 'rgba(255,240,205,0.95)', width: 4 * lens }, shade: { color: 'rgba(60,30,10,0.35)', width: 12 * lens }, anchor: p.at }, () => {
    const g = paper.context;
    local(g, p.at, p.rot, p.sx, p.sy, () => {
      const body = g.createLinearGradient(-100, 0, 100, 0);
      body.addColorStop(0, '#cdbb98'); body.addColorStop(0.4, '#f4ead3'); body.addColorStop(1, '#bfa983');
      paper.blob(JAR, body as unknown as string, { seed: 303, tear: 1.6 });
      paper.inside(() => {
        // alabaster veins
        g.strokeStyle = 'rgba(170,140,100,0.35)'; g.lineWidth = 3;
        for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(-100, -40 - k * 36); g.bezierCurveTo(-40, -60 - k * 30, 30, -20 - k * 38, 100, -50 - k * 33); g.stroke(); }
        // bead collar
        [C.turq, C.lapis, C.red].forEach((b, i) => { g.strokeStyle = b; g.lineWidth = 10; g.beginPath(); g.ellipse(0, -258, 86 - i * 4, 30 + i * 12, 0, 0.15, Math.PI - 0.15); g.stroke(); });
        // inscription column
        g.fillStyle = 'rgba(240,226,190,0.9)'; g.fillRect(-24, -190, 48, 160);
        g.strokeStyle = C.lapis; g.lineWidth = 3; g.strokeRect(-24, -190, 48, 160);
        g.fillStyle = C.lapis;
        g.beginPath(); g.ellipse(0, -165, 12, 8, 0, 0, 7); g.fill();
        g.fillRect(-14, -140, 28, 6);
        g.beginPath(); g.moveTo(-14, -112); for (let k = 0; k < 5; k++) g.lineTo(-14 + k * 7, -112 + (k % 2 ? -6 : 0)); g.lineTo(14, -112); g.stroke();
        g.beginPath(); g.arc(0, -75, 10, 0, 7); g.stroke(); g.fillRect(-12, -50, 24, 8);
      });
    });
  });
  // lid: a baboon head, its own sheet, tilted by `lid` (radians) around its rim
  const rimPt = { x: p.at.x + Math.sin(p.rot) * 258 * p.sy, y: p.at.y - Math.cos(p.rot) * 258 * p.sy };
  paper.sheet({ shadow: 10, rim: { color: 'rgba(255,240,205,0.95)', width: 4 * lens }, shade: { color: 'rgba(40,20,10,0.4)', width: 12 * lens }, anchor: rimPt }, () => {
    const g = paper.context;
    local(g, rimPt, p.rot + lid, p.sx, p.sy, () => {
      // mane
      const mane = g.createRadialGradient(-10, -110, 10, 0, -90, 120);
      mane.addColorStop(0, '#a59a86'); mane.addColorStop(1, '#6d6455');
      paper.blob(mapPts([[-74, 0], [-104, -40], [-112, -96], [-92, -150], [-50, -182], [0, -190], [50, -182], [92, -150], [112, -96], [104, -40], [74, 0]]), mane as unknown as string, { seed: 404, tear: 4 });
      paper.inside(() => {
        g.strokeStyle = 'rgba(60,52,40,0.5)'; g.lineWidth = 3;
        for (let k = 0; k < 18; k++) { const a = -Math.PI + (k / 17) * Math.PI; g.beginPath(); g.moveTo(Math.cos(a) * 70, -90 + Math.sin(a) * 70); g.lineTo(Math.cos(a) * 112, -90 + Math.sin(a) * 104); g.stroke(); }
        // lid rim band
        g.fillStyle = C.lapis; g.fillRect(-76, -14, 152, 14); g.fillStyle = C.gold; g.fillRect(-76, -10, 152, 4);
        // face plate (pink-tan) and long muzzle
        const face = g.createRadialGradient(-8, -110, 6, 0, -92, 64);
        face.addColorStop(0, '#e7b9a2'); face.addColorStop(1, '#b77e6b');
        g.fillStyle = face; g.beginPath(); g.ellipse(0, -104, 54, 58, 0, 0, 7); g.fill();
        g.fillStyle = '#d49b86'; g.beginPath(); g.ellipse(0, -56, 36, 30, 0, 0, 7); g.fill();
        g.fillStyle = '#3b2018'; g.beginPath(); g.ellipse(-10, -66, 6, 4, 0.3, 0, 7); g.ellipse(10, -66, 6, 4, -0.3, 0, 7); g.fill();
        // brow ridge
        g.fillStyle = '#8e7462'; g.beginPath(); g.ellipse(0, -132, 50, 12, 0, 0, 7); g.fill();
        egyEye(g, { x: -20, y: -112 }, 0.72, -1, { ...f, brow: f.brow + 0.2 }, '#5a3a10');
        egyEye(g, { x: 20, y: -112 }, 0.72, 1, { ...f, brow: f.brow + 0.2 }, '#5a3a10');
        // eyeshadow
        g.fillStyle = 'rgba(47,181,166,0.45)'; g.beginPath(); g.ellipse(-20, -124, 16, 6, 0, 0, 7); g.ellipse(20, -124, 16, 6, 0, 0, 7); g.fill();
        mouthShape(g, { x: 0, y: -42 }, 0.8, f.mouth, '#7a3a2e');
      });
      // gold hoop earrings: part of the silhouette
      g.strokeStyle = C.gold; g.lineWidth = 6;
      g.beginPath(); g.arc(-98, -70, 13, 0, 7); g.stroke(); g.beginPath(); g.arc(98, -70, 13, 0, 7); g.stroke();
      paper.piece(ell({ x: -98, y: -58 }, 3, 3, 6), C.gold, { seed: 1, tear: 0 });
      paper.piece(ell({ x: 98, y: -58 }, 3, 3, 6), C.gold, { seed: 2, tear: 0 });
    });
  });
}

// ------------------------------------------------------------------ Nefi: the cat mummy

const NEFI = mapPts([[-40, -232], [-50, -262], [-46, -300], [-28, -270], [0, -278], [28, -270], [46, -300], [50, -262], [40, -232], [48, -200], [34, -170], [46, -130], [60, -60], [58, 0],
  [-58, 0], [-60, -60], [-46, -130], [-34, -170], [-48, -200]]);

export function drawNefi(paper: Paper, p: Pose, f: Face, awake: number, lens: number, t: number) {
  paper.sheet({ shadow: 10, rim: { color: 'rgba(255,236,190,0.95)', width: 3.5 * lens }, shade: { color: 'rgba(50,30,10,0.4)', width: 10 * lens }, anchor: p.at }, () => {
    const g = paper.context;
    local(g, p.at, p.rot, p.sx, p.sy, () => {
      paper.blob(NEFI, C.linen, { seed: 505, tear: 2.2 });
      paper.inside(() => {
        // coffered bandages
        g.strokeStyle = C.linenDeep; g.lineWidth = 5;
        for (let k = -6; k <= 6; k++) { g.beginPath(); g.moveTo(-70 + k * 22, -180); g.lineTo(70 + k * 22, 0); g.stroke(); g.beginPath(); g.moveTo(70 - k * 22, -180); g.lineTo(-70 - k * 22, 0); g.stroke(); }
        g.fillStyle = C.linenDark; for (let k = 0; k < 6; k++) g.fillRect(-70, -170 + k * 30, 140, 4);
        // head: darker linen with painted face
        g.fillStyle = '#b89565'; g.beginPath(); g.ellipse(0, -236, 50, 44, 0, 0, 7); g.fill();
        g.fillStyle = '#6a4e2e'; poly(g, mapPts([[-44, -260], [-46, -298], [-26, -272]]), '#6a4e2e'); poly(g, mapPts([[44, -260], [46, -298], [26, -272]]), '#6a4e2e');
        g.fillStyle = '#e4b6a0'; poly(g, mapPts([[-40, -266], [-42, -288], [-30, -272]]), '#e4b6a0'); poly(g, mapPts([[40, -266], [42, -288], [30, -272]]), '#e4b6a0');
        // eyes: painted lines asleep, real green eyes awake
        for (const s of [-1, 1]) {
          const c = { x: s * 19, y: -242 };
          if (awake > 0.15) {
            g.fillStyle = '#f1e9c8'; g.beginPath(); g.ellipse(c.x, c.y, 13, 11 * awake, 0, 0, 7); g.fill();
            g.save(); g.beginPath(); g.ellipse(c.x, c.y, 13, 11 * awake, 0, 0, 7); g.clip();
            g.fillStyle = '#5fbf4a'; g.beginPath(); g.arc(c.x + f.look.x * 3, c.y, 9, 0, 7); g.fill();
            g.fillStyle = '#000'; g.beginPath(); g.ellipse(c.x + f.look.x * 3, c.y, 2.5 + (1 - f.open) * 3, 8, 0, 0, 7); g.fill();
            g.fillStyle = '#fff'; g.beginPath(); g.arc(c.x - 3, c.y - 4, 2.6, 0, 7); g.fill();
            g.restore();
          }
          g.strokeStyle = C.kohl; g.lineWidth = 3.5; g.lineCap = 'round';
          g.beginPath(); g.moveTo(c.x - 14, c.y + (awake > 0.15 ? -2 : 0)); g.quadraticCurveTo(c.x, c.y + (awake > 0.15 ? -14 * awake : 6), c.x + 14, c.y); g.lineTo(c.x + s * 20, c.y - 4); g.stroke();
        }
        // nose, whiskers, mouth
        g.fillStyle = '#c86a6a'; poly(g, mapPts([[-6, -224], [6, -224], [0, -216]]), '#c86a6a');
        g.strokeStyle = C.kohl; g.lineWidth = 2;
        for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(s * 12, -214 + k * 4); g.lineTo(s * 52, -222 + k * 8); g.stroke(); }
        const yawn = f.mouth;
        if (yawn > 0.1) {
          g.fillStyle = '#5a1e1e'; g.beginPath(); g.ellipse(0, -204 + yawn * 6, 10 + yawn * 6, 4 + yawn * 12, 0, 0, 7); g.fill();
          g.fillStyle = '#e98b95'; g.beginPath(); g.ellipse(0, -198 + yawn * 12, 7, 4 * yawn, 0, 0, 7); g.fill();
          g.fillStyle = '#fff'; poly(g, mapPts([[-9, -208], [-6, -199], [-3, -208]]), '#fff'); poly(g, mapPts([[9, -208], [6, -199], [3, -208]]), '#fff');
        } else {
          g.beginPath(); g.moveTo(0, -216); g.quadraticCurveTo(-6, -208, -11, -211); g.moveTo(0, -216); g.quadraticCurveTo(6, -208, 11, -211); g.stroke();
        }
        // collar with a little gold ankh: her name tag
        g.fillStyle = C.red; g.fillRect(-42, -192, 84, 10);
        g.strokeStyle = C.gold; g.lineWidth = 4; g.beginPath(); g.ellipse(0, -172, 5, 7, 0, 0, 7); g.moveTo(0, -165); g.lineTo(0, -150); g.moveTo(-7, -162); g.lineTo(7, -162); g.stroke();
      });
    });
  });
  void t;
}

// ------------------------------------------------------------------ Kefi: the scarab

export function drawKefi(paper: Paper, at: V, s: number, wing: number, flap: number, f: Face, point: V | null, lens: number, t: number) {
  const g0 = paper.context;
  // membrane wings: translucent, behind the shell
  if (wing > 0.05) {
    paper.layer(0.55 * wing, () => {
      const g = paper.context;
      for (const side of [-1, 1]) {
        g.save(); g.translate(at.x + side * 20 * s, at.y - 20 * s);
        g.rotate(side * (0.5 + 0.7 * wing + Math.sin(flap) * 0.45));
        g.fillStyle = 'rgba(220,235,255,0.9)'; g.strokeStyle = 'rgba(80,90,120,0.9)'; g.lineWidth = 2 * s;
        g.beginPath(); g.ellipse(side * 70 * s, -10 * s, 78 * s, 26 * s, side * -0.2, 0, 7); g.fill(); g.stroke();
        g.restore();
      }
    }, 'source-over');
  }
  paper.sheet({ shadow: 9, rim: { color: 'rgba(190,255,240,0.95)', width: 3 * lens }, shade: { color: 'rgba(5,10,40,0.45)', width: 9 * lens }, anchor: at }, () => {
    const g = paper.context;
    local(g, at, Math.sin(t * 2.2) * 0.04 * wing, s, s, () => {
      // legs
      for (const side of [-1, 1]) for (let k = 0; k < 3; k++) {
        const y0 = -10 + k * 26, kick = Math.sin(t * 9 + k * 2 + side) * 6 * wing;
        paper.tube([{ x: side * 40, y: y0 }, { x: side * (74 + k * 4), y: y0 + 6 + kick }, { x: side * (84 + k * 2), y: y0 + 34 + kick }], 8, 5, '#0f1d3d', { seed: 660 + k + side * 7, tear: 0.4 });
      }
      // pointing front leg
      if (point) {
        const d = Math.hypot(point.x, point.y) || 1, ux = point.x / d, uy = point.y / d;
        paper.tube([{ x: ux * 30, y: -30 }, { x: ux * 70, y: -40 + uy * 40 }, { x: ux * 112, y: -50 + uy * 76 }], 10, 6, '#0f1d3d', { seed: 670, tear: 0.4 });
      }
      // shell (elytra open a little in flight)
      const sh = g.createLinearGradient(-60, -60, 60, 70);
      sh.addColorStop(0, '#5fe0cf'); sh.addColorStop(0.45, C.turq); sh.addColorStop(1, '#155f6e');
      for (const side of [-1, 1]) {
        const open = wing * 0.32 * side;
        g.save(); g.translate(0, -36); g.rotate(open); g.translate(0, 36);
        paper.piece(mapPts([[0, -40], [side * 40, -44], [side * 62, -6], [side * 58, 44], [side * 30, 76], [0, 82]]), sh as unknown as string, { seed: 610 + side, tear: 1.4 });
        g.restore();
      }
      // thorax and head
      paper.piece(ell({ x: 0, y: -52 }, 52, 26), '#173a7a', { seed: 620, tear: 1.2 });
      paper.piece(ell({ x: 0, y: -92 }, 46, 36), '#1f4b96', { seed: 630, tear: 1.2 });
      // clypeus teeth (the scarab's crown)
      paper.piece(mapPts([[-44, -102], [-36, -134], [-24, -116], [-12, -140], [0, -120], [12, -140], [24, -116], [36, -134], [44, -102]]), C.gold, { seed: 640, tear: 0.8 });
      // antennae
      g.strokeStyle = '#0f1d3d'; g.lineWidth = 4;
      for (const side of [-1, 1]) { g.beginPath(); g.moveTo(side * 30, -100); g.quadraticCurveTo(side * 58, -128, side * 54, -150); g.stroke(); }
      paper.piece(ell({ x: -54, y: -152 }, 8, 10, 10), C.gold, { seed: 650, tear: 0.5 });
      paper.piece(ell({ x: 54, y: -152 }, 8, 10, 10), C.gold, { seed: 651, tear: 0.5 });
      paper.inside(() => {
        g.strokeStyle = 'rgba(8,30,50,0.7)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -38); g.lineTo(0, 80); g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(-28, -2, 9, 26, 0.3, 0, 7); g.fill();
        g.strokeStyle = C.goldLight; g.lineWidth = 3; g.beginPath(); g.arc(0, -52, 16, Math.PI, 0); g.stroke();
        // big cartoon eyes
        for (const side of [-1, 1]) {
          const c = { x: side * 19, y: -92 }, o = clamp(f.open * (1 - f.asleep));
          g.fillStyle = '#fff'; g.beginPath(); g.ellipse(c.x, c.y, 15, 17 * Math.max(0.12, o), 0, 0, 7); g.fill();
          if (o > 0.15) {
            g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(c.x + f.look.x * 5, c.y + f.look.y * 5, 8, 0, 7); g.fill();
            g.fillStyle = '#fff'; g.beginPath(); g.arc(c.x + f.look.x * 5 - 3, c.y + f.look.y * 5 - 3, 2.8, 0, 7); g.fill();
          }
          g.strokeStyle = '#08142e'; g.lineWidth = 4; g.beginPath();
          g.moveTo(c.x - 15, c.y - 18 - f.brow * 5 + (f.brow < 0 ? side * -5 : 0)); g.lineTo(c.x + 15, c.y - 18 - f.brow * 5 + (f.brow < 0 ? side * 5 : 0)); g.stroke();
        }
        const m = f.mouth * 13;
        g.fillStyle = '#3b0d0d';
        if (m > 1.5) { g.beginPath(); g.ellipse(0, -70, 11, m * 0.6 + 2, 0, 0, 7); g.fill(); }
        else { g.strokeStyle = '#08142e'; g.lineWidth = 3; g.beginPath(); g.arc(0, -76, 9, 0.3, Math.PI - 0.3); g.stroke(); }
      });
    });
  });
  void g0; void noise1;
}
