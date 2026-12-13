import { hairline } from '../../engine/hairline';

/**
 * The 1999 grid horizon, drawn on a 2D canvas: a level floor 120 px below the eye, which sits
 * on the horizon line at the top of the canvas, seen through a 600 px perspective. Rows bunch
 * toward the horizon and open out toward the viewer; four neon highways run along columns,
 * with packets streaking down them.
 *
 * It replaced a CSS 3D plane that was 7,200 px wide. The plane looked the same but made the
 * GPU rasterise an enormous texture in three scenes, which cost whole frames (M6 trace,
 * 12 Nov 2026). Here a frame is about 150 short lines.
 */

/** Floor geometry in CSS px: cell size, how far it runs behind and in front of the screen. */
export const GRID = { cell: 72, back: 1500, front: 520, eye: 600, floor: 120 } as const;

/** Where floor point (`x` across from the centre, `s` toward the viewer) lands on screen,
 *  relative to the centre of the horizon line. */
export function project(x: number, s: number): readonly [number, number] {
  const k = GRID.eye / (GRID.eye - s);
  return [x * k, GRID.floor * k];
}

/** Depths of the floor's rows, far to near, when the floor has slid `offset` px toward the
 *  viewer (0 to one cell; the rows repeat, so the floor never runs out). */
export function rowDepths(offset: number): number[] {
  const out: number[] = [];
  const first = Math.ceil(-GRID.back / GRID.cell) * GRID.cell;
  for (let s = first + (offset % GRID.cell); s <= GRID.front; s += GRID.cell) out.push(s);
  return out;
}

export const HIGHWAYS = [
  { column: -3, colour: '#ff3ec9' },
  { column: -1, colour: '#38e8ff' },
  { column: 1, colour: '#38e8ff' },
  { column: 3, colour: '#ff3ec9' },
] as const;

/** One packet per highway: seconds per run down the highway, and where in the run it starts. */
const PACKETS = [
  { period: 2.6, phase: 0 },
  { period: 3.3, phase: 0.3 },
  { period: 2.9, phase: 0.69 },
  { period: 3.7, phase: 0.14 },
] as const;

/** The packet's glow: px wider than the packet, and how strong. */
const PACKET_GLOW = [
  [18, 0.08],
  [12, 0.14],
  [7, 0.24],
  [3, 0.4],
] as const;

/** A packet's depth on its highway at `t` seconds: from the far end to the near end, repeating. */
export function packetDepth(index: number, t: number): number {
  const { period, phase } = PACKETS[index % PACKETS.length]!;
  const u = (((t / period + phase) % 1) + 1) % 1;
  return -GRID.back + u * (GRID.back + GRID.front);
}

export interface GridView {
  /** px the floor has slid toward the viewer. */
  offset: number;
  /** 1 in full colour; toward 0 the picture drains to grey (Transition B). */
  colour: number;
}

export interface GridController {
  render(view: Partial<GridView>): void;
  /** Runs the packets (a frame loop) while the grid is on screen; off otherwise. */
  play(on: boolean): void;
  /** Gives back the canvas memory; the next render rebuilds it. */
  release(): void;
}

const mixChannel = (a: number, b: number, t: number) => Math.round(a + (b - a) * t);

export function createGrid(canvas: HTMLCanvasElement): GridController {
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const view: GridView = { offset: 0, colour: 1 };
  let width = 0;
  let height = 0;
  let dpr = 1;
  let frame = 0;
  let playing = false;

  const fit = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w === width && h === height && canvas.width) return;
    width = w;
    height = h;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const draw = (time: number) => {
    if (!ctx) return;
    fit();
    if (!width || !height) return;
    ctx.clearRect(0, 0, width, height);
    const cx = width / 2;
    const c = view.colour;
    const line = `rgb(${mixChannel(110, 31, c)} ${mixChannel(110, 168, c)} ${mixChannel(110, 85, c)} / 60%)`;
    // The far rows fade into the horizon, as the CSS mask used to do.
    const fade = Math.max(1, height * 0.22);

    ctx.lineWidth = 2;
    ctx.strokeStyle = line;
    for (const s of rowDepths(view.offset)) {
      const [, y] = project(0, s);
      if (y > height + 2) break;
      ctx.globalAlpha = Math.min(1, y / fade);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    const toward = ctx.createLinearGradient(0, 0, 0, fade);
    toward.addColorStop(0, 'rgb(0 0 0 / 0%)');
    toward.addColorStop(1, line);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = toward;
    // Two px wide, as hairlines side by side (hairline.ts): one outline this size would be sent
    // to the graphics card as a picture every frame.
    ctx.lineWidth = hairline(1 / dpr);
    const across = Math.round(2 * dpr);
    ctx.beginPath();
    for (let m = -50; m <= 50; m++) {
      const [x1, y1] = project(m * GRID.cell, -GRID.back);
      const [x2, y2] = project(m * GRID.cell, GRID.front);
      for (let k = 0; k < across; k++) {
        const dx = (k - (across - 1) / 2) / dpr;
        ctx.moveTo(cx + x1 + dx, y1);
        ctx.lineTo(cx + x2 + dx, y2);
      }
    }
    ctx.stroke();

    // The neon highways, then the packets on them.
    ctx.lineWidth = 4;
    HIGHWAYS.forEach((hw, i) => {
      const [x1, y1] = project(hw.column * GRID.cell, -GRID.back);
      const [x2, y2] = project(hw.column * GRID.cell, GRID.front);
      const glow = ctx.createLinearGradient(0, y1, 0, Math.min(y2, height));
      glow.addColorStop(0, 'rgb(0 0 0 / 0%)');
      glow.addColorStop(0.45, hw.colour);
      ctx.globalAlpha = 0.85 * (0.35 + 0.65 * c);
      ctx.strokeStyle = glow;
      ctx.beginPath();
      ctx.moveTo(cx + x1, y1);
      ctx.lineTo(cx + x2, y2);
      ctx.stroke();

      if (Number.isNaN(time) || reduced) return;
      const s = packetDepth(i, time);
      const [px1, py1] = project(hw.column * GRID.cell, s);
      const [px2, py2] = project(hw.column * GRID.cell, Math.min(GRID.front - 4, s + 120));
      if (py1 > height) return;
      // The packet and its glow: wider, fainter lines under it rather than a blurred shadow.
      const core = Math.max(1.5, 6 * (GRID.eye / (GRID.eye - s)) * 0.35);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + px1, py1);
      ctx.lineTo(cx + px2, py2); // past the bottom edge, so it stays on its highway
      for (const [wider, alpha] of PACKET_GLOW) {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = hw.colour;
        ctx.lineWidth = core + wider;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = core;
      ctx.lineCap = 'butt';
      ctx.stroke();
      ctx.lineWidth = 4;
    });
    ctx.globalAlpha = 1;
  };

  const loop = (now: number) => {
    draw(now / 1000);
    frame = requestAnimationFrame(loop);
  };

  return {
    render(next) {
      Object.assign(view, next);
      if (!playing) draw(reduced ? Number.NaN : performance.now() / 1000);
    },
    play(on) {
      if (on === playing || reduced) return;
      playing = on;
      if (on) frame = requestAnimationFrame(loop);
      else cancelAnimationFrame(frame);
    },
    release() {
      cancelAnimationFrame(frame);
      playing = false;
      canvas.width = 0;
      canvas.height = 0;
      width = 0;
      height = 0;
    },
  };
}
