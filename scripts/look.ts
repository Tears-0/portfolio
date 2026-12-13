/**
 * Pictures of the built descent at every rest point, to review art by eye.
 *
 *   npm run build && npm run look -- before     → shots/before/*.png and shots/before.png
 *   (change some art, build again)
 *   npm run look -- after --against=before      → also shots/after-vs-before.png, side by side
 *   npm run look -- desk --at=520,545,560       …at chosen moments (map vh) instead
 *   npm run look -- laptop --size=1366x650      …at another window size (default 1920x1080)
 *
 * shots/ is Git-ignored. Everything is drawn live, so run it on a machine with a graphics card.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Page } from 'playwright';
import { REST_POINTS, SCROLL_PACE, sceneAt } from '../src/scenes/registry.ts';
import { gpuArgs, needsBuild, option, serve } from './serve.ts';

needsBuild('descent.html');
const name = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'look';
const against = option('against');
const [width = 1920, height = 1080] = (option('size') ?? '1920x1080').split('x').map(Number);
const moments =
  option('at')
    ?.split(',')
    .map(Number)
    .filter((vh) => Number.isFinite(vh)) ?? REST_POINTS.map((r) => r.vh);
if (!/^[\w-]+$/.test(name) || (against !== undefined && !/^[\w-]+$/.test(against))) {
  console.error('Names are folders in shots/: letters, digits, - and _ only.');
  process.exit(1);
}

const folder = resolve('shots', name);
const fileAt = (vh: number) => `${String(vh).padStart(4, '0')}.png`;
const caption = (vh: number) =>
  `${vh} vh · ${REST_POINTS.find((r) => r.vh === vh)?.label ?? sceneAt(vh).title}`;

/** One big picture of many: a row per moment when comparing, or a grid. */
async function sheet(page: Page, sets: string[], out: string): Promise<void> {
  const shot = (set: string, file: string) =>
    `data:image/png;base64,${readFileSync(resolve('shots', set, file)).toString('base64')}`;
  // Only the moments every set has, so each row holds one moment.
  const files = readdirSync(folder).filter(
    (f) => f.endsWith('.png') && sets.every((set) => existsSync(resolve('shots', set, f))),
  );
  if (!files.length) return console.log(`No moment is in all of: ${sets.join(', ')}`);
  const figures = files.flatMap((file) =>
    sets.map(
      (set) =>
        `<figure><img src="${shot(set, file)}"><figcaption>${set} · ${caption(Number.parseInt(file, 10))}</figcaption></figure>`,
    ),
  );
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.setContent(
    `<style>
      body { display: grid; grid-template-columns: repeat(${sets.length > 1 ? sets.length : 3}, 1fr); gap: 12px; margin: 12px; background: #777; font: 15px sans-serif; }
      figure { margin: 0; background: #fff; } img { display: block; width: 100%; } figcaption { padding: 6px 10px; }
    </style>${figures.join('')}`,
  );
  await page.screenshot({ path: out, fullPage: true });
  console.log(`Wrote ${out}`);
}

const site = await serve();
const browser = await chromium.launch({ args: gpuArgs('high') });
try {
  const page = await browser.newPage({ viewport: { width, height } });
  const problems = new Set<string>();
  page.on('pageerror', (e) => problems.add(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.add(m.text()));
  await page.addInitScript(() => localStorage.setItem('four-eras:markers', 'off'));
  await page.goto(`${site.url}/descent`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(4000);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  for (const vh of moments) {
    await page.evaluate((y) => window.scrollTo(0, y), (vh / 100) * height * SCROLL_PACE);
    await page.waitForTimeout(1800);
    await page.screenshot({ path: join(folder, fileAt(vh)) });
  }
  console.log(`${moments.length} pictures in ${folder}`);
  const blank = await browser.newPage();
  await sheet(blank, [name], resolve('shots', `${name}.png`));
  if (against !== undefined)
    await sheet(blank, [against, name], resolve('shots', `${name}-vs-${against}.png`));
  if (problems.size) {
    console.error(`Page errors:\n  ${[...problems].join('\n  ')}`);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  site.close();
}
