/**
 * CLOPE: Y. Yang, X. Guan & J. You (2002), CLOPE: A Fast and Effective Clustering
 * Algorithm for Transactional Data. KDD, 682–687.
 * A cluster is its item histogram: S = item occurrences, W = distinct items, N = records.
 * Profit(r) = Σ (S/W^r)·N / Σ N. Phase 1 places every record where the profit grows most
 * (an empty cluster included); phase 2 moves records until a full pass moves none.
 * A record becomes the set of its "attribute = value" items; a cell "없음", "?" or "" is
 * an item that is absent. Passes stop at `iterations`.
 */
import type { MoreEngine } from "../spec";
import { compactLabels, narrator } from "../kit";
import { pacer } from "../density/common";
import { membersOf, namesOf, recordsOf, typicalTable } from "./common";

export interface Histogram {
  n: number;
  /** Total item occurrences. */
  size: number;
  counts: Map<string, number>;
}
export const emptyHistogram = (): Histogram => ({
  n: 0,
  size: 0,
  counts: new Map(),
});
const worth = (size: number, width: number, n: number, r: number) =>
  n && width ? (size / width ** r) * n : 0;
export const worthOf = (c: Histogram, r: number) =>
  worth(c.size, c.counts.size, c.n, r);
export const profit = (clusters: Histogram[], r: number) =>
  clusters.reduce((s, c) => s + worthOf(c, r), 0) /
  Math.max(
    1,
    clusters.reduce((s, c) => s + c.n, 0),
  );
/** Growth of Σ (S/W^r)·N when the items join the cluster. */
export function deltaAdd(c: Histogram, items: string[], r: number) {
  let width = c.counts.size;
  for (const item of items) if (!c.counts.has(item)) width++;
  return worth(c.size + items.length, width, c.n + 1, r) - worthOf(c, r);
}
export function put(c: Histogram, items: string[]) {
  c.n++;
  c.size += items.length;
  for (const item of items) c.counts.set(item, (c.counts.get(item) ?? 0) + 1);
}
export function take(c: Histogram, items: string[]) {
  c.n--;
  c.size -= items.length;
  for (const item of items) {
    const left = c.counts.get(item)! - 1;
    if (left) c.counts.set(item, left);
    else c.counts.delete(item);
  }
}
const absent = new Set(["없음", "?", ""]);
export const itemsOf = (row: string[]) =>
  row.flatMap((v, j) => (absent.has(v) ? [] : [`${j}=${v}`]));
/** Index of the best cluster; an empty one is always on offer. */
export function bestCluster(clusters: Histogram[], items: string[], r: number) {
  let best = -1,
    top = -Infinity;
  clusters.forEach((c, i) => {
    const gain = deltaAdd(c, items, r);
    if (gain > top + 1e-12) {
      top = gain;
      best = i;
    }
  });
  return { best, gain: top };
}

export const clope: MoreEngine = (points, o, r, input) => {
  const rows = recordsOf(points, input),
    n = rows.length,
    names = namesOf(rows[0].length, input),
    items = rows.map(itemsOf),
    repulsion = o.beta,
    say = narrator(r);
  if (!(repulsion > 0) || !Number.isFinite(repulsion))
    throw new Error("반발 계수는 0보다 커야 합니다.");
  if (!Number.isSafeInteger(o.iterations) || o.iterations < 1)
    throw new Error("반복 횟수는 1 이상의 정수여야 합니다.");
  // One empty cluster is always kept, so that a record can found its own.
  const clusters = [emptyHistogram()],
    labels = rows.map(() => -2);
  const offer = () => {
    if (clusters.every((c) => c.n)) clusters.push(emptyHistogram());
  };
  const live = () => clusters.filter((c) => c.n).length;
  const nameOf = (item: string) => {
    const at = item.indexOf("=");
    return input?.kind === "categorical" && names[+item.slice(0, at)]
      ? item.slice(at + 1)
      : item;
  };
  const picture = (c: number) => {
    const h = clusters[c],
      sorted = [...h.counts].sort((a, b) => b[1] - a[1]);
    return {
      bars: {
        title: `${c + 1}번 군집의 품목 개수 (점선은 평균 높이): ${sorted
          .slice(0, 6)
          .map(([item]) => nameOf(item))
          .join(", ")}`,
        values: sorted.map(([, v]) => v),
        labels: sorted.map(() => c),
        threshold: h.counts.size ? h.size / h.counts.size : 0,
      },
      facts: {
        군집: live(),
        "넓이 S": h.size,
        "너비 W": h.counts.size,
        "높이 H": h.counts.size ? h.size / h.counts.size : 0,
        이익: profit(clusters, repulsion),
      },
    };
  };
  say(
    "initialize",
    "start",
    `기록 ${n}개를 품목 묶음으로 읽습니다. 품목은 평균 ${(items.reduce((s, t) => s + t.length, 0) / n).toFixed(1)}개입니다.`,
    { labels, metricName: "이익" },
  );
  const shown = pacer(n, 80, 6);
  items.forEach((t, i) => {
    offer();
    const { best } = bestCluster(clusters, t, repulsion),
      fresh = !clusters[best].n;
    put(clusters[best], t);
    labels[i] = best;
    if (shown(i) || (fresh && n <= 200))
      say(
        fresh ? "expand" : "assign",
        "allocate",
        fresh
          ? `어느 군집에 넣어도 너비가 크게 늘어 ${best + 1}번 군집을 새로 만듭니다.`
          : `이익이 가장 크게 느는 ${best + 1}번 군집에 넣습니다.`,
        {
          labels,
          focus: [i],
          metric: [...r.state.metric, profit(clusters, repulsion)],
        },
        picture(best),
      );
  });
  let told = 0,
    settled = false,
    pass = 0;
  while (!settled && pass < o.iterations) {
    pass++;
    let moved = 0;
    items.forEach((t, i) => {
      const from = labels[i];
      take(clusters[from], t);
      offer();
      const { best, gain } = bestCluster(clusters, t, repulsion);
      // Staying wins a tie, otherwise equal profits could swap for ever.
      const to =
        gain > deltaAdd(clusters[from], t, repulsion) + 1e-9 ? best : from;
      put(clusters[to], t);
      if (to === from) return;
      labels[i] = to;
      moved++;
      if (told++ < 60)
        say(
          "move",
          "refine",
          `${i + 1}번째 기록을 ${from + 1}번 군집에서 ${to + 1}번 군집으로 옮기면 이익이 늘어납니다.`,
          {
            labels,
            focus: [i],
            metric: [...r.state.metric, profit(clusters, repulsion)],
          },
          picture(to),
        );
    });
    settled = moved === 0;
    say(
      "test",
      "pass",
      settled
        ? `${pass}번째로 모두 살폈지만 옮길 기록이 없습니다.`
        : `${pass}번째로 모두 살펴 기록 ${moved}개를 옮겼습니다.`,
      { labels, focus: [] },
    );
  }
  const final = compactLabels(labels);
  say(
    "finish",
    "done",
    `군집 ${live()}개, 이익 ${profit(clusters, repulsion).toFixed(3)}로 마칩니다.`,
    { labels: final, focus: [] },
    { bars: undefined, table: typicalTable(rows, membersOf(final), names) },
    {
      clusters: live(),
      profit: profit(clusters, repulsion),
      converged: String(settled),
    },
  );
};
