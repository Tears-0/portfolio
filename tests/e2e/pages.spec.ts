import { readdirSync } from 'node:fs';
import { expect, test } from 'playwright/test';
import { RESUME_FILE } from '../../src/lib/resume-file';
import { audit } from './helpers';

const studies = readdirSync('dist/projects')
  .filter((f) => f.endsWith('.html'))
  .map((f) => `/projects/${f.replace('.html', '')}`);
const PAGES = ['/', '/resume', '/colophon', '/lost-in-time', ...studies];

for (const path of PAGES)
  test(`${path} reads well on a phone`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width: 360, height: 780 });
    const answer = await page.goto(path);
    expect(answer!.status()).toBe(path === '/lost-in-time' ? 404 : 200);
    expect(await audit(page)).toEqual([]);
    await expect(page.locator('h1')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    expect(errors).toEqual([]);
  });

test('the resume downloads as a PDF, named after its owner', async ({ page }) => {
  await page.goto('/resume');
  const waiting = page.waitForEvent('download');
  await page.locator(`a[href="/${RESUME_FILE}"]`).first().click();
  expect((await waiting).suggestedFilename()).toBe(RESUME_FILE);
});

test('every link inside the site leads somewhere', async ({ page, request }) => {
  const links = new Set<string>();
  for (const path of ['/', '/resume', '/colophon', '/descent', ...studies]) {
    await page.goto(path);
    for (const href of await page
      .locator('a[href^="/"]')
      .evaluateAll((all) => all.map((a) => a.getAttribute('href')!)))
      links.add(href.split('#')[0]!);
  }
  for (const href of links) expect((await request.get(href)).status(), href).toBe(200);
});
