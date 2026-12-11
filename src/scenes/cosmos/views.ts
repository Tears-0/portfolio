import type { CosmosView } from './canvas';
import {
  ARRIVAL_SPIN,
  GLOBE_SPANS,
  exposureAt,
  glitchAt,
  pushFrame,
  turnAt,
  type TurnState,
} from './globe';
import { globeFrame } from './system';

/**
 * What the cosmos shows at each vh from Act I to Transition B (0–500), as one pure function, so
 * neighbouring scenes draw the same frame at their hand-overs and the tests can hold the
 * storyboard's frames to it:
 *
 * - I-1 (0–36): the sky fades in as the arms sink; Sol crossfades in where the held star was
 *   and rises to its place above the greeting.
 * - I-2 (28–70): the greeting under Sol, over the vignette.
 * - I-3 (64–100): Sol settles at the centre; the sky tilts back into the map; the rings fade in
 *   and the routes draw out from Sol; the DOM labels arrive last.
 * - I-5 and A-1 (120–180): the map pulls out; the systems wink out from the rim inward, the
 *   routes retract with them, and the sky goes dark.
 * - A-2 (180–210): Sol alone at the centre: the time machine's travel cuts in at 190.
 * - A-3 (210–240): the dive past the orbits to the third planet.
 * - A-4 (240–250): the scan line rises up the planet, hologram below it.
 * - II-1 to II-3 (250–400): the hologram Earth spins, then turns Malaysia to face the windows
 *   (globe.ts holds its motion); the exit levels it on Kuala Lumpur and it starts to brighten.
 * - B-1 (400–430): the push into Kuala Lumpur; the lines brighten to white, then the screen.
 * - B-2 (430–460): the white contracts into the noon sun, centred (the travel cuts in at 440).
 * - B-3 and B-4 (460–500): the pull-back: the sun beside the twin towers, the campus, then the
 *   window frame, the curtain and the room (a stand-in until R6's toon room). It dims to Act
 *   III's grey box as it settles, so the hand-over at 500 cannot be seen.
 */

/** Sol's glare square at its home, in CSS px. */
export const SOL_SIZE = 320;
/** The map's tilt before it rises flat, radians. */
export const TILT_FROM = (72 * Math.PI) / 180;
/** How far the map has pulled out by the time its last system goes dark. */
export const PULL_TO = 0.62;
/** Where Sol waits during the greeting, as a share of the screen's height. */
export const SOL_GREETING = 0.3;
/** Past this Act III covers the cosmos, so it stops drawing. */
export const END = 502;

type Span = readonly [number, number];

/** The storyboard's spans, in absolute vh. */
export const SPANS = {
  sky: [2, 16],
  solIn: [0, 14], // as the arms sink (HANDS_GONE): the held star becomes Sol
  rise: [12, 36],
  home: [64, 84],
  tilt: [76, 100],
  map: [76, 88],
  rings: [80, 96],
  routes: [86, 100],
  labels: [92, 100],
  dim: [82, 100],
  pull: [120, 180],
  wink: [150, 180],
  dark: [150, 180],
  stars: [210, 228],
  dive: [210, 240],
  scan: [240, 250],
  ground: [244, 262], // the 2099 night under the hologram
  hud: [250, 262], // the sky and vignette give way to the HUD
  places: GLOBE_SPANS.places,
  path: GLOBE_SPANS.path,
  fold: [380, 396],
  white: [410, 430],
  contract: [430, 440],
  pullBack: [460, 497],
  curtain: [468, 490],
  dimRoom: [494, 500],
} as const satisfies Record<string, Span>;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const smooth = (n: number) => {
  const t = clamp01(n);
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 before the span, 1 after it, eased in between. */
export const along = (vh: number, [a, b]: Span): number => smooth((vh - a) / (b - a));
/** The same, linear. */
export const linear = (vh: number, [a, b]: Span): number => clamp01((vh - a) / (b - a));

export interface StageBox {
  width: number;
  height: number;
  /** The prologue's light: where the held star was, and how big its glare looked. */
  light?: { x: number; y: number; size: number };
}

/** The map's pose: shared by the canvas and the DOM map (its CSS transform and labels). */
export function mapPose(vh: number): { tilt: number; pull: number; labels: number } {
  return {
    tilt: TILT_FROM * (1 - along(vh, SPANS.tilt)),
    pull: lerp(1, PULL_TO, along(vh, SPANS.pull)),
    labels: along(vh, SPANS.labels),
  };
}

/** Where Sol is (centre, CSS px) and how big, before the dive takes it over. */
export function solAt(
  vh: number,
  box: StageBox,
): { x: number; y: number; size: number; alpha: number } {
  const { width: w, height: h } = box;
  const light = box.light ?? { x: w / 2, y: h * 0.6, size: 120 };
  const rise = along(vh, SPANS.rise);
  const home = along(vh, SPANS.home);
  return {
    x: lerp(light.x, w / 2, rise),
    y: lerp(lerp(light.y, h * SOL_GREETING, rise), h / 2, home),
    size: lerp(light.size, SOL_SIZE, rise),
    alpha: linear(vh, SPANS.solIn),
  };
}

/**
 * The whole frame at `vh`, or null when the cosmos shows nothing (the prologue's rest, Act III
 * on). `turn` is what time has added to the hologram's spin (the driver keeps it).
 */
export function cosmosView(
  vh: number,
  seconds: number,
  box: StageBox,
  turn: TurnState = { free: 0, sway: 0 },
): CosmosView | null {
  if (vh <= 0.05 || vh > END) return null;
  const skyIn = along(vh, SPANS.sky);
  const hud = along(vh, SPANS.hud);
  const sky =
    (skyIn * (1 - 0.4 * along(vh, SPANS.dim)) * (1 - 0.85 * along(vh, SPANS.dark)) +
      0.18 * along(vh, SPANS.stars)) *
    (1 - 0.45 * hud);
  const view: CosmosView = {
    seconds,
    sky,
    // Parallax: the nearest stars climb an eighth of the screen for each 100 vh scrolled.
    lift: (vh / 100) * box.height * 0.125,
    vignette: 0.55 * skyIn * (1 - hud),
    ground: along(vh, SPANS.ground),
  };
  if (vh >= SPANS.white[0]) {
    view.still = vh >= SPANS.contract[0];
    view.noon = {
      white: along(vh, SPANS.white) ** 2,
      contract: linear(vh, SPANS.contract),
      pull: along(vh, SPANS.pullBack),
      curtain: along(vh, SPANS.curtain),
      dim: along(vh, SPANS.dimRoom),
    };
  }
  if (vh > SPANS.scan[1]) {
    if (vh < SPANS.contract[0]) view.globe = globeAt(vh, seconds, box, turn);
    return view;
  }
  if (vh < SPANS.dive[0]) view.sol = solAt(vh, box);
  else view.dive = linear(vh, SPANS.dive);
  // The scan holds the turn Act II starts from, so the hologram it leaves is the one that spins.
  if (vh >= SPANS.scan[0]) view.earth = { scan: linear(vh, SPANS.scan), spin: ARRIVAL_SPIN };
  const alpha = along(vh, SPANS.map);
  if (alpha > 0 && vh < SPANS.wink[1]) {
    const pose = mapPose(vh);
    view.map = {
      tilt: pose.tilt,
      pull: pose.pull,
      alpha,
      rings: along(vh, SPANS.rings),
      routes: along(vh, SPANS.routes),
      wink: linear(vh, SPANS.wink),
    };
  }
  return view;
}

/** Act II's hologram (and Transition B's push into it) at `vh`. */
function globeAt(vh: number, seconds: number, box: StageBox, turn: TurnState) {
  const fold = 1 - along(vh, SPANS.fold);
  const exposure = exposureAt(vh);
  return {
    frame: pushFrame(vh, globeFrame(box.width, box.height)),
    ...turnAt(vh, turn),
    exposure,
    places: along(vh, SPANS.places) * fold,
    path: along(vh, SPANS.path) * fold,
    lights: 1 - smooth(exposure * 3),
    glitch: exposure < 0.05 ? glitchAt(seconds) : null,
  };
}
