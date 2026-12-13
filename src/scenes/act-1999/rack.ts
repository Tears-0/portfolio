import type { Beat } from '../registry';

/**
 * The cartridge rack's motion: each cartridge comes out of its bay, down to the deck and into its
 * slot as its window opens, and goes back as the window closes. The cartridge, the bay and the
 * deck are pictures framed the same size (scripts/models/cartridges.py), so every distance here
 * is in frames, which a transform's percentages are, and nothing on the page is measured.
 * Only transforms and the lamp's opacity change: each cartridge already lies over the ones below
 * it (act-1999.css), since restacking or repainting one in mid-move costs slow frames.
 */
export const BAYS = 6;
/** The space between the last bay and the deck, in frames (act-1999.css has it too). */
export const DECK_GAP = 0.4;

/** The models' measurements, in their own units. */
const FRAME = 3.7;
const CART_MIDDLE = 1.17;
const DECK_MIDDLE = -0.92;
const SUNK = 0.42 * Math.cos((12 * Math.PI) / 180); // how far the shell goes into the slot
const CLEAR = 0.3; // frames above that, where its contacts are out of the slot

/** How far down cartridge `n` goes to sit in the deck, and to hang just over it, in percent. */
export function drop(n: number): { seated: number; over: number } {
  const seated = BAYS + 1 - n + DECK_GAP - (CART_MIDDLE - SUNK - DECK_MIDDLE) / FRAME;
  return { seated: seated * 100, over: (seated - CLEAR) * 100 };
}

/** When each step starts and ends, in vh from the cartridge's rest point. */
export const STEPS = {
  out: [-20, -18],
  down: [-18, -14],
  insert: [-14, -12], // and its window opens
  eject: [14.5, 16], // as its window closes
  up: [16, 20],
  home: [20, 21],
} as const;

const FORWARD = 1.06; // it comes toward us as it leaves the bay

/** Adds every cartridge's trip to the act's timeline; `from` is where the act starts, in vh. */
export function addCartridges(
  tl: gsap.core.Timeline,
  layer: HTMLElement,
  beats: readonly Beat[],
  from: number,
): void {
  const lamp = layer.querySelector('[data-deck-lamp]');
  for (const beat of beats) {
    const n = Number(/^project-(\d)$/.exec(beat.id)?.[1]);
    const cart = n && layer.querySelector(`.a2-cart[data-cart="${n}"]`);
    if (!cart || beat.rest === undefined) continue;
    const rest = beat.rest - from;
    const { seated, over } = drop(n);
    const step = (
      [start, end]: readonly [number, number],
      vars: gsap.TweenVars,
      to: gsap.TweenVars,
      steps: number,
    ) =>
      tl.fromTo(
        cart,
        vars,
        { ...to, duration: end - start, ease: `steps(${steps})`, immediateRender: false },
        rest + start,
      );

    step(STEPS.out, { scale: 1 }, { scale: FORWARD }, 2);
    step(STEPS.down, { yPercent: 0 }, { yPercent: over }, 9);
    step(STEPS.insert, { yPercent: over, scale: FORWARD }, { yPercent: seated, scale: 1 }, 3);
    if (lamp) tl.set(lamp, { opacity: 1 }, rest + STEPS.insert[1]);

    if (lamp) tl.set(lamp, { opacity: 0 }, rest + STEPS.eject[0]);
    step(STEPS.eject, { yPercent: seated, scale: 1 }, { yPercent: over, scale: FORWARD }, 3);
    step(STEPS.up, { yPercent: over }, { yPercent: 0 }, 9);
    step(STEPS.home, { scale: FORWARD }, { scale: 1 }, 2);
  }
}
