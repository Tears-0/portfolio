import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { KEYS, SHOWN, shotAt } from '../../src/scenes/room/camera';
import {
  MODELLED,
  OBJECTS,
  PHOTO_SLOTS,
  SCREEN,
  SOLIDS,
  facesOf,
  type V3,
} from '../../src/scenes/room/model';

/** The packed Blender models (npm run models:room), read as the GLB they are inside. */
const packed = readFileSync('src/assets/models/room/room.bin');
const glb = gunzipSync(packed);
interface Bounds {
  min: number[];
  max: number[];
}
const file = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString()) as {
  scenes: [{ extras: { bounds: Record<string, Bounds>; path: V3[] } }];
  nodes: { name: string; mesh: number; scale: number[] }[];
  meshes: { primitives: { indices: number; attributes: Record<string, number> }[] }[];
  accessors: { count: number; min?: number[]; max?: number[] }[];
};
const { bounds, path } = file.scenes[0].extras;

/** The box the plain solids of one model fill. */
const planned = (ids: RegExp): Bounds => {
  const points = SOLIDS.filter((s) => ids.test(s.id)).flatMap((s) =>
    facesOf(s).flatMap((f) => f.points),
  );
  return {
    min: [0, 1, 2].map((k) => Math.min(...points.map((p) => p[k]!))),
    max: [0, 1, 2].map((k) => Math.max(...points.map((p) => p[k]!))),
  };
};

describe("the room's Blender models", () => {
  it('replace every solid they name, and only whole ones', () => {
    for (const [model, ids] of Object.entries(MODELLED)) {
      expect(bounds[model], model).toBeDefined();
      expect(SOLIDS.filter((s) => ids.test(s.id)).length, model).toBeGreaterThan(0);
    }
    // The mouse is the models' own: the plain room never had one.
    expect(Object.keys(bounds).sort()).toEqual([...Object.keys(MODELLED), 'mouse'].sort());
    // Each solid belongs to one model at most.
    for (const { id } of SOLIDS)
      expect(Object.values(MODELLED).filter((ids) => ids.test(id)).length, id).toBeLessThan(2);
  });

  it("stand where the plan's solids do, to within 6 cm", () => {
    const off: string[] = [];
    for (const [model, ids] of Object.entries(MODELLED)) {
      const plan = planned(ids);
      const near = model === 'rod' ? 0.09 : 0.06; // the rod's ends are knobs, past the plain one's
      for (const side of ['min', 'max'] as const)
        for (const k of [0, 1, 2]) {
          const by = bounds[model]![side][k]! - plan[side][k]!;
          if (Math.abs(by) > near) off.push(`${model} ${side} ${'xyz'[k]}: ${by.toFixed(3)} m`);
        }
    }
    expect(off).toEqual([]);
  });

  it('are where their markers point', () => {
    for (const { id, anchor } of OBJECTS) {
      const box = bounds[id];
      if (!box) continue; // the campus is outside, and not a model
      anchor.forEach((v, k) => {
        expect(v, `${id} ${k}`).toBeGreaterThan(box.min[k]! - 0.04);
        expect(v, `${id} ${k}`).toBeLessThan(box.max[k]! + 0.04);
      });
    }
    expect(OBJECTS.filter((o) => bounds[o.id]).length).toBe(OBJECTS.length - 1);
  });

  it('leave the screen and the photos clear: the monitor frames one, the pins hold the others', () => {
    const { min, max } = bounds.monitor!;
    expect(min[0]).toBeLessThan(SCREEN.at[0] - SCREEN.width / 2);
    expect(max[0]).toBeGreaterThan(SCREEN.at[0] + SCREEN.width / 2);
    expect(max[1]).toBeGreaterThan(SCREEN.at[1] + SCREEN.height / 2);
    for (const { at } of PHOTO_SLOTS) {
      expect(at[0]).toBeGreaterThan(bounds.pins!.min[0]! - 0.02);
      expect(at[0]).toBeLessThan(bounds.pins!.max[0]! + 0.02);
      expect(at[2]).toBeGreaterThan(bounds.board!.min[2]!);
    }
  });

  it('were cut for the path the camera really takes (faces it cannot see are left out)', () => {
    const away = (p: V3, a: V3, b: V3) => {
      const d = b.map((v, i) => v - a[i]!);
      const along = d.reduce((sum, v, i) => sum + v * (p[i]! - a[i]!), 0);
      const t = Math.min(1, Math.max(0, along / d.reduce((sum, v) => sum + v * v, 0)));
      return Math.hypot(...p.map((v, i) => v - a[i]! - d[i]! * t));
    };
    for (const aspect of [0.8, 1.33, 1.78, 2.4])
      for (let vh = Math.max(SHOWN.from, KEYS[0]![0]); vh <= SHOWN.to; vh += 2) {
        const { eye } = shotAt(vh, aspect);
        const off = Math.min(...path.slice(1).map((b, i) => away(eye, path[i]!, b)));
        expect(off, `${vh} vh at ${aspect}:1`).toBeLessThan(0.05);
      }
  });

  it('hold to the frame budget: four meshes, few triangles, a small download', () => {
    expect(file.nodes.map((n) => n.name)).toEqual(['still', 'still-ink', 'sway', 'sway-ink']);
    const primitives = file.meshes.flatMap((m) => m.primitives);
    expect(primitives.length).toBe(4);
    const triangles = primitives.reduce((sum, p) => sum + file.accessors[p.indices]!.count / 3, 0);
    expect(triangles).toBeLessThan(30_000);
    expect(packed.length).toBeLessThan(260 * 1024);
  });
});
