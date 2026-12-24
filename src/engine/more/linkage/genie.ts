/**
 * Genie: M. Gagolewski, M. Bartoszuk, A. Cena (2016), Genie: A new, fast, and
 * outlier-resistant hierarchical clustering algorithm. Information Sciences 363, 8–23.
 * Single linkage over the minimum spanning tree, except that whenever the Gini index of
 * the cluster sizes exceeds the threshold, a smallest cluster must take part in the merge.
 *
 * Choices: the tree is found with Prim over all pairs, the lightest admissible edge by a
 * plain scan (the genieclust package uses skip lists), merging stops at K, and tree
 * heights are lifted to their children's because forced merges are not monotone.
 */
import type { MoreEngine } from "../spec";
import { narrator, rowsOf, wholeK } from "../kit";
import { dendrogram, steadyLabels, thinned } from "../hierarchy/common";
import { growTree, range, spanningTree } from "./common";

/** Normalized Gini index: 0 for equal sizes, 1 when one cluster holds everything. */
export function gini(sizes: number[]): number {
  const k = sizes.length;
  if (k < 2) return 0;
  const sorted = [...sizes].sort((a, b) => b - a);
  let top = 0,
    total = 0;
  sorted.forEach((c, i) => {
    top += (k - 2 * i - 1) * c;
    total += c;
  });
  return top / ((k - 1) * total);
}
export const genie: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = wholeK(o, n),
    limit = o.threshold,
    say = narrator(r);
  if (!(limit >= 0 && limit <= 1))
    throw new Error("지니 임계값은 0과 1 사이여야 합니다.");
  say("initialize", "start", "점마다 군집 하나로 시작합니다.");
  const found = spanningTree(rows);
  growTree(say, found);
  const waiting = found
      .map((e, i) => ({ ...e, i }))
      .sort((x, y) => x.weight - y.weight || x.i - y.i),
    where = range(n),
    groups = new Map(range(n).map((i) => [i, [i]])),
    tree = dendrogram(n),
    node = range(n),
    used: { a: number; b: number; weight: number }[] = [],
    history: number[] = [],
    shown = thinned(n - k, 130);
  let forcedCount = 0;
  for (let step = 0; step < n - k; step++) {
    const sizes = [...groups.values()].map((g) => g.length),
      before = gini(sizes),
      forced = before > limit,
      least = Math.min(...sizes),
      size = (i: number) => groups.get(where[i])!.length,
      at = forced
        ? waiting.findIndex((e) => size(e.a) === least || size(e.b) === least)
        : 0,
      [edge] = waiting.splice(at, 1),
      a = where[edge.a],
      b = where[edge.b],
      small = Math.min(size(edge.a), size(edge.b));
    if (at > 0) forcedCount++;
    const joined = [...groups.get(a)!, ...groups.get(b)!];
    groups.delete(b);
    groups.set(a, joined);
    for (const i of joined) where[i] = a;
    node[a] = tree.join(
      node[a],
      node[b],
      Math.max(
        edge.weight,
        tree.nodes[node[a]].height,
        tree.nodes[node[b]].height,
      ),
    );
    used.push({ a: edge.a, b: edge.b, weight: edge.weight });
    const after = gini([...groups.values()].map((g) => g.length));
    history.push(after);
    if (!shown(step)) continue;
    say(
      "merge",
      forced ? "balance" : "nearest",
      forced
        ? `군집 크기가 한쪽으로 쏠려 가장 작은 군집(${small}개)부터 합칩니다. 거리 ${edge.weight.toFixed(3)}`
        : `가장 가까운 두 군집을 합칩니다. 거리 ${edge.weight.toFixed(3)}`,
      {
        labels: steadyLabels(
          [...groups.values()].filter((g) => g.length > 1),
          r.state.labels,
        ),
        edges: used,
        focus: [edge.a, edge.b],
        tree: tree.nodes,
        metric: history,
        metricName: "지니 계수",
      },
      {
        facts: {
          군집: groups.size,
          "지니 계수": after,
          "긴 간선을 먼저 쓴 횟수": forcedCount,
        },
        bars: {
          title: "큰 군집부터 나열한 크기",
          values: [...groups.values()]
            .map((g) => g.length)
            .sort((x, y) => y - x)
            .slice(0, 24),
        },
      },
    );
  }
  say(
    "extract",
    "done",
    `군집 ${k}개가 남아 멈춥니다. 크기 순서를 지키느라 가장 짧은 간선을 ${forcedCount}번 건너뛰었습니다.`,
    {
      labels: steadyLabels([...groups.values()], r.state.labels, true),
      edges: used,
      focus: [],
    },
    {},
    { clusters: k, forced: forcedCount },
  );
};
