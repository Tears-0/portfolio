import { describe, expect, it } from 'vitest';
import {
  anchorToVh,
  lastRest,
  nextRest,
  prevRest,
  travelSeconds,
  vhToY,
  yToVh,
} from '../../src/engine/navigation';
import { SCROLL_PACE, TOTAL_VH } from '../../src/scenes/registry';

describe('keyboard paging', () => {
  it('steps forward through rest points', () => {
    expect(nextRest(0)).toBe(40);
    expect(nextRest(40)).toBe(100);
    expect(nextRest(100)).toBe(280);
    expect(nextRest(455)).toBe(520);
  });

  it('moves on even when sitting a hair before a rest point', () => {
    expect(nextRest(279.8)).toBe(340);
  });

  it('stops at the mail window', () => {
    expect(lastRest()).toBe(1080);
    expect(nextRest(1080)).toBeUndefined();
  });

  it('steps back, and from the first rest returns to the top', () => {
    expect(prevRest(340)).toBe(280);
    expect(prevRest(250)).toBe(100);
    expect(prevRest(40)).toBe(0);
    expect(prevRest(0)).toBe(0);
  });
});

describe('deep links', () => {
  it('resolves known anchors and ignores the rest', () => {
    expect(anchorToVh('#stars')).toBe(100);
    expect(anchorToVh('#earth')).toBe(280);
    expect(anchorToVh('#room')).toBe(520);
    expect(anchorToVh('#works')).toBe(780);
    expect(anchorToVh('#contact')).toBe(1080);
    expect(anchorToVh('#nope')).toBeUndefined();
    expect(anchorToVh('#constructor')).toBeUndefined();
    expect(anchorToVh('')).toBeUndefined();
  });
});

describe('scroll conversions and travel', () => {
  it('converts between map vh and pixels at the scroll pace', () => {
    expect(vhToY(250, 1000, 1)).toBe(2500);
    expect(yToVh(2500, 1000, 1)).toBe(250);
    expect(vhToY(250, 1000, 2)).toBe(5000);
    expect(yToVh(5000, 1000, 2)).toBe(250);
  });

  it('scrolls the descent at half the first cut’s speed', () => {
    expect(SCROLL_PACE).toBe(2);
    expect(vhToY(TOTAL_VH, 1000)).toBe(TOTAL_VH * 20);
    expect(yToVh(vhToY(455, 768), 768)).toBeCloseTo(455);
  });

  it('travels quickly between neighbours and caps long jumps', () => {
    expect(travelSeconds(280, 280)).toBe(0);
    expect(travelSeconds(280, 340)).toBeLessThan(0.6);
    expect(travelSeconds(0, 1100)).toBeCloseTo(1.6);
    expect(travelSeconds(0, 5000)).toBe(1.6);
  });
});
