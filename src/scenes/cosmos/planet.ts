/**
 * The third planet at the end of the dive (A-3, A-4): deep ocean, Natural Earth's continents
 * (green to dry tan, ice toward the poles), banded, wind-torn cloud, a soft terminator, a sun
 * glint and blue air at the limb, shaded per pixel once (it does not turn during the scan) and
 * then drawn at any size. It is turned exactly as the hologram below the scan line is, so the
 * coastlines meet across it.
 */

export type V3 = readonly [number, number, number];

/** How the planet is turned (as globe.ts orients the hologram), and where its land is. */
export interface PlanetGlobe {
  spin: number;
  tilt: number;
  /** 0–1: how much of the point at this latitude and longitude (degrees) is land. */
  land?: (lat: number, lon: number) => number;
}

/** Before the turn is known: Earth's axial tilt, leaned toward the viewer. */
const DEFAULT_GLOBE: PlanetGlobe = { spin: 0, tilt: 0.41 };

function hash3(x: number, y: number, z: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440670441)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const fade = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Smooth value noise in 3D, 0–1. */
export function noise3(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = fade(x - ix);
  const fy = fade(y - iy);
  const fz = fade(z - iz);
  const corner = (dx: number, dy: number, dz: number) => hash3(ix + dx, iy + dy, iz + dz);
  return mix(
    mix(mix(corner(0, 0, 0), corner(1, 0, 0), fx), mix(corner(0, 1, 0), corner(1, 1, 0), fx), fy),
    mix(mix(corner(0, 0, 1), corner(1, 0, 1), fx), mix(corner(0, 1, 1), corner(1, 1, 1), fx), fy),
    fz,
  );
}

/** Fractal noise: `octaves` layers of noise3, each twice as fine and half as strong, 0–1. */
export function fbm3(x: number, y: number, z: number, octaves: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise3(x, y, z);
    norm += amp;
    x *= 2.03;
    y *= 2.03;
    z *= 2.03;
    amp *= 0.5;
  }
  return sum / norm;
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * The planet's disc as RGBA, `size` px square (the disc fills it). `light` points toward Sol in
 * screen space: x right, y up, z toward the viewer.
 */
export function planetPixels(
  size: number,
  light: V3,
  globe: PlanetGlobe = DEFAULT_GLOBE,
): Uint8ClampedArray {
  const data = new Uint8ClampedArray(size * size * 4);
  const R = size / 2;
  const len = Math.hypot(...light) || 1;
  const [lx, ly, lz] = [light[0] / len, light[1] / len, light[2] / len];
  // The half vector between the light and the viewer, for the ocean's glint.
  const hl = Math.hypot(lx, ly, lz + 1) || 1;
  const [hx, hy, hz] = [lx / hl, ly / hl, (lz + 1) / hl];
  const ct = Math.cos(globe.tilt);
  const st = Math.sin(globe.tilt);
  const cs = Math.cos(globe.spin);
  const ss = Math.sin(globe.spin);
  for (let j = 0; j < size; j++) {
    const y = (R - (j + 0.5)) / R;
    for (let i = 0; i < size; i++) {
      const x = (i + 0.5 - R) / R;
      const rr = x * x + y * y;
      if (rr > 1) continue;
      const z = Math.sqrt(1 - rr);
      // The planet's own frame (undoing the tilt, then the turn), so the clouds follow its
      // latitudes and the land is where it is on Earth.
      const by = y * ct + z * st;
      const z1 = -y * st + z * ct;
      const bx = x * cs - z1 * ss;
      const bz = x * ss + z1 * cs;
      const warp = fbm3(bx * 1.6 + 7, by * 1.6, bz * 1.6, 2) - 0.5;
      const c = fbm3(bx * 2.2 + warp * 2.2, by * 6 + warp * 1.6, bz * 2.2 + warp, 4);
      const lat = Math.abs(by);
      // Cloud gathers in bands (the tropics and the stormy mid-latitudes) and thins elsewhere.
      const band = 0.75 + 0.25 * Math.cos(lat * 9);
      const cloud = smoothstep(0.44, 0.7, c * band + 0.06) * 0.92;
      const land =
        globe.land?.((Math.asin(by) * 180) / Math.PI, (Math.atan2(bx, bz) * 180) / Math.PI) ?? 0;
      // Ice: the poles' sea ice, and land from about 65° (Greenland, Antarctica).
      const ice = Math.max(
        smoothstep(0.88, 0.95, lat + 0.03 * (c - 0.5)),
        land * smoothstep(0.86, 0.93, lat + 0.06 * (c - 0.5)),
      );
      const white = Math.max(cloud, ice);
      const deep = noise3(bx * 3 + 3, by * 3, bz * 3);
      // Land: green in the wet tropics and high latitudes, dry tan in the subtropical belts.
      const dry = smoothstep(
        0.45,
        0.8,
        Math.exp(-(((lat - 0.42) / 0.16) ** 2)) + 0.5 * (deep - 0.5),
      );
      const ground = [mix(38, 150, dry), mix(70, 124, dry), mix(34, 82, dry)];
      const sea = [mix(4, 14, deep), mix(20, 46, deep), mix(48, 96, deep)];
      const ocean = sea.map((v, ch) => mix(v, ground[ch]!, land));
      const ndl = x * lx + y * ly + z * lz;
      const day = smoothstep(-0.14, 0.28, ndl);
      const lit = Math.max(0, ndl) ** 0.8 * 1.05 + 0.06 * day;
      const limb = 0.62 + 0.38 * z;
      const glint =
        (1 - white) * (1 - land) * day * Math.max(0, x * hx + y * hy + z * hz) ** 160 * 120;
      const air = (1 - z) ** 3 * (0.1 + 0.9 * day) * 0.7;
      const k = (j * size + i) * 4;
      for (let ch = 0; ch < 3; ch++) {
        const surface = mix(ocean[ch]!, [236, 242, 250][ch]!, white);
        const night = [3, 7, 16][ch]!;
        const v =
          (surface * lit * limb + glint) * day + night * (1 - day) + [90, 150, 255][ch]! * air;
        data[k + ch] = v;
      }
      // Antialias the rim across its last pixel.
      data[k + 3] = Math.min(1, (1 - Math.sqrt(rr)) * R + 0.5) * 255;
    }
  }
  return data;
}

/** The planet rendered into its own canvas, `size` px square. */
export function planetSprite(size: number, light: V3, globe?: PlanetGlobe): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(size, size);
  image.data.set(planetPixels(size, light, globe));
  ctx.putImageData(image, 0, 0);
  return canvas;
}
