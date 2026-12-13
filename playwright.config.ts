import { existsSync } from 'node:fs';
import { chromium, firefox, webkit } from 'playwright';
import { defineConfig } from 'playwright/test';

/**
 * Browser tests on the built site (dist/): `npm run build && npm run test:e2e`.
 *
 * Chromium always runs. Firefox and WebKit (Safari's engine) join in once they are installed:
 * `npx playwright install firefox webkit`.
 */
const PORT = 4329;
const engines = { chromium, firefox, webkit };
const installed = (Object.keys(engines) as (keyof typeof engines)[]).filter(
  (name) => name === 'chromium' || existsSync(engines[name].executablePath()),
);

export default defineConfig({
  testDir: 'tests/e2e',
  // Each test scrolls live 3D scenes: a few at a time, or they starve each other of the GPU.
  workers: 3,
  fullyParallel: true,
  timeout: 90_000,
  expect: { timeout: 8_000 },
  reporter: process.env.CI ? 'github' : 'list',
  outputDir: 'test-results',
  use: { baseURL: `http://127.0.0.1:${PORT}`, viewport: { width: 1440, height: 900 } },
  projects: installed.map((name) => ({
    name,
    use: {
      browserName: name,
      ...(name === 'chromium' && {
        launchOptions: {
          args: [
            '--enable-gpu',
            '--ignore-gpu-blocklist',
            ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []),
          ],
        },
      }),
    },
  })),
  webServer: {
    command: `npx astro preview --host 127.0.0.1 --port ${PORT}`,
    url: `http://127.0.0.1:${PORT}/resume`,
    reuseExistingServer: false,
  },
});
