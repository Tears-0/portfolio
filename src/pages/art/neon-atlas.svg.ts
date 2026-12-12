import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import atlasData from '../../data/atlas.json';
import { getNextWindows } from '../../lib/content';
import { decodeGeography, toUnit, type Atlas, type Lines } from '../../scenes/cosmos/atlas';
import { TILT, WINDOW_SPIN, leap, orient, type V3 } from '../../scenes/cosmos/globe';

/**
 * The still hologram Earth, built with the site: the same coast, graticule, anchors and 2028
 * path as the canvas draws in Act II, turned to face Malaysia as it does while the windows are
 * open. It is the stacked page's globe and the descent's where a 2D canvas cannot run, so it
 * stays a plain file (fetched only when shown), not markup in every page.
 */

const SIZE = 480;
const R = 200;
const C = SIZE / 2;

const geo = decodeGeography(atlasData as Atlas);
const at = (p: V3) => orient(p, WINDOW_SPIN, TILT);
const xy = (v: V3): [number, number] => [C + v[0] * R, C - v[1] * R];
const n = (v: number) => (Math.round(v * 10) / 10).toString();

/** The lines' near (or far) halves as path data, in relative steps to keep the file small. */
function trace(lines: Lines, near: boolean): string {
  const { points, starts } = lines;
  let d = '';
  for (let l = 0; l + 1 < starts.length; l++) {
    let pen: [number, number] | null = null;
    let prev: { v: V3 } | null = null;
    for (let i = starts[l]!; i < starts[l + 1]!; i++) {
      const v = at([points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!]);
      if (prev && prev.v[2] + v[2] > 0 === near) {
        const [x, y] = xy(v);
        if (!pen) {
          const [px, py] = xy(prev.v);
          d += `M${n(px)} ${n(py)}`;
          pen = [Math.round(px * 10) / 10, Math.round(py * 10) / 10];
        }
        const rx = Math.round(x * 10) / 10;
        const ry = Math.round(y * 10) / 10;
        d += `l${n(rx - pen[0])} ${n(ry - pen[1])}`;
        pen = [rx, ry];
      } else pen = null;
      prev = { v };
    }
  }
  return d;
}

export const GET: APIRoute = async () => {
  const [windows, entries] = await Promise.all([getNextWindows(), getCollection('next')]);
  const places = windows.flatMap((w) => (w.place ? [{ id: w.id, ...w.place }] : []));
  const route = entries.find((e) => e.data.kind === 'path')?.data;
  const from = route?.kind === 'path' ? places.find((p) => p.id === route.from) : undefined;
  const to = route?.kind === 'path' ? places.find((p) => p.id === route.to) : undefined;

  const anchors = places
    .map((p) => xy(at(toUnit(p.lat, p.lon))))
    .map(([x, y]) => `<circle cx="${n(x)}" cy="${n(y)}" r="3.2"/>`)
    .join('');
  const screen = (p: { lat: number; lon: number }) => {
    const [x, y] = xy(at(toUnit(p.lat, p.lon)));
    return { x, y };
  };
  const arc =
    from && to
      ? leap(screen(from), screen(to), R)
          .points.map(([x, y], i) => `${i ? 'L' : 'M'}${n(x)} ${n(y)}`)
          .join('')
      : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" width="${SIZE}" height="${SIZE}">
<defs>
<radialGradient id="b"><stop offset="0" stop-color="#3df2ff" stop-opacity=".05"/><stop offset=".8" stop-color="#ff3df0" stop-opacity=".07"/><stop offset="1" stop-color="#ff3df0" stop-opacity=".18"/></radialGradient>
<radialGradient id="g"><stop offset=".8" stop-color="#ff3df0" stop-opacity="0"/><stop offset=".87" stop-color="#ff3df0" stop-opacity=".35"/><stop offset="1" stop-color="#ff3df0" stop-opacity="0"/></radialGradient>
</defs>
<circle cx="${C}" cy="${C}" r="${R * 1.1}" fill="url(#g)"/>
<circle cx="${C}" cy="${C}" r="${R}" fill="url(#b)"/>
<g fill="none" stroke-linejoin="round" stroke-linecap="round">
<path d="${trace(geo.graticule, true)}" stroke="#3df2ff" stroke-opacity=".4"/>
<path d="${trace(geo.coast, true)}" stroke="#ff3df0" stroke-width="1.4"/>
${arc ? `<path d="${arc}" stroke="#3df2ff" stroke-width="1.8"/>` : ''}
</g>
<g fill="#9ff8ff">${anchors}</g>
</svg>
`;
  return new Response(svg, { headers: { 'Content-Type': 'image/svg+xml' } });
};
