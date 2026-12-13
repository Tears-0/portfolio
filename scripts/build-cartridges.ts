/**
 * Renders Act IV's cartridge, bay and deck in Blender (scripts/models/cartridges.py) into the
 * pictures the page uses (src/scenes/act-1999/act-1999.css).
 *
 *   npm run models:cartridges                        BLENDER_EXE names Blender if it is not found
 *   npm run models:cartridges -- --blend=<file>      also keeps the scenes, as <file>-cart.blend…
 */
import { copyFileSync, mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { runBlender } from './blender.ts';

const OUT = 'src/assets/art/1999';

mkdirSync(OUT, { recursive: true });
await runBlender(
  'scripts/models/cartridges.py',
  (folder) => folder,
  async (folder) => {
    for (const what of ['cart', 'bay', 'deck']) {
      const file = join(OUT, `${what}.webp`);
      copyFileSync(join(folder, `${what}.webp`), file);
      console.log(`  ${file}: ${(statSync(file).size / 1024).toFixed(1)} KB`);
    }
  },
);
