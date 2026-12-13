import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

/**
 * A font's credit, read at build time from its installed Fontsource package (metadata.json),
 * so the colophon's names, licences and copyright lines always match what the site serves.
 */
export interface FontCredit {
  family: string;
  licence: string;
  licenceUrl: string;
  attribution: string;
}

const require = createRequire(import.meta.url);

/** The notice and licence an installed package ships with, in full (the build runs at the root). */
export const licenceText = (pkg: string): string =>
  readFileSync(join('node_modules', pkg, 'LICENSE'), 'utf8').trim();

export function fontCredit(pkg: string): FontCredit {
  const root = dirname(require.resolve(`${pkg}/package.json`));
  const meta = JSON.parse(readFileSync(join(root, 'metadata.json'), 'utf8')) as {
    family: string;
    license: { type: string; url: string; attribution: string };
  };
  // Some attributions repeat the notice once per font file; the first sentence is the credit.
  const attribution = meta.license.attribution.split(/\s+\S+\.ttf:/)[0]!.trim();
  return {
    family: meta.family,
    licence: meta.license.type
      .replace('OFL-1.1', 'SIL Open Font License 1.1')
      .replace('Apache-2.0', 'Apache 2.0'),
    licenceUrl: meta.license.url,
    attribution,
  };
}
