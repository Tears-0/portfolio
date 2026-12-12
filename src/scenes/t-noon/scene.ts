import { addBeatFades, sceneTimeline } from '../beats';
import { cosmosDriver } from '../cosmos/driver';
import { roomDriver } from '../room/driver';
import type { SceneContext, SceneModule } from '../types';

/**
 * Transition B · Noon (2099 → Now), drawn by the cosmos canvas (cosmos/views.ts holds every
 * timing, cosmos/noon.ts the painting): the push into the hologram over Kuala Lumpur, its lines
 * brightening to white (B-1); the white contracting into the noon sun, centred, where the travel
 * cuts in at 440 vh (B-2); the pull-back past the twin towers and the campus through a window
 * (B-3) into the room (B-4). The 3D room (scenes/room) takes over from the 2D over the sun, at
 * 446–454 vh, and makes the pull-back a real camera move; where 3D cannot run, the 2D stand-in
 * room plays it instead.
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
        const inside = local > 0 && local < length;
        cosmosDriver.report(ctx.scene.from + local, inside);
        roomDriver.report(ctx.scene.from + local, inside);
      });
      return tl;
    },
    wake() {
      cosmosDriver.wake('noon');
      roomDriver.wake('noon');
    },
    sleep() {
      cosmosDriver.sleep('noon');
      roomDriver.sleep('noon');
    },
    unmount() {},
  };
}

export default noon();
