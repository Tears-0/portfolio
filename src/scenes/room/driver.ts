import { gsap } from 'gsap';
import { loadStage3D, wants3D, type Stage3D } from '../../engine/stage3d';
import { cosmosDriver } from '../cosmos/driver';
import type { Room3D } from './build';
import { SHOWN, ease, shotAt, type Shot } from './camera';

/**
 * The one 3D room (Room.astro's slot, behind the layers), shared by Transition B, Act III and
 * Transition C, as the cosmos canvas is shared before it. Each scene reports where its timeline
 * is; this draws the room for that vh from the shared WebGL canvas, while one of them is near
 * and the tab is visible, at most 30 times a second while only the curtain and the dust move.
 *
 * The room loads once the page is idle: on the prologue, after the hands (preload), or when the
 * first of its scenes comes near if the visitor was faster. Its first draw holds the graphics
 * card for a quarter of a second while the driver builds its shaders, and on the prologue that
 * interrupts no scrolling. Where 3D cannot run, nothing here draws: Transition B's 2D
 * stand-in, the still drawing of the room and the CSS power-on stand in (`failed`).
 */

export interface RoomFrame {
  vh: number;
  shot: Shot;
  width: number;
  height: number;
}

/** ms between frames while nothing scrolls. */
const IDLE_FRAME = 33;

/** The screensaver fades out just before the push reaches the glass (Transition C). */
export const screenAt = (vh: number): number => 1 - ease((vh - 674) / 12);

/** How much of the room shows at `vh`: it fades in over Transition B's sun, and stays. */
export const roomAlpha = (vh: number): number =>
  vh < SHOWN.from || vh > SHOWN.to ? 0 : ease((vh - SHOWN.from) / (SHOWN.full - SHOWN.from));

let slot: HTMLElement | null = null;
let stage: Stage3D | null = null;
let room: Room3D | null = null;
let state: 'idle' | 'loading' | 'ready' | 'failed' = 'idle';
const awake = new Set<string>();
let pending: { vh: number; inside: boolean }[] = [];
let vh = Number.NaN;
let drawnVh = Number.NaN;
let drawnAt = 0;
let shownAlpha = -1;
const listeners = new Set<(frame: RoomFrame) => void>();
const changes = new Set<() => void>();

function settle(next: 'ready' | 'failed') {
  state = next;
  document.documentElement.classList.toggle('has-room', next === 'ready');
  // The 2D noon stops where the 3D room is opaque over it.
  cosmosDriver.cover(next === 'ready' ? SHOWN.full : null);
  for (const fn of changes) fn();
}

async function load() {
  if (state !== 'idle') return;
  slot = document.querySelector<HTMLElement>('[data-room-slot]');
  if (!slot || !wants3D()) return settle('failed');
  state = 'loading';
  try {
    stage = await loadStage3D();
    if (!stage) return settle('failed');
    const { createRoom3D } = await import('./build');
    const made = await createRoom3D(stage);
    await made.warm();
    room = made;
    const held = stage;
    held.onResize(() => {
      if (slot && held.holds(slot)) room?.layout();
      drawnVh = Number.NaN;
    });
    settle('ready');
  } catch {
    settle('failed');
  }
}

/** Loads the room at the page's next idle moment, unless it has loaded or cannot. */
function preload() {
  if (state !== 'idle') return;
  if ('requestIdleCallback' in window) requestIdleCallback(() => void load(), { timeout: 3000 });
  else setTimeout(() => void load(), 600);
}

function frame() {
  if (!room || !stage || !slot || !awake.size || document.hidden) return;
  if (pending.length) {
    vh = (pending.find((p) => p.inside) ?? pending[pending.length - 1]!).vh;
    pending = [];
  }
  if (!Number.isFinite(vh)) return;
  const alpha = roomAlpha(vh);
  if (alpha !== shownAlpha) {
    shownAlpha = alpha;
    slot.hidden = alpha <= 0;
    slot.style.setProperty('opacity', alpha.toFixed(3));
  }
  if (alpha <= 0) return;
  if (!stage.holds(slot)) {
    stage.claim(slot, () => (drawnVh = Number.NaN));
    room.layout();
    drawnVh = Number.NaN;
  }
  const now = performance.now();
  if (vh === drawnVh && now - drawnAt < IDLE_FRAME) return;
  const { width, height } = stage.size();
  if (!width || !height) return;
  const shot = shotAt(vh, width / height);
  room.render(shot, now / 1000, screenAt(vh));
  drawnVh = vh;
  drawnAt = now;
  for (const listen of listeners) listen({ vh, shot, width, height });
}

export const roomDriver = {
  /** A scene's timeline is at `at` (absolute vh); `inside` unless parked at one of its ends. */
  report(at: number, inside: boolean) {
    pending.push({ vh: at, inside });
  },
  /** A scene that shows the room came near: load it once the page is idle, and draw. */
  wake(owner: string) {
    if (!awake.size) gsap.ticker.add(frame);
    awake.add(owner);
    preload();
  },
  preload,
  sleep(owner: string) {
    awake.delete(owner);
    if (awake.size) return;
    gsap.ticker.remove(frame);
    if (slot) {
      slot.hidden = true;
      stage?.release(slot);
    }
    shownAlpha = -1;
    drawnVh = Number.NaN;
  },
  /** 'ready' once the 3D room draws; 'failed' where it cannot (the still drawing shows). */
  get state() {
    return state;
  },
  /** Called whenever the state changes; returns the undo. */
  onChange(fn: () => void): () => void {
    changes.add(fn);
    return () => changes.delete(fn);
  },
  /** Called with every frame drawn, so DOM placed in the room (the objects' markers) follows it. */
  onFrame(listen: (frame: RoomFrame) => void): () => void {
    listeners.add(listen);
    return () => listeners.delete(listen);
  },
};
