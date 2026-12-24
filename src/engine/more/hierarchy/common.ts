import type { TreeNode } from "../../types";
import { disjoint, UNSEEN } from "../kit";

/**
 * Labels for `groups` that keep the colour most members already had, largest
 * group first. With `compact` the result only uses 0 … groups.length-1.
 * Points in no group stay UNSEEN.
 */
export function steadyLabels(
  groups: number[][],
  previous: number[],
  compact = false,
): number[] {
  const labels = previous.map(() => UNSEEN),
    used = new Set<number>(),
    waiting: number[][] = [];
  const paint = (ids: number[], label: number) => {
    used.add(label);
    for (const i of ids) labels[i] = label;
  };
  const order = [...groups].sort((a, b) => b.length - a.length);
  for (const ids of order) {
    const votes = new Map<number, number>();
    for (const i of ids)
      if (previous[i] >= 0)
        votes.set(previous[i], (votes.get(previous[i]) ?? 0) + 1);
    const choice = [...votes]
      .sort((a, b) => b[1] - a[1] || a[0] - b[0])
      .find(([l]) => !used.has(l) && (!compact || l < groups.length));
    if (choice) paint(ids, choice[0]);
    else waiting.push(ids);
  }
  let next = 0;
  for (const ids of waiting) {
    while (used.has(next)) next++;
    paint(ids, next);
  }
  return labels;
}
/** Groups of equal keys, in order of first appearance; negative keys are skipped. */
export function groupsOf(keys: number[]): number[][] {
  const groups = new Map<number, number[]>();
  keys.forEach((key, i) => {
    if (key < 0) return;
    const ids = groups.get(key);
    if (ids) ids.push(i);
    else groups.set(key, [i]);
  });
  return [...groups.values()];
}
export interface Merge {
  /** One point of each merged cluster. */
  a: number;
  b: number;
  height: number;
}
/** The k clusters left after the first n-k merges. */
export function cut(n: number, merges: Merge[], k: number): number[][] {
  const sets = disjoint(n);
  for (const m of merges.slice(0, Math.max(0, n - k))) sets.union(m.a, m.b);
  return groupsOf(Array.from({ length: n }, (_, i) => sets.find(i)));
}
/** Binary merge tree: leaves 0 … n-1, then one node per merge. */
export function dendrogram(n: number) {
  const nodes: TreeNode[] = Array.from({ length: n }, (_, i) => ({
    id: i,
    size: 1,
    height: 0,
  }));
  return {
    nodes,
    /** Joins two node ids and returns the id of their parent. */
    join(a: number, b: number, height: number) {
      const id = nodes.length;
      nodes[a].parent = nodes[b].parent = id;
      nodes.push({ id, size: nodes[a].size + nodes[b].size, height });
      return id;
    },
  };
}
/** Every step for small input, evenly thinned to about `budget` for large input. */
export const thinned = (total: number, budget = 160) => {
  const stride = Math.max(1, Math.ceil(total / budget));
  return (index: number) => (index + 1) % stride === 0 || index === total - 1;
};
