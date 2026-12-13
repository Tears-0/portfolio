/**
 * The full-descent frame trace (spec, quality bar: no frame over 33 ms on the reference laptop).
 * Scrolls the built descent from top to bottom and back in headless Chromium, the way a wheel
 * does, and reports every frame's length by scene.
 *
 *   npm run build && npm run trace          1080p, 60 Hz, integrated graphics
 *   npm run trace -- --cpu=2                …with the processor slowed to half speed
 *   npm run trace -- --gpu=high             …on the fast graphics card, where there is one
 *   npm run trace -- --seconds=30           …scrolling each way in 30 s (default 45)
 *   npm run trace -- --cold                 …starting at once, while scenes are still loading
 *   npm run trace -- --from=440 --to=700  …over part of the descent only, in map vh
 *   npm run trace -- --record=<file>        …also saving a trace to open in Chrome's DevTools
 *   npm run trace -- --control              …of an empty page instead: this machine's own noise
 *
 * It measures what the page presents, so script, style, layout, paint and the GPU all count. A
 * headless run on a desktop is close to the reference laptop, not a replacement for it. For
 * pictures instead of times: `npm run look` (look.ts).
 */
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { BUDGET_MS, byScene, frameStats } from '../src/engine/frames.ts';
import { SCROLL_PACE, TOTAL_VH, sceneAt } from '../src/scenes/registry.ts';
import { gpuArgs, needsBuild, option, serve } from './serve.ts';

const gpu = option('gpu') ?? 'low';
const cpu = Number(option('cpu') ?? 1);
const seconds = Number(option('seconds') ?? 45);
const cold = option('cold') !== undefined;
const record = option('record');
const control = option('control') !== undefined;
const from = Number(option('from') ?? 0);
const to = Number(option('to') ?? TOTAL_VH);

needsBuild('descent.html');
const site = await serve();
const browser = await chromium.launch({ args: gpuArgs(gpu) });

interface Sample {
  at: number; // ms
  y: number; // px of scroll
}
interface Long {
  at: number;
  ms: number;
  render: number;
  scripts: string[];
}

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  // The scroll markers are a tuning aid, not part of the site: off for the trace.
  await page.addInitScript(() => localStorage.setItem('four-eras:markers', 'off'));
  const cdp = await page.context().newCDPSession(page);
  await page.goto(`${site.url}/descent`, { waitUntil: cold ? 'load' : 'networkidle' });
  if (!cold) await page.waitForTimeout(4000);
  if (control)
    await page.evaluate(
      (height) => {
        document.body.replaceChildren();
        document.body.style.height = `${height}px`;
      },
      (TOTAL_VH / 100 + 1) * 1080 * SCROLL_PACE,
    );
  if (from > 0) {
    await page.evaluate((y) => window.scrollTo(0, y), (from / 100) * 1080 * SCROLL_PACE);
    await page.waitForTimeout(3000);
  }
  if (cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  const card = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    const name = info ? String(gl!.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'no WebGL';
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return name.match(/ANGLE \([^,]+, ([^(]+(?:\(R\))?[^(]*)/)?.[1]?.trim() ?? name;
  });

  console.log(
    `1920 × 1080 on ${card}${cpu > 1 ? `, processor at 1/${cpu}` : ''}, ${seconds} s each way${cold ? ', from a cold start' : ''}`,
  );
  await page.evaluate(
    (marks) => {
      const samples: { at: number; y: number }[] = [];
      const long: { at: number; ms: number; render: number; scripts: string[] }[] = [];
      Object.assign(window, { __trace: { samples, long } });
      const tick = (at: number) => {
        samples.push({ at, y: window.scrollY });
        // Where the visitor is, for reading the recorded trace.
        if (marks)
          performance.mark(`vh ${((window.scrollY / innerHeight / marks) * 100).toFixed(1)}`);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      type Loaf = PerformanceEntry & {
        renderStart: number;
        scripts: {
          duration: number;
          sourceURL: string;
          sourceFunctionName: string;
          invoker: string;
        }[];
      };
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as Loaf[])
          long.push({
            at: entry.startTime,
            ms: entry.duration,
            render: entry.startTime + entry.duration - entry.renderStart,
            scripts: entry.scripts.map(
              (s) =>
                `${Math.round(s.duration)} ms ${s.sourceURL.split('/').pop()} ${s.sourceFunctionName || s.invoker}`,
            ),
          });
      }).observe({ type: 'long-animation-frame' });
    },
    record ? SCROLL_PACE : 0,
  );
  const distance = ((to - from) / 100) * 1080 * SCROLL_PACE;
  // Real wheel input at a steady speed, so the browser scrolls the way it does for a visitor.
  const TICK = 1000 / 60;
  if (record)
    await browser.startTracing(page, {
      path: resolve(record),
      categories: [
        'devtools.timeline',
        'disabled-by-default-devtools.timeline',
        'blink.user_timing',
        'toplevel',
        'cc',
        'gpu',
        'viz',
        'disabled-by-default-gpu.service',
        'gpu.angle',
        'disabled-by-default-skia.shaders',
      ],
    });
  for (const direction of [1, -1]) {
    const started = performance.now();
    let sent = 0;
    while (sent < distance) {
      const due = Math.min(distance, (distance * (performance.now() - started)) / (seconds * 1000));
      if (due - sent >= 1 || due === distance) {
        await cdp.send('Input.dispatchMouseEvent', {
          type: 'mouseWheel',
          x: 900,
          y: 20,
          deltaX: 0,
          deltaY: direction * (due - sent),
        });
        sent = due;
      }
      await new Promise((r) => setTimeout(r, TICK / 2));
    }
    await page.waitForTimeout(600);
  }
  if (record) await browser.stopTracing();
  const { samples, long } = await page.evaluate(
    () => (window as unknown as { __trace: { samples: Sample[]; long: Long[] } }).__trace,
  );
  const toVh = (y: number) => (y / 1080 / SCROLL_PACE) * 100;
  // The way down ends where the scroll is furthest (a stalled frame has not moved at all).
  const turned = samples.reduce((far, s) => (s.y > far.y ? s : far)).at;
  const frames = samples.slice(1).map((s, i) => ({
    at: s.at,
    ms: s.at - samples[i]!.at,
    vh: toVh(s.y),
    down: s.at <= turned,
  }));
  const durations = frames.map((f) => f.ms);
  const s = frameStats(durations);
  const row = (name: string, t: ReturnType<typeof frameStats>) =>
    `${name.padEnd(13)}${String(t.frames).padStart(6)} frames  p95 ${t.p95.toFixed(1).padStart(5)}  worst ${t.worst.toFixed(1).padStart(6)}  over ${BUDGET_MS} ms: ${t.over}`;
  console.log(row('all', s), `  ${s.fps} fps`);
  const labels = frames.map((f) => sceneAt(f.vh).id);
  for (const { scene, stats } of byScene(durations, labels)) console.log(row(scene, stats));
  const worst = [...frames].filter((f) => f.ms > 20).sort((a, b) => b.ms - a.ms);
  if (worst.length) console.log(`\nSlow frames (over 20 ms): ${worst.length}. The worst:`);
  for (const f of worst.slice(0, 16)) {
    const why = long.find((l) => l.at <= f.at && l.at + l.ms >= f.at - f.ms - 2);
    console.log(
      `  ${f.ms.toFixed(1).padStart(6)} ms at ${f.vh.toFixed(0).padStart(4)} vh ${f.down ? '↓' : '↑'}  ${why ? `${why.scripts.slice(0, 3).join(' · ') || 'no script'}; render ${why.render.toFixed(0)} ms` : ''}`,
    );
  }
  if (s.over > 0) process.exitCode = 1;
  if (problems.length) console.log(`\nPage errors:\n  ${[...new Set(problems)].join('\n  ')}`);
} finally {
  await browser.close();
  site.close();
}
