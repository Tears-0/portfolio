/**
 * Natural Earth (1:110m land, public domain) to the hologram Earth's data: pure functions, so
 * the tests check them without the file. The land's outlines are the coastlines (the separate
 * coastline file holds the same shores), so one set of rings both fills the land and draws the
 * coast; the few edges Natural Earth adds where land is cut at 180° or closed at the South Pole
 * are skipped when the coast is drawn (atlas.ts).
 *
 * The downloaded GeoJSON is untrusted data: anything but plain polygon features with finite
 * longitudes and latitudes is refused, and only coordinates come out.
 */

import { STEP, type Atlas, type Position } from '../src/scenes/cosmos/atlas.ts';

export { STEP, unpack, type Atlas, type Position } from '../src/scenes/cosmos/atlas.ts';
export type Ring = Position[];

function fail(why: string): never {
  throw new Error(`Natural Earth data refused: ${why}`);
}

function position(value: unknown): Position {
  if (!Array.isArray(value) || value.length < 2) fail('a position is not [lon, lat]');
  const [lon, lat] = value as unknown[];
  if (typeof lon !== 'number' || typeof lat !== 'number') fail('a coordinate is not a number');
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) fail('a coordinate is not finite');
  if (Math.abs(lon) > 180.000001 || Math.abs(lat) > 90.000001)
    fail('a coordinate is off the globe');
  return [lon, lat];
}

function ring(value: unknown): Ring {
  if (!Array.isArray(value) || value.length < 4) fail('a ring has fewer than four points');
  return value.map(position);
}

/** Every ring (outer boundaries and any holes) of a FeatureCollection of polygons. */
export function readRings(json: unknown): Ring[] {
  const fc = json as { type?: unknown; features?: unknown };
  if (fc?.type !== 'FeatureCollection' || !Array.isArray(fc.features)) {
    fail('not a FeatureCollection');
  }
  return fc.features.flatMap((feature: unknown) => {
    const g = (feature as { geometry?: { type?: unknown; coordinates?: unknown } })?.geometry;
    if (g?.type !== 'Polygon' && g?.type !== 'MultiPolygon') {
      fail(`unexpected geometry ${String(g?.type)}`);
    }
    if (!Array.isArray(g.coordinates)) fail('a polygon has no coordinates');
    const polygons: unknown[] = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    return polygons.flatMap((rings) => {
      if (!Array.isArray(rings) || !rings.length) fail('a polygon has no rings');
      return rings.map(ring);
    });
  });
}

/** Distance from p to the segment a–b, in degrees (flat, which is plenty at this scale). */
function offSegment(p: Position, a: Position, b: Position): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = dx * dx + dy * dy;
  const t =
    len === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** Douglas–Peucker: the fewest points that stay within `tolerance` degrees of the line. */
export function simplify(points: readonly Position[], tolerance: number): Position[] {
  if (points.length <= 2) return points.slice();
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [from, to] = stack.pop()!;
    let worst = -1;
    let at = -1;
    for (let i = from + 1; i < to; i++) {
      const d = offSegment(points[i]!, points[from]!, points[to]!);
      if (d > worst) {
        worst = d;
        at = i;
      }
    }
    if (at >= 0 && worst > tolerance) {
      keep[at] = 1;
      stack.push([from, at], [at, to]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

/**
 * A closed ring (GeoJSON repeats the first point at the end; that copy is dropped) as flat
 * integers, each point after the first stored as the change from the one
 * before: [lon, lat, dlon, dlat, …], in 1 / STEP degrees (tenths: about 11 km, half a pixel on
 * the largest globe). Small numbers keep the JSON small.
 */
export function pack(points: readonly Position[]): number[] {
  const open = points.slice(0, -1);
  const out: number[] = [];
  let lon = 0;
  let lat = 0;
  for (const [x, y] of open) {
    const qx = Math.round(x * STEP);
    const qy = Math.round(y * STEP);
    if (out.length && qx === lon && qy === lat) continue;
    out.push(qx - lon, qy - lat);
    lon = qx;
    lat = qy;
  }
  return out;
}

/** The land file, simplified and packed for the browser. */
export function buildAtlas(landJson: unknown, tolerance = 0.1): Atlas {
  const land = readRings(landJson)
    .map((r) => pack(simplify(r, tolerance)))
    .filter((r) => r.length >= 6);
  return {
    source: 'Natural Earth 1:110m land (public domain), naturalearthdata.com',
    step: STEP,
    land,
  };
}
