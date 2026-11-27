import type { SceneDef } from './registry';

export interface SceneContext {
  /** The scene's layer inside the pinned stage. */
  layer: HTMLElement;
  scene: SceneDef;
}

/**
 * Every act and transition is a module with this shape. The engine mounts it when it
 * loads, adds its timeline to the master timeline at the scene's vh range (positions are
 * in vh, relative to the scene's start), and unmounts it when it is no longer needed.
 *
 * The engine also marks the scene's layer `is-live` once the visitor is one scene away (its
 * fonts load then) and `is-dormant` while they are two or more scenes away (not rendered at
 * all). `wake` runs each time the scene comes within one scene of the visitor: the moment to
 * load heavy parts (3D models, the shared WebGL canvas). `sleep` runs when it falls two or
 * more scenes away: the moment to give them back.
 */
export interface SceneModule {
  mount(ctx: SceneContext): void;
  timeline(ctx: SceneContext): gsap.core.Timeline;
  wake?(ctx: SceneContext): void;
  sleep?(ctx: SceneContext): void;
  unmount(ctx: SceneContext): void;
}
