/**
 * Dirichlet-process Gaussian mixture by variational inference.
 * Blei & Jordan (2006), Variational inference for Dirichlet process mixtures;
 * Gaussian–Wishart updates as in Bishop (2006), Pattern Recognition and Machine
 * Learning, 10.2. q(v_T = 1) = 1 truncates the sticks at T components.
 * Simplifications: α is fixed (no Gamma prior on it); no split/merge moves, only restarts.
 */
import type { MoreEngine } from "../spec";
import {
  cholesky,
  digamma,
  fit,
  inverse,
  LOG_2PI,
  logDetOf,
  logGamma,
  mahalanobis,
  multiply,
  narrowed,
  nearestStart,
  percent,
  replay,
  screen,
  weightedMean,
  weightedScatter,
  type Mixture,
} from "./common";
import { projector, rowsOf } from "../kit";

export interface DpModel {
  counts: number[];
  /** Beta parameters of the sticks; the last stick is fixed at 1. */
  sticks: [number, number][];
  beta: number[];
  nu: number[];
  means: number[][];
  /** Inverse Wishart scale W⁻¹ and its Cholesky factor. */
  scales: number[][][];
  factors: number[][][];
  /** E[π]. */
  weights: number[];
}
export interface DpPrior {
  alpha: number;
  beta: number;
  nu: number;
  mean: number[];
  scale: number[][];
}
/** m₀ and W₀⁻¹ from the data, β₀ = 1, ν₀ = d: the scikit-learn defaults. */
export function dpPrior(rows: number[][], alpha: number, size = 1): DpPrior {
  const n = rows.length,
    ones = rows.map(() => 1),
    mean = weightedMean(rows, ones, n);
  const scale = weightedScatter(rows, ones, mean, Math.max(1, n - 1)),
    trace = scale.reduce((s, row, j) => s + row[j], 0) / mean.length;
  return {
    alpha,
    beta: 1,
    nu: mean.length,
    mean,
    scale: scale.map((row, i) =>
      row.map((v, j) => size * v + (i === j ? 1e-6 * trace + 1e-10 : 0)),
    ),
  };
}
const logWishart = (d: number, nu: number, logDetInverse: number) => {
  let g = (d * (d - 1) * Math.log(Math.PI)) / 4;
  for (let j = 0; j < d; j++) g += logGamma((nu - j) / 2);
  return (nu * logDetInverse) / 2 - (nu * d * Math.LN2) / 2 - g;
};
const expectedLogDet = (d: number, nu: number, logDetInverse: number) => {
  let s = d * Math.LN2 - logDetInverse;
  for (let j = 0; j < d; j++) s += digamma((nu - j) / 2);
  return s;
};
export function dpMixture(
  rows: number[][],
  truncation: number,
  prior: DpPrior,
): Mixture<DpModel> {
  const d = rows[0].length,
    prior0 = logDetOf(cholesky(prior.scale));
  return {
    start: nearestStart(rows, truncation),
    maximize(resp) {
      const k = resp[0].length,
        counts = Array.from({ length: k }, (_, j) =>
          resp.reduce((s, row) => s + row[j], 0),
        );
      const model: DpModel = {
        counts,
        sticks: [],
        beta: [],
        nu: [],
        means: [],
        scales: [],
        factors: [],
        weights: [],
      };
      let left = 1;
      for (let j = 0; j < k; j++) {
        const later = counts.slice(j + 1).reduce((a, b) => a + b, 0),
          a = 1 + counts[j],
          b = prior.alpha + later,
          v = j === k - 1 ? 1 : a / (a + b);
        model.sticks.push([a, b]);
        model.weights.push(left * v);
        left *= 1 - v;
        const nk = counts[j],
          w = resp.map((row) => row[j]),
          beta = prior.beta + nk;
        const xbar = nk > 1e-12 ? weightedMean(rows, w, nk) : prior.mean,
          s = weightedScatter(rows, w, xbar, 1);
        const pull = (prior.beta * nk) / beta;
        const scale = prior.scale.map((row, a1) =>
          row.map(
            (v0, b1) =>
              v0 +
              s[a1][b1] +
              pull * (xbar[a1] - prior.mean[a1]) * (xbar[b1] - prior.mean[b1]),
          ),
        );
        model.beta.push(beta);
        model.nu.push(prior.nu + nk);
        model.means.push(
          xbar.map((v0, a1) => (prior.beta * prior.mean[a1] + nk * v0) / beta),
        );
        model.scales.push(scale);
        model.factors.push(cholesky(scale));
      }
      return model;
    },
    joint(m) {
      const k = m.nu.length;
      let before = 0;
      const constant = m.nu.map((nu, j) => {
        const [a, b] = m.sticks[j],
          total = digamma(a + b);
        const logWeight = before + (j < k - 1 ? digamma(a) - total : 0);
        before += digamma(b) - total;
        return (
          logWeight +
          0.5 * expectedLogDet(d, nu, logDetOf(m.factors[j])) -
          0.5 * d * (LOG_2PI + 1 / m.beta[j])
        );
      });
      return rows.map((x) =>
        constant.map(
          (c, j) =>
            c - 0.5 * m.nu[j] * mahalanobis(m.factors[j], x, m.means[j]),
        ),
      );
    },
    /** −KL(q(v, μ, Λ) ‖ p), so that log-sum plus this is the full bound. */
    penalty(m) {
      const k = m.nu.length;
      let kl = 0;
      for (let j = 0; j < k; j++) {
        const [a, b] = m.sticks[j];
        if (j < k - 1)
          kl +=
            logGamma(a + b) -
            logGamma(a) -
            logGamma(b) -
            Math.log(prior.alpha) +
            (a - 1) * (digamma(a) - digamma(a + b)) +
            (b - prior.alpha) * (digamma(b) - digamma(a + b));
        const nu = m.nu[j],
          det = logDetOf(m.factors[j]),
          w = inverse(m.scales[j]),
          tr = multiply(prior.scale, w).reduce((s, row, i) => s + row[i], 0);
        const gap = mahalanobis(m.factors[j], m.means[j], prior.mean);
        kl +=
          0.5 *
          (d * Math.log(m.beta[j] / prior.beta) +
            (d * prior.beta) / m.beta[j] -
            d +
            prior.beta * nu * gap);
        kl +=
          logWishart(d, nu, det) -
          logWishart(d, prior.nu, prior0) +
          0.5 * (nu - prior.nu) * expectedLogDet(d, nu, det) +
          0.5 * nu * (tr - d);
      }
      return -kl;
    },
  };
}
export const dpgmm: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    n = rows.length,
    d = rows[0].length;
  if (!Number.isSafeInteger(o.maxClusters) || o.maxClusters < 1)
    throw new Error("최대 성분 수는 1 이상의 정수여야 합니다.");
  if (!(o.alpha > 0)) throw new Error("집중도 α는 0보다 커야 합니다.");
  const truncation = Math.min(o.maxClusters, n);
  const runs = Math.max(1, Math.trunc(o.runs)),
    mixture = dpMixture(
      rows,
      truncation,
      dpPrior(rows, o.alpha, o.scaleCoefficient),
    ),
    f = fit(mixture, o, runs),
    view = screen(points, rows, projector(points, rows));
  const k = f.first[0].length;
  let living = k;
  replay(
    r,
    f,
    {
      k,
      metricName: "변분 하한(ELBO)",
      opening: `성분을 넉넉히 ${k}개 두고 서로 떨어진 점에서 시작합니다.`,
      openingView: {
        centers: f.seeds.map((i) => ({ ...view.project(rows[i]), id: i })),
      },
      assign: "점마다 가장 가까운 시작점을 따라갑니다.",
      describeM: () =>
        "소속 확률로 각 성분의 중심, 퍼짐, 비율의 분포를 고칩니다.",
      describeE: (t, moved, value) => {
        const now = narrowed(f.posteriors[t]);
        const lost = living - now;
        living = now;
        return `소속 확률을 다시 계산합니다. ${
          lost > 0
            ? `성분 ${lost}개가 점을 모두 잃어 ${now}개가 남았습니다.`
            : moved
              ? `점 ${moved}개가 군집을 바꿉니다.`
              : "바뀐 점은 없습니다."
        } 하한 ${value.toFixed(2)}`;
      },
      view: (m, _t, order, alive) => ({
        centers: alive.map((j) =>
          view.center(
            m.means[j],
            m.scales[j].map((row) => row.map((v) => v / m.nu[j])),
            m.weights[j],
          ),
        ),
        extra: {
          facts: {
            "남은 성분": alive.length,
            "처음 성분": k,
            "가장 큰 비율": percent(Math.max(...m.weights)),
          },
          bars: {
            title: "성분별 기대 비율",
            values: order.map((j) => m.weights[j]),
            labels: order.map((_, i) => i),
          },
        },
      }),
      closing: (clusters) =>
        `성분 ${k}개 가운데 ${clusters}개만 점을 가집니다. 나머지는 비율이 거의 0입니다.`,
      result: () => ({ dimensions: d }),
    },
    runs,
  );
};
