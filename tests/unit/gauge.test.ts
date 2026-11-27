import { describe, expect, it } from 'vitest';
import { gaugeState, pinionTurn, roman, yearLabel } from '../../src/engine/gauge';

describe('the timeline gauge', () => {
  it('wears each era’s own skin inside its act', () => {
    expect(gaugeState(100)).toEqual({ skin: '2099', morph: 0 });
    expect(gaugeState(300)).toEqual({ skin: '1999', morph: 0 });
    expect(gaugeState(700)).toEqual({ skin: '1888', morph: 0 });
    expect(gaugeState(1000)).toEqual({ skin: '1350', morph: 0 });
  });

  it('morphs into the next skin as far as each transition has gone', () => {
    expect(gaugeState(150)).toMatchObject({ skin: '2099', next: '1999', morph: 0 });
    expect(gaugeState(200)).toMatchObject({ skin: '2099', next: '1999', morph: 0.5 });
    expect(gaugeState(575)).toMatchObject({ skin: '1999', next: '1888', morph: 0.75 });
    expect(gaugeState(899.9).morph).toBeCloseTo(1, 2);
    expect(gaugeState(850)).toMatchObject({ skin: '1888', next: '1350' });
  });

  it('writes 1350 in illuminated Roman numerals, and every other year as a counter', () => {
    expect(roman(1350)).toBe('MCCCL');
    expect(roman(1888)).toBe('MDCCCLXXXVIII');
    expect(roman(1999)).toBe('MCMXCIX');
    expect(yearLabel(1000)).toBe('MCCCL');
    expect(yearLabel(0)).toBe('2099.00');
    expect(yearLabel(300)).toMatch(/^19\d\d/);
  });

  it('switches the readout to numerals halfway through the last morph', () => {
    expect(yearLabel(840)).toMatch(/^\d/);
    expect(yearLabel(860)).toMatch(/^[MDCLXVI]+$/);
  });

  it('rolls the pinion without slipping: one turn per circumference travelled', () => {
    expect(pinionTurn(2 * Math.PI * 9, 9)).toBeCloseTo(360);
    expect(pinionTurn(0, 9)).toBe(0);
  });
});
