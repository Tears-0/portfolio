/**
 * The room's toon light and its colour sums, apart from the room itself (model.ts) so that the
 * script packing the Blender models (scripts/build-room.ts) can use them too. Imports nothing.
 */
export type V3 = readonly [number, number, number];

export const unit = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** #rrggbb as linear-light channels, 0–1. */
export function linear(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  const c = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return [c((n >> 16) & 255), c((n >> 8) & 255), c(n & 255)];
}

/** Linear-light channels back to #rrggbb. */
export function hex([r, g, b]: readonly number[]): string {
  const s = (v: number) => {
    const c = Math.min(1, Math.max(0, v));
    const e = c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
    return Math.round(e * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${s(r ?? 0)}${s(g ?? 0)}${s(b ?? 0)}`;
}

/**
 * The toon light: one direction (from up, right and in front, so the faces seen from the room
 * are lit), two flat tones per surface. A face is lit when it turns toward the light, and its
 * shadow tone is the lit one times SHADE (in linear light). Both the still and the 3D room use it.
 */
export const LIGHT: V3 = unit([0.45, 0.8, 0.4]);
export const SHADE = 0.76;

export const isLit = (normal: V3): boolean =>
  normal[0] * LIGHT[0] + normal[1] * LIGHT[1] + normal[2] * LIGHT[2] > 0;

/** A colour's shadow tone. */
export const shaded = (colour: string): string => hex(linear(colour).map((c) => c * SHADE));

/** The flat tone a face shows: its colour, or its shadow tone. */
export const tone = (colour: string, normal: V3): string =>
  isLit(normal) ? colour : shaded(colour);
