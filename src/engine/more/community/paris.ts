/**
 * Paris: Bonald, Charpentier, Galland & Hollocou (2018), Hierarchical Graph Clustering
 * using Node Pair Sampling. Clusters a and b are p(a)p(b)/p(a,b) apart, where p comes
 * from drawing an edge at random; the distance is reducible, so the nearest-neighbour
 * chain finds the whole dendrogram without a global minimum search.
 * Choices made here: self loops are left out, ties go to the previous chain element and
 * then to the lowest id, parts of the graph with no link between them are never joined
 * (the authors' code joins them at infinite distance), and the cut takes K clusters.
 */
import type { MoreEngine } from "../spec";
import type { SparseGraph } from "../../algorithms/communityCommon";
import { wholeK } from "../kit";
import {
  cut,
  dendrogram,
  steadyLabels,
  thinned,
  type Merge,
} from "../hierarchy/common";
import { graphIntro, openGraph } from "../graph/common";

/** Every merge in the order the chain finds it. */
export function* chainMerges(g: SparseGraph): Generator<{
  kind: "start" | "extend" | "merge" | "alone";
  chain: number[];
  distance: number;
  /** Merged slots; the union lives on in `a`. */
  a: number;
  b: number;
}> {
  const n = g.adjacency.length,
    links = g.adjacency.map(
      (row, i) => new Map([...row].filter(([j]) => j !== i)),
    ),
    weight = links.map((row) => [...row.values()].reduce((s, w) => s + w, 0)),
    total = weight.reduce((s, w) => s + w, 0),
    alive = new Set(links.keys());
  const chain: number[] = [];
  while (alive.size) {
    if (!chain.length) {
      const [first] = alive;
      chain.push(first);
      yield { kind: "start", chain, distance: 0, a: first, b: first };
    }
    const top = chain.at(-1)!,
      previous = chain.at(-2);
    let near = -1,
      best = Infinity;
    links[top].forEach((w, j) => {
      const d = (weight[top] * weight[j]) / (w * total);
      if (
        d < best ||
        (d === best && near !== previous && (j === previous || j < near))
      ) {
        best = d;
        near = j;
      }
    });
    if (near < 0) {
      // No link leaves this cluster: a finished part of the graph.
      alive.delete(top);
      chain.pop();
      yield { kind: "alone", chain, distance: 0, a: top, b: top };
      continue;
    }
    if (near !== previous) {
      chain.push(near);
      yield { kind: "extend", chain, distance: best, a: near, b: top };
      continue;
    }
    chain.length -= 2;
    const a = Math.min(top, near),
      b = Math.max(top, near);
    links[a].delete(b);
    links[b].forEach((w, j) => {
      if (j === a) return;
      links[a].set(j, (links[a].get(j) ?? 0) + w);
      links[j].set(a, links[a].get(j)!);
      links[j].delete(b);
    });
    links[b].clear();
    weight[a] += weight[b];
    alive.delete(b);
    yield { kind: "merge", chain, distance: best, a, b };
  }
  return n;
}
export const paris: MoreEngine = (points, o, r, input) => {
  const { graph, edges, say, made } = openGraph(points, o, r, input),
    n = points.length,
    k = wholeK(o, n),
    shown = thinned(n - 1),
    tree = dendrogram(n),
    members = points.map((_, i) => [i]),
    middle = points.map((p) => ({ x: p.x, y: p.y })),
    node = points.map((_, i) => i),
    merges: Merge[] = [];
  say("graph", "graph", graphIntro(made, edges.length), { edges });
  say(
    "initialize",
    "start",
    "모든 노드를 따로 떨어진 군집으로 둡니다.",
    { tree: tree.nodes },
    { facts: { "사슬 길이": 0, 병합: 0 } },
  );
  for (const event of chainMerges(graph)) {
    const { kind, chain, a, b, distance } = event,
      visible = merges.length < 4 || shown(merges.length);
    const curves =
      chain.length > 1
        ? [{ points: chain.map((c) => ({ ...middle[c] })) }]
        : [];
    if (kind === "merge") {
      merges.push({ a: members[a][0], b: members[b][0], height: distance });
      node[a] = tree.join(node[a], node[b], distance);
      const sa = members[a].length,
        sb = members[b].length;
      middle[a] = {
        x: (sa * middle[a].x + sb * middle[b].x) / (sa + sb),
        y: (sa * middle[a].y + sb * middle[b].y) / (sa + sb),
      };
      members[a] = [...members[a], ...members[b]];
      members[b] = [];
      if (visible)
        say(
          "merge",
          "reciprocal",
          `서로가 가장 가까운 두 군집을 합칩니다. 거리 ${distance.toFixed(3)}`,
          {
            labels: steadyLabels(
              members.filter((m) => m.length > 1),
              r.state.labels,
            ),
            focus: members[a],
            tree: tree.nodes,
            metric: merges.map((m) => m.height),
            metricName: "찾은 순서의 병합 거리",
          },
          {
            curves,
            facts: { "사슬 길이": chain.length, 병합: merges.length },
          },
        );
    } else if (visible)
      say(
        "visit",
        kind,
        kind === "start"
          ? "남은 군집 하나에서 새 사슬을 시작합니다."
          : kind === "extend"
            ? `표본으로 함께 뽑힐 비율이 가장 높은 군집으로 사슬을 잇습니다. 거리 ${distance.toFixed(3)}`
            : "이어진 군집이 더 없어 이 덩어리를 마칩니다.",
        { focus: members[a] },
        { curves, facts: { "사슬 길이": chain.length, 병합: merges.length } },
      );
  }
  const sorted = merges
      .map((m, i) => ({ m, i }))
      .sort((x, y) => x.m.height - y.m.height || x.i - y.i)
      .map((v) => v.m),
    groups = cut(n, sorted, k),
    done = Math.min(sorted.length, n - k),
    logs = sorted.map((m) => Math.log10(m.height));
  // The widest step on the log scale, searched in the upper half as in cdlib.
  let gap = 0,
    wide = 0;
  for (let i = Math.max(1, Math.floor(logs.length / 2)); i < logs.length; i++)
    if (logs[i] - logs[i - 1] > gap) {
      gap = logs[i] - logs[i - 1];
      wide = n - i;
    }
  say(
    "extract",
    "cut",
    groups.length > k
      ? `서로 이어지지 않은 덩어리가 있어 군집은 ${groups.length}개보다 줄지 않습니다.`
      : `병합을 거리순으로 다시 세워 군집 ${groups.length}개가 남는 곳에서 자릅니다.`,
    {
      labels: steadyLabels(groups, r.state.labels, true),
      focus: [],
      metric: sorted.map((m) => m.height),
      metricName: "거리순 병합 거리",
    },
    {
      curves: [],
      bars: {
        title: "병합 거리의 상용로그",
        values: logs,
        ...(done > 0 && done < logs.length
          ? { threshold: (logs[done - 1] + logs[done]) / 2 }
          : {}),
      },
      facts: {
        군집: groups.length,
        ...(wide ? { "거리가 가장 크게 뛰는 K": wide } : {}),
      },
    },
    { clusters: groups.length },
  );
};
