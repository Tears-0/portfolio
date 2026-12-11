import { addBeatFades, sceneTimeline } from '../beats';
import { cosmosDriver } from '../cosmos/driver';
import type { SceneContext, SceneModule } from '../types';

/**
 * Transition B · Noon (2099 → Now), drawn by the cosmos canvas (cosmos/views.ts holds every
 * timing, cosmos/noon.ts the painting): the push into the hologram over Kuala Lumpur, its lines
 * brightening to white (B-1); the white contracting into the noon sun, centred, where the travel
 * cuts in at 440 vh (B-2); the pull-back past the twin towers and the campus through a window
 * (B-3) into the room (B-4), a stand-in until R6's toon room.
 */
function noon(): SceneModule {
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
      cosmosDriver.wake('noon');
    },
    sleep() {
      cosmosDriver.sleep('noon');
    },
    unmount() {},
  };
}

export default noon();
