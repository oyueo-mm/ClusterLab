/**
 * Sparse K-Means: Witten & Tibshirani (2010), A Framework for Feature Selection in
 * Clustering, JASA 105(490). One non-negative weight per column with |w|₂ ≤ 1 and
 * |w|₁ ≤ s; the weighted between-cluster sum of squares is maximized by turns:
 * K-Means on columns scaled by √w, then w = soft-thresholded, normalized BCSS.
 * Follows KMeansSparseCluster of the R package sparcl (read): equal weights at first,
 * the first clustering is the best of several K-Means starts, stop when the weights
 * change by less than 10⁻⁴ in relative terms.
 * Different here: Lloyd's K-Means instead of Hartigan–Wong, k-means++ starts instead of
 * random rows, exact bisection for the threshold (sparcl stops after 15 halvings), and
 * a re-clustering that would lower the objective is not taken. The choice of s by
 * permutations is not included.
 */
import type { MoreEngine } from "../spec";
import { narrator, plusPlus, projector, rowsOf, wholeK } from "../kit";
import { count, means } from "../centroid/common";
import { closeGaps, firstPass, seedOf } from "../partition/common";
import { columnNames, lloyd, type Lloyd } from "./common";

/** Total minus within sum of squares, column by column. */
export function betweenByColumn(rows: number[][], labels: number[]) {
  const k = Math.max(...labels) + 1,
    all = means(
      rows,
      rows.map(() => 0),
      [rows[0]],
    )[0],
    own = means(
      rows,
      labels,
      Array.from({ length: k }, () => all),
    ),
    out = rows[0].map(() => 0);
  rows.forEach((row, i) =>
    row.forEach(
      (v, j) => (out[j] += (v - all[j]) ** 2 - (v - own[labels[i]][j]) ** 2),
    ),
  );
  return out.map((v) => Math.max(0, v));
}
const norm = (w: number[]) => Math.sqrt(w.reduce((s, v) => s + v * v, 0));
/** argmax a·w with |w|₂ ≤ 1, |w|₁ ≤ s, w ≥ 0, for a ≥ 0. */
export function sparseWeights(a: number[], s: number) {
  const top = Math.max(...a);
  if (!(top > 0))
    return { weights: a.map(() => 1 / Math.sqrt(a.length)), cut: 0 };
  const at = (cut: number) => {
    const w = a.map((v) => Math.max(0, v - cut)),
      size = norm(w);
    return w.map((v) => v / size);
  };
  const total = (w: number[]) => w.reduce((x, y) => x + y, 0);
  if (total(at(0)) <= s) return { weights: at(0), cut: 0 };
  let low = 0,
    high = top * (1 - 1e-9);
  for (let t = 0; t < 80; t++) {
    const middle = (low + high) / 2;
    if (total(at(middle)) > s) low = middle;
    else high = middle;
  }
  return { weights: at(high), cut: high };
}
export const sparseKMeans: MoreEngine = (points, o, r, input) => {
  const given = rowsOf(points, input),
    n = given.length,
    d = given[0].length,
    k = wholeK(o, n);
  if (!(o.lambda >= 1))
    throw new Error("가중치 합의 한도 s는 1 이상이어야 합니다.");
  const s = Math.min(o.lambda, Math.sqrt(d));
  const average = means(
    given,
    given.map(() => 0),
    [given[0]],
  )[0];
  const spread = average.map(
    (m, j) =>
      Math.sqrt(given.reduce((t, row) => t + (row[j] - m) ** 2, 0) / n) || 1,
  );
  const rows =
    o.selection === "scaled"
      ? given.map((row) => row.map((v, j) => (v - average[j]) / spread[j]))
      : given;
  const place = projector(points, given),
    names = columnNames(d, input),
    say = narrator(r);
  const drawn = (labels: number[]) => {
    const size = Math.max(...labels) + 1;
    return means(
      given,
      labels,
      Array.from({ length: size }, () => average),
    ).map((c, label) => ({ ...place(c), id: label, label }));
  };
  const scaled = (w: number[]) => {
    const used = w.flatMap((v, j) => (v > 0 ? [j] : []));
    return rows.map((row) => used.map((j) => row[j] * Math.sqrt(w[j])));
  };
  const several = (z: number[][], tries: number) => {
    let best: Lloyd | undefined;
    for (let t = 0; t < tries; t++) {
      const run = lloyd(
        z,
        plusPlus(z, k, seedOf(o.seed, t)).map((i) => z[i]),
        100,
      );
      if (!best || run.error < best.error * (1 - 1e-12)) best = run;
    }
    return best!;
  };
  const bars = (values: number[]) => ({ title: "열마다의 가중치", values });
  const table = (w: number[]) => ({
    title: "가중치가 큰 열",
    columns: ["열", "가중치"],
    rows: w
      .map((v, j) => ({ v, j }))
      .sort((a, b) => b.v - a.v || a.j - b.j)
      .slice(0, 8)
      .map(({ v, j }) => [names[j], v.toFixed(3)]),
  });
  let weights = Array(d).fill(1 / Math.sqrt(d)) as number[],
    labels = several(scaled(weights), Math.max(1, o.runs)).labels;
  say(
    "initialize",
    "equal",
    `열 ${d}개에 같은 가중치를 주고 시작합니다.`,
    {},
    { bars: bars(weights), table: table(weights), facts: { "쓰는 열": d } },
  );
  firstPass(
    labels,
    (seen, batch) =>
      say(
        "assign",
        "all-columns",
        "모든 열을 똑같이 써서 K-평균으로 나눕니다.",
        {
          labels: seen,
          focus: batch,
        },
      ),
    8,
  );
  say("move", "means", "군집마다 평균을 표시합니다.", {
    centers: drawn(labels),
    focus: [],
  });
  const objective: number[] = [];
  const gain = (l: number[], w: number[]) =>
    betweenByColumn(rows, l).reduce((t, v, j) => t + v * w[j], 0);
  let settled = false,
    cut = 0;
  for (let t = 0; t < Math.max(1, o.iterations) && !settled; t++) {
    if (t) {
      const z = scaled(weights),
        size = Math.max(...labels) + 1,
        warm = lloyd(
          z,
          means(
            z,
            labels,
            Array.from({ length: size }, () => z[0]),
          ),
          100,
        );
      let next = warm.labels;
      // sparcl starts afresh when the old means no longer hold K groups.
      if (new Set(next).size < k) next = several(z, 10).labels;
      if (gain(next, weights) < gain(labels, weights)) next = labels;
      const moved = count(next, labels);
      const before = labels;
      labels = next;
      say(
        "assign",
        "weighted",
        moved
          ? `남은 열만으로 다시 나누니 점 ${moved}개가 옮겨 갑니다.`
          : "다시 나누어도 옮겨 가는 점이 없습니다.",
        {
          labels,
          centers: drawn(labels),
          focus: labels.flatMap((l, i) => (l !== before[i] ? [i] : [])),
        },
      );
    }
    const between = betweenByColumn(rows, labels),
      solved = sparseWeights(between, s),
      old = weights;
    weights = solved.weights;
    cut = solved.cut;
    objective.push(between.reduce((v, b, j) => v + b * weights[j], 0));
    settled =
      weights.reduce((v, w, j) => v + Math.abs(w - old[j]), 0) <=
      1e-4 * old.reduce((v, w) => v + w, 0);
    const used = weights.filter((w) => w > 0).length;
    say(
      "dimension",
      "threshold",
      "열마다 군집 사이가 벌어진 정도를 잽니다. 가로선 아래의 열은 버립니다.",
      { focus: [] },
      {
        bars: {
          title: "열마다 군집 사이가 벌어진 정도",
          values: between,
          threshold: cut,
        },
      },
    );
    say(
      "prune",
      "weights",
      `벌어진 만큼 가중치를 줍니다. 열 ${d}개 가운데 ${used}개가 남습니다.`,
      { metric: [...objective], metricName: "가중 군집 사이 제곱합" },
      {
        bars: bars(weights),
        table: table(weights),
        facts: {
          "쓰는 열": used,
          "가중치의 합": weights.reduce((a, b) => a + b, 0),
          반복: t + 1,
        },
      },
    );
  }
  const used = weights.filter((w) => w > 0).length,
    closed = closeGaps(labels);
  say(
    "finish",
    "done",
    `${settled ? "가중치가 더 바뀌지 않습니다." : "반복 한도에 이르렀습니다."} 열 ${used}개로 군집 ${closed.kept.length}개를 나눴습니다.`,
    { labels: closed.labels, centers: drawn(closed.labels), focus: [] },
    {},
    { objective: objective.at(-1)!, columns: used },
  );
};
