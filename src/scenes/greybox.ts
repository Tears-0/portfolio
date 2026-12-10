import { addBeatFades, sceneTimeline } from './beats';
import type { SceneContext, SceneModule } from './types';

/**
 * A grey-box scene (R3): its beats fade in and out at their vh ranges and nothing else moves.
 * The new acts and transitions start here and gain their art in R4–R6.
 */
export function greyBox(): SceneModule {
  return {
    mount() {},
    timeline(ctx: SceneContext) {
      const tl = sceneTimeline(ctx);
      addBeatFades(tl, ctx);
      return tl;
    },
    unmount() {},
  };
}
