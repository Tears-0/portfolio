import { hairline } from '../../engine/hairline';
import { RINGS, OUTER, hash32, unit, winkOut, type Route, type Star } from '../act-2999/starmap';
import { twinkle } from '../prologue/spark3d';
import { decodeGeography, type Geography, type Position } from './atlas';
import { glareSprite } from './glare';
import { ARRIVAL_SPIN, TILT } from './globe';
import { createHologram, type GlobeView, type Places } from './hologram';
import { createNoon, type NoonView } from './noon';
import { planetSprite } from './planet';
import {
  COUNTS,
  STAR_COLOURS,
  SWEEP,
  bandY,
  driftOffset,
  seeded,
  skyField,
  type SkyField,
} from './sky';
import { SOL_SIZE } from './views';
import {
  EARTH,
  EARTH_RADIUS,
  ORBITS,
  PLANET_ANGLES,
  START,
  diveCamera,
  earthPosition,
  globeFrame,
  mapFrame,
  orbitPoint,
  project,
  sunOnPlanet,
  tiltPoint,
} from './system';

/**
 * The 2D cosmos: the one canvas behind Act I, Transition A, Act II and Transition B, drawing
 * the night sky, Sol, the star map, the dive through the solar system, the planet and the
 * hologram Earth (hologram.ts), and Transition B's white, noon sun and room (noon.ts). Scenes
 * describe what to show (CosmosView, from views.ts); this draws it.
 */

/** Sol, the home star (--sol). */
export const SOL = '#ffd27a';
/** 2D canvases are filled every frame: a lower cap than the 3D canvas keeps that cheap. */
export const MAX_DPR_2D = 1.25;

export interface MapView {
  /** The tilt back into the map, radians (0 is flat, facing the viewer). */
  tilt: number;
  /** The map's scale: below 1 as it pulls out. */
  pull: number;
  alpha: number;
  rings: number;
  /** 0–1: how far the routes have drawn out from Sol. */
  routes: number;
  /** 0–1: how far the contraction has gone (Transition A); 0 in Act I. */
  wink: number;
}

export interface CosmosView {
  seconds: number;
  /** The sky's opacity, 0–1, and its vertical parallax in CSS px (the nearest depth's). */
  sky: number;
  lift: number;
  sol?: { x: number; y: number; size: number; alpha: number };
  map?: MapView;
  /** 0–1 through the dive; it places Sol itself. */
  dive?: number;
  /** The planet at the dive's end: the scan's progress (0 real, 1 hologram) and its turn. */
  earth?: { scan: number; spin: number };
  vignette: number;
  /** 0–1: the 2099 night (Act II's background) laid over the 2999 one. */
  ground?: number;
  /** Act II's hologram Earth, and Transition B's push into it. */
  globe?: GlobeView;
  /** Transition B from the white on. */
  noon?: NoonView;
  /** Nothing in this frame moves with time (Transition B past the white): drawn once. */
  still?: boolean;
}

export interface Chart {
  stars: readonly Star[];
  routes: readonly Route[];
}

export interface Cosmos {
  resize(): void;
  /** Natural Earth's coast and land, once atlas.json has loaded (until then, the graticule). */
  setGeography(geo: Geography): void;
  /** Act II's windows' anchors and the 2028 path. */
  setPlaces(places: Places): void;
  /** Makes the sprites and bakes the sky now (when the page is idle), not on the first frame. */
  warm(): void;
  /** Shades the planet for the dive's end (the heaviest sprite), also when the page is idle. */
  warmPlanet(): void;
  draw(view: CosmosView): void;
  size(): { width: number; height: number };
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const smooth = (n: number) => {
  const t = clamp01(n);
  return t * t * (3 - 2 * t);
};
const mod = (n: number, m: number) => ((n % m) + m) % m;

// Shared by both canvases: the field, its baked tiles and the glare sprites.
let field: SkyField | undefined;
const tiles = new Map<string, { far: HTMLCanvasElement; mid: HTMLCanvasElement }>();
const sprites = new Map<string, HTMLCanvasElement>();

function sprite(key: string, size: number, hex: string, bright = 1, reach = 0.1) {
  let s = sprites.get(key);
  if (!s) {
    s = glareSprite(size, hex, bright, reach);
    sprites.set(key, s);
  }
  return s;
}

const solSprite = () => sprite('sol', 256, SOL, 1.1, 0.12);
const mapSprite = () => sprite('map', 96, '#cfeefa', 1, 0.09);
const landmarkSprite = () => sprite('landmark', 128, '#e9f9ff', 1.15, 0.11);
const skySprite = (colour: number) => sprite(`sky${colour}`, 48, STAR_COLOURS[colour]!, 0.9, 0.08);

function layer(width: number, height: number, dpr: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(width * dpr));
  c.height = Math.max(1, Math.round(height * dpr));
  const ctx = c.getContext('2d')!;
  ctx.scale(dpr, dpr);
  return { c, ctx };
}

/** Draws `fn` at (x, y) and again across whichever tile edges it is near, so tiles wrap. */
function wrapped(
  width: number,
  height: number,
  x: number,
  y: number,
  reach: number,
  fn: (x: number, y: number) => void,
) {
  for (const dx of [0, -width, width]) {
    for (const dy of [0, -height, height]) {
      const px = x + dx;
      const py = y + dy;
      if (px < -reach || px > width + reach || py < -reach || py > height + reach) continue;
      fn(px, py);
    }
  }
}

function bakeTiles(width: number, height: number, dpr: number) {
  const key = `${width}x${height}@${dpr}`;
  const hit = tiles.get(key);
  if (hit) return hit;
  field ??= skyField();
  const random = seeded(1350);

  // The far depth: nebula dust, the galactic band and its dark lanes, and the faint stars.
  const far = layer(width, height, dpr);
  const size = Math.max(width, height);
  const dust = ['159,231,245', '138,108,255', '255,61,240', '159,231,245', '110,140,255'];
  for (const rgb of dust) {
    const x = random() * width;
    const y = random() * height;
    const r = size * (0.22 + random() * 0.25);
    wrapped(width, height, x, y, r, (px, py) => {
      const g = far.ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, `rgba(${rgb},0.035)`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      far.ctx.fillStyle = g;
      far.ctx.fillRect(px - r, py - r, r * 2, r * 2);
    });
  }
  for (let x = 0; x < 1; x += 0.015) {
    const r = height * (0.1 + 0.05 * random());
    wrapped(width, height, x * width, bandY(x) * height, r, (px, py) => {
      const g = far.ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, 'rgba(214,222,255,0.03)');
      g.addColorStop(1, 'rgba(214,222,255,0)');
      far.ctx.fillStyle = g;
      far.ctx.fillRect(px - r, py - r, r * 2, r * 2);
    });
  }
  for (const s of field.far) {
    wrapped(width, height, s.x * width, s.y * height, 2, (px, py) => {
      far.ctx.globalAlpha = s.alpha;
      far.ctx.fillStyle = s.colour;
      far.ctx.beginPath();
      far.ctx.arc(px, py, s.size, 0, Math.PI * 2);
      far.ctx.fill();
    });
  }
  far.ctx.globalAlpha = 1;
  far.ctx.globalCompositeOperation = 'destination-out';
  for (let x = 0; x < 1; x += 0.02) {
    const r = height * (0.012 + 0.025 * random());
    const y = bandY(x) + (random() - 0.5) * 0.05;
    wrapped(width, height, x * width, y * height, r * 3, (px, py) => {
      const g = far.ctx.createRadialGradient(px, py, 0, px, py, r * 3);
      g.addColorStop(0, 'rgba(0,0,0,0.45)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      far.ctx.fillStyle = g;
      far.ctx.fillRect(px - r * 3, py - r * 3, r * 6, r * 6);
    });
  }

  // The middle depth: brighter stars, the brightest with a faint halo.
  const mid = layer(width, height, dpr);
  for (const s of field.mid) {
    wrapped(width, height, s.x * width, s.y * height, s.size * 4, (px, py) => {
      if (s.size > 1) {
        const g = mid.ctx.createRadialGradient(px, py, 0, px, py, s.size * 4);
        g.addColorStop(0, `rgba(220,230,255,${(0.18 * s.alpha).toFixed(3)})`);
        g.addColorStop(1, 'rgba(220,230,255,0)');
        mid.ctx.fillStyle = g;
        mid.ctx.fillRect(px - s.size * 4, py - s.size * 4, s.size * 8, s.size * 8);
      }
      mid.ctx.globalAlpha = s.alpha;
      mid.ctx.fillStyle = s.colour;
      mid.ctx.beginPath();
      mid.ctx.arc(px, py, s.size, 0, Math.PI * 2);
      mid.ctx.fill();
      mid.ctx.globalAlpha = 1;
    });
  }
  const baked = { far: far.c, mid: mid.c };
  tiles.clear(); // one size at a time: a resize replaces the last
  tiles.set(key, baked);
  return baked;
}

/**
 * The land as a lookup for the planet's shader: the rings filled into a small equirectangular
 * map once, then read back, 0–1 per point.
 */
function landLookup(
  land: readonly Position[][],
): ((lat: number, lon: number) => number) | undefined {
  if (!land.length) return undefined;
  const W = 720;
  const H = 360;
  const { ctx } = layer(W, H, 1);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  for (const ring of land) {
    ring.forEach(([lon, lat], i) => {
      const x = ((lon + 180) / 360) * W;
      const y = ((90 - lat) / 180) * H;
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.closePath();
  }
  ctx.fill('evenodd');
  const data = ctx.getImageData(0, 0, W, H).data;
  return (lat, lon) => {
    const x = Math.min(W - 1, Math.max(0, Math.floor(((lon + 180) / 360) * W)));
    const y = Math.min(H - 1, Math.max(0, Math.floor(((90 - lat) / 180) * H)));
    return data[(y * W + x) * 4 + 3]! / 255;
  };
}

export function createCosmos(canvas: HTMLCanvasElement, chart?: Chart): Cosmos {
  const ctx = canvas.getContext('2d', { alpha: true })!;
  const hologram = createHologram(ctx);
  const noon = createNoon(ctx);
  let geo = decodeGeography();
  let places: Places | undefined;
  let width = 0;
  let height = 0;
  let dpr = 1;
  const phases = new Map(chart?.stars.map((s) => [s.id, unit(hash32(s.id, 8))]) ?? []);

  function resize() {
    const box = canvas.parentElement ?? canvas;
    width = box.clientWidth || window.innerWidth;
    height = box.clientHeight || window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR_2D);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }

  function tile(image: HTMLCanvasElement, sweep: number, seconds: number, lift: number) {
    const off = driftOffset(seconds, sweep, width, height, lift);
    for (const x of [-off.x, width - off.x]) {
      for (const y of [-off.y, height - off.y]) ctx.drawImage(image, x, y, width, height);
    }
  }

  function drawSky(view: CosmosView) {
    if (view.sky <= 0.001) return;
    const baked = bakeTiles(width, height, dpr);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = view.sky;
    tile(baked.far, SWEEP.far, view.seconds, view.lift * 0.25);
    tile(baked.mid, SWEEP.mid, view.seconds, view.lift * 0.5);
    const off = driftOffset(view.seconds, SWEEP.bright, width, height, view.lift);
    for (const s of field!.bright) {
      const x = mod(s.x * width - off.x, width);
      const y = mod(s.y * height - off.y, height);
      ctx.globalAlpha = view.sky * (0.3 + 0.65 * twinkle(view.seconds + s.phase * 8));
      ctx.drawImage(skySprite(s.colour), x - s.size / 2, y - s.size / 2, s.size, s.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawGlare(image: HTMLCanvasElement, x: number, y: number, size: number, alpha: number) {
    if (alpha <= 0.002 || size <= 0) return;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(image, x - size / 2, y - size / 2, size, size);
    ctx.globalAlpha = 1;
  }

  function drawMap(map: MapView, seconds: number) {
    if (!chart || map.alpha <= 0.002) return;
    const frame = mapFrame(width, height);
    const at = (u: number, v: number) => tiltPoint(u, v, frame, map.tilt, map.pull);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = hairline(1 / dpr);

    // The territory rings, darkening from the rim inward as the contraction goes.
    for (const r of RINGS) {
      const a = map.alpha * map.rings * winkOut(r, map.wink) * 0.2;
      if (a <= 0.002) continue;
      ctx.strokeStyle = `rgba(159,231,245,${a.toFixed(3)})`;
      ctx.setLineDash([2, 6]);
      ctx.beginPath();
      for (let i = 0; i <= 96; i++) {
        const t = (i / 96) * Math.PI * 2;
        const p = at(r * Math.cos(t), r * Math.sin(t));
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // The routes: drawn outward from Sol, and pulled back in as their stars go dark.
    const lit = new Map(chart.stars.map((s) => [s.id, winkOut(s.r, map.wink)]));
    for (const route of chart.routes) {
      const start = Math.hypot(...route.from) / OUTER;
      const grown = clamp01((map.routes - start * 0.75) / 0.25) * (lit.get(route.star) ?? 1);
      if (grown <= 0.002) continue;
      const a = at(route.from[0], route.from[1]);
      const b = at(
        route.from[0] + (route.to[0] - route.from[0]) * grown,
        route.from[1] + (route.to[1] - route.from[1]) * grown,
      );
      ctx.strokeStyle = `rgba(159,231,245,${(0.34 * map.alpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // The charted stars, sized and lit by tier, twinkling on the prologue's breath.
    for (const star of chart.stars) {
      const p = at(star.x, star.y);
      const breath = 0.7 + 0.3 * twinkle(seconds + (phases.get(star.id) ?? 0) * 8);
      const a = map.alpha * (lit.get(star.id) ?? 1) * breath * (0.55 + 0.45 * star.size);
      const size = (18 + 34 * star.size) * (star.landmark ? 1.35 : 1) * p.scale;
      drawGlare(star.landmark ? landmarkSprite() : mapSprite(), p.x, p.y, size, a);
    }
  }

  /** The planet, shaded once per screen size with the light it has when the dive ends. */
  let planet: { key: string; image: HTMLCanvasElement } | undefined;
  function planetImage(): HTMLCanvasElement {
    const globe = globeFrame(width, height);
    const size = Math.round(Math.min(globe.radius * dpr, 240)) * 2;
    const key = `${size}:${globe.radius}:${height}:${geo.land.length}`;
    if (planet?.key !== key) {
      const light = sunOnPlanet(diveCamera(1, globe.radius, height));
      const land = landLookup(geo.land);
      planet = { key, image: planetSprite(size, light, { spin: ARRIVAL_SPIN, tilt: TILT, land }) };
    }
    return planet.image;
  }

  function drawPlanet(x: number, y: number, r: number) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(planetImage(), x - r, y - r, r * 2, r * 2);
    // Blue air beyond the limb: a ring only (a radial gradient would also fill the disc
    // inside its inner circle with its first colour).
    const air = ctx.createRadialGradient(x, y, r * 0.98, x, y, r * 1.1);
    air.addColorStop(0, 'rgba(120,180,255,0.32)');
    air.addColorStop(1, 'rgba(120,180,255,0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = air;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.1, 0, Math.PI * 2);
    ctx.arc(x, y, r * 0.98, 0, Math.PI * 2, true);
    ctx.fill();
  }

  /** The scan's hologram: the same globe as Act II's, without its places. */
  function drawHologram(x: number, y: number, r: number, spin: number, seconds: number) {
    hologram.draw(
      {
        frame: { cx: x, cy: y, radius: r },
        spin,
        tilt: TILT,
        exposure: 0,
        places: 0,
        path: 0,
        lights: 1,
        glitch: null,
      },
      geo,
      seconds,
      { width, height },
    );
  }

  function drawDive(progress: number, earth: CosmosView['earth'], seconds: number) {
    const globe = globeFrame(width, height);
    const cam = diveCamera(progress, globe.radius, height);

    // The planets' orbits, fading in as the camera leaves Sol and out before Earth's own orbit
    // (which runs through the planet) can cross it.
    const show = smooth(progress / 0.15) * (1 - smooth((progress - 0.6) / 0.15));
    if (show > 0.002) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineWidth = hairline(1 / dpr);
      ORBITS.forEach((_, k) => {
        ctx.strokeStyle = `rgba(159,231,245,${((k === EARTH ? 0.42 : 0.24) * show).toFixed(3)})`;
        ctx.beginPath();
        let open = false;
        for (let i = 0; i <= 160; i++) {
          const p = project(orbitPoint(k, (i / 160) * Math.PI * 2), cam, width, height);
          if (!p || p.z < 0.02) {
            open = false;
            continue;
          }
          if (open) ctx.lineTo(p.x, p.y);
          else ctx.moveTo(p.x, p.y);
          open = true;
        }
        ctx.stroke();
        if (k === EARTH) return;
        const planet = project(orbitPoint(k, PLANET_ANGLES[k]!), cam, width, height);
        if (!planet) return;
        ctx.fillStyle = `rgba(214,200,180,${(0.8 * show).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(planet.x, planet.y, Math.max(1.2, 0.012 * planet.scale), 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Sol: centred at the start, then swinging past as the camera dives toward the third planet.
    const sol = project([0, 0, 0], cam, width, height);
    if (sol) {
      const near = Math.hypot(...START) / Math.max(0.05, sol.z);
      drawGlare(solSprite(), sol.x, sol.y, SOL_SIZE * Math.min(3.5, Math.max(1, near)), 1);
    }

    const at = earthPosition();
    const e = project(at, cam, width, height);
    if (!e) return;
    const r = EARTH_RADIUS * e.scale;
    const spin = earth?.spin ?? seconds * 0.02;
    if (r < 2.5) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(120,170,255,${(0.9 * show + 0.1).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, Math.max(1.4, r), 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const scan = earth?.scan ?? 0;
    // The scan line rises up the planet: hologram below it, the real planet above.
    const line = e.y + r - 2 * r * scan;
    if (scan < 1) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(e.x - r * 1.3, e.y - r * 1.3, r * 2.6, line - (e.y - r * 1.3));
      ctx.clip();
      drawPlanet(e.x, e.y, r);
      ctx.restore();
    }
    if (scan > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(e.x - r * 1.3, line, r * 2.6, e.y + r * 1.3 - line);
      ctx.clip();
      drawHologram(e.x, e.y, r, spin, seconds);
      ctx.restore();
      if (scan < 1) {
        const half = Math.sqrt(Math.max(0, r * r - (line - e.y) ** 2));
        const band = ctx.createLinearGradient(0, line - 10, 0, line + 10);
        band.addColorStop(0, 'rgba(255,61,240,0)');
        band.addColorStop(0.5, 'rgba(255,170,250,0.9)');
        band.addColorStop(1, 'rgba(255,61,240,0)');
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = band;
        ctx.fillRect(e.x - half - 12, line - 10, half * 2 + 24, 20);
      }
    }
  }

  function drawVignette(v: number) {
    if (v <= 0.002) return;
    const size = Math.max(width, height);
    const g = ctx.createRadialGradient(
      width / 2,
      height / 2,
      size * 0.28,
      width / 2,
      height / 2,
      size * 0.72,
    );
    g.addColorStop(0, 'rgba(4,6,11,0)');
    g.addColorStop(1, `rgba(4,6,11,${Math.min(1, v).toFixed(3)})`);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }

  resize();
  return {
    resize,
    setGeography(next) {
      geo = next;
    },
    setPlaces(next) {
      places = next;
    },
    warm() {
      bakeTiles(width, height, dpr);
      for (const make of [solSprite, mapSprite, landmarkSprite]) make();
      STAR_COLOURS.forEach((_, i) => skySprite(i));
      noon.warm();
    },
    warmPlanet() {
      planetImage();
    },
    size: () => ({ width, height }),
    draw(view) {
      if (!width || !height) resize();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, width, height);
      // Past the white the noon sky covers everything: nothing under it needs drawing.
      if (!view.noon || view.noon.contract <= 0) {
        if (view.ground) {
          ctx.fillStyle = `rgba(11,6,20,${Math.min(1, view.ground).toFixed(3)})`;
          ctx.fillRect(0, 0, width, height);
        }
        drawSky(view);
        drawVignette(view.vignette);
        if (view.map) drawMap(view.map, view.seconds);
        if (view.dive !== undefined) drawDive(view.dive, view.earth, view.seconds);
        else if (view.sol)
          drawGlare(solSprite(), view.sol.x, view.sol.y, view.sol.size, view.sol.alpha);
        if (view.globe) hologram.draw(view.globe, geo, view.seconds, { width, height }, places);
      }
      if (view.noon) noon.draw(view.noon, width, height, ctx.getTransform());
    },
  };
}

/** How many sky stars there are, for the HUD and the tests. */
export const SKY_STARS = COUNTS.far + COUNTS.mid + COUNTS.bright;
