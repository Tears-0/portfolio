import { describe, expect, it } from 'vitest';
import {
  DARK_MS,
  FADE_MS,
  LEAVE_MS,
  QUOTE_MS,
  SELF_SCROLL_S,
  STEP_MS,
  erasBack,
} from '../../src/engine/time-machine';
import { SCENES, travelPlan } from '../../src/scenes/registry';

const JUMPS = 3; // 2099, Now, 1999

describe('holding the time machine', () => {
  it('reaches no era before 1.5 s, so releasing cancels', () => {
    expect(erasBack(0, JUMPS)).toBe(0);
    expect(erasBack(STEP_MS - 1, JUMPS)).toBe(0);
  });

  it('travels one era further back every 1.5 s', () => {
    expect(erasBack(1500, JUMPS)).toBe(1);
    expect(erasBack(3000, JUMPS)).toBe(2);
    expect(erasBack(4500, JUMPS)).toBe(3);
  });

  it('stops at 1999 however long the hold', () => {
    expect(erasBack(20_000, JUMPS)).toBe(3);
  });
});

describe('travelling (no loading screen)', () => {
  it('cuts to the light of the transition before each era, then rests at its first stop', () => {
    expect(travelPlan('2099')).toEqual({ cut: 190, rest: 280 });
    expect(travelPlan('now')).toEqual({ cut: 440, rest: 520 });
    expect(travelPlan('1999')).toEqual({ cut: 700, rest: 780 });
  });

  it('cuts inside the incoming transition, never into an act', () => {
    for (const era of ['2099', 'now', '1999'] as const) {
      const { cut, rest } = travelPlan(era);
      const at = SCENES.find((s) => cut >= s.from && cut < s.to)!;
      expect(at.kind).toBe('transition');
      expect(rest).toBeGreaterThan(cut);
    }
  });

  it('keeps the whole trip short: fade, dark, quote, then a few seconds of self-scroll', () => {
    expect(FADE_MS + DARK_MS + QUOTE_MS + LEAVE_MS).toBeLessThanOrEqual(3000);
    expect(SELF_SCROLL_S).toBeGreaterThan(1);
    expect(SELF_SCROLL_S).toBeLessThanOrEqual(4);
  });
});
