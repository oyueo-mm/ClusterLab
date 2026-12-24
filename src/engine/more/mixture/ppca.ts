/**
 * Mixture of probabilistic principal component analysers. Tipping & Bishop (1999),
 * Mixtures of probabilistic principal component analyzers, Neural Computation 11(2).
 * The M-step is the closed form of the paper: the q leading eigenvectors of each
 * component's responsibility-weighted covariance, and σ² as the mean of the rest.
 * σ² has a floor (exact constrained M-step); q is at most d−1.
 */
import type { MoreEngine } from "../spec";
import {
  cholesky,
  EMPTY,
  fit,
  LOG_2PI,
  logDetOf,
  mahalanobis,
  nearestStart,
  replay,
  screen,
  varianceFloor,
  weightedMean,
  weightedScatter,
  type Mixture,
} from "./common";
import { symmetricEigen } from "../../linalg";
import { projector, rowsOf, wholeK } from "../kit";

export interface PpcaModel {
  weights: number[];
  means: number[][];
  /** axes[component][a] = unit direction, with variance spread[component][a]. */
  axes: number[][][];
  spread: number[][];
  noise: number[];
  covs: number[][][];
  factors: number[][][];
}
/** PPCA of one covariance: leading axes and the isotropic rest. */
export function ppca(s: number[][], q: number, floor: number) {
  const d = s.length,
    { values, vectors } = symmetricEigen(s);
  const noise = Math.max(
    floor,
    values.slice(0, d - q).reduce((a, b) => a + b, 0) / (d - q),
  );
  const axes = Array.from({ length: q }, (_, a) =>
      vectors.map((row) => row[d - 1 - a]),
    ),
    spread = axes.map((_, a) => Math.max(noise, values[d - 1 - a]));
  const cov = s.map((_, i) =>
    s.map((_v, j) =>
      axes.reduce(
        (t, u, a) => t + (spread[a] - noise) * u[i] * u[j],
        i === j ? noise : 0,
      ),
    ),
  );
  return { axes, spread, noise, cov };
}
export function ppcaMixture(
  rows: number[][],
  k: number,
  q: number,
): Mixture<PpcaModel> {
  const n = rows.length,
    d = rows[0].length,
    floor = varianceFloor(rows);
  return {
    start: nearestStart(rows, k),
    maximize(resp, old) {
      const m: PpcaModel = {
        weights: [],
        means: [],
        axes: [],
        spread: [],
        noise: [],
        covs: [],
        factors: [],
      };
      resp[0].forEach((_, j) => {
        const w = resp.map((row) => row[j]),
          nk = w.reduce((a, b) => a + b, 0);
        m.weights.push(nk / n);
        if (old && nk < EMPTY) {
          for (const key of [
            "means",
            "axes",
            "spread",
            "noise",
            "covs",
            "factors",
          ] as const)
            (m[key] as unknown[]).push(old[key][j]);
          return;
        }
        const mean = weightedMean(rows, w, nk),
          part = ppca(weightedScatter(rows, w, mean, nk), q, floor);
        m.means.push(mean);
        m.axes.push(part.axes);
        m.spread.push(part.spread);
        m.noise.push(part.noise);
        m.covs.push(part.cov);
        m.factors.push(cholesky(part.cov));
      });
      return m;
    },
    joint(m) {
      const constant = m.factors.map(
        (l, j) =>
          Math.log(m.weights[j]) - (d / 2) * LOG_2PI - 0.5 * logDetOf(l),
      );
      return rows.map((x) =>
        constant.map(
          (c, j) => c - 0.5 * mahalanobis(m.factors[j], x, m.means[j]),
        ),
      );
    },
  };
}
export const mixtureppca: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    d = rows[0].length,
    k = wholeK(o, rows.length),
    runs = Math.max(1, Math.trunc(o.runs));
  if (d < 2) throw new Error("축을 찾으려면 특성이 두 개 이상 필요합니다.");
  if (!Number.isSafeInteger(o.latent) || o.latent < 1)
    throw new Error("주축 수 q는 1 이상의 정수여야 합니다.");
  const q = Math.min(o.latent, d - 1),
    f = fit(ppcaMixture(rows, k, q), o, runs),
    view = screen(points, rows, projector(points, rows)),
    size = f.first[0].length;
  replay(
    r,
    f,
    {
      k: size,
      metricName: "로그우도",
      opening: `서로 떨어진 점 ${size}개를 시작 중심으로 고릅니다.`,
      openingView: {
        centers: f.seeds.map((i) => ({ ...view.project(rows[i]), id: i })),
      },
      assign: "점마다 가장 가까운 시작 중심을 따라갑니다.",
      describeM: () =>
        `군집마다 중심을 옮기고, 가장 길게 퍼진 방향 ${q}개와 남은 잡음을 다시 구합니다.`,
      view: (m, _t, order) => ({
        centers: order.map((j) =>
          view.center(m.means[j], m.covs[j], m.weights[j]),
        ),
        extra: {
          curves: order.flatMap((j, label) =>
            m.axes[j].map((u, a) => ({
              label,
              dashed: a > 0,
              points: [-2, 2].map((s) =>
                view.project(
                  m.means[j].map(
                    (v, i) => v + s * Math.sqrt(m.spread[j][a]) * u[i],
                  ),
                ),
              ),
            })),
          ),
          facts: { "특성 수": d, "주축 수": q },
          table: {
            title: "성분별 주축과 잡음",
            columns: [
              "성분",
              "비율",
              ...m.axes[0].map((_, a) => `주축 ${a + 1} 분산`),
              "나머지 분산 σ²",
            ],
            rows: order.map((j, i) => [
              i + 1,
              m.weights[j],
              ...m.spread[j],
              m.noise[j],
            ]),
          },
        },
      }),
      closing: (clusters) =>
        `군집 ${clusters}개와 군집마다의 주축 ${q}개를 얻었습니다.`,
    },
    runs,
  );
};
