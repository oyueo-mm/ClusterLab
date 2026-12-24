/**
 * Evidence accumulation: A. L. N. Fred, A. K. Jain (2005), Combining Multiple
 * Clusterings Using Evidence Accumulation. IEEE TPAMI 27(6), 835–850.
 * K-Means runs with random starts and random K vote in the co-association matrix; a
 * single-link tree on 1-C is cut at the K with the longest lifetime. K is drawn from
 * [⌈Kmax/2⌉, Kmax] and each run stops after at most 20 Lloyd iterations. The single
 * link tree is built as a maximum spanning tree (Prim). The one-cluster answer has a
 * lifetime too, so structureless data may stay in one piece.
 */
import type { MoreEngine } from "../spec";
import { random } from "../../math";
import {
  compactLabels,
  meanOf,
  narrator,
  rowsOf,
  shuffle,
  sqDist,
  wholeK,
} from "../kit";
import { cut, dendrogram, steadyLabels, thinned, type Merge } from "./common";

/** Plain Lloyd iterations from k random rows. */
export function lloyd(rows: number[][], k: number, rng: () => number) {
  let centers = shuffle(
      rows.map((_, i) => i),
      rng,
    )
      .slice(0, k)
      .map((i) => rows[i]),
    labels: number[] = [];
  for (let round = 0; round < 20; round++) {
    const next = rows.map((row) => {
      let best = 0,
        low = Infinity;
      centers.forEach((c, j) => {
        const d = sqDist(row, c);
        if (d < low) {
          low = d;
          best = j;
        }
      });
      return best;
    });
    if (next.every((l, i) => l === labels[i])) break;
    labels = next;
    centers = centers.map((c, j) => {
      const ids = labels.flatMap((l, i) => (l === j ? [i] : []));
      return ids.length ? meanOf(rows, ids) : c;
    });
  }
  return compactLabels(labels);
}
/** Lifetime of every cluster count: the threshold range in which it is the answer. */
export function lifetimes(heights: number[]): number[] {
  // heights ascending; k clusters exist from the (n-k)th merge until the next one.
  const n = heights.length + 1;
  return Array.from({ length: n }, (_, i) => {
    const k = i + 1,
      from = k === n ? 0 : heights[n - k - 1],
      to = k === 1 ? 1 : heights[n - k];
    return to - from;
  });
}
export const evidence: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    rng = random(o.seed),
    say = narrator(r),
    high = Math.min(o.maxClusters, n),
    low = Math.min(high, Math.max(2, Math.ceil(o.maxClusters / 2))),
    shownRun = thinned(o.runs, 40);
  if (!Number.isSafeInteger(o.runs) || o.runs < 1)
    throw new Error("분할 횟수는 1 이상의 정수여야 합니다.");
  if (!Number.isSafeInteger(o.maxClusters) || o.maxClusters < 2)
    throw new Error("분할마다 쓸 최대 K는 2 이상의 정수여야 합니다.");
  const votes = new Float64Array(n * n);
  say(
    "initialize",
    "start",
    "두 점이 한 군집에 든 횟수를 셀 빈 표를 만듭니다.",
    {},
    { facts: { 분할: 0 } },
  );
  /** Pairs voted together in at least `share` of the runs, joined to their best peers. */
  const strong = (runs: number, share: number) => {
    const edges: { a: number; b: number; weight: number }[] = [];
    for (let i = 0; i < n; i++) {
      let near = -1;
      for (let j = 0; j < i; j++)
        if (
          votes[i * n + j] >= share * runs &&
          (near < 0 || votes[i * n + j] >= votes[i * n + near])
        )
          near = j;
      if (near >= 0)
        edges.push({ a: near, b: i, weight: votes[i * n + near] / runs });
    }
    return edges;
  };
  for (let run = 0; run < o.runs; run++) {
    const k = low + Math.floor(rng() * (high - low + 1)),
      part = lloyd(rows, k, rng);
    let split = 0;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < i; j++) {
        if (part[i] === part[j]) {
          votes[i * n + j]++;
          votes[j * n + i]++;
        }
        if (votes[i * n + j] > 0 && votes[i * n + j] < run + 1) split++;
      }
    if (shownRun(run))
      say(
        "assign",
        "vote",
        `K=${k}로 한 번 나누고, 같은 군집에 든 쌍마다 한 표를 줍니다. ${run + 1}/${o.runs}`,
        { labels: part, edges: strong(run + 1, 1) },
        {
          facts: {
            분할: run + 1,
            "이번 K": k,
            "의견이 갈린 쌍 %": (100 * split) / Math.max(1, (n * (n - 1)) / 2),
          },
        },
      );
  }
  // Maximum spanning tree of the votes = single link on 1 - C.
  const inside = new Uint8Array(n),
    link = new Int32Array(n),
    best = new Float64Array(n).fill(-1),
    merges: Merge[] = [];
  let at = 0;
  inside[0] = 1;
  for (let step = 1; step < n; step++) {
    let next = -1;
    for (let j = 0; j < n; j++) {
      if (inside[j]) continue;
      if (votes[at * n + j] > best[j]) {
        best[j] = votes[at * n + j];
        link[j] = at;
      }
      if (next < 0 || best[j] > best[next]) next = j;
    }
    merges.push({ a: link[next], b: next, height: 1 - best[next] / o.runs });
    inside[next] = 1;
    at = next;
  }
  merges.sort((x, y) => x.height - y.height || x.b - y.b);
  say(
    "connect",
    "evidence",
    "표를 많이 함께 받은 점일수록 가까운 것으로 봅니다.",
    { labels: rows.map(() => -2), edges: strong(o.runs, 0.5) },
    n <= 64
      ? {
          matrix: {
            title: "한 군집에 든 비율",
            values: rows.map((_, i) =>
              rows.map((_, j) => (i === j ? 1 : votes[i * n + j] / o.runs)),
            ),
          },
        }
      : {},
  );
  const tree = dendrogram(n),
    node = rows.map((_, i) => i),
    where = rows.map((_, i) => i);
  const shown = thinned(merges.length, 60);
  merges.forEach((m, i) => {
    const a = where[m.a],
      b = where[m.b];
    node[a] = tree.join(node[a], node[b], m.height);
    where.forEach((w, j) => {
      if (w === b) where[j] = a;
    });
    if (!shown(i)) return;
    say(
      "merge",
      "single-link",
      `가장 많은 표로 이어진 두 군집을 합칩니다. 함께 묶인 비율 ${(100 * (1 - m.height)).toFixed(0)}%`,
      {
        labels: steadyLabels(
          cut(n, merges, n - 1 - i).filter((ids) => ids.length > 1),
          r.state.labels,
        ),
        focus: [m.a, m.b],
        edges: merges
          .slice(0, i + 1)
          .map((e) => ({ a: e.a, b: e.b, weight: 1 - e.height })),
        tree: tree.nodes,
        metric: merges.slice(0, i + 1).map((v) => v.height),
        metricName: "병합 높이 1−비율",
      },
    );
  });
  const life = lifetimes(merges.map((m) => m.height)),
    longest = life.reduce((b, v, i) => (v > life[b] + 1e-12 ? i : b), 0) + 1,
    k = o.selection === "k" ? wholeK(o, n) : longest,
    groups = cut(n, merges, k);
  say(
    "extract",
    "lifetime",
    o.selection === "k"
      ? `정한 대로 군집 ${k}개에서 자릅니다.`
      : `가장 오래 유지되는 군집 수 ${k}개를 고릅니다. 유지 구간 ${life[k - 1].toFixed(2)}`,
    {
      labels: steadyLabels(groups, r.state.labels, true),
      focus: [],
      edges: merges
        .slice(0, n - k)
        .map((e) => ({ a: e.a, b: e.b, weight: 1 - e.height })),
    },
    {
      bars: {
        title: "군집 수 1, 2, 3 …이 유지되는 구간의 길이",
        values: life.slice(0, 20),
      },
      facts: { 분할: o.runs, "고른 군집 수": k },
    },
    { clusters: k },
  );
};
