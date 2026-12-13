import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BAYS, DECK_GAP, STEPS, drop } from '../../src/scenes/act-1999/rack';
import { activeCartridge } from '../../src/scenes/act-1999/scene';
import { SCENES } from '../../src/scenes/registry';

const act = SCENES.find((s) => s.id === 'act-1999')!;
const projects = act.beats.filter((b) => b.id.startsWith('project-'));
const css = readFileSync('src/scenes/act-1999/act-1999.css', 'utf8');

describe('the cartridge rack', () => {
  it('has a bay for every project', () => {
    expect(projects.length).toBe(BAYS);
  });

  it('sends every cartridge to the same slot', () => {
    for (let n = 1; n <= BAYS; n++) {
      const { seated, over } = drop(n);
      // Its bay's row, plus the way down, always comes to the same place.
      expect(seated + (n - 1) * 100).toBeCloseTo(drop(1).seated, 6);
      expect(over).toBeLessThan(seated);
      expect(over).toBeGreaterThan(0);
    }
  });

  it('leaves the last bay clear above a seated cartridge', () => {
    // Its picture is 3.7 units tall, and the shell starts 0.33 below the picture's top edge.
    const top = drop(BAYS).seated / 100 + 0.33 / 3.7;
    expect(top).toBeGreaterThan(1);
  });

  it('keeps the same gap above the deck in the styles', () => {
    expect(css).toContain(`222 / 696 * ${DECK_GAP}`);
  });

  it('seats a cartridge as its window opens, and takes it out as the window closes', () => {
    for (const { rest, from, to } of projects) {
      expect(rest! + STEPS.insert[1]).toBe(from);
      expect(rest! + STEPS.eject[0]).toBeGreaterThan(to - 6);
      expect(rest! + STEPS.eject[0]).toBeLessThan(to);
    }
  });

  it('lights the cartridge that is on its way, from the moment it leaves its bay', () => {
    projects.forEach(({ rest }, i) => {
      expect(activeCartridge(rest! + STEPS.out[0], act.beats)).toBe(i + 1);
      expect(activeCartridge(rest! + STEPS.out[0] - 0.01, act.beats)).toBe(i);
    });
  });

  it('has the slot empty again before the next cartridge comes to it', () => {
    for (let i = 0; i + 1 < projects.length; i++)
      expect(projects[i]!.rest! + STEPS.eject[1]).toBeLessThan(
        projects[i + 1]!.rest! + STEPS.insert[0],
      );
  });

  it('takes its steps in order, one starting where the last ended', () => {
    expect(STEPS.out[1]).toBe(STEPS.down[0]);
    expect(STEPS.down[1]).toBe(STEPS.insert[0]);
    expect(STEPS.eject[1]).toBe(STEPS.up[0]);
    expect(STEPS.up[1]).toBe(STEPS.home[0]);
  });

  it('shows pictures of 60 KB at most, all three together', () => {
    const size = (what: string) => statSync(`src/assets/art/1999/${what}.webp`).size;
    expect(size('cart') + size('bay') + size('deck')).toBeLessThan(60 * 1024);
  });
});
