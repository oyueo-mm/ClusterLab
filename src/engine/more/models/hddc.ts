/**
 * HDDC. C. Bouveyron, S. Girard & C. Schmid (2007), High-dimensional data clustering,
 * Computational Statistics & Data Analysis 52(1), 502–519; model [aₖⱼ bₖ Qₖ dₖ], checked
 * against hddc.R of the authors' R package HDclassif. Every cluster has its own subspace:
 * variances aₖⱼ along dₖ axes and one variance bₖ in all other directions. dₖ comes from
 * Cattell's scree test: the last gap between successive eigenvalues that exceeds
 * `threshold` times the largest gap.
 * EM: weighted covariance and its eigenvalues, then dₖ, aₖⱼ, bₖ, then posteriors.
 * As the dimensions may change between iterations, the likelihood can fall for a moment.
 * Choices here: only this one of the paper's models; the start is k-means++ seeding with
 * nearest assignment (HDclassif runs K-Means); variances have the group's usual floor; no
 * BIC choice of model or K.
 */
import type { MoreEngine } from "../spec";
import { symmetricEigen } from "../../linalg";
import { projector, rowsOf, wholeK } from "../kit";
import {
  EMPTY,
  fit,
  LOG_2PI,
  nearestStart,
  percent,
  replay,
  screen,
  varianceFloor,
  weightedMean,
  weightedScatter,
  type Mixture,
} from "../mixture/common";
import { range, sum } from "./common";

export interface HddcModel {
  weights: number[];
  means: number[][];
  /** Eigenvalues of each cluster covariance, largest first. */
  spectra: number[][];
  dims: number[];
  /** axes[cluster][axis][feature]. */
  axes: number[][][];
  signal: number[][];
  noise: number[];
}
/** Scree test on eigenvalues sorted from large to small. */
export function scree(values: number[], threshold: number, floor = 0): number {
  if (values.length <= 2) return 1;
  const gaps = values.slice(1).map((v, i) => Math.abs(v - values[i])),
    top = Math.max(...gaps);
  let d = 1;
  if (top > 0)
    gaps.forEach((g, i) => {
      if (g / top > threshold && values[i + 1] > floor) d = i + 1;
    });
  return d;
}
export function hddcMixture(
  rows: number[][],
  k: number,
  threshold: number,
  floor = varianceFloor(rows),
): Mixture<HddcModel> {
  const n = rows.length,
    p = rows[0].length;
  return {
    start: nearestStart(rows, k),
    maximize(resp, old) {
      const m: HddcModel = {
        weights: [],
        means: [],
        spectra: [],
        dims: [],
        axes: [],
        signal: [],
        noise: [],
      };
      resp[0].forEach((_, j) => {
        const w = resp.map((row) => row[j]),
          total = sum(w);
        m.weights.push(total / n);
        if (total < EMPTY && old) {
          (
            ["means", "spectra", "dims", "axes", "signal", "noise"] as const
          ).forEach((key) => (m[key] as unknown[]).push(old[key][j]));
          return;
        }
        const mean = weightedMean(rows, w, total),
          { values, vectors } = symmetricEigen(
            weightedScatter(rows, w, mean, total),
          ),
          spectrum = [...values].reverse().map((v) => Math.max(0, v)),
          d = scree(spectrum, threshold, floor);
        m.means.push(mean);
        m.spectra.push(spectrum);
        m.dims.push(d);
        m.axes.push(range(d).map((a) => vectors.map((row) => row[p - 1 - a])));
        m.signal.push(spectrum.slice(0, d).map((v) => Math.max(floor, v)));
        m.noise.push(Math.max(floor, sum(spectrum.slice(d)) / (p - d)));
      });
      return m;
    },
    joint(m) {
      return rows.map((x) =>
        m.means.map((mean, j) => {
          const diff = x.map((v, i) => v - mean[i]);
          let rest = 0,
            q = 0,
            logDet = (p - m.dims[j]) * Math.log(m.noise[j]);
          for (const v of diff) rest += v * v;
          m.axes[j].forEach((axis, a) => {
            let s = 0;
            for (let i = 0; i < p; i++) s += diff[i] * axis[i];
            rest -= s * s;
            q += (s * s) / m.signal[j][a];
            logDet += Math.log(m.signal[j][a]);
          });
          return (
            Math.log(m.weights[j]) -
            0.5 * (p * LOG_2PI + logDet + q + Math.max(0, rest) / m.noise[j])
          );
        }),
      );
    },
  };
}
/** Σ = Q diag(a) Qᵀ + b (I − QQᵀ), for drawing. */
export function covarianceOf(m: HddcModel, j: number): number[][] {
  const p = m.means[j].length;
  return range(p).map((u) =>
    range(p).map((v) =>
      m.axes[j].reduce(
        (s, axis, a) => s + (m.signal[j][a] - m.noise[j]) * axis[u] * axis[v],
        u === v ? m.noise[j] : 0,
      ),
    ),
  );
}
export const hddc: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    p = rows[0].length,
    k = wholeK(o, rows.length),
    runs = Math.max(1, Math.trunc(o.runs));
  if (p < 2) throw new Error("축을 나누려면 특성이 두 개 이상 필요합니다.");
  if (!(o.threshold >= 0 && o.threshold < 1))
    throw new Error("꺾임 기준은 0 이상 1 미만이어야 합니다.");
  const f = fit(hddcMixture(rows, k, o.threshold), o, runs),
    size = f.first[0].length,
    view = screen(points, rows, projector(points, rows)),
    shown = Math.min(p, Math.max(6, Math.floor(48 / size))),
    names = (m: HddcModel, order: number[]) =>
      order.map((j) => m.dims[j]).join("·");
  replay(
    r,
    f,
    {
      k: size,
      metricName: "로그우도",
      opening: `특성 ${p}개를 모두 써서 서로 떨어진 점 ${size}개를 고릅니다.`,
      openingView: {
        centers: f.seeds.map((i) => ({ ...view.project(rows[i]), id: i })),
      },
      assign: "점마다 가장 가까운 시작점을 따라갑니다.",
      describeE: (_t, moved, value) =>
        `자기 축 안의 거리와 축 밖의 거리를 따로 재어 소속 확률을 구합니다. ${
          moved ? `점 ${moved}개가 군집을 바꿉니다.` : "바뀐 점은 없습니다."
        } 로그우도 ${value.toFixed(1)}`,
      describeM: (t) => {
        const m = f.models[t],
          now = names(m, range(size)),
          before = t ? names(f.models[t - 1], range(size)) : now;
        return `군집마다 축별 퍼짐을 구하고 꺾이는 곳까지만 축으로 남깁니다. ${
          now === before
            ? `축 수 ${now}`
            : `축 수가 ${before}에서 ${now}로 바뀝니다.`
        }`;
      },
      view: (m, _t, order, alive) => ({
        centers: order
          .filter((j) => alive.includes(j))
          .map((j) =>
            view.center(m.means[j], covarianceOf(m, j), m.weights[j]),
          ),
        extra: {
          curves: order.flatMap((j, label) =>
            alive.includes(j)
              ? m.axes[j].slice(0, 3).map((axis, a) => ({
                  label,
                  dashed: a > 0,
                  points: [-2, 2].map((s) =>
                    view.project(
                      m.means[j].map(
                        (v, i) => v + s * Math.sqrt(m.signal[j][a]) * axis[i],
                      ),
                    ),
                  ),
                }))
              : [],
          ),
          bars: {
            title: `군집마다 축별 퍼짐 (큰 순서로 ${shown}개, 색칠한 축만 남김)`,
            values: order.flatMap((j) => m.spectra[j].slice(0, shown)),
            labels: order.flatMap((j, label) =>
              range(shown).map((a) => (a < m.dims[j] ? label : -1)),
            ),
          },
          table: {
            title: "군집별 부분공간",
            columns: [
              "군집",
              "축 수 d",
              "축 안 퍼짐 a₁",
              "축 밖 퍼짐 b",
              "비율",
            ],
            rows: order.map((j, label) => [
              label + 1,
              m.dims[j],
              m.signal[j][0],
              m.noise[j],
              percent(m.weights[j]),
            ]),
          },
          facts: { "특성 수": p },
        },
      }),
      closing: (clusters, _noise, done) => {
        const last = done.models.at(-1)!,
          used = [
            ...new Set(
              done.posteriors
                .at(-1)!
                .map((row) => row.indexOf(Math.max(...row))),
            ),
          ].sort((a, b) => a - b);
        return `군집 ${clusters}개가 특성 ${p}개 가운데 축 ${names(last, used)}개만 씁니다.`;
      },
    },
    runs,
  );
};
