/**
 * The picture a shared link shows (Open Graph, 1200 × 630): the four eras as a strip from 2999
 * to 1999, cut from the built descent itself. Run it again whenever the art changes.
 *
 *   npm run build && npm run card   → public/card.jpg (then build again to publish it)
 */
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { SCROLL_PACE } from '../src/scenes/registry.ts';
import { gpuArgs, needsBuild, serve } from './serve.ts';

needsBuild('descent.html');
const [WIDTH, HEIGHT] = [1200, 630];
/** Each era: the moment to show, and where across the picture its quarter is cut (0–1). */
const ERAS = [
  { year: '2999', vh: 50, centre: 0.5 },
  { year: '2099', vh: 285, centre: 0.5 },
  { year: 'Now', vh: 545, centre: 0.45 },
  { year: '1999', vh: 780, centre: 0.02 }, // the cartridge rack, at the left edge
];
const out = resolve('public/card.jpg');

const site = await serve();
const browser = await chromium.launch({ args: gpuArgs('high') });
try {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
  await page.addInitScript(() => localStorage.setItem('four-eras:markers', 'off'));
  await page.goto(`${site.url}/descent?mode=descent`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(4000);
  // The art alone: no words, controls or gauge, which would be cut in half. (1999's grid and
  // rack are part of its page, so only its title goes.)
  await page.evaluate(() => {
    const css = new CSSStyleSheet();
    css.replaceSync(
      '.gauge, .layer-head, [data-scene]:not([data-scene=act-1999]) .beats { visibility: hidden !important }',
    );
    document.adoptedStyleSheets.push(css);
  });
  const pictures: string[] = [];
  for (const { vh } of ERAS) {
    await page.evaluate((y) => window.scrollTo(0, y), (vh / 100) * HEIGHT * SCROLL_PACE);
    await page.waitForTimeout(2000);
    pictures.push((await page.screenshot()).toString('base64'));
  }
  const card = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
  await card.setContent(
    `<style>
      body { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; height: 100vh; margin: 0; background: #05060a; }
      div { display: grid; align-content: end; padding: 22px; background-size: ${WIDTH}px ${HEIGHT}px; }
      span { justify-self: start; padding: 4px 12px; color: #fff; font: 600 30px 'Segoe UI', system-ui, sans-serif; background: rgb(5 6 10 / 82%); border-radius: 8px; }
    </style>${ERAS.map(
      ({ year, centre }, i) =>
        `<div style="background-image: url(data:image/png;base64,${pictures[i]}); background-position: ${centre * 100}% 0"><span>${year}</span></div>`,
    ).join('')}`,
  );
  await card.screenshot({ path: out, type: 'jpeg', quality: 86 });
  console.log(`Wrote ${out} (${Math.round(statSync(out).size / 1024)} KB)`);
} finally {
  await browser.close();
  site.close();
}
