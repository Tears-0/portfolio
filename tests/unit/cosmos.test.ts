import { describe, expect, it } from 'vitest';
import { glareAt, glarePixels, linearHex } from '../../src/scenes/cosmos/glare';
import { COUNTS, bandY, driftOffset, skyField } from '../../src/scenes/cosmos/sky';
import {
  EARTH_RADIUS,
  diveCamera,
  earthPosition,
  globeFrame,
  mapFrame,
  project,
  tiltPoint,
} from '../../src/scenes/cosmos/system';
import {
  END,
  SOL_SIZE,
  SPANS,
  TILT_FROM,
  cosmosView,
  mapPose,
  solAt,
} from '../../src/scenes/cosmos/views';

const box = { width: 1440, height: 900, light: { x: 720, y: 560, size: 150 } };

describe('the glare (the prologue star, ported)', () => {
  const sol = linearHex('#ffd27a');

  it('burns white at the core and falls away from it', () => {
    const [r, g, b] = glareAt(0, 0, sol);
    expect(Math.min(r, g, b)).toBeGreaterThan(0.85);
    const near = Math.max(...glareAt(0.05, 0.02, sol));
    const far = Math.max(...glareAt(0.4, 0.3, sol));
    expect(near).toBeGreaterThan(far);
    expect(far).toBeGreaterThan(0);
  });

  it('fades out before the edge of its square, so sprites show no seam', () => {
    for (const [x, y] of [
      [0.99, 0],
      [0, -0.99],
      [0.98, 0.98],
    ] as const) {
      expect(Math.max(...glareAt(x, y, sol))).toBeLessThan(0.002);
    }
  });

  it('turns into additive pixels: alpha is the brightest channel', () => {
    const data = glarePixels(17, sol); // odd, so the middle pixel sits on the core
    const k = (8 * 17 + 8) * 4;
    expect(Math.max(data[k]!, data[k + 1]!, data[k + 2]!)).toBe(255);
    expect(data[k + 3]).toBeGreaterThan(200); // near the core it adds almost full light
    expect(data[3]).toBe(0); // the corner adds nothing
  });
});

describe('the night sky', () => {
  it('is the same sky every visit', () => {
    expect(skyField()).toEqual(skyField());
    const sky = skyField();
    expect(sky.far.length + sky.mid.length + sky.bright.length).toBe(
      COUNTS.far + COUNTS.mid + COUNTS.bright,
    );
    expect(COUNTS.far + COUNTS.mid).toBeGreaterThan(2000);
  });

  it('wraps without a seam: the band and the drift are periodic', () => {
    expect(bandY(0)).toBeCloseTo(bandY(1), 10);
    for (const s of [0, 37, 119.9, 120, 500]) {
      const { x, y } = driftOffset(s, 120, 1440, 900, 300);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1440);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThan(900);
    }
  });
});

describe('the cosmos frames (I-1 to A-4)', () => {
  it('shows nothing at the prologue’s rest or once Act II covers it', () => {
    expect(cosmosView(0, 0, box)).toBeNull();
    expect(cosmosView(END + 1, 0, box)).toBeNull();
  });

  it('brings Sol in where the held star was, then raises it above the greeting', () => {
    const start = solAt(0.5, box);
    expect(start.x).toBeCloseTo(box.light.x);
    expect(start.y).toBeCloseTo(box.light.y);
    expect(start.alpha).toBeLessThan(0.1);
    const greeting = solAt(40, box);
    expect(greeting.alpha).toBe(1);
    expect(greeting.y).toBeLessThan(box.height * 0.4);
    expect(greeting.size).toBe(SOL_SIZE);
  });

  it('holds the map flat and readable at its rest (100 vh), with Sol at the centre', () => {
    expect(mapPose(SPANS.tilt[0]).tilt).toBeCloseTo(TILT_FROM);
    const rest = mapPose(100);
    expect(rest).toEqual({ tilt: 0, pull: 1, labels: 1 });
    const view = cosmosView(100, 0, box)!;
    expect(view.map).toMatchObject({ tilt: 0, pull: 1, alpha: 1, rings: 1, routes: 1, wink: 0 });
    expect(view.sol).toMatchObject({ x: 720, y: 450, size: SOL_SIZE, alpha: 1 });
  });

  it('leaves Sol alone at the centre through A-2, where the travel cuts in (190 vh)', () => {
    for (const vh of [180, 190, 209]) {
      const view = cosmosView(vh, 0, box)!;
      expect(view.map).toBeUndefined();
      expect(view.sol).toMatchObject({ x: 720, y: 450, size: SOL_SIZE, alpha: 1 });
      expect(view.sky).toBeLessThan(0.15);
    }
  });

  it('starts the dive on the same frame: Sol at the centre, the same size', () => {
    const cam = diveCamera(0, globeFrame(1440, 900).radius, 900);
    const sol = project([0, 0, 0], cam, 1440, 900)!;
    expect(sol.x).toBeCloseTo(720, 6);
    expect(sol.y).toBeCloseTo(450, 6);
    expect(cosmosView(210, 0, box)!.dive).toBe(0);
  });

  it('ends the dive with the planet filling the globe’s frame, where Act II’s Earth stands', () => {
    const globe = globeFrame(1440, 900);
    const cam = diveCamera(1, globe.radius, 900);
    const earth = project(earthPosition(), cam, 1440, 900)!;
    expect(earth.x).toBeCloseTo(globe.cx, 0);
    expect(earth.y).toBeCloseTo(globe.cy, 0);
    expect(EARTH_RADIUS * earth.scale).toBeCloseTo(globe.radius, 0);
    expect(cosmosView(250, 0, box)!.earth!.scan).toBe(1);
  });

  it('keeps the dive moving toward the planet the whole way', () => {
    let last = Infinity;
    for (let p = 0; p <= 1; p += 0.05) {
      const cam = diveCamera(p, 270, 900);
      const d = Math.hypot(...earthPosition().map((c, i) => c - cam.pos[i]!));
      expect(d).toBeLessThanOrEqual(last + 1e-9);
      last = d;
    }
  });
});

describe('the map projection', () => {
  it('matches the flat map at rest and foreshortens it when tilted', () => {
    const frame = mapFrame(1440, 900);
    const flat = tiltPoint(0.5, -0.5, frame, 0, 1);
    expect(flat.x).toBeCloseTo(frame.cx + 0.5 * frame.radius);
    expect(flat.y).toBeCloseTo(frame.cy - 0.5 * frame.radius);
    const top = tiltPoint(0, -1, frame, TILT_FROM, 1);
    const bottom = tiltPoint(0, 1, frame, TILT_FROM, 1);
    expect(top.scale).toBeLessThan(1); // the far edge recedes
    expect(bottom.scale).toBeGreaterThan(1);
    expect(bottom.y - top.y).toBeLessThan(frame.radius); // squashed to well under its height
  });

  it('keeps the map clear of the gauge and the screen’s edges', () => {
    for (const [w, h] of [
      [1440, 900],
      [1024, 768],
      [1920, 1080],
      [2560, 1440],
    ] as const) {
      const f = mapFrame(w, h);
      expect(f.cx + f.radius * 1.1).toBeLessThan(w - 112);
      expect(f.cy - f.radius).toBeGreaterThanOrEqual(48);
    }
  });
});
