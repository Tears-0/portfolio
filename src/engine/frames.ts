/**
 * The performance check from the spec's quality bar: "a full descent records no frame over
 * 33 ms on the reference laptop". Press P (with the scroll markers showing) to start
 * recording, scroll the whole descent, press P again: the markers report the frame count, the
 * worst frame, how many went over 33 ms, and the scene where the worst one happened.
 */
export const BUDGET_MS = 33;

export interface FrameStats {
  frames: number;
  worst: number;
  over: number;
  p95: number;
  fps: number;
}

/** Summary of a run of frame durations (ms). */
export function frameStats(durations: readonly number[]): FrameStats {
  if (durations.length === 0) return { frames: 0, worst: 0, over: 0, p95: 0, fps: 0 };
  const sorted = [...durations].sort((a, b) => a - b);
  const total = durations.reduce((s, d) => s + d, 0);
  return {
    frames: durations.length,
    worst: sorted[sorted.length - 1]!,
    over: durations.filter((d) => d > BUDGET_MS).length,
    p95: sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))]!,
    fps: Math.round((durations.length * 1000) / total),
  };
}

/** The same summary for each scene, worst first (most frames over budget, then the worst). */
export function byScene(
  durations: readonly number[],
  labels: readonly string[],
): { scene: string; stats: FrameStats }[] {
  const groups = new Map<string, number[]>();
  durations.forEach((d, i) => {
    const key = labels[i] ?? '—';
    groups.set(key, [...(groups.get(key) ?? []), d]);
  });
  return [...groups]
    .map(([scene, ds]) => ({ scene, stats: frameStats(ds) }))
    .sort((a, b) => b.stats.over - a.stats.over || b.stats.worst - a.stats.worst);
}

export interface FrameRecorder {
  readonly recording: boolean;
  start(): void;
  /** Stops and returns the summary, the scene the worst frame landed in, and each scene's. */
  stop(): FrameStats & { worstIn: string; scenes: ReturnType<typeof byScene> };
}

/** Records every frame's duration, labelled by `where()` (the scene on screen). */
export function createFrameRecorder(where: () => string): FrameRecorder {
  let durations: number[] = [];
  let labels: string[] = [];
  let last = 0;
  let id = 0;
  let recording = false;

  const tick = (now: number) => {
    if (last) {
      durations.push(now - last);
      labels.push(where());
    }
    last = now;
    id = requestAnimationFrame(tick);
  };

  return {
    get recording() {
      return recording;
    },
    start() {
      durations = [];
      labels = [];
      last = 0;
      recording = true;
      id = requestAnimationFrame(tick);
    },
    stop() {
      cancelAnimationFrame(id);
      recording = false;
      const stats = frameStats(durations);
      const worstAt = durations.indexOf(stats.worst);
      return { ...stats, worstIn: labels[worstAt] ?? '—', scenes: byScene(durations, labels) };
    },
  };
}
