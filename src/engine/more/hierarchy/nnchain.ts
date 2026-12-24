/**
 * Nearest-neighbour chain HAC: J.-P. Benzécri (1982) and J. Juan (1982), Cahiers de
 * l'Analyse des Données 7(2); surveyed by F. Murtagh (1983), A survey of recent
 * advances in hierarchical clustering algorithms, The Computer Journal 26(4).
 * Distances between clusters follow the Lance–Williams recurrence in a stored matrix.
 * Only the reducible linkages single, complete, average and Ward are offered, because
 * the chain is not valid for centroid or median linkage. Ward uses squared distances
 * and reports SciPy's height. Merges are found out of order and sorted before cutting.
 */
import type { MoreEngine } from "../spec";
import { dist, meanOf, narrator, projector, rowsOf, wholeK } from "../kit";
import { cut, dendrogram, steadyLabels, thinned, type Merge } from "./common";

const names: Record<string, string> = {
  single: "최단",
  complete: "최장",
  average: "평균",
  ward: "Ward",
};
export function lanceWilliams(
  linkage: string,
  ac: number,
  bc: number,
  ab: number,
  na: number,
  nb: number,
  nc: number,
) {
  if (linkage === "single") return Math.min(ac, bc);
  if (linkage === "complete") return Math.max(ac, bc);
  if (linkage === "average") return (na * ac + nb * bc) / (na + nb);
  return ((na + nc) * ac + (nb + nc) * bc - nc * ab) / (na + nb + nc);
}
export const nnchain: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = wholeK(o, n),
    ward = o.linkage === "ward",
    project = projector(points, rows),
    say = narrator(r),
    shown = thinned(n - 1);
  if (!names[o.linkage]) throw new Error("지원하지 않는 연결법입니다.");
  const D = new Float64Array(n * n);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < i; j++) {
      const d = dist(rows[i], rows[j]);
      D[i * n + j] = D[j * n + i] = ward ? d * d : d;
    }
  const height = (d: number) => (ward ? Math.sqrt(Math.max(0, d)) : d);
  const members: (number[] | null)[] = rows.map((_, i) => [i]),
    middle = points.map((p) => ({ x: p.x, y: p.y })),
    node = rows.map((_, i) => i),
    tree = dendrogram(n),
    merges: Merge[] = [];
  const chain: number[] = [];
  const curve = () =>
    chain.length > 1 ? [{ points: chain.map((c) => middle[c]) }] : [];
  say("initialize", "start", "모든 점을 따로 떨어진 군집으로 둡니다.", {
    tree: tree.nodes,
  });
  while (merges.length < n - 1) {
    const visible = shown(merges.length) || merges.length < 4;
    if (!chain.length) {
      chain.push(members.findIndex((m) => m));
      if (visible)
        say(
          "visit",
          "start-chain",
          "남은 군집 하나에서 새 사슬을 시작합니다.",
          { focus: members[chain[0]]! },
          { curves: [], facts: { "사슬 길이": 1, 병합: merges.length } },
        );
    }
    const top = chain.at(-1)!,
      previous = chain.at(-2);
    // Ties go to the previous element, which guarantees termination.
    let near = previous ?? -1,
      best = previous === undefined ? Infinity : D[top * n + previous];
    for (let c = 0; c < n; c++)
      if (c !== top && members[c] && D[top * n + c] < best) {
        best = D[top * n + c];
        near = c;
      }
    if (near !== previous) {
      chain.push(near);
      if (visible)
        say(
          "visit",
          "extend",
          `가장 가까운 군집으로 사슬을 잇습니다. 거리 ${height(best).toFixed(3)}`,
          { focus: members[near]! },
          {
            curves: curve(),
            facts: { "사슬 길이": chain.length, 병합: merges.length },
          },
        );
      continue;
    }
    const a = Math.min(top, near),
      b = Math.max(top, near),
      A = members[a]!,
      B = members[b]!,
      ab = D[a * n + b];
    chain.length -= 2;
    for (let c = 0; c < n; c++)
      if (c !== a && c !== b && members[c])
        D[a * n + c] = D[c * n + a] = lanceWilliams(
          o.linkage,
          D[a * n + c],
          D[b * n + c],
          ab,
          A.length,
          B.length,
          members[c]!.length,
        );
    merges.push({ a: A[0], b: B[0], height: height(ab) });
    node[a] = tree.join(node[a], node[b], height(ab));
    members[a] = [...A, ...B];
    members[b] = null;
    middle[a] = project(meanOf(rows, members[a]!));
    if (!visible) continue;
    say(
      "merge",
      "reciprocal",
      `서로가 가장 가까운 두 군집을 합칩니다. ${names[o.linkage]} 거리 ${height(ab).toFixed(3)}`,
      {
        labels: steadyLabels(
          members.filter((m) => m && m.length > 1) as number[][],
          r.state.labels,
        ),
        focus: members[a]!,
        tree: tree.nodes,
        metric: merges.map((m) => m.height),
        metricName: "발견한 순서의 병합 높이",
      },
      {
        curves: curve(),
        facts: { "사슬 길이": chain.length, 병합: merges.length },
      },
    );
  }
  const sorted = merges
      .map((m, i) => ({ m, i }))
      .sort((x, y) => x.m.height - y.m.height || x.i - y.i)
      .map((v) => v.m),
    groups = cut(n, sorted, k);
  say(
    "extract",
    "cut",
    `병합을 높이순으로 다시 세워 군집 ${groups.length}개에서 자릅니다.`,
    {
      labels: steadyLabels(groups, r.state.labels, true),
      focus: [],
      metric: sorted.map((m) => m.height),
      metricName: "높이순 병합 높이",
    },
    { curves: [] },
    { clusters: groups.length },
  );
};
