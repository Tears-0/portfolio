import type * as Kit from './three-kit';

/**
 * The hi-fi art pass's 3D stage: one WebGL canvas and one renderer for the whole site (the
 * spec's rule: one shared context). A scene claims the canvas into its own slot while it is
 * near, draws its own models with it, and gives it back when it sleeps. three.js itself loads
 * only when the first scene asks, and never where 3D cannot or should not run: the lo-fi art
 * stays on screen in those cases.
 */
export interface Stage3D {
  kit: typeof Kit;
  /**
   * Moves the shared canvas into `slot` (taking it from whoever had it) and sizes it.
   * `onLost` is called when another scene takes the canvas, or this one releases it.
   */
  claim(slot: HTMLElement, onLost?: () => void): void;
  /** Gives the canvas up, if `slot` holds it. */
  release(slot: HTMLElement): void;
  holds(slot: HTMLElement): boolean;
  /** The slot's size in CSS px: one world unit is one px for a pixelCamera. */
  size(): { width: number; height: number };
  render(scene: Kit.Scene, camera: Kit.Camera): void;
  /** A neutral studio for metal and glass to reflect, built once and shared. */
  environment(): Kit.Texture;
  /** Calls `fn` after the window (and so the canvas) changes size; returns the undo. */
  onResize(fn: () => void): () => void;
}

/** Cap on device pixels per CSS px: sharp enough, and keeps the fill rate in budget. */
export const MAX_DPR = 1.5;

/**
 * How far back a perspective camera must sit so that, at z = 0, one world unit is exactly
 * one CSS px (for a view `height` px tall and a vertical field of view of `fov` degrees).
 */
export const cameraDistance = (height: number, fov: number): number =>
  height / 2 / Math.tan((fov * Math.PI) / 360);

/** 3D runs only in the descent, with motion allowed. (WebGL itself is tested on first use.) */
export const wants3D = (): boolean =>
  document.documentElement.dataset.mode === 'descent' &&
  !matchMedia('(prefers-reduced-motion: reduce)').matches &&
  // The dev server's ?no3d plays the descent's lo-fi path (no WebGL), for checking it.
  !(import.meta.env.DEV && new URLSearchParams(location.search).has('no3d'));

let pending: Promise<Stage3D | null> | undefined;

/** The shared stage, or null where 3D cannot run. Loads three.js on first call. */
export function loadStage3D(): Promise<Stage3D | null> {
  pending ??= wants3D() ? create().catch(() => null) : Promise.resolve(null);
  return pending;
}

async function create(): Promise<Stage3D | null> {
  const kit = await import('./three-kit');
  const canvas = document.createElement('canvas');
  canvas.className = 'stage3d';
  canvas.setAttribute('aria-hidden', 'true');
  let renderer: InstanceType<typeof kit.WebGLRenderer>;
  try {
    renderer = new kit.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    return null; // no WebGL here: the lo-fi art stays
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR));
  renderer.outputColorSpace = kit.SRGBColorSpace;
  renderer.toneMapping = kit.ACESFilmicToneMapping;

  let holder: HTMLElement | null = null;
  let lost: (() => void) | undefined;
  let env: Kit.Texture | undefined;
  const listeners = new Set<() => void>();
  const fit = () => {
    if (holder) renderer.setSize(holder.clientWidth, holder.clientHeight, false);
  };
  window.addEventListener(
    'resize',
    () => {
      fit();
      for (const fn of listeners) fn();
    },
    { passive: true },
  );

  return {
    kit,
    claim(slot, onLost) {
      if (holder !== slot) {
        lost?.();
        holder = slot;
        lost = onLost;
        slot.append(canvas);
      }
      fit();
    },
    release(slot) {
      if (holder !== slot) return;
      canvas.remove();
      holder = null;
      lost?.();
      lost = undefined;
    },
    holds: (slot) => holder === slot,
    size: () => ({ width: holder?.clientWidth ?? 0, height: holder?.clientHeight ?? 0 }),
    render(scene, camera) {
      if (holder) renderer.render(scene, camera);
    },
    environment() {
      if (!env) {
        const pmrem = new kit.PMREMGenerator(renderer);
        env = pmrem.fromScene(new kit.RoomEnvironment(), 0.04).texture;
        pmrem.dispose();
      }
      return env;
    },
    onResize(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
