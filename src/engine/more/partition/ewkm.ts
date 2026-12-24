/**
 * Entropy-Weighted K-Means: Jing, Ng & Huang (2007), An Entropy Weighting k-Means
 * Algorithm for Subspace Clustering of High-Dimensional Sparse Data, IEEE TKDE 19(8).
 * Every cluster keeps its own weight for every axis. The weights follow in closed
 * form from the scatter of the cluster along the axis; λ times the negative entropy
 * keeps them from collapsing onto one axis. Follows `ewkm` of the R package wskm:
 * random rows as start, a new start when a cluster empties (at most ten), weights not
 * below 10⁻⁴/d. Added here: several starts, of which the least objective is replayed.
 */
import type { MoreEngine } from "../spec";
import { narrator, projector, rowsOf, wholeK } from "../kit";
import { count, lowest, means, sizesOf } from "../centroid/common";
import { randomRows } from "../mixture/common";
import { closeGaps, ellipse, firstPass, members, seedOf } from "./common";

const weighted = (row: number[], c: number[], w: number[]) => {
  let s = 0;
  for (let j = 0; j < w.length; j++) s += w[j] * (row[j] - c[j]) ** 2;
  return s;
};
/** Softmax of −D/λ over the axes, floored like the reference implementation. */
export function entropyWeights(scatter: number[], lambda: number) {
  const least = Math.min(...scatter),
    raw = scatter.map((v) => Math.exp(-(v - least) / lambda)),
    sum = raw.reduce((a, b) => a + b, 0),
    floored = raw.map((v) => Math.max(v / sum, 1e-4 / scatter.length)),
    again = floored.reduce((a, b) => a + b, 0);
  return floored.map((v) => v / again);
}
interface Pass {
  labels: number[];
  centers: number[][];
  weights: number[][];
  objective: number;
}
/** One run from the given centers; undefined when a cluster became empty. */
export function weightedRun(
  rows: number[][],
  start: number[][],
  lambda: number,
  limit: number,
  tolerance: number,
  strict = true,
) {
  const d = rows[0].length;
  let centers = start,
    weights = start.map(() => Array(d).fill(1 / d) as number[]);
  const passes: Pass[] = [];
  let settled = false;
  for (let t = 0; t < limit && !settled; t++) {
    const labels = rows.map((row) =>
      lowest(centers.map((c, l) => weighted(row, c, weights[l]))),
    );
    if (strict && sizesOf(labels, start.length).includes(0)) return undefined;
    centers = means(rows, labels, centers);
    const spread = centers.map(() => Array(d).fill(0) as number[]);
    rows.forEach((row, i) =>
      row.forEach(
        (v, j) => (spread[labels[i]][j] += (v - centers[labels[i]][j]) ** 2),
      ),
    );
    weights = spread.map((s) => entropyWeights(s, lambda));
    let objective = 0;
    weights.forEach((w, l) =>
      w.forEach(
        (v, j) => (objective += v * spread[l][j] + lambda * v * Math.log(v)),
      ),
    );
    const before = passes.at(-1)?.objective;
    settled =
      before !== undefined &&
      Math.abs(before - objective) <= tolerance * Math.abs(objective);
    passes.push({ labels, centers, weights, objective });
  }
  return { passes, settled };
}
export const ewkm: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    d = rows[0].length,
    k = wholeK(o, n),
    lambda = o.lambda,
    place = projector(points, rows),
    say = narrator(r);
  if (!(lambda > 0)) throw new Error("엔트로피 강도 λ는 0보다 커야 합니다.");
  let best:
    | {
        seeds: number[];
        run: number;
        result: NonNullable<ReturnType<typeof weightedRun>>;
      }
    | undefined;
  const finals: number[] = [];
  for (let run = 0; run < o.runs; run++) {
    let seeds: number[] = [],
      result: ReturnType<typeof weightedRun>;
    for (let again = 0; again <= 10 && !result; again++) {
      seeds = randomRows(rows, k, seedOf(o.seed, run * 11 + again));
      result = weightedRun(
        rows,
        seeds.map((i) => rows[i]),
        lambda,
        o.iterations,
        1e-5,
        again < 10,
      );
    }
    const value = result!.passes.at(-1)!.objective;
    finals.push(value);
    if (!best || value < best.result.passes.at(-1)!.objective - 1e-12)
      best = { seeds, run, result: result! };
  }
  const { seeds, run } = best!,
    { passes, settled } = best!.result;
  const names = rows[0].map(
    (_, j) =>
      (input && "featureNames" in input
        ? input.featureNames?.[j]
        : undefined) ?? (d === 2 ? ["가로", "세로"][j] : `축 ${j + 1}`),
  );
  const drawn = (centers: number[][], labels?: number[]) =>
    centers.map((c, label) => ({
      ...place(c),
      id: label,
      label,
      cov: labels && ellipse(points, members(labels, label)),
    }));
  const table = (weights: number[][]) => ({
    title: "군집마다 축에 준 가중치",
    columns: ["군집", ...names.slice(0, 12)],
    rows: weights.map((w, l) => [
      l + 1,
      ...w.slice(0, 12).map((v) => v.toFixed(3)),
    ]),
  });
  const equal = seeds.map(() => rows[0].map(() => 1 / d));
  say(
    "initialize",
    "seed",
    o.runs > 1
      ? `시작점 ${o.runs}벌 가운데 결과가 가장 좋은 ${run + 1}번째입니다. 모든 축의 가중치는 같습니다.`
      : "점을 무작위로 골라 첫 중심으로 삼고, 모든 축에 같은 가중치를 줍니다.",
    { centers: drawn(seeds.map((i) => rows[i])), focus: seeds },
    {
      table: table(equal),
      bars: { title: "시작점마다의 최종 목적함수", values: finals },
      facts: { "엔트로피 강도": lambda },
    },
  );
  passes.forEach((p, t) => {
    const before = passes[t - 1];
    if (!before)
      firstPass(p.labels, (labels, batch) =>
        say("assign", "assign", "점을 가장 가까운 중심에 넣습니다.", {
          labels,
          focus: batch,
        }),
      );
    else {
      const moved = count(p.labels, before.labels);
      say(
        "assign",
        "assign",
        moved
          ? `가중치를 넣어 다시 잰 거리로 점 ${moved}개가 옮겨 갑니다.`
          : "다시 재어도 옮겨 가는 점이 없습니다.",
        {
          labels: p.labels,
          focus: p.labels.flatMap((l, i) =>
            l !== before.labels[i] ? [i] : [],
          ),
        },
      );
    }
    say("move", "mean", "중심을 군집의 평균으로 옮깁니다.", {
      centers: drawn(p.centers, p.labels),
      focus: [],
    });
    let sharp = 0,
      axis = 0;
    p.weights.forEach((w, l) =>
      w.forEach((v, j) => {
        if (v > p.weights[sharp][axis]) [sharp, axis] = [l, j];
      }),
    );
    say(
      "dimension",
      "weights",
      `군집마다 좁게 모인 축의 가중치를 올립니다. 가장 큰 값은 ${names[axis]} 축의 ${p.weights[sharp][axis].toFixed(2)}`,
      {
        metric: [...r.state.metric, p.objective],
        metricName: "엔트로피 가중 목적함수",
      },
      {
        table: table(p.weights),
        facts: { "엔트로피 강도": lambda, 반복: t + 1, 목적함수: p.objective },
      },
    );
  });
  const last = passes.at(-1)!,
    { kept, labels } = closeGaps(last.labels);
  say(
    "finish",
    "done",
    settled
      ? "목적함수가 더 줄지 않아 끝냅니다."
      : "반복 한도에 이르러 끝냅니다.",
    {
      labels,
      centers: drawn(
        kept.map((c) => last.centers[c]),
        labels,
      ),
      focus: [],
    },
    { table: table(kept.map((c) => last.weights[c])) },
    { objective: last.objective },
  );
};
