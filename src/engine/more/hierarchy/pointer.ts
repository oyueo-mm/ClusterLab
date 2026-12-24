import { dist, narrator, rowsOf, wholeK } from "../kit";
import type { MoreEngine } from "../spec";
import { cut, dendrogram, steadyLabels, thinned, type Merge } from "./common";

/**
 * Pointer representation (Sibson 1973): Λ(i) is the lowest height at which point i
 * is no longer the last member of its cluster, Π(i) the last member it then joins.
 */
export interface Pointers {
  pi: number[];
  lambda: number[];
}
/** Adds point `i`; `m[j]` holds the distance from j to i and may be overwritten. */
export type PointerUpdate = (p: Pointers, m: number[], i: number) => void;

/** Merges encoded by a pointer representation, lowest first. */
export function pointerMerges({ pi, lambda }: Pointers): Merge[] {
  return pi
    .map((b, a) => ({ a, b, height: lambda[a] }))
    .filter((m) => m.a !== m.b)
    .sort((x, y) => x.height - y.height || x.a - y.a);
}
export function buildPointers(rows: number[][], update: PointerUpdate) {
  const p: Pointers = { pi: [], lambda: [] };
  rows.forEach((row, i) => {
    const m = rows.slice(0, i).map((other) => dist(row, other));
    p.pi.push(i);
    p.lambda.push(Infinity);
    update(p, m, i);
  });
  return p;
}
export const pointerEngine =
  (update: PointerUpdate, title: string): MoreEngine =>
  (points, o, r, input) => {
    const rows = rowsOf(points, input),
      n = rows.length,
      k = wholeK(o, n),
      say = narrator(r),
      shown = thinned(n);
    const p: Pointers = { pi: [0], lambda: [Infinity] };
    say(
      "initialize",
      "start",
      "첫 점을 놓습니다. 아직 합칠 상대가 없습니다.",
      {
        labels: steadyLabels([[0]], r.state.labels),
        focus: [0],
      },
      { facts: { "넣은 점": 1, "바뀐 포인터": 0 } },
    );
    for (let i = 1; i < n; i++) {
      const m = rows.slice(0, i).map((row) => dist(row, rows[i]));
      if (shown(i) || i <= 4) {
        const near = m.reduce((best, d, j) => (d < m[best] ? j : best), 0);
        say(
          "distance",
          "distances",
          `${i + 1}번째 점과 앞선 점 ${i}개의 거리를 잽니다. 가장 가까운 거리 ${m[near].toFixed(3)}`,
          { focus: [i, near] },
        );
      }
      const before = [...p.pi];
      p.pi.push(i);
      p.lambda.push(Infinity);
      update(p, m, i);
      if (!shown(i) && i > 4) continue;
      const changed = before.filter((v, j) => v !== p.pi[j]).length,
        merges = pointerMerges(p),
        kept = merges.slice(0, Math.max(0, i + 1 - k)),
        labels = steadyLabels(cut(i + 1, merges, k), r.state.labels);
      say(
        "insert",
        "pointers",
        `점을 계층에 끼워 넣습니다. 이어질 상대가 바뀐 점 ${changed}개`,
        {
          labels,
          focus: [i],
          edges: kept.map((e) => ({ a: e.a, b: e.b, weight: e.height })),
        },
        {
          facts: { "넣은 점": i + 1, "바뀐 포인터": changed },
          bars: {
            title,
            values: p.lambda.map((v, j) => (p.pi[j] === j ? 0 : v)),
            labels: labels.slice(0, i + 1),
            threshold: merges[i - k]?.height,
          },
        },
      );
    }
    const merges = pointerMerges(p),
      tree = dendrogram(n),
      node = Array.from({ length: n }, (_, i) => i),
      drawn = thinned(merges.length, 24);
    merges.forEach((m, index) => {
      // The pointer target is the last member of its cluster, so it carries the node.
      node[m.b] = tree.join(node[m.a], node[m.b], m.height);
      if (drawn(index))
        say(
          "merge",
          "tree",
          `포인터를 높이순으로 읽어 덴드로그램을 그립니다. 높이 ${m.height.toFixed(3)}`,
          {
            tree: tree.nodes,
            focus: [m.a, m.b],
            metric: merges.slice(0, index + 1).map((v) => v.height),
            metricName: "병합 높이",
          },
        );
    });
    const groups = cut(n, merges, k);
    say(
      "extract",
      "cut",
      `덴드로그램을 잘라 군집 ${groups.length}개를 얻습니다.`,
      { labels: steadyLabels(groups, r.state.labels, true), focus: [] },
      {},
      { clusters: groups.length },
    );
  };
