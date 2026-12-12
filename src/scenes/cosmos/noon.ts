import { glareSprite } from './glare';
import { seeded } from './sky';

/**
 * Transition B after the hologram: the white, the noon sun and the pull-back into the room.
 *
 * - B-1: white rises over the hologram as the camera pushes in (hologram.ts brightens it).
 * - B-2: the white contracts into the noon sun, which waits centred on a noon sky.
 * - B-3, B-4: the camera pulls back. The outside (sky, sun, twin towers, skyline, campus), the
 *   wall with its window, the curtain and the desk each scale from their own depth toward one
 *   final framing, so nearer things sweep in faster, as in a real dolly.
 *
 * The room is a flat stand-in in Act III's palette until R6's toon 3D room replaces it; as it
 * settles it dims to Act III's grey box, so the hand-over at 500 vh cannot be seen.
 */

export interface NoonView {
  /** 0–1: the white over the hologram (B-1). */
  white: number;
  /** 0–1: the white contracting into the sun (B-2). */
  contract: number;
  /** 0–1: the pull-back from the sun to the room (B-3, B-4). */
  pull: number;
  /** 0–1: the curtain sliding in. */
  curtain: number;
  /** 0–1: the stand-in room dimming to Act III's grey box. */
  dim: number;
}

/** Act III's palette (spec): the room's toon tones and edge line. */
const WALL = '#efe3cf';
const WALL_SHADE = '#ddcbb0';
const FLOOR = '#c8a982';
const LINE = '#3b3026';
/** Act III's grey box background (global.css), which takes over at 500 vh. */
const GREY_BOX = '23,20,14';

/** How much bigger each depth is when the pull-back starts (1 when it ends). */
const DEPTH = { outside: 8, wall: 20, curtain: 26, desk: 30 } as const;

interface Framing {
  /** The window's opening in the final framing, CSS px. */
  x0: number;
  y0: number;
  ww: number;
  wh: number;
  /** The sun's place in the final framing, and its glare's size there. */
  sx: number;
  sy: number;
  sun: number;
}

function framing(w: number, h: number): Framing {
  const ww = Math.min(0.44 * w, 0.95 * h);
  const wh = Math.min(0.58 * h, ww * 0.74);
  const x0 = w / 2 - ww / 2;
  const y0 = h * 0.42 - wh / 2;
  return { x0, y0, ww, wh, sx: x0 + 0.3 * ww, sy: y0 + 0.2 * wh, sun: 0.15 * Math.min(w, h) };
}

/** The distant skyline: the same towers on every visit, as [u, width, height] in window units. */
const SKYLINE = (() => {
  const random = seeded(440);
  const out: [number, number, number][] = [];
  for (let u = -1.4; u < 2.4;) {
    const width = 0.025 + 0.045 * random();
    const tall = random() < 0.18;
    out.push([u, width, (tall ? 0.16 : 0.05) + (tall ? 0.12 : 0.1) * random()]);
    u += width + 0.004 + 0.02 * random();
  }
  return out;
})();

export function createNoon(ctx: CanvasRenderingContext2D) {
  let sunImage: HTMLCanvasElement | undefined;
  const sunSprite = () => (sunImage ??= glareSprite(256, '#fff2d2', 1.25, 0.13));

  /** Sets the transform for one depth: `k` times the final framing, centred on `focus`. */
  function depth(w: number, h: number, k: number, fx: number, fy: number) {
    ctx.translate(w / 2, h / 2);
    ctx.scale(k, k);
    ctx.translate(-fx, -fy);
  }

  function outside(f: Framing) {
    const X = (u: number) => f.x0 + u * f.ww;
    const Y = (v: number) => f.y0 + v * f.wh;
    // The noon sky: deep at the top, pale at the haze line.
    const sky = ctx.createLinearGradient(0, Y(-0.8), 0, Y(0.8));
    sky.addColorStop(0, '#2a6fc9');
    sky.addColorStop(0.6, '#79b7ef');
    sky.addColorStop(1, '#cfe8fb');
    ctx.fillStyle = sky;
    ctx.fillRect(X(-3), Y(-3), f.ww * 7, f.wh * 7);

    // The skyline, hazy with distance.
    ctx.fillStyle = '#a9c2dc';
    for (const [u, width, height] of SKYLINE) {
      ctx.fillRect(X(u), Y(0.8 - height), width * f.ww, height * f.wh + 1);
    }
    ctx.fillStyle = '#c3d6ea';
    ctx.fillRect(X(-3), Y(0.78), f.ww * 7, f.wh * 0.04);

    // The twin towers, beside the sun: stepped shafts, spires and the skybridge between them.
    const tower = (cu: number) => {
      const half = 0.03;
      const steps: [number, number][] = [
        [0.8, half],
        [0.36, half * 0.86],
        [0.26, half * 0.7],
        [0.19, half * 0.52],
        [0.15, half * 0.34],
      ];
      ctx.beginPath();
      ctx.moveTo(X(cu - half), Y(0.8));
      for (let i = 0; i < steps.length; i++) {
        const [, wide] = steps[i]!;
        const top = steps[i + 1]?.[0] ?? 0.13;
        ctx.lineTo(X(cu - wide), Y(top));
        if (steps[i + 1]) ctx.lineTo(X(cu - steps[i + 1]![1]), Y(top));
      }
      ctx.lineTo(X(cu - 0.004), Y(0.13));
      ctx.lineTo(X(cu), Y(0.05));
      ctx.lineTo(X(cu + 0.004), Y(0.13));
      for (let i = steps.length - 1; i >= 0; i--) {
        const top = steps[i + 1]?.[0] ?? 0.13;
        if (steps[i + 1]) ctx.lineTo(X(cu + steps[i + 1]![1]), Y(top));
        ctx.lineTo(X(cu + steps[i]![1]), Y(top));
      }
      ctx.lineTo(X(cu + half), Y(0.8));
      ctx.closePath();
      ctx.fillStyle = '#dbe5f0';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = '#5c6b7c';
      ctx.stroke();
      // The shaded half, toward the right (the sun is to the left).
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#aebdcd';
      ctx.fillRect(X(cu), Y(0), half * f.ww, f.wh);
      ctx.restore();
    };
    tower(0.6);
    tower(0.7);
    ctx.fillStyle = '#c4d1df';
    ctx.strokeStyle = '#5c6b7c';
    ctx.fillRect(X(0.625), Y(0.45), 0.05 * f.ww, 0.018 * f.wh);
    ctx.strokeRect(X(0.625), Y(0.45), 0.05 * f.ww, 0.018 * f.wh);

    // The campus below: lawn, low buildings with rows of windows, trees.
    ctx.fillStyle = '#7fbb68';
    ctx.fillRect(X(-3), Y(0.82), f.ww * 7, f.wh * 3);
    ctx.fillStyle = '#6aa858';
    ctx.fillRect(X(-3), Y(0.82), f.ww * 7, f.wh * 0.025);
    const block = (u: number, v: number, bw: number, bh: number) => {
      ctx.fillStyle = '#f2ece1';
      ctx.fillRect(X(u), Y(v), bw * f.ww, bh * f.wh);
      ctx.fillStyle = '#d7cdbd';
      ctx.fillRect(X(u + bw * 0.72), Y(v), bw * 0.28 * f.ww, bh * f.wh);
      ctx.fillStyle = '#8fb9da';
      for (let row = v + 0.03; row < v + bh - 0.03; row += 0.045) {
        ctx.fillRect(X(u + 0.012), Y(row), (bw - 0.024) * f.ww, 0.014 * f.wh);
      }
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = LINE;
      ctx.strokeRect(X(u), Y(v), bw * f.ww, bh * f.wh);
    };
    block(-0.25, 0.7, 0.42, 0.16);
    block(0.24, 0.74, 0.3, 0.12);
    block(0.86, 0.69, 0.38, 0.17);
    const tree = (u: number, v: number, r: number) => {
      ctx.fillStyle = '#4f9244';
      ctx.beginPath();
      ctx.arc(X(u), Y(v), r * f.ww, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = LINE;
      ctx.stroke();
      ctx.fillStyle = '#62a955';
      ctx.beginPath();
      ctx.arc(X(u - r * 0.3), Y(v - r * 0.35), r * 0.5 * f.ww, 0, Math.PI * 2);
      ctx.fill();
    };
    for (const [u, v, r] of [
      [0.12, 0.9, 0.05],
      [0.2, 0.93, 0.04],
      [0.58, 0.91, 0.055],
      [0.78, 0.88, 0.045],
      [0.95, 0.93, 0.05],
      [-0.1, 0.92, 0.05],
      [1.2, 0.9, 0.05],
    ] as const) {
      tree(u, v, r);
    }
  }

  function sun(f: Framing, size: number, alpha = 1) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;
    ctx.drawImage(sunSprite(), f.sx - size / 2, f.sy - size / 2, size, size);
    ctx.restore();
  }

  /** The wall and its window frame: everything outside the opening, at the wall's depth. */
  function wall(f: Framing) {
    const fw = 0.035 * f.ww;
    const ox = f.x0 - fw;
    const oy = f.y0 - fw;
    const ow = f.ww + fw * 2;
    const oh = f.wh + fw * 2;
    const big = Math.max(f.ww, f.wh) * 12;
    // The wall, with a hole where the frame is.
    ctx.beginPath();
    ctx.rect(f.x0 - big, f.y0 - big, big * 2 + f.ww, big * 2 + f.wh);
    ctx.rect(ox, oy, ow, oh);
    const shade = ctx.createLinearGradient(0, f.y0 - f.wh, 0, f.y0 + f.wh * 2.2);
    shade.addColorStop(0, WALL_SHADE);
    shade.addColorStop(0.35, WALL);
    shade.addColorStop(1, WALL_SHADE);
    ctx.fillStyle = shade;
    ctx.fill('evenodd');
    // The frame, its bars and the sill.
    ctx.beginPath();
    ctx.rect(ox, oy, ow, oh);
    ctx.rect(f.x0, f.y0, f.ww, f.wh);
    ctx.fillStyle = '#f8f4ec';
    ctx.fill('evenodd');
    const bar = 0.02 * f.ww;
    ctx.fillRect(f.x0 + f.ww / 2 - bar / 2, f.y0, bar, f.wh);
    ctx.fillRect(f.x0, f.y0 + f.wh * 0.36 - bar / 2, f.ww, bar);
    ctx.lineWidth = 2;
    ctx.strokeStyle = LINE;
    ctx.strokeRect(ox, oy, ow, oh);
    ctx.strokeRect(f.x0, f.y0, f.ww, f.wh);
    ctx.strokeRect(f.x0 + f.ww / 2 - bar / 2, f.y0, bar, f.wh);
    ctx.strokeRect(f.x0, f.y0 + f.wh * 0.36 - bar / 2, f.ww, bar);
    const sill = { x: ox - 0.05 * f.ww, y: oy + oh, w: ow + 0.1 * f.ww, h: 0.04 * f.wh };
    ctx.fillStyle = '#f2ebdf';
    ctx.fillRect(sill.x, sill.y, sill.w, sill.h);
    ctx.fillStyle = 'rgba(59,48,38,0.18)';
    ctx.fillRect(sill.x + 6, sill.y + sill.h, sill.w - 12, sill.h * 0.6);
    ctx.strokeRect(sill.x, sill.y, sill.w, sill.h);
    // A glint across the glass.
    ctx.save();
    ctx.beginPath();
    ctx.rect(f.x0, f.y0, f.ww, f.wh);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.moveTo(f.x0 + f.ww * 0.62, f.y0);
    ctx.lineTo(f.x0 + f.ww * 0.74, f.y0);
    ctx.lineTo(f.x0 + f.ww * 0.42, f.y0 + f.wh);
    ctx.lineTo(f.x0 + f.ww * 0.3, f.y0 + f.wh);
    ctx.fill();
    ctx.restore();
  }

  /** The curtain on the window's left, sliding in from beyond the frame. */
  function curtain(f: Framing, slide: number) {
    const top = f.y0 - 0.1 * f.wh;
    const bottom = f.y0 + f.wh * 1.16;
    const width = 0.26 * f.ww;
    const x = f.x0 - 0.12 * f.ww - (1 - slide) * 0.6 * f.ww;
    // The rod across the whole window.
    ctx.fillStyle = '#8a6a48';
    ctx.fillRect(f.x0 - 0.16 * f.ww, top - 6, f.ww * 1.32, 5);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = LINE;
    ctx.strokeRect(f.x0 - 0.16 * f.ww, top - 6, f.ww * 1.32, 5);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + width, top);
    const folds = 5;
    for (let i = folds; i >= 0; i--) {
      const fx = x + (width * i) / folds;
      ctx.quadraticCurveTo(fx + width / folds / 2, bottom + 8, fx, bottom);
    }
    ctx.closePath();
    ctx.fillStyle = '#ead8b4';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#d6bf94';
    for (let i = 0; i < folds; i++) {
      ctx.fillRect(x + (width * (i + 0.6)) / folds, top, (width / folds) * 0.3, bottom - top + 10);
    }
    ctx.restore();
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  /** The desk's top edge at the bottom of the frame (a stand-in for R6's desk). */
  function desk(w: number, h: number) {
    const y = h * 0.88;
    ctx.fillStyle = FLOOR;
    ctx.fillRect(-w * 4, y, w * 9, h * 4);
    ctx.fillStyle = '#d9bf98';
    ctx.fillRect(-w * 4, y, w * 9, h * 0.014);
    ctx.lineWidth = 2;
    ctx.strokeStyle = LINE;
    ctx.beginPath();
    ctx.moveTo(-w * 4, y);
    ctx.lineTo(w * 5, y);
    ctx.stroke();
  }

  return {
    warm() {
      sunSprite();
    },
    draw(view: NoonView, w: number, h: number, base: DOMMatrix) {
      const f = framing(w, h);
      if (view.contract <= 0) {
        // B-1: the light blooms out from Kuala Lumpur, at the centre, until it fills the screen.
        if (view.white > 0.001) {
          // A white core that widens to the corners by the end, with a soft edge ahead of it:
          // the dark stays dark until the light reaches it, so the ramp never reads as fog.
          const v = Math.min(1, view.white);
          const reach = Math.hypot(w, h) / 2;
          const core = reach * v;
          const outer = core + reach * 0.6 * (1 - v) + 1;
          const a = Math.min(1, v * 4).toFixed(3);
          const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, outer);
          g.addColorStop(0, `rgba(255,255,255,${a})`);
          g.addColorStop(core / outer, `rgba(255,255,255,${a})`);
          g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
        }
        return;
      }
      const e = view.pull;
      // Every depth is centred on the sun at first, and on the final framing at the end.
      const fx = f.sx + (w / 2 - f.sx) * e;
      const fy = f.sy + (h / 2 - f.sy) * e;
      const at = (k: number) => {
        ctx.setTransform(base);
        depth(w, h, k ** (1 - e), fx, fy);
      };
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      at(DEPTH.outside);
      outside(f);
      sun(f, f.sun);
      if (e > 0.001) {
        at(DEPTH.wall);
        wall(f);
        at(DEPTH.curtain);
        curtain(f, view.curtain);
        at(DEPTH.desk);
        desk(w, h);
      }
      ctx.setTransform(base);
      if (view.contract < 1) {
        // B-2: the white closing in on the sun.
        const c = view.contract;
        const r0 = Math.hypot(w, h) / 2 / 0.55;
        const r1 = f.sun * DEPTH.outside * 0.3;
        const r = r0 + (r1 - r0) * c ** 0.6;
        const a = 1 - c * c;
        const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, r);
        g.addColorStop(0, `rgba(255,255,255,${a.toFixed(3)})`);
        g.addColorStop(0.55, `rgba(255,255,255,${a.toFixed(3)})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
      if (view.dim > 0.001) {
        ctx.fillStyle = `rgba(${GREY_BOX},${Math.min(1, view.dim).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();
    },
  };
}
