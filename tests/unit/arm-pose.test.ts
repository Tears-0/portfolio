import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  CURL,
  FINGERS,
  armPose,
  armTargets,
  bone,
  fingerChain,
  frameRotation,
  multiply,
  normalize,
  rotate,
  type Quat,
  type Side,
  type Vec3,
} from '../../src/scenes/act-2099/arm-pose';

/** Each node's rest position in model space, read from the .glb file's JSON chunk. */
function restPositions(file: string) {
  const buf = readFileSync(file);
  const json = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8')) as {
    nodes: { name?: string; translation?: number[]; rotation?: number[]; children?: number[] }[];
  };
  const parent = new Map<number, number>();
  json.nodes.forEach((n, i) => n.children?.forEach((c) => parent.set(c, i)));
  const rest: Record<string, Vec3> = {};
  const rotated: string[] = [];
  json.nodes.forEach((n, i) => {
    let p: Vec3 = [0, 0, 0];
    for (let k: number | undefined = i; k !== undefined; k = parent.get(k)) {
      const t = json.nodes[k]!.translation ?? [0, 0, 0];
      p = [p[0] + t[0]!, p[1] + t[1]!, p[2] + t[2]!];
    }
    if (n.name) rest[n.name] = p;
    const r = n.rotation;
    if (n.name?.startsWith('J_Bip') && r && Math.abs(r[3]! - 1) > 1e-6) rotated.push(n.name);
  });
  return { rest, rotated };
}

const { rest, rotated } = restPositions('src/assets/models/arms/arms.glb');

/** Where every bone of one arm ends up once posed (forward kinematics from the shoulder). */
function posedPositions(side: Side, closing = 1) {
  const local = armPose(rest, side, closing);
  const world = new Map<string, { q: Quat; p: Vec3 }>();
  const shoulder = bone(side, 'UpperArm');
  world.set(shoulder, { q: local[shoulder]!, p: rest[shoulder]! });
  const place = (name: string, parentName: string) => {
    const parent = world.get(parentName)!;
    const offset: Vec3 = [
      rest[name]![0] - rest[parentName]![0],
      rest[name]![1] - rest[parentName]![1],
      rest[name]![2] - rest[parentName]![2],
    ];
    const r = rotate(offset, parent.q);
    world.set(name, {
      q: multiply(parent.q, local[name] ?? [0, 0, 0, 1]),
      p: [parent.p[0] + r[0], parent.p[1] + r[1], parent.p[2] + r[2]],
    });
  };
  place(bone(side, 'LowerArm'), shoulder);
  place(bone(side, 'Hand'), bone(side, 'LowerArm'));
  for (const finger of FINGERS) {
    const chain = fingerChain(side, finger);
    place(chain[0]!, bone(side, 'Hand'));
    for (let i = 1; i < chain.length; i++) place(chain[i]!, chain[i - 1]!);
  }
  return world;
}

const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const dir = (a: Vec3, b: Vec3) => normalize([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
const close = (a: Vec3, b: Vec3, tol = 1e-6) => a.every((v, i) => Math.abs(v - b[i]!) < tol);

describe('the arms model', () => {
  it('rests with no bone rotated, as the pose assumes', () => {
    expect(rotated).toEqual([]);
  });

  it('has both arms, every finger, and faces -z (thumbs forward)', () => {
    for (const side of ['L', 'R'] as const) {
      for (const finger of FINGERS) {
        for (const name of fingerChain(side, finger)) expect(rest[name], name).toBeDefined();
      }
      expect(rest[bone(side, 'Thumb3_end')]![2]).toBeLessThan(rest[bone(side, 'Hand')]![2]);
    }
    expect(rest[bone('L', 'Hand')]![0]).toBeLessThan(0);
    expect(rest[bone('R', 'Hand')]![0]).toBeGreaterThan(0);
  });
});

describe('aiming a bone', () => {
  it('turns one frame exactly onto another', () => {
    const q = frameRotation([1, 0, 0], [0, -1, 0], normalize([0, -1, -1]), [0, 0, 1]);
    expect(close(rotate([1, 0, 0], q), normalize([0, -1, -1]))).toBe(true);
  });
});

describe('the prologue pose', () => {
  for (const side of ['L', 'R'] as const) {
    const posed = posedPositions(side);
    const s = side === 'R' ? 1 : -1;
    const t = armTargets(s);

    it(`points each ${side} arm bone along its target`, () => {
      const at = (n: string) => posed.get(bone(side, n))!.p;
      expect(close(dir(at('UpperArm'), at('LowerArm')), t.upper.dir, 1e-6)).toBe(true);
      expect(close(dir(at('LowerArm'), at('Hand')), t.lower.dir, 1e-6)).toBe(true);
      expect(close(dir(at('Hand'), at('Middle1')), t.hand.dir, 1e-6)).toBe(true);
    });

    it(`turns the ${side} palm up and toward the other hand`, () => {
      const palm = rotate([0, -1, 0], posed.get(bone(side, 'Hand'))!.q);
      expect(palm[1]).toBeGreaterThan(0.85);
      expect(palm[0] * -s).toBeGreaterThan(0.1);
    });

    it(`keeps every ${side} bone its own length`, () => {
      for (const finger of FINGERS) {
        const chain = fingerChain(side, finger);
        for (let i = 1; i < chain.length; i++) {
          expect(dist(posed.get(chain[i]!)!.p, posed.get(chain[i - 1]!)!.p)).toBeCloseTo(
            dist(rest[chain[i]!]!, rest[chain[i - 1]!]!),
            9,
          );
        }
      }
    });

    it(`curls the ${side} fingers up into the palm`, () => {
      const open = posedPositions(side, 0);
      for (const finger of FINGERS.slice(1)) {
        const tip = fingerChain(side, finger).at(-1)!;
        expect(posed.get(tip)!.p[1], finger).toBeGreaterThan(open.get(tip)!.p[1]);
      }
    });
  }

  it('brings the two hands together in front, at the middle', () => {
    const l = posedPositions('L').get(bone('L', 'Middle3_end'))!.p;
    const r = posedPositions('R').get(bone('R', 'Middle3_end'))!.p;
    expect(Math.abs(l[0] + r[0])).toBeLessThan(0.02); // mirror images
    expect(dist(l, r)).toBeLessThan(0.2);
    expect(l[2]).toBeLessThan(rest[bone('L', 'Hand')]![2] - 0.25); // well in front of the body
  });

  it('curls the outer fingers most, so the hand cups', () => {
    const total = (f: (typeof FINGERS)[number]) => CURL[f].reduce((a, b) => a + b, 0);
    expect(total('Little')).toBeGreaterThan(total('Ring'));
    expect(total('Ring')).toBeGreaterThan(total('Middle'));
    expect(total('Middle')).toBeGreaterThan(total('Index'));
  });
});
