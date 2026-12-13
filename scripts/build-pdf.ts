/**
 * Prints /resume to an A4 PDF with Playwright's Chromium.
 *
 *   npm run build && npm run pdf   → dist/Chong-Chi-Yang-Resume.pdf (deployed with the site)
 *   npm run pdf:private            → private/Chong-Chi-Yang-Resume-private.pdf, with the
 *                                    RESUME_PHONE from .env; Git-ignored and never deployed
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { PRIVATE_RESUME_FILE, RESUME_FILE } from '../src/lib/resume-file.ts';
import { needsBuild, serve } from './serve.ts';

const isPrivate = process.env.PRIVATE === '1' || process.argv.includes('--private');
const root = resolve(isPrivate ? 'private/dist' : 'dist');
const outFile = isPrivate ? resolve('private', PRIVATE_RESUME_FILE) : join(root, RESUME_FILE);

if (isPrivate) {
  try {
    process.loadEnvFile('.env');
  } catch {
    // No .env: the build below stops with a clear message.
  }
  if (!process.env.RESUME_PHONE) {
    console.error('Set RESUME_PHONE in .env (Git-ignored) to build the private resume.');
    process.exit(1);
  }
  mkdirSync('private', { recursive: true });
  const build = spawnSync('npx', ['astro', 'build', '--outDir', root], {
    stdio: 'inherit',
    shell: true,
    env: { ...process.env, PRIVATE: '1' },
  });
  if (build.status !== 0) process.exit(build.status ?? 1);
} else {
  needsBuild('resume.html');
}

const site = await serve(root);
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(`${site.url}/resume`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.emulateMedia({ media: 'print' });
  await page.pdf({
    path: outFile,
    format: 'A4',
    preferCSSPageSize: true,
    printBackground: false,
    tagged: true,
  });
  console.log(`Wrote ${outFile} (${Math.round(statSync(outFile).size / 1024)} KB)`);
} finally {
  await browser.close();
  site.close();
}
