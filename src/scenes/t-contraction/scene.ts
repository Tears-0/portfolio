import { addBeatFades, sceneTimeline } from '../beats';
import { cosmosDriver } from '../cosmos/driver';
import type { SceneContext, SceneModule } from '../types';

/**
 * Transition A · Contraction (2999 → 2099), drawn by the cosmos canvas it shares with Act I
 * (cosmos/views.ts holds every timing): the map pulls out and its systems wink out from the rim
 * (A-1), Sol alone at the centre, where the travel cuts in at 190 vh (A-2), the dive past the
 * orbits to the third planet (A-3), and the scan that turns it into the hologram (A-4).
 */
function contraction(): SceneModule {
  return {
    mount() {},
    timeline(ctx: SceneContext) {
      const tl = sceneTimeline(ctx);
      const length = ctx.scene.to - ctx.scene.from;
      addBeatFades(tl, ctx);
      tl.eventCallback('onUpdate', () => {
        const local = tl.time();
        cosmosDriver.report(ctx.scene.from + local, local > 0 && local < length);
      });
      return tl;
    },
    wake() {
      cosmosDriver.wake('contraction');
    },
    sleep() {
      cosmosDriver.sleep('contraction');
    },
    unmount() {},
  };
}

export default contraction();
