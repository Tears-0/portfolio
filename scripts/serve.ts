/** What the scripts that open the built site in a browser share: a small static server for it. */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, resolve, sep } from 'node:path';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.glb': 'model/gltf-binary',
};

/** Serves `folder` on a free port of this machine only: /resume → resume.html. */
export async function serve(folder = 'dist'): Promise<{ url: string; close: () => void }> {
  const root = resolve(folder);
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
    let file = join(root, path);
    if (!file.startsWith(root + sep) && file !== root) return void res.writeHead(403).end();
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    else if (!extname(file)) file += '.html';
    if (!existsSync(file)) return void res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(res);
  });
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}`, close: () => server.close() };
}

/** Stops the script with a clear message when the page it needs has not been built. */
export function needsBuild(page: string, folder = 'dist'): void {
  if (existsSync(join(resolve(folder), page))) return;
  console.error(`${folder}/${page} is missing: run \`npm run build\` first.`);
  process.exit(1);
}

/** `--name=value` from the command line: its value, '' for a bare `--name`, or undefined. */
export function option(name: string): string | undefined {
  const found = process.argv.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  return found === undefined ? undefined : found.slice(name.length + 3);
}

/** Chromium with a real graphics card: the slower one where there are two, unless told. */
export const gpuArgs = (gpu = 'low'): string[] => [
  '--enable-gpu',
  '--ignore-gpu-blocklist',
  ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []),
  gpu === 'high' ? '--force_high_performance_gpu' : '--force_low_power_gpu',
];
