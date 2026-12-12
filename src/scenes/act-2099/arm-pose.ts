/**
 * Posing the prologue's arms (VRoid's CC0 base model, extracted by scripts/extract-arms.ts).
 * The model stands in a T-pose facing -z, arms out along x with the palms down, and every bone
 * at rest has no rotation of its own, so a bone's rest frame is the world's. Each arm bone is
 * aimed along a target direction with a target roll; each finger joint curls toward the palm.
 * Pure maths on plain numbers, so it is tested against the real file without WebGL.
 */
export type Vec3 = readonly [number, number, number];
/** x, y, z, w. */
export type Quat = readonly [number, number, number, number];
export type Side = 'L' | 'R';

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const normalize = (v: Vec3): Vec3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

export function rotate(v: Vec3, q: Quat): Vec3 {
  const [x, y, z] = v;
  const [qx, qy, qz, qw] = q;
  const cx = qy * z - qz * y + qw * x;
  const cy = qz * x - qx * z + qw * y;
  const cz = qx * y - qy * x + qw * z;
  return [x + 2 * (qy * cz - qz * cy), y + 2 * (qz * cx - qx * cz), z + 2 * (qx * cy - qy * cx)];
}

export const multiply = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];

export const invert = (q: Quat): Quat => [-q[0], -q[1], -q[2], q[3]];

export const axisAngle = (axis: Vec3, radians: number): Quat => {
  const [x, y, z] = normalize(axis);
  const s = Math.sin(radians / 2);
  return [x * s, y * s, z * s, Math.cos(radians / 2)];
};

/** An orthonormal frame from a direction and a roll reference (made perpendicular to it). */
function frame(dir: Vec3, ref: Vec3): [Vec3, Vec3, Vec3] {
  const d = normalize(dir);
  const r = normalize(sub(ref, [d[0] * dot(ref, d), d[1] * dot(ref, d), d[2] * dot(ref, d)]));
  return [d, r, cross(d, r)];
}

/** The rotation that turns frame (fromDir, fromRef) into frame (toDir, toRef). */
export function frameRotation(fromDir: Vec3, fromRef: Vec3, toDir: Vec3, toRef: Vec3): Quat {
  const [a0, a1, a2] = frame(fromDir, fromRef);
  const [b0, b1, b2] = frame(toDir, toRef);
  // R = B · Aᵀ, as a 3×3 matrix, then to a quaternion.
  const m = (i: number, j: number) => b0[i]! * a0[j]! + b1[i]! * a1[j]! + b2[i]! * a2[j]!;
  const trace = m(0, 0) + m(1, 1) + m(2, 2);
  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1);
    return [(m(2, 1) - m(1, 2)) * s, (m(0, 2) - m(2, 0)) * s, (m(1, 0) - m(0, 1)) * s, 0.25 / s];
  }
  if (m(0, 0) > m(1, 1) && m(0, 0) > m(2, 2)) {
    const s = 2 * Math.sqrt(1 + m(0, 0) - m(1, 1) - m(2, 2));
    return [0.25 * s, (m(0, 1) + m(1, 0)) / s, (m(0, 2) + m(2, 0)) / s, (m(2, 1) - m(1, 2)) / s];
  }
  if (m(1, 1) > m(2, 2)) {
    const s = 2 * Math.sqrt(1 + m(1, 1) - m(0, 0) - m(2, 2));
    return [(m(0, 1) + m(1, 0)) / s, 0.25 * s, (m(1, 2) + m(2, 1)) / s, (m(0, 2) - m(2, 0)) / s];
  }
  const s = 2 * Math.sqrt(1 + m(2, 2) - m(0, 0) - m(1, 1));
  return [(m(0, 2) + m(2, 0)) / s, (m(1, 2) + m(2, 1)) / s, 0.25 * s, (m(1, 0) - m(0, 1)) / s];
}

export const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Little'] as const;
export type Finger = (typeof FINGERS)[number];

export const bone = (side: Side, part: string) => `J_Bip_${side}_${part}`;
/** A finger's joints from the knuckle out, and the end point after them. */
export const fingerChain = (side: Side, finger: Finger) =>
  [1, 2, 3].map((i) => bone(side, `${finger}${i}`)).concat(bone(side, `${finger}3_end`));

/** At rest the palms face down. */
const REST_PALM: Vec3 = [0, -1, 0];
/** At rest the elbow's inside faces forward (-z). */
const REST_CREASE: Vec3 = [0, 0, -1];

/**
 * The prologue's pose, for the side whose arm lies along +x (`s` = 1, the model's right) or -x
 * (`s` = -1, its left); `-s` is toward the middle. Forward is -z. The upper arm hangs down and
 * forward; the forearm comes forward and in, turned halfway; the hand finishes the turn, palm
 * up and tipped toward the other hand, so the two meet as a bowl.
 */
export function armTargets(s: 1 | -1) {
  const forearm = normalize([-s * 0.27, 0.1, -0.96]);
  return {
    upper: { dir: normalize([s * 0.02, -0.82, -0.57]), crease: forearm },
    lower: { dir: forearm, palm: normalize([-s * 0.85, 0.5, 0]) },
    hand: { dir: normalize([-s * 0.12, 0.06, -0.99]), palm: normalize([-s * 0.45, 0.9, 0]) },
  };
}

/** How far each joint of each finger curls toward the palm, in radians, for the cupped pose. */
export const CURL: Readonly<Record<Finger, readonly [number, number, number]>> = {
  Thumb: [0.12, 0.2, 0.15],
  Index: [0.22, 0.3, 0.2],
  Middle: [0.28, 0.36, 0.22],
  Ring: [0.34, 0.4, 0.25],
  Little: [0.4, 0.46, 0.28],
};

/**
 * Every arm bone's local rotation for the pose. `rest` holds each bone's rest position in the
 * model (world) space. `closing` scales the finger curl (1 is the cupped pose).
 */
export function armPose(
  rest: Readonly<Record<string, Vec3>>,
  side: Side,
  closing = 1,
): Record<string, Quat> {
  const at = (name: string): Vec3 => {
    const p = rest[name];
    if (!p) throw new Error(`The arm model has no bone "${name}"`);
    return p;
  };
  const s = at(bone(side, 'Hand'))[0] > 0 ? 1 : -1;
  const t = armTargets(s);
  const restDir = (a: string, b: string) => sub(at(bone(side, b)), at(bone(side, a)));

  const upper = frameRotation(
    restDir('UpperArm', 'LowerArm'),
    REST_CREASE,
    t.upper.dir,
    t.upper.crease,
  );
  const lower = frameRotation(restDir('LowerArm', 'Hand'), REST_PALM, t.lower.dir, t.lower.palm);
  const hand = frameRotation(restDir('Hand', 'Middle1'), REST_PALM, t.hand.dir, t.hand.palm);

  const out: Record<string, Quat> = {
    [bone(side, 'UpperArm')]: upper,
    [bone(side, 'LowerArm')]: multiply(invert(upper), lower),
    [bone(side, 'Hand')]: multiply(invert(lower), hand),
  };
  for (const finger of FINGERS) {
    const chain = fingerChain(side, finger);
    CURL[finger].forEach((radians, i) => {
      const dir = sub(at(chain[i + 1]!), at(chain[i]!));
      // About the axis that swings this joint's child toward the palm side.
      const axis = cross(dir, REST_PALM);
      out[chain[i]!] = axisAngle(axis, radians * closing);
    });
  }
  return out;
}
