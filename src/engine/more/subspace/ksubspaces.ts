/**
 * K-Subspaces: Bradley & Mangasarian (2000), k-Plane Clustering, J. Global Optimization 16;
 * Tseng (2000), Nearest q-Flat to m Points, JOTA 105, for flats of any dimension q.
 * Alternates between giving every point to its nearest flat and refitting every flat by
 * PCA of its points; the sum of squared distances never rises.
 *
 * Choices made here: a flat starts through q + 1 random points; the whole run is repeated
 * from `runs` starts and the one with the lowest final error is recorded step by step; a
 * flat that loses all its points stays where it is and may win some back.
 */
import type { MoreEngine } from "../spec";
import type { Point } from "../../types";
import { random } from "../../math";
import {
  compactLabels,
  milestone,
  narrator,
  projector,
  rowsOf,
  shuffle,
  wholeK,
} from "../kit";
import { dot, minus, pca } from "../correlation/common";
import { range } from "../centroid/common";

export interface Flat {
  mean: number[];
  /** q orthonormal directions. */
  axes: number[][];
}
export const toFlat = (row: number[], { mean, axes }: Flat) => {
  let rest = minus(row, mean);
  // Removing one direction after the other keeps small distances accurate.
  for (const axis of axes) {
    const t = dot(rest, axis);
    rest = rest.map((v, j) => v - t * axis[j]);
  }
  return dot(rest, rest);
};
export const fitFlat = (rows: number[][], ids: number[], q: number): Flat => {
  const { mean, axes } = pca(rows, ids);
  return { mean, axes: axes.slice(0, q) };
};
const place = (row: number[], flats: Flat[]) => {
  let label = 0,
    cost = Infinity;
  flats.forEach((flat, c) => {
    const d = toFlat(row, flat);
    if (d < cost) {
      cost = d;
      label = c;
    }
  });
  return { label, cost };
};
/** One run; `each` sees the flats, the labels they give and the total cost. */
export function alternate(
  rows: number[][],
  flats: Flat[],
  q: number,
  iterations: number,
  each?: (flats: Flat[], labels: number[], cost: number, moved: number) => void,
) {
  let labels: number[] = [],
    cost = Infinity;
  for (let t = 0; t < iterations; t++) {
    const placed = rows.map((row) => place(row, flats)),
      next = placed.map((p) => p.label),
      moved = next.filter((l, i) => l !== labels[i]).length;
    if (!moved) break;
    labels = next;
    cost = placed.reduce((s, p) => s + p.cost, 0);
    each?.(flats, labels, cost, moved);
    flats = flats.map((flat, c) => {
      const own = range(rows.length).filter((i) => labels[i] === c);
      return own.length ? fitFlat(rows, own, q) : flat;
    });
    cost = rows.reduce((s, row, i) => s + toFlat(row, flats[labels[i]]), 0);
  }
  return { flats, labels, cost };
}

export const ksubspaces: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    d = rows[0].length,
    k = wholeK(o, n),
    project = projector(points, rows),
    say = narrator(r);
  if (!Number.isInteger(o.subspaceDimensions) || o.subspaceDimensions < 0)
    throw new Error("부분공간의 차원은 0 이상의 정수여야 합니다.");
  const q = Math.min(o.subspaceDimensions, d - 1),
    rng = random(o.seed),
    shape = q === 0 ? "점" : q === 1 ? "직선" : q === 2 ? "평면" : "부분공간";
  const starts = range(Math.max(1, Math.floor(o.runs))).map(() => {
    // Different points for every flat as long as there are enough of them.
    let pool: number[] = [];
    return range(k).map(() => {
      if (pool.length < q + 1) pool = shuffle(range(n), rng);
      return pool.splice(0, q + 1);
    });
  });
  const begin = (picks: number[][]) =>
    picks.map((ids) => fitFlat(rows, ids, q));
  const costs = starts.map(
    (picks) => alternate(rows, begin(picks), q, o.iterations).cost,
  );
  const best = costs.indexOf(Math.min(...costs));
  /** A line as long as its points need, or the average alone when q = 0. */
  const draw = (flats: Flat[], labels: number[]) =>
    q === 0
      ? { curves: [], centers: flats.map((f) => project(f.mean)) }
      : {
          centers: [],
          curves: flats.flatMap((flat, label) => {
            const own = rows.filter((_, i) => labels[i] === label);
            const along = flat.axes.slice(0, 2).map((axis) => {
              const t = own.map((row) => dot(minus(row, flat.mean), axis));
              return [Math.min(0, ...t), Math.max(0, ...t)];
            });
            const at = (a: number, b: number): Point =>
              project(
                flat.mean.map(
                  (v, j) =>
                    v +
                    a * (flat.axes[0]?.[j] ?? 0) +
                    b * (flat.axes[1]?.[j] ?? 0),
                ),
              );
            const [[a, b], [c, e]] = [along[0], along[1] ?? [0, 0]];
            const ends = (from: number, to: number) => {
              const extra = 0.06 * (to - from) || 0.02;
              return [from - extra, to + extra];
            };
            const [a1, b1] = ends(a, b);
            return q === 1
              ? [{ points: [at(a1, 0), at(b1, 0)], label }]
              : [
                  {
                    points: [at(a, c), at(b, c), at(b, e), at(a, e), at(a, c)],
                    label,
                  },
                ];
          }),
        };
  const history: number[] = [];
  const facts = (cost: number) => ({
    "부분공간 차원": q,
    "거리 제곱합": cost,
    "시작 횟수": starts.length,
  });
  const first = begin(starts[best]);
  {
    const { curves, centers } = draw(first, Array(n).fill(-1) as number[]);
    say(
      "initialize",
      "start",
      q
        ? `점을 ${q + 1}개씩 무작위로 골라 ${shape} ${k}개를 놓습니다.`
        : `점 ${k}개를 무작위로 골라 대표점으로 둡니다.`,
      {
        focus: starts[best].flat(),
        centers: centers.map((c, label) => ({ ...c, label })),
      },
      {
        // Before any point belongs to a flat, a start is drawn between its own points.
        curves: q
          ? starts[best].map((ids, label) => ({
              points: ids.map((i) => project(rows[i])),
              label,
            }))
          : curves,
        bars: {
          title: "시작마다 끝난 뒤의 거리 제곱합 (가장 낮은 시작을 재생)",
          values: costs,
        },
      },
    );
  }
  let round = 0;
  const result = alternate(
    rows,
    first,
    q,
    o.iterations,
    (flats, labels, cost, moved) => {
      round++;
      history.push(cost);
      if (!milestone(round, 60)) return;
      const colours = draw(flats, labels);
      say(
        "assign",
        "nearest",
        round === 1
          ? `점마다 수직 거리가 가장 짧은 ${shape}을 고릅니다.`
          : `${moved}개의 점이 더 가까운 ${shape}으로 옮겨 갑니다.`,
        {
          labels,
          focus: [],
          centers: colours.centers.map((c, label) => ({ ...c, label })),
          metric: [...history],
          metricName: "거리 제곱합",
        },
        { curves: colours.curves, facts: facts(cost) },
      );
      const next = flats.map((flat, c) => {
        const own = range(n).filter((i) => labels[i] === c);
        return own.length ? fitFlat(rows, own, q) : flat;
      });
      const after = rows.reduce(
          (s, row, i) => s + toFlat(row, next[labels[i]]),
          0,
        ),
        turned = draw(next, labels);
      say(
        q ? "eigen" : "move",
        "refit",
        q
          ? `군집마다 점이 가장 넓게 퍼진 방향으로 ${shape}을 다시 맞춥니다. 거리 제곱합 ${after.toPrecision(3)}`
          : `대표점을 군집의 평균으로 옮깁니다. 거리 제곱합 ${after.toPrecision(3)}`,
        { centers: turned.centers.map((c, label) => ({ ...c, label })) },
        { curves: turned.curves, facts: facts(after) },
      );
    },
  );
  history.push(result.cost);
  const labels = compactLabels(result.labels),
    last = draw(result.flats, result.labels);
  const named = (label: number) => labels[result.labels.indexOf(label)] ?? -1;
  say(
    "finish",
    "done",
    `${shape} ${new Set(labels).size}개로 점을 나누었습니다.`,
    {
      labels,
      centers: last.centers.map((c, label) => ({ ...c, label: named(label) })),
      metric: history,
    },
    {
      curves: last.curves
        .map((c) => ({ ...c, label: named(c.label) }))
        .filter((c) => c.label >= 0),
      facts: facts(result.cost),
    },
    { objective: result.cost },
  );
};
