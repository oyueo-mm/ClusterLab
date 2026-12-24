import type { Trace } from "../engine/types";
import { palette } from "./palette";
import { traceIdentity } from "./identity";

/** Share of points in each palette colour, then noise, then not yet assigned. */
export type Composition = number[];
export const NOISE_BAND = palette.length;
export const WAITING_BAND = palette.length + 1;

/**
 * How the points were divided at evenly spaced moments of the recorded run.
 * The first column is the initial state and the last is the result.
 */
export function traceComposition(trace: Trace, limit: number): Composition[] {
  const total = trace.steps.length,
    n = trace.initial.labels.length,
    columns = Math.min(limit, total + 1),
    identity = traceIdentity(trace),
    result: Composition[] = [];
  let labels = trace.initial.labels,
    owned = false,
    step = 0;
  for (let c = 0; c < columns; c++) {
    const target = columns === 1 ? 0 : Math.round((c * total) / (columns - 1));
    for (; step < target; step++) {
      const { patch, labelChanges } = trace.steps[step];
      if (patch.labels) {
        labels = patch.labels;
        owned = false;
      }
      if (labelChanges) {
        if (!owned) labels = [...labels];
        owned = true;
        for (const change of labelChanges) labels[change.index] = change.after;
      }
    }
    const bands = new Array<number>(WAITING_BAND + 1).fill(0);
    for (const label of identity?.(target) ?? labels)
      bands[
        label >= 0
          ? label % palette.length
          : label === -1
            ? NOISE_BAND
            : WAITING_BAND
      ] += 1 / n;
    result.push(bands);
  }
  return result;
}
