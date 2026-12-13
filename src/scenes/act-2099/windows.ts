import { devicePx, hairline } from '../../engine/hairline';
import type { CosmosView } from '../cosmos/canvas';
import { cosmosDriver } from '../cosmos/driver';
import { centreOf, leap, placeAt, type GlobeFrame } from '../cosmos/globe';
import { globeFrame } from '../cosmos/system';
import { coordinates, leaderPoints, windowOpen } from './layout';

/**
 * Act II's windows in the descent: each unfolds when its anchor has turned to face the viewer
 * and folds when it goes round, tied to its place by a leader line drawn over every frame of the
 * hologram (in its canvas: as an SVG over the stage, the lines repainted a layer the size of the
 * screen each time they moved); the 2028 label rides the path's arch; the HUD's readout gives
 * the point the globe is facing, written into the same canvas where its text stands. Hovering or focusing a window (or hovering the globe) holds the spin and
 * brings that window forward while the others dim; Escape lets it go.
 */

interface Item {
  id: string;
  index: number;
  el: HTMLElement;
  slot: HTMLElement;
  side: 'left' | 'right';
  lat: number;
  lon: number;
  open: boolean;
  rect?: { left: number; top: number; right: number };
}

export function mountAtlas(layer: HTMLElement): () => void {
  const list = layer.querySelector<HTMLElement>('[data-windows]');
  const readout = layer.querySelector<HTMLElement>('[data-coords]');
  const label = layer.querySelector<HTMLElement>('[data-path-from]');
  const hit = layer.querySelector<HTMLElement>('[data-globe-hit]');
  const items: Item[] = [...layer.querySelectorAll<HTMLElement>('[data-window]')].map(
    (el, index) => ({
      id: el.dataset.window ?? '',
      index,
      el,
      slot: el.parentElement as HTMLElement,
      side: el.parentElement?.dataset.side === 'left' ? 'left' : 'right',
      lat: Number(el.dataset.lat ?? Number.NaN),
      lon: Number(el.dataset.lon ?? Number.NaN),
      open: false,
    }),
  );
  const byId = new Map(items.map((i) => [i.id, i]));
  const from = byId.get(label?.dataset.pathFrom ?? '');
  const to = byId.get(label?.dataset.pathTo ?? '');
  const route = from && to && Number.isFinite(from.lat) && Number.isFinite(to.lat);

  // --- Sizes: the windows frame the globe, so they need its radius ---
  let measured = false;
  interface Written {
    room: boolean;
    x: number;
    y: number;
    font: string;
    colour: string;
    gap: string;
  }
  let written: Written | undefined;
  function size() {
    const r = globeFrame(layer.clientWidth, layer.clientHeight).radius;
    layer.style.setProperty('--globe-r', `${r}px`);
    measured = false;
  }
  /** The slots' boxes, relative to the layer (they do not move while the globe turns). */
  function measure() {
    const base = layer.getBoundingClientRect();
    if (!base.width) return;
    for (const item of items) {
      const r = item.slot.getBoundingClientRect();
      item.rect = { left: r.left - base.left, top: r.top - base.top, right: r.right - base.left };
    }
    if (readout && layer.contains(readout)) {
      const r = readout.getBoundingClientRect();
      const room = r.width > 0; // a short window hides it (act-2099.css)
      const style = getComputedStyle(readout);
      const font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const y = r.top - base.top + r.height / 2;
      const colour = written?.colour ?? style.color;
      written = { room, x: r.left - base.left, y, font, colour, gap: style.letterSpacing };
      readout.style.color = 'transparent'; // it keeps its place; the canvas writes the figures
    }
    measured = true;
  }
  size();
  window.addEventListener('resize', size);
  void document.fonts?.ready.then(() => (measured = false));

  // --- Holding: a window or the globe under the pointer, or a window with focus ---
  const holds = new Set<string>();
  const hold = (reason: string, on: boolean) => {
    const before = holds.size;
    if (on) holds.add(reason);
    else holds.delete(reason);
    if (!before && holds.size) cosmosDriver.hold(true);
    if (before && !holds.size) cosmosDriver.hold(false);
  };
  let hovered: Item | null = null;
  let focused: Item | null = null;
  let dismissed: Item | null = null;
  function emphasise() {
    const lead = hovered ?? focused;
    const shown = lead && lead !== dismissed ? lead : null;
    for (const item of items) item.el.classList.toggle('is-expanded', item === shown);
    list?.classList.toggle('has-expanded', shown !== null);
  }
  const itemOf = (target: EventTarget | null) =>
    items.find((i) => target instanceof Node && i.el.contains(target)) ?? null;
  const cleanups: (() => void)[] = [];
  const on = <K extends keyof HTMLElementEventMap>(
    el: HTMLElement,
    type: K,
    fn: (e: HTMLElementEventMap[K]) => void,
  ) => {
    el.addEventListener(type, fn);
    cleanups.push(() => el.removeEventListener(type, fn));
  };
  for (const item of items) {
    on(item.el, 'pointerenter', () => {
      hovered = item;
      if (dismissed === item) dismissed = null;
      hold(`hover:${item.id}`, true);
      emphasise();
    });
    on(item.el, 'pointerleave', () => {
      if (hovered === item) hovered = null;
      if (dismissed === item) dismissed = null;
      hold(`hover:${item.id}`, false);
      emphasise();
    });
  }
  if (list) {
    on(list, 'focusin', (e) => {
      focused = itemOf(e.target);
      // Focus reaching a collapsed window's drawer (Tab after Escape) opens it again.
      if (focused && focused === dismissed && e.target !== focused.el) dismissed = null;
      if (focused) hold('focus', true);
      emphasise();
    });
    on(list, 'focusout', (e) => {
      if (itemOf(e.relatedTarget)) return; // moving within the windows: focusin follows
      focused = null;
      dismissed = null;
      hold('focus', false);
      emphasise();
    });
    on(list, 'keydown', (e) => {
      if (e.key !== 'Escape') return;
      const lead = hovered ?? focused;
      if (!lead || lead === dismissed) return;
      dismissed = lead;
      // Never leave focus on a link the drawer has just hidden.
      if (lead.el.contains(document.activeElement) && document.activeElement !== lead.el) {
        lead.el.focus({ preventScroll: true });
      }
      hold('focus', false);
      if (hovered) hold(`hover:${hovered.id}`, false);
      emphasise();
    });
  }
  if (hit) {
    on(hit, 'pointerenter', () => hold('globe', true));
    on(hit, 'pointerleave', () => hold('globe', false));
  }

  // --- Each frame of the hologram ---
  function update(view: CosmosView, _: unknown, ctx: CanvasRenderingContext2D) {
    const g = view.globe;
    if (!g) return;
    if (!measured) measure();
    const turn = { spin: g.spin, tilt: g.tilt };
    const frame: GlobeFrame = g.frame;
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = '#3df2ff';
    ctx.lineWidth = hairline(devicePx(ctx));
    ctx.beginPath();
    for (const item of items) {
      const anchor = Number.isFinite(item.lat) ? placeAt(item.lat, item.lon, turn, frame) : null;
      const open = windowOpen(item.open, g.places, item.index, anchor?.z);
      if (open !== item.open) {
        item.open = open;
        item.el.classList.toggle('is-open', open);
      }
      if (open && anchor && item.rect) {
        leaderPoints(anchor, item.rect, item.side).forEach(([x, y], i) =>
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y),
        );
      }
    }
    ctx.stroke();
    // The HUD's figures, as strongly as the engine shows its layer (an inline style: no layout).
    const shown = layer.style.visibility === 'hidden' ? 0 : Number(layer.style.opacity || 1);
    if (written?.room && shown > 0) {
      const c = centreOf(turn);
      ctx.globalAlpha = shown;
      ctx.font = written.font;
      ctx.letterSpacing = written.gap;
      ctx.textBaseline = 'middle';
      ctx.fillStyle = written.colour;
      ctx.fillText(coordinates(c.lat, c.lon), written.x, written.y);
    }
    ctx.restore();
    if (label && route) {
      // The year rides the top of the path's arch.
      const a = placeAt(from.lat, from.lon, turn, frame);
      const b = placeAt(to.lat, to.lon, turn, frame);
      const [x, y] = leap(a, b, frame.radius, 2).apex;
      label.style.setProperty('--x', `${x.toFixed(1)}px`);
      label.style.setProperty('--y', `${y.toFixed(1)}px`);
      label.classList.toggle('is-shown', g.path > 0.9 && Math.min(a.z, b.z) > 0.2);
    }
  }
  const off = cosmosDriver.onFrame(update);

  return () => {
    off();
    window.removeEventListener('resize', size);
    for (const clean of cleanups) clean();
    if (readout) readout.style.color = '';
    if (holds.size) cosmosDriver.hold(false);
  };
}
