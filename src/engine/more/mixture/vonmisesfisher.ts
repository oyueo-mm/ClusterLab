/**
 * Mixture of von Mises–Fisher distributions, soft assignments (soft-moVMF).
 * Banerjee, Dhillon, Ghosh & Sra (2005), Clustering on the unit hypersphere using von
 * Mises–Fisher distributions, JMLR 6. Rows are divided by their length first.
 * Change: the paper's closed-form approximation of κ is only the start; Newton steps
 * (Sra 2012) then solve A_d(κ) = r̄, which makes the M-step exact. κ is at most 2000.
 */
import type { MoreEngine } from "../spec";
import type { Point } from "../../types";
import {
  EMPTY,
  fit,
  logGamma,
  nearestStart,
  randomRows,
  replay,
  screen,
  type Mixture,
} from "./common";
import { projector, rowsOf, wholeK } from "../kit";

export const KAPPA_RANGE = [1e-6, 2000] as const;
/** log I_ν(x) from its power series, summed relative to the largest term. */
export function logBessel(nu: number, x: number): number {
  const half = 2 * Math.log(x / 2);
  let term = nu * Math.log(x / 2) - logGamma(nu + 1),
    top = term,
    sum = 1;
  for (let m = 1; m < 100000; m++) {
    term += half - Math.log(m) - Math.log(m + nu);
    if (term > top) {
      sum = sum * Math.exp(top - term) + 1;
      top = term;
    } else {
      const add = Math.exp(term - top);
      sum += add;
      if (add < 1e-17 * sum) break;
    }
  }
  return top + Math.log(sum);
}
/** A_d(κ) = I_{d/2}(κ) / I_{d/2−1}(κ) by backward recurrence. */
export function meanLength(d: number, kappa: number): number {
  const first = d / 2 - 1;
  let ratio = 0;
  for (let m = Math.ceil(kappa + 40); m >= 0; m--)
    ratio = 1 / ((2 * (first + m + 1)) / kappa + ratio);
  return ratio;
}
export function solveKappa(d: number, r: number): number {
  const [lo, hi] = KAPPA_RANGE;
  if (r <= meanLength(d, lo)) return lo;
  if (r >= meanLength(d, hi)) return hi;
  let a: number = lo,
    b: number = hi,
    kappa = Math.min(hi, Math.max(lo, (r * d - r ** 3) / (1 - r * r)));
  for (let i = 0; i < 60; i++) {
    const value = meanLength(d, kappa);
    if (value < r) a = kappa;
    else b = kappa;
    const slope = 1 - value * value - ((d - 1) / kappa) * value;
    let next = kappa - (value - r) / slope;
    if (!(next > a && next < b)) next = (a + b) / 2;
    if (Math.abs(next - kappa) < 1e-10 * kappa) return next;
    kappa = next;
  }
  return kappa;
}
export const logConstant = (d: number, kappa: number) =>
  (d / 2 - 1) * Math.log(kappa) -
  (d / 2) * Math.log(2 * Math.PI) -
  logBessel(d / 2 - 1, kappa);
export interface VmfModel {
  weights: number[];
  means: number[][];
  kappa: number[];
}
export const unit = (rows: number[][]) =>
  rows.map((row, i) => {
    const length = Math.hypot(...row);
    if (!(length > 0))
      throw new Error(
        `${i + 1}번째 행은 모든 값이 0이라 방향이 없습니다. 이 행을 빼 주세요.`,
      );
    return row.map((v) => v / length);
  });
export function vmfMixture(x: number[][], k: number): Mixture<VmfModel> {
  const n = x.length,
    d = x[0].length;
  return {
    start: nearestStart(x, k, randomRows),
    maximize(resp, old) {
      const m: VmfModel = { weights: [], means: [], kappa: [] };
      resp[0].forEach((_, j) => {
        const nk = resp.reduce((s, row) => s + row[j], 0);
        m.weights.push(nk / n);
        const sum = x[0].map((_v, a) =>
            x.reduce((s, row, i) => s + resp[i][j] * row[a], 0),
          ),
          length = Math.hypot(...sum);
        if (old && nk < EMPTY) {
          m.means.push(old.means[j]);
          m.kappa.push(old.kappa[j]);
          return;
        }
        // With a zero resultant every direction is equally good.
        m.means.push(
          length > 1e-12 * nk
            ? sum.map((v) => v / length)
            : (old?.means[j] ?? x[0]),
        );
        m.kappa.push(solveKappa(d, length / nk));
      });
      return m;
    },
    joint(m) {
      const constant = m.weights.map(
        (w, j) => Math.log(w) + logConstant(d, m.kappa[j]),
      );
      return x.map((row) =>
        constant.map(
          (c, j) =>
            c + m.kappa[j] * row.reduce((s, v, a) => s + v * m.means[j][a], 0),
        ),
      );
    },
  };
}
export const vonmisesfisher: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    d = rows[0].length;
  if (d < 2) throw new Error("방향을 비교하려면 특성이 두 개 이상 필요합니다.");
  const x = unit(rows),
    k = wholeK(o, x.length),
    runs = Math.max(1, Math.trunc(o.runs)),
    f = fit(vmfMixture(x, k), o, runs),
    view = screen(points, rows, projector(points, rows)),
    size = f.first[0].length,
    zero = Array(d).fill(0) as number[],
    lengths = rows.map((row) => Math.hypot(...row)),
    reach = Math.max(...lengths);
  const ray = (direction: number[], scale: number): Point[] => [
    view.project(zero),
    view.project(direction.map((v) => scale * v)),
  ];
  const turn = ([a, b]: number[], angle: number) => [
    a * Math.cos(angle) - b * Math.sin(angle),
    a * Math.sin(angle) + b * Math.cos(angle),
  ];
  replay(
    r,
    f,
    {
      k: size,
      metricName: "로그우도",
      opening: `길이는 무시하고 방향만 봅니다. 점 ${size}개를 무작위로 골라 시작 방향으로 둡니다.`,
      openingView: {
        centers: f.seeds.map((i) => ({ ...view.project(rows[i]), id: i })),
        extra: {
          curves: f.seeds.map((i, label) => ({
            label,
            points: ray(x[i], reach),
          })),
        },
      },
      assign: "점마다 방향이 가장 비슷한 시작점을 따라갑니다.",
      describeM: () =>
        "군집마다 방향의 평균과, 그 방향으로 얼마나 몰렸는지를 다시 구합니다.",
      view: (m, t, order) => {
        const p = t ? f.posteriors[t - 1] : f.first;
        const typical = (j: number) =>
          p.reduce((s, row, i) => s + row[j] * lengths[i], 0) /
          Math.max(
            1e-12,
            p.reduce((s, row) => s + row[j], 0),
          );
        return {
          centers: order.map((j) =>
            view.center(
              m.means[j].map((v) => v * typical(j)),
              undefined,
              m.weights[j],
            ),
          ),
          extra: {
            curves: order.flatMap((j, label) => [
              { label, points: ray(m.means[j], reach) },
              // In the plane 1/√κ is close to the angular standard deviation.
              ...(d === 2 && m.kappa[j] > 1
                ? [-1, 1].map((s) => ({
                    label,
                    dashed: true,
                    points: ray(
                      turn(m.means[j], (2 * s) / Math.sqrt(m.kappa[j])),
                      reach,
                    ),
                  }))
                : []),
            ]),
            table: {
              title: "성분별 비율과 집중도",
              columns: ["성분", "비율", "집중도 κ"],
              rows: order.map((j, i) => [i + 1, m.weights[j], m.kappa[j]]),
            },
          },
        };
      },
      closing: (clusters) => `방향이 비슷한 군집 ${clusters}개로 나눴습니다.`,
    },
    runs,
  );
};
