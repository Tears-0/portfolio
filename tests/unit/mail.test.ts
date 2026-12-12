import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clientErrors } from '../../src/scenes/act-1999/mail';
import {
  HANDSHAKE,
  HANDSHAKE_MS,
  handshakeAt,
  playHandshake,
} from '../../src/scenes/act-1999/modem';
import { nextTab } from '../../src/scenes/act-1999/tabs';
import { SCENES } from '../../src/scenes/registry';
import { validate } from '../../worker/contact';

describe('the mail window’s own checks', () => {
  const good = { name: 'Ada', email: 'ada@example.org', subject: '', message: 'Hello' };

  it('lets a message without a subject through', () => {
    expect(clientErrors(good)).toEqual({});
  });

  it('finds the same gaps as the Worker, in the same words', () => {
    const empty = { name: ' ', email: '', subject: '', message: '' };
    expect(clientErrors(empty)).toEqual(validate(empty).errors);
    const typo = { ...good, email: 'ada@example' };
    expect(clientErrors(typo)).toEqual(validate(typo).errors);
  });
});

describe('the modem handshake', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  vi.stubGlobal('window', globalThis);

  it('names the step for any moment, and holds the last one', () => {
    expect(handshakeAt(0)).toBe('DIALLING');
    expect(handshakeAt(HANDSHAKE[0]!.ms)).toBe('RINGING');
    expect(handshakeAt(HANDSHAKE_MS * 10)).toBe('CONNECTED');
  });

  it('stays short: nobody waits more than two seconds for an effect', () => {
    expect(HANDSHAKE_MS).toBeLessThanOrEqual(2000);
    // And calm: no label changes more than three times a second.
    for (const step of HANDSHAKE.slice(0, -1)) expect(step.ms).toBeGreaterThan(333);
  });

  it('plays every step in order, then finishes', async () => {
    const seen: string[] = [];
    const finished = vi.fn();
    void playHandshake((label) => seen.push(label), false).done.then(finished);
    await vi.advanceTimersByTimeAsync(HANDSHAKE_MS - 1);
    expect(seen).toEqual(HANDSHAKE.map((s) => s.label));
    expect(finished).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(finished).toHaveBeenCalled();
  });

  it('stops where it is when the message fails', async () => {
    const seen: string[] = [];
    const handshake = playHandshake((label) => seen.push(label), false);
    handshake.stop();
    await handshake.done;
    await vi.advanceTimersByTimeAsync(HANDSHAKE_MS);
    expect(seen).toEqual(['DIALLING']);
  });

  it('is one still step with reduced motion', async () => {
    const seen: string[] = [];
    await playHandshake((label) => seen.push(label), true).done;
    expect(seen).toEqual(['CONNECTED']);
  });
});

describe('a project window’s tabs', () => {
  it('moves with the arrows, wraps, and leaves every other key alone', () => {
    expect(nextTab('ArrowRight', 0, 2)).toBe(1);
    expect(nextTab('ArrowRight', 1, 2)).toBe(0);
    expect(nextTab('ArrowLeft', 0, 2)).toBe(1);
    expect(nextTab('Home', 1, 2)).toBe(0);
    expect(nextTab('End', 0, 2)).toBe(1);
    expect(nextTab('PageDown', 0, 2)).toBeUndefined();
    expect(nextTab('Tab', 0, 2)).toBeUndefined();
  });
});

describe('the last window', () => {
  it('closes before the mail window’s rest point, so nothing covers the form', () => {
    const beats = SCENES.find((s) => s.id === 'act-1999')!.beats;
    const beat = (id: string) => beats.find((b) => b.id === id)!;
    expect(beat('last').from).toBeGreaterThanOrEqual(beat('console').to);
    expect(beat('last').to).toBeLessThan(beat('contact').rest!);
  });
});
