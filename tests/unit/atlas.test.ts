import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildAtlas, pack, readRings, simplify } from '../../scripts/atlas-data';
import {
  CITIES,
  cityLights,
  coastlines,
  decodeGeography,
  toUnit,
  unpack,
  type Atlas,
  type Position,
} from '../../src/scenes/cosmos/atlas';

const atlas = JSON.parse(readFileSync('src/data/atlas.json', 'utf8')) as Atlas;
const square = (lon: number, lat: number, size = 2): Position[] => [
  [lon, lat],
  [lon + size, lat],
  [lon + size, lat + size],
  [lon, lat + size],
  [lon, lat],
];
const collection = (...coordinates: unknown[]) => ({
  type: 'FeatureCollection',
  features: coordinates.map((c) => ({
    type: 'Feature',
    geometry: { type: 'Polygon', coordinates: c },
  })),
});

describe('the atlas build (Natural Earth, treated as untrusted data)', () => {
  it('reads plain polygons and multipolygons', () => {
    const multi = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: { type: 'MultiPolygon', coordinates: [[square(0, 0)], [square(10, 10)]] },
        },
      ],
    };
    expect(readRings(collection([square(0, 0)]))).toHaveLength(1);
    expect(readRings(multi)).toHaveLength(2);
  });

  it('refuses anything else', () => {
    expect(() => readRings({ type: 'Feature' })).toThrow(/refused/);
    expect(() =>
      readRings(
        collection([
          [
            ['0', '0'],
            [1, 1],
            [2, 2],
            [0, 0],
          ],
        ]),
      ),
    ).toThrow(/number/);
    expect(() => readRings(collection([square(179.5, 0, 2)]))).toThrow(/off the globe/);
    expect(() =>
      readRings(
        collection([
          [
            [0, 0],
            [1, Number.NaN],
            [2, 2],
            [0, 0],
          ],
        ]),
      ),
    ).toThrow(/finite/);
    const line = {
      type: 'FeatureCollection',
      features: [
        {
          geometry: {
            type: 'LineString',
            coordinates: [
              [0, 0],
              [1, 1],
            ],
          },
        },
      ],
    };
    expect(() => readRings(line)).toThrow(/geometry/);
  });

  it('simplifies within its tolerance and keeps the ends', () => {
    const wiggle: Position[] = Array.from({ length: 50 }, (_, i) => [i / 10, (i % 2) * 0.01]);
    const out = simplify(wiggle, 0.05);
    expect(out[0]).toEqual(wiggle[0]);
    expect(out.at(-1)).toEqual(wiggle.at(-1));
    expect(out.length).toBeLessThan(5);
    expect(simplify(wiggle, 0.001)).toHaveLength(50);
  });

  it('packs a ring into small integers and back, within a tenth of a degree', () => {
    const ring = square(101.69, 3.14);
    const packed = pack(ring);
    expect(packed.every(Number.isInteger)).toBe(true);
    const back = unpack(packed);
    expect(back).toHaveLength(4); // the closing copy is dropped
    back.forEach(([lon, lat], i) => {
      expect(Math.abs(lon - ring[i]![0])).toBeLessThanOrEqual(0.05);
      expect(Math.abs(lat - ring[i]![1])).toBeLessThanOrEqual(0.05);
    });
    expect(buildAtlas(collection([ring])).land).toEqual([packed]);
  });
});

describe('the atlas the site ships', () => {
  const land = atlas.land.map((r) => unpack(r, atlas.step));

  it('is Natural Earth 1:110m land, credited, and stays small', () => {
    expect(atlas.source).toMatch(/Natural Earth/);
    expect(land.length).toBeGreaterThan(100);
    expect(JSON.stringify(atlas).length).toBeLessThan(30_000);
    for (const ring of land) {
      for (const [lon, lat] of ring) {
        expect(Math.abs(lon)).toBeLessThanOrEqual(180);
        expect(Math.abs(lat)).toBeLessThanOrEqual(90);
      }
    }
  });

  it('has the Malay Peninsula, where the windows are pinned', () => {
    const near = land.some((ring) =>
      ring.some(([lon, lat]) => Math.abs(lon - 101.5) < 1.5 && Math.abs(lat - 3) < 1.5),
    );
    expect(near).toBe(true);
  });

  it('draws the coast without the edges where land is cut at 180° or the South Pole', () => {
    const cut: Position[] = [
      [170, 60],
      [180, 60],
      [180, 70],
      [170, 70],
    ];
    const lines = coastlines([cut]);
    for (const line of lines) {
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1]!, line[i]!];
        expect(a[0] === 180 && b[0] === 180).toBe(false);
      }
    }
    // The other three sides survive as one line, and an uncut ring closes on itself.
    expect(lines).toHaveLength(1);
    expect(lines[0]).toHaveLength(4);
    const closed = coastlines([square(0, 0).slice(0, 4)]);
    expect(closed[0]).toHaveLength(5);
    const geo = decodeGeography(atlas);
    expect(geo.coast.starts.length).toBeGreaterThan(land.length);
  });
});

describe('the city lights', () => {
  it('fall around real cities, the same on every visit', () => {
    const a = cityLights();
    const b = cityLights();
    expect(a.points).toEqual(b.points);
    const total = CITIES.reduce((n, [, , w]) => n + w * 7, 0);
    expect(a.size.length).toBe(total);
    for (let i = 0; i < a.size.length; i++) {
      const len = Math.hypot(a.points[i * 3]!, a.points[i * 3 + 1]!, a.points[i * 3 + 2]!);
      expect(len).toBeCloseTo(1, 5);
    }
    expect(
      CITIES.some(([lat, lon]) => Math.abs(lat - 3.14) < 0.1 && Math.abs(lon - 101.69) < 0.1),
    ).toBe(true);
  });

  it('use one convention for latitude and longitude', () => {
    expect(toUnit(0, 0)).toEqual([0, 0, 1]);
    const [x, y, z] = toUnit(90, 0);
    expect([x, y, z].map((v) => Math.round(v * 1e6) / 1e6)).toEqual([0, 1, 0]);
    expect(toUnit(0, 90)[0]).toBeCloseTo(1, 6);
  });
});
