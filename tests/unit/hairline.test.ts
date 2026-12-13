import { describe, expect, it } from 'vitest';
import { bundle, hairline } from '../../src/engine/hairline';

describe('hairlines', () => {
  it('stays under one device pixel at any scale, so the GPU draws it without a mask', () => {
    for (const px of [1, 0.5, 2 / 3]) expect(hairline(px) / px).toBeLessThan(1);
  });

  it('draws a wide stroke as a centred bundle of hairlines, no wider than the stroke', () => {
    expect(bundle(1)).toHaveLength(1);
    for (const width of [2, 4, 8]) {
      const lines = bundle(width);
      expect(lines.length).toBeGreaterThanOrEqual(4);
      for (const [x, y] of lines) expect(Math.hypot(x, y)).toBeLessThanOrEqual(width / 2 + 1e-9);
      const mean = lines.reduce((sum, [x]) => sum + x, 0) / lines.length;
      expect(Math.abs(mean)).toBeLessThan(width / 8);
    }
  });
});
