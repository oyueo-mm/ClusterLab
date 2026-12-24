import type { SparseGraph } from "../../algorithms/communityCommon";
import { orderGroups } from "../graph/common";

/** Neighbour ids without the node itself. */
export const neighbourIds = (g: SparseGraph) =>
  g.adjacency.map((row, i) => [...row.keys()].filter((j) => j !== i));
/** Item with the largest value; equal values are settled by one random draw. */
export function heaviest<T>(entries: Iterable<[T, number]>, rng: () => number) {
  let top = -Infinity,
    tied: T[] = [];
  for (const [item, value] of entries)
    if (value > top * (1 + 1e-12) || top === -Infinity) {
      top = value;
      tied = [item];
    } else if (value >= top * (1 - 1e-12)) tied.push(item);
  return tied[tied.length > 1 ? Math.floor(rng() * tied.length) : 0];
}
/** Drops groups that lie inside another one; of two equal groups the first stays. */
export function maximalGroups(groups: number[][]) {
  const sets = groups.map((g) => new Set(g));
  return groups.filter(
    (g, a) =>
      !groups.some(
        (h, b) =>
          a !== b &&
          (h.length > g.length || (h.length === g.length && b < a)) &&
          g.every((i) => sets[b].has(i)),
      ),
  );
}
/** Weight of the links from every node to every group. */
export function linksInto(g: SparseGraph, groups: number[][]) {
  const sets = groups.map((own) => new Set(own));
  return (i: number, c: number) => {
    let sum = 0;
    g.adjacency[i].forEach((w, j) => {
      if (j !== i && sets[c].has(j)) sum += w;
    });
    return sum;
  };
}
/** One label a node: the group it is bound to most strongly. `none` for nodes in no group. */
export function strongest(
  groups: number[][],
  n: number,
  strength: (i: number, c: number) => number,
  none: number,
) {
  const labels = Array(n).fill(none) as number[],
    best = Array(n).fill(-Infinity) as number[];
  groups.forEach((own, c) =>
    own.forEach((i) => {
      const s = strength(i, c);
      if (s > best[i]) {
        best[i] = s;
        labels[i] = c;
      }
    }),
  );
  return labels;
}
/** Compact labels, colour shares and a member table of an overlapping result. */
export function cover(
  found: number[][],
  n: number,
  strength: (i: number, c: number) => number,
) {
  const final = orderGroups(found, strongest(found, n, strength, -1)),
    share = Array.from({ length: n }, () => [] as [number, number][]);
  final.groups.forEach((own, c) =>
    own.forEach((i) => share[i].push([c, strength(i, final.order[c])])),
  );
  const responsibilities = share.map((own) => {
    if (!own.length) return [];
    const total = own.reduce((s, [, v]) => s + v, 0),
      row = Array(final.groups.length).fill(0) as number[];
    for (const [c, v] of own) row[c] = total > 0 ? v / total : 1 / own.length;
    return row;
  });
  return {
    /** order[c]: where final group c stands in `found`. */
    order: final.order,
    groups: final.groups,
    labels: final.labels,
    responsibilities,
    shared: share.filter((own) => own.length > 1).length,
    outside: share.filter((own) => !own.length).length,
    table: {
      title: "모임별 노드",
      columns: ["모임", "노드 수", "노드"],
      rows: final.groups.map((g, c) => [
        c + 1,
        g.length,
        [...g]
          .sort((a, b) => a - b)
          .map((i) => i + 1)
          .join(", "),
      ]),
    },
  };
}
export const coverText = (c: {
  groups: number[][];
  shared: number;
  outside: number;
}) =>
  `모임 ${c.groups.length}개를 얻습니다. 노드 ${c.shared}개는 두 모임 이상에 속합니다.${
    c.outside ? ` ${c.outside}개는 어디에도 속하지 않습니다.` : ""
  }`;
