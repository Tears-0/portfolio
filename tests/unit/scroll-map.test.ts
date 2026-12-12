import { describe, expect, it } from 'vitest';
import {
  ANCHORS,
  REST_POINTS,
  SCENES,
  TOTAL_VH,
  beatAt,
  formatYear,
  sceneAt,
  sceneSteps,
  yearAt,
} from '../../src/scenes/registry';

describe('scroll map', () => {
  it('runs from 0 to 1,100 vh with no gaps or overlaps', () => {
    expect(SCENES[0]!.from).toBe(0);
    expect(TOTAL_VH).toBe(1100);
    SCENES.forEach((scene, i) => {
      expect(scene.to).toBeGreaterThan(scene.from);
      if (i > 0) expect(scene.from).toBe(SCENES[i - 1]!.to);
    });
  });

  it('alternates acts and transitions, furthest future first', () => {
    expect(SCENES.map((s) => s.kind)).toEqual([
      'act',
      'transition',
      'act',
      'transition',
      'act',
      'transition',
      'act',
    ]);
    expect(SCENES.filter((s) => s.kind === 'act').map((s) => s.era)).toEqual([
      '2999',
      '2099',
      'now',
      '1999',
    ]);
  });

  it('keeps every beat inside its scene, with unique ids', () => {
    for (const scene of SCENES) {
      const ids = scene.beats.map((b) => b.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const beat of scene.beats) {
        expect(beat.from).toBeGreaterThanOrEqual(scene.from);
        expect(beat.to).toBeLessThanOrEqual(scene.to);
        if (beat.rest !== undefined) {
          expect(beat.rest).toBeGreaterThanOrEqual(beat.from);
          expect(beat.rest).toBeLessThanOrEqual(beat.to);
        }
      }
    }
  });

  it('shows no content during transitions: rest points live only in acts', () => {
    for (const rest of REST_POINTS) {
      expect(SCENES.find((s) => s.id === rest.scene)!.kind).toBe('act');
    }
  });

  it('lists rest points in scroll order, each one beat apart', () => {
    const vhs = REST_POINTS.map((r) => r.vh);
    expect(vhs).toEqual([...vhs].sort((a, b) => a - b));
    expect(new Set(vhs).size).toBe(vhs.length);
  });

  it('maps every deep link in the spec to a rest point', () => {
    expect(ANCHORS).toEqual({
      top: 0,
      stars: 100,
      earth: 280,
      room: 520,
      works: 780,
      contact: 1080,
    });
  });

  it('finds the scene and beat under a scroll position', () => {
    expect(sceneAt(0).id).toBe('act-2999');
    expect(sceneAt(150).id).toBe('contraction');
    expect(sceneAt(500).id).toBe('act-now');
    expect(sceneAt(1100).id).toBe('act-1999');
    expect(beatAt(100)?.id).toBe('starmap');
    expect(beatAt(340)?.id).toBe('windows');
    expect(beatAt(820)?.id).toBe('project-1');
    expect(beatAt(1080)?.id).toBe('contact');
  });

  it('gives every transition one point of light, where the travel cuts in', () => {
    for (const scene of SCENES) {
      if (scene.kind === 'act') expect(scene.light).toBeUndefined();
      else expect(scene.light).toBeGreaterThan(scene.from);
      if (scene.light !== undefined) expect(scene.light).toBeLessThan(scene.to);
    }
  });
});

describe('gauge year readout', () => {
  it('starts at 2999.00 and ticks down as the stars move', () => {
    expect(formatYear(0)).toBe('2999.00');
    expect(formatYear(10)).toBe('2998.97');
    expect(formatYear(300)).toMatch(/^\d{4}$/);
  });

  it('lands on each era year at the start of its act, and holds Now through the room', () => {
    expect(yearAt(250)).toBe(2099);
    expect(yearAt(500)).toBe(2026);
    expect(yearAt(600)).toBe(2026);
    expect(yearAt(750)).toBe(1999);
    expect(yearAt(1100)).toBeLessThanOrEqual(1999);
  });

  it('never runs forward in time', () => {
    for (let vh = 1; vh <= TOTAL_VH; vh++) expect(yearAt(vh)).toBeLessThanOrEqual(yearAt(vh - 1));
  });
});

describe('scene distance (preloading and dormancy)', () => {
  it('counts the scenes between a scene and the visitor', () => {
    expect(sceneSteps('act-2099', 300)).toBe(0);
    expect(sceneSteps('contraction', 300)).toBe(1);
    expect(sceneSteps('noon', 300)).toBe(1);
    expect(sceneSteps('act-2999', 300)).toBe(2);
    expect(sceneSteps('act-1999', 300)).toBe(4);
  });
});
