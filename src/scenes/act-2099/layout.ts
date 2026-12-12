/**
 * Act II's windows, as pure rules (the tests hold them; windows.ts applies them to the DOM): when
 * each unfolds and folds, where its leader line runs, and how the HUD writes a position.
 */

/** The share of the windows beat's progress (the view's `places`) at which window `i` unfolds. */
export const unfoldAt = (index: number): number => 0.12 + 0.17 * index;
/** An anchor must face the viewer this much to open its window, and less than FACE_CLOSE to fold it. */
export const FACE_OPEN = 0.22;
export const FACE_CLOSE = 0.1;

/**
 * Whether window `index` is open, given whether it was: it opens once the beat has come far
 * enough for it and its anchor (if it has one) faces the viewer, and folds with some slack, so
 * it never flickers at the edge.
 */
export function windowOpen(was: boolean, places: number, index: number, z?: number): boolean {
  const at = unfoldAt(index);
  if (was) return places > at - 0.06 && (z === undefined || z > FACE_CLOSE);
  return places > at && (z === undefined || z > FACE_OPEN);
}

/**
 * A leader line from an anchor to its window: out on a slant, then level into the window's
 * inner edge, beside its title bar. `rect` is the window's slot, relative to the layer.
 */
export function leaderPoints(
  anchor: { x: number; y: number },
  rect: { left: number; top: number; right: number },
  side: 'left' | 'right',
  bar = 16,
): [number, number][] {
  const end: [number, number] = [side === 'left' ? rect.right : rect.left, rect.top + bar];
  const run = Math.min(36, Math.abs(end[0] - anchor.x) / 3);
  const knee: [number, number] = [end[0] + (side === 'left' ? run : -run), end[1]];
  return [[anchor.x, anchor.y], knee, end];
}

/** "3.14° N 101.69° E", as the HUD shows the point the globe is facing. */
export function coordinates(lat: number, lon: number): string {
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  return `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? 'N' : 'S'} ${Math.abs(wrapped).toFixed(2)}° ${
    wrapped >= 0 ? 'E' : 'W'
  }`;
}
