/** Mix two #rrggbb colours (u = 0 → a, 1 → b). */
export function mix(a: string, b: string, u: number): string {
  if (u <= 0) return a;
  if (u >= 1) return b;
  const pa = parse(a), pb = parse(b);
  const c = pa.map((v, k) => Math.round(v + (pb[k] - v) * u));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

function parse(h: string): number[] {
  if (h.startsWith('rgb')) return h.replace(/[^\d,]/g, '').split(',').map(Number);
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
