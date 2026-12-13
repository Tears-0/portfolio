/**
 * Lines a 2D canvas can draw every frame without stalling. Chrome draws an outline one device
 * pixel wide (or less) directly; a thicker one it first draws in memory, as a picture as large as
 * the outline, and sends that to the graphics card, every frame. On integrated graphics those
 * pictures filled 1.5 GB in one descent and dropped a frame with each new allocation (R8's
 * trace, 12 Dec 2026). So thin lines here are exactly one device pixel, and wider or glowing
 * ones are a bundle of them, spread over the line's width. (A single straight segment is also
 * drawn directly, at any width.)
 */

/** CSS px per device px on this context, as the transform stands. */
export const devicePx = (ctx: CanvasRenderingContext2D): number => {
  const t = ctx.getTransform();
  return 1 / (Math.hypot(t.a, t.b) || 1);
};

/** The widest line that still counts as a hairline: a shade under one device pixel. */
export const hairline = (px: number): number => 0.99 * px;

/**
 * Where the hairlines of a line `width` wide go, as offsets from its path: spread evenly over a
 * disc, so the line is as wide in every direction and softer toward its edges. `width` and the
 * offsets are in the same unit; a line of one unit or less is a single hairline on the path.
 */
export function bundle(width: number): (readonly [number, number])[] {
  if (width <= 1.25) return [[0, 0]];
  const count = Math.max(4, Math.round(width * 1.6));
  const turn = Math.PI * (3 - Math.sqrt(5)); // the golden angle: an even spread at any count
  return Array.from({ length: count }, (_, i) => {
    const r = (width / 2) * Math.sqrt((i + 0.5) / count);
    return [r * Math.cos(i * turn), r * Math.sin(i * turn)] as const;
  });
}

/**
 * Strokes `path` about `width` CSS px wide in `colour(alpha)`, as hairlines. Use it with
 * additive blending ("lighter"): the hairlines' light adds up to what the one line would give.
 */
export function strokeLight(
  ctx: CanvasRenderingContext2D,
  path: Path2D,
  width: number,
  alpha: number,
  colour: (alpha: number) => string,
) {
  const px = devicePx(ctx);
  const at = bundle(width / px);
  ctx.lineWidth = hairline(px);
  ctx.strokeStyle = colour(Math.min(1, (alpha * Math.max(1, width / px)) / at.length));
  for (const [x, y] of at) {
    ctx.translate(x * px, y * px);
    ctx.stroke(path);
    ctx.translate(-x * px, -y * px);
  }
}
