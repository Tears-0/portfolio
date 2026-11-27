import { loadStage3D, type Stage3D } from '../../engine/stage3d';
import type { Gears3D } from './gears3d';
import { FLYWHEEL_TRAIN, trainRotations } from './train';

/**
 * The hi-fi flywheel as a scene uses it. Act III and Transition C both show the same wheels,
 * so each makes one of these; whichever scene is on screen takes the shared 3D canvas into its
 * own slot and draws. When 3D cannot run, or has not loaded yet, `draw` says so and the scene
 * turns its flat SVG wheels instead.
 */
export interface Flywheel3D {
  /** One scene away: load three.js and the wheels (once). */
  wake(): void;
  /** Two scenes away: give the canvas back. */
  sleep(): void;
  /** Draws the wheels in 3D. False when the flat wheels must be drawn instead. */
  draw(view: { degrees: number; rust?: number; fade?: number }): boolean;
  /** Moves the gaslight to the cursor. */
  light(x: number, y: number): void;
  dispose(): void;
}

/**
 * `flatWheels` selects the scene's SVG flywheel (the 3D wheels are placed over it); `onReady`
 * is called once the 3D wheels can draw, so the scene can render straight away.
 */
export function createFlywheel3D(
  layer: HTMLElement,
  flatWheels: string,
  onReady: () => void,
): Flywheel3D {
  const slot = layer.querySelector<HTMLElement>('[data-3d-slot]');
  const svg = layer.querySelector<SVGSVGElement>(flatWheels);
  let stage: Stage3D | null = null;
  let wheels: Gears3D | null = null;
  let near = false;
  let undoResize: (() => void) | undefined;

  async function load() {
    if (!slot || !svg) return;
    stage ??= await loadStage3D();
    if (!stage || !near) return; // no 3D here, or the visitor has already moved on
    if (!wheels) {
      const { createGears3D } = await import('./gears3d');
      wheels = createGears3D(stage, slot, svg, FLYWHEEL_TRAIN, 9);
      undoResize = stage.onResize(() => {
        if (stage?.holds(slot)) wheels?.layout();
      });
    }
    onReady();
  }

  return {
    wake() {
      near = true;
      void load();
    },
    sleep() {
      near = false;
      if (slot) stage?.release(slot);
    },
    draw({ degrees, rust = 0, fade = 1 }) {
      if (!stage || !wheels || !slot || !near) return false;
      if (!stage.holds(slot)) {
        // Take the canvas; when another scene takes it back, the flat wheels show again.
        stage.claim(slot, () => layer.classList.remove('has-3d'));
        wheels.layout();
        layer.classList.add('has-3d');
      }
      wheels.turn(trainRotations(FLYWHEEL_TRAIN, degrees));
      wheels.rust(rust);
      wheels.fade(fade);
      wheels.render();
      return true;
    },
    light(x, y) {
      wheels?.light(x, y);
    },
    dispose() {
      undoResize?.();
      if (slot) stage?.release(slot);
    },
  };
}
