/**
 * Mixture of multivariate t distributions. Peel & McLachlan (2000), Robust mixture
 * modelling using the t distribution. Each E-step also gives every row a weight
 * u = (ν+d)/(ν+δ), so far rows barely move the mean and the scale matrix.
 * Changes: eigenvalues of Σ are kept above a floor (exact constrained M-step), and
 * ν is limited to [1, 100].
 */
import type { MoreEngine } from "../spec";
import {
  cholesky,
  digamma,
  EMPTY,
  fit,
  floorCovariance,
  logDetOf,
  logGamma,
  mahalanobis,
  nearestStart,
  replay,
  screen,
  varianceFloor,
  weightedMean,
  weightedScatter,
  type Mixture,
} from "./common";
import { projector, rowsOf, wholeK } from "../kit";

export interface TModel {
  weights: number[];
  means: number[][];
  scales: number[][][];
  factors: number[][][];
  dof: number[];
}
export const DOF_RANGE = [1, 100] as const;
/** Root of −ψ(ν/2)+log(ν/2)+1+c = 0; the left side only falls as ν grows. */
export function solveDof(c: number): number {
  const g = (v: number) => -digamma(v / 2) + Math.log(v / 2) + 1 + c;
  let [lo, hi] = DOF_RANGE as unknown as [number, number];
  if (g(lo) <= 0) return lo;
  if (g(hi) >= 0) return hi;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (g(mid) > 0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
export const tWeight = (dof: number, d: number, q: number) =>
  (dof + d) / (dof + q);
export function tMixture(
  rows: number[][],
  k: number,
  dof: number,
  estimate: boolean,
): Mixture<TModel> {
  const n = rows.length,
    d = rows[0].length,
    floor = varianceFloor(rows);
  return {
    start: nearestStart(rows, k),
    maximize(resp, old) {
      const model: TModel = {
        weights: [],
        means: [],
        scales: [],
        factors: [],
        dof: [],
      };
      resp[0].forEach((_, j) => {
        const w = resp.map((row) => row[j]),
          nk = w.reduce((a, b) => a + b, 0);
        model.weights.push(nk / n);
        if (old && nk < EMPTY) {
          model.means.push(old.means[j]);
          model.scales.push(old.scales[j]);
          model.factors.push(old.factors[j]);
          model.dof.push(old.dof[j]);
          return;
        }
        const u = rows.map((x) =>
          old
            ? tWeight(
                old.dof[j],
                d,
                mahalanobis(old.factors[j], x, old.means[j]),
              )
            : 1,
        );
        const wu = w.map((v, i) => v * u[i]),
          mean = weightedMean(
            rows,
            wu,
            wu.reduce((a, b) => a + b, 0),
          ),
          scale = floorCovariance(weightedScatter(rows, wu, mean, nk), floor);
        model.means.push(mean);
        model.scales.push(scale);
        model.factors.push(cholesky(scale));
        if (!estimate || !old) model.dof.push(dof);
        else {
          const half = (old.dof[j] + d) / 2;
          const c =
            u.reduce((s, v, i) => s + w[i] * (Math.log(v) - v), 0) / nk +
            digamma(half) -
            Math.log(half);
          model.dof.push(solveDof(c));
        }
      });
      return model;
    },
    joint(m) {
      const constant = m.weights.map((w, j) => {
        const v = m.dof[j];
        return (
          Math.log(w) +
          logGamma((v + d) / 2) -
          logGamma(v / 2) -
          (d / 2) * Math.log(v * Math.PI) -
          0.5 * logDetOf(m.factors[j])
        );
      });
      return rows.map((x) =>
        constant.map(
          (c, j) =>
            c -
            ((m.dof[j] + d) / 2) *
              Math.log1p(mahalanobis(m.factors[j], x, m.means[j]) / m.dof[j]),
        ),
      );
    },
  };
}
export const studentt: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    d = rows[0].length,
    k = wholeK(o, rows.length),
    estimate = o.selection !== "fixed",
    runs = Math.max(1, Math.trunc(o.runs));
  if (!(o.dof >= DOF_RANGE[0] && o.dof <= DOF_RANGE[1]))
    throw new Error("자유도 ν는 1에서 100 사이여야 합니다.");
  const f = fit(tMixture(rows, k, o.dof, estimate), o, runs),
    view = screen(points, rows, projector(points, rows));
  const size = f.first[0].length;
  const weightsOf = (m: TModel, posterior: number[][]) =>
    rows.map((x, i) =>
      posterior[i].reduce(
        (s, p, j) =>
          s +
          p * tWeight(m.dof[j], d, mahalanobis(m.factors[j], x, m.means[j])),
        0,
      ),
    );
  let light = 0;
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
        light
          ? `중심과 퍼짐을 다시 맞춥니다. 멀리 떨어진 점 ${light}개는 거의 세지 않습니다.`
          : "소속 확률과 점의 영향력을 곱해 중심과 퍼짐을 맞춥니다.",
      describeE: (_t, moved, value) =>
        `소속 확률과 점마다의 영향력을 계산합니다. ${
          moved ? `점 ${moved}개가 군집을 바꿉니다.` : "바뀐 점은 없습니다."
        } 로그우도 ${value.toFixed(2)}`,
      view: (m, t, order) => {
        const u = t ? weightsOf(f.models[t - 1], f.posteriors[t - 1]) : [];
        const far = u
          .map((_, i) => i)
          .filter((i) => u[i] < 0.5)
          .sort((a, b) => u[a] - u[b]);
        light = far.length;
        return {
          focus: far.slice(0, 12),
          centers: order.map((j) =>
            view.center(m.means[j], m.scales[j], m.weights[j]),
          ),
          extra: {
            table: {
              title: "성분별 비율과 자유도",
              columns: ["성분", "비율", "자유도 ν"],
              rows: order.map((j, i) => [i + 1, m.weights[j], m.dof[j]]),
            },
          },
        };
      },
      viewE: (posterior, _t, _order, m) => {
        const u = weightsOf(m, posterior);
        return {
          facts: {
            "영향력 절반 미만": u.filter((v) => v < 0.5).length,
            "최소 영향력": Math.min(...u),
          },
          bars: {
            title: "점마다의 영향력 u (작은 순)",
            values: [...u].sort((a, b) => a - b),
          },
        };
      },
      closing: (clusters, _noise, done) => {
        const far = weightsOf(
          done.models.at(-1)!,
          done.posteriors.at(-1)!,
        ).filter((u) => u < 0.5).length;
        return `군집 ${clusters}개로 나눴습니다. ${
          far
            ? `외딴 점 ${far}개는 소속은 있지만 중심을 거의 끌지 못합니다.`
            : "영향력이 크게 줄어든 점은 없습니다."
        }`;
      },
    },
    runs,
  );
};
