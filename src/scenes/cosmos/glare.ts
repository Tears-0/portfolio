/**
 * The prologue star's glare (spark3d.ts), ported from its shader to plain arithmetic so the 2D
 * cosmos (Act I and Transition A) draws Sol and the brightest stars the same way: a white-hot
 * core, a glare falling off as 1 / r², a soft glow and diffraction spikes, worked out in high
 * dynamic range, compressed, then added to the page in linear light. It renders once into a
 * sprite; the twinkle is the sprite's opacity.
 */

import { PAGE } from '../prologue/spark3d';

export type RGB = readonly [number, number, number];

/** The page in linear light, which the glare is added onto. */
const PAGE_LINEAR = PAGE.map((c) => c ** 2.2);
/** Each channel's spike reach, relative to green: red diffracts furthest, blue least. */
const REACH = [1.08, 1, 0.9];

/** "#9fe7f5" → linear-light RGB, 0–1. */
export function linearHex(hex: string): RGB {
  const n = Number.parseInt(hex.replace('#', ''), 16);
  const c = (shift: number) => (((n >> shift) & 255) / 255) ** 2.2;
  return [c(16), c(8), c(0)];
}

/** One diffraction spike along x: a hair across, a long exponential tail along. */
function spike(x: number, y: number, reach: number): number {
  return (Math.exp(-Math.abs(y) * 170) * Math.exp(-Math.abs(x) / reach)) / (1 + 8 * Math.abs(x));
}

/**
 * The light the glare adds at (px, py), each -1…1 across its square, as display RGB 0–1 (the
 * difference it makes to the page). `colour` is linear; `bright` and `reach` are the shader's
 * uBright and uSpike.
 */
export function glareAt(px: number, py: number, colour: RGB, bright = 1, reach = 0.1): RGB {
  const r = Math.hypot(px, py);
  const win = Math.max(0, 1 - r) ** 2;
  const core = Math.exp((-r * r) / 0.00018);
  const glare = win / (1 + (r * r) / 0.0016);
  const glow = win * Math.exp((-r * r) / 0.03);
  const dx = (px + py) * Math.SQRT1_2;
  const dy = (py - px) * Math.SQRT1_2;
  const square = Math.max(Math.abs(px), Math.abs(py));
  const fade = smoothstep(1, 0.7, square);
  const out: [number, number, number] = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const k = reach * REACH[c]!;
    const axial = spike(px, py, k) + spike(py, px, k);
    const diagonal = spike(dx, dy, k * 0.45) + spike(dy, dx, k * 0.45);
    const spikes = axial + 0.35 * diagonal;
    const tint = colour[c]! * 0.65 + 0.35;
    const hdr = bright * (5 * core + colour[c]! * (0.7 * glare + 0.1 * glow) + tint * 2.2 * spikes);
    const light = (1 - Math.exp(-hdr)) * fade;
    out[c] = Math.max(0, (PAGE_LINEAR[c]! + light) ** (1 / 2.2) - PAGE[c]!);
  }
  return out;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * The glare as RGBA pixels, `size` px square, for drawing with "lighter" (additive)
 * compositing: each pixel's alpha is its brightest channel and its colour is the light divided
 * by that, so the canvas adds exactly the light.
 */
export function glarePixels(size: number, colour: RGB, bright = 1, reach = 0.1): Uint8ClampedArray {
  const data = new Uint8ClampedArray(size * size * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const [r, g, b] = glareAt(
        ((i + 0.5) / size) * 2 - 1,
        ((j + 0.5) / size) * 2 - 1,
        colour,
        bright,
        reach,
      );
      const a = Math.max(r, g, b);
      const k = (j * size + i) * 4;
      if (a <= 0) continue;
      data[k] = (r / a) * 255;
      data[k + 1] = (g / a) * 255;
      data[k + 2] = (b / a) * 255;
      data[k + 3] = a * 255;
    }
  }
  return data;
}

/** The glare drawn into its own small canvas, ready for drawImage. */
export function glareSprite(size: number, hex: string, bright = 1, reach = 0.1): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(size, size);
  image.data.set(glarePixels(size, linearHex(hex), bright, reach));
  ctx.putImageData(image, 0, 0);
  return canvas;
}
