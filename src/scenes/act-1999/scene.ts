import { addBeatFades, sceneTimeline } from '../beats';
import { TOTAL_VH, type Beat } from '../registry';
import { activeStep } from '../steps';
import type { SceneContext, SceneModule } from '../types';
import { createGrid, type GridController } from './grid';
import { addCartridges } from './rack';

/** Positions within Act IV, in vh from its start (scroll map and storyboard IV-1 to IV-7). */
const RACK_FROM = 8; // IV-1: the rack slides in over the grid horizon…
const RACK_TO = 30; // …in six chunky steps
const RACK_AWAY = { xPercent: -120 }; // of its width: past the screen's edge
const GRID_TRAVEL = 720; // px the grid flies toward the viewer over the whole act…
const GRID_CELL = 72; // …shown as an offset within one cell, since the rows repeat (grid.ts)
const CART_LEAD = 8; // vh before its window opens that a cartridge leaves its bay (rack.ts)
const WINDOW_OPEN = 6; // vh a window takes to open (or close), in four steps
const RACK_OUT = 296; // IV-5 (1046 vh): the rack slides back out as the last window closes…
const RACK_OFF = 12; // …in four steps, gone before the mail window opens
const LOADER_OPEN = 3; // vh the mail loader takes to open, and to close, as the last window shuts
const LOADER_BLOCKS = 12; // the loading bar fills in this many blocks

// A window opens from a line across its middle: scaled, as one picture (a clip repaints it).
const CLOSED = { scaleX: 0.96, scaleY: 0 };
const OPEN = { scaleX: 1, scaleY: 1 };

/** How far (px, 0 to one cell) the grid lines have slid toward the viewer at `progress` 0–1. */
export const gridOffset = (progress: number): number =>
  Math.round(((Math.min(1, Math.max(0, progress)) * GRID_TRAVEL) % GRID_CELL) * 100) / 100;

/** The cartridge (1–6) that is out of the rack at `vh`, or 0 before the first and at the console. */
export const activeCartridge = (vh: number, beats: readonly Beat[]): number =>
  activeStep(vh, beats, 'project', CART_LEAD, 'console');

/**
 * Act IV · 1999. The grid horizon flies toward the viewer for the whole act, the cartridge
 * rack slides in, each cartridge goes into the deck as its window opens (in steps, like a 1999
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

      // IV-1: the rack arrives over the grid horizon. It slides, and never fades or hides: each of
      // its cartridges is a layer of its own, and integrated graphics stall to put them back.
      const rack = q('[data-a2-rack]');
      tl.fromTo(
        rack,
        { ...RACK_AWAY },
        { xPercent: 0, duration: RACK_TO - RACK_FROM, ease: 'steps(6)' },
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
        tl.fromTo(win, { ...CLOSED }, { ...OPEN, duration: openFor, ease: 'steps(4)' }, start);
        // The mail window ends the descent: it stays open.
        if (beat.to >= TOTAL_VH) continue;
        tl.to(win, { ...CLOSED, duration: closeFor, ease: 'steps(4)' }, end - closeFor);
      }

      // Each cartridge goes into the deck as its window opens, and back as it closes.
      addCartridges(tl, layer, scene.beats, scene.from);

      tl.to(rack, { ...RACK_AWAY, duration: RACK_OFF, ease: 'steps(4)' }, RACK_OUT);

      // IV-5: the last window has closed, so the deck loads the mail program: a small window
      // whose bar fills with the scroll, then shuts as the mail window opens over it.
      const loader = q('[data-loader]');
      const last = scene.beats.find((b) => b.id === 'last');
      if (loader && last) {
        const start = last.from - scene.from;
        const end = last.to - scene.from;
        tl.fromTo(
          loader,
          { ...CLOSED },
          { ...OPEN, duration: LOADER_OPEN, ease: 'steps(3)' },
          start,
        );
        tl.fromTo(
          q('[data-load-bar]'),
          { xPercent: -100 },
          {
            xPercent: 0,
            duration: end - start - LOADER_OPEN * 2 - 2,
            ease: `steps(${LOADER_BLOCKS})`,
          },
          start + LOADER_OPEN,
        );
        tl.to(loader, { ...CLOSED, duration: LOADER_OPEN, ease: 'steps(3)' }, end - LOADER_OPEN);
      }

      // Every render, including a jump straight past a position, comes through here.
      tl.eventCallback('onUpdate', () => {
        const local = tl.time();
        // The data frontier streams toward the viewer, a cell at a time (the lines repeat).
        grid?.render({ offset: gridOffset(local / length) });
        grid?.play(local > 0 && local < length);
        const active = String(activeCartridge(scene.from + local, scene.beats));
        if (layer.dataset.active !== active) layer.dataset.active = active;
        // Off screen, its links are out of reach of the keyboard and of screen readers too.
        const away = local <= RACK_FROM || local >= RACK_OUT + RACK_OFF;
        if (rack && rack.inert !== away) rack.inert = away;
      });
      return tl;
    },

    sleep() {
      grid?.release();
    },

    unmount({ layer }: SceneContext) {
      layer.classList.remove('is-live');
      delete layer.dataset.active;
      layer.querySelector('[data-a2-rack]')?.removeAttribute('inert');
    },
  };
}

export default actFour();
