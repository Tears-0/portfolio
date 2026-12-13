import { cosmosDriver } from '../cosmos/driver';
import { mapFrame } from '../cosmos/system';
import { mapPose, SPANS } from '../cosmos/views';
import { addBeatFades, sceneTimeline } from '../beats';
import { HANDS_GONE, createPrologue3D } from '../prologue/prologue';
import type { SceneContext, SceneModule } from '../types';
import { greetingOf } from './greeting';

/** vh into Act I at which the greeting starts resolving (its beat fades in from 28). */
const GREET_AT = 30;

/**
 * Act I · 2999 · The Stellar Frontier. The prologue's 3D arms sink away (I-1) while the cosmos
 * canvas behind the layer brings in the sky and Sol (cosmos/views.ts holds every timing); the
 * greeting resolves once (I-2); the DOM star map tilts flat with the canvas's map, and its
 * labels arrive last (I-3), then pull out with it (I-5).
 */
function actOne(): SceneModule {
  const prologue = createPrologue3D();
  let chart: HTMLElement | null = null;
  let last = { tilt: Number.NaN, pull: Number.NaN, labels: Number.NaN };

  /** The DOM map's CSS transform matches the canvas's projection (system.ts, tiltPoint). */
  function pose(vh: number) {
    if (!chart) return;
    const next = mapPose(vh);
    if (Math.abs(next.tilt - last.tilt) > 1e-4)
      chart.style.setProperty('--tilt', `${next.tilt}rad`);
    if (Math.abs(next.pull - last.pull) > 1e-4)
      chart.style.setProperty('--pull', next.pull.toFixed(4));
    if (Math.abs(next.labels - last.labels) > 1e-3) {
      // Over the canvas the map is only its labels, so the whole of it fades as one picture;
      // without the canvas its stars and routes are here too, and only the labels fade.
      if (cosmosDriver.running) chart.style.opacity = next.labels.toFixed(3);
      else chart.style.setProperty('--labels', next.labels.toFixed(3));
      chart.classList.toggle('is-flat', next.labels > 0.98);
    }
    last = next;
  }

  return {
    mount({ layer }) {
      chart = layer.querySelector<HTMLElement>('[data-chart]');
      // The DOM map takes the cosmos's size, so each button sits on its star.
      const size = () =>
        chart?.style.setProperty(
          '--map-r',
          String(mapFrame(layer.clientWidth, layer.clientHeight).radius),
        );
      size();
      window.addEventListener('resize', size);
    },
    timeline(ctx: SceneContext) {
      const tl = sceneTimeline(ctx);
      const length = ctx.scene.to - ctx.scene.from;
      addBeatFades(tl, ctx);
      // I-1: the arms sink away as the star rises out of the palms (prologue.css reads --sink).
      tl.fromTo(
        ctx.layer.querySelector('[data-time-machine]'),
        { '--sink': 0 },
        { '--sink': 1, duration: HANDS_GONE },
        0,
      );
      const greeting = ctx.layer.querySelector('[data-greeting]');
      tl.eventCallback('onUpdate', () => {
        const local = tl.time();
        prologue.at(local);
        cosmosDriver.report(ctx.scene.from + local, local > 0 && local < length);
        if (local >= SPANS.tilt[0] - 4) pose(ctx.scene.from + local);
        if (local >= GREET_AT && local < SPANS.home[1]) greetingOf(greeting)?.resolve();
      });
      return tl;
    },
    wake({ layer }) {
      prologue.wake(layer);
      cosmosDriver.wake('act-2999');
      pose(SPANS.tilt[0]);
    },
    sleep({ layer }) {
      prologue.sleep(layer);
      cosmosDriver.sleep('act-2999');
    },
    unmount() {
      prologue.unmount();
    },
  };
}

export default actOne();
