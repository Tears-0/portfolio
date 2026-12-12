/**
 * The modem in the mail window's status bar. While a message is on its way it plays a 1999
 * dial-up handshake: for the eye only, and silent. The plain status line beside it says what is
 * really happening, and is what screen readers hear.
 */
export interface ModemStep {
  label: string;
  /** How long the step shows; the last one holds until the message has an answer. */
  ms: number;
}

export const HANDSHAKE: readonly ModemStep[] = [
  { label: 'DIALLING', ms: 450 },
  { label: 'RINGING', ms: 450 },
  { label: 'HANDSHAKE', ms: 800 },
  { label: 'CONNECTED', ms: 300 },
];

/** The modem at rest, and when a message did not get through. */
export const MODEM_READY = 'READY';
export const MODEM_FAILED = 'NO CARRIER';

export const HANDSHAKE_MS = HANDSHAKE.reduce((sum, step) => sum + step.ms, 0);

/** The label showing `elapsed` ms into the handshake. */
export function handshakeAt(elapsed: number): string {
  let until = 0;
  for (const step of HANDSHAKE) {
    until += step.ms;
    if (elapsed < until) return step.label;
  }
  return HANDSHAKE[HANDSHAKE.length - 1]!.label;
}

export interface Handshake {
  /** Resolves once the whole handshake has been seen. */
  done: Promise<void>;
  /** Cuts it short (the message failed, or the window is going away). */
  stop(): void;
}

/** Plays the handshake through `show`. With reduced motion it goes straight to the last step. */
export function playHandshake(show: (label: string) => void, instant: boolean): Handshake {
  if (instant) {
    show(handshakeAt(HANDSHAKE_MS));
    return { done: Promise.resolve(), stop() {} };
  }
  const timers: number[] = [];
  let finish = () => {};
  const done = new Promise<void>((resolve) => (finish = resolve));
  let at = 0;
  for (const step of HANDSHAKE) {
    if (at === 0) show(step.label);
    else timers.push(window.setTimeout(() => show(step.label), at));
    at += step.ms;
  }
  timers.push(window.setTimeout(finish, HANDSHAKE_MS));
  return {
    done,
    stop() {
      for (const timer of timers) window.clearTimeout(timer);
      finish();
    },
  };
}
