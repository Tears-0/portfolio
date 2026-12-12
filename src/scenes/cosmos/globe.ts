/**
 * The hologram Earth's motion, from Transition A's scan (240 vh) through Act II to Transition
 * B's push into Kuala Lumpur (430 vh), as pure functions of the scroll and of a small turn state
 * the driver advances with time. Everything that must line up (the scan's hand-over, the
 * windows' anchors, the push-in) is fixed by the scroll; time only adds the idle spin and sway.
 *
 * - Arrival (250): Southeast Asia turning into view from the left, as the scan left it.
 * - Earth (262–300): the idle spin, one turn in 40 s; scrolling adds a turn of its own.
 * - Windows (300–326): the scroll turns Malaysia to face the viewer, the idle spin hands over to
 *   the nearest whole turn, and the windows unfold as their anchors come round. Every anchor is
 *   in Malaysia, so at rest (340) the globe sways about Malaysia instead of spinning it away:
 *   the windows stay readable.
 * - Exit (380–400): the sway settles and the globe levels, Kuala Lumpur dead centre.
 */

import { toUnit } from './atlas';

export type V3 = readonly [number, number, number];
type Span = readonly [number, number];

const RAD = Math.PI / 180;
const TAU = Math.PI * 2;

/** The hologram's tilt: the north pole leans toward the viewer. */
export const TILT = 0.35;
/** Kuala Lumpur: where Act II's exit faces and Transition B pushes in. */
export const KL = { lat: 3.139, lon: 101.6869 } as const;
/** The turn that brings longitude `lon` (degrees) to face the viewer. */
export const facing = (lon: number): number => -lon * RAD;
/** Southeast Asia (105° E) a little left of centre, turning into view. */
export const ARRIVAL_SPIN = facing(105) - 0.75;
/** Malaysia facing the viewer while the windows are open. */
export const WINDOW_SPIN = facing(KL.lon);
/** The idle spin: one turn in 40 s. */
export const SPIN_SPEED = TAU / 40;
/** The sway at rest among the windows: ± this many radians, over this many seconds. */
export const SWAY = { amplitude: 0.1, period: 26 } as const;

/** Act II's and Transition B's spans for the globe, in absolute vh. */
export const GLOBE_SPANS = {
  turn: [252, 326], // the scroll's own turn, arrival to Malaysia
  spinIn: [250, 262],
  spinOut: [300, 326],
  swayIn: [326, 340],
  swayOut: [370, 386],
  level: [380, 400],
  places: [306, 326],
  path: [322, 338],
  brighten: [380, 430],
  push: [402, 430],
} as const satisfies Record<string, Span>;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const smooth = (n: number) => {
  const t = clamp01(n);
  return t * t * (3 - 2 * t);
};
const along = (vh: number, [a, b]: Span) => smooth((vh - a) / (b - a));
const mod = (n: number, m: number) => ((n % m) + m) % m;

/** How much of the idle spin shows: none at the scan, all of it at the earth beat's rest. */
export const spinWeight = (vh: number): number =>
  along(vh, GLOBE_SPANS.spinIn) * (1 - along(vh, GLOBE_SPANS.spinOut));

/** How much of the sway shows: only at rest among the windows. */
export const swayWeight = (vh: number): number =>
  along(vh, GLOBE_SPANS.swayIn) * (1 - along(vh, GLOBE_SPANS.swayOut));

/**
 * What time adds, advanced by the driver: the idle spin (radians, kept in [0, 2π)) and the
 * sway's phase (seconds of sway). Both stop while the visitor holds a window or the globe.
 */
export interface TurnState {
  free: number;
  sway: number;
}

/**
 * Advances the turn by `dt` seconds at `vh`, `speed` 0–1 (0 while held). The idle spin only
 * moves where it fully shows, so it never moves while it is handing over (spinTurn).
 */
export function stepTurn(state: TurnState, dt: number, vh: number, speed: number): TurnState {
  const full = spinWeight(vh) >= 0.999;
  return {
    free: full ? mod(state.free + dt * speed * SPIN_SPEED, TAU) : state.free,
    sway: swayWeight(vh) > 0 ? state.sway + dt * speed : state.sway,
  };
}

/**
 * The idle spin's share of the turn. At full weight it is the spin itself; as the weight falls
 * it settles on the nearest whole turn (0 or 2π, the same picture), so the hand-over is smooth
 * and always the short way round.
 */
export function spinTurn(free: number, weight: number): number {
  const whole = free > Math.PI ? TAU : 0;
  return weight * free + (1 - weight) * whole;
}

/** The globe's orientation at `vh`: its spin about the poles and its tilt toward the viewer. */
export function turnAt(vh: number, state: TurnState): { spin: number; tilt: number } {
  // The scroll's own turn: Southeast Asia to Malaysia, plus one whole turn on the way.
  const scroll = ARRIVAL_SPIN + (WINDOW_SPIN - ARRIVAL_SPIN + TAU) * along(vh, GLOBE_SPANS.turn);
  const sway = SWAY.amplitude * Math.sin((state.sway / SWAY.period) * TAU) * swayWeight(vh);
  const level = along(vh, GLOBE_SPANS.level);
  return {
    spin: scroll + spinTurn(state.free, spinWeight(vh)) + sway,
    tilt: TILT + (KL.lat * RAD - TILT) * level,
  };
}

/** A unit vector (as atlas.ts makes them) turned and tilted into view: z toward the viewer. */
export function orient(p: V3, spin: number, tilt: number): V3 {
  const cs = Math.cos(spin);
  const ss = Math.sin(spin);
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const x = p[0] * cs + p[2] * ss;
  const z = -p[0] * ss + p[2] * cs;
  return [x, p[1] * ct - z * st, p[1] * st + z * ct];
}

/** The inverse of orient: a point in view back to latitude and longitude, degrees. */
export function unorient(v: V3, spin: number, tilt: number): { lat: number; lon: number } {
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const y = v[1] * ct + v[2] * st;
  const z1 = -v[1] * st + v[2] * ct;
  const cs = Math.cos(spin);
  const ss = Math.sin(spin);
  const x = v[0] * cs - z1 * ss;
  const z = v[0] * ss + z1 * cs;
  return { lat: Math.asin(Math.max(-1, Math.min(1, y))) / RAD, lon: Math.atan2(x, z) / RAD };
}

export interface GlobeFrame {
  cx: number;
  cy: number;
  radius: number;
}

/** A place on the globe in CSS px, and how far it faces the viewer (z: 1 front, below 0 behind). */
export function placeAt(
  lat: number,
  lon: number,
  turn: { spin: number; tilt: number },
  frame: GlobeFrame,
  lift = 0,
): { x: number; y: number; z: number } {
  const [x, y, z] = orient(toUnit(lat, lon), turn.spin, turn.tilt);
  const r = frame.radius * (1 + lift);
  return { x: frame.cx + x * r, y: frame.cy - y * r, z };
}

/** What the centre of the globe is looking at: the readout's coordinates. */
export const centreOf = (turn: { spin: number; tilt: number }) =>
  unorient([0, 0, 1], turn.spin, turn.tilt);

/**
 * The 2028 path, as it is drawn: an arch on the screen from one place to the other, rising
 * clear of the globe so a short hop still reads as a leap (lifting it off the surface would
 * point it at the viewer, since Malaysia faces them). `n + 1` points, and the arch's top, where
 * the year sits.
 */
export function leap(
  a: { x: number; y: number },
  b: { x: number; y: number },
  radius: number,
  n = 24,
): { points: [number, number][]; apex: [number, number] } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  // The perpendicular that points up the screen, leaned further up, so the arch rises.
  let px = -dy / len;
  let py = dx / len;
  if (py > 0) {
    px = -px;
    py = -py;
  }
  py -= 1;
  const pl = Math.hypot(px, py);
  px /= pl;
  py /= pl;
  const height = Math.max(24, 0.1 * radius) + len * 0.35;
  // A cubic whose handles lean out past either end, so the arch is round, not a teardrop; its
  // midpoint is `height` above the middle of the hop.
  const ux = dx / len;
  const uy = dy / len;
  const lift = (height * 4) / 3;
  const wide = height * 0.3;
  const c1 = [a.x - ux * wide + px * lift, a.y - uy * wide + py * lift];
  const c2 = [b.x + ux * wide + px * lift, b.y + uy * wide + py * lift];
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const points = Array.from({ length: n + 1 }, (_, i): [number, number] => {
    const t = i / n;
    const u = 1 - t;
    const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    return [
      k[0]! * a.x + k[1]! * c1[0]! + k[2]! * c2[0]! + k[3]! * b.x,
      k[0]! * a.y + k[1]! * c1[1]! + k[2]! * c2[1]! + k[3]! * b.y,
    ];
  });
  return { points, apex: [mx + px * height, my + py * height] };
}

/**
 * The globe's frame at `vh`: globeFrame (system.ts) through Act II, then Transition B's push
 * into Kuala Lumpur, which sits dead centre once the exit has levelled the globe.
 */
export function pushFrame(vh: number, base: GlobeFrame): GlobeFrame {
  const push = along(vh, GLOBE_SPANS.push);
  return { ...base, radius: base.radius * Math.exp(Math.log(70) * push ** 1.7) };
}

/** The hologram's exposure: 0 in Act II, rising through the exit and the push to white at 430. */
export const exposureAt = (vh: number): number => {
  const [a, b] = GLOBE_SPANS.brighten;
  return clamp01((vh - a) / (b - a)) ** 2;
};

/**
 * The glitch: at most one small flicker per cycle of 9.5 s (so never more often than every
 * 8 s), in which one band of the globe slips sideways for 140 ms. One flicker is one flash, far
 * under three a second.
 */
export const GLITCH = { cycle: 9.5, length: 0.14 } as const;

export function glitchAt(seconds: number): { band: number; shift: number } | null {
  const k = Math.floor(seconds / GLITCH.cycle);
  if (seconds - k * GLITCH.cycle >= GLITCH.length) return null;
  // A different band and direction each time, from the cycle's number.
  let h = Math.imul(k ^ 0x5bd1e995, 0x27d4eb2d);
  h ^= h >>> 15;
  const u = (h >>> 0) / 4294967296;
  return { band: 0.15 + 0.7 * u, shift: (u * 1000) % 1 < 0.5 ? -7 : 7 };
}
