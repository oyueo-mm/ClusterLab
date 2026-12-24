/**
 * HCS: Hartuv & Shamir (2000), A clustering algorithm based on graph connectivity, Information
 * Processing Letters 76, 175–181. A graph on n nodes is highly connected when more than n/2
 * edges must be removed to split it. A graph that is not is split along a minimum cut and both
 * sides are treated the same way. Minimum cuts: Stoer & Wagner (1997).
 * Left-over single nodes stay outside; optionally clusters adopt them (a post-processing step the
 * authors propose): a single node joins the cluster it has most links with, if it has at least
 * two links there and more than with other singles; repeated until nothing changes. The paper's
 * exact threshold for adoption could not be checked, so "at least two" is a choice made here.
 * Edge weights are ignored, as in the paper. Disconnected pieces are separated first; that is a
 * minimum cut of size zero. Of several minimum cuts the most even one that was found is used; other
 * choices can give other clusters, and the clusters may depend on the node order.
 */
import type { MoreEngine } from "../spec";
import type { TreeNode } from "../../types";
import { communityGraph } from "../../algorithms/communityCommon";
import { graphIntro } from "../graph/common";
import { NOISE, UNSEEN } from "../kit";
import {
  minimumCut,
  pacer,
  plainNeighbours,
  range,
  steadyLabels,
  teller,
} from "./common";

/** Pieces of the subgraph on `ids`, larger first. */
export function pieces(near: number[][], ids: number[]) {
  const left = new Set(ids),
    out: number[][] = [];
  for (const start of ids) {
    if (!left.delete(start)) continue;
    const own = [start];
    for (let q = 0; q < own.length; q++)
      for (const j of near[own[q]]) if (left.delete(j)) own.push(j);
    out.push(own.sort((a, b) => a - b));
  }
  return out.sort((a, b) => b.length - a.length);
}
/** Minimum cut of the subgraph on `ids`, every edge counting one. */
export function cutOf(near: number[][], ids: number[]) {
  const at = new Map(ids.map((i, q) => [i, q])),
    w = ids.map(() => new Float64Array(ids.length));
  ids.forEach((i, a) => {
    for (const j of near[i]) {
      const b = at.get(j);
      if (b !== undefined) w[a][b] = 1;
    }
  });
  const { weight, side, phases } = minimumCut(w);
  return {
    weight,
    side: side.map((q) => ids[q]).sort((a, b) => a - b),
    phases: phases.map((p) => p.weight),
  };
}
export const hcs: MoreEngine = (points, o, r, input) => {
  const graph = communityGraph(points, o, input),
    near = plainNeighbours(graph),
    n = points.length,
    say = teller(r),
    labels = range(n).map(() => 0),
    edges = graph.edges.filter((e) => e.a !== e.b),
    tree: TreeNode[] = [{ id: 0, size: n, height: 0 }],
    clusters: number[][] = [],
    show = pacer(n, 110, 40);
  let count = 1,
    cuts = 0,
    kept = edges;
  say(
    "graph",
    "graph",
    graphIntro(input?.kind !== "graph", edges.length),
    { edges, labels },
    { facts: { 조각: 1, 간선: edges.length } },
  );
  const queue = [{ ids: range(n), node: 0 }];
  /** Gives `side` a colour of its own; single nodes leave at once. */
  const part = (ids: number[], side: number[], node: number) => {
    const inside = new Set(side),
      rest = ids.filter((i) => !inside.has(i)),
      small = side.length > rest.length ? rest : side;
    // The larger side keeps its colour; a single node needs none.
    if (small.length > 1) {
      for (const i of small) labels[i] = count;
      count++;
    }
    for (const own of [rest, side]) {
      const id = tree.length;
      tree.push({ id, parent: node, size: own.length, height: 0 });
      if (own.length === 1) labels[own[0]] = NOISE;
      else queue.unshift({ ids: own, node: id });
    }
    kept = kept.filter((e) => inside.has(e.a) === inside.has(e.b));
    return rest;
  };
  while (queue.length) {
    const { ids, node } = queue.shift()!,
      loose = pieces(near, ids),
      apart = loose.length > 1,
      cut = apart
        ? { weight: 0, side: loose[loose.length - 1], phases: [] as number[] }
        : cutOf(near, ids);
    tree[node].height = ids.length > 1 ? cut.weight : 0;
    if (cut.weight > ids.length / 2) {
      clusters.push(ids);
      say(
        "core",
        "dense",
        `점 ${ids.length}개를 가르려면 간선 ${cut.weight}개를 끊어야 합니다. 절반인 ${ids.length / 2}보다 많으므로 군집입니다.`,
        { labels: [...labels], focus: ids },
        {
          bars: {
            title: "단계마다 찾은 절단의 크기",
            values: cut.phases,
            threshold: ids.length / 2,
          },
          facts: {
            "점의 수": ids.length,
            "최소 절단": cut.weight,
            군집: clusters.length,
          },
        },
      );
      continue;
    }
    const inside = new Set(cut.side),
      rest = part(ids, cut.side, node);
    if (!show(cuts++)) continue;
    const small = cut.side.length > rest.length ? rest : cut.side;
    say(
      "split",
      "cut",
      apart
        ? `이어지지 않은 ${small.length}개를 먼저 떼어 냅니다.`
        : `간선 ${cut.weight}개만 끊으면 ${ids.length}개 가운데 ${small.length}개가 떨어집니다. 절반인 ${ids.length / 2}를 넘지 않아 자릅니다.`,
      {
        labels: [...labels],
        focus: small,
        edges: kept,
        tree,
      },
      {
        bars: cut.phases.length
          ? {
              title: "단계마다 찾은 절단의 크기",
              values: cut.phases,
              threshold: ids.length / 2,
            }
          : undefined,
        curves: edges
          .filter(
            (e) =>
              (inside.has(e.a) && rest.includes(e.b)) ||
              (inside.has(e.b) && rest.includes(e.a)),
          )
          .slice(0, 12)
          .map((e) => ({
            points: [points[e.a], points[e.b]].map((p) => ({ x: p.x, y: p.y })),
            dashed: true,
          })),
        facts: {
          "점의 수": ids.length,
          "최소 절단": cut.weight,
          군집: clusters.length,
        },
      },
    );
  }
  clusters.sort((a, b) => b.length - a.length || a[0] - b[0]);
  let adopted = 0;
  if (o.selection === "adopt") {
    const owner = range(n).map(() => -1);
    clusters.forEach((ids, c) => ids.forEach((i) => (owner[i] = c)));
    for (let again = true; again;) {
      again = false;
      for (let i = 0; i < n; i++) {
        if (owner[i] >= 0) continue;
        const votes = new Map<number, number>();
        for (const j of near[i])
          votes.set(owner[j], (votes.get(owner[j]) ?? 0) + 1);
        const [to, links] = [...votes]
          .filter(([c]) => c >= 0)
          .reduce((a, b) => (b[1] > a[1] ? b : a), [-1, 1]);
        if (to < 0 || links <= (votes.get(-1) ?? 0)) continue;
        owner[i] = to;
        labels[i] = labels[clusters[to][0]];
        clusters[to].push(i);
        adopted++;
        again = true;
        say(
          "assign",
          "adopt",
          `혼자 남은 ${i + 1}번을 간선 ${links}개로 이어진 군집에 들입니다.`,
          { labels: [...labels], focus: [i] },
          { bars: undefined, curves: [] },
        );
      }
    }
  }
  const final = steadyLabels(clusters, labels, true).map((l) =>
      l === UNSEEN ? NOISE : l,
    ),
    single = final.filter((l) => l < 0).length;
  say(
    "finish",
    "done",
    `쉽게 끊기지 않는 군집 ${clusters.length}개를 찾았습니다. 혼자 남은 점은 ${single}개입니다.`,
    { labels: final, focus: [], edges: kept, tree },
    {
      bars: undefined,
      curves: [],
      table: {
        title: "찾은 군집",
        columns: ["군집", "점의 수", "간선"],
        rows: clusters.map((ids, c) => {
          const own = new Set(ids);
          return [
            c + 1,
            ids.length,
            edges.filter((e) => own.has(e.a) && own.has(e.b)).length,
          ];
        }),
      },
      facts: { 군집: clusters.length, "혼자 남은 점": single },
    },
    { clusters: clusters.length, single, cuts, adopted },
  );
};
