import type { Trace } from "../engine/types";
import { palette } from "./palette";

/**
 * Display colours for label sequences that are renumbered on every merge or split.
 * Walks back from the result: a group keeps the colour of the group it mostly ends
 * up in, and lone points stay neutral until something joins them. The engine's own
 * labels are never changed.
 */
export function stableLabels(sequence: number[][]): number[][] {
  const output: number[][] = Array(sequence.length);
  const final = sequence.at(-1) ?? [];
  let after = (output[sequence.length - 1] = [...final]);
  for (let s = sequence.length - 2; s >= 0; s--) {
    const labels = sequence[s],
      groups = new Map<number, number[]>();
    labels.forEach((label, i) => {
      if (label < 0) return;
      const group = groups.get(label);
      if (group) group.push(i);
      else groups.set(label, [i]);
    });
    const next = labels.map((label) => (label < 0 ? label : -2)),
      used = new Set<number>(),
      waiting = new Map<number, number[]>();
    const claims: [size: number, group: number, colour: number][] = [];
    const overlap = (members: number[], target: number[]) => {
      const counts = new Map<number, number>();
      for (const i of members)
        if (target[i] >= 0)
          counts.set(target[i], (counts.get(target[i]) ?? 0) + 1);
      return [...counts].sort((a, b) => b[1] - a[1]);
    };
    for (const [label, members] of groups) {
      if (members.length < 2) continue;
      waiting.set(label, members);
      for (const [colour, size] of overlap(members, after))
        claims.push([size, label, colour]);
    }
    const give = (label: number, colour: number) => {
      for (const i of waiting.get(label)!) next[i] = colour;
      waiting.delete(label);
      used.add(colour);
    };
    claims.sort((a, b) => b[0] - a[0]);
    for (const [, label, colour] of claims)
      if (waiting.has(label) && !used.has(colour)) give(label, colour);
    for (const [label, members] of [...waiting]) {
      const wanted = overlap(members, final).find(([c]) => !used.has(c));
      const free = palette.findIndex((_, i) => !used.has(i));
      give(label, wanted?.[0] ?? (free >= 0 ? free : members[0]));
    }
    output[s] = after = next;
  }
  return output;
}
/** More groups than colours: only then does recycling the palette mislead. */
export const needsStableColours = (sequence: number[][]) =>
  sequence.some((labels) => {
    let highest = -1;
    for (const label of labels) if (label > highest) highest = label;
    return highest >= palette.length;
  });

/** Display labels by step, or null when the recorded labels are already stable. */
export function traceIdentity(trace: Trace) {
  // CURE draws its representatives in the engine's own label colours.
  if (trace.algorithm === "CURE") return null;
  const indices = [0],
    sequence = [trace.initial.labels];
  const budget = 4_000_000 / Math.max(1, trace.initial.labels.length);
  for (let i = 0; i < trace.steps.length; i++) {
    const step = trace.steps[i];
    if (step.patch.centers?.length || step.centerChanges?.length) return null;
    if (!step.patch.labels && !step.labelChanges?.length) continue;
    let labels = step.patch.labels;
    if (!labels) {
      labels = [...sequence.at(-1)!];
      for (const change of step.labelChanges!)
        labels[change.index] = change.after;
    }
    indices.push(i + 1);
    sequence.push(labels);
    if (sequence.length > budget) return null;
  }
  if (!needsStableColours(sequence)) return null;
  const stable = stableLabels(sequence);
  return (index: number) => {
    let low = 0,
      high = indices.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (indices[middle] <= index) low = middle;
      else high = middle - 1;
    }
    return stable[low];
  };
}
