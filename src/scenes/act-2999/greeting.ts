/**
 * The greeting (Act I, I-2): name, greeting and headline resolve word by word over the
 * vignette, once per visit. Without scripts, or with reduced motion, the words are simply there.
 * In the descent the scene calls `resolve` when the greeting comes into view; on the stacked
 * page it resolves as it scrolls into view.
 */

/** ms between one word and the next. */
export const WORD_STEP = 55;

export interface Greeting {
  resolve(): void;
}

export function mountGreeting(root: HTMLElement): Greeting {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const words = [...root.querySelectorAll<HTMLElement>('.i-word')];
  let done = false;
  const resolve = () => {
    if (done) return;
    done = true;
    root.classList.add('is-resolved');
  };
  if (reduced) {
    resolve();
  } else {
    words.forEach((w, i) => w.style.setProperty('--i', String(i)));
    root.style.setProperty('--step', `${WORD_STEP}ms`);
    root.classList.add('is-waiting');
    if (document.documentElement.dataset.mode !== 'descent') {
      const seen = new IntersectionObserver((entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        seen.disconnect();
        resolve();
      });
      seen.observe(root);
    }
  }
  (root as HTMLElement & { greeting?: Greeting }).greeting = { resolve };
  return { resolve };
}

/** The greeting mounted on `root` (by Act2999.astro's script), if any. */
export const greetingOf = (root: Element | null): Greeting | undefined =>
  (root as (Element & { greeting?: Greeting }) | null)?.greeting;
