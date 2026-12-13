import { REST_POINTS, SCENES, TOTAL_VH, formatYear, sceneAt, type EraId } from '../scenes/registry';

/**
 * The timeline gauge: one <nav> with four skins (spec v3, "The timeline gauge"), each morphing
 * into the next as part of the transition between their eras:
 *
 * - 2999, a star chart's hairline with fine ticks and a small star. Its ticks go out from the
 *   bottom up, with the map's systems (A-1); the line and the star are left alone, as Sol is.
 * - 2099, a segmented neon bar filling with magenta. The hologram's scan raises it, from the
 *   bottom up (A-4); it whitens with the hologram and goes with the white (B-1, B-2).
 * - Now, a plain hairline and a dot on a white card, reading today's date. It comes out of the
 *   white; its card goes as the monitor fills the screen, and the line bulges with the CRT (C-2).
 * - 1999, the pixel scrollbar the bulged line becomes.
 *
 * The skins are painted once and then only moved or faded (gauge.css): the gauge is on screen in
 * every frame of the descent, so anything it repaints is paid for in all of them.
 */

export type Skin = EraId;

/** Segments of the neon bar, and groups of ticks on the star chart's line. */
export const SEGMENTS = 28;

/** Where each part of each morph runs, in absolute vh. */
export const MORPHS = {
  ticksOut: [150, 180],
  chartOut: [238, 248],
  barIn: [240, 250],
  barWhite: [404, 428],
  barOut: [430, 440],
  cardIn: [424, 434],
  lineIn: [432, 442],
  cardOut: [682, 692],
  bulge: [688, 700],
  lineOut: [698, 706],
  pixelIn: [698, 706],
} as const;

/**
 * Where type, colours and controls change over: the scan, the white, and halfway through the
 * white card's fade (dark type on the dead monitor's black could not be read).
 */
export const TURNS: Readonly<Partial<Record<string, number>>> = {
  contraction: 245,
  noon: 430,
  boot: 687,
};

const along = (vh: number, [a, b]: readonly [number, number]) =>
  Math.min(1, Math.max(0, (vh - a) / (b - a)));

/** The skin whose type, colours and controls show at `vh`. */
export function skinAt(vh: number): Skin {
  const scene = sceneAt(vh);
  if (scene.kind !== 'transition' || vh < (TURNS[scene.id] ?? scene.to)) return scene.era;
  return SCENES[SCENES.indexOf(scene) + 1]?.era ?? scene.era;
}

export interface GaugeParts {
  /** The star chart: its line's and star's opacity, and how many tick groups are still lit. */
  chart: number;
  ticks: number;
  /** The neon bar: opacity, segments raised (from the bottom), filled (from the top), whitened. */
  bar: number;
  raised: number;
  filled: number;
  white: number;
  /** The plain line's opacity, how far it has bulged, and the white card behind it. */
  line: number;
  bulge: number;
  card: number;
  /** The pixel scrollbar's opacity. */
  pixel: number;
}

/** What the gauge shows at `vh`: every part of every skin, 0–1 (or a count of segments). */
export function gaugeParts(vh: number): GaugeParts {
  const m = MORPHS;
  return {
    chart: 1 - along(vh, m.chartOut),
    ticks: Math.round(SEGMENTS * (1 - along(vh, m.ticksOut))),
    bar: vh < m.barIn[0] ? 0 : 1 - along(vh, m.barOut),
    raised: Math.round(SEGMENTS * along(vh, m.barIn)),
    filled: Math.round(SEGMENTS * Math.min(1, Math.max(0, vh / TOTAL_VH))),
    white: along(vh, m.barWhite),
    line: along(vh, m.lineIn) * (1 - along(vh, m.lineOut)),
    bulge: along(vh, m.bulge),
    card: along(vh, m.cardIn) * (1 - along(vh, m.cardOut)),
    pixel: along(vh, m.pixelIn),
  };
}

const TODAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * The readout: the year, with hundredths while the stars move (formatYear), sweeping through the
 * transitions; in Now, today's date.
 */
export const readout = (vh: number, today: Date = new Date()): string =>
  sceneAt(vh).id === 'act-now' ? TODAY.format(today) : formatYear(vh);

/** How a readout is set: "2998.97" and "2099" on the reels, a date as text. */
export const formOf = (label: string): 'hundredths' | 'year' | 'date' =>
  /^\d{4}\.\d\d$/.test(label) ? 'hundredths' : /^\d{4}$/.test(label) ? 'year' : 'date';

/** The rest point `vh` is on, if it is on one. */
export const restingAt = (vh: number): number | undefined =>
  REST_POINTS.find((r) => Math.abs(r.vh - vh) < 0.75)?.vh;

export interface Gauge {
  update(vh: number): void;
}

export function createGauge(nav: HTMLElement): Gauge {
  const q = (name: string) => nav.querySelector<HTMLElement>(`[data-gauge-${name}]`);
  const all = (name: string) => [...nav.querySelectorAll<HTMLElement>(`[data-gauge-${name}]`)];
  const year = q('year');
  const date = q('date');
  const reels = [...nav.querySelectorAll<HTMLElement>('[data-reel]')];
  const links = [...nav.querySelectorAll<HTMLAnchorElement>('[data-era-link]')];
  const ticks = all('tick');
  const segments = all('seg');
  const markers = all('marker');
  const thumb = q('thumb');
  const ping = q('ping');
  const bulge = q('bulge');
  const fades = {
    chart: q('chart'),
    bar: q('bar'),
    white: q('white'),
    line: q('line'),
    card: q('card'),
    shade: q('shade'),
    pixel: q('pixel'),
  };
  const shown = new Map<HTMLElement, number>();
  const visited = new Set<number>();
  let lastVh = Number.NaN;
  let lastEra: EraId | undefined;
  let lastLabel = '';

  // Positions arrive as data: the Content-Security-Policy blocks style="…" in the markup.
  for (const stop of nav.querySelectorAll<HTMLElement>('[data-at]')) {
    stop.style.setProperty('--at', stop.dataset.at ?? '0');
  }

  /** Fades an element, and takes it out of the picture altogether at 0. */
  const fade = (el: HTMLElement | null, to: number) => {
    if (!el || shown.get(el) === to) return;
    shown.set(el, to);
    el.style.opacity = to.toFixed(3);
    el.style.visibility = to > 0 ? 'visible' : 'hidden';
  };
  const mark = (list: HTMLElement[], name: string, on: (i: number) => boolean) =>
    list.forEach((el, i) => {
      if (el.classList.contains(name) !== on(i)) el.classList.toggle(name, on(i));
    });

  return {
    update(vh) {
      if (vh === lastVh) return;
      lastVh = vh;
      const progress = Math.min(1, Math.max(0, vh / TOTAL_VH)).toFixed(4);
      for (const marker of markers)
        marker.style.transform = `translateY(calc(${progress} * 100cqh))`;
      if (thumb) thumb.style.transform = `translateY(calc(${progress} * (100cqh - 3.6rem)))`;

      const parts = gaugeParts(vh);
      fade(fades.chart, parts.chart);
      fade(fades.bar, parts.bar);
      fade(fades.white, parts.white);
      fade(fades.line, parts.line);
      fade(fades.card, parts.card);
      fade(fades.shade, 1 - parts.card);
      fade(fades.pixel, parts.pixel);
      mark(ticks, 'is-out', (i) => i >= parts.ticks);
      mark(segments, 'is-up', (i) => i >= SEGMENTS - parts.raised);
      mark(segments, 'is-on', (i) => i < parts.filled);
      mark(segments, 'is-head', (i) => i === parts.filled - 1);
      if (bulge) {
        fade(bulge, Math.min(1, parts.bulge * 3));
        bulge.style.transform = `scaleX(${(0.12 + 0.88 * parts.bulge).toFixed(3)})`;
      }

      const skin = skinAt(vh);
      if (nav.dataset.skin !== skin) nav.dataset.skin = skin;
      if (year) {
        // The year turns on reels of digits already painted: as text it repainted every frame of
        // the sweeps between the eras.
        const label = readout(vh);
        if (label !== lastLabel) {
          lastLabel = label;
          const form = formOf(label);
          if (year.dataset.form !== form) year.dataset.form = form;
          if (form === 'date') {
            if (date && date.textContent !== label) date.textContent = label;
          } else {
            [...label.replace('.', '')].forEach((digit, i) => {
              const reel = reels[i];
              if (reel && reel.dataset.reel !== digit) reel.dataset.reel = digit;
            });
          }
        }
      }

      // The settle: one soft ring round the marker, the first time each rest point is reached.
      const rest = restingAt(vh);
      if (rest !== undefined && !visited.has(rest)) {
        visited.add(rest);
        ping?.classList.remove('is-settling');
        if (ping) requestAnimationFrame(() => ping.classList.add('is-settling'));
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
