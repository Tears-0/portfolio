/**
 * Transition A's dive (A-3) and the planet at its end (A-4), as plain camera arithmetic: a
 * perspective camera that starts looking straight at Sol (so the cut at 190 vh matches) and
 * ends close to the third planet, which then fills the globe's frame exactly where Act II's
 * hologram Earth will stand.
 *
 * World units: AU, Sol at the origin, the ecliptic in the x–z plane, y up.
 */

export type V3 = readonly [number, number, number];

export interface Camera {
  pos: V3;
  target: V3;
  /** Vertical field of view, radians. */
  fov: number;
}

export interface Projected {
  x: number;
  y: number;
  /** Distance in front of the camera. */
  z: number;
  /** Screen px per world unit at that distance. */
  scale: number;
}

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const norm = (a: V3): V3 => mul(a, 1 / (Math.hypot(...a) || 1));
const lerp3 = (a: V3, b: V3, t: number): V3 => add(a, mul(sub(b, a), t));

/** The camera's right, up and forward directions. */
export function basis(cam: Camera): { right: V3; up: V3; forward: V3 } {
  const forward = norm(sub(cam.target, cam.pos));
  const right = norm(cross(forward, [0, 1, 0]));
  return { right, up: cross(right, forward), forward };
}

/** Screen px per world unit at distance 1, for a view `height` px tall. */
export const focal = (height: number, fov: number): number => height / 2 / Math.tan(fov / 2);

/** Where `p` lands on a `width` × `height` screen, or null when it is behind the camera. */
export function project(p: V3, cam: Camera, width: number, height: number): Projected | null {
  const { right, up, forward } = basis(cam);
  const d = sub(p, cam.pos);
  const z = dot(d, forward);
  if (z <= 1e-4) return null;
  const scale = focal(height, cam.fov) / z;
  return { x: width / 2 + dot(d, right) * scale, y: height / 2 - dot(d, up) * scale, z, scale };
}

/** Mercury to Mars: orbit radii (AU) and where each planet stands on its orbit (radians). */
export const ORBITS: readonly number[] = [0.39, 0.72, 1, 1.52];
export const PLANET_ANGLES: readonly number[] = [0.9, 4.1, 2.35, 5.3];
/** Earth: the third planet, drawn this big (AU) so it reads before the camera arrives. */
export const EARTH = 2;
export const EARTH_RADIUS = 0.03;
export const FOV = (50 * Math.PI) / 180;
/** Where the dive starts: high above the ecliptic, looking at Sol. */
export const START: V3 = [0, 2.6, 7.2];

export const orbitPoint = (orbit: number, angle: number): V3 => [
  ORBITS[orbit]! * Math.cos(angle),
  0,
  ORBITS[orbit]! * Math.sin(angle),
];

export const earthPosition = (): V3 => orbitPoint(EARTH, PLANET_ANGLES[EARTH]!);

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const smooth = (n: number) => {
  const t = clamp01(n);
  return t * t * (3 - 2 * t);
};

/** How far round from Sol's side the camera arrives (radians): Sol lights the planet from the side. */
export const APPROACH_TURN = 1.2;

/** The direction the camera arrives from, seen from the planet: from Sol's side, turned, raised. */
function approachFrom(earth: V3): V3 {
  const toSol = norm(mul(earth, -1));
  const c = Math.cos(APPROACH_TURN);
  const s = Math.sin(APPROACH_TURN);
  const turned: V3 = [toSol[0] * c + toSol[2] * s, toSol[1], -toSol[0] * s + toSol[2] * c];
  return norm(add(turned, [0, 0.25, 0]));
}

/**
 * Where the light comes from on the planet's face, for a camera: x right, y up, z toward the
 * viewer (the frame planet.ts shades in).
 */
export function sunOnPlanet(cam: Camera): V3 {
  const { right, up, forward } = basis(cam);
  const toSol = norm(mul(earthPosition(), -1));
  return [dot(toSol, right), dot(toSol, up), -dot(toSol, forward)];
}

/**
 * The camera `progress` (0–1) of the way through the dive, for a screen `height` px tall that
 * should end with Earth `globeRadius` px across its radius. It arrives from Sol's side, so the
 * day side faces the viewer, a little above the ecliptic.
 */
export function diveCamera(progress: number, globeRadius: number, height: number): Camera {
  const p = clamp01(progress);
  const earth = earthPosition();
  const approach = approachFrom(earth);
  const arrive = focal(height, FOV) * (EARTH_RADIUS / Math.max(1, globeRadius));
  const end = add(earth, mul(approach, arrive));
  // The target swings from Sol to Earth early, so the planet is centred well before arrival.
  const target = lerp3([0, 0, 0], earth, smooth(p * 1.8));
  // Distance closes in log space: steady at first, then the last stretch rushes in.
  const e = easeInOut(p);
  const fromEarth = sub(START, earth);
  const startDistance = Math.hypot(...fromEarth);
  const distance = Math.exp(Math.log(startDistance) * (1 - e) + Math.log(arrive) * e);
  const direction = norm(lerp3(norm(fromEarth), approach, smooth(p * 1.3)));
  const pos = p >= 1 ? end : add(earth, mul(direction, distance));
  return { pos, target, fov: FOV };
}

/**
 * A point on a unit sphere at `lat`, `lon` (radians), turned by `spin` about its axis and
 * tipped `tilt` toward the viewer: x right, y up, z toward the viewer (front when z > 0).
 */
export function spherePoint(lat: number, lon: number, spin: number, tilt: number): V3 {
  const x = Math.cos(lat) * Math.sin(lon + spin);
  const y = Math.sin(lat);
  const z = Math.cos(lat) * Math.cos(lon + spin);
  return [x, y * Math.cos(tilt) - z * Math.sin(tilt), y * Math.sin(tilt) + z * Math.cos(tilt)];
}

/** The globe's place on screen: Act II's hologram Earth stands here too (R5). */
export function globeFrame(
  width: number,
  height: number,
): { cx: number; cy: number; radius: number } {
  return { cx: width / 2, cy: height / 2, radius: Math.round(0.3 * Math.min(width, height)) };
}

/** The star map's place on screen: Sol at the middle, clear of the gauge and the edges. */
export function mapFrame(
  width: number,
  height: number,
): { cx: number; cy: number; radius: number } {
  const radius = Math.max(120, Math.min(width / 2 - 170, height / 2 - 64));
  return { cx: width / 2, cy: height / 2, radius: Math.round(radius) };
}

/** The 3D tilt the CSS map uses (perspective, then rotateX, then scale), on a map point. */
export function tiltPoint(
  u: number,
  v: number,
  frame: { cx: number; cy: number; radius: number },
  tilt: number,
  pull: number,
): { x: number; y: number; scale: number } {
  const X = u * frame.radius * pull;
  const Y = v * frame.radius * pull;
  const p = frame.radius * PERSPECTIVE;
  const z = Y * Math.sin(tilt);
  const s = p / (p - z);
  return { x: frame.cx + X * s, y: frame.cy + Y * Math.cos(tilt) * s, scale: s * pull };
}

/** The CSS perspective distance, as a multiple of the map's radius. */
export const PERSPECTIVE = 3;
