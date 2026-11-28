import { type Paper, type V, circlePoly, hash } from '../../src';

/** Where the birds stand. */
export type Perch = 'cable' | 'tejado' | 'balcon' | 'parque' | 'valla' | 'muelle' | 'toldo' | 'fuente';
/** What's behind them. */
export type Backdrop = 'ciudad' | 'mar' | 'pueblo' | 'casco' | 'adosados' | 'puerto';

export interface Barrio {
  name: string; perch: Perch; backdrop: Backdrop;
  /** Main colour of walls/houses in the backdrop, an accent (awnings, boats, flowers) and the ground. */
  wall: string; accent: string; ground: string;
  props?: ('faro' | 'guirnalda' | 'globos')[];
}

/** 24 barrios: each one a different place to perch, a different skyline and its own colours. */
export const BARRIOS: Record<string, Barrio> = {
  'calle-mayor': { name: 'La Calle Mayor', perch: 'cable', backdrop: 'ciudad', wall: '#c4644c', accent: '#4f8a6b', ground: '#5a4a5a' },
  'los-tejados': { name: 'Los Tejados', perch: 'tejado', backdrop: 'ciudad', wall: '#b5503a', accent: '#5b5f6e', ground: '#5a4a5a' },
  'el-cuarto': { name: 'El Balcón del 4º', perch: 'balcon', backdrop: 'ciudad', wall: '#d9805f', accent: '#ff6b8a', ground: '#5a4a5a' },
  'el-parque': { name: 'El Parque', perch: 'parque', backdrop: 'ciudad', wall: '#6fbf6a', accent: '#c27a46', ground: '#6fbf6a' },
  'paseo-maritimo': { name: 'El Paseo Marítimo', perch: 'muelle', backdrop: 'mar', wall: '#f4efe6', accent: '#2f8fd8', ground: '#e8d3a8' },
  'el-puerto': { name: 'El Puerto', perch: 'muelle', backdrop: 'puerto', wall: '#8a5a3a', accent: '#e8344f', ground: '#6a4a3a' },
  'el-mercado': { name: 'El Mercado', perch: 'toldo', backdrop: 'casco', wall: '#e0a95f', accent: '#e8344f', ground: '#b98a5a', props: ['guirnalda'] },
  'plaza-mayor': { name: 'La Plaza Mayor', perch: 'fuente', backdrop: 'casco', wall: '#d9a86a', accent: '#4fa8ff', ground: '#c9b08a' },
  'la-urba': { name: 'La Urbanización', perch: 'valla', backdrop: 'adosados', wall: '#f2d6c4', accent: '#ffffff', ground: '#7cc46a' },
  'pueblo-blanco': { name: 'El Pueblo Blanco', perch: 'valla', backdrop: 'pueblo', wall: '#ffffff', accent: '#3f7be0', ground: '#d9b27a' },
  'tejados-pueblo': { name: 'Los Tejados del Pueblo', perch: 'tejado', backdrop: 'pueblo', wall: '#c9683f', accent: '#ffffff', ground: '#d9b27a' },
  'la-cuesta': { name: 'La Cuesta', perch: 'cable', backdrop: 'pueblo', wall: '#f0e6d8', accent: '#3f7be0', ground: '#c9a070' },
  'parque-infantil': { name: 'El Parque Infantil', perch: 'parque', backdrop: 'adosados', wall: '#ffd0e0', accent: '#ff8a3d', ground: '#7fd06a', props: ['globos'] },
  'apartamentos-playa': { name: 'Apartamentos Playa', perch: 'balcon', backdrop: 'mar', wall: '#7fd3e0', accent: '#ffd34a', ground: '#e8d3a8' },
  'el-chiringuito': { name: 'El Chiringuito', perch: 'toldo', backdrop: 'mar', wall: '#f4efe6', accent: '#2f8fd8', ground: '#efd8a8', props: ['guirnalda'] },
  'la-rotonda': { name: 'La Rotonda', perch: 'fuente', backdrop: 'ciudad', wall: '#9aa8c4', accent: '#4fd1ff', ground: '#8a8a96' },
  'la-lonja': { name: 'La Lonja', perch: 'cable', backdrop: 'puerto', wall: '#a8c4d9', accent: '#ff8a3d', ground: '#5a6a7a' },
  'las-torres': { name: 'Las Torres', perch: 'tejado', backdrop: 'casco', wall: '#a9462f', accent: '#ffd34a', ground: '#8a5a3a' },
  'casco-antiguo': { name: 'El Casco Antiguo', perch: 'balcon', backdrop: 'casco', wall: '#e9c48a', accent: '#c4123e', ground: '#a07a50' },
  'el-descampado': { name: 'El Descampado', perch: 'valla', backdrop: 'ciudad', wall: '#a08a6a', accent: '#8a8a96', ground: '#b9a47a' },
  'la-alameda': { name: 'La Alameda', perch: 'parque', backdrop: 'pueblo', wall: '#5ab866', accent: '#c27a46', ground: '#8fcf6a' },
  'el-faro': { name: 'El Faro', perch: 'muelle', backdrop: 'mar', wall: '#e9e6f0', accent: '#e8304a', ground: '#7a6a5a', props: ['faro'] },
  'el-mercadillo': { name: 'El Mercadillo', perch: 'toldo', backdrop: 'ciudad', wall: '#c86fb0', accent: '#45d483', ground: '#6a5a6a', props: ['globos'] },
  'fuente-pueblo': { name: 'La Fuente del Pueblo', perch: 'fuente', backdrop: 'pueblo', wall: '#f0e6d8', accent: '#4fa8ff', ground: '#d9b27a', props: ['guirnalda'] },
};

/** Height of the perch line for the non-cable perches. */
export const PERCH_Y: Record<Perch, number> = { cable: 0, tejado: 1000, balcon: 1004, parque: 1010, valla: 1004, muelle: 1002, toldo: 998, fuente: 1012 };

const rect = (x0: number, y0: number, x1: number, y1: number): V[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];

/** Draws the skyline behind the perch, in layer coordinates (call inside a camera layer). */
export function drawBackdrop(paper: Paper, b: Barrio, night: boolean, depth: number, t: number): void {
  const dim = (c: string, k: number) => night ? shade(c, -0.55 * k) : shade(c, -0.12 * k);
  const far = depth < 0.4;
  const base = far ? 1010 : 1090;
  switch (b.backdrop) {
    case 'mar': {
      if (!far) return;
      paper.piece(rect(-900, base, 2200, 2600), night ? '#122a4a' : '#2f8fd8', { seed: 1000, tear: 0, shadow: 0, edge: false });
      for (let i = 0; i < 14; i++) paper.line([{ x: -600 + hash(i) * 2400, y: base + 30 + i * 40 }, { x: -480 + hash(i) * 2400, y: base + 30 + i * 40 }], night ? 'rgba(255,240,200,0.35)' : 'rgba(255,255,255,0.55)', 4);
      for (let i = 0; i < 3; i++) {
        const x = 200 + i * 380 + Math.sin(t * 0.3 + i) * 20, y = base - 4;
        paper.piece([{ x: x - 40, y }, { x: x + 40, y }, { x: x + 28, y: y + 18 }, { x: x - 28, y: y + 18 }], dim(b.accent, 1), { seed: 1010 + i, tear: 0.4, shadow: 3 });
        paper.piece([{ x, y: y - 70 }, { x, y: y - 2 }, { x: x + 44, y: y - 6 }], '#ffffff', { seed: 1020 + i, tear: 0.4, shadow: 3 });
      }
      if (b.props?.includes('faro')) {
        paper.piece([{ x: 960, y: base - 300 }, { x: 1010, y: base - 300 }, { x: 1030, y: base + 10 }, { x: 940, y: base + 10 }], '#f4f0ea', { seed: 1030, tear: 0.6, shadow: 6 });
        for (let k = 0; k < 3; k++) paper.piece(rect(946 + k * 3, base - 220 + k * 90, 1024 - k * 3, base - 190 + k * 90), b.accent, { seed: 1031 + k, tear: 0.3, shadow: 0 });
        paper.piece(circlePoly({ x: 985, y: base - 320 }, 26, 14), night ? '#ffe9a0' : '#fff6d0', { seed: 1035, tear: 0.3, shadow: 4 });
      }
      return;
    }
    case 'pueblo': {
      const hill: V[] = [{ x: -900, y: base + 200 }];
      for (let i = 0; i <= 20; i++) hill.push({ x: -900 + i * 160, y: base - (far ? 300 : 120) - Math.sin(i * 0.5) * 120 - hash(i + depth * 10) * 60 });
      hill.push({ x: 2300, y: base + 200 }, { x: 2300, y: 2700 }, { x: -900, y: 2700 });
      paper.piece(hill, dim(far ? '#c9a070' : b.ground, far ? 1.3 : 1), { seed: 1100 + depth * 10, tear: 3, shadow: 0, edge: false });
      for (let i = 0; i < 26; i++) {
        const x = -500 + i * 95 + hash(i + depth) * 40, y = base - (far ? 260 : 90) - Math.sin(((x + 900) / 160) * 0.5) * 120 + hash(i * 3) * 80;
        const w = far ? 50 : 80, h = far ? 40 : 64;
        paper.piece(rect(x, y - h, x + w, y), dim(b.wall, far ? 1.2 : 0.6), { seed: 1110 + i + depth * 100, tear: 0.6, shadow: 3 });
        paper.piece([{ x: x - 6, y: y - h }, { x: x + w / 2, y: y - h - 18 }, { x: x + w + 6, y: y - h }], dim('#c9683f', far ? 1.2 : 0.6), { seed: 1140 + i + depth * 100, tear: 0.4, shadow: 2 });
        if (!far && i % 3 === 0) paper.piece(rect(x + w * 0.35, y - h * 0.6, x + w * 0.65, y), dim(b.accent, 0.6), { seed: 1170 + i, tear: 0.2, shadow: 0 });
      }
      if (far) {
        paper.piece(rect(620, base - 560, 680, base - 300), dim('#f0e6d8', 1.1), { seed: 1190, tear: 0.6, shadow: 4 });
        paper.piece([{ x: 610, y: base - 560 }, { x: 650, y: base - 620 }, { x: 690, y: base - 560 }], dim('#c9683f', 1.1), { seed: 1191, tear: 0.3, shadow: 3 });
      }
      return;
    }
    case 'casco': {
      for (let i = 0; i < 22; i++) {
        const w = far ? 120 : 170, x = -700 + i * (w - 4), h = (far ? 260 : 330) + hash(i + depth * 7) * 160;
        paper.piece(rect(x, base - h, x + w, base + 600), dim(i % 2 ? b.wall : shade(b.wall, 0.12), far ? 1.2 : 0.7), { seed: 1200 + i + depth * 100, tear: 1, shadow: 4 });
        for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) {
          const wx = x + 24 + c * (w / 2), wy = base - h + 40 + r * 90;
          if (wy > base - 40) continue;
          paper.piece([{ x: wx, y: wy + 50 }, { x: wx, y: wy + 14 }, { x: wx + 18, y: wy }, { x: wx + 36, y: wy + 14 }, { x: wx + 36, y: wy + 50 }], night && hash(i * 5 + r + c) > 0.5 ? '#ffd38a' : dim('#7a5a48', 0.5), { seed: 1240 + i * 6 + r * 2 + c, tear: 0.3, shadow: 0 });
        }
      }
      if (far) {
        paper.piece(circlePoly({ x: 300, y: base - 470 }, 110, 30), dim('#c9a070', 1.2), { seed: 1290, tear: 1, shadow: 4 });
        paper.piece(rect(820, base - 720, 900, base - 250), dim(b.wall, 1.3), { seed: 1291, tear: 0.8, shadow: 4 });
        paper.piece([{ x: 810, y: base - 720 }, { x: 860, y: base - 800 }, { x: 910, y: base - 720 }], dim('#8a3626', 1.2), { seed: 1292, tear: 0.4, shadow: 3 });
      }
      return;
    }
    case 'adosados': {
      for (let i = 0; i < 18; i++) {
        const w = far ? 150 : 210, x = -700 + i * (w + 20), h = far ? 150 : 200, y = base - (far ? 40 : 0);
        const col = ['#ffd0c4', '#cfe3ff', '#fff1c2', '#d4f5c0', b.wall][i % 5];
        paper.piece(rect(x, y - h, x + w, y + 400), dim(col, far ? 1.1 : 0.6), { seed: 1300 + i + depth * 100, tear: 0.8, shadow: 4 });
        paper.piece([{ x: x - 14, y: y - h }, { x: x + w / 2, y: y - h - 80 }, { x: x + w + 14, y: y - h }], dim('#b5503a', far ? 1.1 : 0.6), { seed: 1330 + i + depth * 100, tear: 0.5, shadow: 3 });
        paper.piece(rect(x + 30, y - h + 50, x + 80, y - h + 100), night ? '#ffd38a' : dim('#8fc3e6', 0.6), { seed: 1360 + i, tear: 0.2, shadow: 0 });
        if (!far) paper.piece(circlePoly({ x: x + w + 10, y: y - 60 }, 60, 14), dim('#4fa85a', 0.8), { seed: 1380 + i, tear: 1.5, shadow: 4 });
      }
      return;
    }
    case 'puerto': {
      if (far) {
        paper.piece(rect(-900, base, 2200, 2600), night ? '#122a4a' : '#3a78a8', { seed: 1400, tear: 0, shadow: 0, edge: false });
        for (let i = 0; i < 3; i++) {
          const x = -100 + i * 520;
          paper.line([{ x, y: base }, { x, y: base - 420 }, { x: x + 260, y: base - 420 }], dim('#ffb13d', 1), 14);
          paper.line([{ x: x + 200, y: base - 420 }, { x: x + 200, y: base - 300 }], dim('#5b5f6e', 1), 3);
        }
        return;
      }
      for (let i = 0; i < 30; i++) {
        const x = -700 + (i % 10) * 150, row = Math.floor(i / 10), y = base - row * 60;
        paper.piece(rect(x, y - 60, x + 146, y), dim(['#e8344f', '#2f8fd8', '#ffb13d', '#45d483', b.accent][(i * 7) % 5], 0.7), { seed: 1410 + i, tear: 0.4, shadow: 3 });
      }
      return;
    }
    case 'ciudad':
      return; // the scene draws its own scattered skyline
  }
}

/** Draws the perch and the foreground around it, in world coordinates (inside the depth-1 layer). */
export function drawPerch(paper: Paper, b: Barrio, night: boolean, t: number): void {
  const dk = (c: string) => night ? shade(c, -0.35) : c;
  switch (b.perch) {
    case 'valla': {
      paper.piece(rect(-400, 1300, 1500, 2700), dk(b.ground), { seed: 1500, tear: 2, shadow: 8 });
      paper.sheet({ shadow: 12, rim: { color: '#fff2dc', width: 3 }, shade: { color: 'rgba(30,10,10,0.3)', width: 10 } }, () => {
        for (let x = 140; x < 1100; x += 64) paper.piece([{ x: x - 24, y: 1032 }, { x, y: 1010 }, { x: x + 24, y: 1032 }, { x: x + 22, y: 1420 }, { x: x - 22, y: 1420 }], dk(b.accent === '#ffffff' ? '#f4f0ea' : '#c9a070'), { seed: 1510 + x, tear: 0.6 });
        paper.piece(rect(100, 992, 1100, 1016), dk('#a07a50'), { seed: 1590, tear: 0.6 });
        paper.piece(rect(100, 1240, 1100, 1262), dk('#a07a50'), { seed: 1591, tear: 0.6 });
      });
      return;
    }
    case 'muelle': {
      paper.piece(rect(-400, 1180, 1500, 2700), night ? '#0f2240' : '#2b7cc0', { seed: 1600, tear: 1, shadow: 0 });
      for (let i = 0; i < 10; i++) paper.line([{ x: -300 + hash(i + 3) * 1500, y: 1220 + i * 60 }, { x: -200 + hash(i + 3) * 1500 + Math.sin(t + i) * 20, y: 1220 + i * 60 }], 'rgba(255,255,255,0.4)', 5);
      paper.sheet({ shadow: 14, rim: { color: '#fff2dc', width: 3 }, shade: { color: 'rgba(10,10,30,0.35)', width: 10 } }, () => {
        paper.piece(rect(60, 1130, 1140, 1190), dk('#8a5a3a'), { seed: 1610, tear: 0.8 });
        for (let x = 120; x < 1100; x += 180) paper.piece(rect(x - 14, 1000, x + 14, 1300), dk('#6a4428'), { seed: 1620 + x, tear: 0.5 });
        paper.piece(rect(60, 990, 1140, 1014), dk('#7a4e30'), { seed: 1690, tear: 0.6 });
        paper.line([{ x: 60, y: 1070 }, { x: 600, y: 1090 }, { x: 1140, y: 1070 }], '#e9d8b0', 5);
        paper.piece(circlePoly({ x: 980, y: 1120 }, 40, 18), dk(b.accent), { seed: 1695, tear: 0.4 });
        paper.piece(circlePoly({ x: 980, y: 1120 }, 24, 18), dk('#ffffff'), { seed: 1696, tear: 0.3 });
      });
      return;
    }
    case 'toldo': {
      paper.piece(rect(-400, 1360, 1500, 2700), dk(b.ground), { seed: 1700, tear: 2, shadow: 8 });
      paper.sheet({ shadow: 14, rim: { color: '#ffffff', width: 3 }, shade: { color: 'rgba(30,10,10,0.3)', width: 10 } }, () => {
        paper.piece(rect(140, 1180, 1040, 1380), dk('#9a6a4a'), { seed: 1710, tear: 0.8 });
        for (let i = 0; i < 18; i++) paper.piece(circlePoly({ x: 190 + i * 48, y: 1170 + (i % 2) * 6 }, 24, 14), dk(['#ff8a3d', '#e8344f', '#7fd06a', '#ffd34a'][i % 4]), { seed: 1720 + i, tear: 0.4, shadow: 3 });
        for (const x of [160, 1020]) paper.piece(rect(x - 10, 1000, x + 10, 1380), dk('#5b4036'), { seed: 1740 + x, tear: 0.3 });
        for (let i = 0; i < 10; i++) {
          const x0 = 110 + i * 96;
          paper.piece([{ x: x0, y: 820 }, { x: x0 + 96, y: 820 }, { x: x0 + 100, y: 1000 }, { x: x0 - 4, y: 1000 }], dk(i % 2 ? b.accent : '#ffffff'), { seed: 1750 + i, tear: 0.4, shadow: 0 });
          paper.piece([{ x: x0 - 4, y: 1000 }, { x: x0 + 100, y: 1000 }, { x: x0 + 48, y: 1034 }], dk(i % 2 ? b.accent : '#ffffff'), { seed: 1770 + i, tear: 0.3, shadow: 3 });
        }
        paper.piece(rect(100, 990, 1080, 1004), dk('#5b4036'), { seed: 1790, tear: 0.3 });
      });
      if (b.props?.includes('guirnalda')) for (let i = 0; i < 14; i++) {
        const x = 120 + i * 70, y = 760 + Math.sin(((x - 120) / 900) * Math.PI) * 40;
        paper.piece(circlePoly({ x, y }, 10, 10), night ? '#ffe9a0' : ['#ff5a6e', '#ffd34a', '#4fd1ff'][i % 3], { seed: 1800 + i, tear: 0.2, shadow: 3 });
      }
      return;
    }
    case 'fuente': {
      paper.piece(rect(-400, 1180, 1500, 2700), dk(b.ground), { seed: 1900, tear: 2, shadow: 6 });
      paper.sheet({ shadow: 14, rim: { color: '#ffffff', width: 3 }, shade: { color: 'rgba(30,10,30,0.3)', width: 10 } }, () => {
        paper.piece(rect(560, 700, 620, 1000), dk('#d9cbb0'), { seed: 1910, tear: 0.6 });
        paper.piece(circlePoly({ x: 590, y: 700 }, 50, 20, 18), dk('#d9cbb0'), { seed: 1911, tear: 0.6 });
        for (const s of [-1, 1]) paper.ribbon([{ x: 590, y: 690 }, { x: 590 + s * 90, y: 640 + Math.sin(t * 6) * 4 }, { x: 590 + s * 170, y: 760 }, { x: 590 + s * 200, y: 960 }], u => 10 - u * 4, night ? 'rgba(140,200,255,0.7)' : 'rgba(120,200,255,0.85)', { seed: 1915 + s, tear: 0.5 });
        paper.piece(rect(120, 1010, 1060, 1200), dk('#d9cbb0'), { seed: 1920, tear: 0.8 });
        paper.piece(rect(110, 996, 1070, 1020), dk('#c4b498'), { seed: 1921, tear: 0.6 });
        paper.inside(() => { for (let k = 0; k < 8; k++) paper.line([{ x: 140 + k * 120, y: 1030 }, { x: 140 + k * 120, y: 1190 }], 'rgba(90,70,50,0.25)', 3); });
      });
      if (b.props?.includes('guirnalda')) for (let i = 0; i < 14; i++) {
        const x = 120 + i * 70, y = 560 + Math.sin(((x - 120) / 900) * Math.PI) * 50;
        paper.piece(circlePoly({ x, y }, 10, 10), night ? '#ffe9a0' : ['#ff5a6e', '#ffd34a', '#4fd1ff'][i % 3], { seed: 1950 + i, tear: 0.2, shadow: 3 });
      }
      return;
    }
    default:
      return; // cable, tejado, balcon and parque are drawn by the scene
  }
}

/** Balloons tied to the perch, for party barrios. */
export function drawBalloons(paper: Paper, t: number): void {
  for (let i = 0; i < 4; i++) {
    const x = 200 + i * 230, y = 720 + Math.sin(t * 1.3 + i) * 16;
    paper.line([{ x, y: y + 50 }, { x: x + Math.sin(t + i) * 10, y: 996 }], 'rgba(255,255,255,0.8)', 2);
    paper.piece(circlePoly({ x, y }, 44, 20, 38), ['#ff5a6e', '#ffd34a', '#4fd1ff', '#7fd06a'][i], { seed: 2000 + i, tear: 0.4, shadow: 6 });
  }
}

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.round(Math.max(0, Math.min(255, k < 0 ? c * (1 + k) : c + (255 - c) * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
