/**
 * SCAN: Xu, Yuruk, Feng & Schweiger (2007), SCAN: A Structural Clustering Algorithm
 * for Networks. Two linked nodes are close when their neighbourhoods, each including
 * the node itself, overlap; DBSCAN's core and reachability rules then grow clusters,
 * and the nodes left over are hubs (neighbours in two or more clusters) or outliers.
 * Choices made here: edge weights are ignored as in the paper, nodes are scanned in
 * input order, and a border node reachable from two clusters stays with the first.
 */
import type { MoreEngine } from "../spec";
import type { Point } from "../../types";
import { compactLabels, NOISE, UNSEEN } from "../kit";
import { graphIntro, openGraph, pacer } from "../graph/common";
import { neighbourIds } from "./common";

/** |Γ(a) ∩ Γ(b)| / √(|Γ(a)||Γ(b)|), where Γ contains the node itself. */
export function structuralSimilarity(
  near: Set<number>[],
  a: number,
  b: number,
) {
  let common = 0;
  for (const j of near[a]) common += +near[b].has(j);
  return common / Math.sqrt(near[a].size * near[b].size);
}
const ring = (p: Point) =>
  Array.from({ length: 19 }, (_, i) => ({
    x: p.x + 0.028 * Math.cos((i * Math.PI) / 9),
    y: p.y + 0.028 * Math.sin((i * Math.PI) / 9),
  }));
export const scan: MoreEngine = (points, o, r, input) => {
  const { graph, edges, say, made } = openGraph(points, o, r, input),
    n = points.length,
    near = neighbourIds(graph),
    closed = near.map((row, i) => new Set([...row, i])),
    show = pacer(n, 80),
    grow = pacer(n, 80);
  say("graph", "graph", graphIntro(made, edges.length), { edges });
  const similar = near.map((row, i) => {
    const own = new Map([[i, 1]]);
    for (const j of row) own.set(j, structuralSimilarity(closed, i, j));
    return own;
  });
  // A hair of tolerance: 4/√20 must count as reaching ε = 4/√20.
  const close = similar.map((row) =>
    [...row].flatMap(([j, s]) => (s >= o.epsilon - 1e-12 ? [j] : [])),
  );
  const values = edges.map((e) => similar[e.a].get(e.b)!),
    kept = values.filter((s) => s >= o.epsilon - 1e-12).length;
  say(
    "distance",
    "similarity",
    `간선마다 양 끝의 이웃이 겹치는 정도를 잽니다. ${kept}개가 기준 ${o.epsilon}을 넘습니다.`,
    {},
    {
      bars: {
        title: "간선의 구조 유사도",
        values: [...values].sort((a, b) => b - a),
        threshold: o.epsilon,
      },
      facts: { "기준을 넘은 간선": kept, "전체 간선": edges.length },
    },
  );
  const labels = Array(n).fill(UNSEEN) as number[],
    core = close.map((row) => row.length >= o.minPts),
    roles = Array(n).fill("unvisited") as string[];
  let clusters = 0;
  for (let i = 0; i < n; i++) {
    if (labels[i] !== UNSEEN) continue;
    if (!core[i]) {
      labels[i] = NOISE;
      roles[i] = "noise";
      if (show())
        say(
          "visit",
          "not-core",
          `${i + 1}번 노드는 닮은 이웃이 ${close[i].length}개뿐이라 일단 제쳐 둡니다.`,
          { labels, roles, focus: close[i] },
        );
      continue;
    }
    const c = clusters++,
      queue = [i];
    labels[i] = c;
    for (let q = 0; q < queue.length; q++) {
      const at = queue[q],
        fresh = close[at].filter((j) => labels[j] < 0);
      roles[at] = "core";
      for (const j of fresh) {
        labels[j] = c;
        roles[j] = core[j] ? "core" : "border";
        // Only a core passes the cluster on.
        if (core[j]) queue.push(j);
      }
      if (q === 0 || (fresh.length && grow()))
        say(
          q ? "expand" : "core",
          q ? "expand" : "new-core",
          q
            ? `핵심 노드 ${at + 1}번과 닮은 이웃 ${fresh.length}개가 같은 군집에 들어옵니다.`
            : `${i + 1}번 노드는 닮은 이웃이 ${close[i].length}개인 핵심 노드입니다. ${c + 1}번째 군집을 시작합니다.`,
          { labels, roles, focus: [at, ...fresh] },
          {
            facts: {
              군집: clusters,
              "핵심 노드": roles.filter((v) => v === "core").length,
            },
          },
        );
    }
  }
  const hubs: number[] = [],
    outliers: number[] = [];
  labels.forEach((l, i) => {
    if (l >= 0) return;
    const touched = new Set(
      near[i].flatMap((j) => (labels[j] >= 0 ? [labels[j]] : [])),
    );
    const hub = touched.size > 1;
    (hub ? hubs : outliers).push(i);
    roles[i] = hub ? "hub" : "outlier";
  });
  const facts = { 군집: clusters, 허브: hubs.length, 이상치: outliers.length };
  if (hubs.length)
    say(
      "test",
      "hubs",
      `남은 노드 중 ${hubs.length}개는 서로 다른 군집을 잇는 허브입니다.`,
      { roles, focus: hubs },
      { curves: hubs.map((i) => ({ points: ring(points[i]) })), facts },
    );
  say(
    "finish",
    "done",
    `군집 ${clusters}개, 허브 ${hubs.length}개, 이상치 ${outliers.length}개를 얻습니다.`,
    { labels: compactLabels(labels), roles, focus: [] },
    { facts },
    { clusters, hubs: hubs.length, outliers: outliers.length },
  );
};
