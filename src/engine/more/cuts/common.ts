import type { Point } from "../../types";
import type { SparseGraph } from "../../algorithms/communityCommon";

export { fixed, nearest, pacer, positive, whole } from "../density/common";
export { components, range, type Link } from "../linkage/common";
export { groupsOf, steadyLabels } from "../hierarchy/common";
export { teller } from "../modes/common";

/** One movable dot per point: the canvas draws these while the data stay where they are. */
export const movers = (
  rows: number[][],
  labels: number[],
  at: (row: number[]) => Point,
) =>
  rows.map((row, i) => ({
    ...at(row),
    id: i,
    label: labels[i] >= 0 ? labels[i] : -1,
  }));
/** Paths of at most about 150 points through at most 12 recorded positions. */
export function trails(
  history: number[][][],
  labels: number[],
  at: (row: number[]) => Point,
) {
  const last = history.length - 1,
    stride = Math.max(1, Math.ceil(last / 12)),
    kept = history.filter((_, i) => i % stride === 0 || i === last),
    every = Math.max(1, Math.ceil(labels.length / 150));
  return labels.flatMap((label, i) =>
    i % every
      ? []
      : [
          {
            points: kept.map((rows) => at(rows[i])),
            ...(label >= 0 ? { label } : {}),
          },
        ],
  );
}

/**
 * Global minimum cut: Stoer & Wagner (1997). Every phase adds the most tightly connected
 * vertex until one is left; what that last vertex is connected with is the cut of the phase.
 * The last two are then merged. The lightest cut of all phases is a minimum cut.
 * To save phases, vertices that no cut as light as the best known one can part are merged too:
 * when u is added and pull(v) then exceeds that weight, u and v are at least that connected
 * (Nagamochi & Ibaraki 1992). Of equally light phase cuts the most even one is returned.
 * `weights` is a symmetric matrix and is not changed. `side` holds one side of the cut.
 */
export function minimumCut(weights: ArrayLike<number>[]) {
  const n = weights.length,
    w = weights.map((row) => Float64Array.from(row)),
    merged = weights.map((_, i) => [i]),
    phases: { weight: number; side: number[] }[] = [],
    even = (side: number[]) => Math.min(side.length, n - side.length),
    // Splitting off one vertex is a cut as well.
    lone = w.reduce(
      (least, row, i) =>
        Math.min(
          least,
          row.reduce((s, v, j) => (i === j ? s : s + v), 0),
        ),
      Infinity,
    );
  let left = weights.map((_, i) => i),
    best = { weight: Infinity, side: [] as number[] };
  const pull = new Float64Array(n);
  while (left.length > 1) {
    const waiting = left.slice(1),
      limit = Math.min(best.weight, lone) * (1 + 1e-12),
      same: [number, number][] = [];
    let last = left[0],
      before = last;
    for (const j of waiting) {
      pull[j] = w[last][j];
      if (pull[j] > limit) same.push([last, j]);
    }
    while (waiting.length) {
      let q = 0;
      for (let p = 1; p < waiting.length; p++)
        if (pull[waiting[p]] > pull[waiting[q]]) q = p;
      before = last;
      last = waiting[q];
      waiting[q] = waiting[waiting.length - 1];
      waiting.pop();
      if (!waiting.length) break;
      const row = w[last];
      for (const j of waiting)
        if (row[j]) {
          pull[j] += row[j];
          if (pull[j] > limit) same.push([last, j]);
        }
    }
    const phase = { weight: pull[last], side: merged[last] };
    phases.push(phase);
    if (
      phase.weight < best.weight ||
      (phase.weight === best.weight && even(phase.side) > even(best.side))
    )
      best = phase;
    const into = new Map<number, number>(),
      find = (i: number): number => {
        const up = into.get(i);
        return up === undefined ? i : find(up);
      };
    for (const pair of [[before, last], ...same]) {
      const a = find(pair[0]),
        b = find(pair[1]);
      if (a === b) continue;
      into.set(b, a);
      merged[a] = [...merged[a], ...merged[b]];
      for (const j of left)
        if (j !== a && j !== b && !into.has(j)) {
          w[a][j] += w[b][j];
          w[j][a] = w[a][j];
        }
    }
    left = left.filter((j) => !into.has(j));
  }
  return { ...best, phases };
}
/** Different neighbours of every node; weights and self loops do not count. */
export const plainNeighbours = (g: SparseGraph) =>
  g.adjacency.map((row, i) => [...row.keys()].filter((j) => j !== i));
