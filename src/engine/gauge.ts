import { SCENES, TOTAL_VH, formatYear, sceneAt, yearAt, type EraId } from '../scenes/registry';

/**
 * The timeline gauge: one <nav> with four skins (spec, "The timeline gauge"). Inside an act it
 * wears that era's skin; during a transition it morphs from the old skin into the next one,
 * as far as the transition has gone. The skins themselves are CSS (global.css); this sets the
 * state they read: data-skin, data-next, --morph, --progress and the year readout.
 */

export interface GaugeState {
  skin: EraId;
  /** The skin being morphed into, during a transition. */
  next?: EraId;
  /** 0–1 through the morph (0 outside transitions). */
  morph: number;
}

export function gaugeState(vh: number): GaugeState {
  const scene = sceneAt(vh);
  if (scene.kind !== 'transition') return { skin: scene.era, morph: 0 };
  const next = SCENES[SCENES.indexOf(scene) + 1];
  const morph = Math.min(1, Math.max(0, (vh - scene.from) / (scene.to - scene.from)));
  return { skin: scene.era, next: next?.era, morph };
}

const NUMERALS: readonly (readonly [number, string])[] = [
  [1000, 'M'],
  [900, 'CM'],
  [500, 'D'],
  [400, 'CD'],
  [100, 'C'],
  [90, 'XC'],
  [50, 'L'],
  [40, 'XL'],
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

/** 1350 → "MCCCL": the astrolabe skin's illuminated numerals. */
export function roman(n: number): string {
  let rest = Math.max(0, Math.round(n));
  let out = '';
  for (const [value, symbol] of NUMERALS) {
    while (rest >= value) {
      out += symbol;
      rest -= value;
    }
  }
  return out;
}

/** The readout: each skin's own way of writing the year (Roman numerals in 1350). */
export function yearLabel(vh: number, state = gaugeState(vh)): string {
  const toRoman = state.skin === '1350' || (state.next === '1350' && state.morph >= 0.5);
  return toRoman ? roman(yearAt(vh)) : formatYear(vh);
}

/** How far (degrees) the 1888 pinion has turned rolling `distance` px down its rack. */
export const pinionTurn = (distance: number, pitchRadius: number): number =>
  (distance / pitchRadius) * (180 / Math.PI);

/** The pinion's pitch radius in the gauge, in px (TimelineGauge.astro draws it). */
export const PINION_RADIUS = 9;

export interface Gauge {
  update(vh: number): void;
}

export function createGauge(nav: HTMLElement): Gauge {
  const year = nav.querySelector<HTMLElement>('[data-gauge-year]');
  const track = nav.querySelector<HTMLElement>('[data-gauge-track]');
  const links = [...nav.querySelectorAll<HTMLAnchorElement>('[data-era-link]')];
  let lastEra: EraId | undefined;
  let trackHeight = track?.clientHeight ?? 0;
  if (track) new ResizeObserver(() => (trackHeight = track.clientHeight)).observe(track);

  // Positions arrive as data: the Content-Security-Policy blocks style="…" in the markup.
  for (const stop of nav.querySelectorAll<HTMLElement>('[data-at]')) {
    stop.style.setProperty('--at', stop.dataset.at ?? '0');
  }
  // The 2099 hairline's segments each scatter their own way when it fractures into pixels.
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
      nav.style.setProperty(
        '--roll',
        `${pinionTurn(progress * trackHeight, PINION_RADIUS).toFixed(1)}deg`,
      );
      if (nav.dataset.skin !== state.skin) nav.dataset.skin = state.skin;
      // Type and colours change halfway through a morph; the drawn skins blend all the way.
      const look = state.next && state.morph >= 0.5 ? state.next : state.skin;
      if (nav.dataset.look !== look) nav.dataset.look = look;
      if (state.next) nav.dataset.next = state.next;
      else delete nav.dataset.next;
      if (year) {
        const label = yearLabel(vh, state);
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
