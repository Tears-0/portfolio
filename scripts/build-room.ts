/**
 * Builds Act III's furniture and objects: runs Blender on scripts/models/room.py, then packs what
 * it made into src/assets/models/room/room.bin for the browser (src/scenes/room/build.ts): a GLB,
 * gzipped here because a host may serve models uncompressed (it halves the download).
 *
 *   npm run models:room                         BLENDER_EXE names Blender if it is not found
 *   npm run models:room -- --blend=<file>       also keeps the scene, to look at in Blender
 *
 * Packing: everything still becomes one mesh, and the curtain, which sways, another. Each comes
 * with a second mesh for the dark edge line: the same shapes with one averaged normal per corner,
 * so the line has no gaps at sharp edges. The noon light never moves, so its shadows are worked
 * out here: each part is flattened along the light onto the desk, the floor and the back wall.
 */
import { Document, NodeIO, type Buffer as GlbBuffer } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMeshQuantization } from '@gltf-transform/extensions';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { LIGHT, shaded, unit, type V3 } from '../src/scenes/room/light.ts';
import { runBlender } from './blender.ts';

const OUT = 'src/assets/models/room/room.bin';
/** Positions are stored as 16-bit fractions of this many metres (about 0.1 mm a step). */
const SPAN = 4;

interface Part {
  /** The object it belongs to (desk, monitor…), from `<model>/<part>`. */
  model: string;
  name: string;
  triangles: { at: V3[]; normals: V3[]; colour: string; plain: boolean }[];
}

const model = (): Promise<Part[]> =>
  runBlender(
    'scripts/models/room.py',
    (folder) => join(folder, 'room-raw.glb'),
    async (folder) => {
      const doc = await new NodeIO()
        .registerExtensions(ALL_EXTENSIONS)
        .read(join(folder, 'room-raw.glb'));
      return doc
        .getRoot()
        .listNodes()
        .filter((node) => node.getMesh())
        .map((node) => {
          const part: Part = {
            model: node.getName().split('/')[0]!,
            name: node.getName(),
            triangles: [],
          };
          for (const prim of node.getMesh()!.listPrimitives()) {
            const [colour = '', plain] = (prim.getMaterial()?.getName() ?? '').split('|');
            if (!/^#[0-9a-f]{6}$/.test(colour)) throw new Error(`${part.name}: colour "${colour}"`);
            const position = prim.getAttribute('POSITION')!;
            const normal = prim.getAttribute('NORMAL')!;
            const index = prim.getIndices()!.getArray()!;
            const read = (from: typeof position, i: number) =>
              from.getElement(i, []) as unknown as V3;
            for (let i = 0; i < index.length; i += 3) {
              const ids = [index[i]!, index[i + 1]!, index[i + 2]!];
              const at = ids.map((k) => read(position, k));
              if (area(at) < 1e-10) continue; // nothing to see
              const normals = ids.map((k) => read(normal, k));
              part.triangles.push({ at, normals, colour, plain: plain !== undefined });
            }
          }
          return part;
        });
    },
  );

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function area([a, b, c]: V3[]) {
  return Math.hypot(...cross(sub(b!, a!), sub(c!, a!))) / 2;
}

/**
 * Where the camera goes (camera.ts's set-ups: from the window to the room, the desk, the wall and
 * the monitor), as points along the way. It never leaves this path, so a face that points away
 * from all of it is never seen; and the edge line, drawn from inside, needs only those that do
 * point away from somewhere on it.
 */
const PATH: readonly V3[] = [
  [-0.7, 1.42, -0.6],
  [0.1, 1.4, 3.5],
  [-0.15, 1.3, 1.95],
  [0.2, 1.45, 2.6],
  [-0.22, 1.2, 1.5],
  [-0.25, 1.06, 0.65],
];
const EYES = PATH.slice(1).flatMap((b, i) => {
  const a = PATH[i]!;
  return Array.from({ length: 9 }, (_, k): V3 => {
    const t = k / 8;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  });
});
/** How many of the camera's places see the face's front, with a little leeway for the curtain. */
function seenFrom(at: readonly V3[]): number {
  const face = unit(cross(sub(at[1]!, at[0]!), sub(at[2]!, at[0]!)));
  return EYES.filter((eye) => dot(face, unit(sub(eye, at[0]!))) > -0.04).length;
}
const seen = (at: readonly V3[]) => seenFrom(at) > 0;
const seenBehind = (at: readonly V3[]) => seenFrom([at[0]!, at[2]!, at[1]!]) > 0;

/** Corners collected once each, as the attributes they will be written as. */
class Mesh {
  private readonly ids = new Map<string, number>();
  readonly position: number[] = [];
  /** The edge line's direction, or the corner's colour and how it faces the light. */
  readonly other: number[] = [];
  readonly index: number[] = [];

  private corner(at: V3, other: number[], scope = '') {
    const p = at.map((v) => Math.round((v / SPAN) * 32767));
    const key = `${scope}${p.join()}|${other.join()}`;
    let id = this.ids.get(key);
    if (id === undefined) {
      id = this.position.length / 3;
      this.ids.set(key, id);
      this.position.push(...p);
      this.other.push(...other);
    }
    this.index.push(id);
  }

  /**
   * A face in its colour. The light never moves, so a corner keeps only how far it faces it, in
   * one byte (128 is edge-on): all or nothing on a flat face, whose corners are then shared.
   */
  face(at: readonly V3[], normals: readonly V3[], colour: string) {
    const rgb = [1, 3, 5].map((k) => parseInt(colour.slice(k, k + 2), 16));
    const flat = normals.every((n) => dot(n, normals[0]!) > 0.9999);
    at.forEach((p, i) => {
      const facing = dot(normals[i]!, LIGHT);
      this.corner(p, [...rgb, flat ? (facing > 0 ? 255 : 0) : Math.round(128 + facing * 127)]);
    });
  }

  edge(p: V3, out: V3, scope: string) {
    this.corner(
      p,
      out.map((v) => Math.round(v * 127)),
      scope,
    );
  }
}

/** The part's edge line: every corner pushed out along the average of the faces that meet there. */
function outline(part: Part, into: Mesh) {
  const inked = part.triangles.filter((t) => !t.plain);
  const key = (p: V3) => p.map((v) => Math.round(v * 20000)).join();
  const sums = new Map<string, [number, number, number]>();
  for (const { at } of inked) {
    const face = unit(cross(sub(at[1]!, at[0]!), sub(at[2]!, at[0]!)));
    at.forEach((p, i) => {
      // Weighted by the angle at the corner, so a face cut into more triangles counts no more.
      const [a, b] = [unit(sub(at[(i + 1) % 3]!, p)), unit(sub(at[(i + 2) % 3]!, p))];
      const angle = Math.acos(Math.min(1, Math.max(-1, dot(a, b))));
      const sum = sums.get(key(p)) ?? [0, 0, 0];
      for (const k of [0, 1, 2] as const) sum[k] += face[k] * angle;
      sums.set(key(p), sum);
    });
  }
  for (const { at } of inked.filter((t) => seenBehind(t.at)))
    for (const p of at) into.edge(p, unit(sums.get(key(p))!), part.name);
}

// --- Shadows -----------------------------------------------------------------------------

type P2 = readonly [number, number];

/** The convex hull, counter-clockwise (Andrew's monotone chain). */
function hull(points: P2[]): P2[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o: P2, a: P2, b: P2) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: P2[]) => {
    const out: P2[] = [];
    for (const p of list) {
      while (out.length > 1 && turn(out.at(-2)!, out.at(-1)!, p) <= 1e-9) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

/** The part of a convex polygon inside a rectangle (Sutherland–Hodgman). */
function clip(polygon: P2[], [x0, y0, x1, y1]: readonly number[]): P2[] {
  const sides: [0 | 1, number, 1 | -1][] = [
    [0, x0!, 1],
    [0, x1!, -1],
    [1, y0!, 1],
    [1, y1!, -1],
  ];
  return sides.reduce<P2[]>((shape, [axis, limit, sign]) => {
    const inside = (p: P2) => (p[axis] - limit) * sign >= 0;
    return shape.flatMap((p, i) => {
      const q = shape[(i + 1) % shape.length]!;
      const out: P2[] = inside(p) ? [p] : [];
      if (inside(p) !== inside(q)) {
        const t = (limit - p[axis]) / (q[axis] - p[axis]);
        out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
      return out;
    });
  }, polygon);
}

/** A flat surface shadows fall on: which axis it faces, where, its colour, and its rectangles. */
interface Surface {
  axis: 1 | 2;
  at: number;
  /** How far in front of the surface its shadows are drawn, metres. */
  lift: number;
  colour: string;
  /** [x0, v0, x1, v1], v being z on a level surface and y on the wall. */
  spaces: readonly (readonly number[])[];
  from: RegExp;
}

// The measurements are model.ts's (the desk, the room, the window's opening in the back wall).
const SURFACES: readonly Surface[] = [
  {
    axis: 1,
    at: 0.74,
    lift: 0.0007,
    colour: '#b98a5e',
    spaces: [[-1.244, 0.026, 0.744, 0.714]],
    from: /^(monitor|pc|keyboard\/base|mouse\/body|notebook|phone|mug|card|resume\/sheet)/,
  },
  {
    axis: 1,
    at: 0,
    lift: 0.0012,
    colour: '#c8a982',
    spaces: [[-2, 0.016, 2, 4.4]],
    from: /^(desk|shelf\/(side|level)|bed)/,
  },
  {
    axis: 2,
    at: 0,
    lift: 0.0012,
    colour: '#efe3cf',
    spaces: [
      [-2, 0.08, -1, 2.7],
      [0.5, 0.08, 2, 2.7],
      [-1, 0.08, 0.5, 0.95],
      [-1, 2.25, 0.5, 2.7],
    ],
    from: /^(desk\/(top|apron)|pc|board\/frame|rod|curtain\/cloth|shelf\/(side|level))/,
  },
];

function shadows(parts: readonly Part[], into: Mesh) {
  for (const { axis, at, lift, colour, spaces, from } of SURFACES) {
    const other = axis === 1 ? 2 : 1;
    const normal: V3 = axis === 1 ? [0, 1, 0] : [0, 0, 1];
    for (const part of parts) {
      if (!from.test(part.name)) continue;
      // The shelf stands against the right-hand wall, so no light comes round behind it.
      const on = (p: V3): V3[] => (part.model === 'shelf' ? [p, [p[0] + 1, p[1], p[2]]] : [p]);
      const flat = part.triangles.flatMap((t) =>
        t.at.flatMap(on).map((p): P2 => {
          const steps = Math.max(0, p[axis] - at) / LIGHT[axis];
          return [p[0] - LIGHT[0] * steps, p[other] - LIGHT[other] * steps];
        }),
      );
      const shape = hull(flat);
      for (const space of spaces) {
        const cut = clip(shape, space);
        const corner = ([u, v]: P2): V3 => (axis === 1 ? [u, at + lift, v] : [u, v, at + lift]);
        for (let i = 1; i + 1 < cut.length; i++) {
          // (x, z) runs the other way round seen from above.
          const tri = [cut[0]!, cut[i]!, cut[i + 1]!];
          if (axis === 1) tri.reverse();
          if (area(tri.map(corner)) < 1e-7) continue;
          into.face(tri.map(corner), [normal, normal, normal], shaded(colour));
        }
      }
    }
  }
}

// --- The file -------------------------------------------------------------------------------

const parts = await model();
const doc = new Document();
doc.createExtension(KHRMeshQuantization).setRequired(true);
const buffer: GlbBuffer = doc.createBuffer();
const scene = doc.createScene('room');

function write(name: string, mesh: Mesh, other: 'COLOR_0' | 'NORMAL') {
  if (mesh.position.length / 3 > 65535) throw new Error(`${name} has too many corners`);
  const attribute = (
    type: 'VEC3' | 'VEC4',
    array: Int16Array<ArrayBuffer> | Int8Array<ArrayBuffer> | Uint8Array<ArrayBuffer>,
  ) => doc.createAccessor().setType(type).setArray(array).setNormalized(true).setBuffer(buffer);
  const index = doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(mesh.index));
  const prim = doc
    .createPrimitive()
    .setAttribute('POSITION', attribute('VEC3', new Int16Array(mesh.position)))
    // The colours are stored as sRGB, so eight bits do for the dark tones: the shader undoes it.
    .setAttribute(
      other,
      other === 'NORMAL'
        ? attribute('VEC3', new Int8Array(mesh.other))
        : attribute('VEC4', new Uint8Array(mesh.other)),
    )
    .setIndices(index.setBuffer(buffer));
  const node = doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim));
  scene.addChild(node.setScale([SPAN, SPAN, SPAN]));
  console.log(`  ${name}: ${mesh.index.length / 3} triangles, ${mesh.position.length / 3} corners`);
}

const sways = (part: Part) => part.model === 'curtain';
const bounds: Record<string, { min: number[]; max: number[] }> = {};
for (const part of parts)
  for (const { at } of part.triangles)
    for (const p of at) {
      const b = (bounds[part.model] ??= { min: [9, 9, 9], max: [-9, -9, -9] });
      p.forEach((v, k) => {
        b.min[k] = Math.min(b.min[k]!, Math.round(v * 1e4) / 1e4);
        b.max[k] = Math.max(b.max[k]!, Math.round(v * 1e4) / 1e4);
      });
    }
// Where each object stands, and where it can be seen from: the tests hold these against the
// room's plan (model.ts) and its camera (camera.ts).
scene.setExtras({ bounds, path: PATH.map((p) => [...p]) });

for (const [name, group] of [
  ['still', parts.filter((p) => !sways(p))],
  ['sway', parts.filter(sways)],
] as const) {
  const body = new Mesh();
  const edge = new Mesh();
  if (name === 'still') shadows(parts, body);
  for (const part of group) {
    for (const t of part.triangles.filter(({ at }) => seen(at)))
      body.face(t.at, t.normals, t.colour);
    outline(part, edge);
  }
  write(name, body, 'COLOR_0');
  write(`${name}-ink`, edge, 'NORMAL');
}

mkdirSync('src/assets/models/room', { recursive: true });
const glb = await new NodeIO().registerExtensions(ALL_EXTENSIONS).writeBinary(doc);
writeFileSync(OUT, gzipSync(glb, { level: 9 }));
const kb = (bytes: number) => (bytes / 1024).toFixed(0);
const counts = new Map<string, number>();
for (const p of parts) counts.set(p.model, (counts.get(p.model) ?? 0) + p.triangles.length);
console.log('  ' + [...counts].map(([m, n]) => `${m} ${n}`).join(', '));
console.log(`Wrote ${OUT} (${kb(statSync(OUT).size)} KB; ${kb(glb.length)} KB unpacked)`);
