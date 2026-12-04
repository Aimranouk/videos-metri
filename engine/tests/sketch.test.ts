import { describe, expect, it } from 'vitest';
import { sketchPoints } from '../src';

const square = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];

describe('sketchPoints', () => {
  it('is deterministic for a seed and boil', () => {
    expect(sketchPoints(square, { seed: 3, boil: 1 }, 0)).toEqual(sketchPoints(square, { seed: 3, boil: 1 }, 0));
  });
  it('changes between boil drawings and passes, but stays near the path', () => {
    const a = sketchPoints(square, { seed: 3, boil: 0, jitter: 3 }, 0), b = sketchPoints(square, { seed: 3, boil: 1, jitter: 3 }, 0);
    expect(a).not.toEqual(b);
    for (const p of a) {
      expect(p.x).toBeGreaterThan(-25); expect(p.x).toBeLessThan(125);
      expect(p.y).toBeGreaterThan(-25); expect(p.y).toBeLessThan(125);
    }
  });
});
