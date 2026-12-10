import { gsap } from 'gsap';
import { chartRoutes, chartStars, type SectorInput, type Tier } from '../act-2999/starmap';
import { createCosmos, type Chart, type Cosmos } from './canvas';
import { cosmosView, type StageBox } from './views';

/**
 * The one cosmos canvas (Cosmos.astro), behind Act I and Transition A. Both scenes report
 * where their timelines are; this draws the frame for that vh, once per tick, and keeps the sky
 * drifting while either scene is near. It draws only while a scene that uses it is awake and
 * the tab is visible, at most 30 times a second while nothing scrolls.
 *
 * At the boundary between the two scenes both report in the same tick: the one whose playhead
 * is inside its range (not parked at an end) is the one the visitor is in.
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
let box: StageBox = { width: 0, height: 0 };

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

function init(): boolean {
  if (cosmos) return true;
  if (failed) return false;
  canvas = document.querySelector<HTMLCanvasElement>('[data-cosmos-canvas]');
  if (!canvas || !canvas.getContext('2d')) {
    failed = true; // the SVG map and the CSS light stand in
    return false;
  }
  cosmos = createCosmos(canvas, chartFromDom());
  document.documentElement.classList.add('has-cosmos');
  measure();
  window.addEventListener('resize', () => {
    cosmos?.resize();
    measure();
    drawnVh = Number.NaN;
  });
  return true;
}

function frame() {
  if (!cosmos || !canvas || !awake.size || document.hidden) return;
  if (pending.length) {
    vh = (pending.find((p) => p.inside) ?? pending[pending.length - 1]!).vh;
    pending = [];
  }
  const now = performance.now();
  if (vh === drawnVh && (blank || now - drawnAt < IDLE_FRAME)) return;
  // Sol must start where the held star is: follow the light while the prologue still shows.
  if (vh < 16 && vh !== drawnVh) measure();
  const view = cosmosView(vh, now / 1000, box);
  drawnVh = vh;
  drawnAt = now;
  blank = view === null;
  canvas.hidden = blank;
  if (view) cosmos.draw(view);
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
        idle(() => cosmos?.warmPlanet(), 4000);
      }, 1500);
    }
  },
  sleep(owner: string) {
    awake.delete(owner);
    if (awake.size) return;
    gsap.ticker.remove(frame);
    if (canvas) canvas.hidden = true;
    drawnVh = Number.NaN;
  },
  /** False where 2D canvas cannot run: the SVG map and CSS light show instead. */
  get running(): boolean {
    return cosmos !== null;
  },
};
