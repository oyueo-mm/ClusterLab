import type { Edge, Params, Point } from "../../types";
import { random } from "../../math";
import { compactLabels, narrator, UNSEEN } from "../kit";
import { groupsOf } from "../hierarchy/common";
import { lloyd } from "../hierarchy/evidence";
import { batches, range } from "../centroid/common";
import type { Partition } from "./partition";

export type Say = ReturnType<typeof narrator>;

/** Colours of `next` matched to `previous` one to one, most shared rows first. */
export function matched(next: number[], previous: number[]): number[] {
  const shared = new Map<string, { a: number; b: number; n: number }>();
  next.forEach((a, i) => {
    const b = previous[i];
    if (a < 0 || b < 0) return;
    const key = `${a}:${b}`,
      pair = shared.get(key);
    if (pair) pair.n++;
    else shared.set(key, { a, b, n: 1 });
  });
  const to = new Map<number, number>(),
    used = new Set<number>(),
    count = new Set(next.filter((l) => l >= 0)).size;
  for (const { a, b } of [...shared.values()].sort(
    (x, y) => y.n - x.n || x.a - y.a || x.b - y.b,
  ))
    if (!to.has(a) && !used.has(b) && b < count) {
      to.set(a, b);
      used.add(b);
    }
  let free = 0;
  return next.map((a) => {
    if (a < 0) return a;
    if (!to.has(a)) {
      while (used.has(free)) free++;
      to.set(a, free);
      used.add(free);
    }
    return to.get(a)!;
  });
}
/**
 * The base clusterings: K-Means runs from random starts (at most 20 rounds each).
 * With "direction" a run only sees the rows projected on one random direction, the
 * feature-distributed setting of the paper reduced to a single feature.
 */
export function baseClusterings(rows: number[][], o: Params): number[][] {
  if (!Number.isSafeInteger(o.runs) || o.runs < 1)
    throw new Error("분할 횟수는 1 이상의 정수여야 합니다.");
  if (!Number.isSafeInteger(o.maxClusters) || o.maxClusters < 2)
    throw new Error("분할마다 쓸 K는 2 이상의 정수여야 합니다.");
  const rng = random(o.seed),
    k = Math.min(o.maxClusters, rows.length),
    d = rows[0].length;
  return Array.from({ length: o.runs }, () => {
    let seen = rows;
    if (o.selection === "direction") {
      const axis = Array.from(
          { length: d },
          () =>
            Math.sqrt(-2 * Math.log(Math.max(1e-300, rng()))) *
            Math.cos(2 * Math.PI * rng()),
        ),
        length = Math.hypot(...axis) || 1;
      seen = rows.map((row) => [
        row.reduce((s, v, j) => s + (v * axis[j]) / length, 0),
      ]);
    }
    return lloyd(seen, k, rng);
  });
}
/** One hyperedge per base cluster: the rows it holds. */
export const hyperedges = (bases: number[][]) =>
  bases.flatMap((labels, run) => groupsOf(labels).map((ids) => ({ run, ids })));

const entropy = (sizes: Iterable<number>, n: number) => {
  let h = 0;
  for (const s of sizes) h -= (s / n) * Math.log(s / n);
  return h;
};
/** Normalized mutual information with the geometric mean of the entropies. */
export function nmi(a: number[], b: number[]): number {
  const n = a.length,
    A = new Map<number, number>(),
    B = new Map<number, number>(),
    both = new Map<string, number>();
  a.forEach((x, i) => {
    A.set(x, (A.get(x) ?? 0) + 1);
    B.set(b[i], (B.get(b[i]) ?? 0) + 1);
    const key = `${x}:${b[i]}`;
    both.set(key, (both.get(key) ?? 0) + 1);
  });
  const ha = entropy(A.values(), n),
    hb = entropy(B.values(), n);
  if (!(ha > 0 && hb > 0)) return 0;
  return Math.max(
    0,
    (ha + hb - entropy(both.values(), n)) / Math.sqrt(ha * hb),
  );
}
export const mean = (xs: number[]) =>
  xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

/** Shows every base clustering on the canvas; `raw` keeps the unrelated colours. */
export function showBases(say: Say, bases: number[][], raw = false) {
  let shown = bases[0].map(() => UNSEEN);
  bases.forEach((labels, run) => {
    shown = raw ? labels : matched(labels, shown);
    say(
      "assign",
      "base",
      `${run + 1}번째 분할: 무작위로 시작한 K-Means가 군집 ${new Set(labels).size}개로 나눕니다.`,
      { labels: shown },
      { facts: { "모은 분할": run + 1 } },
    );
  });
  return shown;
}
/** How well each base clustering agrees with a result, as bars and as a mean. */
export const agreement = (bases: number[][], labels: number[]) => {
  const values = bases.map((b) => nmi(b, labels));
  return { values, mean: mean(values) };
};
/** Each row joined to the most similar earlier row: enough lines to see the groups. */
export function strongest(
  similarity: (i: number, j: number) => number,
  n: number,
  least = 0.5,
): Edge[] {
  return range(n).flatMap((b) => {
    let a = -1,
      high = least - 1e-12;
    for (let j = 0; j < b; j++)
      if (similarity(j, b) > high) {
        high = similarity(j, b);
        a = j;
      }
    return a < 0 ? [] : [{ a, b, weight: high }];
  });
}
/** Replays the recorded stages of the partitioner and returns the final labels. */
export function replay(
  solved: Partition,
  n: number,
  words: {
    unit: string;
    cut: (value: number) => string;
    /** Scale of the numbers shown to the reader. */
    value?: (cut: number) => number;
  },
  show: (
    kind: "aggregate" | "expand" | "refine",
    phase: string,
    text: string,
    labels: number[],
    focus: number[],
    cut?: number,
  ) => void,
) {
  const value = words.value ?? ((v: number) => v);
  let labels = Array(n).fill(UNSEEN) as number[],
    before = Infinity;
  for (const s of solved.stages) {
    if (s.kind === "coarsen") {
      show(
        "aggregate",
        "coarsen",
        `강하게 묶인 ${words.unit}끼리 둘씩 합쳐 ${s.vertices}개 덩어리로 줄입니다.`,
        labels,
        [],
      );
      continue;
    }
    const growing = s.kind === "grow",
      groups = batches(range(s.changes.length), growing ? 24 : 12);
    if (!groups.length) {
      show(
        "refine",
        "refine",
        `덩어리를 ${s.vertices}개로 다시 풀어 봅니다. 옮겨서 나아질 것이 없습니다.`,
        labels,
        [],
        s.cut,
      );
      before = s.cut;
      continue;
    }
    for (const [at, group] of groups.entries()) {
      labels = [...labels];
      const focus: number[] = [];
      for (const c of group)
        for (const i of s.changes[c].ids) {
          labels[i] = s.changes[c].to;
          focus.push(i);
        }
      const last = at === groups.length - 1;
      show(
        growing ? "expand" : "refine",
        growing ? "grow" : "refine",
        growing
          ? "가장 가벼운 조각에 가장 강하게 이어진 덩어리를 붙입니다."
          : last
            ? `${s.vertices}개로 푼 상태에서 경계의 ${words.unit}을 옮깁니다. ${words.cut(s.cut)}${s.cut < before - 1e-9 && Number.isFinite(before) ? ` ← ${format(value(before))}` : ""}`
            : `경계의 ${words.unit}을 옮겨 끊기는 연결을 줄입니다.`,
        labels,
        focus,
        last ? s.cut : undefined,
      );
    }
    before = s.cut;
  }
  return compactLabels(labels);
}
export const format = (v: number) =>
  Number.isInteger(v) ? String(v) : v.toFixed(1);
/** Slack of the part sizes, checked once for the three consensus functions. */
export function slackOf(o: Params) {
  if (!(o.fraction >= 0 && o.fraction <= 1))
    throw new Error("허용 불균형은 0 이상 1 이하여야 합니다.");
  return o.fraction;
}
export const centroid = (points: Point[], ids: number[]): Point => ({
  x: mean(ids.map((i) => points[i].x)),
  y: mean(ids.map((i) => points[i].y)),
});
