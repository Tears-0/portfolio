import { describe, expect, it } from 'vitest';
import { cameraDistance } from '../../src/engine/stage3d';

describe('the 3D stage’s pixel camera', () => {
  it('sits where one world unit is one CSS px at the model plane', () => {
    // A view 768 px tall with a 30° field of view: half the height over tan(15°).
    const d = cameraDistance(768, 30);
    expect(d).toBeCloseTo(384 / Math.tan(Math.PI / 12));
    // From there, the visible height at z = 0 is exactly the canvas height.
    expect(2 * d * Math.tan(Math.PI / 12)).toBeCloseTo(768);
  });

  it('moves back in proportion as the view grows', () => {
    expect(cameraDistance(1536, 30)).toBeCloseTo(2 * cameraDistance(768, 30));
  });
});
