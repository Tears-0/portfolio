import { createGrid, type GridController } from '../act-1999/grid';
import { addBeatFades, sceneTimeline } from '../beats';
import { project, shotOf } from '../room/camera';
import { roomDriver } from '../room/driver';
import { SCREEN } from '../room/model';
import { STILL } from '../room/still';
import { BOOT, typedAt } from './timing';
import type { SceneContext, SceneModule } from '../types';

/**
 * Transition C · Boot (Now → 1999). The room driver draws the push into the monitor (C-1); this
 * layer then plays the CRT: the bulge, the power-on dot, line and picture (C-2), the boot text and
 * the grid (C-3). Everything follows the scroll, both ways.
 */
function boot(): SceneModule {
  let grid: GridController | null = null;
  let onResize: (() => void) | null = null;
  return {
    mount({ layer }: SceneContext) {
      const canvas = layer.querySelector<HTMLCanvasElement>('[data-grid-canvas]');
      grid = canvas && createGrid(canvas);
      // Without 3D: the still room zooms toward its monitor, wherever the cover crop puts it.
      const still = layer.querySelector<HTMLElement>('[data-tc-still]');
      const place = () => {
        if (!still) return;
        const box = layer.getBoundingClientRect();
        if (!box.width) return;
        const scale = Math.max(box.width / STILL.width, box.height / STILL.height);
        const p = project(
          SCREEN.at,
          shotOf('rest', STILL.width / STILL.height),
          STILL.width,
          STILL.height,
        );
        const x = (box.width - STILL.width * scale) / 2 + p.x * scale;
        const y = (box.height - STILL.height * scale) / 2 + p.y * scale;
        still.style.setProperty('--ox', `${x.toFixed(0)}px`);
        still.style.setProperty('--oy', `${y.toFixed(0)}px`);
      };
      place();
      onResize = place;
      window.addEventListener('resize', place, { passive: true });
    },
    timeline(ctx: SceneContext) {
      const { layer, scene } = ctx;
      const q = (s: string) => layer.querySelector<HTMLElement>(s);
      const tl = sceneTimeline(ctx);
      const length = scene.to - scene.from;
      addBeatFades(tl, ctx);
      const span = ([a, b]: readonly [number, number]) => ({ at: a, duration: b - a });

      tl.fromTo(
        q('[data-tc-still]'),
        { scale: 1 },
        { scale: 6, duration: BOOT.dark[1], ease: 'power2.in' },
        0,
      );
      const dark = span(BOOT.dark);
      tl.fromTo(
        q('[data-tc-screen]'),
        { opacity: 0 },
        { opacity: 1, duration: dark.duration, ease: 'none' },
        dark.at,
      );
      const bulge = span(BOOT.bulge);
      tl.fromTo(
        q('[data-tc-crt]'),
        { opacity: 0, scale: 1.35 },
        { opacity: 1, scale: 1, duration: bulge.duration, ease: 'power2.out' },
        bulge.at,
      );
      const dot = span(BOOT.dot);
      tl.fromTo(
        q('[data-tc-dot]'),
        { opacity: 0, scale: 0.2 },
        { opacity: 1, scale: 1, duration: dot.duration, ease: 'power2.out' },
        dot.at,
      );
      const line = span(BOOT.line);
      tl.fromTo(
        q('[data-tc-line]'),
        { opacity: 0, scaleX: 0 },
        { opacity: 1, scaleX: 1, duration: line.duration, ease: 'power2.in' },
        line.at,
      );
      tl.to(
        q('[data-tc-dot]'),
        { opacity: 0, duration: line.duration * 0.6, ease: 'none' },
        line.at + line.duration * 0.4,
      );
      const open = span(BOOT.open);
      for (const [side, away] of [
        ['top', -100],
        ['bottom', 100],
      ] as const)
        tl.fromTo(
          q(`[data-tc-shutter="${side}"]`),
          { yPercent: 0 },
          { yPercent: away, duration: open.duration, ease: 'power2.out' },
          open.at,
        );
      tl.to(
        q('[data-tc-line]'),
        { opacity: 0, duration: open.duration * 0.7, ease: 'none' },
        open.at,
      );
      const roll = span(BOOT.roll);
      tl.fromTo(
        q('[data-tc-scanline]'),
        { yPercent: -100, autoAlpha: 1 },
        { yPercent: 560, autoAlpha: 1, duration: roll.duration, ease: 'none' },
        roll.at,
      );
      tl.set(q('[data-tc-scanline]'), { autoAlpha: 0 }, roll.at + roll.duration);
      const gridIn = span(BOOT.grid);
      tl.fromTo(
        q('[data-tc-blind]'),
        { yPercent: 0 },
        { yPercent: 100, duration: gridIn.duration, ease: 'none' },
        gridIn.at,
      );
      const clear = span(BOOT.clear);
      tl.to(q('[data-tc-boot]'), { opacity: 0, duration: clear.duration, ease: 'none' }, clear.at);

      const rows = [...layer.querySelectorAll<HTMLElement>('[data-tc-row]')].map((row) => ({
        length: Number(row.dataset.tcRow),
        cover: row.querySelector<HTMLElement>('.tc-cover')!,
      }));
      const typed = rows.reduce((sum, row) => sum + row.length, 0);
      let shown = -1;
      tl.eventCallback('onUpdate', () => {
        const local = tl.time();
        roomDriver.report(scene.from + local, local > 0 && local < length);
        const n = typedAt(local, typed);
        if (n !== shown) {
          shown = n;
          let before = 0;
          for (const { length, cover } of rows) {
            const here = Math.min(length, Math.max(0, n - before));
            cover.style.transform = `translateX(${here}ch)`;
            cover.classList.toggle('is-typing', n > before && n < before + length);
            cover.classList.toggle('is-off', here === length);
            before += length;
          }
        }
        if (local >= BOOT.grid[0]) grid?.render({ offset: 0 });
      });
      return tl;
    },
    wake() {
      roomDriver.wake('boot');
    },
    sleep() {
      roomDriver.sleep('boot');
      grid?.release();
    },
    unmount() {
      if (onResize) window.removeEventListener('resize', onResize);
    },
  };
}

export default boot();
