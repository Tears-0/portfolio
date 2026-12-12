import { gsap } from 'gsap';
import { chartRoutes, chartStars, type SectorInput, type Tier } from '../act-2999/starmap';
import { decodeGeography, type Atlas } from './atlas';
import { createCosmos, type Chart, type Cosmos, type CosmosView } from './canvas';
import { stepTurn, type TurnState } from './globe';
import type { Place, Places } from './hologram';
import { cosmosView, type StageBox } from './views';

/**
 * The one cosmos canvas (Cosmos.astro), behind Act I, Transition A, Act II and Transition B.
 * Each scene reports where its timeline is; this draws the frame for that vh, once per tick,
 * and keeps the sky drifting and the hologram turning while a scene that uses it is near. It
 * draws only while such a scene is awake and the tab is visible, at most 30 times a second
 * while nothing scrolls or turns.
 *
 * At the boundary between two scenes both report in the same tick: the one whose playhead is
 * inside its range (not parked at an end) is the one the visitor is in.
 */

/** ms between frames while only the drift and the twinkle move. */
const IDLE_FRAME = 33;

let canvas: HTMLCanvasElement | null = null;
let cosmos: Cosmos | null = null;
let failed = false;
let warmed = false;
const awake = new Set<string>();
let pending: { vh: number; inside: boolean }[] = [];
let vh = 0;
let drawnVh = Number.NaN;
let drawnAt = 0;
let blank = false;
let still = false;
let box: StageBox = { width: 0, height: 0 };
/** What time has added to the hologram's turn, and how fast it turns now (0 while held). */
let turn: TurnState = { free: 0, sway: 0 };
let speed = 1;
let held = 0;
let releasedAt = Number.NEGATIVE_INFINITY;
let lastTick = 0;
let atlasRequested = false;
/** From this vh on, something opaque covers the canvas (the 3D room): nothing is drawn. */
let coverFrom = Number.POSITIVE_INFINITY;
const listeners = new Set<(view: CosmosView, box: StageBox) => void>();
/** Holding stops the turn over 400 ms; it resumes 1 s after the last hold lets go. */
const STOP_MS = 400;
const RESUME_AFTER_MS = 1000;

/** The tool stars, read back from the DOM map (whose order and names starmap.ts placed). */
function chartFromDom(): Chart | undefined {
  const sections = [...document.querySelectorAll<HTMLElement>('[data-chart] [data-sector]')];
  if (!sections.length) return undefined;
  const groups: SectorInput[] = sections.map((section) => ({
    id: section.dataset.sector ?? '',
    name: '',
    tools: [...section.querySelectorAll<HTMLElement>('.i-star')].map((star) => ({
      name: star.querySelector('.i-star-name')?.textContent?.trim() ?? '',
      tier: (star.dataset.tier === 'daily'
        ? 'Daily'
        : star.dataset.tier === 'comfortable'
          ? 'Comfortable'
          : 'Familiar') as Tier,
      landmark: star.classList.contains('landmark'),
    })),
  }));
  const { stars } = chartStars(groups);
  return { stars, routes: chartRoutes(stars) };
}

/** Where the prologue's light is, so Sol appears exactly where the held star was. */
function measure() {
  if (!cosmos) return;
  const { width, height } = cosmos.size();
  const light = document.querySelector<HTMLElement>('[data-tm-light]')?.getBoundingClientRect();
  box = {
    width,
    height,
    light:
      light && light.width > 0
        ? {
            x: light.left + light.width / 2,
            y: light.top + light.height / 2,
            size: light.width * 2.4,
          }
        : undefined,
  };
}

/** Act II's windows' anchors and the 2028 path, read from its markup. */
function placesFromDom(): Places | undefined {
  const nodes = [...document.querySelectorAll<HTMLElement>('[data-place]')];
  if (!nodes.length) return undefined;
  const places: Place[] = nodes.map((n) => ({
    id: n.dataset.place ?? '',
    lat: Number(n.dataset.lat),
    lon: Number(n.dataset.lon),
  }));
  const route = document.querySelector<HTMLElement>('[data-path-from]');
  const from = places.find((p) => p.id === route?.dataset.pathFrom);
  const to = places.find((p) => p.id === route?.dataset.pathTo);
  return {
    places,
    path: from && to ? { from, to, label: route?.dataset.pathLabel ?? '' } : undefined,
  };
}

/** Natural Earth's coast and land, fetched once the page is idle (about 8 KB gzipped). */
function loadAtlas() {
  if (atlasRequested) return;
  atlasRequested = true;
  import('../../data/atlas.json')
    .then((mod) => {
      cosmos?.setGeography(decodeGeography((mod.default ?? mod) as Atlas));
      drawnVh = Number.NaN;
    })
    .catch(() => {
      atlasRequested = false; // the graticule alone stands in; try again on the next wake
    });
}

function init(): boolean {
  if (cosmos) return true;
  if (failed) return false;
  canvas = document.querySelector<HTMLCanvasElement>('[data-cosmos-canvas]');
  if (!canvas || !canvas.getContext('2d')) {
    failed = true; // the SVG map and the CSS light stand in
    return false;
  }
  cosmos = createCosmos(canvas, chartFromDom());
  const places = placesFromDom();
  if (places) cosmos.setPlaces(places);
  document.documentElement.classList.add('has-cosmos');
  measure();
  window.addEventListener('resize', () => {
    cosmos?.resize();
    measure();
    drawnVh = Number.NaN;
  });
  return true;
}

/** Advances the hologram's turn: it eases to a stop while held, and resumes a second after. */
function advance(now: number) {
  const dt = Math.min(0.1, Math.max(0, (now - lastTick) / 1000));
  lastTick = now;
  const target = held > 0 || now - releasedAt < RESUME_AFTER_MS ? 0 : 1;
  const step = (dt * 1000) / STOP_MS;
  speed = target < speed ? Math.max(target, speed - step) : Math.min(target, speed + step);
  turn = stepTurn(turn, dt, vh, speed);
}

function frame() {
  if (!cosmos || !canvas || !awake.size || document.hidden) return;
  if (pending.length) {
    vh = (pending.find((p) => p.inside) ?? pending[pending.length - 1]!).vh;
    pending = [];
  }
  const now = performance.now();
  advance(now);
  if (vh === drawnVh && (blank || still || now - drawnAt < IDLE_FRAME)) return;
  // Sol must start where the held star is: follow the light while the prologue still shows.
  if (vh < 16 && vh !== drawnVh) measure();
  const view = vh >= coverFrom ? null : cosmosView(vh, now / 1000, box, turn);
  drawnVh = vh;
  drawnAt = now;
  blank = view === null;
  still = view?.still ?? false;
  canvas.hidden = blank;
  if (view) {
    cosmos.draw(view);
    for (const listen of listeners) listen(view, box);
  }
}

export const cosmosDriver = {
  /** A scene's timeline is at `at` (absolute vh); `inside` unless parked at one of its ends. */
  report(at: number, inside: boolean) {
    pending.push({ vh: at, inside });
  },
  /** A scene that uses the cosmos came near: start drawing (making the sprites when idle). */
  wake(owner: string) {
    if (!init()) return;
    if (!awake.size) gsap.ticker.add(frame);
    awake.add(owner);
    if (!warmed) {
      warmed = true;
      // The sky's tiles and sprites first, then the planet: two idle moments, not one long one.
      const idle = (fn: () => void, timeout: number) =>
        'requestIdleCallback' in window
          ? requestIdleCallback(fn, { timeout })
          : setTimeout(fn, timeout / 5);
      idle(() => {
        cosmos?.warm();
        drawnVh = Number.NaN;
        idle(() => {
          loadAtlas();
          cosmos?.warmPlanet();
        }, 4000);
      }, 1500);
    } else loadAtlas();
  },
  sleep(owner: string) {
    awake.delete(owner);
    if (awake.size) return;
    gsap.ticker.remove(frame);
    if (canvas) canvas.hidden = true;
    drawnVh = Number.NaN;
  },
  /** From `from` vh on the 3D room covers the canvas, so it stops drawing (null: it does not). */
  cover(from: number | null) {
    coverFrom = from ?? Number.POSITIVE_INFINITY;
    drawnVh = Number.NaN;
  },
  /** False where 2D canvas cannot run: the SVG map and CSS light show instead. */
  get running(): boolean {
    return cosmos !== null;
  },
  /**
   * Stops the hologram's turn while the visitor holds a window or the globe (on), and lets it
   * resume a second after the last hold ends (off). Holds nest.
   */
  hold(on: boolean) {
    if (on) held += 1;
    else if (held > 0) {
      held -= 1;
      if (!held) releasedAt = performance.now();
    }
  },
  /** Called with every frame drawn, so DOM placed on the hologram (Act II's windows) follows it. */
  onFrame(listen: (view: CosmosView, box: StageBox) => void): () => void {
    listeners.add(listen);
    return () => listeners.delete(listen);
  },
};
