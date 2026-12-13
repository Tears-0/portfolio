import { seeded } from '../cosmos/sky';

/**
 * Act III's room, as data: a bedroom in Kuala Lumpur at noon, on a high floor near the campus,
 * with the twin towers on the horizon (spec, Act III). Everything is a box or an upright prism
 * in metres, so the same list builds the toon 3D room (build.ts) and the still drawing the
 * stacked page and the fallback show (still.ts). No three.js here: it runs in the tests and at
 * build time.
 *
 * Axes: x to the right, y up, z toward the viewer. The back wall's inner face is z = 0, the
 * floor y = 0. The outside lies at negative z, and its ground is 40 m below the room.
 */

export type V3 = readonly [number, number, number];

/** Act III's palette (spec) and the room's own tones. */
export const PALETTE = {
  wall: '#efe3cf',
  floor: '#c8a982',
  line: '#3b3026',
  sun: '#fff2b3',
  ceiling: '#f4ecdf',
  frame: '#f8f4ec',
  wood: '#b98a5e',
  darkWood: '#8a6a48',
  curtain: '#ead8b4',
  screen: '#0a1020',
  sky: { zenith: '#2a6fc9', mid: '#79b7ef', horizon: '#cfe8fb' },
} as const;

/**
 * Draw order for the still drawing (painter's algorithm): the sky and the far city first, then
 * nearer layers; within a layer, farthest first. The 3D room uses its depth buffer instead.
 */
export const LAYER = {
  far: 0,
  city: 1,
  campus: 2,
  shell: 3,
  frame: 4,
  furniture: 5,
  items: 6,
  front: 7,
} as const;

/** The information objects (spec, Act III's table). Each photo is its own object too. */
export type ObjectId =
  'campus' | 'card' | 'notebook' | 'pc' | 'shelf' | 'phone' | 'resume' | `photo-${string}`;

export interface Solid {
  id: string;
  /** A box, or an upright prism with `sides` faces round it (a cylinder, roughly). */
  shape: 'box' | 'prism';
  /** The centre. */
  at: V3;
  /** Full extents: x, y and z (for a prism, its diameter across x and z). */
  size: V3;
  sides?: number;
  /** Turn about the vertical axis, radians. */
  turn?: number;
  colour: string;
  layer: number;
  /** Draw the dark edge line round it (default yes). */
  ink?: boolean;
  /** Drawn with its own material: it moves, glows or shows a picture. */
  part?: 'curtain' | 'screen' | 'patch';
  /** For a `patch`: how strongly it shows, 0–1. */
  glow?: number;
}

export interface Face {
  points: V3[];
  normal: V3;
  /** Per point: the averaged normal at that corner, along which the edge line is pushed out. */
  corners: V3[];
}

// --- The room's frame of reference -------------------------------------------------------

export const ROOM = { left: -2, right: 2, depth: 4.4, height: 2.7, wall: 0.15 } as const;

/** The window in the back wall: its opening, its centre bar and its transom. */
export const WINDOW = { left: -1, right: 0.5, bottom: 0.95, top: 2.25, bar: -0.25, transom: 1.78 };

/** The desk under the window. */
export const DESK = { left: -1.25, right: 0.75, top: 0.74, back: 0.02, front: 0.72 } as const;

/** The monitor's screen: its centre and size (it faces +z). */
export const SCREEN = { at: [-0.25, 1.06, 0.315] as V3, width: 0.58, height: 0.33 };

/** How far below the room the outside ground lies: about the fifth floor, so the campus shows. */
export const GROUND = -15;

/**
 * Where the sun is: beside the twin towers, up and to the left of them, as seen through the
 * window from the room at rest. Far enough off that moving about the room does not move it.
 */
export const SUN = { at: [-382, 521, -2412] as V3, distance: 2500 } as const;

/** The sky's gradient, by height on its backdrop (y, world metres, at z = SKY_Z). */
export const SKY_Z = -4200;
export const SKY_STOPS: readonly [number, string][] = [
  [-200, PALETTE.sky.horizon],
  [0, PALETTE.sky.horizon],
  [900, PALETTE.sky.mid],
  [3200, PALETTE.sky.zenith],
];

// --- Building blocks ---------------------------------------------------------------------

const box = (
  id: string,
  min: V3,
  max: V3,
  colour: string,
  layer: number,
  extra: Partial<Solid> = {},
): Solid => ({
  id,
  shape: 'box',
  at: [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2],
  size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]],
  colour,
  layer,
  ...extra,
});

const prism = (
  id: string,
  x: number,
  y0: number,
  y1: number,
  z: number,
  diameter: number,
  sides: number,
  colour: string,
  layer: number,
  extra: Partial<Solid> = {},
): Solid => ({
  id,
  shape: 'prism',
  at: [x, (y0 + y1) / 2, z],
  size: [diameter, y1 - y0, diameter],
  sides,
  colour,
  layer,
  ...extra,
});

// --- The shell: floor, ceiling, walls, the window ----------------------------------------

function shell(): Solid[] {
  const { left, right, depth, height, wall } = ROOM;
  const L = LAYER.shell;
  const w = WINDOW;
  return [
    box('floor', [left - wall, -wall, -wall], [right + wall, 0, depth], PALETTE.floor, L),
    box(
      'ceiling',
      [left - wall, height, -wall],
      [right + wall, height + wall, depth],
      PALETTE.ceiling,
      L,
    ),
    box('wall-left', [left - wall, 0, -wall], [left, height, depth], PALETTE.wall, L),
    box('wall-right', [right, 0, -wall], [right + wall, height, depth], PALETTE.wall, L),
    // The back wall, round the window's opening.
    box('back-below', [w.left, 0, -wall], [w.right, w.bottom, 0], PALETTE.wall, L, { ink: false }),
    box('back-above', [w.left, w.top, -wall], [w.right, height, 0], PALETTE.wall, L, {
      ink: false,
    }),
    box('back-left', [left, 0, -wall], [w.left, height, 0], PALETTE.wall, L, { ink: false }),
    box('back-right', [w.right, 0, -wall], [right, height, 0], PALETTE.wall, L, { ink: false }),
    box('skirting', [left, 0, 0], [right, 0.08, 0.015], '#d9c7a8', L),
    // The frame: four sides, the centre bar and the transom, set into the opening.
    box(
      'frame-left',
      [w.left, w.bottom, -0.12],
      [w.left + 0.05, w.top, -0.03],
      PALETTE.frame,
      LAYER.frame,
    ),
    box(
      'frame-right',
      [w.right - 0.05, w.bottom, -0.12],
      [w.right, w.top, -0.03],
      PALETTE.frame,
      LAYER.frame,
    ),
    box(
      'frame-top',
      [w.left, w.top - 0.05, -0.12],
      [w.right, w.top, -0.03],
      PALETTE.frame,
      LAYER.frame,
    ),
    box(
      'frame-bottom',
      [w.left, w.bottom, -0.12],
      [w.right, w.bottom + 0.05, -0.03],
      PALETTE.frame,
      LAYER.frame,
    ),
    box(
      'frame-bar',
      [w.bar - 0.022, w.bottom, -0.1],
      [w.bar + 0.022, w.top, -0.05],
      PALETTE.frame,
      LAYER.frame,
    ),
    box(
      'frame-transom',
      [w.left, w.transom - 0.022, -0.1],
      [w.right, w.transom + 0.022, -0.05],
      PALETTE.frame,
      LAYER.frame,
    ),
    box(
      'sill',
      [w.left - 0.08, w.bottom - 0.04, -0.03],
      [w.right + 0.08, w.bottom, 0.06],
      '#f2ebdf',
      LAYER.frame,
    ),
    // The curtain's rod, and the curtain gathered at the window's left (it sways: build.ts).
    box(
      'rod',
      [w.left - 0.45, 2.38, 0.06],
      [w.right + 0.4, 2.41, 0.09],
      PALETTE.darkWood,
      LAYER.front,
    ),
    ...curtain(),
    // Noon light on the floor: a hard-edged patch, skewed away from the sun.
    {
      id: 'sun-patch',
      shape: 'box',
      at: [0.05, 0.002, 1.55],
      size: [1.25, 0.002, 1.2],
      turn: -0.22,
      colour: PALETTE.sun,
      layer: LAYER.frame,
      ink: false,
      part: 'patch',
      glow: 0.45,
    },
  ];
}

/** The curtain: folds as a row of narrow panels, zigzagging in depth. */
function curtain(): Solid[] {
  const folds = 7;
  const x0 = WINDOW.left - 0.38;
  const width = 0.07;
  return Array.from({ length: folds }, (_, i) => {
    const deep = i % 2 === 0 ? 0.1 : 0.15;
    return box(
      `curtain-${i}`,
      [x0 + i * width, 0.9, deep],
      [x0 + (i + 1) * width + 0.004, 2.38, deep + 0.03],
      i % 2 === 0 ? PALETTE.curtain : '#dcc69c',
      LAYER.front,
      { part: 'curtain' },
    );
  });
}

// --- The desk and what is on it ------------------------------------------------------------

function desk(): Solid[] {
  const d = DESK;
  const F = LAYER.furniture;
  const I = LAYER.items;
  const legs = (['l', 'r'] as const).flatMap((side) => {
    const x = side === 'l' ? d.left + 0.04 : d.right - 0.04;
    return [
      box(
        `desk-leg-${side}-back`,
        [x - 0.025, 0, d.back + 0.02],
        [x + 0.025, d.top - 0.03, d.back + 0.07],
        PALETTE.darkWood,
        F,
      ),
      box(
        `desk-leg-${side}-front`,
        [x - 0.025, 0, d.front - 0.07],
        [x + 0.025, d.top - 0.03, d.front - 0.02],
        PALETTE.darkWood,
        F,
      ),
    ];
  });
  const s = SCREEN;
  const sx0 = s.at[0] - s.width / 2;
  const sx1 = s.at[0] + s.width / 2;
  const sy0 = s.at[1] - s.height / 2;
  const sy1 = s.at[1] + s.height / 2;
  return [
    box('desk-top', [d.left, d.top - 0.03, d.back], [d.right, d.top, d.front], PALETTE.wood, F),
    ...legs,
    // The monitor: bezel, screen, neck and foot.
    box('monitor', [sx0 - 0.02, sy0 - 0.025, 0.27], [sx1 + 0.02, sy1 + 0.02, 0.31], '#2b2d33', I),
    box('screen', [sx0, sy0, 0.31], [sx1, sy1, 0.312], PALETTE.screen, I, {
      ink: false,
      part: 'screen',
    }),
    box('monitor-neck', [s.at[0] - 0.03, d.top, 0.22], [s.at[0] + 0.03, sy0, 0.26], '#3a3d44', I),
    box(
      'monitor-foot',
      [s.at[0] - 0.13, d.top, 0.14],
      [s.at[0] + 0.13, d.top + 0.012, 0.32],
      '#3a3d44',
      I,
    ),
    // The PC: a white tower on the desk's right, its front panel toward the room.
    box('pc', [0.47, d.top, 0.1], [0.68, d.top + 0.46, 0.56], '#e8e6e1', I),
    box('pc-panel', [0.49, d.top + 0.05, 0.56], [0.66, d.top + 0.43, 0.565], '#cfccc4', I),
    box('pc-light', [0.55, d.top + 0.39, 0.565], [0.6, d.top + 0.4, 0.568], '#7fe3ff', I, {
      ink: false,
    }),
    box('keyboard', [-0.47, d.top, 0.45], [-0.03, d.top + 0.022, 0.6], '#3a3d44', I),
    box('notebook', [-1.15, d.top, 0.4], [-0.93, d.top + 0.018, 0.62], '#5b7fa6', I, {
      turn: 0.12,
    }),
    box(
      'notebook-pages',
      [-1.145, d.top + 0.018, 0.405],
      [-0.935, d.top + 0.02, 0.615],
      '#f6f1e6',
      I,
      { turn: 0.12, ink: false },
    ),
    box('resume', [-0.89, d.top, 0.32], [-0.68, d.top + 0.003, 0.6], '#ffffff', I, { turn: -0.18 }),
    box('resume-lines', [-0.86, d.top + 0.003, 0.36], [-0.71, d.top + 0.004, 0.4], '#9a9086', I, {
      turn: -0.18,
      ink: false,
    }),
    box('phone', [0.25, d.top, 0.5], [0.325, d.top + 0.009, 0.655], '#22252b', I, { turn: 0.3 }),
    prism('mug', 0.28, d.top, d.top + 0.1, 0.33, 0.085, 10, '#e86a4a', I),
    box('mug-handle', [0.32, d.top + 0.03, 0.32], [0.345, d.top + 0.075, 0.34], '#e86a4a', I),
    // The student card, a keepsake, on a lanyard hung from the monitor's corner.
    box(
      'lanyard-a',
      [sx1 + 0.005, sy0 - 0.05, 0.312],
      [sx1 + 0.02, sy1 + 0.02, 0.322],
      '#2f6db5',
      LAYER.front,
    ),
    box(
      'lanyard-b',
      [sx1 + 0.045, sy0 - 0.05, 0.312],
      [sx1 + 0.06, sy1 + 0.02, 0.322],
      '#2f6db5',
      LAYER.front,
    ),
    box(
      'card',
      [sx1 - 0.002, sy0 - 0.135, 0.323],
      [sx1 + 0.084, sy0 - 0.05, 0.327],
      '#ffffff',
      LAYER.front,
    ),
    box(
      'card-stripe',
      [sx1 + 0.003, sy0 - 0.07, 0.327],
      [sx1 + 0.079, sy0 - 0.055, 0.328],
      '#2f6db5',
      LAYER.front,
      { ink: false },
    ),
  ];
}

// --- The photo board, the bookshelf, the bed ---------------------------------------------

/** The board's six pins: each photo's centre (on the wall) and its tilt. */
export const PHOTO_SLOTS: readonly { at: V3; turn: number }[] = [
  { at: [1.03, 1.78, 0.03], turn: 0 },
  { at: [1.27, 1.8, 0.03], turn: 0 },
  { at: [1.52, 1.76, 0.03], turn: 0 },
  { at: [1.05, 1.42, 0.03], turn: 0 },
  { at: [1.3, 1.38, 0.03], turn: 0 },
  { at: [1.54, 1.44, 0.03], turn: 0 },
];
const PHOTO_TINTS = ['#9cc5e0', '#e0b49c', '#a9d18e', '#c9b3e0', '#f0d58c', '#8fb3c9'];

function wall(): Solid[] {
  const F = LAYER.furniture;
  const I = LAYER.items;
  const board: Solid[] = [
    box('board-frame', [0.88, 1.12, 0], [1.68, 2.02, 0.02], PALETTE.darkWood, F),
    box('board', [0.91, 1.15, 0.02], [1.65, 1.99, 0.024], '#c99a62', F, { ink: false }),
  ];
  const photos = PHOTO_SLOTS.flatMap(({ at }, i) => [
    box(
      `photo-${i}`,
      [at[0] - 0.09, at[1] - 0.07, 0.024],
      [at[0] + 0.09, at[1] + 0.07, 0.028],
      '#ffffff',
      I,
    ),
    box(
      `photo-${i}-print`,
      [at[0] - 0.075, at[1] - 0.045, 0.028],
      [at[0] + 0.075, at[1] + 0.06, 0.029],
      PHOTO_TINTS[i]!,
      I,
      { ink: false },
    ),
    prism(`photo-${i}-pin`, at[0], at[1] + 0.055, at[1] + 0.065, 0.034, 0.014, 6, '#d64545', I, {
      ink: false,
    }),
  ]);
  return [...board, ...photos, ...bookshelf(), ...bed()];
}

/** The bookshelf, against the right wall near the back, open toward the room. */
function bookshelf(): Solid[] {
  const F = LAYER.furniture;
  const x0 = 1.68;
  const x1 = 2;
  const z0 = 0.35;
  const z1 = 1.25;
  const top = 1.95;
  const shelves = [0.04, 0.5, 0.96, 1.42, 1.92];
  const parts: Solid[] = [
    box('shelf-back', [x1 - 0.02, 0, z0], [x1, top, z1], PALETTE.darkWood, F),
    box('shelf-side-a', [x0, 0, z0], [x1, top, z0 + 0.025], '#a8784d', F),
    box('shelf-side-b', [x0, 0, z1 - 0.025], [x1, top, z1], '#a8784d', F),
    ...shelves.map((y, i) => box(`shelf-${i}`, [x0, y, z0], [x1, y + 0.025, z1], '#a8784d', F)),
  ];
  const random = seeded(600);
  const colours = [
    '#7a3b3b',
    '#3b5f7a',
    '#c9a227',
    '#4f7a3b',
    '#8a5a9c',
    '#d2691e',
    '#2e4a62',
    '#b5523b',
  ];
  for (let s = 0; s < shelves.length - 1; s++) {
    let z = z0 + 0.04;
    const base = shelves[s]! + 0.025;
    while (z < z1 - 0.12) {
      const thick = 0.025 + 0.03 * random();
      const tall = 0.24 + 0.14 * random();
      if (random() < 0.12) {
        z += 0.06; // a gap
        continue;
      }
      parts.push(
        box(
          `book-${s}-${parts.length}`,
          [x1 - 0.26, base, z],
          [x1 - 0.03, base + tall, z + thick],
          colours[Math.floor(random() * colours.length)]!,
          LAYER.items,
        ),
      );
      z += thick + 0.003;
    }
  }
  return parts;
}

/** The edge of the bed, in front and to the left. */
function bed(): Solid[] {
  const F = LAYER.front;
  return [
    box('bed-frame', [-2, 0, 1.3], [-0.95, 0.3, 3.6], PALETTE.darkWood, F),
    box('mattress', [-1.98, 0.3, 1.32], [-0.97, 0.5, 3.58], '#f4f1ea', F),
    box('blanket', [-1.99, 0.42, 1.9], [-0.93, 0.56, 3.59], '#6f8fb3', F),
    box('pillow', [-1.9, 0.5, 1.38], [-1.2, 0.62, 1.8], '#ffffff', F),
  ];
}

// --- Outside: the campus, the city, the twin towers ----------------------------------------

function outside(): Solid[] {
  const parts: Solid[] = [
    box('ground', [-6000, GROUND - 2, -4000], [6000, GROUND, -20], '#9cbf83', LAYER.far, {
      ink: false,
    }),
    box('road', [-6000, GROUND, -330], [6000, GROUND + 0.2, -315], '#c9c4b8', LAYER.campus, {
      ink: false,
    }),
  ];
  // The campus, close below: low blocks with rows of windows, and trees.
  const blocks: [number, number, number, number, number][] = [
    // x0, x1, z0, z1, height
    [-48, -8, -175, -125, 16],
    [2, 44, -160, -118, 13],
    [-110, -62, -265, -215, 20],
    [-20, 30, -300, -250, 18],
  ];
  blocks.forEach(([x0, x1, z0, z1, h], i) => {
    parts.push(box(`campus-${i}`, [x0, GROUND, z0], [x1, GROUND + h, z1], '#ece6da', LAYER.campus));
    for (let row = 0; row < Math.floor(h / 4) - 1; row++) {
      const y = GROUND + 2.5 + row * 4;
      parts.push(
        box(
          `campus-${i}-row-${row}`,
          [x0 + 2, y, z1],
          [x1 - 2, y + 1.4, z1 + 0.3],
          '#8fb0c9',
          LAYER.campus,
          { ink: false },
        ),
      );
    }
  });
  const random = seeded(520);
  for (let i = 0; i < 14; i++) {
    const x = -100 + random() * 140;
    const z = -100 - random() * 140;
    const tall = 6 + random() * 4;
    parts.push(
      prism(
        `tree-${i}`,
        x,
        GROUND + 2,
        GROUND + tall,
        z,
        5 + random() * 3,
        7,
        '#6e9f58',
        LAYER.campus,
      ),
    );
  }
  // The near city: taller blocks between the campus and the horizon, clear of the towers.
  for (let x = -700; x < 700; x += 70) {
    if (x > 0 && x < 160) continue;
    const z = -420 - random() * 480;
    const w = 28 + random() * 30;
    const h = 20 + random() * (random() < 0.25 ? 50 : 30);
    const tone = ['#d8dde4', '#c9d1db', '#e3e1dc'][Math.floor(random() * 3)]!;
    parts.push(
      box(`city-${x}`, [x, GROUND, z - w / 2], [x + w, GROUND + h, z + w / 2], tone, LAYER.city),
    );
  }
  // The skyline on the horizon: flat, hazy, no edge lines.
  for (let x = -2000; x < 2000;) {
    const w = 40 + random() * 90;
    const h = 20 + random() * (random() < 0.2 ? 140 : 60);
    parts.push(
      box(
        `skyline-${Math.round(x)}`,
        [x, GROUND, -2300],
        [x + w, GROUND + h, -2299],
        '#a9c2dc',
        LAYER.far,
        { ink: false },
      ),
    );
    x += w + random() * 30;
  }
  parts.push(...towers());
  return parts;
}

/** The twin towers: stepped octagonal shafts, spires, and the skybridge between them. */
function towers(): Solid[] {
  const z = -1500;
  const steps: [number, number][] = [
    // top of the tier (m above the ground), diameter
    [210, 44],
    [255, 38],
    [285, 30],
    [305, 22],
    [318, 14],
  ];
  const parts: Solid[] = [];
  for (const [n, x] of [
    [1, 40],
    [2, 108],
  ] as const) {
    let base = GROUND;
    steps.forEach(([top, diameter], i) => {
      parts.push(
        prism(`tower-${n}-${i}`, x, base, GROUND + top, z, diameter, 8, '#dbe5f0', LAYER.city, {
          turn: Math.PI / 8,
        }),
      );
      base = GROUND + top;
    });
    parts.push(prism(`tower-${n}-spire`, x, base, base + 50, z, 3, 6, '#c9d3de', LAYER.city));
  }
  parts.push(
    box('skybridge', [60, GROUND + 160, z - 3], [88, GROUND + 166, z + 3], '#b9c4d1', LAYER.city),
  );
  return parts;
}

/** Everything solid in the scene, outside and in. */
export const SOLIDS: readonly Solid[] = [...outside(), ...shell(), ...desk(), ...wall()];

// --- The information objects ---------------------------------------------------------------

export interface RoomObject {
  id: ObjectId;
  /** Where its marker sits, in the room. */
  anchor: V3;
}

/** Each object's marker, in reading order (left to right, front to back of the desk, then the wall). */
export const OBJECTS: readonly RoomObject[] = [
  // On the glass, in line (from the rest view) with the nearest campus block.
  { id: 'campus', anchor: [-0.56, 1.22, -0.1] },
  { id: 'notebook', anchor: [-1.04, DESK.top + 0.03, 0.51] },
  { id: 'resume', anchor: [-0.79, DESK.top + 0.02, 0.46] },
  { id: 'card', anchor: [SCREEN.at[0] + SCREEN.width / 2 + 0.04, SCREEN.at[1] - 0.26, 0.33] },
  { id: 'phone', anchor: [0.29, DESK.top + 0.03, 0.58] },
  { id: 'pc', anchor: [0.575, DESK.top + 0.3, 0.57] },
  { id: 'shelf', anchor: [1.7, 1.2, 0.8] },
];

/** A photo's marker: its slot on the board (photo n of the content, from 0). */
export const photoAnchor = (n: number): V3 | undefined => {
  const slot = PHOTO_SLOTS[n];
  return slot && [slot.at[0], slot.at[1], slot.at[2] + 0.01];
};

// --- Geometry: faces for both renderers ----------------------------------------------------

const unit = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** Turns `v` about the vertical axis by `a` radians. */
const spin = (v: V3, a: number): V3 => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
};

/** The solid's faces, wound counter-clockwise seen from outside, with their normals. */
export function facesOf(solid: Solid): Face[] {
  const [cx, cy, cz] = solid.at;
  const [sx, sy, sz] = solid.size;
  const turn = solid.turn ?? 0;
  const place = (v: V3): V3 => {
    const r = spin(v, turn);
    return [cx + r[0], cy + r[1], cz + r[2]];
  };
  const faces: Face[] = [];
  if (solid.shape === 'box') {
    const hx = sx / 2;
    const hy = sy / 2;
    const hz = sz / 2;
    const corner = (x: number, y: number, z: number): V3 => [x * hx, y * hy, z * hz];
    // Each face: its normal, then its corners as signs, counter-clockwise from outside.
    const spec: [V3, [number, number, number][]][] = [
      [
        [1, 0, 0],
        [
          [1, -1, 1],
          [1, -1, -1],
          [1, 1, -1],
          [1, 1, 1],
        ],
      ],
      [
        [-1, 0, 0],
        [
          [-1, -1, -1],
          [-1, -1, 1],
          [-1, 1, 1],
          [-1, 1, -1],
        ],
      ],
      [
        [0, 1, 0],
        [
          [-1, 1, 1],
          [1, 1, 1],
          [1, 1, -1],
          [-1, 1, -1],
        ],
      ],
      [
        [0, -1, 0],
        [
          [-1, -1, -1],
          [1, -1, -1],
          [1, -1, 1],
          [-1, -1, 1],
        ],
      ],
      [
        [0, 0, 1],
        [
          [-1, -1, 1],
          [1, -1, 1],
          [1, 1, 1],
          [-1, 1, 1],
        ],
      ],
      [
        [0, 0, -1],
        [
          [1, -1, -1],
          [-1, -1, -1],
          [-1, 1, -1],
          [1, 1, -1],
        ],
      ],
    ];
    for (const [normal, signs] of spec) {
      faces.push({
        points: signs.map(([x, y, z]) => place(corner(x, y, z))),
        normal: spin(normal, turn),
        corners: signs.map(([x, y, z]) => spin(unit([x, y, z]), turn)),
      });
    }
    return faces;
  }
  const n = solid.sides ?? 8;
  const rx = sx / 2;
  const rz = sz / 2;
  const hy = sy / 2;
  const ring = (i: number): [number, number] => {
    const a = (i / n) * Math.PI * 2;
    return [Math.cos(a) * rx, -Math.sin(a) * rz];
  };
  const radial = (i: number): [number, number] => {
    const a = (i / n) * Math.PI * 2;
    return [Math.cos(a), -Math.sin(a)];
  };
  for (let i = 0; i < n; i++) {
    const [ax, az] = ring(i);
    const [bx, bz] = ring(i + 1);
    const mid = ((i + 0.5) / n) * Math.PI * 2;
    const [ra, za] = radial(i);
    const [rb, zb] = radial(i + 1);
    faces.push({
      points: [
        place([ax, -hy, az]),
        place([bx, -hy, bz]),
        place([bx, hy, bz]),
        place([ax, hy, az]),
      ],
      normal: spin([Math.cos(mid), 0, -Math.sin(mid)], turn),
      corners: [
        spin(unit([ra, -1, za]), turn),
        spin(unit([rb, -1, zb]), turn),
        spin(unit([rb, 1, zb]), turn),
        spin(unit([ra, 1, za]), turn),
      ],
    });
  }
  const ids = Array.from({ length: n }, (_, i) => i);
  faces.push({
    points: ids.map((i) => place([ring(i)[0], hy, ring(i)[1]])),
    normal: [0, 1, 0],
    corners: ids.map((i) => spin(unit([radial(i)[0], 1, radial(i)[1]]), turn)),
  });
  faces.push({
    points: ids.map((i) => place([ring(i)[0], -hy, ring(i)[1]])).reverse(),
    normal: [0, -1, 0],
    corners: ids.map((i) => spin(unit([radial(i)[0], -1, radial(i)[1]]), turn)).reverse(),
  });
  return faces;
}

// --- Colour --------------------------------------------------------------------------------

/** #rrggbb as linear-light channels, 0–1. */
export function linear(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  const c = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return [c((n >> 16) & 255), c((n >> 8) & 255), c(n & 255)];
}

/** Linear-light channels back to #rrggbb. */
export function hex([r, g, b]: readonly number[]): string {
  const s = (v: number) => {
    const c = Math.min(1, Math.max(0, v));
    const e = c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
    return Math.round(e * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${s(r ?? 0)}${s(g ?? 0)}${s(b ?? 0)}`;
}

/**
 * The toon light: one direction (from up, right and in front, so the faces seen from the room
 * are lit), two flat tones per surface. A face is lit when it turns toward the light, and its
 * shadow tone is the lit one times SHADE (in linear light). Both the still and the 3D room use it.
 */
export const LIGHT: V3 = unit([0.45, 0.8, 0.4]);
export const SHADE = 0.76;

export const isLit = (normal: V3): boolean =>
  normal[0] * LIGHT[0] + normal[1] * LIGHT[1] + normal[2] * LIGHT[2] > 0;

/** The flat tone a face shows: its colour, or its shadow tone. */
export function tone(colour: string, normal: V3): string {
  if (isLit(normal)) return colour;
  return hex(linear(colour).map((c) => c * SHADE));
}

/** The sky's colour at height `y` on its backdrop. */
export function skyAt(y: number): string {
  const stops = SKY_STOPS;
  if (y <= stops[0]![0]) return stops[0]![1];
  for (let i = 1; i < stops.length; i++) {
    const [y1, c1] = stops[i]!;
    const [y0, c0] = stops[i - 1]!;
    if (y <= y1) {
      const t = (y - y0) / (y1 - y0);
      const a = linear(c0);
      const b = linear(c1);
      return hex(a.map((v, k) => v + (b[k]! - v) * t));
    }
  }
  return stops[stops.length - 1]![1];
}
