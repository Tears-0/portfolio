/**
 * Builds the hologram Earth's data (src/data/atlas.json) from Natural Earth's 1:110m land in
 * vendor/natural-earth/ (public domain; downloaded 10 Dec 2026 with the owner's OK; see the
 * README there). Run it again only if that file changes: `npm run atlas`.
 *
 *   node scripts/build-atlas.ts [land.geojson]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { buildAtlas } from './atlas-data.ts';

const [landPath = 'vendor/natural-earth/land/ne_110m_land.geojson'] = process.argv.slice(2);
const OUT = 'src/data/atlas.json';

// JSON.parse only: the file is data, never code.
const atlas = buildAtlas(JSON.parse(readFileSync(landPath, 'utf8')) as unknown);
const text = JSON.stringify(atlas);
writeFileSync(OUT, `${text}\n`);
const points = atlas.land.reduce((n, r) => n + r.length / 2, 0);
console.log(
  `Wrote ${OUT}: ${atlas.land.length} rings, ${points} points, ${(text.length / 1024).toFixed(1)} KB`,
);
