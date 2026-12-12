import { addBeatFades, sceneTimeline } from '../beats';
import { TOTAL_VH, type Beat } from '../registry';
import { activeStep } from '../steps';
import type { SceneContext, SceneModule } from '../types';
import { createGrid, type GridController } from './grid';

/** Positions within Act IV, in vh from its start (scroll map and storyboard IV-1 to IV-7). */
const RACK_FROM = 8; // IV-1: the rack slides in over the grid horizon…
const RACK_TO = 30; // …in six chunky steps
const GRID_TRAVEL = 720; // px the grid flies toward the viewer over the whole act…
const GRID_CELL = 72; // …shown as an offset within one cell, since the rows repeat (grid.ts)
const CART_LEAD = 8; // vh before its window opens that a cartridge slides forward
const WINDOW_OPEN = 6; // vh a window takes to open (or close), in four steps
const RACK_OUT = 296; // IV-5 (1046 vh): the rack powers down as the last window closes…
const RACK_OFF = 12; // …in four steps, gone before the mail window opens
const LOADER_OPEN = 3; // vh the mail loader takes to open, and to close, as the last window shuts
const LOADER_BLOCKS = 12; // the loading bar fills in this many blocks
const MAIL_LEAD = 30; // vh before the mail window that its bot check starts loading (mail.ts)

const CLOSED = 'inset(50% 0% 50% 0%)';
const OPEN = 'inset(0% 0% 0% 0%)';

/** How far (px, 0 to one cell) the grid lines have slid toward the viewer at `progress` 0–1. */
export const gridOffset = (progress: number): number =>
  Math.round(((Math.min(1, Math.max(0, progress)) * GRID_TRAVEL) % GRID_CELL) * 100) / 100;

/** The cartridge (1–6) that is out of the rack at `vh`, or 0 before the first and at the console. */
export const activeCartridge = (vh: number, beats: readonly Beat[]): number =>
  activeStep(vh, beats, 'project', CART_LEAD, 'console');

/**
 * Act IV · 1999. The grid horizon flies toward the viewer for the whole act, the cartridge
 * rack slides in, each cartridge slides forward as its window opens (in steps, like a 1999
 * window manager), then the console, and last the mail window where the descent ends. Every
 * state comes from the scroll position, both directions.
 */
function actFour(): SceneModule {
  let grid: GridController | null = null;

  return {
    mount({ layer }: SceneContext) {
      // (The engine marks the layer is-live one scene ahead, which swaps in the 1999 type.)
      const canvas = layer.querySelector<HTMLCanvasElement>('[data-grid-canvas]');
      grid = canvas && createGrid(canvas);
    },

    timeline(ctx: SceneContext) {
      const { layer, scene } = ctx;
      const q = (selector: string) => layer.querySelector<HTMLElement>(selector);
      const length = scene.to - scene.from;
      const tl = sceneTimeline(ctx);
      addBeatFades(tl, ctx);

      // IV-1: the rack arrives over the grid horizon.
      tl.fromTo(
        q('[data-a2-rack]'),
        { x: -280, autoAlpha: 0 },
        { x: 0, autoAlpha: 1, duration: RACK_TO - RACK_FROM, ease: 'steps(6)' },
        RACK_FROM,
      );

      // IV-2/IV-3: each window opens in four steps on its way to its rest point and closes the
      // same way after it; the console, then the mail window, open the same way.
      for (const beat of scene.beats) {
        const win = layer.querySelector<HTMLElement>(`[data-beat="${beat.id}"] .a2-window`);
        if (!win || beat.rest === undefined) continue;
        const start = beat.from - scene.from;
        const rest = beat.rest - scene.from;
        const end = beat.to - scene.from;
        const openFor = Math.min(WINDOW_OPEN, rest - start);
        const closeFor = Math.min(WINDOW_OPEN, end - rest);
        tl.fromTo(
          win,
          { clipPath: CLOSED, scale: 0.96 },
          { clipPath: OPEN, scale: 1, duration: openFor, ease: 'steps(4)' },
          start,
        );
        // The mail window ends the descent: it stays open.
        if (beat.to >= TOTAL_VH) continue;
        tl.to(
          win,
          { clipPath: CLOSED, scale: 0.96, duration: closeFor, ease: 'steps(4)' },
          end - closeFor,
        );
      }

      tl.to(q('[data-a2-rack]'), { autoAlpha: 0, duration: RACK_OFF, ease: 'steps(4)' }, RACK_OUT);

      // IV-5: the last window has closed, so the deck loads the mail program: a small window
      // whose bar fills with the scroll, then shuts as the mail window opens over it.
      const loader = q('[data-loader]');
      const last = scene.beats.find((b) => b.id === 'last');
      if (loader && last) {
        const start = last.from - scene.from;
        const end = last.to - scene.from;
        tl.fromTo(
          loader,
          { clipPath: CLOSED },
          { clipPath: OPEN, duration: LOADER_OPEN, ease: 'steps(3)' },
          start,
        );
        tl.fromTo(
          q('[data-load-bar]'),
          { clipPath: 'inset(0% 100% 0% 0%)' },
          {
            clipPath: OPEN,
            duration: end - start - LOADER_OPEN * 2 - 2,
            ease: `steps(${LOADER_BLOCKS})`,
          },
          start + LOADER_OPEN,
        );
        tl.to(
          loader,
          { clipPath: CLOSED, duration: LOADER_OPEN, ease: 'steps(3)' },
          end - LOADER_OPEN,
        );
      }

      const mail = q('[data-mail]');
      const contact = scene.beats.find((b) => b.id === 'contact');
      const mailNear = (contact?.from ?? scene.to) - scene.from - MAIL_LEAD;

      // Every render, including a jump straight past a position, comes through here.
      tl.eventCallback('onUpdate', () => {
        const local = tl.time();
        // The data frontier streams toward the viewer, a cell at a time (the lines repeat).
        grid?.render({ offset: gridOffset(local / length) });
        grid?.play(local > 0 && local < length);
        const active = String(activeCartridge(scene.from + local, scene.beats));
        if (layer.dataset.active !== active) layer.dataset.active = active;
        // Near the mail window: its bot check loads now, so the form is ready when it opens.
        if (mail && local >= mailNear && mail.dataset.near === undefined) {
          mail.dataset.near = '';
          mail.dispatchEvent(new Event('mail:near'));
        }
      });
      return tl;
    },

    sleep() {
      grid?.release();
    },

    unmount({ layer }: SceneContext) {
      layer.classList.remove('is-live');
      delete layer.dataset.active;
    },
  };
}

export default actFour();
