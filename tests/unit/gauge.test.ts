import { describe, expect, it } from 'vitest';
import {
  MORPHS,
  SEGMENTS,
  TURNS,
  formOf,
  gaugeParts,
  readout,
  restingAt,
  skinAt,
} from '../../src/engine/gauge';
import { REST_POINTS, SCENES, TOTAL_VH } from '../../src/scenes/registry';

/** How much of each era's drawn skin shows at `vh`. */
const drawn = (vh: number) => {
  const { chart, bar, line, pixel } = gaugeParts(vh);
  return { '2999': chart, '2099': bar, now: line, '1999': pixel };
};

describe('the timeline gauge', () => {
  it('knows how to lay out each thing the readout can say', () => {
    expect(formOf('2998.63')).toBe('hundredths');
    expect(formOf('2099')).toBe('year');
    expect(formOf('12 Dec 2026')).toBe('date');
    for (let vh = 0; vh <= TOTAL_VH; vh += 1) {
      expect(formOf(readout(vh)) === 'date', `at ${vh} vh`).toBe(/[A-Z]/i.test(readout(vh)));
    }
  });

  it('wears one skin, whole and alone, through each act', () => {
    for (const scene of SCENES.filter((s) => s.kind === 'act')) {
      for (let vh = scene.from; vh < scene.to; vh += 5) {
        expect(skinAt(vh)).toBe(scene.era);
        const show = drawn(vh);
        for (const [era, opacity] of Object.entries(show)) {
          expect(opacity, `${era} at ${vh} vh`).toBe(era === scene.era ? 1 : 0);
        }
      }
    }
  });

  it('keeps every morph inside the transition between its two eras', () => {
    const within = (spans: readonly (readonly [number, number])[], id: string) => {
      const scene = SCENES.find((s) => s.id === id)!;
      for (const [from, to] of spans) {
        expect(from).toBeLessThan(to);
        expect(from).toBeGreaterThanOrEqual(scene.from);
        expect(to).toBeLessThanOrEqual(scene.to);
      }
      expect(TURNS[id]).toBeGreaterThan(scene.from);
      expect(TURNS[id]).toBeLessThan(scene.to);
    };
    const m = MORPHS;
    within([m.ticksOut, m.chartOut, m.barIn], 'contraction');
    within([m.barWhite, m.barOut, m.cardIn, m.lineIn], 'noon');
    within([m.cardOut, m.bulge, m.lineOut, m.pixelIn], 'boot');
  });

  it('puts the star chart’s ticks out from the bottom up, then raises the neon bar the same way', () => {
    expect(gaugeParts(150).ticks).toBe(SEGMENTS);
    expect(gaugeParts(165).ticks).toBe(SEGMENTS / 2);
    expect(gaugeParts(180).ticks).toBe(0);
    expect(gaugeParts(200)).toMatchObject({ chart: 1, ticks: 0, bar: 0 });
    expect(gaugeParts(245).raised).toBe(SEGMENTS / 2);
    expect(gaugeParts(250)).toMatchObject({ chart: 0, raised: SEGMENTS });
  });

  it('whitens the neon bar, then draws the plain line out of the white', () => {
    expect(gaugeParts(400)).toMatchObject({ white: 0, bar: 1 });
    expect(gaugeParts(428)).toMatchObject({ white: 1, bar: 1, line: 0 });
    expect(gaugeParts(442)).toMatchObject({ bar: 0, line: 1, card: 1 });
  });

  it('bulges the line with the CRT before it becomes the pixel scrollbar', () => {
    expect(gaugeParts(686)).toMatchObject({ bulge: 0, line: 1 });
    expect(gaugeParts(692).card).toBe(0);
    expect(gaugeParts(700)).toMatchObject({ bulge: 1 });
    expect(gaugeParts(706)).toMatchObject({ line: 0, pixel: 1 });
  });

  it('never writes in the Now skin’s dark type once its white card is mostly gone', () => {
    for (let vh = 430; vh <= 750; vh += 1) {
      if (skinAt(vh) === 'now')
        expect(gaugeParts(vh).card, `at ${vh} vh`).toBeGreaterThanOrEqual(0.5);
    }
  });

  it('never leaves the gauge without a skin to show', () => {
    for (let vh = 0; vh <= TOTAL_VH; vh += 1) {
      const most = Math.max(...Object.values(drawn(vh)));
      expect(most, `at ${vh} vh`).toBeGreaterThan(0.15);
    }
  });

  it('reads the year, with hundredths while the stars move, and today’s date in Now', () => {
    const today = new Date(2026, 11, 12);
    expect(readout(0, today)).toBe('2999.00');
    expect(readout(300, today)).toMatch(/^209\d$/);
    expect(readout(499, today)).toMatch(/^20\d\d$/);
    expect(readout(560, today)).toBe('12 Dec 2026');
    expect(readout(900, today)).toMatch(/^199\d$/);
  });

  it('knows when the visitor is on a rest point', () => {
    for (const rest of REST_POINTS) expect(restingAt(rest.vh)).toBe(rest.vh);
    expect(restingAt(200)).toBeUndefined();
  });
});
