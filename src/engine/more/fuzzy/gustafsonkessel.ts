/**
 * Gustafson & Kessel (1979, CDC 1978), Fuzzy clustering with a fuzzy covariance matrix.
 * Every cluster measures distance with its own norm A = (ρ det F)^(1/d) F⁻¹, where F is
 * the fuzzy covariance and the volume ρ is 1 for all clusters.
 * Compared by formula with FKM.gk of the R package fclust. Added: eigenvalues of F
 * are kept above λmax/10¹⁵ (Babuška, van der Veen & Kaymak 2002), so points on a line
 * do not stop the run; memberships start from a few Fuzzy C-Means rounds.
 */
import type { MoreEngine } from "../spec";
import { symmetricEigen } from "../../linalg";
import { screen, weightedScatter } from "../mixture/common";
import { projector, rowsOf, wholeK } from "../kit";
import {
  alternate,
  checkFuzziness,
  clusterWeight,
  fuzzyStart,
  logOf,
  play,
  weightedCenters,
} from "./common";

const RATIO = 1e15;
export interface Norm {
  center: number[];
  cov: number[][];
  /** Unit axes of F and the squared length that counts as distance 1 along each. */
  axes: number[][];
  scale: number[];
}
export function adaptiveNorm(
  rows: number[][],
  w: number[],
  total: number,
  center: number[],
): Norm {
  const cov = weightedScatter(rows, w, center, total),
    { values, vectors } = symmetricEigen(cov),
    top = values.at(-1)!;
  // Coinciding points have no shape: fall back to the Euclidean norm for that cluster.
  const lambda = values.map((v) => (top > 0 ? Math.max(v, top / RATIO) : 1)),
    volume = Math.exp(
      lambda.reduce((s, v) => s + Math.log(v), 0) / lambda.length,
    );
  return {
    center,
    cov,
    axes: lambda.map((_, a) => vectors.map((row) => row[a])),
    scale: lambda.map((v) => v / volume),
  };
}
/** Centre and norm of every cluster; one without any weight keeps its old norm. */
export const normsOf = (
  rows: number[][],
  u: number[][],
  m: number,
  old?: Norm[],
): Norm[] =>
  weightedCenters(
    rows,
    u,
    m,
    u[0].length,
    old?.map((x) => x.center),
  ).map((center, j) => {
    const { w, total } = clusterWeight(u, j, m);
    return total <= 1e-300 && old
      ? old[j]
      : adaptiveNorm(rows, w, total, center);
  });
export const normDistance = (n: Norm, x: number[]) =>
  n.axes.reduce((s, axis, a) => {
    const along = axis.reduce((t, v, j) => t + v * (x[j] - n.center[j]), 0);
    return s + along ** 2 / n.scale[a];
  }, 0);

export const gustafsonKessel: MoreEngine = (points, o, r, input) => {
  const rows = rowsOf(points, input),
    k = wholeK(o, rows.length),
    m = o.fuzziness;
  checkFuzziness(m);
  const start = fuzzyStart(rows, k, o.seed, m, o.warmIterations),
    size = start.centers.length,
    view = screen(points, rows, projector(points, rows));
  const run = alternate<Norm[]>(
    start.u,
    m,
    o,
    (u, old) => normsOf(rows, u, m, old),
    (norms) => rows.map((x) => norms.map((n) => logOf(normDistance(n, x)))),
  );
  play(r, run, {
    k: size,
    metricName: "목적함수",
    opening: [
      {
        text: `둥근 거리로 ${o.warmIterations}번 먼저 나눠 시작 중심 ${size}개를 잡습니다.`,
        centers: start.centers.map((c) => view.center(c)),
      },
    ],
    openingAssign: "중심까지의 거리로 첫 소속도를 정합니다.",
    build: (norms, _t, order) => {
      const stretch = order.map((j) => {
        const s = norms[j].scale;
        return Math.sqrt(s.at(-1)! / s[0]);
      });
      return [
        {
          text: `군집마다 점이 퍼진 모양을 재서 거리 재는 자를 바꿉니다. 가장 길쭉한 군집은 긴 쪽이 짧은 쪽의 ${Math.max(...stretch).toFixed(1)}배입니다.`,
          centers: order.map((j) => view.center(norms[j].center, norms[j].cov)),
          extra: {
            table: {
              title: "군집별 모양",
              columns: ["군집", "긴 축 / 짧은 축"],
              rows: stretch.map((v, i) => [i + 1, Number(v.toPrecision(3))]),
            },
          },
        },
      ];
    },
    closing: (c) => `모양이 저마다 다른 군집 ${c}개를 얻었습니다.`,
  });
};
