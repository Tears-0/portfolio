import { addBeatFades, sceneTimeline } from '../beats';
import { HANDS_GONE, createPrologue3D } from '../prologue/prologue';
import type { SceneContext, SceneModule } from '../types';

/**
 * Act I · 2999 · The Stellar Frontier. It opens on the prologue (the time machine); scrolling
 * lets the star rise out of the palms (I-1) while the arms sink away. The night sky, the
 * greeting and the star map are grey boxes until R4.
 */
function actOne(): SceneModule {
  const prologue = createPrologue3D();

  return {
    mount() {},

    timeline(ctx: SceneContext) {
      const tl = sceneTimeline(ctx);
      addBeatFades(tl, ctx);
      // I-1: the arms sink away as the star rises out of the palms (prologue.css reads --sink).
      tl.fromTo(
        ctx.layer.querySelector('[data-time-machine]'),
        { '--sink': 0 },
        { '--sink': 1, duration: HANDS_GONE },
        0,
      );
      tl.eventCallback('onUpdate', () => prologue.at(tl.time()));
      return tl;
    },

    wake({ layer }: SceneContext) {
      prologue.wake(layer);
    },

    sleep({ layer }: SceneContext) {
      prologue.sleep(layer);
    },

    unmount() {
      prologue.unmount();
    },
  };
}

export default actOne();
