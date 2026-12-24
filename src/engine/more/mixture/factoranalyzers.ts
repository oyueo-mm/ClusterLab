/**
 * Mixture of factor analysers. Ghahramani & Hinton (1996), The EM algorithm for
 * mixtures of factor analyzers, CRG-TR-96-1. x = μ_k + Λ_k z + ε with one diagonal
 * noise covariance Ψ shared by all components, as in the report. The M-step solves
 * for [Λ_k μ_k] jointly from the posterior moments of z.
 * Additions: Λ and Ψ start from a principal-component fit of the hard start, Ψ has a
 * floor (exact constrained M-step), and q is at most d−1.
 */
import type { MoreEngine } from "../spec";
import {
  cholesky,
  EMPTY,
  fit,
  inverse,
  LOG_2PI,
  logDetOf,
  mahalanobis,
  multiply,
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

export interface MfaModel {
  weights: number[];
  means: number[][];
  /** loadings[component][feature][factor]. */
  loadings: number[][][];
  /** Shared diagonal noise variances. */
  noise: number[];
  covs: number[][][];
  factors: number[][][];
}
const transpose = (a: number[][]) => a[0].map((_, j) => a.map((row) => row[j]));
export function mfaMixture(
  rows: number[][],
  k: number,
  q: number,
): Mixture<MfaModel> {
  const n = rows.length,
    d = rows[0].length,
    floor = varianceFloor(rows);
  const finish = (
    m: Pick<MfaModel, "weights" | "means" | "loadings">,
    noise: number[],
  ): MfaModel => {
    const psi = noise.map((v) => Math.max(floor, v));
    const covs = m.loadings.map((l) =>
      l.map((a, i) =>
        l.map((b, j) =>
          a.reduce((s, v, f) => s + v * b[f], i === j ? psi[i] : 0),
        ),
      ),
    );
    return { ...m, noise: psi, covs, factors: covs.map(cholesky) };
  };
  return {
    start: nearestStart(rows, k),
    maximize(resp, old) {
      const m = {
          weights: [] as number[],
          means: [] as number[][],
          loadings: [] as number[][][],
        },
        noise = Array(d).fill(0) as number[];
      resp[0].forEach((_, j) => {
        const w = resp.map((row) => row[j]),
          nk = w.reduce((a, b) => a + b, 0);
        m.weights.push(nk / n);
        if (!old) {
          const mean = weightedMean(rows, w, nk),
            s = weightedScatter(rows, w, mean, nk),
            { values, vectors } = symmetricEigen(s),
            rest = values.slice(0, d - q).reduce((a, b) => a + b, 0) / (d - q);
          // Λ = 0 would be a fixed point of EM, hence the small lower limit.
          const l = s.map((_v, i) =>
            Array.from(
              { length: q },
              (_f, f) =>
                vectors[i][d - 1 - f] *
                Math.sqrt(Math.max(floor, values[d - 1 - f] - rest)),
            ),
          );
          m.means.push(mean);
          m.loadings.push(l);
          l.forEach(
            (row, i) =>
              (noise[i] +=
                (nk / n) *
                Math.max(0, s[i][i] - row.reduce((t, v) => t + v * v, 0))),
          );
          return;
        }
        if (nk < EMPTY) {
          m.means.push(old.means[j]);
          m.loadings.push(old.loadings[j]);
          return;
        }
        // Moments about the old mean: E[z|x] = β(x−μ), E[zzᵀ|x] = I−βΛ+E[z]E[z]ᵀ.
        const mu = old.means[j],
          l = old.loadings[j],
          beta = multiply(transpose(l), inverse(old.covs[j])),
          s = weightedScatter(rows, w, mu, nk),
          shift = weightedMean(rows, w, nk).map((v, i) => v - mu[i]);
        const sb = multiply(s, transpose(beta)),
          zz = multiply(beta, sb),
          bl = multiply(beta, l),
          z = beta.map((row) => row.reduce((t, v, i) => t + v * shift[i], 0));
        const moment = [
          ...zz.map((row, a) => [
            ...row.map((v, b) => +(a === b) - bl[a][b] + v),
            z[a],
          ]),
          [...z, 1],
        ];
        for (let a = 0; a < q; a++)
          for (let b = 0; b < a; b++)
            moment[a][b] = moment[b][a] = (moment[a][b] + moment[b][a]) / 2;
        const cross = sb.map((row, i) => [...row, shift[i]]),
          joint = multiply(cross, inverse(moment));
        m.loadings.push(joint.map((row) => row.slice(0, q)));
        m.means.push(joint.map((row, i) => mu[i] + row[q]));
        joint.forEach(
          (row, i) =>
            (noise[i] +=
              (nk / n) *
              (s[i][i] - row.reduce((t, v, a) => t + v * cross[i][a], 0))),
        );
      });
      return finish(m, noise);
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
/** Principal directions of ΛΛᵀ: unlike the columns of Λ they do not depend on rotation. */
export function factorAxes(l: number[][]): number[][] {
  const { vectors } = symmetricEigen(multiply(transpose(l), l)),
    rotated = multiply(l, vectors);
  return transpose(rotated).reverse();
}
export const factoranalyzers: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    d = rows[0].length,
    k = wholeK(o, rows.length),
    runs = Math.max(1, Math.trunc(o.runs));
  if (d < 2) throw new Error("요인을 찾으려면 특성이 두 개 이상 필요합니다.");
  if (!Number.isSafeInteger(o.latent) || o.latent < 1)
    throw new Error("요인 수 q는 1 이상의 정수여야 합니다.");
  const q = Math.min(o.latent, d - 1),
    f = fit(mfaMixture(rows, k, q), o, runs),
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
      describeE: (_t, moved, value) =>
        `소속 확률과 숨은 요인의 값을 추정합니다. ${
          moved ? `점 ${moved}개가 군집을 바꿉니다.` : "바뀐 점은 없습니다."
        } 로그우도 ${value.toFixed(2)}`,
      describeM: (t) =>
        t
          ? "추정한 요인으로 중심, 요인 방향, 특성별 잡음을 다시 맞춥니다."
          : "군집마다 가장 길게 퍼진 방향을 첫 요인으로 삼습니다.",
      view: (m, _t, order) => ({
        centers: order.map((j) =>
          view.center(m.means[j], m.covs[j], m.weights[j]),
        ),
        extra: {
          curves: order.flatMap((j, label) =>
            factorAxes(m.loadings[j]).map((axis, a) => ({
              label,
              dashed: a > 0,
              points: [-2, 2].map((s) =>
                view.project(m.means[j].map((v, i) => v + s * axis[i])),
              ),
            })),
          ),
          facts: { "특성 수": d, "요인 수": q },
          bars: { title: "특성별 잡음 분산 Ψ", values: m.noise },
          matrix: {
            title: "요인 방향 (행: 성분·요인, 열: 특성)",
            values: order.flatMap((j) => factorAxes(m.loadings[j])),
          },
        },
      }),
      closing: (clusters) =>
        `군집 ${clusters}개와 군집마다의 요인 ${q}개를 얻었습니다.`,
    },
    runs,
  );
};
