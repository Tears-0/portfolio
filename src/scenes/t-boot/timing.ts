/** Positions within Transition C, in vh from its start (650). */
export const BOOT = {
  /** C-1: the 3D push into the monitor runs to here (camera.ts); the black glass takes over. */
  dark: [36, 40],
  /** C-2: the glass bulges into a CRT and settles. */
  bulge: [40, 50],
  /** The dot, centred: the time machine's travel cuts in at 700 vh. */
  dot: [46, 50],
  /** The dot stretches into a line… */
  line: [50, 56],
  /** …and the line opens into the picture. */
  open: [56, 62],
  /** C-3: the boot screen types with the scroll. */
  type: [62, 85],
  /** One green scanline rolls down, and the grid horizon draws in under it. */
  roll: [85, 96],
  grid: [85, 98],
  /** The boot text clears, leaving Act IV's first frame. */
  clear: [94, 100],
} as const;

/** How many of the boot text's characters show at `local` vh. */
export const typedAt = (local: number, length: number): number => {
  const [a, b] = BOOT.type;
  return Math.round(Math.min(1, Math.max(0, (local - a) / (b - a))) * length);
};
