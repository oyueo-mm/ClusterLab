/**
 * Gath & Geva (1989), Unsupervised optimal fuzzy clustering, IEEE TPAMI 11(7): the
 * fuzzy maximum likelihood layer. d² = √det F / P · exp(½ (x−v)ᵀF⁻¹(x−v)).
 * Follows the published implementation `gg` ("simple") of the R package ppclust: v, F and P are
 * all weighted with u^m and P = Σu_j^m / Σu^m. The number of clusters is given; the
 * paper's search over K by fuzzy hypervolume is left out. The start is Fuzzy C-Means,
 * as in the paper. Eigenvalues of F are kept above 10⁻⁴ of the mean data variance.
 */
import type { MoreEngine } from "../spec";
import {
  cholesky,
  floorCovariance,
  logDetOf,
  mahalanobis,
  percent,
  screen,
  varianceFloor,
  weightedScatter,
} from "../mixture/common";
import { projector, rowsOf, wholeK } from "../kit";
import {
  alternate,
  checkFuzziness,
  clusterWeight,
  fuzzyStart,
  play,
  weightedCenters,
} from "./common";

export interface Shape {
  center: number[];
  cov: number[][];
  factor: number[][];
  prior: number;
}
/** Centres, fuzzy covariances and prior shares from memberships. */
export function shapesOf(
  rows: number[][],
  u: number[][],
  m: number,
  floor: number,
  old?: Shape[],
): Shape[] {
  const weights = u[0].map((_, j) => clusterWeight(u, j, m)),
    all = weights.reduce((s, w) => s + w.total, 0),
    centers = weightedCenters(
      rows,
      u,
      m,
      u[0].length,
      old?.map((s) => s.center),
    );
  return weights.map(({ w, total }, j) => {
    // A cluster that lost every point keeps its shape with a vanishing share.
    if (!(total > 1e-200) && old) return { ...old[j], prior: 1e-200 };
    const cov = floorCovariance(
      weightedScatter(rows, w, centers[j], total),
      floor,
    );
    return {
      center: centers[j],
      cov,
      factor: cholesky(cov),
      prior: total / all,
    };
  });
}
/** log d²; the exponential itself would overflow for far points. */
export const logExponential = (s: Shape, x: number[]) =>
  0.5 * logDetOf(s.factor) -
  Math.log(s.prior) +
  0.5 * mahalanobis(s.factor, x, s.center);

export const gathGeva: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    k = wholeK(o, rows.length),
    m = o.fuzziness;
  checkFuzziness(m);
  const start = fuzzyStart(rows, k, o.seed, m, o.warmIterations),
    size = start.centers.length,
    floor = varianceFloor(rows),
    view = screen(points, rows, projector(points, rows));
  const run = alternate<Shape[]>(
    start.u,
    m,
    o,
    (u, old) => shapesOf(rows, u, m, floor, old),
    (shapes) => rows.map((x) => shapes.map((s) => logExponential(s, x))),
  );
  play(r, run, {
    k: size,
    metricName: "소속도 최대 변화",
    metric: (round) => round.shift,
    opening: [
      {
        text: `둥근 거리로 ${o.warmIterations}번 먼저 나눠 시작 중심 ${size}개를 잡습니다.`,
        centers: start.centers.map((c) => view.center(c)),
      },
    ],
    openingAssign: "중심까지의 거리로 첫 소속도를 정합니다.",
    build: (shapes, _t, order) => {
      const prior = order.map((j) => shapes[j].prior);
      return [
        {
          text: `군집마다 중심, 퍼진 모양, 몫을 다시 잽니다. 가장 큰 몫은 ${percent(Math.max(...prior))}, 가장 작은 몫은 ${percent(Math.min(...prior))}입니다.`,
          centers: order.map((j) =>
            view.center(shapes[j].center, shapes[j].cov, shapes[j].prior),
          ),
          extra: {
            table: {
              title: "군집별 몫과 넓이",
              columns: ["군집", "몫", "√det F"],
              rows: order.map((j, i) => [
                i + 1,
                Number(shapes[j].prior.toPrecision(3)),
                Number(
                  Math.exp(0.5 * logDetOf(shapes[j].factor)).toPrecision(3),
                ),
              ]),
            },
          },
        },
      ];
    },
    closing: (c) => `크기와 밀도가 다른 군집 ${c}개를 얻었습니다.`,
  });
};
