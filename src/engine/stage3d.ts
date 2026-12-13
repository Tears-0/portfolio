import { frames } from './rehearse';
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
  /**
   * Readies a scene before it shows, so its first frame does not stall: compiles its shaders off
   * the main thread, then draws its objects once, one per idle moment, into a single pixel (the
   * driver only finishes a shader, and takes in the geometry, when something is drawn with it).
   * Whoever holds the canvas keeps their picture on it meanwhile.
   */
  warm(scene: Kit.Scene, camera: Kit.Camera): Promise<void>;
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

/** The next moment the page has nothing to do (or 300 ms from now, if it never rests). */
const idle = () =>
  new Promise<void>((done) => {
    if ('requestIdleCallback' in window) requestIdleCallback(() => done(), { timeout: 300 });
    else setTimeout(done, 50);
  });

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
  /** What the holder drew last, to put back after a rehearsal draws over it. */
  let shown: [Kit.Scene, Kit.Camera] | undefined;
  const listeners = new Set<() => void>();
  // Setting a canvas's size throws its buffers away, even when the size is the same.
  let sized = '';
  const resize = (width: number, height: number) => {
    if (!width || !height || sized === `${width}×${height}`) return;
    sized = `${width}×${height}`;
    renderer.setSize(width, height, false);
  };
  const fit = () => {
    if (holder) resize(holder.clientWidth, holder.clientHeight);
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
        shown = undefined;
        lost = onLost;
        slot.append(canvas);
      }
      fit();
    },
    release(slot) {
      if (holder !== slot) return;
      canvas.remove();
      holder = null;
      shown = undefined;
      lost?.();
      lost = undefined;
    },
    holds: (slot) => holder === slot,
    size: () => ({ width: holder?.clientWidth ?? 0, height: holder?.clientHeight ?? 0 }),
    render(scene, camera) {
      if (!holder) return;
      shown = [scene, camera];
      renderer.render(scene, camera);
    },
    async warm(scene, camera) {
      // Nobody is drawing: take the size the next scene will need now, not on its first frame.
      if (!holder) resize(document.documentElement.clientWidth, window.innerHeight);
      await renderer.compileAsync(scene, camera);
      const drawn: Kit.Object3D[] = [];
      scene.traverse((o) => {
        if ('isMesh' in o || 'isPoints' in o) drawn.push(o);
      });
      for (const object of drawn) {
        await idle();
        const before = drawn.map((o) => [o, o.visible, o.frustumCulled] as const);
        for (const o of drawn) o.visible = o === object;
        object.frustumCulled = false;
        renderer.setScissorTest(true);
        renderer.setScissor(0, 0, 1, 1);
        renderer.render(scene, camera);
        renderer.setScissorTest(false);
        if (shown) renderer.render(...shown);
        // Sent off at once, and a few frames left to finish in, so the stalls cannot add up.
        renderer.getContext().flush();
        for (const [o, visible, culled] of before) {
          o.visible = visible;
          o.frustumCulled = culled;
        }
        await frames(4);
      }
    },
    onResize(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
