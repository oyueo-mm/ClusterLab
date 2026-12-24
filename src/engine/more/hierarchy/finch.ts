/**
 * FINCH: M. S. Sarfraz, V. Sharma, R. Stiefelhagen (2019), Efficient Parameter-free
 * Clustering Using First Neighbor Relations. CVPR 2019.
 * Links i–j when one is the other's first neighbour or both share one, takes connected
 * components, then repeats on the cluster means. First neighbours are exact (no
 * approximate index), distance is Euclidean, and the authors' optional early-exit rule
 * of the code release is left out. The "k" mode is the paper's refinement: start from
 * the smallest partition with at least K clusters and merge one closest pair at a time.
 */
import type { MoreEngine } from "../spec";
import type { TreeNode } from "../../types";
import {
  disjoint,
  meanOf,
  narrator,
  projector,
  rowsOf,
  sqDist,
  wholeK,
} from "../kit";
import { groupsOf, steadyLabels, thinned } from "./common";

/** Exact nearest other row; the lowest index wins ties. */
export function firstNeighbours(rows: number[][]) {
  return rows.map((row, i) => {
    let near = -1,
      best = Infinity;
    rows.forEach((other, j) => {
      const d = i === j ? Infinity : sqDist(row, other);
      if (d < best) {
        best = d;
        near = j;
      }
    });
    return { id: near, distance: Math.sqrt(best) };
  });
}
export const finch: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    project = projector(points, rows),
    say = narrator(r);
  if (!Number.isSafeInteger(o.level) || o.level < 1)
    throw new Error("단계는 1 이상의 정수여야 합니다.");
  let groups = rows.map((_, i) => [i]);
  const partitions: number[][][] = [],
    tree: TreeNode[] = rows.map((_, i) => ({ id: i, size: 1, height: 0 }));
  let node = rows.map((_, i) => i);
  const means = (g: number[][]) => g.map((ids) => meanOf(rows, ids));
  const counts = () => partitions.map((p, i) => [i + 1, p.length]);
  const table = () => ({
    title: "단계별 군집 수",
    columns: ["단계", "군집 수"],
    rows: counts(),
  });
  say(
    "initialize",
    "start",
    "모든 점을 따로 떨어진 군집으로 둡니다.",
    { tree },
    { facts: { 단계: 0, 군집: n } },
  );
  while (groups.length > 1) {
    const level = partitions.length + 1,
      center = means(groups),
      spot = center.map(project),
      first = firstNeighbours(center),
      sets = disjoint(groups.length),
      shown = thinned(groups.length, 30),
      edges: { a: number; b: number }[] = [],
      curves: { points: { x: number; y: number }[] }[] = [];
    first.forEach(({ id, distance }, i) => {
      // Sharing a first neighbour is covered by both links to it.
      sets.union(i, id);
      if (level === 1) edges.push({ a: i, b: id });
      else curves.push({ points: [spot[i], spot[id]] });
      if (!shown(i)) return;
      const joined = groupsOf(groups.map((_, g) => sets.find(g))).map((gs) =>
        gs.flatMap((g) => groups[g]),
      );
      say(
        "neighbors",
        level === 1 ? "point-links" : "mean-links",
        level === 1
          ? `점마다 가장 가까운 점 하나와 잇습니다. 거리 ${distance.toFixed(3)}`
          : `군집 평균마다 가장 가까운 평균과 잇습니다. 거리 ${distance.toFixed(3)}`,
        {
          labels: steadyLabels(
            joined.filter((ids) => ids.length > 1),
            r.state.labels,
          ),
          edges: level === 1 ? edges : [],
          focus: groups[i],
        },
        { curves, facts: { 단계: level, "이은 수": i + 1 } },
      );
    });
    const parts = groupsOf(groups.map((_, g) => sets.find(g)));
    node = parts.map((gs) => {
      const id = tree.length,
        size = gs.reduce((s, g) => s + groups[g].length, 0);
      for (const g of gs) tree[node[g]].parent = id;
      tree.push({ id, size, height: level });
      return id;
    });
    groups = parts.map((gs) => gs.flatMap((g) => groups[g]));
    partitions.push(groups);
    say(
      "merge",
      "components",
      `이어진 것끼리 묶어 ${level}단계 군집 ${groups.length}개를 만듭니다.`,
      { labels: steadyLabels(groups, r.state.labels), focus: [], tree },
      { facts: { 단계: level, 군집: groups.length }, table: table() },
    );
  }
  let chosen: number[][];
  if (o.selection === "k") {
    const k = wholeK(o, n);
    chosen =
      partitions.findLast((p) => p.length >= k) ?? rows.map((_, i) => [i]);
    say(
      "extract",
      "refine-start",
      `군집이 ${k}개 이상인 가장 거친 단계에서 시작합니다. 군집 ${chosen.length}개`,
      { labels: steadyLabels(chosen, r.state.labels), edges: [] },
      { curves: [], facts: { 군집: chosen.length } },
    );
    const shown = thinned(chosen.length - k, 60);
    for (let step = 0; chosen.length > k; step++) {
      const center = means(chosen),
        first = firstNeighbours(center),
        a = first.reduce(
          (b, f, i) => (f.distance < first[b].distance ? i : b),
          0,
        ),
        b = first[a].id,
        ids = [...chosen[a], ...chosen[b]];
      chosen = [...chosen.filter((_, i) => i !== a && i !== b), ids];
      if (shown(step))
        say(
          "merge",
          "refine",
          `평균이 가장 가까운 한 쌍만 합칩니다. 군집 ${chosen.length}개`,
          { labels: steadyLabels(chosen, r.state.labels), focus: ids },
          {
            curves: [{ points: [project(center[a]), project(center[b])] }],
            facts: { 군집: chosen.length },
          },
        );
    }
  } else chosen = partitions[Math.min(o.level, partitions.length) - 1];
  const labels = steadyLabels(chosen, r.state.labels, true);
  say(
    "extract",
    "choose",
    o.selection === "k"
      ? `군집 ${chosen.length}개에서 멈춥니다.`
      : `${Math.min(o.level, partitions.length)}단계의 군집 ${chosen.length}개를 고릅니다.`,
    {
      labels,
      edges: [],
      focus: [],
      centers: chosen
        .map((ids) => ({
          ...project(meanOf(rows, ids)),
          label: labels[ids[0]],
        }))
        .sort((a, b) => a.label - b.label),
    },
    { curves: [], facts: { 군집: chosen.length } },
    { clusters: chosen.length, levels: partitions.length },
  );
};
