import { gsap } from 'gsap';
import { loadStage3D, type Stage3D } from '../../engine/stage3d';
import type { Hands3D } from './hands3d';

/** By this vh into Act I the hands have faded out (I-1), so the 3D ones stop drawing. */
export const HANDS_GONE = 14;

export interface Prologue3D {
  /** The scene came within one scene of the visitor: load the 3D once the page is idle. */
  wake(layer: HTMLElement): void;
  /** It fell two or more scenes away: give the shared canvas back. */
  sleep(layer: HTMLElement): void;
  /** Where Act I's timeline is, in vh from its start. */
  at(local: number): void;
  unmount(): void;
}

/**
 * The prologue's hi-fi arms and star (hands3d.ts) in the shared 3D canvas. They draw while the
 * prologue shows and the scene is near; the drawn (SVG) hands stay wherever 3D cannot run.
 */
export function createPrologue3D(): Prologue3D {
  let local = 0;
  let near = false;
  let loading = false;
  let stage: Stage3D | null = null;
  let hands: Hands3D | null = null;
  const cleanups: (() => void)[] = [];

  /** Loads three.js and the arms model (once), then draws them every frame they show. */
  async function load(layer: HTMLElement) {
    const slot = layer.querySelector<HTMLElement>('[data-3d-slot]');
    const art = layer.querySelector<HTMLElement>('[data-tm-art]');
    const light = layer.querySelector<HTMLElement>('[data-tm-light]');
    const machine = layer.querySelector<HTMLElement>('[data-time-machine]');
    if (loading || hands || !slot || !art || !light || !machine) return;
    loading = true;
    stage = await loadStage3D();
    if (!stage) return; // no 3D here: the drawn hands stay
    const { createHands3D } = await import('./hands3d');
    const made = await createHands3D(stage, slot, art, light).catch(() => null);
    if (!made) return;
    hands = made;

    // The 3D lamp takes the time machine's charge colour and level, whenever they change.
    const syncCharge = () =>
      made.charge(
        getComputedStyle(machine).getPropertyValue('--charge').trim() || '#9fe7f5',
        Number(machine.dataset.level ?? 0),
      );
    const watcher = new MutationObserver(syncCharge);
    watcher.observe(machine, { attributes: true, attributeFilter: ['style', 'data-level'] });
    syncCharge();

    // How far the hold has gone, in eras: the charge segments' fills (0–1 each), summed.
    const segments = [...machine.querySelectorAll<SVGElement>('[data-tm-segment]')];
    const progress = () =>
      segments.reduce((sum, seg) => sum + (Number(seg.style.getPropertyValue('--fill')) || 0), 0);

    const held = stage;
    const frame = () => {
      if (!near || local >= HANDS_GONE) return;
      if (!held.holds(slot)) {
        // Take the canvas; when another scene takes it, the drawn hands show again.
        held.claim(slot, () => layer.classList.remove('has-3d'));
        made.layout();
        layer.classList.add('has-3d');
      }
      made.tick(performance.now() / 1000, progress());
      made.render();
    };
    gsap.ticker.add(frame);
    frame(); // show them at once, without waiting for the next tick
    // The same stage draws the room later: it gets ready now, while nothing is scrolling.
    void import('../room/driver').then(({ roomDriver }) => roomDriver.preload());
    const undoResize = held.onResize(() => {
      if (held.holds(slot)) made.layout();
    });
    cleanups.push(() => {
      gsap.ticker.remove(frame);
      watcher.disconnect();
      undoResize();
      held.release(slot);
    });
  }

  return {
    // Act I is where every visit starts, so its 3D loads once the page is idle rather than
    // competing with the first paint: the drawn hands show until then.
    wake(layer) {
      near = true;
      const start = () => void load(layer);
      if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 2500 });
      else setTimeout(start, 600);
    },
    sleep(layer) {
      near = false;
      const slot = layer.querySelector<HTMLElement>('[data-3d-slot]');
      if (slot) stage?.release(slot);
    },
    at(vh) {
      local = vh;
    },
    unmount() {
      for (const cleanup of cleanups.splice(0)) cleanup();
    },
  };
}
