import type { Geography, Lines } from './atlas';
import { toUnit } from './atlas';
import { leap, type GlobeFrame, type V3 } from './globe';

/**
 * The hologram Earth (Act II, the lower half of Transition A's scan, Transition B's push): the
 * graticule in cyan and the coast in magenta, each stroked twice, a wide faint pass and a thin
 * bright one, added to the page as light adds; the far side shows through faintly. Over that:
 * a lit face toward the sun, city lights on the night side, scanlines with one brighter band
 * drifting down, a rim of glow, and in Act II the windows' anchors and the 2028 path.
 *
 * Every point is rotated by one matrix and projected straight down (orthographic), so a frame
 * costs a few thousand multiplications and six strokes.
 */

export interface GlobeView {
  frame: GlobeFrame;
  spin: number;
  tilt: number;
  /** 0–1: the lines brighten to white (the exit and Transition B's push). */
  exposure: number;
  /** 0–1: the windows' anchors, and how far the 2028 path has drawn. */
  places: number;
  path: number;
  /** 0–1: the city lights. */
  lights: number;
  /** A band slipping sideways for a moment (globe.ts, glitchAt), or null. */
  glitch: { band: number; shift: number } | null;
}

export interface Place {
  id: string;
  lat: number;
  lon: number;
}

export interface Places {
  places: readonly Place[];
  /** The 2028 path: the window it leaves and the one it reaches. */
  path?: { from: Place; to: Place; label: string };
}

/** The sun, in view space (x right, y up, z toward the viewer): upper left, a little in front. */
const SUN: V3 = (() => {
  const v = [-0.62, 0.42, 0.66];
  const l = Math.hypot(...v);
  return [v[0]! / l, v[1]! / l, v[2]! / l];
})();

const CYAN: V3 = [61, 242, 255];
const MAGENTA: V3 = [255, 61, 240];
const LIGHTS = '255,206,122';

/** The rotation orient() (globe.ts) applies, as a matrix: rows give view x, y and z. */
function matrix(spin: number, tilt: number): number[] {
  const cs = Math.cos(spin);
  const ss = Math.sin(spin);
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  return [cs, 0, ss, ss * st, ct, -cs * st, -ss * ct, st, cs * ct];
}

const rgba = (c: V3, a: number, white = 0) =>
  `rgba(${c.map((v) => Math.round(v + (255 - v) * white)).join(',')},${Math.min(1, a).toFixed(3)})`;

export function createHologram(ctx: CanvasRenderingContext2D) {
  /**
   * The lines' near and far halves as two paths. Each segment goes to the side its middle is
   * on; at 1:110m the segments are short enough that the limb still looks clean.
   */
  function trace(lines: Lines, m: number[], f: GlobeFrame): { near: Path2D; far: Path2D } {
    const near = new Path2D();
    const far = new Path2D();
    const { points, starts } = lines;
    const r = f.radius;
    for (let l = 0; l + 1 < starts.length; l++) {
      let px = 0;
      let py = 0;
      let pz = 0;
      let side = 0; // which path the pen is down in: 1 near, -1 far, 0 neither
      for (let i = starts[l]!; i < starts[l + 1]!; i++) {
        const x = points[i * 3]!;
        const y = points[i * 3 + 1]!;
        const z = points[i * 3 + 2]!;
        const sx = f.cx + (m[0]! * x + m[1]! * y + m[2]! * z) * r;
        const sy = f.cy - (m[3]! * x + m[4]! * y + m[5]! * z) * r;
        const sz = m[6]! * x + m[7]! * y + m[8]! * z;
        if (i > starts[l]!) {
          const now = pz + sz > 0 ? 1 : -1;
          const path = now > 0 ? near : far;
          if (side !== now) path.moveTo(px, py);
          path.lineTo(sx, sy);
          side = now;
        }
        px = sx;
        py = sy;
        pz = sz;
      }
    }
    return { near, far };
  }

  function stroke(path: Path2D, colour: string, width: number) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.stroke(path);
  }

  function disc(f: GlobeFrame, alpha: number, white: number) {
    const { cx, cy, radius: r } = f;
    // A faint body, brighter toward the rim, and a wash on the face toward the sun.
    const body = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    body.addColorStop(0, rgba(CYAN, 0.025 * alpha, white));
    body.addColorStop(0.75, rgba(MAGENTA, 0.035 * alpha, white));
    body.addColorStop(1, rgba(MAGENTA, 0.09 * alpha, white));
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    const day = ctx.createLinearGradient(
      cx + SUN[0] * r,
      cy - SUN[1] * r,
      cx - SUN[0] * r * 0.4,
      cy + SUN[1] * r * 0.4,
    );
    day.addColorStop(0, rgba(CYAN, 0.07 * alpha, white));
    day.addColorStop(1, rgba(CYAN, 0, white));
    ctx.fillStyle = day;
    ctx.fill();
  }

  function rim(f: GlobeFrame, alpha: number, white: number) {
    const { cx, cy, radius: r } = f;
    const g = ctx.createRadialGradient(cx, cy, r * 0.94, cx, cy, r * 1.09);
    g.addColorStop(0, rgba(MAGENTA, 0, white));
    g.addColorStop(0.45, rgba(MAGENTA, 0.32 * alpha, white));
    g.addColorStop(1, rgba(MAGENTA, 0, white));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.09, 0, Math.PI * 2);
    ctx.arc(cx, cy, r * 0.94, 0, Math.PI * 2, true);
    ctx.fill();
  }

  function scanlines(f: GlobeFrame, seconds: number, alpha: number, height: number) {
    const { cx, cy, radius: r } = f;
    const top = Math.max(0, cy - r);
    const bottom = Math.min(height, cy + r);
    if (bottom <= top) return;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = rgba(CYAN, 0.045 * alpha);
    const left = Math.max(cx - r, -1);
    const span = Math.min(r * 2, ctx.canvas.width);
    for (let y = top - (top % 3); y < bottom; y += 3) ctx.fillRect(left, y, span, 1);
    // One brighter band drifting down every 7 s.
    const band = cy - r + (((seconds / 7) % 1) * 2.4 - 0.2) * r * 2;
    const g = ctx.createLinearGradient(0, band - r * 0.08, 0, band + r * 0.08);
    g.addColorStop(0, rgba(CYAN, 0));
    g.addColorStop(0.5, rgba(CYAN, 0.08 * alpha));
    g.addColorStop(1, rgba(CYAN, 0));
    ctx.fillStyle = g;
    ctx.fillRect(left, band - r * 0.08, span, r * 0.16);
    ctx.restore();
  }

  function lights(geo: Geography, m: number[], f: GlobeFrame, strength: number) {
    if (strength <= 0.01) return;
    const { points, size } = geo.lights;
    // Three brightness steps, so the lights cost three fills, not hundreds.
    const steps = [new Path2D(), new Path2D(), new Path2D()];
    const s = Math.max(1, f.radius / 170);
    for (let i = 0; i < size.length; i++) {
      const x = points[i * 3]!;
      const y = points[i * 3 + 1]!;
      const z = points[i * 3 + 2]!;
      const vz = m[6]! * x + m[7]! * y + m[8]! * z;
      if (vz < 0.05) continue;
      const vx = m[0]! * x + m[1]! * y + m[2]! * z;
      const vy = m[3]! * x + m[4]! * y + m[5]! * z;
      const night = -(vx * SUN[0] + vy * SUN[1] + vz * SUN[2]);
      if (night < 0) continue;
      const step = night > 0.3 ? 2 : night > 0.12 ? 1 : 0;
      const d = size[i]! * s;
      steps[step]!.rect(f.cx + vx * f.radius - d / 2, f.cy - vy * f.radius - d / 2, d, d);
    }
    steps.forEach((path, k) => {
      ctx.fillStyle = `rgba(${LIGHTS},${(strength * (0.45 + 0.27 * k)).toFixed(3)})`;
      ctx.fill(path);
    });
  }

  function anchors(set: Places, m: number[], f: GlobeFrame, view: GlobeView, seconds: number) {
    if (view.places <= 0.01) return;
    for (const place of set.places) {
      const [x, y, z] = toUnit(place.lat, place.lon);
      const vz = m[6]! * x + m[7]! * y + m[8]! * z;
      const a = view.places * Math.min(1, Math.max(0, vz / 0.25));
      if (a <= 0.01) continue;
      const sx = f.cx + (m[0]! * x + m[1]! * y + m[2]! * z) * f.radius;
      const sy = f.cy - (m[3]! * x + m[4]! * y + m[5]! * z) * f.radius;
      const pulse = (seconds * 0.6 + place.lat) % 1;
      ctx.strokeStyle = rgba(CYAN, a * 0.7 * (1 - pulse));
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(sx, sy, 3 + pulse * 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = rgba(CYAN, a, 0.4);
      ctx.beginPath();
      ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** The 2028 path: an arch from Johor up to the campus, drawn out as the windows open. */
  function path(set: Places, m: number[], f: GlobeFrame, view: GlobeView, seconds: number) {
    if (!set.path || view.path <= 0.01) return;
    const ends = [set.path.from, set.path.to].map((p) => {
      const [x, y, z] = toUnit(p.lat, p.lon);
      return {
        x: f.cx + (m[0]! * x + m[1]! * y + m[2]! * z) * f.radius,
        y: f.cy - (m[3]! * x + m[4]! * y + m[5]! * z) * f.radius,
        z: m[6]! * x + m[7]! * y + m[8]! * z,
      };
    });
    const face = Math.min(1, Math.max(0, Math.min(ends[0]!.z, ends[1]!.z) / 0.25));
    const a = face * Math.min(1, view.places * 2);
    if (a <= 0.01) return;
    const { points } = leap(ends[0]!, ends[1]!, f.radius);
    const shown = Math.max(2, Math.round(view.path * (points.length - 1)) + 1);
    const line = new Path2D();
    points.slice(0, shown).forEach(([x, y], i) => (i ? line.lineTo(x, y) : line.moveTo(x, y)));
    ctx.lineCap = 'round';
    stroke(line, rgba(MAGENTA, 0.3 * a), 6);
    stroke(line, rgba(CYAN, 0.95 * a, 0.35), 1.6);
    ctx.lineCap = 'butt';
    if (view.path >= 0.999) {
      // A spark leaping along it, Johor to the campus, every 2.4 s.
      const t = (seconds / 2.4) % 1;
      const [x, y] = points[Math.min(points.length - 1, Math.floor(t * points.length))]!;
      ctx.fillStyle = rgba(CYAN, a * Math.sin(Math.PI * t), 0.7);
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return {
    /** The hologram at `view`, its places marked when `set` is given. `height` is the screen's. */
    draw(view: GlobeView, geo: Geography, seconds: number, height: number, set?: Places) {
      const f = view.frame;
      const m = matrix(view.spin, view.tilt);
      const e = view.exposure;
      const farAlpha = Math.max(0, 1 - e * 4);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // The body darkens as the lines brighten, so the push reads as light, not fog.
      disc(f, (1 - e) ** 2, 0);
      const grid = trace(geo.graticule, m, f);
      const coast = trace(geo.coast, m, f);
      if (farAlpha > 0) {
        stroke(grid.far, rgba(CYAN, 0.06 * farAlpha), 1);
        stroke(coast.far, rgba(MAGENTA, 0.12 * farAlpha), 1);
      }
      const w = 1 + e * 2.5;
      stroke(grid.near, rgba(CYAN, 0.1 + 0.3 * e, e), 3 * w);
      stroke(grid.near, rgba(CYAN, 0.36 + 0.6 * e, e), w);
      stroke(coast.near, rgba(MAGENTA, 0.16 + 0.3 * e, e), 4 * w);
      stroke(coast.near, rgba(MAGENTA, 0.85, e), 1.2 * w);
      if (view.glitch) {
        // The slip: one band of the coast, offset and in the other colour, for a moment.
        const top = f.cy - f.radius + view.glitch.band * f.radius * 2;
        ctx.save();
        ctx.beginPath();
        ctx.rect(f.cx - f.radius * 1.2, top, f.radius * 2.4, Math.max(10, f.radius * 0.07));
        ctx.clip();
        ctx.translate(view.glitch.shift, 0);
        stroke(coast.near, rgba(CYAN, 0.7), 1.2);
        stroke(grid.near, rgba(CYAN, 0.35), 1);
        ctx.restore();
      }
      lights(geo, m, f, view.lights);
      scanlines(f, seconds, 1 - e, height);
      rim(f, 1 + e, e);
      if (set) {
        anchors(set, m, f, view, seconds);
        path(set, m, f, view, seconds);
      }
      ctx.restore();
    },
  };
}
