import { SCENES, TOTAL_VH, formatYear, sceneAt, type EraId } from '../scenes/registry';

/**
 * The timeline gauge: one <nav> with two skins (spec v3, "The timeline gauge"): the laser
 * reticle for 2999, 2099 and Now, tinted with each era's accent, and the pixel scrollbar for
 * 1999. During the boot it morphs from one into the other, as far as the transition has gone.
 * The skins themselves are CSS (gauge.css); this sets the state they read: data-skin,
 * data-next, data-look, data-era, --morph, --progress and the year readout.
 */

export type Skin = '2099' | '1999';

/** The skin each era wears: the futuristic eras and Now share the reticle. */
export const skinOf = (era: EraId): Skin => (era === '1999' ? '1999' : '2099');

export interface GaugeState {
  skin: Skin;
  /** The skin being morphed into, during a transition that changes skin. */
  next?: Skin;
  /** 0–1 through the morph (0 outside a skin-changing transition). */
  morph: number;
}

export function gaugeState(vh: number): GaugeState {
  const scene = sceneAt(vh);
  const skin = skinOf(scene.era);
  if (scene.kind !== 'transition') return { skin, morph: 0 };
  const following = SCENES[SCENES.indexOf(scene) + 1];
  const next = following && skinOf(following.era);
  if (!next || next === skin) return { skin, morph: 0 };
  const morph = Math.min(1, Math.max(0, (vh - scene.from) / (scene.to - scene.from)));
  return { skin, next, morph };
}

/** The readout: the year, with hundredths while the stars move (formatYear). */
export const yearLabel = (vh: number): string => formatYear(vh);

export interface Gauge {
  update(vh: number): void;
}

export function createGauge(nav: HTMLElement): Gauge {
  const year = nav.querySelector<HTMLElement>('[data-gauge-year]');
  const links = [...nav.querySelectorAll<HTMLAnchorElement>('[data-era-link]')];
  let lastEra: EraId | undefined;

  // Positions arrive as data: the Content-Security-Policy blocks style="…" in the markup.
  for (const stop of nav.querySelectorAll<HTMLElement>('[data-at]')) {
    stop.style.setProperty('--at', stop.dataset.at ?? '0');
  }
  // The reticle's segments each scatter their own way when it fractures into pixels.
  nav.querySelectorAll<HTMLElement>('[data-gauge-seg]').forEach((seg, i) => {
    const r = Math.sin(i * 12.9898) * 43758.5453;
    const f = r - Math.floor(r);
    seg.style.setProperty('--fx', `${((f - 0.5) * 22).toFixed(1)}px`);
    seg.style.setProperty('--fy', `${(Math.cos(i * 4.1) * 0.5 * 10).toFixed(1)}px`);
  });

  return {
    update(vh) {
      const progress = Math.min(1, Math.max(0, vh / TOTAL_VH));
      const state = gaugeState(vh);
      nav.style.setProperty('--progress', progress.toFixed(4));
      nav.style.setProperty('--morph', state.morph.toFixed(3));
      if (nav.dataset.skin !== state.skin) nav.dataset.skin = state.skin;
      // Type and colours change halfway through a morph; the drawn skins blend all the way.
      const look = state.next && state.morph >= 0.5 ? state.next : state.skin;
      if (nav.dataset.look !== look) nav.dataset.look = look;
      if (state.next) nav.dataset.next = state.next;
      else delete nav.dataset.next;
      if (year) {
        const label = yearLabel(vh);
        if (year.textContent !== label) year.textContent = label;
      }
      const era = sceneAt(vh).era;
      if (era === lastEra) return;
      lastEra = era;
      nav.dataset.era = era;
      for (const link of links) {
        if (link.dataset.eraLink === era) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
    },
  };
}
