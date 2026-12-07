import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { basedFact, identityFacts } from '../../src/lib/identity';

describe('the identity facts', () => {
  it('writes the location as a short fact', () => {
    expect(basedFact('Johor, Malaysia (UTC+8)')).toBe('Johor, Malaysia · UTC+8');
    expect(basedFact('Johor, Malaysia')).toBe('Johor, Malaysia');
  });

  it('reads Now, Next, Focus and Based in that order', () => {
    const facts = identityFacts({
      role: { role: 'Full Stack Developer', organisation: 'BizPal by Simplify' },
      next: { title: 'PhD at Monash University Malaysia', lines: ['From early 2028 (planned)'] },
      focus: { title: 'Deep learning research' },
      location: 'Johor, Malaysia (UTC+8)',
    });
    expect(facts).toEqual([
      { label: 'Now', value: 'Full Stack Developer, BizPal by Simplify' },
      { label: 'Next', value: 'PhD at Monash University Malaysia, from early 2028 (planned)' },
      { label: 'Focus', value: 'Deep learning research' },
      { label: 'Based', value: 'Johor, Malaysia · UTC+8' },
    ]);
  });

  it('leaves out what it has no record for', () => {
    const facts = identityFacts({ next: { title: 'PhD', lines: [] }, location: 'Johor' });
    expect(facts.map((f) => f.label)).toEqual(['Next', 'Based']);
    expect(facts[0]!.value).toBe('PhD');
  });
});

describe("Act II's windows (next.yaml)", () => {
  const yaml = readFileSync('src/content/next.yaml', 'utf8');
  const ids = [...yaml.matchAll(/^- id: (\S+)$/gm)].map((m) => m[1]);

  it('joins two windows that exist with the 2028 path', () => {
    const from = yaml.match(/^\s+from: (\S+)$/m)?.[1];
    const to = yaml.match(/^\s+to: (\S+)$/m)?.[1];
    expect(ids).toContain(from);
    expect(ids).toContain(to);
    expect(yaml).toMatch(/label: '2028'/);
  });

  it('pins every place inside Malaysia, a city or a campus, never a home', () => {
    const places = [...yaml.matchAll(/lat: ([\d.]+), lon: ([\d.]+)/g)].map((m) => [
      Number(m[1]),
      Number(m[2]),
    ]);
    expect(places.length).toBeGreaterThanOrEqual(3);
    for (const [lat, lon] of places) {
      expect(lat).toBeGreaterThan(0.8);
      expect(lat).toBeLessThan(7.5);
      expect(lon).toBeGreaterThan(99.5);
      expect(lon).toBeLessThan(119.5);
    }
  });
});
