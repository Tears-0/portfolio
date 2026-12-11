import { describe, expect, it } from 'vitest';
import { coordinates, leaderPoints, unfoldAt, windowOpen } from '../../src/scenes/act-2099/layout';
import { toUnit } from '../../src/scenes/cosmos/atlas';
import {
  ARRIVAL_SPIN,
  GLITCH,
  KL,
  TILT,
  centreOf,
  exposureAt,
  glitchAt,
  leap,
  orient,
  placeAt,
  pushFrame,
  spinTurn,
  stepTurn,
  turnAt,
  unorient,
} from '../../src/scenes/cosmos/globe';
import { globeFrame } from '../../src/scenes/cosmos/system';
import { END, SPANS, cosmosView } from '../../src/scenes/cosmos/views';

const box = { width: 1440, height: 900 };
const frame = globeFrame(box.width, box.height);
const TAU = Math.PI * 2;
/** Angles equal up to whole turns. */
const sameAngle = (a: number, b: number) =>
  Math.abs(((((a - b) % TAU) + TAU + Math.PI) % TAU) - Math.PI);

describe('the hologram Earth: orientation', () => {
  it('turns and un-turns the same way', () => {
    const p = toUnit(3.139, 101.6869);
    const back = unorient(orient(p, 1.3, 0.35), 1.3, 0.35);
    expect(back.lat).toBeCloseTo(3.139, 6);
    expect(back.lon).toBeCloseTo(101.6869, 6);
  });

  it('arrives as the scan left it, Southeast Asia turning into view from the left', () => {
    for (const free of [0, 2, 5]) {
      const turn = turnAt(250, { free, sway: 7 });
      expect(sameAngle(turn.spin, ARRIVAL_SPIN)).toBeLessThan(1e-9);
      expect(turn.tilt).toBe(TILT);
    }
    // The scan's hologram (Transition A) holds the same turn.
    expect(cosmosView(245, 3, box)!.earth!.spin).toBe(ARRIVAL_SPIN);
    const sea = placeAt(5, 105, turnAt(250, { free: 0, sway: 0 }), frame);
    expect(sea.z).toBeGreaterThan(0.5);
    expect(sea.x).toBeLessThan(frame.cx);
  });

  it('never jumps as the idle spin hands over to the scroll, whatever time has added', () => {
    for (const free of [0.3, 3.1, 3.2, 6.1]) {
      let last = turnAt(240, { free, sway: 4 }).spin;
      for (let vh = 240; vh <= 420; vh += 0.25) {
        const { spin } = turnAt(vh, { free, sway: 4 });
        expect(Math.abs(spin - last)).toBeLessThan(0.12);
        last = spin;
      }
    }
  });

  it('keeps every window’s anchor facing the viewer at rest among the windows', () => {
    for (const sway of [0, 6.5, 13, 19.5]) {
      const turn = turnAt(340, { free: 4, sway });
      for (const [lat, lon] of [
        [1.4927, 103.7414],
        [3.0647, 101.6008],
        [3.139, 101.6869],
        [4.2, 101.9758],
      ] as const) {
        expect(placeAt(lat, lon, turn, frame).z).toBeGreaterThan(0.8);
      }
    }
  });

  it('levels on Kuala Lumpur, dead centre, as Act II ends', () => {
    const turn = turnAt(400, { free: 2, sway: 9 });
    const kl = placeAt(KL.lat, KL.lon, turn, frame);
    expect(kl.x).toBeCloseTo(frame.cx, 6);
    expect(kl.y).toBeCloseTo(frame.cy, 6);
    expect(kl.z).toBeCloseTo(1, 6);
    const centre = centreOf(turn);
    expect(centre.lat).toBeCloseTo(KL.lat, 4);
    expect(centre.lon).toBeCloseTo(KL.lon, 4);
  });

  it('settles the idle spin on a whole turn, the short way round', () => {
    for (const free of [0.5, 3, 3.3, 6]) {
      expect(sameAngle(spinTurn(free, 0), 0)).toBeLessThan(1e-9);
      expect(spinTurn(free, 1)).toBe(free);
      expect(Math.abs(spinTurn(free, 0) - free)).toBeLessThanOrEqual(Math.PI);
    }
  });

  it('turns once in 40 s at the earth beat, and not at all while held or handing over', () => {
    const turned = stepTurn({ free: 0, sway: 0 }, 10, 280, 1);
    expect(turned.free).toBeCloseTo(TAU / 4, 6);
    expect(stepTurn({ free: 1, sway: 2 }, 10, 280, 0)).toEqual({ free: 1, sway: 2 });
    expect(stepTurn({ free: 1, sway: 2 }, 10, 255, 1).free).toBe(1);
    expect(stepTurn({ free: 1, sway: 2 }, 10, 340, 1).sway).toBe(12);
  });
});

describe('the hologram Earth: the glitch, the push and the white', () => {
  it('glitches at most once every 8 s, for a moment, so never three flashes a second', () => {
    let starts: number[] = [];
    let was = false;
    for (let t = 0; t < 300; t += 0.01) {
      const now = glitchAt(t) !== null;
      if (now && !was) starts.push(t);
      was = now;
    }
    expect(starts.length).toBeGreaterThan(20);
    starts = starts.slice(1);
    for (let i = 1; i < starts.length; i++) {
      expect(starts[i]! - starts[i - 1]!).toBeGreaterThanOrEqual(8);
    }
    expect(GLITCH.length).toBeLessThan(1 / 3);
  });

  it('brightens only from the exit on, reaching white as the push ends', () => {
    expect(exposureAt(340)).toBe(0);
    expect(exposureAt(400)).toBeGreaterThan(0);
    expect(exposureAt(400)).toBeLessThan(0.25);
    expect(exposureAt(430)).toBe(1);
    expect(pushFrame(400, frame)).toEqual(frame);
    let r = frame.radius;
    for (let vh = 400; vh <= 430; vh++) {
      const next = pushFrame(vh, frame).radius;
      expect(next).toBeGreaterThanOrEqual(r);
      r = next;
    }
    expect(r).toBeGreaterThan(frame.radius * 50);
  });

  it('fills the screen with white by 430 vh, then hands it to the sun, centred at the light', () => {
    expect(cosmosView(400, 0, box)!.noon).toBeUndefined();
    expect(cosmosView(430, 0, box)!.noon!.white).toBe(1);
    const light = cosmosView(440, 0, box)!;
    expect(light.globe).toBeUndefined();
    expect(light.noon!.contract).toBe(1);
    expect(light.noon!.pull).toBe(0);
    expect(light.still).toBe(true);
    // Brightness only ramps: the white never falls back before the sun takes it over.
    let last = 0;
    for (let vh = SPANS.white[0]; vh <= SPANS.white[1]; vh += 0.5) {
      const white = cosmosView(vh, 0, box)!.noon!.white;
      expect(white).toBeGreaterThanOrEqual(last);
      last = white;
    }
  });

  it('settles in the room and dims to Act III’s grey box by 500 vh', () => {
    const room = cosmosView(500, 0, box)!.noon!;
    expect(room.pull).toBe(1);
    expect(room.curtain).toBe(1);
    expect(room.dim).toBe(1);
    expect(cosmosView(490, 0, box)!.noon!.dim).toBe(0);
    expect(cosmosView(END + 1, 0, box)).toBeNull();
  });
});

describe('the 2028 path and the windows', () => {
  it('leaps up the screen from one place to the other', () => {
    const a = { x: 400, y: 500 };
    const b = { x: 390, y: 480 };
    const { points, apex } = leap(a, b, 270);
    expect(points[0]).toEqual([a.x, a.y]);
    expect(points.at(-1)![0]).toBeCloseTo(b.x, 9);
    expect(points.at(-1)![1]).toBeCloseTo(b.y, 9);
    expect(apex[1]).toBeLessThan(Math.min(a.y, b.y) - 15);
    const top = Math.min(...points.map((p) => p[1]));
    expect(Math.abs(top - apex[1])).toBeLessThan(8); // the year sits at the top
  });

  it('unfolds the windows in order as their anchors come round, and folds them with slack', () => {
    expect(unfoldAt(1)).toBeGreaterThan(unfoldAt(0));
    expect(windowOpen(false, unfoldAt(0) + 0.01, 0, 0.9)).toBe(true);
    expect(windowOpen(false, unfoldAt(0) + 0.01, 1, 0.9)).toBe(false);
    expect(windowOpen(false, 1, 0, 0.15)).toBe(false); // the anchor is still too far round
    expect(windowOpen(true, 1, 0, 0.15)).toBe(true); // …but an open window holds on
    expect(windowOpen(true, 1, 0, 0.05)).toBe(false);
    expect(windowOpen(false, 1, 3)).toBe(true); // a window with no place opens on the beat
  });

  it('runs each leader line level into the window’s inner edge', () => {
    const rect = { left: 1000, top: 300, right: 1260 };
    const right = leaderPoints({ x: 720, y: 520 }, rect, 'right');
    expect(right.at(-1)).toEqual([1000, 316]);
    expect(right[1]![1]).toBe(316);
    const left = leaderPoints({ x: 720, y: 520 }, { left: 100, top: 200, right: 360 }, 'left');
    expect(left.at(-1)).toEqual([360, 216]);
  });

  it('writes positions as the HUD shows them', () => {
    expect(coordinates(3.139, 101.6869)).toBe('3.14° N 101.69° E');
    expect(coordinates(-33.87, 151.21)).toBe('33.87° S 151.21° E');
    expect(coordinates(10, 190)).toBe('10.00° N 170.00° W');
  });
});
