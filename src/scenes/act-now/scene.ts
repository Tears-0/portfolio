import { addBeatFades, sceneTimeline } from '../beats';
import { roomDriver } from '../room/driver';
import type { SceneContext, SceneModule } from '../types';
import { mountObjects, type Objects } from './objects';

/**
 * Act III · Now · The Spatial Continuum: the toon room in Kuala Lumpur (scenes/room), drawn behind
 * the layer by the room driver, which this reports to; the camera rests on the room (520 vh), the
 * desk (560) and the wall (600), then turns to the PC. Its objects' rings and cards live here
 * (objects.ts).
 */
function actNow(): SceneModule {
  let objects: Objects | null = null;
  return {
    mount({ layer }: SceneContext) {
      objects = mountObjects(layer);
    },
    timeline(ctx: SceneContext) {
      const tl = sceneTimeline(ctx);
      const length = ctx.scene.to - ctx.scene.from;
      addBeatFades(tl, ctx);
      tl.eventCallback('onUpdate', () => {
        const local = tl.time();
        const vh = ctx.scene.from + local;
        roomDriver.report(vh, local > 0 && local < length);
        objects?.at(vh);
      });
      return tl;
    },
    wake() {
      roomDriver.wake('act-now');
    },
    sleep() {
      roomDriver.sleep('act-now');
    },
    unmount() {
      objects?.destroy();
      objects = null;
    },
  };
}

export default actNow();
