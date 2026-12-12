import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  INNER,
  OUTER,
  chartRoutes,
  chartStars,
  closestPair,
  sectorSpan,
  starPosition,
  toolId,
  winkOut,
  type SectorInput,
  type Tier,
} from '../../src/scenes/act-2999/starmap';

// The real skills, read straight from the content file.
const groups: SectorInput[] = readFileSync('src/content/skills.yaml', 'utf8')
  .split(/^- id: /m)
  .slice(1)
  .map((g) => ({
    id: g.split('\n')[0]!.trim(),
    name: g.match(/^ {2}name: (.+)$/m)![1]!.trim(),
    tools: [...g.matchAll(/- name: '?(.+?)'?\n\s+tier: (\w+)(?:[\s\S]*?landmark: (true))?/g)].map(
      (m) => ({ name: m[1]!, tier: m[2] as Tier }),
    ),
  }));

describe('the star map', () => {
  it('charts one star per tool, each in its own sector’s wedge', () => {
    const { sectors, stars } = chartStars(groups);
    expect(stars.length).toBe(groups.reduce((n, g) => n + g.tools.length, 0));
    for (const star of stars) {
      const { from, to } = sectors[star.sector]!;
      expect(star.angle).toBeGreaterThan(from);
      expect(star.angle).toBeLessThan(to);
      expect(star.r).toBeGreaterThanOrEqual(INNER);
      expect(star.r).toBeLessThanOrEqual(OUTER);
    }
  });

  it('keeps every star apart, so no two buttons overlap', () => {
    expect(closestPair(chartStars(groups).stars)).toBeGreaterThan(0.1);
  });

  it('gives every tool a unique, stable id', () => {
    const ids = chartStars(groups).stars.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(toolId('Cloudflare (DNS, proxy, Workers)')).toBe('cloudflare-dns-proxy-workers');
    expect(toolId('GGUF · AWQ · GPTQ')).toBe('gguf-awq-gptq');
  });

  it('adds a star without moving any other', () => {
    const before = chartStars(groups).stars;
    const grown = groups.map((g, i) =>
      i === 0 ? { ...g, tools: [...g.tools, { name: 'JAX', tier: 'Familiar' as Tier }] } : g,
    );
    const after = chartStars(grown).stars;
    expect(after.length).toBe(before.length + 1);
    for (const star of before) {
      const same = after.find((s) => s.id === star.id)!;
      expect([same.x, same.y]).toEqual([star.x, star.y]);
    }
  });

  it('places a star from its id and sector alone', () => {
    expect(starPosition('pytorch', 0, 6)).toEqual(starPosition('pytorch', 0, 6));
    expect(starPosition('pytorch', 0, 6)).not.toEqual(starPosition('pytorch', 1, 6));
    const top = sectorSpan(0, 4);
    expect(top.from).toBeCloseTo(-Math.PI / 2);
    expect(top.to - top.from).toBeCloseTo(Math.PI / 2);
  });

  it('runs a route to every star, branching out from Sol within its sector', () => {
    const { stars } = chartStars(groups);
    const routes = chartRoutes(stars);
    expect(routes.length).toBe(stars.length);
    for (const route of routes) {
      const star = stars.find((s) => s.id === route.star)!;
      expect(route.to).toEqual([star.x, star.y]);
      expect(route.sector).toBe(star.sector);
      expect(Math.hypot(...route.from)).toBeLessThan(star.r + 1e-9);
    }
    // Each sector's nearest star leaves from Sol itself.
    for (let s = 0; s < groups.length; s++) {
      expect(routes.some((r) => r.sector === s && r.from[0] === 0 && r.from[1] === 0)).toBe(true);
    }
  });
});

describe('the contraction (Transition A)', () => {
  it('leaves everything lit at the start and nothing at the end', () => {
    for (const r of [INNER, 0.5, OUTER]) {
      expect(winkOut(r, 0)).toBe(1);
      expect(winkOut(r, 1)).toBe(0);
    }
  });

  it('darkens the rim first and the ring nearest Sol last', () => {
    for (const p of [0.2, 0.4, 0.6, 0.8]) {
      expect(winkOut(OUTER, p)).toBeLessThanOrEqual(winkOut(0.6, p));
      expect(winkOut(0.6, p)).toBeLessThanOrEqual(winkOut(INNER, p));
    }
    expect(winkOut(OUTER, 0.3)).toBeLessThan(0.5);
    expect(winkOut(INNER, 0.3)).toBe(1);
  });
});
