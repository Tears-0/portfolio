/**
 * The star map (Act I · 2999): one sector per skill group and one star per tool, round Sol at
 * the centre. Everything here is a pure function of the data, so the build, the canvas and the
 * tests agree, and adding a tool to skills.yaml adds a star without moving any other: a star's
 * place depends only on its own name and its sector.
 *
 * Map units: Sol at (0, 0), the outermost star inside radius 1, y pointing down the screen.
 */

export type Tier = 'Daily' | 'Comfortable' | 'Familiar';

export interface ToolInput {
  name: string;
  tier: Tier;
  landmark?: boolean;
}

export interface SectorInput {
  id: string;
  name: string;
  tools: readonly ToolInput[];
}

export interface Sector {
  id: string;
  name: string;
  index: number;
  /** The wedge's edges and middle, in radians (0 points right, angles turn clockwise). */
  from: number;
  to: number;
  mid: number;
}

export interface Star {
  id: string;
  name: string;
  tier: Tier;
  landmark: boolean;
  sector: number;
  x: number;
  y: number;
  /** Distance from Sol (map units) and direction (radians). */
  r: number;
  angle: number;
  /** Size and brightness, 0–1, from the tier. */
  size: number;
}

export interface Route {
  sector: number;
  from: readonly [number, number];
  to: readonly [number, number];
  /** The star the route reaches: it winks out with that star. */
  star: string;
}

/**
 * Varies the hash. Changing it reshuffles every star at once: 482 spreads today's 27 tools
 * widest (no two closer than 0.12). Keep it unless a new tool lands on another star.
 */
export const SALT = 482;
/** Stars sit between these radii, so none crowds Sol and none crosses the sector labels. */
export const INNER = 0.26;
export const OUTER = 0.92;
/** The share of each wedge kept clear at each side, so sectors read apart. */
export const EDGE = 0.12;
/** Territory rings: how far humanity reached. */
export const RINGS: readonly number[] = [0.38, 0.66, 0.94];
/** A star's size and brightness by tier. */
export const TIER_SIZE: Readonly<Record<Tier, number>> = {
  Daily: 1,
  Comfortable: 0.72,
  Familiar: 0.5,
};
/** The first sector starts at the top of the map. */
const START = -Math.PI / 2;

/** "Cloudflare (DNS, proxy, Workers)" → "cloudflare-dns-proxy-workers". */
export const toolId = (name: string): string =>
  name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** FNV-1a, 32 bits: a small, stable hash of `text`, varied by `salt`. */
export function hash32(text: string, salt = 0): number {
  let h = (0x811c9dc5 ^ salt) >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  // A final mix, so near-identical names land far apart.
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d) >>> 0;
  h ^= h >>> 12;
  return h >>> 0;
}

/** A hash as a number in [0, 1). */
export const unit = (h: number): number => h / 4294967296;

export function sectorSpan(
  index: number,
  count: number,
): { from: number; to: number; mid: number } {
  const width = (Math.PI * 2) / Math.max(1, count);
  const from = START + index * width;
  return { from, to: from + width, mid: from + width / 2 };
}

/** Where a tool's star sits: from its id and its sector alone. */
export function starPosition(
  id: string,
  sector: number,
  sectors: number,
): { x: number; y: number; r: number; angle: number } {
  const { from, to } = sectorSpan(sector, sectors);
  const a = unit(hash32(id, SALT));
  const b = unit(hash32(id, SALT + 1));
  const angle = from + (to - from) * (EDGE + (1 - 2 * EDGE) * a);
  // The square root spreads stars evenly over the wedge's area rather than bunching at Sol.
  const r = INNER + (OUTER - INNER) * Math.sqrt(b);
  return { x: r * Math.cos(angle), y: r * Math.sin(angle), r, angle };
}

/** Every sector and star, in data order. */
export function chartStars(groups: readonly SectorInput[]): { sectors: Sector[]; stars: Star[] } {
  const sectors = groups.map((g, index) => ({
    id: g.id,
    name: g.name,
    index,
    ...sectorSpan(index, groups.length),
  }));
  const stars = groups.flatMap((g, sector) =>
    g.tools.map((tool) => {
      const id = toolId(tool.name);
      return {
        id,
        name: tool.name,
        tier: tool.tier,
        landmark: tool.landmark ?? false,
        sector,
        size: TIER_SIZE[tool.tier],
        ...starPosition(id, sector, groups.length),
      };
    }),
  );
  return { sectors, stars };
}

/**
 * The routes out from Sol: in each sector, stars join nearest-first, each to the nearest of Sol
 * and the stars already joined, so the routes branch outward like a colonisation front.
 */
export function chartRoutes(stars: readonly Star[]): Route[] {
  const routes: Route[] = [];
  const bySector = new Map<number, Star[]>();
  for (const star of stars) bySector.set(star.sector, [...(bySector.get(star.sector) ?? []), star]);
  for (const [sector, list] of bySector) {
    const joined: (readonly [number, number])[] = [[0, 0]];
    for (const star of [...list].sort((a, b) => a.r - b.r || a.id.localeCompare(b.id))) {
      let best = joined[0]!;
      let bestD = Infinity;
      for (const p of joined) {
        const d = Math.hypot(p[0] - star.x, p[1] - star.y);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      const at = [star.x, star.y] as const;
      routes.push({ sector, from: best, to: at, star: star.id });
      joined.push(at);
    }
  }
  return routes;
}

/** The closest two stars come, in map units (the tests keep it comfortably apart). */
export function closestPair(stars: readonly Star[]): number {
  let best = Infinity;
  for (let i = 0; i < stars.length; i++) {
    for (let j = i + 1; j < stars.length; j++) {
      best = Math.min(best, Math.hypot(stars[i]!.x - stars[j]!.x, stars[i]!.y - stars[j]!.y));
    }
  }
  return best;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const smooth = (n: number) => {
  const t = clamp01(n);
  return t * t * (3 - 2 * t);
};

/**
 * Transition A: how lit something at radius `r` still is when the contraction is `progress`
 * (0–1) of the way to Sol. The rim goes dark first and the ring nearest Sol last.
 */
export function winkOut(r: number, progress: number): number {
  const turn = 1 - clamp01((r - INNER * 0.5) / (1 - INNER * 0.5)); // 0 at the rim, ~1 near Sol
  const start = turn * 0.8;
  return 1 - smooth((progress - start) / 0.2);
}
