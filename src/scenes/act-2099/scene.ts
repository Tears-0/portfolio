import { addBeatFades, sceneTimeline } from '../beats';
import { cosmosDriver } from '../cosmos/driver';
import type { SceneContext, SceneModule } from '../types';
import { mountAtlas } from './windows';

/**
 * Act II · 2099 · The Neon Atlas. The hologram Earth is drawn behind the layer by the cosmos
 * canvas it shares with Act I and the transitions either side (cosmos/views.ts holds every
 * timing, cosmos/globe.ts its turn): it arrives from Transition A's scan, spins inside the HUD
 * (II-1), turns Malaysia to face the windows, which unfold on leader lines as their anchors come
 * round (II-2, II-3), and levels on Kuala Lumpur as they fold for Transition B.
 */
function actTwo(): SceneModule {
  let unmountAtlas: (() => void) | undefined;
  return {
    mount({ layer }) {
      unmountAtlas = mountAtlas(layer);
    },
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
      cosmosDriver.wake('act-2099');
    },
    sleep() {
      cosmosDriver.sleep('act-2099');
    },
    unmount() {
      unmountAtlas?.();
    },
  };
}

export default actTwo();
