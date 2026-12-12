/**
 * Act I's night sky: thousands of stars at three depths, a faint galactic band and thin nebula
 * dust, the same every visit (seeded). Positions are in a unit tile that wraps both ways, so the
 * sky can drift for ever: the far and middle depths are baked once into tiles, and the nearest
 * stars are drawn one by one with the prologue star's glare and twinkle.
 */

export interface SkyStar {
  x: number;
  y: number;
  /** Radius in CSS px. */
  size: number;
  alpha: number;
  colour: string;
}

export interface BrightStar {
  x: number;
  y: number;
  /** The glare sprite's side in CSS px. */
  size: number;
  /** 0–1: where in the 8 s breath this star is. */
  phase: number;
  /** An index into STAR_COLOURS. */
  colour: number;
}

export interface SkyField {
  far: SkyStar[];
  mid: SkyStar[];
  bright: BrightStar[];
}

/** Star colours by temperature, blue-white to orange, and how common each is. */
export const STAR_COLOURS: readonly string[] = [
  '#9bb0ff',
  '#aabfff',
  '#cad7ff',
  '#f8f7ff',
  '#fff4ea',
  '#ffd2a1',
  '#ffcc6f',
];
const WEIGHTS = [0.05, 0.12, 0.2, 0.31, 0.18, 0.09, 0.05];

/** How many stars each depth holds. */
export const COUNTS = { far: 1700, mid: 420, bright: 90 } as const;

/** Seconds for each depth to drift one tile across: the nearest about 120 s a sweep. */
export const SWEEP = { far: 320, mid: 200, bright: 120 } as const;

/** The galactic band's middle line: periodic in x, so the tile wraps without a seam. */
export const bandY = (x: number): number =>
  0.46 + 0.11 * Math.sin(Math.PI * 2 * x) + 0.025 * Math.sin(Math.PI * 6 * x + 1);

/** A small seeded random generator (mulberry32): the same sky every visit. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickColour(r: number): number {
  let sum = 0;
  for (let i = 0; i < WEIGHTS.length; i++) {
    sum += WEIGHTS[i]!;
    if (r < sum) return i;
  }
  return 3;
}

/** A normally distributed number (Box–Muller), for stars clustering on the band. */
const gauss = (random: () => number) =>
  Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(Math.PI * 2 * random());

const wrap = (n: number) => ((n % 1) + 1) % 1;

export function skyField(seed = 2999): SkyField {
  const random = seeded(seed);
  const star = (band: boolean, size: [number, number], alpha: [number, number]): SkyStar => {
    const x = random();
    const y = band ? wrap(bandY(x) + gauss(random) * 0.06) : random();
    // Most stars are faint; a few are bright (a power law, as in a real sky).
    const k = random() ** 2.4;
    return {
      x,
      y,
      size: size[0] + (size[1] - size[0]) * k,
      alpha: alpha[0] + (alpha[1] - alpha[0]) * (0.3 * random() + 0.7 * k),
      colour: STAR_COLOURS[pickColour(random())]!,
    };
  };
  const far = Array.from({ length: COUNTS.far }, (_, i) =>
    star(i % 20 < 9, [0.35, 0.95], [0.12, 0.6]),
  );
  const mid = Array.from({ length: COUNTS.mid }, (_, i) =>
    star(i % 5 === 0, [0.55, 1.35], [0.3, 0.9]),
  );
  const bright = Array.from({ length: COUNTS.bright }, () => ({
    x: random(),
    y: random(),
    size: 10 + 26 * random() ** 3,
    phase: random(),
    colour: pickColour(random()),
  }));
  return { far, mid, bright };
}

/** Where a drifting depth's tile starts, in CSS px, wrapped into one tile. */
export function driftOffset(
  seconds: number,
  sweep: number,
  width: number,
  height: number,
  lift: number,
): { x: number; y: number } {
  const x = ((seconds / sweep) * width) % width;
  const y = ((((seconds / sweep) * 0.18 * height - lift) % height) + height) % height;
  return { x, y };
}
