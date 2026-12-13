import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

/** Blender itself: BLENDER_EXE, else the newest one installed, else whatever is on the path. */
function findBlender(): string {
  if (process.env.BLENDER_EXE) return process.env.BLENDER_EXE;
  const home = 'C:/Program Files/Blender Foundation';
  if (existsSync(home)) {
    const newest = readdirSync(home).sort().at(-1);
    const exe = newest && join(home, newest, 'blender.exe');
    if (exe && existsSync(exe)) return exe;
  }
  return 'blender';
}

/**
 * Runs one of scripts/models/*.py in Blender, which writes into an empty folder; `read` takes what
 * it made from there, and then the folder goes. `--blend=<file>` on our own command line also
 * keeps the scene, to look at in Blender.
 */
export async function runBlender<T>(
  script: string,
  output: (folder: string) => string,
  read: (folder: string) => Promise<T>,
): Promise<T> {
  const folder = mkdtempSync(join(tmpdir(), 'models-'));
  const blend = process.argv.find((a) => a.startsWith('--blend='))?.slice(8);
  try {
    const args = ['-b', '--factory-startup', '--python-exit-code', '1', '-P', resolve(script)];
    execFileSync(
      findBlender(),
      [...args, '--', output(folder), ...(blend ? [resolve(blend)] : [])],
      { stdio: ['ignore', 'ignore', 'inherit'] },
    );
    return await read(folder);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
