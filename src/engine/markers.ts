import { REST_POINTS, TOTAL_VH, beatAt, sceneAt } from '../scenes/registry';
import { BUDGET_MS, createFrameRecorder } from './frames';
import { isTyping } from './keys';
import { nextRest } from './navigation';

const STORAGE_KEY = 'four-eras:markers';

export interface Markers {
  update(vh: number): void;
}

/**
 * On-screen scroll markers for tuning pacing. Toggle with the ` key; the choice is remembered.
 * While they show, P starts and stops the frame recorder (engine/frames.ts).
 */
export function createMarkers(panel: HTMLElement): Markers {
  const readout = panel.querySelector<HTMLElement>('[data-markers-readout]');
  const report = panel.querySelector<HTMLElement>('[data-markers-frames]');
  let lastVh = 0;
  const recorder = createFrameRecorder(() => sceneAt(lastVh).id);
  const now = panel.querySelector<HTMLElement>('[data-markers-now]');
  for (const mark of panel.querySelectorAll<HTMLElement>('[data-top]')) {
    mark.style.top = mark.dataset.top ?? '0';
    if (mark.dataset.height) mark.style.height = mark.dataset.height;
  }

  const read = () => {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  };
  const write = (value: string) => {
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // Private windows can refuse storage; the toggle still works for this visit.
    }
  };

  panel.hidden = read() === 'off';
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
    if (e.key === '`') {
      panel.hidden = !panel.hidden;
      write(panel.hidden ? 'off' : 'on');
      return;
    }
    if ((e.key === 'p' || e.key === 'P') && !panel.hidden && report) {
      if (!recorder.recording) {
        recorder.start();
        report.textContent = '● recording frames: scroll the descent, then press P';
        return;
      }
      const s = recorder.stop();
      const verdict = s.over === 0 ? 'pass' : `${s.over} over ${BUDGET_MS} ms`;
      const scenes = s.scenes.map(
        ({ scene, stats: t }) =>
          `${scene.padEnd(13)}${String(t.frames).padStart(5)} fr  p95 ${t.p95.toFixed(1).padStart(5)}  worst ${t.worst.toFixed(1).padStart(6)}  over ${t.over}`,
      );
      report.textContent = [
        `${s.frames} frames · worst ${s.worst.toFixed(1)} ms (${s.worstIn}) · p95 ${s.p95.toFixed(1)} ms · ${s.fps} fps · ${verdict}`,
        ...scenes,
      ].join('\n');
    }
  });

  return {
    update(vh) {
      lastVh = vh;
      if (now) now.style.setProperty('--at', String(Math.min(1, Math.max(0, vh / TOTAL_VH))));
      if (!readout || panel.hidden) return;
      const scene = sceneAt(vh);
      const beat = beatAt(vh);
      const atRest = REST_POINTS.find((r) => Math.abs(r.vh - vh) < 0.75);
      const next = nextRest(vh);
      readout.textContent = [
        `vh ${vh.toFixed(1)} / ${TOTAL_VH}`,
        `${scene.id}  ${scene.from}–${scene.to}`,
        beat ? `${beat.frames}  ${beat.label}` : '—',
        atRest
          ? `● at rest ${atRest.vh}`
          : `next rest ${next ?? '—'}${next === undefined ? '' : ` (${Math.round(next - vh)} vh)`}`,
      ].join('\n');
    },
  };
}
