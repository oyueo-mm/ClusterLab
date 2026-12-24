/**
 * Gaussian mixture with a uniform noise component. Banfield & Raftery (1993),
 * Model-based Gaussian and non-Gaussian clustering; Fraley & Raftery (1998, 2002).
 * Noise is a homogeneous Poisson process, i.e. density 1/V over the data region.
 * V is the smaller of the axis-parallel and the principal-axes bounding box (mclust's
 * `hypvol`). The first noise guess flags the rows whose 5th neighbour is farthest,
 * a simple stand-in for the nearest-neighbour cleaning those papers recommend.
 * Eigenvalues of Σ are kept above a floor (exact constrained M-step).
 */
import type { MoreEngine } from "../spec";
import {
  cholesky,
  EMPTY,
  fit,
  floorCovariance,
  LOG_2PI,
  logDetOf,
  mahalanobis,
  nearestStart,
  percent,
  replay,
  screen,
  varianceFloor,
  weightedMean,
  weightedScatter,
  type Mixture,
} from "./common";
import { symmetricEigen } from "../../linalg";
import { projector, rowsOf, sqDist, wholeK } from "../kit";

export interface GuModel {
  /** One weight per Gaussian, then the noise weight. */
  weights: number[];
  means: number[][];
  covs: number[][][];
  factors: number[][][];
}
export function regionVolume(rows: number[][]): number {
  const n = rows.length,
    d = rows[0].length,
    ones = rows.map(() => 1),
    least = Math.sqrt(varianceFloor(rows));
  const sides = (axes: number[][]) =>
    axes.reduce((volume, axis) => {
      let lo = Infinity,
        hi = -Infinity;
      for (const row of rows) {
        const v = row.reduce((s, x, j) => s + x * axis[j], 0);
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
      }
      return volume * Math.max(hi - lo, least);
    }, 1);
  const { vectors } = symmetricEigen(
    weightedScatter(rows, ones, weightedMean(rows, ones, n), n),
  );
  const index = Array.from({ length: d }, (_, j) => j);
  return Math.min(
    sides(index.map((j) => index.map((i) => +(i === j)))),
    sides(index.map((j) => vectors.map((row) => row[j]))),
  );
}
/** Rows whose m-th nearest neighbour is farthest. */
export function sparseRows(rows: number[][], share: number, m = 5): number[] {
  const n = rows.length,
    rank = Math.min(m, n - 1);
  const reach = rows.map(
    (a) => rows.map((b) => sqDist(a, b)).sort((x, y) => x - y)[rank],
  );
  return rows
    .map((_, i) => i)
    .sort((a, b) => reach[b] - reach[a] || a - b)
    .slice(0, Math.min(n - 1, Math.round(share * n)));
}
export function guMixture(
  rows: number[][],
  k: number,
  noiseShare: number,
): Mixture<GuModel> {
  const n = rows.length,
    d = rows[0].length,
    floor = varianceFloor(rows),
    logUniform = -Math.log(regionVolume(rows));
  const sparse = new Set(sparseRows(rows, noiseShare)),
    dense = rows.map((_, i) => i).filter((i) => !sparse.has(i)),
    begin = nearestStart(
      dense.map((i) => rows[i]),
      k,
    );
  return {
    start(seed) {
      const s = begin(seed),
        size = s.responsibilities[0].length;
      const responsibilities = rows.map((_, i) =>
        Array.from({ length: size + 1 }, (_v, j) =>
          sparse.has(i) && j === size ? 1 : 0,
        ),
      );
      dense.forEach((id, i) =>
        s.responsibilities[i].forEach((v, j) => (responsibilities[id][j] = v)),
      );
      return { seeds: s.seeds.map((i) => dense[i]), responsibilities };
    },
    maximize(resp, old) {
      const size = resp[0].length - 1,
        model: GuModel = { weights: [], means: [], covs: [], factors: [] };
      for (let j = 0; j <= size; j++) {
        const w = resp.map((row) => row[j]),
          nk = w.reduce((a, b) => a + b, 0);
        model.weights.push(nk / n);
        if (j === size) break;
        if (old && nk < EMPTY) {
          model.means.push(old.means[j]);
          model.covs.push(old.covs[j]);
          model.factors.push(old.factors[j]);
          continue;
        }
        const mean = weightedMean(rows, w, nk),
          cov = floorCovariance(weightedScatter(rows, w, mean, nk), floor);
        model.means.push(mean);
        model.covs.push(cov);
        model.factors.push(cholesky(cov));
      }
      return model;
    },
    joint(m) {
      const constant = m.factors.map(
        (l, j) =>
          Math.log(m.weights[j]) - (d / 2) * LOG_2PI - 0.5 * logDetOf(l),
      );
      const noise = Math.log(m.weights.at(-1)!) + logUniform;
      return rows.map((x) => [
        ...constant.map(
          (c, j) => c - 0.5 * mahalanobis(m.factors[j], x, m.means[j]),
        ),
        noise,
      ]);
    },
  };
}
export const gaussianuniform: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    k = wholeK(o, n),
    runs = Math.max(1, Math.trunc(o.runs));
  if (!(o.fraction >= 0 && o.fraction < 1))
    throw new Error("처음 잡음 비율은 0 이상 1 미만이어야 합니다.");
  const f = fit(guMixture(rows, k, o.fraction), o, runs),
    view = screen(points, rows, projector(points, rows)),
    size = f.first[0].length - 1,
    first = f.first.filter((row) => row[size] === 1).length;
  replay(
    r,
    f,
    {
      k: size,
      metricName: "로그우도",
      opening: `이웃이 가장 먼 점 ${first}개를 잡음 후보로 두고, 나머지에서 시작 중심 ${size}개를 고릅니다.`,
      openingView: {
        centers: f.seeds.map((i) => ({ ...view.project(rows[i]), id: i })),
      },
      assign: "잡음 후보를 뺀 점을 가장 가까운 시작 중심에 붙입니다.",
      describeM: (t) =>
        `중심, 퍼짐, 비율을 다시 맞춥니다. 잡음 비율은 ${percent(f.models[t].weights[size])}입니다.`,
      describeE: (t, moved, value) => {
        const noise = f.posteriors[t].filter(
          (row) => row[size] === Math.max(...row),
        ).length;
        return `점마다 군집과 고른 잡음 중 어느 쪽이 그럴듯한지 비교합니다. 잡음 ${noise}개, ${
          moved ? `${moved}개가 바뀝니다` : "바뀐 점은 없습니다"
        }. 로그우도 ${value.toFixed(2)}`;
      },
      view: (m, _t, order) => ({
        centers: order.map((j) =>
          view.center(m.means[j], m.covs[j], m.weights[j]),
        ),
        extra: {
          facts: { "잡음 비율": m.weights[size], "군집 수": size },
          table: {
            title: "성분별 비율",
            columns: ["성분", "비율"],
            rows: [
              ...order.map((j, i) => [String(i + 1), m.weights[j]]),
              ["잡음", m.weights[size]],
            ],
          },
        },
      }),
      closing: (clusters, noise) =>
        `군집 ${clusters}개를 찾고 점 ${noise}개를 잡음으로 남겼습니다.`,
    },
    runs,
  );
};
