/**
 * HACAM: E. Schubert (2021), HACAM: Hierarchical Agglomerative Clustering Around
 * Medoids – and its Limitations. LWDA 2021, CEUR-WS 2993.
 * Linkages: the smallest distance sum around one medoid of the union ("sum"), its
 * increase over the two separate clusters ("increase", the ELKI default), and the
 * older medoid linkage, the distance of the two medoids. All costs are exact. Row sums
 * S_C(i)=Σ d(i,j), j∈C, are stored for every cluster, so a pair costs |A|+|B|; the best
 * pair is found by a full scan instead of the paper's nearest-neighbour cache.
 * Heights may fall between merges ("increase", "medoid"), so K clusters are taken by merge order.
 */
import type { MoreEngine } from "../spec";
import { dist, narrator, projector, rowsOf, wholeK } from "../kit";
import { cut, dendrogram, steadyLabels, thinned, type Merge } from "./common";

export const hacam: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = wholeK(o, n),
    project = projector(points, rows),
    say = narrator(r),
    shown = thinned(n - 1);
  if (!["increase", "sum", "medoid"].includes(o.linkage))
    throw new Error("지원하지 않는 연결법입니다.");
  const sums = rows.map((row) =>
    Float64Array.from(rows, (other) => dist(row, other)),
  );
  const distance = sums.map((s) => s.slice());
  const members: (number[] | null)[] = rows.map((_, i) => [i]),
    medoid = rows.map((_, i) => i),
    within = rows.map(() => 0),
    node = rows.map((_, i) => i),
    tree = dendrogram(n),
    merges: Merge[] = [];
  const best = (a: number, b: number) => {
    let id = -1,
      cost = Infinity;
    for (const ids of [members[a]!, members[b]!])
      for (const i of ids) {
        const c = sums[a][i] + sums[b][i];
        if (c < cost) {
          cost = c;
          id = i;
        }
      }
    return { id, cost };
  };
  const link = (a: number, b: number) =>
    o.linkage === "medoid"
      ? distance[medoid[a]][medoid[b]]
      : best(a, b).cost -
        (o.linkage === "increase" ? within[a] + within[b] : 0);
  const cost = rows.map((_, a) =>
    Float64Array.from(rows, (_, b) => (b < a ? link(a, b) : Infinity)),
  );
  let total = 0;
  say("initialize", "start", "점마다 자기 자신을 대표점으로 둡니다.", {
    tree: tree.nodes,
    roles: rows.map(() => "core"),
  });
  while (merges.length < n - 1) {
    let a = -1,
      b = -1,
      low = Infinity;
    for (let i = 0; i < n; i++)
      if (members[i])
        for (let j = 0; j < i; j++)
          if (members[j] && cost[i][j] < low) {
            low = cost[i][j];
            a = j;
            b = i;
          }
    const visible = shown(merges.length) || merges.length < 4;
    if (visible)
      say(
        "distance",
        "best-pair",
        `합쳤을 때 비용이 가장 작은 두 군집을 찾습니다. ${low.toFixed(3)}`,
        {
          focus: [medoid[a], medoid[b]],
          edges: [{ a: medoid[a], b: medoid[b], weight: low }],
        },
      );
    const union = best(a, b),
      A = members[a]!,
      B = members[b]!,
      moved = union.id !== medoid[a] && union.id !== medoid[b];
    total += union.cost - within[a] - within[b];
    merges.push({ a: A[0], b: B[0], height: low });
    node[a] = tree.join(node[a], node[b], low);
    for (let i = 0; i < n; i++) sums[a][i] += sums[b][i];
    members[a] = [...A, ...B];
    members[b] = null;
    medoid[a] = union.id;
    within[a] = union.cost;
    for (let c = 0; c < n; c++)
      if (c !== a && members[c])
        cost[Math.max(a, c)][Math.min(a, c)] = link(
          Math.max(a, c),
          Math.min(a, c),
        );
    if (!visible) continue;
    const roles = rows.map(() => "border");
    members.forEach((m, c) => {
      if (m) roles[medoid[c]] = "core";
    });
    say(
      "merge",
      "medoid",
      moved
        ? "두 군집을 합치고, 거리 합이 가장 작은 다른 점을 새 대표점으로 고릅니다."
        : "두 군집을 합칩니다. 대표점 하나가 그대로 전체를 대표합니다.",
      {
        labels: steadyLabels(
          members.filter((m) => m && m.length > 1) as number[][],
          r.state.labels,
        ),
        focus: [union.id],
        edges: members[a]!.filter((i) => i !== union.id).map((i) => ({
          a: union.id,
          b: i,
        })),
        roles,
        tree: tree.nodes,
        metric: [...r.state.metric, total],
        metricName: "대표점까지 거리 합",
      },
      { facts: { "남은 군집": n - merges.length, "거리 합": total } },
    );
  }
  const groups = cut(n, merges, k),
    labels = steadyLabels(groups, r.state.labels, true);
  let final = 0;
  const centers = groups
    .map((ids) => {
      const cost = ids.map((i) => ids.reduce((s, j) => s + distance[i][j], 0)),
        id = ids[cost.indexOf(Math.min(...cost))];
      final += Math.min(...cost);
      return { ...project(rows[id]), id, label: labels[id] };
    })
    .sort((a, b) => a.label - b.label);
  say(
    "extract",
    "cut",
    `군집 ${groups.length}개가 남았던 때로 돌아가 자릅니다.`,
    {
      labels,
      centers,
      focus: [],
      edges: [],
      roles: rows.map((_, i) =>
        centers.some((c) => c.id === i) ? "core" : "border",
      ),
    },
    { facts: { 군집: groups.length, "거리 합": final } },
    { clusters: groups.length, cost: final },
  );
};
