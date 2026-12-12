/**
 * The hologram Earth's geography, decoded for drawing: Natural Earth's 1:110m land
 * (src/data/atlas.json, built by scripts/build-atlas.ts) as unit vectors, split into coastlines,
 * plus the graticule and the city lights. Everything here is computed once; the renderer only
 * rotates and projects it (hologram.ts).
 *
 * No imports, so the build script and the tests can load it as it is.
 */

/** Units per degree in atlas.json. */
export const STEP = 10;

export interface Atlas {
  source: string;
  step: number;
  /** Land rings: [lon, lat, dlon, dlat, …] in 1 / step degrees, closed implicitly. */
  land: number[][];
}

export type Position = readonly [number, number];

/** A packed ring back to [lon, lat] degrees. */
export function unpack(packed: readonly number[], step = STEP): Position[] {
  const out: Position[] = [];
  let lon = 0;
  let lat = 0;
  for (let i = 0; i + 1 < packed.length; i += 2) {
    lon += packed[i]!;
    lat += packed[i + 1]!;
    out.push([lon / step, lat / step]);
  }
  return out;
}

const RAD = Math.PI / 180;

/** Latitude and longitude (degrees) to a unit vector: x east at 0°, y north, z out at 0° 0°. */
export function toUnit(lat: number, lon: number): [number, number, number] {
  const c = Math.cos(lat * RAD);
  return [c * Math.sin(lon * RAD), Math.sin(lat * RAD), c * Math.cos(lon * RAD)];
}

/**
 * Polylines as one flat array of unit vectors, [x, y, z, x, y, z, …], with `starts` marking
 * where each line begins (and a final entry at the end), so the renderer walks them without
 * allocating.
 */
export interface Lines {
  points: Float32Array;
  starts: Uint32Array;
}

function packLines(lines: Position[][]): Lines {
  const total = lines.reduce((n, l) => n + l.length, 0);
  const points = new Float32Array(total * 3);
  const starts = new Uint32Array(lines.length + 1);
  let k = 0;
  lines.forEach((line, i) => {
    starts[i] = k / 3;
    for (const [lon, lat] of line) {
      const [x, y, z] = toUnit(lat, lon);
      points[k++] = x;
      points[k++] = y;
      points[k++] = z;
    }
  });
  starts[lines.length] = k / 3;
  return { points, starts };
}

/** Natural Earth closes land cut at 180° and at the South Pole with edges that are not coast. */
const cut = (a: Position, b: Position) =>
  (Math.abs(a[0]) > 179.95 && Math.abs(b[0]) > 179.95) || (a[1] < -89.95 && b[1] < -89.95);

/** The coast: every ring closed back to its start, broken wherever an edge is a cut. */
export function coastlines(rings: readonly Position[][]): Position[][] {
  const out: Position[][] = [];
  for (const ring of rings) {
    if (ring.length < 2) continue;
    const closed = [...ring, ring[0]!];
    // Start just after a cut, if there is one, so no line wraps through it.
    const first = closed.findIndex((p, i) => i > 0 && cut(closed[i - 1]!, p));
    const order = first < 0 ? closed : [...closed.slice(first), ...closed.slice(1, first)];
    let line: Position[] = [order[0]!];
    for (let i = 1; i < order.length; i++) {
      if (cut(order[i - 1]!, order[i]!)) {
        if (line.length > 1) out.push(line);
        line = [order[i]!];
      } else line.push(order[i]!);
    }
    if (line.length > 1) out.push(line);
  }
  return out;
}

/** Latitudes every 20° (to ±60°) and meridians every 20°, finely enough to look round. */
export function graticule(): Position[][] {
  const lines: Position[][] = [];
  for (let lat = -60; lat <= 60; lat += 20) {
    lines.push(Array.from({ length: 73 }, (_, i): Position => [-180 + i * 5, lat]));
  }
  for (let lon = -180; lon < 180; lon += 20) {
    lines.push(Array.from({ length: 37 }, (_, i): Position => [lon, -90 + i * 5]));
  }
  return lines;
}

/**
 * The night side's city lights: a few dozen of the world's largest metropolitan areas (public
 * facts: latitude, longitude, and a weight of 1–3 for size), each a small seeded scatter of
 * points, so the lights fall where people live and not across deserts and ice.
 */
// prettier-ignore
export const CITIES: readonly (readonly [number, number, number])[] = [
  [35.68, 139.69, 3], [34.69, 135.5, 2], [37.57, 126.98, 3], [39.9, 116.4, 3],
  [31.23, 121.47, 3], [23.13, 113.26, 3], [22.32, 114.17, 2], [29.56, 106.55, 2],
  [30.57, 104.07, 2], [30.59, 114.31, 2], [25.03, 121.57, 2], [14.6, 120.98, 2],
  [13.76, 100.5, 2], [10.82, 106.63, 2], [21.03, 105.85, 1], [3.14, 101.69, 2],
  [1.35, 103.82, 2], [1.49, 103.74, 1], [-6.21, 106.85, 3], [-7.25, 112.75, 1],
  [5.41, 100.33, 1], [16.84, 96.17, 1], [23.81, 90.41, 3], [22.57, 88.36, 2],
  [28.61, 77.21, 3], [19.08, 72.88, 3], [12.97, 77.59, 2], [13.08, 80.27, 2],
  [17.39, 78.49, 2], [24.86, 67.01, 2], [31.55, 74.34, 2], [35.69, 51.39, 2],
  [24.71, 46.68, 1], [25.2, 55.27, 1], [41.01, 28.98, 2], [30.04, 31.24, 3],
  [6.52, 3.38, 2], [-4.44, 15.27, 1], [-1.29, 36.82, 1], [-26.2, 28.05, 2],
  [55.76, 37.62, 2], [51.51, -0.13, 2], [48.86, 2.35, 2], [40.42, -3.7, 1],
  [52.52, 13.4, 1], [41.9, 12.5, 1], [45.46, 9.19, 1], [52.37, 4.9, 1],
  [51.46, 7.01, 1], [52.23, 21.01, 1], [40.71, -74.01, 3], [34.05, -118.24, 3],
  [41.88, -87.63, 2], [29.76, -95.37, 2], [32.78, -96.8, 1], [33.75, -84.39, 1],
  [25.76, -80.19, 1], [38.91, -77.04, 1], [43.65, -79.38, 2], [37.77, -122.42, 1],
  [47.61, -122.33, 1], [19.43, -99.13, 3], [-23.55, -46.63, 3], [-22.91, -43.17, 2],
  [-34.6, -58.38, 2], [-12.05, -77.04, 2], [4.71, -74.07, 2], [-33.45, -70.67, 1],
  [-33.87, 151.21, 2], [-37.81, 144.96, 2], [-31.95, 115.86, 1], [-27.47, 153.03, 1],
  [-36.85, 174.76, 1],
];

/** mulberry32: the same lights on every visit. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Each city as `weight × 7` lights scattered around it (a rough Gaussian, wider for larger ones). */
export function cityLights(seed = 2099): { points: Float32Array; size: Float32Array } {
  const random = seeded(seed);
  const gauss = () => (random() + random() + random() - 1.5) / 1.5;
  const lights: [number, number, number][] = [];
  for (const [lat, lon, weight] of CITIES) {
    const spread = 0.35 + 0.35 * weight;
    for (let i = 0; i < weight * 7; i++) {
      const dlat = gauss() * spread;
      const dlon = (gauss() * spread) / Math.max(0.3, Math.cos(lat * RAD));
      lights.push([lat + dlat, lon + dlon, i === 0 ? 1.6 : 0.7 + 0.6 * random()]);
    }
  }
  const points = new Float32Array(lights.length * 3);
  const size = new Float32Array(lights.length);
  lights.forEach(([lat, lon, s], i) => {
    points.set(toUnit(lat, lon), i * 3);
    size[i] = s;
  });
  return { points, size };
}

export interface Geography {
  coast: Lines;
  graticule: Lines;
  lights: { points: Float32Array; size: Float32Array };
  /** The land rings in degrees, for filling (the real planet's continents). */
  land: Position[][];
}

/** atlas.json, ready to draw. The graticule and lights need no data, so they come first. */
export function decodeGeography(atlas?: Atlas): Geography {
  const land = atlas ? atlas.land.map((r) => unpack(r, atlas.step)) : [];
  return {
    coast: packLines(coastlines(land)),
    graticule: packLines(graticule()),
    lights: cityLights(),
    land,
  };
}
