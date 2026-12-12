import { describe, expect, it } from 'vitest';
import {
  KEYS,
  MARKER_REACH,
  RESTS,
  SHOWN,
  basis,
  nearRest,
  project,
  shotAt,
  shotOf,
  sunSize,
  type Shot,
} from '../../src/scenes/room/camera';
import {
  OBJECTS,
  PALETTE,
  PHOTO_SLOTS,
  ROOM,
  SCREEN,
  SKY_STOPS,
  SOLIDS,
  SUN,
  WINDOW,
  facesOf,
  hex,
  isLit,
  linear,
  photoAnchor,
  skyAt,
  tone,
  type V3,
} from '../../src/scenes/room/model';
import { STILL, stillSvg } from '../../src/scenes/room/still';
import { SCENES } from '../../src/scenes/registry';
import { BOOT, typedAt } from '../../src/scenes/t-boot/timing';

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mean = (ps: readonly V3[]): V3 => {
  const s = ps.reduce<V3>((m, p) => [m[0] + p[0], m[1] + p[1], m[2] + p[2]], [0, 0, 0]);
  return [s[0] / ps.length, s[1] / ps.length, s[2] / ps.length];
};
/** Newell's normal: the polygon's area vector, along the side it is wound counter-clockwise. */
const newell = (ps: readonly V3[]): V3 => {
  const n: [number, number, number] = [0, 0, 0];
  ps.forEach((a, i) => {
    const b = ps[(i + 1) % ps.length]!;
    n[0] += (a[1] - b[1]) * (a[2] + b[2]);
    n[1] += (a[2] - b[2]) * (a[0] + b[0]);
    n[2] += (a[0] - b[0]) * (a[1] + b[1]);
  });
  return n;
};
const angle = (a: V3, b: V3) => Math.acos(Math.min(1, Math.max(-1, dot(a, b)))) * (180 / Math.PI);

const W = 1600;
const H = 900;

describe('the room as data', () => {
  it('winds every face counter-clockwise seen from outside, its normal pointing out', () => {
    for (const solid of SOLIDS) {
      const faces = facesOf(solid);
      const centre = mean(faces.flatMap((f) => f.points));
      for (const face of faces) {
        expect(dot(newell(face.points), face.normal), solid.id).toBeGreaterThan(0);
        expect(dot(sub(mean(face.points), centre), face.normal), solid.id).toBeGreaterThan(-1e-9);
      }
    }
  });

  it('gives every face a unit normal and a unit normal at each corner', () => {
    for (const solid of SOLIDS) {
      for (const face of facesOf(solid)) {
        expect(Math.hypot(...face.normal)).toBeCloseTo(1, 6);
        expect(face.corners).toHaveLength(face.points.length);
        for (const c of face.corners) expect(Math.hypot(...c)).toBeCloseTo(1, 6);
      }
    }
  });

  it('keeps ids unique and every object anchor in the room or on its glass', () => {
    const ids = SOLIDS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(OBJECTS.map((o) => o.id)).size).toBe(OBJECTS.length);
    for (const { id, anchor } of OBJECTS) {
      expect(anchor[0], id).toBeGreaterThan(ROOM.left);
      expect(anchor[0], id).toBeLessThan(ROOM.right);
      expect(anchor[1], id).toBeGreaterThan(0);
      expect(anchor[1], id).toBeLessThan(ROOM.height);
      expect(anchor[2], id).toBeGreaterThan(-ROOM.wall);
      expect(anchor[2], id).toBeLessThan(ROOM.depth);
    }
  });

  it('pins one photo to each slot on the board, and no more', () => {
    PHOTO_SLOTS.forEach((_, n) => expect(photoAnchor(n)).toBeDefined());
    expect(photoAnchor(PHOTO_SLOTS.length)).toBeUndefined();
  });
});

describe('the toon tones', () => {
  it('round-trips colours through linear light', () => {
    for (const c of [
      PALETTE.wall,
      PALETTE.floor,
      PALETTE.line,
      PALETTE.sun,
      '#000000',
      '#ffffff',
    ]) {
      expect(hex(linear(c))).toBe(c);
    }
  });

  it('lights the faces turned toward the sun and shades the rest, darker in every channel', () => {
    expect(isLit([0, 1, 0])).toBe(true);
    expect(isLit([0, 0, -1])).toBe(false);
    expect(tone(PALETTE.wall, [0, 1, 0])).toBe(PALETTE.wall);
    const lit = linear(PALETTE.wall);
    const shade = linear(tone(PALETTE.wall, [0, -1, 0]));
    shade.forEach((c, i) => expect(c).toBeLessThan(lit[i]!));
  });

  it('runs the sky from the horizon colour up to the zenith', () => {
    expect(skyAt(-1e4)).toBe(SKY_STOPS[0]![1]);
    expect(skyAt(1e5)).toBe(SKY_STOPS[SKY_STOPS.length - 1]![1]);
    for (const [y, colour] of SKY_STOPS) expect(skyAt(y)).toBe(colour);
  });
});

describe('the camera', () => {
  const close = (a: Shot, b: Shot) => {
    a.eye.forEach((v, i) => expect(v).toBeCloseTo(b.eye[i]!, 9));
    expect(angle(a.dir, b.dir)).toBeLessThan(1e-4);
    expect(a.fov).toBeCloseTo(b.fov, 9);
  };

  it('holds each set-up between its keys', () => {
    close(shotAt(450, W / H), shotOf('start', W / H));
    for (const rest of RESTS) {
      const name = KEYS.findLast(([vh]) => vh <= rest)![1];
      close(shotAt(rest, W / H), shotOf(name, W / H));
    }
    close(shotAt(700, W / H), shotOf('monitor', W / H));
  });

  it('moves without jumps from the sun to the monitor', () => {
    for (const aspect of [1.2, 16 / 9, 2.4]) {
      let prev = shotAt(KEYS[0]![0], aspect);
      for (let vh = KEYS[0]![0] + 0.1; vh <= KEYS[KEYS.length - 1]![0] + 1; vh += 0.1) {
        const next = shotAt(vh, aspect);
        expect(Math.hypot(...sub(next.eye, prev.eye))).toBeLessThan(0.05);
        expect(angle(next.dir, prev.dir)).toBeLessThan(1);
        expect(Math.abs(next.fov - prev.fov)).toBeLessThan(1);
        prev = next;
      }
    }
  });

  it('starts on the sun, centred, its glare 1.2 times the shorter side as in the 2D', () => {
    const start = shotOf('start', W / H);
    const c = project(SUN.at, start, W, H);
    expect(c.x).toBeCloseTo(W / 2, 6);
    expect(c.y).toBeCloseTo(H / 2, 6);
    const half = sunSize(W, H) / 2;
    const { right } = basis(start);
    const edge = project(
      [SUN.at[0] + right[0] * half, SUN.at[1] + right[1] * half, SUN.at[2] + right[2] * half],
      start,
      W,
      H,
    );
    expect(2 * (edge.x - c.x)).toBeCloseTo(1.2 * Math.min(W, H), 0);
  });

  it('backs out through the lower-left pane of the window, clear of the frame', () => {
    let lo = KEYS.find(([, n]) => n === 'start')![0];
    let hi = KEYS.find(([, n]) => n === 'rest')![0];
    expect(shotAt(lo, W / H).eye[2]).toBeLessThan(0);
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (shotAt(mid, W / H).eye[2] < 0) lo = mid;
      else hi = mid;
    }
    const [x, y] = shotAt(lo, W / H).eye;
    expect(x).toBeGreaterThan(WINDOW.left + 0.1);
    expect(x).toBeLessThan(WINDOW.bar - 0.1);
    expect(y).toBeGreaterThan(WINDOW.bottom + 0.1);
    expect(y).toBeLessThan(WINDOW.transom - 0.1);
  });

  it('ends with the monitor filling the view, whatever the screen shape', () => {
    for (const aspect of [1, 4 / 3, 16 / 9, 2.4]) {
      const h = 1000;
      const w = h * aspect;
      const shot = shotOf('monitor', aspect);
      const [cx, cy, z] = SCREEN.at;
      const tl = project([cx - SCREEN.width / 2, cy + SCREEN.height / 2, z], shot, w, h);
      const br = project([cx + SCREEN.width / 2, cy - SCREEN.height / 2, z], shot, w, h);
      expect(tl.x).toBeLessThan(0);
      expect(tl.y).toBeLessThan(0);
      expect(br.x).toBeGreaterThan(w);
      expect(br.y).toBeGreaterThan(h);
    }
  });

  it('shows the room only inside the noon, act and boot scenes', () => {
    const noon = SCENES.find((s) => s.id === 'noon')!;
    const boot = SCENES.find((s) => s.id === 'boot')!;
    expect(SHOWN.from).toBeGreaterThan(noon.light!);
    expect(SHOWN.to).toBeLessThan(boot.light!);
  });

  it('shows the rings only near the rests', () => {
    for (const rest of RESTS) {
      expect(nearRest(rest)).toBe(true);
      expect(nearRest(rest + MARKER_REACH)).toBe(true);
    }
    expect(nearRest(RESTS[0] - MARKER_REACH - 1)).toBe(false);
    expect(nearRest(RESTS[RESTS.length - 1]! + MARKER_REACH + 1)).toBe(false);
  });
});

describe('the still drawing', () => {
  const svg = stillSvg();

  it('is a small, well-formed SVG of the rest view', () => {
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain(`viewBox="0 0 ${STILL.width} ${STILL.height}"`);
    expect(svg).not.toMatch(/NaN|Infinity|undefined/);
    expect(svg.length).toBeLessThan(120_000);
    expect(svg.match(/<path|<polygon/g)?.length ?? 0).toBeGreaterThan(200);
  });

  it('draws nothing but the room: no text on its tones', () => {
    expect(svg).not.toMatch(/<text|<image/);
  });
});

describe('Transition C', () => {
  const boot = SCENES.find((s) => s.id === 'boot')!;

  it('puts the power-on dot at the light, and the black glass over the end of the push', () => {
    expect(boot.from + BOOT.dot[1]).toBe(boot.light);
    expect(boot.from + BOOT.dark[1]).toBe(SHOWN.to);
    expect(boot.from + BOOT.dark[0]).toBeLessThan(KEYS[KEYS.length - 1]![0]);
    expect(boot.seamless).toBe(true);
  });

  it('keeps each step inside the transition and in order', () => {
    const order = [BOOT.dark, BOOT.bulge, BOOT.line, BOOT.open, BOOT.type, BOOT.roll];
    for (const [a, b] of Object.values(BOOT)) {
      expect(a).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThanOrEqual(boot.to - boot.from);
      expect(b).toBeGreaterThan(a);
    }
    for (let i = 1; i < order.length; i++) {
      expect(order[i]![0]).toBeGreaterThanOrEqual(order[i - 1]![0]);
    }
  });

  it('types the boot text with the scroll, all of it by the end of the typing', () => {
    const n = 120;
    expect(typedAt(0, n)).toBe(0);
    expect(typedAt(BOOT.type[0], n)).toBe(0);
    expect(typedAt(BOOT.type[1], n)).toBe(n);
    expect(typedAt(100, n)).toBe(n);
    let last = 0;
    for (let v = BOOT.type[0]; v <= BOOT.type[1]; v += 0.25) {
      const typed = typedAt(v, n);
      expect(typed).toBeGreaterThanOrEqual(last);
      last = typed;
    }
  });
});
