/**
 * SpecialK: S. Hess, W. Duivesteijn (2019), k Is the Magic Number – Inferring the Number of
 * Clusters Through Nonparametric Concentration Inequalities. ECML PKDD, LNCS 11906, 257–273.
 * K grows while every pair of clusters in the spectral embedding is too far apart to be
 * one random sample, judged by a matrix Bernstein tail bound ("ZZ top bound").
 *
 * Follows the authors' notebook and the ClustPy version: embedding |V||Λ|^½ of the largest
 * eigenvalues by magnitude, K-Means for K = 2, 3, …, the ten pairs with the largest cut.
 * Choices: graph edges have weight 1 (those programs weight kNN edges by distance), all
 * eigenvectors come from a dense solver, and K-Means takes the best of ten starts.
 */
import type { MoreEngine } from "../spec";
import { narrator, rowsOf } from "../kit";
import { bestKMeans } from "../graph/common";
import { groupsOf, steadyLabels } from "../hierarchy/common";
import { nearest } from "../density/common";
import {
  distanceMatrix,
  heaviest,
  integer,
  leading,
  range,
  symmetricNormalized,
} from "./common";

/** Symmetrically normalized kNN graph, W = (A + Aᵀ)/2. */
export function knnGraph(rows: number[][], neighbors: number): number[][] {
  const w = rows.map(() => Array(rows.length).fill(0) as number[]);
  nearest(rows, neighbors).forEach(({ ids }, i) => {
    for (const j of ids) {
      w[i][j] += 0.5;
      w[j][i] += 0.5;
    }
  });
  return symmetricNormalized(w);
}
/** ε-graph whose radius gives 99% of the points at least `neighbors` neighbours. */
export function radiusGraph(rows: number[][], neighbors: number): number[][] {
  const reach = nearest(rows, neighbors)
      .map((near) => near.radius)
      .sort((a, b) => a - b),
    radius = reach[Math.ceil(rows.length * 0.99) - 1];
  return distanceMatrix(rows).map((row, i) =>
    Array.from(row, (v, j) => +(i !== j && v <= radius)),
  );
}
/** Rows of |V| |Λ|^½ for the `dimensions` largest eigenvalues by magnitude. */
export function embed(w: number[][], dimensions: number) {
  const { values, vectors } = leading(w, dimensions, true);
  return {
    values,
    rows: w.map((_, i) =>
      values.map((l, j) => Math.abs(vectors[j][i]) * Math.sqrt(Math.abs(l))),
    ),
  };
}
/** Log of the bound on the chance that both groups are one sample. */
export function zzTop(rows: number[][], a: number[], b: number[]): number {
  const both = [...a, ...b],
    d = rows[0].length,
    mean = Array(d).fill(0) as number[],
    norm = Array(d).fill(0) as number[];
  for (const i of both)
    for (let j = 0; j < d; j++) {
      mean[j] += rows[i][j] / both.length;
      norm[j] += rows[i][j] ** 2;
    }
  const z = (i: number, j: number) =>
    norm[j] > 0 ? (rows[i][j] - mean[j]) / Math.sqrt(norm[j]) : 0;
  let variance = 0;
  for (const i of both) for (let j = 0; j < d; j++) variance += z(i, j) ** 2;
  variance /= both.length * d;
  const pull = (ids: number[]) => {
    let s = 0;
    for (let j = 0; j < d; j++)
      s += ids.reduce((t, i) => t + z(i, j), 0) ** 2 / ids.length;
    return s;
  };
  const t = Math.max(pull(a), pull(b)) - variance * d,
    spread = d * variance + t / 3;
  if (!(spread > 0)) return 0;
  return Math.min(0, Math.log(both.length) - (0.5 * t * t) / spread);
}
export const specialK: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    neighbors = Math.min(integer(o.neighbors, 1, "이웃 수는"), n - 1),
    dimensions = Math.min(integer(o.latent, 1, "임베딩 차원은"), n - 1),
    most = Math.min(integer(o.maxClusters, 1, "최대 K는"), n),
    say = narrator(r);
  if (!(o.significance > 0 && o.significance < 1))
    throw new Error("유의수준은 0과 1 사이여야 합니다.");
  const limit = Math.log(o.significance),
    percent = (log: number) => `${(100 * Math.exp(log)).toPrecision(2)}%`;
  say("initialize", "one", "모든 점을 한 군집으로 보고 시작합니다.", {
    labels: rows.map(() => 0),
  });
  const w =
      o.affinity === "radius"
        ? radiusGraph(rows, neighbors)
        : knnGraph(rows, neighbors),
    all = heaviest(w, 4 * n);
  say(
    "graph",
    "graph",
    o.affinity === "radius"
      ? "같은 반경 안에 있는 점끼리 잇습니다."
      : `점마다 가까운 점 ${neighbors}개와 잇습니다.`,
    { edges: all },
  );
  const { values, rows: space } = embed(w, dimensions);
  say(
    "embedding",
    "spectrum",
    `그래프의 고유벡터 ${dimensions}개로 점마다 새 좌표를 만듭니다.`,
    {},
    {
      bars: {
        title: "큰 고유값의 크기",
        values: values.slice(0, 40).map(Math.abs),
      },
    },
  );
  let accepted = rows.map(() => 0),
    k = 1;
  const worst: number[] = [];
  while (k < most) {
    const next = k + 1,
      fit = bestKMeans(space, next, o.seed, 100),
      groups = groupsOf(fit.labels);
    if (groups.length < next) break;
    const passes = fit.history.slice(0, 5);
    if (passes.at(-1) !== fit.history.at(-1)) passes.push(fit.history.at(-1)!);
    passes.forEach((pass, i) =>
      say(
        "assign",
        "propose",
        i
          ? "중심을 옮기고 가까운 중심으로 점을 다시 나눕니다."
          : `새 좌표에서 K-Means로 ${next}개로 나누어 봅니다.`,
        {
          labels: steadyLabels(groupsOf(pass.labels), r.state.labels, true),
          focus: [],
          edges: all,
        },
        { facts: { "시험 중인 K": next } },
      ),
    );
    const proposal = steadyLabels(groups, r.state.labels, true);
    const of = range(n).map((i) =>
        groups.findIndex((g) => g[0] === i || g.includes(i)),
      ),
      cuts = groups.map(() => groups.map(() => 0));
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) cuts[of[i]][of[j]] += w[i][j];
    const pairs = range(next)
      .flatMap((a) => range(a).map((b) => ({ a, b, cut: cuts[a][b] })))
      .sort((x, y) => y.cut - x.cut)
      .slice(0, 10);
    let high = -Infinity,
      failed = false;
    for (const { a, b } of pairs) {
      const bound = zzTop(space, groups[a], groups[b]);
      high = Math.max(high, bound);
      failed = bound > limit;
      say(
        "test",
        "bound",
        failed
          ? `두 군집은 한 무리에서 나왔을 수도 있습니다. 확률 상한 ${percent(bound)}라 나누지 않습니다.`
          : `두 군집이 한 무리일 확률은 ${percent(bound)} 이하입니다. 따로 둡니다.`,
        {
          focus: [...groups[a], ...groups[b]],
          edges: all.filter(
            (e) =>
              (of[e.a] === a && of[e.b] === b) ||
              (of[e.a] === b && of[e.b] === a),
          ),
        },
        {
          facts: {
            "시험 중인 K": next,
            "확률 상한의 로그": bound,
            "기준의 로그": limit,
          },
        },
      );
      if (failed) break;
    }
    worst.push(high);
    if (failed) break;
    accepted = proposal;
    k = next;
  }
  say(
    "extract",
    "done",
    k === 1
      ? "둘로 나눌 근거가 없어 한 군집으로 남깁니다."
      : `통과한 마지막 결과를 씁니다. 군집은 ${k}개입니다.`,
    {
      labels: accepted,
      focus: [],
      edges: all,
      metric: worst,
      metricName: "K=2부터 확률 상한의 로그",
    },
    { facts: { "고른 K": k } },
    { clusters: k },
  );
};
