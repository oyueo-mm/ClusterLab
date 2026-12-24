import type { EventKind, Trace } from "../engine/types";

/** Repetitions shown at full length before a kind of step starts to hurry. */
const LEARN = 3;
/** Longest time, in ms at 1×, the remaining repetitions of one kind may take. */
const REPEAT_BUDGET = 6000;

/**
 * Playback length of every step. The first few steps of each kind keep their own
 * duration, so the idea is readable; the hundredth identical distance check does not.
 * Only time changes: every recorded step is still visited, in order.
 */
export function tracePace(trace: Trace): Float32Array {
  const total = new Map<EventKind, number>(),
    seen = new Map<EventKind, number>();
  for (const step of trace.steps)
    total.set(step.kind, (total.get(step.kind) ?? 0) + 1);
  return Float32Array.from(trace.steps, (step) => {
    const index = seen.get(step.kind) ?? 0;
    seen.set(step.kind, index + 1);
    if (index < LEARN) return step.duration;
    const short = Math.min(
      step.duration,
      REPEAT_BUDGET / (total.get(step.kind)! - LEARN),
    );
    // Ease into the faster tempo instead of lurching.
    const settle = 0.6 ** (index - LEARN + 1);
    return short + (step.duration - short) * settle;
  });
}
