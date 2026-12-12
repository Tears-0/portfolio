/**
 * Rehearsals: the first time a browser paints a kind of thing (a masked frame, a CRT's scanlines,
 * the hologram's glow) it stops to build the shader for it, for 30 to 120 ms. So the later scenes
 * are painted once, all but invisibly, while the visitor is still at the top of the page and not
 * scrolling, where a stop interrupts nothing. The cosmos canvas rehearses its own drawing
 * (scenes/cosmos/driver.ts); this paints the pieces marked `data-rehearse` in their scenes'
 * markup, which global.css shows for as long as their layer is `is-rehearsing`.
 */

/** ms without scrolling that count as rest. */
const STILL = 400;

let scrolledAt = Number.NEGATIVE_INFINITY;
if (typeof window !== 'undefined')
  window.addEventListener('scroll', () => (scrolledAt = performance.now()), { passive: true });

export const frames = async (n: number): Promise<void> => {
  for (let i = 0; i < n; i++) await new Promise((next) => requestAnimationFrame(next));
};

/** The next moment the page has nothing to do and the visitor is not scrolling. */
export async function atRest(): Promise<void> {
  for (;;) {
    await new Promise<void>((done) => {
      if ('requestIdleCallback' in window) requestIdleCallback(() => done(), { timeout: 1000 });
      else setTimeout(done, 100);
    });
    const wait = scrolledAt + STILL - performance.now();
    if (wait <= 0 && !document.hidden) return;
    await new Promise((next) => setTimeout(next, Math.max(wait, 100)));
  }
}

/** Rehearses each layer with marked pieces, one at a time, until `late()` says it is too late. */
export async function rehearsePaint(stage: HTMLElement, late: () => boolean): Promise<void> {
  const layers = [...stage.querySelectorAll<HTMLElement>('.layer')].filter((layer) =>
    layer.querySelector('[data-rehearse]'),
  );
  for (const layer of layers) {
    await atRest();
    if (late()) return;
    layer.inert = true; // painted, but not there for a keyboard or a screen reader
    layer.classList.add('is-rehearsing');
    await frames(4);
    layer.classList.remove('is-rehearsing');
    layer.inert = false;
  }
}
