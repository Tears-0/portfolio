import { nearRest, project, shotOf, type Shot } from '../room/camera';
import { roomDriver } from '../room/driver';
import type { V3 } from '../room/model';
import { STILL } from '../room/still';

/**
 * Act III's objects in the descent: an amber ring on each object that holds something, placed
 * on the room every frame the 3D room draws (or on the still drawing where 3D cannot run). The
 * rings show while the camera rests (room, desk, wall). Hovering or focusing a ring shows its
 * label, then its card after 300 ms, and the room dims a little round it; a click or Enter
 * opens it until Escape, a click elsewhere or another object; Tab walks the rings in reading
 * order.
 */

/** Delay before a hovered or focused object opens its card (spec: 300 ms). */
const OPEN_AFTER = 300;
/** Grace before a hovered card closes, so the pointer can cross onto it. */
const CLOSE_AFTER = 240;
/** Rings this close to the screen's edges (px) are not shown. */
const EDGE = 40;

interface Item {
  el: HTMLElement;
  marker: HTMLButtonElement;
  card: HTMLElement;
  anchor: V3;
  x: number;
  y: number;
  shown: boolean;
}

export interface Objects {
  /** Where Act III is, in absolute vh. */
  at(vh: number): void;
  destroy(): void;
}

const parse = (text: string | undefined): V3 | null => {
  const v = (text ?? '').split(' ').map(Number);
  return v.length === 3 && v.every(Number.isFinite) ? [v[0]!, v[1]!, v[2]!] : null;
};

export function mountObjects(layer: HTMLElement): Objects {
  const list = layer.querySelector<HTMLElement>('[data-objects]');
  const dim = layer.querySelector<HTMLElement>('[data-room-dim]');
  const items: Item[] = [];
  for (const el of layer.querySelectorAll<HTMLElement>('[data-object]')) {
    const marker = el.querySelector<HTMLButtonElement>('[data-marker]');
    const card = el.querySelector<HTMLElement>('[data-card]');
    const anchor = parse(el.dataset.anchor);
    if (marker && card && anchor)
      items.push({ el, marker, card, anchor, x: 0, y: 0, shown: false });
  }
  let vh = Number.NaN;
  let open: Item | null = null;
  let pinned = false;
  let timer = 0;
  const cleanups: (() => void)[] = [];

  /** Places every ring for `shot` on a `width` × `height` box offset by (ox, oy). */
  function place(shot: Shot, width: number, height: number, ox = 0, oy = 0, scale = 1) {
    const box = layer.getBoundingClientRect();
    const resting = nearRest(vh);
    for (const item of items) {
      const p = project(item.anchor, shot, width, height);
      const x = ox + p.x * scale;
      const y = oy + p.y * scale;
      const shown =
        resting &&
        p.depth > 0.2 &&
        x > EDGE &&
        y > EDGE &&
        x < box.width - EDGE &&
        y < box.height - EDGE;
      if (Math.abs(x - item.x) > 0.5 || Math.abs(y - item.y) > 0.5) {
        item.x = x;
        item.y = y;
        item.el.style.setProperty('--x', `${x.toFixed(1)}px`);
        item.el.style.setProperty('--y', `${y.toFixed(1)}px`);
        item.el.dataset.side = x > box.width / 2 ? 'left' : 'right';
        if (item === open) placeCard(item);
      }
      if (shown !== item.shown) {
        item.shown = shown;
        item.el.classList.toggle('is-shown', shown);
        if (!shown && item === open) close();
      }
    }
  }

  /** Where 3D cannot run: the rings on the still drawing, which covers the layer. */
  function placeOnStill() {
    const box = layer.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const scale = Math.max(box.width / STILL.width, box.height / STILL.height);
    const ox = (box.width - STILL.width * scale) / 2;
    const oy = (box.height - STILL.height * scale) / 2;
    place(shotOf('rest', STILL.width / STILL.height), STILL.width, STILL.height, ox, oy, scale);
  }

  /** Beside its ring, toward the middle of the screen, and kept on screen. */
  function placeCard(item: Item) {
    const box = layer.getBoundingClientRect();
    const w = item.card.offsetWidth;
    const h = item.card.offsetHeight;
    const gap = 30;
    const left = item.el.dataset.side === 'left';
    const x = left ? -gap - w : gap;
    const top = Math.min(Math.max(item.y - h / 2, 24), box.height - h - 24) - item.y;
    item.card.style.setProperty('--card-x', `${x}px`);
    item.card.style.setProperty('--card-y', `${top.toFixed(0)}px`);
  }

  function show(item: Item, pin: boolean) {
    if (open && open !== item) close();
    open = item;
    pinned = pin;
    item.marker.setAttribute('aria-expanded', 'true');
    placeCard(item);
    item.el.classList.add('is-open');
    dim?.style.setProperty('--x', `${item.x.toFixed(0)}px`);
    dim?.style.setProperty('--y', `${item.y.toFixed(0)}px`);
    dim?.classList.add('is-on');
  }

  function close() {
    window.clearTimeout(timer);
    if (!open) return;
    open.el.classList.remove('is-open');
    open.marker.setAttribute('aria-expanded', 'false');
    open = null;
    pinned = false;
    dim?.classList.remove('is-on');
  }

  const later = (fn: () => void, ms: number) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(fn, ms);
  };

  const on = <K extends keyof HTMLElementEventMap>(
    el: HTMLElement | Document,
    type: K,
    fn: (e: HTMLElementEventMap[K]) => void,
  ) => {
    el.addEventListener(type, fn as EventListener);
    cleanups.push(() => el.removeEventListener(type, fn as EventListener));
  };

  for (const item of items) {
    on(item.el, 'pointerenter', () => {
      if (open === item) window.clearTimeout(timer);
      else if (!pinned) later(() => show(item, false), OPEN_AFTER);
    });
    on(item.el, 'pointerleave', () => {
      if (open === item && !pinned) later(close, CLOSE_AFTER);
      else if (open !== item) window.clearTimeout(timer);
    });
    on(item.marker, 'focus', () => {
      if (open !== item) later(() => show(item, false), OPEN_AFTER);
    });
    on(item.el, 'focusout', (e) => {
      if (item.el.contains(e.relatedTarget as Node | null)) return;
      if (open === item) close();
      else window.clearTimeout(timer);
    });
    on(item.marker, 'click', () => {
      if (open === item && pinned) close();
      else show(item, true);
    });
  }
  if (list) {
    on(list, 'keydown', (e) => {
      if (e.key !== 'Escape' || !open) return;
      const was = open;
      close();
      was.marker.focus({ preventScroll: true });
    });
  }
  on(document, 'pointerdown', (e) => {
    if (open && !open.el.contains(e.target as Node | null)) close();
  });

  // Live: follow the 3D room. Otherwise: the still drawing, placed again on resize.
  cleanups.push(roomDriver.onFrame(({ shot, width, height }) => place(shot, width, height)));
  const onResize = () => {
    if (roomDriver.state !== 'ready') placeOnStill();
  };
  window.addEventListener('resize', onResize, { passive: true });
  cleanups.push(() => window.removeEventListener('resize', onResize));

  return {
    at(next) {
      if (next === vh) return;
      vh = next;
      if (roomDriver.state !== 'ready') placeOnStill();
    },
    destroy() {
      close();
      for (const fn of cleanups.splice(0)) fn();
    },
  };
}
