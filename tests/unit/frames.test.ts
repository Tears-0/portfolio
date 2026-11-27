import { describe, expect, it } from 'vitest';
import { BUDGET_MS, byScene, frameStats } from '../../src/engine/frames';

describe('the frame recorder', () => {
  it('passes a steady 60 fps run', () => {
    const s = frameStats(Array.from({ length: 600 }, () => 16.7));
    expect(s.over).toBe(0);
    expect(s.fps).toBe(60);
    expect(s.worst).toBeCloseTo(16.7);
  });

  it('counts every frame over the 33 ms budget and finds the worst', () => {
    const s = frameStats([16, 17, 40, 16, 34, 16]);
    expect(BUDGET_MS).toBe(33);
    expect(s.over).toBe(2);
    expect(s.worst).toBe(40);
  });

  it('reports an empty run as empty', () => {
    expect(frameStats([]).frames).toBe(0);
  });
});

describe('the per-scene breakdown', () => {
  it('groups frames by scene and puts the worst scene first', () => {
    const rows = byScene([16, 50, 16, 40, 60, 16], ['a', 'b', 'a', 'b', 'c', 'c']);
    expect(rows.map((r) => r.scene)).toEqual(['b', 'c', 'a']);
    expect(rows[0]!.stats.over).toBe(2);
    expect(rows[2]!.stats.over).toBe(0);
  });
});
