import type { Step, Trace } from "../engine/types";

function changedPoints(step: Step) {
  if (step.labelChanges) return step.labelChanges.length;
  const after = step.patch.labels,
    before = step.undo.labels;
  if (!after || !before) return 0;
  let count = 0;
  for (let i = 0; i < after.length; i++) if (after[i] !== before[i]) count++;
  return count;
}
/** Points relabelled per step, reduced to at most `limit` bars by keeping each peak. */
export function traceActivity(trace: Trace, limit: number) {
  const bars = new Array<number>(Math.min(limit, trace.steps.length)).fill(0);
  trace.steps.forEach((step, i) => {
    const bar = Math.floor((i * bars.length) / trace.steps.length);
    bars[bar] = Math.max(bars[bar], changedPoints(step));
  });
  return bars;
}
