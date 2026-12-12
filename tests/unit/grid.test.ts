import { describe, expect, it } from 'vitest';
import { GRID, packetDepth, project, rowDepths } from '../../src/scenes/act-1999/grid';

describe('the 1999 grid horizon', () => {
  it('puts the far floor at the horizon and the near floor at the bottom', () => {
    const [, far] = project(0, -GRID.back);
    const [, near] = project(0, GRID.front);
    expect(far).toBeLessThan(40); // bunched up just under the horizon line (and faded out)
    expect(near).toBeGreaterThan(800); // past the bottom of any screen
    expect(project(0, 0)[1]).toBe(GRID.floor); // the screen plane: 120 px below the eye
  });

  it('converges the columns toward the vanishing point', () => {
    const [xFar] = project(GRID.cell * 3, -GRID.back);
    const [xNear] = project(GRID.cell * 3, GRID.front);
    expect(Math.abs(xFar)).toBeLessThan(Math.abs(xNear));
  });

  it('lays the rows one cell apart, sliding toward the viewer with the offset', () => {
    const still = rowDepths(0);
    const moved = rowDepths(30);
    for (let i = 1; i < still.length; i++) expect(still[i]! - still[i - 1]!).toBe(GRID.cell);
    expect(moved[0]! - still[0]!).toBe(30);
    // A whole cell's slide looks exactly like none: the floor never runs out.
    expect(rowDepths(GRID.cell)).toEqual(still);
  });

  it('runs each packet from the far end to the near end, then again', () => {
    expect(packetDepth(0, 0)).toBeCloseTo(-GRID.back);
    expect(packetDepth(0, 1.3)).toBeGreaterThan(packetDepth(0, 0.2));
    expect(packetDepth(0, 2.6)).toBeCloseTo(packetDepth(0, 0));
  });
});
