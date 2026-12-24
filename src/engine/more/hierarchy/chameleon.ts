/**
 * CHAMELEON: G. Karypis, E.-H. Han, V. Kumar (1999), Chameleon: Hierarchical Clustering
 * Using Dynamic Modeling. IEEE Computer 32(8), 68–75.
 * Phase 1 cuts the k-nearest-neighbour graph, always the largest part first, until no
 * part exceeds the size limit. Phase 2 merges the pair with the largest RI·RC^α.
 * Differences: the bisection is a single-level graph growing + Fiduccia–Mattheyses
 * search (graph.ts) instead of the multilevel hMETIS library; similarity is
 * 1/(1+d/mean edge length); a part whose own bisector cuts no edge (one point, or
 * already disconnected) borrows the mean edge weight so RI and RC stay finite.
 */
import type { MoreEngine } from "../spec";
import { narrator, rowsOf, wholeK } from "../kit";
import { dendrogram, steadyLabels } from "./common";
import { bisect, knnGraph, type WeightedGraph } from "./graph";

/** Total and number of edges between two vertex sets. */
export function between(g: WeightedGraph, a: number[], b: number[]) {
  const other = new Set(b);
  let weight = 0,
    count = 0;
  for (const i of a)
    for (const [j, w] of g.neighbours[i])
      if (other.has(j)) {
        weight += w;
        count++;
      }
  return { weight, count };
}
/** Relative interconnectivity and closeness from the bisectors of both parts. */
export function relative(
  cross: { weight: number; count: number },
  a: { size: number; weight: number; count: number },
  b: { size: number; weight: number; count: number },
) {
  if (!cross.count) return { ri: 0, rc: 0 };
  const mean = (v: { weight: number; count: number }) => v.weight / v.count;
  return {
    ri: cross.weight / ((a.weight + b.weight) / 2),
    rc:
      mean(cross) / ((a.size * mean(a) + b.size * mean(b)) / (a.size + b.size)),
  };
}
export const chameleon: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = wholeK(o, n),
    say = narrator(r);
  if (!Number.isSafeInteger(o.neighbors) || o.neighbors < 1)
    throw new Error("이웃 수는 1 이상의 정수여야 합니다.");
  if (!Number.isSafeInteger(o.minSize) || o.minSize < 1)
    throw new Error("조각 크기는 1 이상의 정수여야 합니다.");
  const g = knnGraph(rows, Math.min(o.neighbors, n - 1));
  const edges = (label?: number[]) =>
    g.neighbours.flatMap((row, a) =>
      [...row]
        .filter(([b]) => b > a && (!label || label[a] === label[b]))
        .map(([b, weight]) => ({ a, b, weight })),
    );
  const links = edges();
  let labels = rows.map(() => 0);
  say(
    "graph",
    "knn",
    `점마다 가까운 점 ${Math.min(o.neighbors, n - 1)}개와 이어 그래프를 만듭니다. 간선 ${links.length}개`,
    { labels, edges: links },
    { facts: { 조각: 1, 간선: links.length } },
  );
  let parts = [rows.map((_, i) => i)],
    seed = o.seed;
  for (;;) {
    const at = parts.reduce(
        (best, p, i) => (p.length > parts[best].length ? i : best),
        0,
      ),
      largest = parts[at];
    if (largest.length <= o.minSize || largest.length < 2) break;
    const cut = bisect(g, largest, 0.25, seed++);
    parts = [...parts.filter((_, i) => i !== at), ...cut.parts];
    labels = steadyLabels(parts, labels);
    say(
      "split",
      "partition",
      `가장 큰 조각을 끊기는 간선이 적도록 둘로 나눕니다. 끊긴 간선 ${cut.count}개`,
      { labels, edges: edges(labels), focus: largest },
      { facts: { 조각: parts.length, "끊긴 무게": cut.weight } },
    );
  }
  const inner = (ids: number[]) => {
    const c = ids.length > 1 ? bisect(g, ids, 0.4, o.seed) : undefined;
    return c?.count
      ? { size: ids.length, weight: c.weight, count: c.count }
      : { size: ids.length, weight: g.mean, count: 1 };
  };
  const tree = dendrogram(parts.length);
  parts.forEach((p, i) => (tree.nodes[i].size = p.length));
  let clusters = parts.map((ids, node) => ({ ids, node, own: inner(ids) }));
  const score = (a: number, b: number) => {
    const { ri, rc } = relative(
      between(g, clusters[a].ids, clusters[b].ids),
      clusters[a].own,
      clusters[b].own,
    );
    return { a, b, ri, rc, value: ri * rc ** o.alpha };
  };
  say(
    "aggregate",
    "ready",
    `작은 조각 ${parts.length}개에서 다시 합치기 시작합니다.`,
    { focus: [], tree: tree.nodes },
  );
  while (clusters.length > k) {
    const pairs = clusters
      .flatMap((_, a) => clusters.slice(0, a).map((_, b) => score(b, a)))
      .filter((p) => p.value > 0)
      .sort((x, y) => y.value - x.value);
    if (!pairs.length) break;
    const { a, b, ri, rc, value } = pairs[0],
      A = clusters[a],
      B = clusters[b],
      ids = [...A.ids, ...B.ids],
      inB = new Set(B.ids);
    say(
      "distance",
      "compare",
      `서로 가장 잘 이어진 두 조각을 찾습니다. 연결성 ${ri.toFixed(2)}, 근접성 ${rc.toFixed(2)}`,
      {
        focus: ids,
        edges: links.filter(
          (e) =>
            (A.ids.includes(e.a) && inB.has(e.b)) ||
            (A.ids.includes(e.b) && inB.has(e.a)),
        ),
      },
      {
        table: {
          title: "합칠 후보",
          columns: ["크기", "연결성 RI", "근접성 RC", "점수"],
          rows: pairs
            .slice(0, 6)
            .map((p) => [
              `${clusters[p.a].ids.length} + ${clusters[p.b].ids.length}`,
              p.ri,
              p.rc,
              p.value,
            ]),
        },
      },
    );
    const node = tree.join(A.node, B.node, parts.length - clusters.length + 1);
    clusters = [
      ...clusters.filter((_, i) => i !== a && i !== b),
      { ids, node, own: inner(ids) },
    ];
    labels = steadyLabels(
      clusters.map((c) => c.ids),
      labels,
    );
    say(
      "merge",
      "merge",
      `두 조각을 합칩니다. 남은 조각 ${clusters.length}개`,
      {
        labels,
        tree: tree.nodes,
        metric: [...r.state.metric, value],
        metricName: "합칠 때의 점수 RI·RCᵅ",
      },
      { facts: { 조각: clusters.length, 연결성: ri, 근접성: rc } },
    );
  }
  labels = steadyLabels(
    clusters.map((c) => c.ids),
    labels,
    true,
  );
  say(
    "finish",
    "done",
    clusters.length > k
      ? `이어진 간선이 더 없어 군집 ${clusters.length}개에서 멈춥니다.`
      : `군집 ${clusters.length}개가 남아 멈춥니다.`,
    { labels, focus: [], edges: edges(labels) },
    {},
    { clusters: clusters.length, parts: parts.length },
  );
};
