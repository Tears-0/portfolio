import { describe, expect, it } from 'vitest';
import { PAGE, emission, sparkScale, twinkle } from '../../src/scenes/act-2099/spark3d';

describe('the prologue’s star', () => {
  it('dims and brightens on the 8 s breath', () => {
    for (const loop of [0, 8, 16]) {
      expect(twinkle(loop + 4) - twinkle(loop)).toBeGreaterThan(0.55); // brightest halfway
    }
    expect(twinkle(-4)).toBeCloseTo(twinkle(4), 0); // any clock, even one before zero
  });

  it('scintillates a little, quicker than the breath, and never goes out', () => {
    const samples = Array.from({ length: 400 }, (_, i) => twinkle(i * 0.05));
    expect(Math.min(...samples)).toBeGreaterThan(0.15);
    expect(Math.max(...samples)).toBeLessThan(1.1);
    // Within a quarter second the brightness moves more than the slow breath alone would.
    const steps = samples.slice(1).map((s, i) => Math.abs(s - samples[i]!));
    expect(Math.max(...steps)).toBeGreaterThan(0.02);
  });

  it('grows with each era charged, and no further', () => {
    expect(sparkScale(0)).toBe(1);
    expect(sparkScale(1)).toBeGreaterThan(sparkScale(0.5));
    expect(sparkScale(3)).toBe(1.75);
    expect(sparkScale(9)).toBe(sparkScale(3));
    expect(sparkScale(-1)).toBe(sparkScale(0));
  });

  it('adds its light onto exactly the page’s background colour (#07090d)', () => {
    expect(PAGE.map((c) => Math.round(c * 255))).toEqual([7, 9, 13]);
  });

  it('throws no embers at rest, and a stream at full charge', () => {
    expect(emission(0)).toBe(0);
    expect(emission(1)).toBeGreaterThan(0);
    expect(emission(3)).toBeGreaterThan(2 * emission(1));
    expect(emission(5)).toBe(emission(3));
  });
});
