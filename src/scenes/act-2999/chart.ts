/**
 * The star map's interaction (Act I), the same in the descent and the stacked page. Without
 * scripts the map stays a list with every card open; this turns it into the map:
 *
 * - every star takes its place from its data-u / data-v (starmap.ts, worked out at build time);
 * - one Tab stop per sector (a roving tabindex): Tab moves between sectors, the arrow keys
 *   between a sector's stars, Home and End to its first and last;
 * - hovering or focusing a star shows its name tag (CSS); a landmark opens its card on hover,
 *   click, tap or Enter, stays open while the pointer is on the star or the card, and closes on
 *   Escape, on a tap or click elsewhere, or when focus leaves it;
 * - on touch, tapping an unlabelled star shows its tag until the next tap.
 */

/** Which star an arrow, Home or End key moves to in a sector of `count`, or null if none. */
export function stepStar(key: string, index: number, count: number): number | null {
  if (count <= 0) return null;
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return (index + 1) % count;
    case 'ArrowLeft':
    case 'ArrowUp':
      return (index - 1 + count) % count;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}

/** ms before a hovered landmark opens (a pointer passing over it opens nothing) and closes. */
export const OPEN_DELAY = 120;
export const CLOSE_DELAY = 240;

/** Narrower than this, the stacked page keeps the list: 27 stars and their tags need room. */
export const MAP_MIN_WIDTH = 720;

export function mountChart(root: HTMLElement): () => void {
  for (const el of root.querySelectorAll<HTMLElement>('[data-u]')) {
    el.style.setProperty('--u', el.dataset.u ?? '0');
    el.style.setProperty('--v', el.dataset.v ?? '0');
  }
  const stars = [...root.querySelectorAll<HTMLButtonElement>('[data-star]')];
  const landmarkButtons = [...root.querySelectorAll<HTMLButtonElement>('.landmark [data-star]')];
  const wide = matchMedia(`(min-width: ${MAP_MIN_WIDTH}px)`);
  /** The map in the descent and on wide screens; the list (every card shown) otherwise. */
  const layout = () => {
    const charted = document.documentElement.dataset.mode === 'descent' || wide.matches;
    if (!charted) hide();
    root.classList.toggle('is-charted', charted);
    // In the list a star opens nothing: it is plain text, not 27 buttons to step through.
    for (const b of stars) {
      b.disabled = !charted;
      if (charted) b.removeAttribute('role');
      else b.setAttribute('role', 'none');
    }
    for (const b of landmarkButtons) {
      if (charted) {
        b.setAttribute('aria-expanded', String(b.closest('.is-open') !== null));
        b.setAttribute('aria-controls', `card-${b.dataset.star}`);
      } else {
        // Either of these would make it a button again for screen readers, whatever its role.
        b.removeAttribute('aria-expanded');
        b.removeAttribute('aria-controls');
      }
    }
  };

  const sectors = [...root.querySelectorAll<HTMLElement>('[data-sector]')].map((section) => [
    ...section.querySelectorAll<HTMLButtonElement>('[data-star]'),
  ]);
  for (const buttons of sectors) buttons.forEach((b, i) => (b.tabIndex = i === 0 ? 0 : -1));

  let open: HTMLElement | null = null; // the landmark whose card is open
  let pinned = false; // opened by a click, tap or key, not just hover
  let hoverTimer = 0;
  let lastPointer = 'mouse';
  const starOf = (el: EventTarget | null) =>
    el instanceof Element ? el.closest<HTMLElement>('.i-star') : null;
  const buttonOf = (star: HTMLElement) => star.querySelector<HTMLButtonElement>('[data-star]')!;

  function show(star: HTMLElement, pin: boolean) {
    window.clearTimeout(hoverTimer);
    if (open && open !== star) hide();
    open = star;
    pinned = pin || pinned;
    star.classList.add('is-open');
    buttonOf(star).setAttribute('aria-expanded', 'true');
  }

  function hide(focusButton = false) {
    window.clearTimeout(hoverTimer);
    if (!open) return;
    const star = open;
    star.classList.remove('is-open');
    const button = buttonOf(star);
    button.setAttribute('aria-expanded', 'false');
    open = null;
    pinned = false;
    if (focusButton) button.focus();
  }

  function untag() {
    for (const el of root.querySelectorAll('.i-star.is-tagged')) el.classList.remove('is-tagged');
  }

  const onFocusIn = (e: FocusEvent) => {
    const button = e.target instanceof HTMLButtonElement && e.target.dataset.star ? e.target : null;
    if (!button) return;
    // The focused star becomes its sector's Tab stop.
    const buttons = sectors.find((list) => list.includes(button)) ?? [];
    for (const b of buttons) b.tabIndex = b === button ? 0 : -1;
  };

  const onFocusOut = (e: FocusEvent) => {
    if (!open || open.contains(e.relatedTarget as Node | null)) return;
    if (open.matches(':hover')) return;
    hide();
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && open) {
      e.preventDefault();
      hide(true);
      return;
    }
    const button = e.target instanceof HTMLButtonElement && e.target.dataset.star ? e.target : null;
    if (!button || e.altKey || e.ctrlKey || e.metaKey) return;
    const buttons = sectors.find((list) => list.includes(button)) ?? [];
    const next = stepStar(e.key, buttons.indexOf(button), buttons.length);
    if (next === null) return;
    e.preventDefault(); // the descent's own keys (Home, End) and native scrolling stand aside
    buttons[next]!.focus();
  };

  const onPointerDown = (e: PointerEvent) => {
    lastPointer = e.pointerType || 'mouse';
    const star = starOf(e.target);
    // A tap or click anywhere else closes the open card and clears a tapped tag.
    if (open && star !== open) hide();
    if (!star || !root.contains(star)) untag();
  };

  const onClick = (e: MouseEvent) => {
    if (!charted()) return;
    const button = (e.target as Element | null)?.closest?.<HTMLButtonElement>('[data-star]');
    if (!button || !root.contains(button)) return;
    const star = starOf(button)!;
    if (star.classList.contains('landmark')) {
      if (open === star && pinned) hide();
      else show(star, true);
      return;
    }
    if (lastPointer === 'touch') {
      const was = star.classList.contains('is-tagged');
      untag();
      star.classList.toggle('is-tagged', !was);
    }
  };

  const onEnter = (e: PointerEvent) => {
    if (e.pointerType === 'touch' || !charted()) return;
    const star = starOf(e.target);
    if (!star?.classList.contains('landmark')) return;
    window.clearTimeout(hoverTimer);
    if (open === star) return;
    hoverTimer = window.setTimeout(() => show(star, false), OPEN_DELAY);
  };

  const onLeave = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const star = starOf(e.target);
    if (!star?.classList.contains('landmark')) return;
    window.clearTimeout(hoverTimer);
    if (open !== star || pinned) return;
    hoverTimer = window.setTimeout(() => {
      if (open === star && !pinned && !star.contains(document.activeElement)) hide();
    }, CLOSE_DELAY);
  };

  const charted = () => root.classList.contains('is-charted');
  const landmarks = [...root.querySelectorAll<HTMLElement>('.i-star.landmark')];
  layout();
  wide.addEventListener('change', layout);
  for (const star of landmarks) {
    star.addEventListener('pointerenter', onEnter);
    star.addEventListener('pointerleave', onLeave);
  }
  root.addEventListener('focusin', onFocusIn);
  root.addEventListener('focusout', onFocusOut);
  root.addEventListener('keydown', onKey);
  root.addEventListener('click', onClick);
  document.addEventListener('pointerdown', onPointerDown);

  return () => {
    hide();
    wide.removeEventListener('change', layout);
    for (const star of landmarks) {
      star.removeEventListener('pointerenter', onEnter);
      star.removeEventListener('pointerleave', onLeave);
    }
    root.removeEventListener('focusin', onFocusIn);
    root.removeEventListener('focusout', onFocusOut);
    root.removeEventListener('keydown', onKey);
    root.removeEventListener('click', onClick);
    document.removeEventListener('pointerdown', onPointerDown);
  };
}
