import type { EraId } from '../scenes/registry';
import { isTyping } from './keys';
import type { Particles } from './particles';

export interface EraData {
  id: EraId;
  year: number;
  title: string;
  anchor: string;
  charge: string;
  quote?: { text: string; by: string; source: string };
}

export interface TimeMachineOptions {
  /** True while the prologue is on screen; the digit keys only pick eras then. */
  isActive(): boolean;
  /** Loads what the destination needs. */
  preload(era: EraData): Promise<void>;
  /** The match cut: puts the page, at once and out of sight, on the destination's light. */
  cut(era: EraData): Promise<void>;
  /**
   * After the quote, takes the page the rest of the way to the era's first rest point. Resolves
   * with what to focus there, or null when the visitor took over on the way.
   */
  arrive(era: EraData): Promise<HTMLElement | null>;
  /** The particle surge while charging; left out with reduced motion. */
  particles?: Particles;
}

/** Holding the light skips one era every 1.5 s. */
export const STEP_MS = 1500;
/** On release the arms and the particles fade and the star is left alone (P3). */
export const FADE_MS = 400;
/** The black comes up over the page (prologue.css) before the cut, so the jump is not seen. */
export const DARK_MS = 300;
/** The quote shows for at least this long, longer while the destination is still loading. */
export const QUOTE_MS = 1500;
/** The overlay's fade as the page starts to scroll itself (prologue.css). */
export const LEAVE_MS = 300;
/** How long the self-scroll from the cut to the era's first rest point takes. */
export const SELF_SCROLL_S = 3;

/**
 * How many eras back a hold of `elapsed` ms reaches, up to `jumps`. The machine only travels
 * back in time: 2999 is where the visitor already is, so 0 means "not far enough" and the
 * release cancels.
 */
export function erasBack(elapsed: number, jumps: number): number {
  return Math.min(jumps, Math.max(0, Math.floor(elapsed / STEP_MS)));
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Input that hands the page back to the visitor during the quote. */
const TAKEOVER = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/**
 * The prologue's time machine: press and hold the light to charge, release to travel. There is
 * no loading screen: the arms fade and the star is left alone (P3); the page cuts behind black
 * to the destination transition's own light, in the middle of the screen, while the era's
 * quote shows (P4); then the overlay fades and the page scrolls itself to the era's first rest
 * point. Escape before the cut comes back to the prologue; any input after it hands the page
 * back to the visitor.
 */
export function initTimeMachine(
  root: HTMLElement,
  overlay: HTMLElement,
  eras: readonly EraData[],
  opts: TimeMachineOptions,
): void {
  const light = root.querySelector<HTMLButtonElement>('[data-tm-light]')!;
  const segments = [...root.querySelectorAll<SVGElement>('[data-tm-segment]')];
  const yearEl = root.querySelector<HTMLElement>('[data-tm-year]')!;
  const titleEl = root.querySelector<HTMLElement>('[data-tm-title]')!;
  const travelTitle = overlay.querySelector<HTMLElement>('[data-tm-travel-title]')!;
  const quoteText = overlay.querySelector<HTMLElement>('[data-tm-quote]')!;
  const quoteBy = overlay.querySelector<HTMLElement>('[data-tm-by]')!;
  const { particles } = opts;
  const inertWhileTravelling = [
    ...document.querySelectorAll<HTMLElement>('[data-inert-while-travelling]'),
  ];

  const now = eras[0]!; // 2999: its colour while charging, never a destination
  const destinations = eras.slice(1);

  let charging = false;
  let pressedAt = 0;
  let frame = 0;
  /** The trip under way: before the cut it can be cancelled; after it, handed back. */
  let trip: { cut: boolean; stop(): void } | null = null;

  function render(elapsed: number) {
    // From the clock, not from the last frame drawn: frames stall in background tabs.
    const back = erasBack(elapsed, destinations.length);
    segments.forEach((seg, i) =>
      seg.style.setProperty('--fill', String(clamp01(elapsed / STEP_MS - i))),
    );
    const target = back === 0 ? undefined : destinations[back - 1];
    root.style.setProperty('--charge', (target ?? now).charge);
    root.dataset.level = String(back);
    particles?.setColor((target ?? now).charge);
    particles?.setLevel(back);
    yearEl.textContent = charging && target ? String(target.year) : '';
    titleEl.textContent = !charging
      ? ''
      : target
        ? `${target.title} · release to travel · Esc cancels`
        : 'Keep holding: 1.5 s per era';
  }

  function tick() {
    render(performance.now() - pressedAt);
    frame = requestAnimationFrame(tick);
  }

  function press() {
    if (charging || trip) return;
    charging = true;
    pressedAt = performance.now();
    root.dataset.state = 'charging';
    particles?.start();
    tick();
  }

  /** Stops charging and returns how many eras back the hold reached. */
  function stop(): number {
    const back = erasBack(performance.now() - pressedAt, destinations.length);
    charging = false;
    cancelAnimationFrame(frame);
    particles?.release();
    root.dataset.state = 'idle';
    render(0);
    return back;
  }

  function release() {
    if (!charging) return;
    const back = stop();
    if (back > 0) void travel(destinations[back - 1]!);
  }

  const cancel = () => {
    if (charging) stop();
  };

  /** Before the cut the page holds still: no scrolling, and no other key acts. */
  const holdStill = (e: Event) => {
    if (!trip || trip.cut) return;
    if (e instanceof KeyboardEvent && e.key === 'Escape') return;
    e.preventDefault();
  };

  async function travel(era: EraData) {
    if (trip) return;
    // P3: the star is left alone where it was held.
    const box = light.getBoundingClientRect();
    overlay.style.setProperty('--x', `${box.left + box.width / 2}px`);
    overlay.style.setProperty('--y', `${box.top + box.height / 2}px`);
    overlay.style.setProperty('--charge', era.charge);
    travelTitle.textContent = `${era.year} · ${era.title}`;
    quoteText.textContent = era.quote ? `“${era.quote.text}”` : '';
    quoteBy.textContent = era.quote ? `${era.quote.by}, ${era.quote.source}` : '';
    overlay.dataset.phase = 'alone';
    overlay.hidden = false;
    root.dataset.state = 'travelling';
    for (const el of inertWhileTravelling) el.inert = true;
    travelTitle.focus({ preventScroll: true });

    let cancelled = false;
    let handBack = () => {};
    const handedBack = new Promise<'handed back'>((resolve) => {
      handBack = () => resolve('handed back');
    });
    const close = () => {
      for (const type of TAKEOVER) window.removeEventListener(type, handBack, true);
      for (const el of inertWhileTravelling) el.inert = false;
      root.dataset.state = 'idle';
      trip = null;
    };
    trip = {
      cut: false,
      stop() {
        if (this.cut) return handBack();
        // Escape before the cut: back to the prologue, as if nothing happened.
        cancelled = true;
        close();
        overlay.hidden = true;
        overlay.dataset.phase = '';
        light.focus({ preventScroll: true });
      },
    };
    const current = trip;
    const ready = opts.preload(era).catch(() => {});

    await delay(FADE_MS);
    if (cancelled) return;
    overlay.dataset.phase = 'quote'; // the black comes up and the light moves to the middle
    await delay(DARK_MS);
    if (cancelled) return;
    await opts.cut(era);
    if (cancelled) return;
    current.cut = true;
    // P4: the quote shows over the cut; any input from here hands the page back.
    for (const type of TAKEOVER) window.addEventListener(type, handBack, true);
    const how = await Promise.race([Promise.all([ready, delay(QUOTE_MS)]), handedBack]);

    overlay.dataset.phase = 'leaving';
    close();
    setTimeout(() => {
      if (overlay.dataset.phase !== 'leaving') return;
      overlay.hidden = true;
      overlay.dataset.phase = '';
    }, LEAVE_MS);
    if (how === 'handed back') {
      travelTitle.blur();
      return;
    }
    const heading = await opts.arrive(era);
    heading?.focus({ preventScroll: true });
  }

  light.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    light.setPointerCapture(e.pointerId);
    light.focus({ preventScroll: true });
    press();
  });
  light.addEventListener('pointerup', release);
  light.addEventListener('pointercancel', cancel);
  light.addEventListener('contextmenu', (e) => e.preventDefault());
  light.addEventListener('keydown', (e) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) press();
  });
  light.addEventListener('keyup', (e) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    release();
  });
  light.addEventListener('blur', cancel);
  // Scrolling during a hold cancels it; the scroll itself starts the descent.
  window.addEventListener('wheel', cancel, { passive: true });
  window.addEventListener('wheel', holdStill, { passive: false });
  window.addEventListener('touchmove', holdStill, { passive: false });
  window.addEventListener('keydown', holdStill, true);

  // Keys 2–4 travel straight to 2099, Now and 1999: their places on the timeline.
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (trip) trip.stop();
      else cancel();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target) || trip || charging) return;
    if (!/^[2-4]$/.test(e.key) || !opts.isActive()) return;
    e.preventDefault();
    void travel(destinations[Number(e.key) - 2]!);
  });
}
