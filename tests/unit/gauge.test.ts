import { describe, expect, it } from 'vitest';
import { gaugeState, skinOf, yearLabel } from '../../src/engine/gauge';

describe('the timeline gauge', () => {
  it('wears the reticle for 2999, 2099 and Now, and the pixel scrollbar for 1999', () => {
    expect(skinOf('2999')).toBe('2099');
    expect(skinOf('2099')).toBe('2099');
    expect(skinOf('now')).toBe('2099');
    expect(skinOf('1999')).toBe('1999');
    expect(gaugeState(100)).toEqual({ skin: '2099', morph: 0 });
    expect(gaugeState(300)).toEqual({ skin: '2099', morph: 0 });
    expect(gaugeState(560)).toEqual({ skin: '2099', morph: 0 });
    expect(gaugeState(900)).toEqual({ skin: '1999', morph: 0 });
  });

  it('does not morph through a transition between two eras that share a skin', () => {
    expect(gaugeState(200)).toEqual({ skin: '2099', morph: 0 });
    expect(gaugeState(450)).toEqual({ skin: '2099', morph: 0 });
  });

  it('morphs into the pixel scrollbar as far as the boot has gone', () => {
    expect(gaugeState(650)).toMatchObject({ skin: '2099', next: '1999', morph: 0 });
    expect(gaugeState(700)).toMatchObject({ skin: '2099', next: '1999', morph: 0.5 });
    expect(gaugeState(749.9).morph).toBeCloseTo(1, 2);
  });

  it('reads the year as a counter, with hundredths while the stars move', () => {
    expect(yearLabel(0)).toBe('2999.00');
    expect(yearLabel(300)).toMatch(/^209\d$/);
    expect(yearLabel(900)).toMatch(/^199\d$/);
  });
});
