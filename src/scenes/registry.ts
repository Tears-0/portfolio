import type { SceneModule } from './types';

/**
 * The scroll map: every act and transition at its vh range, with the beats drawn in the
 * storyboard (frame codes in `frames`). Tune pacing here; the engine, the gauge, keyboard
 * paging, deep links and the scroll markers all read from it.
 *
 * Positions are in map vh. The page scrolls SCROLL_PACE viewport heights for each map vh, so
 * the pace of the whole descent is one number and the map itself never changes with it.
 */
export type SceneId =
  'act-2999' | 'contraction' | 'act-2099' | 'noon' | 'act-now' | 'boot' | 'act-1999';
export type EraId = '2999' | '2099' | 'now' | '1999';

export interface Beat {
  /** Matches `data-beat` inside the scene's layer; beats without an element get a grey box. */
  id: string;
  frames: string;
  label: string;
  from: number;
  to: number;
  /** Where everything is still and readable. Keyboard paging stops here. */
  rest?: number;
  /** Deep link (#works …) that lands on this rest point. */
  anchor?: string;
}

export interface SceneDef {
  id: SceneId;
  kind: 'act' | 'transition';
  era: EraId;
  title: string;
  from: number;
  to: number;
  /**
   * Transitions only: where a single point of light sits in the middle of the screen (Sol,
   * the noon sun, the CRT's power-on dot). The time machine's travel cuts in here.
   */
  light?: number;
  /**
   * The scene's last frame is the next scene's first: its layer stays opaque while the next
   * fades in over it, instead of the two crossfading through black.
   */
  seamless?: boolean;
  beats: readonly Beat[];
  load: () => Promise<{ default: SceneModule }>;
}

/** Six cartridges in Act IV, a rest point every 35 vh from 820 (storyboard v2, IV-2 and IV-3). */
const cartridges: Beat[] = Array.from({ length: 6 }, (_, i) => {
  const rest = 820 + i * 35;
  return {
    id: `project-${i + 1}`,
    frames: 'IV-3',
    label: `Project window: cartridge 0${i + 1}`,
    from: rest - 12,
    to: rest + 20,
    rest,
  };
});

export const SCENES: readonly SceneDef[] = [
  {
    id: 'act-2999',
    kind: 'act',
    era: '2999',
    title: 'Act I · 2999 · The Stellar Frontier',
    from: 0,
    to: 150,
    load: () => import('./act-2999/scene'),
    beats: [
      {
        id: 'prologue',
        frames: 'P1–P4 · I-1',
        label: 'Prologue: the star held in the palms',
        from: 0,
        to: 22,
        rest: 0,
        anchor: 'top',
      },
      { id: 'sky', frames: 'I-1', label: 'The star rises into the night sky', from: 12, to: 34 },
      { id: 'greeting', frames: 'I-2', label: 'The greeting', from: 28, to: 70, rest: 40 },
      {
        id: 'starmap',
        frames: 'I-3 · I-4 · I-5',
        label: 'The star map: one star per tool',
        from: 76,
        to: 150,
        rest: 100,
        anchor: 'stars',
      },
    ],
  },
  {
    id: 'contraction',
    kind: 'transition',
    era: '2999',
    title: 'Transition A · Contraction (2999 → 2099)',
    from: 150,
    to: 250,
    light: 190,
    load: () => import('./t-contraction/scene'),
    beats: [
      { id: 'rings', frames: 'A-1', label: 'The outer rings go dark', from: 150, to: 180 },
      { id: 'sol', frames: 'A-2', label: 'One star left: Sol', from: 180, to: 210 },
      {
        id: 'dive',
        frames: 'A-3',
        label: 'Into the solar system; Earth turns hologram',
        from: 210,
        to: 250,
      },
    ],
  },
  {
    id: 'act-2099',
    kind: 'act',
    era: '2099',
    title: 'Act II · 2099 · The Neon Atlas',
    from: 250,
    to: 400,
    load: () => import('./act-2099/scene'),
    beats: [
      {
        id: 'earth',
        frames: 'II-1',
        label: 'The hologram Earth spins',
        from: 250,
        to: 306,
        rest: 280,
        anchor: 'earth',
      },
      {
        id: 'windows',
        frames: 'II-2 · II-3',
        label: 'Windows from places: now to next',
        from: 312,
        to: 400,
        rest: 340,
      },
    ],
  },
  {
    id: 'noon',
    kind: 'transition',
    era: '2099',
    title: 'Transition B · Noon (2099 → Now)',
    from: 400,
    to: 500,
    light: 440,
    load: () => import('./t-noon/scene'),
    beats: [
      { id: 'white', frames: 'B-1', label: 'Into the white', from: 400, to: 430 },
      { id: 'sun', frames: 'B-2', label: 'The white is the noon sun', from: 430, to: 460 },
      {
        id: 'window',
        frames: 'B-3',
        label: 'Kuala Lumpur and the campus, through a window',
        from: 460,
        to: 490,
      },
      { id: 'room', frames: 'B-4', label: 'The room around the window', from: 490, to: 500 },
    ],
  },
  {
    id: 'act-now',
    kind: 'act',
    era: 'now',
    title: 'Act III · Now · The Spatial Continuum',
    from: 500,
    to: 650,
    load: () => import('./act-now/scene'),
    beats: [
      {
        id: 'room',
        frames: 'III-1',
        label: 'The room at rest, its objects marked',
        from: 500,
        to: 544,
        rest: 520,
        anchor: 'room',
      },
      {
        id: 'desk',
        frames: 'III-2 · III-4 · III-5',
        label: 'The desk and the window: the lab, education, identity',
        from: 548,
        to: 584,
        rest: 560,
      },
      {
        id: 'wall',
        frames: 'III-3 · III-6',
        label: 'The bookshelf and the photo board',
        from: 588,
        to: 650,
        rest: 600,
      },
    ],
  },
  {
    id: 'boot',
    kind: 'transition',
    era: 'now',
    title: 'Transition C · Boot (Now → 1999)',
    from: 650,
    to: 750,
    light: 700,
    seamless: true,
    load: () => import('./t-boot/scene'),
    beats: [
      { id: 'monitor', frames: 'C-1', label: 'Into the monitor', from: 650, to: 690 },
      {
        id: 'power-on',
        frames: 'C-2',
        label: 'The screen becomes a CRT and powers on',
        from: 690,
        to: 720,
      },
      { id: 'boot', frames: 'C-3', label: 'Boot to the grid', from: 720, to: 750 },
    ],
  },
  {
    id: 'act-1999',
    kind: 'act',
    era: '1999',
    title: 'Act IV · 1999 · The Silicon Mirage',
    from: 750,
    to: 1100,
    load: () => import('./act-1999/scene'),
    beats: [
      {
        id: 'arrival',
        frames: 'IV-1',
        label: 'Grid horizon and cartridge rack',
        from: 750,
        to: 806,
        rest: 780,
        anchor: 'works',
      },
      ...cartridges,
      { id: 'console', frames: 'IV-4', label: 'CLI console', from: 1018, to: 1046, rest: 1030 },
      { id: 'last', frames: 'IV-5', label: 'The last window closes', from: 1046, to: 1062 },
      {
        id: 'contact',
        frames: 'IV-7',
        label: 'Contact: the mail window, end of the descent',
        from: 1060,
        to: 1100,
        rest: 1080,
        anchor: 'contact',
      },
    ],
  },
];

export const TOTAL_VH = SCENES[SCENES.length - 1]!.to;

/**
 * Viewport heights of scrolling per map vh. 2 halves the scroll speed of the first cut (set on
 * 7 Nov 2026: details went by too fast). Raise it to slow the descent further.
 */
export const SCROLL_PACE = 2;

export interface RestPoint {
  vh: number;
  scene: SceneId;
  beat: string;
  label: string;
  anchor?: string;
}

export const REST_POINTS: readonly RestPoint[] = SCENES.flatMap((scene) =>
  scene.beats.flatMap((beat) =>
    beat.rest === undefined
      ? []
      : [{ vh: beat.rest, scene: scene.id, beat: beat.id, label: beat.label, anchor: beat.anchor }],
  ),
).sort((a, b) => a.vh - b.vh);

/** Deep links: #top, #stars, #earth, #room, #works, #contact → the vh of their rest point. */
export const ANCHORS: Readonly<Record<string, number>> = Object.fromEntries(
  REST_POINTS.flatMap((r) => (r.anchor ? [[r.anchor, r.vh]] : [])),
);

export function sceneAt(vh: number): SceneDef {
  return SCENES.find((s) => vh >= s.from && vh < s.to) ?? SCENES[SCENES.length - 1]!;
}

export function beatAt(vh: number): Beat | undefined {
  const scene = sceneAt(vh);
  const live = scene.beats.filter((b) => vh >= b.from && vh <= b.to);
  // Where beats overlap, prefer the one whose rest point is nearest.
  return live.sort(
    (a, b) => Math.abs((a.rest ?? a.from) - vh) - Math.abs((b.rest ?? b.from) - vh),
  )[0];
}

/** How many scenes lie between scene `id` and the scene at `vh` (0 when it is that scene). */
export function sceneSteps(id: SceneId, vh: number): number {
  return Math.abs(SCENES.findIndex((s) => s.id === id) - SCENES.indexOf(sceneAt(vh)));
}

/** The first act of each era: where the time machine and the gauge's year links land. */
export function eraStart(era: EraId): SceneDef {
  return SCENES.find((s) => s.kind === 'act' && s.era === era)!;
}

/**
 * Gauge year readout: years drift slowly inside acts and sweep across the gap during the
 * transitions (2999 → 2099 → now → 1999). Pairs of [vh, year], linearly interpolated.
 */
const YEAR_STOPS: readonly (readonly [number, number])[] = [
  [0, 2999],
  [150, 2998.5],
  [250, 2099],
  [400, 2098],
  [500, 2026],
  [650, 2026],
  [750, 1999],
  [TOTAL_VH, 1995],
];

export function yearAt(vh: number): number {
  const v = Math.min(Math.max(vh, 0), TOTAL_VH);
  for (let i = 1; i < YEAR_STOPS.length; i++) {
    const [v1, y1] = YEAR_STOPS[i]!;
    const [v0, y0] = YEAR_STOPS[i - 1]!;
    if (v <= v1) return v1 === v0 ? y1 : y0 + ((y1 - y0) * (v - v0)) / (v1 - v0);
  }
  return YEAR_STOPS[YEAR_STOPS.length - 1]![1];
}

/** 2999 shows hundredths (2999.00 → 2998.97 as scrolling begins); later eras show whole years. */
export function formatYear(vh: number): string {
  const year = yearAt(vh);
  return vh < 150 ? year.toFixed(2) : String(Math.round(year));
}

/**
 * Where the time machine's travel to an era goes: the point of light in its incoming
 * transition (the match cut), then the era's first rest point (the self-scroll ends there).
 */
export function travelPlan(era: EraId): { cut: number; rest: number } {
  const act = eraStart(era);
  const incoming = SCENES[SCENES.indexOf(act) - 1];
  const rest = act.beats.find((b) => b.rest !== undefined)?.rest ?? act.from;
  return { cut: incoming?.light ?? act.from, rest };
}
