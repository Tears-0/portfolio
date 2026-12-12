import { SCREEN, SUN, type V3 } from './model';

/**
 * The room's camera, as a pure function of the scroll (vh) and the screen's shape: Transition B
 * pulls back from the noon sun through the window into the room (B-3, B-4); Act III rests on the
 * room, the desk and the wall in turn, then turns to the PC; Transition C pushes into the
 * monitor until its screen fills the view (C-1). Projection is here too, so the objects' DOM
 * markers, the tests and the still drawing place things exactly where the 3D room draws them.
 */

export interface Shot {
  eye: V3;
  /** Unit vector the camera looks along. */
  dir: V3;
  /** Vertical field of view, degrees. */
  fov: number;
}

/** A named camera set-up; `span` is the narrowest horizontal view it allows, for tall screens. */
interface Setup {
  eye: V3;
  target: V3;
  fov: number;
  span: number;
}

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const mix = (a: V3, b: V3, t: number): V3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
/** Smooth start and stop. */
export const ease = (t: number): number => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};
const RAD = Math.PI / 180;

/** Turns from one direction to another along the great circle between them. */
function slerp(a: V3, b: V3, t: number): V3 {
  const d = Math.min(1, Math.max(-1, dot(a, b)));
  const angle = Math.acos(d);
  if (angle < 1e-6) return b;
  const s = Math.sin(angle);
  const wa = Math.sin((1 - t) * angle) / s;
  const wb = Math.sin(t * angle) / s;
  return unit([a[0] * wa + b[0] * wb, a[1] * wa + b[1] * wb, a[2] * wa + b[2] * wb]);
}

/** Zooms evenly: interpolates the half-angle's tangent on a log scale. */
function zoom(a: number, b: number, t: number): number {
  const la = Math.log(Math.tan((a * RAD) / 2));
  const lb = Math.log(Math.tan((b * RAD) / 2));
  return (2 * Math.atan(Math.exp(la + (lb - la) * t))) / RAD;
}

/** Where the pull-back starts: outside the glass, looking straight at the sun. */
const START_EYE: V3 = [-0.7, 1.42, -0.6];
/** The view at the sun hold: the sun's glare fills it as the 2D white's last frame does. */
export const START_FOV = 8;

const SETUPS = {
  rest: { eye: [0.1, 1.4, 3.5], target: [-0.15, 1.22, 0], fov: 50, span: 66 },
  desk: { eye: [-0.15, 1.3, 1.95], target: [-0.2, 0.98, 0.25], fov: 44, span: 66 },
  wall: { eye: [0.2, 1.45, 2.6], target: [1.45, 1.38, 0.45], fov: 46, span: 62 },
  pc: { eye: [-0.22, 1.2, 1.5], target: SCREEN.at, fov: 42, span: 56 },
} satisfies Record<string, Setup>;
export type ShotName = keyof typeof SETUPS | 'start' | 'monitor';

/** The vertical field of view that keeps at least `span` degrees across on this screen. */
const fitFov = (fov: number, span: number, aspect: number) =>
  Math.max(fov, (2 * Math.atan(Math.tan((span * RAD) / 2) / aspect)) / RAD);

/** One of the set-ups, for a screen `aspect` (width / height) wide. */
export function shotOf(name: ShotName, aspect: number): Shot {
  if (name === 'start') {
    return { eye: START_EYE, dir: unit(sub(SUN.at, START_EYE)), fov: START_FOV };
  }
  if (name === 'monitor') {
    // Close enough that the screen covers the view, whatever its shape.
    const fov = 40;
    const t = Math.tan((fov * RAD) / 2);
    const d = 0.92 * Math.min(SCREEN.height / 2 / t, SCREEN.width / 2 / (t * aspect));
    return { eye: [SCREEN.at[0], SCREEN.at[1], SCREEN.at[2] + d], dir: [0, 0, -1], fov };
  }
  const s: Setup = SETUPS[name];
  return { eye: s.eye, dir: unit(sub(s.target, s.eye)), fov: fitFov(s.fov, s.span, aspect) };
}

/**
 * The camera's path: each key is a vh and the set-up the camera holds there; between two
 * different set-ups it moves smoothly. The pull-back (458 → 497) is special: it backs out
 * through the window still looking at the sun, then turns down into the room as it widens.
 */
export const KEYS: readonly [number, ShotName][] = [
  [440, 'start'],
  [458, 'start'],
  [497, 'rest'],
  [530, 'rest'],
  [552, 'desk'],
  [568, 'desk'],
  [592, 'wall'],
  [612, 'wall'],
  [645, 'pc'],
  [650, 'pc'],
  [688, 'monitor'],
];

/** Where the 3D room shows: it fades in over Transition B's sun, and the CRT covers it at 690. */
export const SHOWN = { from: 446, full: 454, to: 690 } as const;

export function shotAt(vh: number, aspect: number): Shot {
  const first = KEYS[0]!;
  const last = KEYS[KEYS.length - 1]!;
  if (vh <= first[0]) return shotOf(first[1], aspect);
  if (vh >= last[0]) return shotOf(last[1], aspect);
  let i = 1;
  while (KEYS[i]![0] < vh) i++;
  const [v0, n0] = KEYS[i - 1]!;
  const [v1, n1] = KEYS[i]!;
  const a = shotOf(n0, aspect);
  const b = shotOf(n1, aspect);
  if (n0 === n1) return a;
  const t = (vh - v0) / (v1 - v0);
  if (n0 === 'start') {
    // Out through the glass, still facing the sun; the turn into the room comes later.
    return {
      eye: mix(a.eye, b.eye, ease(t)),
      dir: slerp(a.dir, b.dir, ease((t - 0.3) / 0.7)),
      fov: zoom(a.fov, b.fov, ease(t / 0.85)),
    };
  }
  const e = ease(t);
  return { eye: mix(a.eye, b.eye, e), dir: slerp(a.dir, b.dir, e), fov: zoom(a.fov, b.fov, e) };
}

/** The camera's right and up, for a shot (the world's up is +y). */
export function basis(shot: Shot): { right: V3; up: V3 } {
  const right = unit(cross(shot.dir, [0, 1, 0]));
  return { right, up: cross(right, shot.dir) };
}

export interface Projected {
  x: number;
  y: number;
  /** Distance in front of the camera, along its view (negative behind it). */
  depth: number;
}

/** A point in the room on a screen `width` × `height` px, seen from `shot`. */
export function project(p: V3, shot: Shot, width: number, height: number): Projected {
  const { right, up } = basis(shot);
  const v = sub(p, shot.eye);
  const depth = dot(v, shot.dir);
  const k = height / 2 / Math.tan((shot.fov * RAD) / 2);
  const z = Math.max(depth, 1e-6);
  return { x: width / 2 + (dot(v, right) / z) * k, y: height / 2 - (dot(v, up) / z) * k, depth };
}

/**
 * The sun's size in world metres, so that at the sun hold its glare spans 1.2 times the
 * screen's shorter side, exactly as Transition B's 2D sun does when the 3D takes over.
 */
export function sunSize(width: number, height: number): number {
  const start = shotOf('start', width / height);
  const k = height / 2 / Math.tan((start.fov * RAD) / 2);
  const distance = Math.hypot(...sub(SUN.at, start.eye));
  return (1.2 * Math.min(width, height) * distance) / k;
}

/** The rest points where the objects' markers show, and how near to them (vh) they stay up. */
export const RESTS = [520, 560, 600] as const;
export const MARKER_REACH = 14;

/** Near one of Act III's rest points, where the camera holds still and the rings show. */
export const nearRest = (vh: number): boolean =>
  RESTS.some((r) => Math.abs(vh - r) <= MARKER_REACH);
