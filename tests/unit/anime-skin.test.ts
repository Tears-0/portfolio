import { describe, expect, it } from 'vitest';
import { BANDS, fadeAt } from '../../src/scenes/prologue/anime-skin';

describe('the arms’ toon shading', () => {
  it('shows the hands fully near the light and not at all past the fade', () => {
    expect(fadeAt(0, 60, 115)).toBe(1);
    expect(fadeAt(60, 60, 115)).toBe(1);
    expect(fadeAt(115, 60, 115)).toBe(0);
    expect(fadeAt(400, 60, 115)).toBe(0); // the elbows and anything beyond
  });

  it('fades smoothly and steadily in between', () => {
    expect(fadeAt(87.5, 60, 115)).toBeCloseTo(0.5);
    let last = 1;
    for (let d = 60; d <= 115; d += 5) {
      const f = fadeAt(d, 60, 115);
      expect(f).toBeLessThanOrEqual(last);
      last = f;
    }
  });

  it('shades in two flat tones, the shadow well under half the lit one, as MMD does', () => {
    expect(BANDS).toHaveLength(2);
    expect(BANDS[0]).toBeLessThan(BANDS[1] / 2);
    expect(BANDS[1]).toBe(255);
  });
});
