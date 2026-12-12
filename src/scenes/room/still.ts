import { project, shotOf, sunSize, type Shot } from './camera';
import {
  PALETTE,
  SKY_STOPS,
  SKY_Z,
  SOLIDS,
  SUN,
  WINDOW,
  facesOf,
  tone,
  type Solid,
  type V3,
} from './model';

/**
 * The still drawing of the room (spec, Act III: "a still toon drawing of the room with the same
 * objects"), made from the same solids and camera as the 3D room: each face filled with its flat
 * toon tone and outlined in the room's line colour, painted back to front. The stacked page and
 * reduced motion show it, and so does the descent wherever 3D cannot run.
 */

export const STILL = { width: 1600, height: 1000 } as const;

/** Nearer than this (m), a face is cut off: the walls reach behind the camera. */
const NEAR = 0.05;

interface Painted {
  layer: number;
  depth: number;
  d: string;
  fill: string;
  ink: boolean;
  opacity: number;
}

const n = (v: number) => (Math.round(v * 10) / 10).toString();

/** Cuts a polygon (camera-space depths alongside) to the part in front of the near plane. */
function clipNear(points: V3[], depths: number[]): V3[] {
  const out: V3[] = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i]!;
    const b = points[(i + 1) % points.length]!;
    const da = depths[i]!;
    const db = depths[(i + 1) % points.length]!;
    if (da >= NEAR) out.push(a);
    if (da >= NEAR !== db >= NEAR) {
      const t = (NEAR - da) / (db - da);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
    }
  }
  return out;
}

/** The window's opening on screen: outside, only what overlaps it can show. */
function openingBox(shot: Shot, w: number, h: number) {
  const corners: V3[] = [
    [WINDOW.left, WINDOW.bottom, 0],
    [WINDOW.right, WINDOW.bottom, 0],
    [WINDOW.right, WINDOW.top, 0],
    [WINDOW.left, WINDOW.top, 0],
  ];
  const p = corners.map((c) => project(c, shot, w, h));
  return {
    x0: Math.min(...p.map((q) => q.x)),
    x1: Math.max(...p.map((q) => q.x)),
    y0: Math.min(...p.map((q) => q.y)),
    y1: Math.max(...p.map((q) => q.y)),
  };
}

const OUTSIDE = (s: Solid) => s.at[2] < -1;

function paint(
  solid: Solid,
  shot: Shot,
  w: number,
  h: number,
  opening: ReturnType<typeof openingBox>,
): Painted[] {
  const out: Painted[] = [];
  for (const face of facesOf(solid)) {
    // Only faces turned toward the camera.
    const toward = face.points[0]!;
    const view: V3 = [toward[0] - shot.eye[0], toward[1] - shot.eye[1], toward[2] - shot.eye[2]];
    if (view[0] * face.normal[0] + view[1] * face.normal[1] + view[2] * face.normal[2] >= 0) {
      continue;
    }
    const depths = face.points.map((p) => {
      const v: V3 = [p[0] - shot.eye[0], p[1] - shot.eye[1], p[2] - shot.eye[2]];
      return v[0] * shot.dir[0] + v[1] * shot.dir[1] + v[2] * shot.dir[2];
    });
    const clipped = clipNear(face.points, depths);
    if (clipped.length < 3) continue;
    const xy = clipped.map((p) => project(p, shot, w, h));
    const xs = xy.map((p) => p.x);
    const ys = xy.map((p) => p.y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    if (x1 < 0 || y1 < 0 || x0 > w || y0 > h) continue;
    if (
      OUTSIDE(solid) &&
      (x1 < opening.x0 || x0 > opening.x1 || y1 < opening.y0 || y0 > opening.y1)
    ) {
      continue; // behind the wall
    }
    // Twice the area, to drop faces too small to see.
    let area = 0;
    for (let i = 0; i < xy.length; i++) {
      const a = xy[i]!;
      const b = xy[(i + 1) % xy.length]!;
      area += a.x * b.y - b.x * a.y;
    }
    if (Math.abs(area) < 1) continue;
    const mean = depths.reduce((s, d) => s + d, 0) / depths.length;
    out.push({
      layer: solid.layer,
      depth: mean,
      d: `M${xy.map((p) => `${n(p.x)} ${n(p.y)}`).join('L')}Z`,
      fill: solid.part === 'screen' ? PALETTE.screen : tone(solid.colour, face.normal),
      ink: solid.ink !== false,
      opacity: solid.part === 'patch' ? (solid.glow ?? 0.4) : 1,
    });
  }
  return out;
}

/** The sky's gradient across the screen: its stops projected from the backdrop. */
function sky(shot: Shot, w: number, h: number): string {
  const ys = SKY_STOPS.map(([y]) => project([shot.eye[0], y, SKY_Z], shot, w, h).y);
  const top = Math.min(...ys);
  const bottom = Math.max(...ys);
  const span = bottom - top || 1;
  const stops = SKY_STOPS.map(
    ([, colour], i) =>
      `<stop offset="${((ys[i]! - top) / span).toFixed(3)}" stop-color="${colour}"/>`,
  )
    .reverse()
    .join('');
  return `<linearGradient id="sky" gradientUnits="userSpaceOnUse" x1="0" y1="${n(top)}" x2="0" y2="${n(bottom)}">${stops}</linearGradient>`;
}

/** The room as an SVG document, seen from the rest shot (or `shot`) on a `width` × `height` view. */
export function stillSvg(
  width: number = STILL.width,
  height: number = STILL.height,
  shot?: Shot,
): string {
  const view = shot ?? shotOf('rest', width / height);
  const opening = openingBox(view, width, height);
  const painted = SOLIDS.flatMap((s) => paint(s, view, width, height, opening)).sort(
    (a, b) => a.layer - b.layer || b.depth - a.depth,
  );
  const sun = project(SUN.at, view, width, height);
  const k = height / 2 / Math.tan((view.fov * Math.PI) / 360);
  const glare = ((sunSize(width, height) / SUN.distance) * k) / 2;
  const body = painted
    .map((p) => {
      const stroke = p.ink ? `stroke="${PALETTE.line}"` : `stroke="${p.fill}" stroke-width=".6"`;
      const opacity = p.opacity < 1 ? ` fill-opacity="${p.opacity}" stroke="none"` : ` ${stroke}`;
      return `<path d="${p.d}" fill="${p.fill}"${opacity}/>`;
    })
    .join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
<defs>
${sky(view, width, height)}
<radialGradient id="sun"><stop offset="0" stop-color="#fff"/><stop offset=".12" stop-color="#fffaf0"/><stop offset=".3" stop-color="#fff2d2" stop-opacity=".55"/><stop offset="1" stop-color="#fff2d2" stop-opacity="0"/></radialGradient>
</defs>
<rect width="${width}" height="${height}" fill="url(#sky)"/>
<circle cx="${n(sun.x)}" cy="${n(sun.y)}" r="${n(glare)}" fill="url(#sun)"/>
<g stroke-width="1.6" stroke-linejoin="round">
${body}
</g>
</svg>
`;
}
