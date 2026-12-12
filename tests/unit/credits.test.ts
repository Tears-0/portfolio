import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fontCredit } from '../../src/lib/fonts';

const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};
const installed = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).filter((n) =>
  n.startsWith('@fontsource'),
);
const register = readFileSync('src/content/colophon.yaml', 'utf8');
const credited = [...register.matchAll(/package: '(@fontsource[^']+)'/g)].map((m) => m[1]!);

describe('the licence register', () => {
  it('credits every font the site installs', () => {
    expect(installed.length).toBeGreaterThanOrEqual(7);
    for (const name of installed) expect(credited, name).toContain(name);
  });

  it('credits nothing that is not installed', () => {
    for (const name of credited) expect(installed, name).toContain(name);
  });

  it('reads each font’s licence and copyright line from its own package', () => {
    const vt = fontCredit('@fontsource/vt323');
    expect(vt.family).toBe('VT323');
    expect(vt.licence).toBe('SIL Open Font License 1.1');
    expect(vt.attribution).toMatch(/Copyright/);
    expect(fontCredit('@fontsource-variable/pixelify-sans').licence).toBe(
      'SIL Open Font License 1.1',
    );
    // A notice repeated per font file is trimmed to its first statement.
    expect(fontCredit('@fontsource-variable/inter').attribution).not.toMatch(/\.ttf:/);
  });
});
